// Light Lab: the same four levels and physics as the original game, in a new look.
import { LEVELS } from '../levels.js';
import { twoFingerGeometry, twoFingerDelta } from '../a14-interface.js';
import { bendRadius, beam, C } from '../physics.js';
import { Board, SHOT_SPEED } from './board.js';
import { BEAM_Y } from './magnet3d.js';
import { PALETTES } from './palettes.js';
import { PlaySession, MAX_FIELD } from './session.js';
import { flyShot } from './shots.js';
import { REACH, around, bandSize, chooseSide, depth, dockedAt, dockedWidth, fieldAt, footprint, freeAngle, knobAngle, plusSign } from './crescent.js';
import { createScreens } from './screens.js';
import { createSound } from './sound.js';
import { endZoom, zoomIn, zoomOut } from './zoom.js';
import { keepShots, loadStore, notebookEntry, saveStore } from './store.js';
import { COACH, LEVEL_TEXT, STORY } from './text.js';
import { ANSWERS, STARTERS, coachStep, toolsFor } from './coach.js';
import { createCoachView } from './coach-view.js';
import { CRIES, moodOf } from './mood.js';
import { I } from './icons.js';

const $ = (id) => document.getElementById(id);
const ui = $('ui'), screenEl = $('screen'), overEl = $('over'), toastEl = $('toast');
let storage = null;
try { storage = window.localStorage; } catch { /* Blocked storage: play without saving. */ }
const { settings, progress } = loadStore(storage);
const save = () => saveStore(storage, { settings, progress });
const sound = createSound(settings);

const nextLevel = () => LEVELS.find((l) => !progress.stars[l.id])?.id ?? 1;
const state = { screen: 'title', over: null, tab: 'sound', mod: 1, pick: nextLevel(), book: 1, story: 0, storyFrom: null, arriving: false, speed: 1, phys: false, hint: -1, edited: false, moving: false, bin: '', placing: false, bookFrom: 'ring', touch: matchMedia('(pointer: coarse)').matches, helpTab: '' };
let session = null;
const visited = new Map(); // Levels keep their magnets while the page is open.

const systemDark = matchMedia('(prefers-color-scheme: dark)');
const systemCalm = matchMedia('(prefers-reduced-motion: reduce)');
const dark = () => settings.theme === 'dark' || (settings.theme === 'auto' && systemDark.matches);
const calm = () => settings.reduce || systemCalm.matches;
const S = createScreens({ settings, progress, dark, calm, playing: (id) => session?.level.id === id && state.bookFrom === 'play' });
const { t, L } = S;

const board = new Board($('board'), { onThud: () => { sound.play('flip'); }, onTurn: (lands) => { sound.play('flip_swoosh', { delay: Math.max(0, lands - 0.12) }); }, onFrame: placeControls });

// ---------------------------------------------------------------- layout
let scale = 1, layer = { w: 1440, h: 810 }, safe = { left: 0, right: 0, bottom: 0 };
function layout() {
  // A short touch screen gets its own, larger layout (phone.css).
  scale = Math.min(1.6, innerWidth / 1440, innerHeight / 810);
  const small = coarse.matches && scale < 0.67;
  document.documentElement.classList.toggle('phone', small);
  // The notch and the home bar take their share first.
  const css = getComputedStyle(ui), inset = (side) => (small ? parseFloat(css.getPropertyValue(`padding-${side}`)) || 0 : 0);
  safe = { left: inset('left'), right: inset('right'), bottom: inset('bottom') };
  // iPhones report the notch on both sides. It is on the left when the phone is turned
  // to 90 degrees and on the right at -90; the other side only has round corners.
  if (safe.left >= 44 && safe.right >= 44) {
    if (window.orientation === 90) safe.right = 22;
    if (window.orientation === -90) safe.left = 22;
  }
  // An iPhone's notch sits in the middle of the short side, so the corners beside it
  // are free: 22 px clears the round corner. A smaller inset may be a camera hole
  // in a corner, and is kept in full.
  const edge = (v) => (v >= 44 ? 22 : v);
  if (small) scale = Math.min((innerWidth - edge(safe.left) - edge(safe.right)) / 1125, (innerHeight - safe.bottom) / 520);
  ui.style.setProperty('--sl', `${safe.left / scale}px`);
  ui.style.setProperty('--sr', `${safe.right / scale}px`);
  ui.style.setProperty('--el', `${edge(safe.left) / scale}px`);
  ui.style.setProperty('--er', `${edge(safe.right) / scale}px`);
  layer = { w: innerWidth / scale, h: innerHeight / scale };
  ui.style.width = `${layer.w}px`;
  ui.style.height = `${layer.h}px`;
  ui.style.transform = `scale(${scale})`;
  ui.style.setProperty('--scale', scale);
  if (board.close !== small) { board.close = small; if (board.level) board.resetView(); }
  board.resize(innerWidth, innerHeight, scale);
}

function applyTheme() {
  document.documentElement.dataset.look = dark() ? 'dark' : 'light';
  document.documentElement.dataset.calm = calm() ? 'yes' : 'no';
  document.documentElement.lang = settings.lang;
  const palette = PALETTES[dark() ? 'dark' : 'light'], redraw = palette !== board.palette || board.calm !== calm();
  board.calm = calm();
  if (redraw) board.setTheme(palette);
  board.setView(settings.view);
  if (session && !board.titleRing) board.sync(session, { instant: true });
}

// ---------------------------------------------------------------- screens
function render() {
  const focused = document.activeElement?.dataset?.act;
  const s = state.screen;
  screenEl.className = `s-${s}`;
  screenEl.innerHTML = s === 'story' ? S.story(state.story, !!state.storyFrom) : s === 'world' ? S.world(state.mod, state.arriving) : s === 'ring' ? S.ring(state.pick)
    : s === 'play' ? S.play(session) : s === 'book' ? S.book(state.book, state.bookShot) : S.title();
  state.arriving = false;
  document.body.classList.toggle('onboard', s === 'play' || s === 'title');
  if (s === 'title') showTitleRing();
  if (s === 'play') updatePlay();
  if (s === 'play' || s === 'title') board.start(); else board.stop();
  renderOver();
  if (focused) screenEl.querySelector(`[data-act="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
}

let returnFocus = null;
function renderOver() {
  const focused = overEl.contains(document.activeElement) ? document.activeElement.dataset.act ?? document.activeElement.dataset.vol : null;
  const wasOpen = overEl.childElementCount > 0;
  if (state.over && !wasOpen) returnFocus = document.activeElement?.dataset?.act;
  overEl.innerHTML = state.over ? S.over(state.over, state.over === 'help' ? state.helpTab || (state.touch ? 'touch' : 'mouse') : state.tab) : '';
  screenEl.inert = !!state.over;
  if (state.over) {
    const again = focused && overEl.querySelector(`[data-act="${CSS.escape(focused)}"], [data-vol="${CSS.escape(focused)}"]`);
    (again || overEl.querySelector('.dialog button')).focus({ preventScroll: true });
  } else if (wasOpen && returnFocus) screenEl.querySelector(`[data-act="${CSS.escape(returnFocus)}"]`)?.focus({ preventScroll: true });
}

function go(screen) {
  if (state.screen === 'play' && screen !== 'play') stopFlight();
  if (screen === 'ring' && state.screen === 'play' && session.phase === 'win') state.pick = nextLevel();
  if (screen === 'story') { state.story = 0; state.storyFrom = progress.seenStory ? state.screen : null; }
  if (screen === 'book' && state.screen !== 'book') { state.bookFrom = 'ring'; state.book = Math.min(4, state.pick); state.bookShot = null; }
  if (screen === 'ring') state.mod = 1;
  const from = state.screen;
  state.screen = screen;
  state.over = null;
  // The map and the level ring are one place: one grows into the other.
  if (!calm() && from === 'world' && screen === 'ring') zoomIn(screenEl, render);
  else if (!calm() && from === 'ring' && screen === 'world') zoomOut(screenEl, render);
  else { endZoom(screenEl); render(); }
}

// The title page shows the ring that the four levels build.
function showTitleRing() {
  if (!board.titleRing) {
    const level = LEVELS[3], solved = new PlaySession(level);
    solved.mags = level.solution[0].magnets.map((m, i) => ({ ...m, id: i + 1 }));
    solved.selected = null;
    board.showTitle(level, solved, flyShot(level, 0, solved.mags));
  }
  board.pads = phone() ? { left: layer.w / 2, right: 10 + safe.right / scale, top: 84, bottom: 14 } : { left: layer.w / 2 + 10, right: 30, top: 110, bottom: 50 };
}

function openLevel(id) {
  const known = visited.get(id), starter = settings.guide && !progress.coached[id] ? STARTERS[id] ?? null : null;
  // The table of level 2 is all the player's once its lesson is over.
  session = known && !!known.starter === !!starter ? known : new PlaySession(LEVELS[id - 1], starter);
  visited.set(id, session);
  session.keepAdjusting();
  Object.assign(state, { pick: id, phys: false, hint: -1, edited: false, placing: false, screen: 'play', over: null });
  board.setLevel(session.level);
  board.trailKey = null;
  guideDrawn = '';
  cap = null;
  board.sync(session, { instant: true });
  board.resetView();
  render();
}

// Draw the session afresh when its shots changed as well as its magnets.
function showSession() {
  board.trailKey = null;
  board.sync(session, { instant: calm() });
  updatePlay();
}

let toastTimer = 0;
function toast(text) {
  toastEl.textContent = text;
  toastEl.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('on'), 2600);
}

// ---------------------------------------------------------------- playing
const misses = () => session.shots.filter((s) => s.stage === session.stage && s.kind !== 'win').length;

function sayText() {
  const id = session.level.id, last = session.lastShot?.stage === session.stage ? session.lastShot : null;
  if (state.bin === 'on') return t('ปล่อยเลย เดี๋ยวเก็บให้', 'Let go, and it goes back in the tray.');
  if (state.bin === 'show') return t('ถ้าไม่เอาตัวนี้ ลากไปลบที่ช่องสีแดง', 'Not this one? Drag it to the red spot to remove it.');
  if (session.phase === 'fly') return t('ไปแล้ว!', 'There it goes!');
  if (session.phase === 'win' && !toolsFor(id, progress).includes('book')) return t('เก่งมาก! ไปด่านต่อไปกัน', 'Great shot! On to the next level.');
  if (session.phase === 'win') return t('เก่งมาก! กด “ดูผลที่ยิง” เพื่อเทียบทุกครั้งที่ยิงได้', 'Great shot! Press “Your shots” to compare every try.');
  if (session.phase === 'stage') return t('ลำพลังงานต่ำผ่านแล้ว มาดูลำที่แรงขึ้นกัน', 'The low-energy beam made it. Now a stronger one!');
  if (!last) {
    if (id === 1) return session.mags[0].B ? t('แม่เหล็กมีแรงแล้ว กดยิงดูเลย', 'The magnet is on. Fire and see!') : t('กดยิงดูก่อนเลย ดูว่าลำไปทางไหน', 'Fire first and watch where the beam goes.');
    if (id === 2 && !session.mags.length) return t('ลากแม่เหล็กจากถาดข้างล่างมาวางบนโต๊ะ', 'Drag a magnet from the tray onto the table.');
    if (id === 3) return session.stage ? t('พลังงานเพิ่มแล้ว ค่า B เดิมจะพอไหม ลองยิงดู', 'More energy now. Is the old B still enough? Fire and see.') : t('ทีมตั้งแม่เหล็กไว้ให้แล้ว กดยิงได้เลย', 'The magnets are already set. Just fire.');
    if (id === 4 && session.left) return t(`กด + บนฐานเพื่อวางแม่เหล็ก เหลืออีก ${session.left} ตัว`, `Tap + to place a magnet. ${session.left} to go.`);
    return t('ปรับแรงแม่เหล็ก แล้วกดยิงดู', 'Set the magnets, then fire.');
  }
  if (last.kind === 'win' && !state.edited) return t('แม่เหล็กยังอยู่ที่เดิม ปรับอีกนิดให้ดีกว่านี้ได้', 'Your magnets are still here. Tune them to do even better.');
  if (state.edited) return id === 4 ? t('เปลี่ยนแล้ว ลองยิงดู', 'Changed! Fire and see.') : t('เปลี่ยนแล้ว ลองยิงเทียบกับรอยเดิมดู', 'Changed! Fire and compare it with the old trail.');
  if (id === 1 && !last.magnets[0].B) return t('ลำพุ่งตรง เพราะแม่เหล็กยังไม่มีแรง เลื่อนแถบไปทาง + หรือ − ดู', 'It flew straight because the magnet is off. Slide towards + or −.');
  if (last.kind === 'angle') return t('ถึงเป้าแล้ว! แต่ต้องเข้าให้ตรงตามลูกศรสีฟ้าด้วย', 'You reached it! Now arrive along the blue arrows.');
  // Explained once; after that, closer or farther helps more.
  if (last.kind === 'yoke' && !session.shots.slice(0, -1).some((s) => s.kind === 'yoke')) return t('ลำชน yoke ซึ่งเป็นเหล็กตัน ทะลุไปไม่ได้ ต้องพาลำผ่านช่องกลางแม่เหล็ก', 'The beam hit the yoke. It is solid iron, so steer through the gap in the magnet.');
  if (session.verdict === 'closer') return t('ใกล้ขึ้นแล้ว! ไปต่อทางนี้เลย', 'Closer! Keep going that way.');
  if (session.verdict === 'farther') return t('ไกลกว่าครั้งก่อน ลองปรับกลับอีกทาง', 'Farther than before. Try the other way.');
  if (last.kind === 'wall') return t('ชนผนังแล้ว หาทางอ้อมกัน', 'That hit a wall. Find a way around it.');
  if (last.kind === 'loop') return t('แรงเกินไป ลำเลยวนอยู่ในแม่เหล็ก', 'Too strong! The beam is stuck going round.');
  return t('รอยสีแดงคือครั้งล่าสุด ปรับแล้วลองใหม่ได้เรื่อยๆ', 'The red trail is your last shot. Adjust and try again.');
}

// ---------------------------------------------------------------- the dashed line
// The very shot that would be fired, from the same flyShot, so that the line never
// promises what the shot does not keep.
let preview = null, previewKey = '', guideDrawn = '';
const tools = () => toolsFor(session.level.id, settings.guide ? progress : { stars: {}, coached: { 4: true } });
// The line can be off only where its button is there to bring it back.
const lineOn = () => settings.line || !tools().includes('line');
function updateGuide() {
  const mags = session.mags.filter((m) => m.seated !== false);
  const key = `${session.level.id}:${session.stage}:${JSON.stringify(mags)}`;
  if (key !== previewKey) { previewKey = key; preview = flyShot(session.level, session.stage, mags); }
  // Right after a miss the trail says the same.
  // Level 1 opens with a shot into the unknown; the line answers it.
  const unknown = teaching() && session.level.id === 1 && !session.shots.length;
  const on = lineOn() && !unknown && (session.phase === 'ready' || (session.phase === 'miss' && state.edited));
  const drawing = `${on}:${key}:${board.palette.dark}`;
  if (drawing !== guideDrawn || !board.guide) { guideDrawn = drawing; board.setGuide(on ? preview : null); }
}

// Level 3 starts with a shot that is ready to fire: there is nothing to set yet.
const fixed = () => session.stage < session.level.stages.length - 1;

// ---------------------------------------------------------------- teaching
const NEEDS_LINE = new Set(['aim', 'over', 'go', 'back', 'raise', 'together']);
const sentence = ({ id, dir }) => L(COACH[id]).replace('{left}', session.left).replace('{way}', dir < 0 ? t('ลง', 'down') : t('ขึ้น', 'up'));
const coach = createCoachView({
  board, session: () => session, layer: () => layer, rect: (el) => rectOf(el),
  touch: () => state.touch, busy: () => !!drag || holding,
  html: (step) => {
    if (step) return S.coachLine(sentence(step));
    if (state.hint < 0 || !session.editable) return '';
    const { hints } = LEVEL_TEXT[session.level.id];
    return S.hintLine(L(hints[state.hint % hints.length]), { more: state.hint < hints.length - 1, answer: misses() >= 3 && !fixed() });
  },
  band: () => {
    const q = session.magnet && board.magnetBox(session.magnet.id);
    if (!q || !cap || $('cap').hidden) return null;
    const c = capCentre(q), spot = (B) => around(c, cap.size.radius, knobAngle(cap.side, cap.size, clamp(B, -MAX_FIELD, MAX_FIELD), MAX_FIELD));
    return { knob: spot(session.magnet.B), toward: (dir) => spot(session.magnet.B + dir * 1.2),
      // Beside the band, on the side of the magnet's free edge; at the screen's edge, inside.
      out: cap.fixed ? [state.touch ? 26 : 34, -8] : state.touch ? around({ x: -14, y: -14 }, 70, cap.side) : around({ x: -13, y: -12 }, 48, cap.side) };
  },
});
const teaching = () => settings.guide && !progress.coached[session.level.id] && state.hint < 0;
// The sentence keeps its place, so it may change under a drag; the player sees at once
// that the line has turned green.
function updateCoach() {
  let step = teaching() ? coachStep(session, preview) : null;
  if (step && !lineOn() && NEEDS_LINE.has(step.id)) step = null;
  coach.set(step);
  $('play').classList.toggle('coached', !!step);
  $('play').dataset.step = step?.id ?? '';
  $('play').classList.toggle('helped', !$('coach').hidden);
  session.spot = step?.spot ?? null;
}
for (const type of ['pointerdown', 'click']) {
  window.addEventListener(type, (e) => {
    if (type === 'pointerdown' && (e.pointerType === 'touch') !== state.touch) {
      state.touch = e.pointerType === 'touch';
      if (state.screen === 'play' && session) updatePlay();
    }
    if (state.screen === 'play' && !state.over) coach.touch(e.target);
  }, { capture: true });
}

const fieldDigits = () => (session.level.id === 4 ? 3 : 2);
const signed = (v, digits = 2) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(Math.abs(v * 1000) % 10 > 1e-6 ? 3 : digits);
const fineStep = () => (session.level.id === 4 ? 0.002 : 0.01);

function updatePlay() {
  if (state.screen !== 'play' || !$('play')) return;
  // Nothing is chosen while there is nothing to set.
  if (fixed() && session.selected !== null) { session.select(null); board.sync(session, { instant: calm() }); }
  const { phase, level, magnet } = session, flying = phase === 'fly';
  updateGuide();
  const missed = phase === 'miss' && !state.edited, over = phase === 'win' || phase === 'stage';
  $('play').dataset.phase = phase;
  $('play').dataset.tools = tools().join(' ');
  $('gev').textContent = `${session.energy} GeV`;
  const label = flying ? t('หยุด', 'Stop') : phase === 'miss' ? t('ยิงอีก', 'Again') : t('ยิง', 'Fire');
  $('fire').innerHTML = `${flying ? I.stop() : I.play(44)}<span>${label}</span>`;
  $('fire').disabled = over;
  $('fire').classList.toggle('nudge', !session.shots.length && !flying && (level.id === 1 || level.id === 3));
  // The plan asks for a label wherever the picture is not to scale.
  const slower = Math.round(C / (SHOT_SPEED[level.goalType] * state.speed) / 1e6);
  $('slow').textContent = t(`ภาพช้ากว่าจริงราว ${slower} ล้านเท่า`, `Shown about ${slower} million times slower than real`);
  $('slow').hidden = calm();
  $('speed').textContent = `${state.speed}×`;
  // While stands are being filled one after another, the control waits for a tap on a
  // magnet, so that it does not cover the next stand.
  if (!level.girders.length || !session.left) state.placing = false;
  $('cap').hidden = !magnet || magnet.given || (teaching() && level.id === 1 && !session.shots.length) || !session.editable || state.moving || state.placing;
  if (magnet) {
    const typing = document.activeElement === $('bText');
    if (!typing) $('bText').value = signed(magnet.B, fieldDigits());
    $('bRange').value = magnet.B;
    $('bText').classList.toggle('long', $('bText').value.length > 5);
    if ($('copy')) { $('copy').hidden = session.mags.length < 2; $('copy').setAttribute('aria-pressed', session.linked);
      $('copy').lastElementChild.textContent = session.linked ? t('ปรับพร้อมกัน', 'Set together') : t('ปรับทีละตัว', 'One by one');
    }
    $('cap').dataset.sign = Math.sign(magnet.B);
    $('knob').classList.toggle('nudge', level.id === 1 && session.shots.length === 1 && !magnet.B);
  }
  $('rot').hidden = !magnet || magnet.lockPos || !!level.girders.length || !session.editable || state.moving;
  $('undo').disabled = !session.canUndo;
  if ($('left')) $('left').textContent = `×${session.left}`;
  $('play').dataset.bin = state.bin;
  if ($('tray')) $('tray').disabled = !session.editable || (!session.left && !state.bin);
  const free = new Set(session.freeSlots());
  [...$('slots').children].forEach((el, i) => { el.hidden = !free.has(level.girders[i]) || !session.editable || !session.left; });
  $('miss').hidden = !missed;
  if (missed) {
    const verdict = { closer: t('ใกล้ขึ้น', 'closer'), farther: t('ไกลขึ้น', 'farther'), same: t('เท่าเดิม', 'same') }[session.verdict];
    $('miss').innerHTML = `${S.outcome(session.lastShot, level)}${verdict ? `<i class="${session.verdict}">${verdict}</i>` : ''}`;
  }
  if ($('stages')) {
    [...$('stages').children].forEach((el, i) => {
      el.className = i === session.stage ? 'on' : '';
      el.firstElementChild.textContent = i < session.stage || phase === 'win' ? '✓' : i + 1;
    });
    const goal = L(LEVEL_TEXT[level.id].stages[session.stage].goal);
    if ($('goal').textContent !== goal) $('goal').textContent = goal;
  }
  document.querySelectorAll('[data-act="line"]').forEach((el) => el.setAttribute('aria-pressed', settings.line));
  updateCoach();
  document.querySelector('.topright [data-act="peekBook"]').dataset.count = session.shots.length || '';
  // Green says that the shot passes; how well it passes is worth knowing too.
  const passes = lineOn() && preview.kind === 'win' && (phase === 'ready' || (phase === 'miss' && state.edited));
  $('pass').hidden = !passes;
  if (passes) $('pass').innerHTML = `${t('ผ่าน', 'Pass')}${preview.stars ? ` <b>${'★'.repeat(preview.stars)}<i>${'★'.repeat(3 - preview.stars)}</i></b>` : ''}`;
  const b = document.querySelector('[data-act="view"]');
  b.textContent = settings.view === '3d' ? '2D' : '3D';
  const phys = $('phys');
  phys.hidden = !state.phys || over;
  if (!phys.hidden) {
    const p = beam(session.energy).p, B = magnet?.B ?? 0;
    phys.innerHTML = `<b class="formula">ρ = 3.3356 p / |B|</b><dl><dt>p</dt><dd>${p.toFixed(2)} GeV/c</dd><dt>B</dt><dd>${magnet ? `${signed(B, fieldDigits())} T` : '–'}</dd><dt>ρ</dt><dd>${B ? `${bendRadius(p, B).toFixed(2)} m` : '∞'}</dd></dl><p>${t('B แรงขึ้น วงโค้งจึงแคบลง แม่เหล็กเปลี่ยนแค่ทิศ ไม่เปลี่ยนความเร็ว', 'Stronger B, tighter curve. The magnet changes direction, never speed.')}</p>`;
  }
  // A face for what just happened, and a cry above the words that are there anyway.
  const mood = moodOf(session, state.edited);
  $('play').dataset.mood = mood ?? '';
  const say = $('say');
  say.hidden = !settings.guide;
  const text = sayText(), cry = mood && state.hint < 0 && !state.bin ? L(CRIES[mood]) : '';
  if (say.dataset.said !== `${cry}|${text}`) {
    say.dataset.said = `${cry}|${text}`;
    say.textContent = text;
    if (cry) say.prepend(Object.assign(document.createElement('b'), { className: 'cry', textContent: cry }));
  }
  const host = $('winhost'), card = phase === 'win' ? 'win' : phase === 'stage' ? 'stage' : '';
  if (host.dataset.card !== card) {
    host.dataset.card = card;
    host.innerHTML = card === 'win' ? S.winCard(session) : card ? S.stageCard(session) : '';
    host.querySelector('.lime')?.focus({ preventScroll: true });
  }
  board.pads = phase === 'win' ? { left: level.id === 4 ? 200 : 50, right: 530, top: 120, bottom: 150 }
    : phase === 'stage' ? (phone() ? { left: dockedWidth(dockedSize()) + 12 + safe.left / scale, right: 40 + safe.right / scale, top: 78, bottom: 220 + safe.bottom / scale } : { left: 60, right: 60, top: 100, bottom: 300 }) : { left: phone() ? dockedWidth(dockedSize()) + 12 + safe.left / scale : 60, right: phone() ? 40 + safe.right / scale : 60, top: phone() ? 78 : 100, bottom: phone() ? 96 + safe.bottom / scale : 132 + (teaching() || state.hint >= 0 ? 74 : 0) };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const put = (el, x, y) => { el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; };

// The strength control hugs the chosen magnet, on its left if it can. Decided when
// another magnet is chosen, one is moved or the view changes, never while the player
// is adjusting.
const coarse = matchMedia('(pointer: coarse)');
let cap = null, capKey = ''; // { id, dx, dy, side, size, unit, parts, turn, fixed }
const phone = () => document.documentElement.classList.contains('phone');
// Finger-sized on touch screens. At the screen's edge it grows with the screen; round a
// magnet (iPad) it stays small, so as not to hide the neighbours.
const touchSize = () => 0.92 * (phone() ? clamp((innerHeight - safe.bottom) / 400, 1, 1.4) : 1);
const unitFor = () => Math.max(1, (coarse.matches ? touchSize() : 0.68) / scale);
const dockedSize = () => bandSize({ left: 0, right: 0, top: 0, bottom: 0 }, unitFor() * 0.92, true);
const rectOf = (el) => { const r = el.getBoundingClientRect(); return { x: r.x / scale, y: r.y / scale, w: r.width / scale, h: r.height / scale }; };
const PANELS = ['.toplevel', '.mission', '#stages', '#pass', '.slow', '.topright', '.bottomright', '#dock', '.firebase', '.mascot', '#say', '#phys', '#recenter'];
function chooseCap(q) {
  const m = session.magnet, { spin, tilt, zoomBy, pan } = board, touch = coarse.matches;
  const key = [m.id, m.x, m.z, session.mags.length, session.shots.length, session.stage, settings.view, settings.lang, layer.w, layer.h, touch, state.phys, $('say').offsetHeight, $('recenter').hidden, spin, tilt, zoomBy, pan.x, pan.z].join();
  if (cap && (key === capKey || drag)) return;
  if (!board.moving) capKey = key;
  const unit = unitFor(), size = bandSize(q, unit, touch);
  const parts = { turn: !$('rot').hidden, copy: !!$('copy') && !$('copy').hidden };
  const panels = PANELS.flatMap((name) => [...document.querySelectorAll(`#play ${name}`)]).filter((el) => el.offsetWidth).map(rectOf);
  const spots = [...$('slots').children].flatMap((el, i) => {
    if (el.hidden) return [];
    const g = session.level.girders[i], [x, y] = board.project(g.x, 0, g.z);
    return [{ x: x - 24, y: y - 24, w: 48, h: 48 }];
  });
  const { target, start } = session.level, goal = target ?? start; // The ring's target is where it began.
  const [gx, gy] = board.project(goal.x, BEAM_Y, goal.z);
  spots.push({ x: gx - 30, y: gy - 36, w: 60, h: 72 });
  const best = chooseSide({ at: q, size, layer, panels, spots, parts });
  const dx = best.at.x - q.x, dy = best.at.y - q.y;
  cap = { id: m.id, dx, dy, side: best.side, size, parts, unit, turn: { dx, dy, angle: best.side + 180, radius: size.radius } };
  if (phone()) dockCap(q, panels);
}
// On a phone the band does not go round the magnet but stands at the left edge. Only
// the grip stays by the magnet, on whichever side of it is free.
function dockCap(q, panels) {
  const size = dockedSize(), unit = unitFor() * 0.92;
  const bar = rectOf(document.querySelector('#play .mission')), top = bar.y + bar.h;
  const under = $('say').offsetHeight ? $('say') : document.querySelector('#play .mascot');
  const at = dockedAt(size, top, rectOf(under).y, parseFloat(getComputedStyle($('cap')).paddingLeft) || 0);
  const things = [...session.mags.filter((o) => o.id !== cap.id).map((o) => board.magnetBox(o.id)).filter(Boolean), ...session.level.obstacles.map((o) => board.boxOnScreen(o, 1))]
    .map((b) => ({ x: b.left, y: b.top, w: b.right - b.left, h: b.bottom - b.top }));
  for (const o of [session.level.target, board.gun.parent.position]) if (o) { const [x, y] = board.project(o.x, BEAM_Y, o.z); things.push({ x: x - 34, y: y - 40, w: 68, h: 80 }); }
  const radius = Math.hypot(q.right - q.left, q.bottom - q.top) / 2 + size.button / 2 + 8 * unit;
  const angle = freeAngle({ at: q, radius, r: size.button / 2 + 3, layer, boxes: [...things, ...panels] });
  Object.assign(cap, { fixed: at, side: 180, size, unit, turn: { dx: 0, dy: 0, angle, radius } });
}

const capCentre = (q) => cap.fixed ?? { x: q.x + cap.dx, y: q.y + cap.dy };
const turnCentre = (q) => ({ x: q.x + cap.turn.dx, y: q.y + cap.turn.dy });
let drawnBand = '';
function placeCap(q) {
  chooseCap(q);
  const el = $('cap'), rot = $('rot'), { size, unit, side } = cap, at = capCentre(q), zero = { x: 0, y: 0 };
  const sign = plusSign(side), R = size.radius;
  put(el, at.x, at.y);
  const hub = turnCentre(q), TR = cap.turn.radius;
  put(rot, hub.x, hub.y);
  const key = [side, R, unit, size.band, cap.turn.angle, TR, !!cap.fixed, el.dataset.fresh].join();
  if (key !== drawnBand || !el.dataset.fresh) {
    el.dataset.fresh = '1';
    drawnBand = [side, R, unit, size.band, cap.turn.angle, TR, !!cap.fixed, '1'].join();
    for (const box of [el, rot]) box.style.setProperty('--u', unit);
    const P = (a, r = R) => around(zero, r, a).map((v) => v.toFixed(1)).join(' ');
    const path = (a, b) => `M${P(a)}A${R} ${R} 0 0 ${b > a ? 1 : 0} ${P(b)}`;
    const full = path(side - REACH, side + REACH), reach = size.travel + 8, n = 32;
    let bar = '';
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n * 2 - 1, a = side + sign * reach * (i / n * 2 - 1), b = side + sign * reach * (Math.min(1, (i + 1.2) / n) * 2 - 1);
      bar += `<path d="${path(a, b)}" style="stroke:color-mix(in srgb, var(${f < 0 ? '--red' : '--blue'}) ${Math.round(Math.abs(f) * 100)}%, var(--card))" stroke-width="${10 * unit}"${i % (n - 1) ? '' : ' stroke-linecap="round"'}/>`;
    }
    $('band').innerHTML = `<g fill="none"><path d="${full}" transform="translate(0 ${5 * unit})" stroke="var(--shade)" stroke-width="${size.band + 6}" stroke-linecap="round"/>
      <path class="grab" d="${full}" stroke="var(--line)" stroke-width="${size.band + 6}" stroke-linecap="round"/><path d="${full}" stroke="var(--card)" stroke-width="${size.band}" stroke-linecap="round"/>
      <path d="${path(side - reach, side + reach)}" stroke="var(--line)" stroke-width="${10 * unit + 5}" stroke-linecap="round"/>${bar}
      <path d="M${P(side, R - 5 * unit)}L${P(side, R + 5 * unit)}" stroke="var(--text)" stroke-width="${3 * unit}"/></g>`;
    put($('minus'), ...around(zero, R, side - sign * REACH));
    put($('plus'), ...around(zero, R, side + sign * REACH));
    // Beside the band; on a phone the screen ends there, so inside its curve.
    if ($('copy')) $('copy').dataset.side = cap.fixed ? 'docked' : side === 180 ? 'left' : 'right';
    if ($('copy')) put($('copy'), ...(cap.fixed ? [-R + size.knob.w / 2 + size.button, 0] : around(zero, size.copy.radius, side - sign * size.copy.angle)));
    const back = cap.turn.angle, spread = Math.min(70, 32 * R / TR), tip = (a, way) => `M${P(a - way * 6, TR - 6 * unit)}L${P(a, TR)}L${P(a - way * 6, TR + 6 * unit)}`;
    $('swing').innerHTML = `<g fill="none" stroke="var(--turn)" stroke-width="${4 * unit}" stroke-linecap="round" stroke-linejoin="round"><path d="M${P(back - spread, TR)}A${TR} ${TR} 0 0 1 ${P(back + spread, TR)}" stroke-dasharray="1 ${9 * unit}"/><path d="${tip(back - spread - 3, -1)}${tip(back + spread + 3, 1)}"/></g>`;
  }
  put($('knob'), ...around(zero, R, knobAngle(side, size, session.magnet.B, MAX_FIELD)));
  // While it is dragged, the grip stays under the pointer's angle.
  put($('grip'), ...around(zero, TR, drag?.kind === 'turn' && drag.moved ? drag.at : cap.turn.angle));
}
// Does the control cover this box? Labels on the table keep clear of it.
const capCovers = (box) => !!cap && !$('cap').hidden && footprint(capCentre(board.magnetBox(cap.id) ?? { x: -999, y: -999 }), cap.size, cap.side, cap.fixed ? { ...cap.parts, turn: false, copy: false } : cap.parts).some((c) => depth(c, box) > 0);

// Runs after every frame: controls follow the magnets and trails on the board.
function placeControls() {
  if (state.screen !== 'play' || !$('play')) return;
  const { level, magnet } = session;
  $('recenter').hidden = !board.viewMoved || session.phase === 'win';
  if (magnet) {
    const q = board.magnetBox(magnet.id);
    if (q && !$('cap').hidden) placeCap(q);
  }
  [...$('slots').children].forEach((el, i) => {
    if (el.hidden) return;
    const g = level.girders[i], [x, y] = board.project(g.x, 0, g.z);
    put(el, x - 24, y - 24);
  });
  const placed = [];
  if (!$('miss').hidden && session.lastShot) {
    const s = session.lastShot, [x, y] = board.project(s.end[0], BEAM_Y, s.end[1]), el = $('miss');
    const w = el.offsetWidth, h = 42;
    const spots = [[-w / 2, -74], [-w / 2, 52], [40, -20], [-w - 40, -20], [-w / 2, 110]].map(([dx, dy]) => ({
      x: clamp(x + dx, 24, layer.w - w - 24), y: clamp(y + dy, 116, layer.h - 170), w, h,
    }));
    // Clear of the strength control and, where it can be, of every button and panel.
    const panels = PANELS.flatMap((name) => [...document.querySelectorAll(`#play ${name}`)]).filter((o) => o.offsetWidth).map(rectOf);
    const clear = (o) => panels.every((p) => o.x > p.x + p.w + 8 || p.x > o.x + o.w + 8 || o.y > p.y + p.h + 8 || p.y > o.y + o.h + 8);
    const box = spots.find((o) => !capCovers(o) && clear(o)) ?? spots.find((o) => !capCovers(o)) ?? spots[0];
    put(el, box.x, box.y);
    placed.push([box.x + w / 2, box.y + 20, w / 2]);
  }
  if (!$('pass').hidden) {
    // In the empty middle of the ring, or beside the sign.
    const { target } = session.level, [x, y] = target ? board.project(target.x, BEAM_Y, target.z) : board.project(0, 0, 0), w = $('pass').offsetWidth;
    // To the right of the sign, unless a button or the screen's edge is there.
    const row = $('play').querySelector('.bottomright'), r = row.offsetWidth ? rectOf(row) : null;
    const taken = x + 34 + w > layer.w - 12 || (r && x + 34 + w > r.x - 8 && y + 22 > r.y && y - 22 < r.y + r.h);
    if (target) put($('pass'), taken ? x - 34 - w : x + 34, y - 18); else put($('pass'), x - w / 2, y - 40);
  }
  coach.place();
}

function changed({ field = false } = {}) {
  state.edited = true;
  state.hint = -1;
  if (field) sound.play('field', { minGap: 0.12, rate: 2 ** (Math.min(1, Math.abs(session.magnet?.B ?? 0) / MAX_FIELD) * 7 / 12) });
  board.sync(session, { instant: calm() });
  updatePlay();
}

function setField(value) {
  const m = session.magnet;
  if (!m || fixed()) return;
  const before = m.B;
  if (!session.setField(m.id, value)) return;
  changed({ field: true });
  if (calm() && before * m.B < 0) sound.play('flip');
}

function fire() {
  if (session.phase === 'fly') { stopFlight(); updatePlay(); return; }
  if (session.mags.some((m) => m.seated === false)) return;
  const shot = session.fire();
  if (!shot) return;
  state.hint = -1;
  state.edited = false;
  sound.play('fire');
  board.sync(session);
  updatePlay();
  board.playShot(shot, { speed: state.speed, instant: calm(), onDone: land });
}

function stopFlight() {
  if (session?.phase !== 'fly') return;
  session.cancel();
  board.stopShot();
  board.sync(session);
}

function land() {
  const shot = session.land(), id = session.level.id;
  if (!shot) return;
  progress.book[id] = keepShots(session.level, [...(progress.book[id] ?? []), notebookEntry(shot)]);
  if (session.phase === 'win') {
    progress.stars[id] = Math.max(progress.stars[id] ?? 0, shot.stars ?? 1);
    progress.coached[id] = true;
    sound.play('target_hit');
    sound.play('win', { delay: 0.15 });
    // One rising note for each star, as they pop up on the card.
    for (let i = 1; i <= (shot.stars ?? 1); i++) sound.play(`star_${i}`, { delay: 1 + i * 0.15 });
  } else if (session.phase === 'stage') sound.play('stage_clear');
  else sound.play({ yoke: 'hit_yoke', wall: 'hit_wall' }[shot.kind] ?? 'miss');
  // After the third miss a hint comes by itself, and another after every second one.
  const n = misses();
  if (session.phase === 'miss' && settings.guide && n >= 3 && n % 2) state.hint = Math.min(LEVEL_TEXT[id].hints.length - 1, (n - 3) / 2);
  save();
  board.sync(session);
  updatePlay();
}

function placeMagnet(spot) {
  if (!spot) { toast(t('ไม่มีที่ว่างแล้ว', 'No free spot left')); return null; }
  const m = session.add(spot.x, spot.z);
  if (m) { state.placing = true; sound.play('place'); changed(); }
  return m;
}

// ---------------------------------------------------------------- pointer on the board
let drag = null, holding = false; // `holding`: − or + is kept pressed.
const within = (e, r) => e.clientY > r.top && e.clientX > r.left && e.clientX < r.right;
const overDock = (e) => within(e, $('dock').getBoundingClientRect());
// The spot where a magnet is taken out: the left part of the dock, round the tray.
const overBin = (e) => {
  const dock = $('dock').getBoundingClientRect(), r = $('tray')?.getBoundingClientRect();
  return !!r && within(e, { top: dock.top - 14 * scale, left: dock.left, right: r.right + 14 * scale });
};
// While a magnet is over the bottom bar a small picture of it follows the pointer,
// because the bar hides the magnet itself.
function showGhost(m, e, on) {
  const view = board.magnets.get(m.id);
  if (view) view.group.visible = !on;
  $('ghost').hidden = !on;
  if (!on) return;
  $('ghost').dataset.sign = Math.sign(m.B) || m.side;
  put($('ghost'), e.clientX / scale, e.clientY / scale);
}
function beginDrag(m, e, offset, before = session.history.length) {
  drag = { kind: 'magnet', m, dx: offset[0], dz: offset[1], before, moved: false, x: e.clientX, y: e.clientY };
}
// As in version A16.20: drag to slide the table, middle mouse to turn it. The right
// button turns it too, for touchpads. On
// touch, one finger slides and two fingers turn, pinch and slide together.
const touches = new Map();
let pinch = null; // Set from the second finger until every finger has lifted.
$('board').addEventListener('pointerdown', (e) => {
  if (!['play', 'title'].includes(state.screen)) return;
  if (e.pointerType === 'touch') {
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch) return;
    if (touches.size === 2 && state.screen === 'play') {
      endDrag(true); // The first finger was not editing after all.
      pinch = twoFingerGeometry(...touches.values());
      $('board').setPointerCapture(e.pointerId);
      return;
    }
  }
  if (e.button > 2) return;
  e.preventDefault();
  document.activeElement?.blur?.();
  $('board').setPointerCapture(e.pointerId);
  if (e.button) {
    drag = { kind: 'orbit', x: e.clientX, y: e.clientY };
    board.dragged = true;
    return;
  }
  const id = state.screen === 'play' ? board.pick(e.clientX, e.clientY) : null;
  const m = id && session.mags.find((item) => item.id === id);
  if (m && session.editable && fixed()) toast(t('ขั้นนี้ตั้งไว้ให้แล้ว กดยิงได้เลย', 'This step is all set. Just fire.'));
  else if (m?.given && session.editable) toast(t('ตัวนี้ตั้งไว้ให้แล้ว', 'This one is already set.'));
  else if (m && session.editable) {
    if (session.selected !== id || state.placing) { state.placing = false; session.select(id); sound.play('select'); board.sync(session); updatePlay(); }
    const p = board.ground(e.clientX, e.clientY);
    if (!m.lockPos && p) { beginDrag(m, e, [m.x - p[0], m.z - p[1]]); return; }
  }
  // The title ring turns with a plain drag; a level slides.
  drag = { kind: state.screen === 'title' ? 'orbit' : 'pan', x: e.clientX, y: e.clientY };
  board.dragged = true;
});
$('board').addEventListener('contextmenu', (e) => e.preventDefault());
// Keep the middle button from starting the browser's own scrolling.
$('board').addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); });
$('board').addEventListener('wheel', (e) => { if (state.screen === 'play') { e.preventDefault(); board.zoom(Math.exp(-e.deltaY * 0.0012)); } }, { passive: false });
window.addEventListener('pointermove', (e) => {
  moveEyes(e);
  const touch = touches.get(e.pointerId);
  if (touch) Object.assign(touch, { x: e.clientX, y: e.clientY });
  if (pinch) {
    if (!touch || touches.size !== 2) return;
    const next = twoFingerGeometry(...touches.values()), delta = twoFingerDelta(pinch, next);
    if (delta) {
      board.orbit(-delta.rotation / 0.006);
      board.zoom(delta.zoom);
      board.drag(pinch.x, pinch.y, next.x, next.y);
    }
    pinch = next;
    return;
  }
  if (!drag) return;
  if (drag.kind === 'orbit' || drag.kind === 'pan') {
    if (drag.kind === 'orbit') board.orbit(e.clientX - drag.x, state.screen === 'title' ? 0 : e.clientY - drag.y);
    else board.drag(drag.x, drag.y, e.clientX, e.clientY);
    Object.assign(drag, { x: e.clientX, y: e.clientY });
    return;
  }
  if (drag.pointer !== undefined && drag.pointer !== e.pointerId) return;
  if (drag.kind === 'field') { slideField(e); return; }
  if (drag.kind === 'turn') { swingMagnet(e); return; }
  if (drag.kind === 'tray') {
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
    const p = board.ground(e.clientX, e.clientY);
    const before = session.history.length, m = p && session.add(p[0], p[1]);
    if (!m) { drag = null; return; }
    beginDrag(m, e, [0, 0], before);
    drag.fresh = true;
  }
  if (!drag.moved && !drag.fresh && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
  const p = board.ground(e.clientX, e.clientY), { m } = drag;
  if (!p) return;
  const was = `${m.x},${m.z}`;
  drag.moved = true;
  state.moving = true;
  session.move(m.id, p[0] + drag.dx, p[1] + drag.dz);
  const bin = overBin(e), wasBin = state.bin;
  if (!bin) drag.left = true; // A magnet fresh from the tray first has to leave it.
  state.bin = !drag.fresh || drag.left ? (bin ? 'on' : 'show') : '';
  if (state.bin === 'on' && wasBin !== 'on') sound.play('ui_tap');
  showGhost(m, e, bin || overDock(e));
  if (was !== `${m.x},${m.z}`) changed();
  else updatePlay();
});
// Where the pointer is, seen from the middle of the strength control, in degrees.
function pointerAngle(e, centre = capCentre) {
  const at = centre(board.magnetBox(cap.id));
  return Math.atan2(e.clientY / scale - at.y, e.clientX / scale - at.x) / Math.PI * 180;
}
function slideField(e) {
  if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 3) return;
  drag.moved = true;
  document.activeElement?.blur?.();
  setField(fieldAt(cap.side, cap.size, pointerAngle(e) + drag.offset, MAX_FIELD));
}
// The magnet turns with the grip, in steps of 15 degrees or of 1 with Shift. The turn
// is measured on the table, so that the magnet follows the hand in the tilted view.
const tableAngle = (e, m) => { const p = board.ground(e.clientX, e.clientY); return p && Math.atan2(m.z - p[1], p[0] - m.x); };
function swingMagnet(e) {
  const m = session.magnet, now = m && tableAngle(e, m);
  if (!m || now === null || (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5)) return;
  drag.moved = true;
  drag.turned += Math.atan2(Math.sin(now - drag.last), Math.cos(now - drag.last));
  drag.last = now;
  drag.at = pointerAngle(e, turnCentre);
  const step = Math.PI / (e.shiftKey ? 180 : 12), angle = drag.from + Math.round(drag.turned / step) * step;
  if (Math.abs(angle - m.angle) > 1e-9 && session.rotate(m.id, angle - m.angle, `turn ${m.id}`)) { sound.play('rotate', { minGap: 0.08 }); changed(); }
}
let justSwung = false; // The click that ends a swing is not a tap on the grip.
function endDrag(cancelled, e) {
  const d = drag;
  drag = null;
  board.dragged = false;
  session?.settle();
  if (!d) return;
  if (session && state.screen === 'play') updatePlay();
  if (d.kind === 'orbit' || d.kind === 'pan') return;
  if (d.kind === 'field') { if (!cancelled && !d.moved && d.knob) $('bText').focus(); return; }
  if (d.kind === 'turn') { justSwung = d.moved; return; }
  if (d.kind === 'tray') { if (!cancelled) placeMagnet(session.openSpot()); return; }
  state.moving = false;
  state.bin = '';
  if ($('ghost')) showGhost(d.m, e, false);
  if (!d.moved) { updatePlay(); return; }
  const dropped = !cancelled && overBin(e), back = !cancelled && !dropped && overDock(e);
  if (cancelled || dropped || back || !d.m.seated) session.rewind(d.before);
  if (dropped) { if (!d.fresh && session.remove(d.m.id)) sound.play('remove'); }
  else if (cancelled || back) { /* Back where it was. */ }
  else if (!d.m.seated) {
    toast(session.level.girders.length ? t('วางลงบนฐานเส้นประนะ', 'Drop it on a dashed stand') : t('ตรงนี้มีของอยู่แล้ว วางซ้อนกันไม่ได้', 'Something is already there. Magnets cannot overlap.'));
  } else { state.placing = !!d.fresh; sound.play('place'); }
  changed();
}
function release(e, cancelled) {
  if (drag?.pointer !== undefined && drag.pointer !== e.pointerId) return;
  touches.delete(e.pointerId);
  if (pinch) { if (!touches.size) pinch = null; return; }
  endDrag(cancelled, e);
}
window.addEventListener('pointerup', (e) => release(e, false));
window.addEventListener('pointercancel', (e) => release(e, true));

// Saeng Ja's open eye follows the pointer.
function moveEyes(e) {
  if (calm()) return;
  for (const eye of document.querySelectorAll('.eye')) {
    const r = eye.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2, d = Math.hypot(dx, dy) || 1;
    const k = Math.min(1, d / 160) * 5;
    eye.firstElementChild.style.transform = `translate(${dx / d * k}px,${dy / d * k}px)`;
  }
}

// ---------------------------------------------------------------- actions
const actions = {
  start: () => go(progress.seenStory ? 'world' : 'story'),
  go: (screen) => go(screen),
  storyNext: () => { if (state.story < STORY.length - 1) { state.story++; render(); } else actions.storySkip(); },
  storySkip: () => {
    progress.seenStory = true;
    save();
    const back = state.storyFrom;
    state.storyFrom = null;
    if (back) { state.screen = back; render(); } else go('world');
  },
  lang: () => { settings.lang = settings.lang === 'th' ? 'en' : 'th'; settingsChanged(); },
  theme: () => { settings.theme = dark() ? 'light' : 'dark'; settingsChanged(); },
  help: (tab) => { state.helpTab = tab; renderOver(); },
  open: (name) => { if (state.screen === 'play' && session.phase === 'fly') { stopFlight(); updatePlay(); } state.over = name; renderOver(); },
  close: () => { state.over = null; renderOver(); },
  tab: (tab) => { state.tab = tab; renderOver(); },
  toggle: (key) => { settings[key] = !settings[key]; settingsChanged(); },
  set: (key, value) => { settings[key] = value; settingsChanged(); },
  wipe: () => { progress.stars = {}; progress.book = {}; progress.coached = {}; progress.seenStory = false; state.pick = state.mod = 1; session = null; visited.clear(); save(); go('title'); },
  mod: (i) => { state.mod = +i; render(); },
  pick: (i) => { state.pick = +i; render(); },
  play: (i) => openLevel(+i),
  book: () => go('book'),
  bookLv: (i) => { state.book = +i; state.bookShot = null; render(); },
  bookShot: (no) => { state.bookShot = +no; render(); },
  peekBook: () => { stopFlight(); state.bookFrom = 'play'; state.book = session.level.id; state.bookShot = null; state.screen = 'book'; render(); },
  bookBack: () => { state.screen = state.bookFrom === 'play' && session ? 'play' : 'ring'; render(); },
  fire,
  link: () => {
    if (session.link(!session.linked)) changed({ field: true }); else updatePlay();
    toast(session.linked ? t(`ปรับพร้อมกันทั้ง ${session.mags.length} ตัว`, `All ${session.mags.length} magnets now move together`) : t('ปรับทีละตัวแล้ว', 'Now one magnet at a time'));
  },
  line: () => { settings.line = !settings.line; save(); updatePlay(); },
  coachSkip: () => {
    for (const { id } of LEVELS) progress.coached[id] = true;
    save();
    openLevel(session.level.id);
  },
  coachAgain: () => {
    progress.coached = {};
    settings.guide = true;
    save();
    actions.close();
    if (state.screen === 'play') actions.reset();
    toast(t('การสอนจะขึ้นอีกครั้งในทุกด่าน', 'The guide will show again in every level'));
  },
  tipClose: () => { state.hint = -1; updatePlay(); },
  solve: () => {
    if (!session.solve(ANSWERS[session.level.id])) return;
    state.placing = false;
    changed({ field: true });
    toast(t('ตั้งให้แล้ว กดยิงได้เลย', 'All set. Press Fire'));
  },
  undo: () => {
    const { shots } = session;
    if (!session.undo()) return;
    toastEl.classList.remove('on');
    sound.play('place');
    if (session.shots === shots) { changed(); return; }
    Object.assign(state, { hint: -1, edited: false }); // A restart taken back, trails and all.
    showSession();
  },
  keep: () => { session.keepAdjusting(); state.edited = false; state.hint = -1; board.stopShot(); board.sync(session); updatePlay(); },
  remove: () => { if (session.magnet && session.remove(session.magnet.id)) { sound.play('remove'); changed(); } },
  turn: (d) => {
    const m = session.magnet;
    if (!m) return;
    if (session.rotate(m.id, d * Math.PI / (lastShift ? 180 : 12))) { sound.play('rotate'); changed(); }
    else if (session.editable && !m.lockPos && !session.level.girders.length) toast(t('หมุนไม่ได้ จะไปทับของข้างๆ', 'No room to turn here.'));
  },
  slot: (i) => { placeMagnet(session.level.girders[i]); },
  speed: () => { state.speed = state.speed === 1 ? 2 : state.speed === 2 ? 0.5 : 1; board.setSpeed(state.speed); updatePlay(); },
  reset: () => {
    stopFlight();
    session.restart();
    Object.assign(state, { hint: -1, edited: false });
    board.stopShot();
    showSession();
    if (session.canUndo) toast(t('เริ่มใหม่แล้ว กดย้อนกลับได้ถ้าเปลี่ยนใจ', 'Started over. Undo brings it back.'));
  },
  recenter: () => { board.resetView(); updatePlay(); },
  view: () => { settings.view = settings.view === '3d' ? '2d' : '3d'; save(); board.setView(settings.view); updatePlay(); },
  phys: () => { state.phys = !state.phys; updatePlay(); },
  hint: () => { state.hint++; sound.play('mascot'); updatePlay(); },
  stage: () => { session.nextStage(); session.select(session.mags[0].id); state.edited = false; state.hint = -1; board.stopShot(); board.sync(session); updatePlay(); },
  ending: () => { state.mod = 1; state.arriving = true; go('world'); if (!calm()) sound.play('light_run'); },
};

function settingsChanged() {
  save();
  sound.apply(settings);
  applyTheme();
  render();
}

let lastShift = false;
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (e.target.matches('[data-scrim]')) { actions.close(); return; }
  if (!el || el.disabled) return;
  if (justSwung && el.id === 'grip') { justSwung = false; return; }
  lastShift = e.shiftKey;
  const [name, ...args] = el.dataset.act.split(':');
  // Buttons with a sound of their own are left to their action.
  if (!['fire', 'hint', 'slot', 'turn', 'remove', 'undo', 'ending'].includes(name)) {
    const page = ['storyNext', 'storySkip', 'book', 'bookLv', 'peekBook', 'bookBack'];
    sound.play(page.includes(name) ? 'page' : ['pick', 'mod', 'play'].includes(name) ? 'level_pick' : 'ui_tap');
  }
  actions[name](...args);
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'bRange') setField(+e.target.value);
  const key = e.target.dataset.vol;
  if (key) {
    settings[key] = +e.target.value;
    e.target.nextElementSibling.textContent = `${settings[key]}%`;
    sound.apply(settings);
    save();
  }
});
document.addEventListener('change', (e) => {
  if (e.target.id !== 'bText') return;
  const value = parseFloat(e.target.value.replace('−', '-').replace(',', '.'));
  if (Number.isFinite(value)) setField(value);
  e.target.blur();
  updatePlay();
});
document.addEventListener('focusin', (e) => { if (e.target.id === 'bText') e.target.select(); });

// Tray: drag to a spot, or tap to place at a free one.
document.addEventListener('pointerdown', (e) => {
  const tray = e.target.closest('#tray');
  if (tray && !tray.disabled && !e.button) { drag = { kind: 'tray', x: e.clientX, y: e.clientY }; e.preventDefault(); }
  const grip = e.target.closest('#grip'), band = e.target.closest('#knob, #band');
  justSwung = false;
  if ((grip || band) && !e.button && !drag && !pinch && session.magnet) {
    const common = { pointer: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
    if (grip) drag = { ...common, kind: 'turn', from: session.magnet.angle, last: tableAngle(e, session.magnet) ?? 0, turned: 0 };
    else if (document.activeElement !== $('bText') || e.target.id !== 'bText') {
      e.preventDefault();
      // The knob keeps its place under the finger; elsewhere it jumps to the finger.
      const knob = !!band.closest('#knob');
      drag = { ...common, kind: 'field', knob, offset: knob ? knobAngle(cap.side, cap.size, session.magnet.B, MAX_FIELD) - pointerAngle(e) : 0 };
      if (!knob) { drag.moved = true; slideField(e); }
    }
  }
  const hold = e.target.closest('[data-hold]');
  if (hold && !e.button) {
    const step = +hold.dataset.hold * fineStep();
    const nudge = (k = 1) => setField((session.magnet?.B ?? 0) + step * k);
    let n = 0;
    holding = true;
    nudge();
    const timer = setInterval(() => { if (++n > 4) nudge(n > 30 ? 5 : n > 14 ? 2 : 1); }, 70);
    const stop = () => { clearInterval(timer); holding = false; updatePlay(); window.removeEventListener('pointerup', stop); window.removeEventListener('pointercancel', stop); };
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (state.over) actions.close();
    else if (state.screen === 'play') actions.open('pause');
    return;
  }
  const el = document.activeElement;
  if ((e.key === 'Enter' || e.key === ' ') && !e.repeat && el?.dataset?.hold) { setField((session.magnet?.B ?? 0) + el.dataset.hold * fineStep()); e.preventDefault(); return; }
  if ((e.key === 'Enter' || e.key === ' ') && el?.id === 'tray') { placeMagnet(session.openSpot()); e.preventDefault(); return; }
  if (state.over && e.key === 'Tab') {
    const items = [...overEl.querySelectorAll('button, input')], first = items[0], last = items.at(-1);
    if (e.shiftKey && el === first) { last.focus(); e.preventDefault(); } else if (!e.shiftKey && el === last) { first.focus(); e.preventDefault(); }
    return;
  }
  if (state.screen !== 'play' || state.over || el?.matches('input:not([type="range"])')) return;
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') { actions.undo(); e.preventDefault(); return; }
  if (el?.matches('input') || e.ctrlKey || e.metaKey || e.altKey) return;
  const m = session.magnet, key = e.key.toLowerCase();
  if (key === ' ' && !el?.matches('button')) { if (!e.repeat) fire(); e.preventDefault(); }
  else if (key === 'arrowleft' || key === 'arrowright') { if (m) setField(m.B + (key === 'arrowleft' ? -1 : 1) * fineStep()); e.preventDefault(); }
  else if (key === 'q' || key === 'e') { lastShift = e.shiftKey; actions.turn(key === 'q' ? 1 : -1); }
  else if (key === 'delete' || key === 'backspace') actions.remove();
});
// One slide of the bar or one held key is one undo step.
document.addEventListener('change', () => session?.settle());
document.addEventListener('keyup', () => session?.settle());
systemDark.addEventListener('change', () => { if (settings.theme === 'auto') { applyTheme(); render(); } });
systemCalm.addEventListener('change', applyTheme);
// Some phone browsers change the frame's size (turning the phone, hiding their bars)
// without a resize event, which left the game drawn for the old size. So the board's own
// box is watched as well.
let sized = '';
function fit() {
  const size = `${innerWidth}x${innerHeight}`;
  if (size === sized || !innerWidth || !innerHeight) return;
  sized = size;
  layout();
  if (state.screen === 'title') showTitleRing();
  if (state.screen === 'play') updatePlay();
}
window.addEventListener('resize', () => { sized = ''; fit(); });
new ResizeObserver(fit).observe($('board'));

layout();
applyTheme();
render();
// The pole letters are drawn with the game's font: draw them again once it is there.
document.fonts.load('700 104px Kanit', 'NS').then(() => { if (board.titleRing) board.setTheme(board.palette); }, () => {});

// Handle for browser checks, as in the original game.
window.lightLab = { board, get session() { return session; }, get preview() { return preview; }, get coach() { return coach.step; } };
