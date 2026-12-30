// The HTML of every screen. Behaviour is attached by data-act in main.js.
import { MODULES, LEVEL_TEXT, STORY } from './text.js';
import { LEVELS } from '../levels.js';
import { I, star } from './icons.js';
import { precisionTier, starsForMetrics } from '../precision-score.js';
import { bestShot } from './store.js';
import { mouse, hand, arrow, tip } from './pointers.js';
import { MOOD_SVG } from './mood.js';

const MASCOT = './creative/saengja-guide.png';
const attr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const pol = (cx, cy, r, a) => [cx + r * Math.cos(a * Math.PI / 180), cy + r * Math.sin(a * Math.PI / 180)];
const arc = (cx, cy, r, a0, a1) => {
  const p = pol(cx, cy, r, a0), q = pol(cx, cy, r, a1);
  return `M${p[0].toFixed(1)} ${p[1].toFixed(1)}A${r} ${r} 0 0 1 ${q[0].toFixed(1)} ${q[1].toFixed(1)}`;
};
const range = (n, from = 0) => Array.from({ length: n }, (_, i) => i + from);

export const btn = (label, act, cls = '', aria = '') =>
  `<button type="button" class="btn ${cls}" data-act="${act}"${aria ? ` aria-label="${attr(aria)}"` : ''}>${label}</button>`;
const round = (label, act, aria, cls = '') => btn(label, act, `round ${cls}`, aria);
const art = (inner, label) => `<svg class="art" role="img" aria-label="${attr(label)}" viewBox="0 0 1440 810">${inner}</svg>`;

// A magnet seen from above, as on the board: the pole face in its copper coil and
// the yoke along the outer side of the bend. `out` is the yoke's side: -1 up, 1 down.
function topMagnet(x, y, turn, w, h, { on = true, out = -1, stroke = 3, letter = '', letterUp = false, plate = 1 } = {}) {
  const yoke = h * 0.2, coil = Math.min(w, h) * 0.1, ink = `stroke="var(--line)" stroke-width="${stroke}"`;
  const face = `x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}"`;
  return `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${turn})">
    <rect x="${-w / 2 - coil}" y="${out < 0 ? -h / 2 - coil - yoke : h / 2 + coil}" width="${w + 2 * coil}" height="${yoke}" rx="${yoke * 0.2}" fill="${on ? '#4C5F82' : 'var(--track)'}" ${ink}/>
    <rect x="${-w / 2 - coil}" y="${-h / 2 - coil}" width="${w + 2 * coil}" height="${h + 2 * coil}" rx="${coil * 1.6}" fill="${on ? '#E6BF7E' : 'var(--card)'}" ${ink}/>
    <rect ${face} rx="4" fill="var(--card)"/><rect ${face} rx="4" fill="${on ? '#1D9AD0' : 'var(--off)'}" fill-opacity="${on ? plate : 0.5}" ${ink}/>
    ${letter ? `<text transform="rotate(${-turn})" y="${h * (letterUp ? -0.08 : 0.17)}" text-anchor="middle" font-size="${h * 0.48}" font-weight="700" fill="#FFFFFF" stroke="#27251F" stroke-width="${h * 0.07}" paint-order="stroke" stroke-linejoin="round">${letter}</text>` : ''}</g>`;
}

const signedField = (B) => (B > 0 ? '+' : '') + B.toFixed(Math.abs(B * 100 - Math.round(B * 100)) > 1e-6 ? 3 : 2).replace('-', '−');
// The field as in a physics book: a dot comes up out of the page, a cross goes down into it.
const signShape = (x, y, r, up) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none"/>${up ? `<circle cx="${x}" cy="${y}" r="${r * 0.22}"/>` : `<path d="M${x - r * 0.6} ${y - r * 0.6}l${r * 1.2} ${r * 1.2}m0 ${-r * 1.2}l${-r * 1.2} ${r * 1.2}"/>`}`;
const fieldSign = (B) => `<svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2">${signShape(11, 11, 8.5, B > 0)}</svg>`;
function fieldMarks(m, s, [x, y]) {
  if (!m.B) return '';
  const w = m.length * s, h = m.width * s, nx = Math.max(1, Math.floor(w / 27)), ny = Math.max(1, Math.floor(h / 27));
  let marks = '';
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) marks += signShape(+((i + 0.5) / nx * w - w / 2).toFixed(1), +((j + 0.5) / ny * h - h / 2).toFixed(1), 7, m.B > 0);
  return `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${(-(m.angle ?? 0) * 180 / Math.PI).toFixed(1)})" stroke="var(--text)" stroke-width="1.8" opacity=".6">${marks}</g>`;
}
// Arrowheads along a trail show which way the beam went.
function arrows(pts, px, color, spots) {
  const n = pts.length / 2, at = (i) => px(pts[i * 2], pts[i * 2 + 1]);
  if (n < 6) return '';
  return spots.map((f) => {
    const i = Math.min(n - 2, Math.max(1, Math.round(f * (n - 1)))), [x, y] = at(i), [ax, ay] = at(i - 1), [bx, by] = at(i + 1);
    return `<path transform="translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${(Math.atan2(by - ay, bx - ax) * 180 / Math.PI).toFixed(1)})" d="M15 0L-10 -13L-5 0L-10 13Z" fill="${color}" stroke="var(--card)" stroke-width="2.5"/>`;
  }).join('');
}

// The part of the table that the notebook draws: everything on it and every trail, with
// a metre to spare. The ring of level 4 fills only half of its table.
export function drawnArea({ bounds, start, launch, target, obstacles, preplaced }, shots) {
  const xs = [start.x, (launch ?? start).x], zs = [start.z];
  const add = (x, z, r = 0) => { xs.push(x - r, x + r); zs.push(z - r, z + r); };
  if (target) add(target.x, target.z, target.r ?? 0.3);
  for (const o of [...obstacles, ...preplaced, ...shots.flatMap((shot) => shot.magnets)]) add(o.x, o.z, Math.hypot(o.length, o.width) / 2);
  for (const { pts } of shots) for (let i = 0; i < pts.length; i += 2) add(pts[i], pts[i + 1]);
  return {
    minX: Math.max(bounds.minX, Math.min(...xs) - 1), maxX: Math.min(bounds.maxX, Math.max(...xs) + 1),
    minZ: Math.max(bounds.minZ, Math.min(...zs) - 1), maxZ: Math.min(bounds.maxZ, Math.max(...zs) + 1),
  };
}

export function createScreens(ctx) {
  const t = (th, en) => (ctx.settings.lang === 'en' ? en : th);
  const L = (pair) => pair[ctx.settings.lang === 'en' ? 1 : 0];
  const stars = () => ctx.progress.stars;
  const done = () => Object.keys(stars()).length;

  const top = (more = '', menu = 'settings') => `<div class="topright">${more}${btn(t('EN', 'ไทย'), 'lang', 'pill60', t('เปลี่ยนเป็นภาษาอังกฤษ', 'Switch to Thai'))}${round(ctx.dark() ? I.sun() : I.moon(), 'theme', t('สลับโหมดมืดหรือสว่าง', 'Switch dark or light'))}${round(I.gear(), `open:${menu}`, menu === 'pause' ? t('เมนูและตั้งค่า', 'Menu and settings') : t('ตั้งค่า', 'Settings'))}</div>`;
  const head = (small, title, act, aria) => `<div class="head">${round(I.back(), act, aria)}<div><small>${small}</small><h1>${title}</h1></div></div>`;
  const face = '<span class="disc"></span><span class="crop"><img src="' + MASCOT + '" alt=""><span class="eye"><i></i></span>' + MOOD_SVG + '</span>';
  const mascot = (text, act = '') => {
    const who = act
      ? `<button type="button" class="mascot" data-act="${act}" aria-label="${t('ขอคำใบ้จากน้องแสงจ้า', 'Ask Nong Saeng Ja for a hint')}">${face}</button>`
      : `<div class="mascot">${face}</div>`;
    return `<div class="bubble card" id="say" aria-live="polite">${text}</div>${who}`;
  };

  function title() {
    const going = done() ? LEVELS.find((l) => !stars()[l.id])?.id : 0; // The next level for a player who comes back.
    const finished = done() >= LEVELS.length; // Nothing left to start: the map is the way on.
    return `<div class="frame">
      <div class="titlebox"><div class="kicker">STCL · SYNCHROTRON</div><h1>First Bend to<br>Closed Orbit</h1><p>${t('ดัดลำอิเล็กตรอน แล้วพาแสงไปห้องทดลอง', 'Bend the beam, bring light to the lab')}</p>
      <div class="stack">${going ? btn(I.play(34) + `<span>${t(`เล่นต่อ ด่าน ${going}`, `Continue level ${going}`)}</span>`, `play:${going}`, 'lime xl') + btn(t('ดูแผนที่', 'See the map'), 'start') : btn(I.play(34) + `<span>${finished ? t('ดูแผนที่', 'See the map') : t('เริ่มเล่น', 'Start')}</span>`, 'start', 'lime xl')}${btn(t('วิธีเล่น', 'How to play'), 'open:help')}${ctx.progress.seenStory ? btn(I.film() + `<span>${t('ดูคัตซีนอีกครั้ง', 'Watch the intro again')}</span>`, 'go:story') : ''}${btn(t('เกี่ยวกับเกม', 'About'), 'open:about')}</div></div></div>
      ${top()}${mascot(t('สวัสดี เราแสงจ้า จะพาไปดูว่าแสงซินโครตรอนมาจากไหน', 'Hi, I am Saeng Ja! Let me show you where synchrotron light comes from.'))}`;
  }

  function story(step, replay) {
    const ink = 'stroke="var(--line)" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';
    const ring = `<circle cx="720" cy="310" r="170" fill="none" stroke="var(--track)" stroke-width="30"/>${range(8).map((i) => { const [x, y] = pol(720, 310, 170, i * 45 - 67.5); return `<g class="pop" style="animation-delay:${0.25 + i * 0.12}s">${topMagnet(x, y, i * 45 + 22.5, 72, 52, { on: i < 1, stroke: 4 })}</g>`; }).join('')}<circle cx="720" cy="310" r="170" fill="none" stroke="var(--card)" stroke-width="17"/><circle cx="720" cy="310" r="170" fill="none" stroke="var(--blue)" stroke-width="9" class="draw" pathLength="100"/>`;
    // Seen from above: the beam bends left, light keeps going along the tangent.
    const path = 'M330 385H620A260 260 0 0 0 769 338L1010 169';
    const pics = [
      `<g class="pop"><path d="M470 400C420 280 500 200 640 190C650 330 590 420 470 400Z" fill="var(--lime)" ${ink}/><path d="M470 400C520 330 560 280 610 230" fill="none" ${ink}/></g>
       <g class="pop" style="animation-delay:.25s"><g transform="rotate(-28 760 300)"><rect x="680" y="262" width="160" height="76" rx="38" fill="var(--card)" ${ink}/><path d="M760 262h42a38 38 0 010 76h-42z" fill="var(--red)" ${ink}/></g></g>
       <g class="pop" style="animation-delay:.5s"><path d="M900 250h-26M900 300h-26M900 350h-26M1046 250h26M1046 300h26M1046 350h26" ${ink}/><rect x="900" y="225" width="146" height="150" rx="18" fill="var(--blue)" ${ink}/><rect x="940" y="265" width="66" height="70" rx="10" fill="var(--card)" ${ink}/></g>`,
      `${topMagnet(695, 355, 0, 210, 170, { out: 1, stroke: 4, letter: 'S', letterUp: true, plate: 0.75 })}
       <path class="fan" d="M697 374L1132 262L1098 172Z" fill="var(--photon)" opacity=".55"/><path class="fan" d="M697 374L1115 217" stroke="var(--photon)" stroke-width="9" stroke-linecap="round" stroke-dasharray="1 24" fill="none"/>
       <path class="draw" pathLength="100" d="${path}" fill="none" stroke="#FFFFFF" stroke-width="20" stroke-linecap="round"/><path class="draw" pathLength="100" d="${path}" fill="none" stroke="#0086C4" stroke-width="11" stroke-linecap="round"/><circle r="17" fill="var(--lime)" ${ink}>${ctx.calm() ? '' : `<animateMotion dur="1.8s" repeatCount="indefinite" path="${path}"/>`}</circle>`,
      ring,
    ];
    const s = STORY[step], last = step === STORY.length - 1, leave = replay ? t('กลับ', 'Back') : t('ข้าม', 'Skip');
    return `<div class="frame">${art(pics[step], L(s.title))}
      <div class="storybox card"><div class="crop static"><img src="${MASCOT}" alt=""></div><div><h1>${L(s.title)}</h1><p>${L(s.text)}</p></div>${btn(last ? (replay ? t('จบแล้ว กลับ', 'Done') : t('ไปกันเลย', 'Let’s go')) : t('ต่อไป', 'Next'), 'storyNext', 'lime')}</div>
      <div class="dots" aria-hidden="true">${range(STORY.length).map((i) => `<i class="${i === step ? 'on' : ''}"></i>`).join('')}</div></div>
      <div class="topright">${btn(leave, 'storySkip')}</div>`;
  }

  // `arriving` plays the ending of level 4: the light leaves the ring for module 2.
  function world(mod, arriving) {
    const cx = 470, cy = 420, r = 170, by = cy - r, n = done(), full = n >= 4;
    const line = 'stroke-width="3" stroke-linejoin="round"';
    let o = `<g data-hubart><circle cx="${cx}" cy="${cy + 8}" r="${r}" fill="none" stroke="var(--shade)" stroke-width="66" opacity=".5"/><circle data-hub cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--line)" stroke-width="62"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--card)" stroke-width="56"/>`;
    for (const id of [1, 2, 3, 4]) if (stars()[id]) o += `<path d="${arc(cx, cy, r, -112 + (id - 1) * 45, -68 + (id - 1) * 45)}" fill="none" stroke="var(--lime)" stroke-width="56"/>`;
    if (!full) o += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--off)" stroke-width="4" stroke-dasharray="8 12"/>`;
    for (const i of range(8)) {
      const [x, y] = pol(cx, cy, r, i * 45 - 67.5);
      o += topMagnet(x, y, i * 45 + 22.5, 60, 48, { on: full });
    }
    if (full) o += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#FFFFFF" stroke-width="13"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#0086C4" stroke-width="8"/>`;
    const off = 'stroke="var(--off)"', dim = 'fill="var(--track)"';
    o += '</g><g data-away>';
    o += `<path class="${arriving ? 'arrive' : ''}" d="M${cx + 10} ${by}L800 ${by - 44}V${by + 44}Z" ${full ? 'fill="var(--photon)" fill-opacity=".7"' : dim} ${off} ${line}/>`;
    if (arriving && !ctx.calm()) {
      // One lap with the electrons, then straight on as light.
      const lap = `M${cx} ${by}A${r} ${r} 0 0 0 ${cx} ${cy + r}A${r} ${r} 0 0 0 ${cx} ${by}`;
      o += `<circle class="bunch" r="15" fill="var(--lime)" stroke="var(--line)" stroke-width="3"><animateMotion dur="1.6s" fill="freeze" path="${lap}"/></circle>`;
      o += range(5).map((i) => `<circle class="flash" r="${11 - i}" fill="#FFB300" stroke="var(--line)" stroke-width="2" style="animation-delay:${1.5 + i * 0.13}s"><animateMotion begin="${1.5 + i * 0.13}s" dur=".7s" fill="freeze" path="M${cx} ${by}H800"/></circle>`).join('');
    }
    o += `<rect x="812" y="${by - 44}" width="262" height="82" rx="22" ${dim} ${off} ${line}/>${[846, 1040].map((x) => `<rect x="${x - 9}" y="${by - 54}" width="18" height="102" rx="8" fill="var(--card)" ${off} ${line}/>`).join('')}${[910, 977].map((x) => `<rect x="${x - 15}" y="${by - 22}" width="30" height="38" rx="6" transform="rotate(28 ${x} ${by})" fill="var(--card)" ${off} ${line}/>`).join('')}`;
    o += `<rect x="1096" y="${by - 100}" width="286" height="144" rx="22" ${dim} ${off} ${line}/><rect x="1216" y="${by - 28}" width="30" height="50" rx="8" fill="var(--card)" ${off} ${line}/><path d="M1231 ${by + 22}V${by + 42}" ${off} stroke-width="4"/><rect x="1294" y="${by - 62}" width="62" height="80" rx="10" fill="var(--card)" ${off} ${line}/><path d="M1304 ${by + 2}l10-28 9 14 8-34 14 48" fill="none" ${off} ${line}/>`;
    o += '</g>';
    const tags = [[1, cx - 90, cy - 32, t('วงแหวน', 'Ring')], [2, 690, 318, t('แสง', 'Light')], [3, 860, 318, t('ท่อลำแสง', 'Beamline')], [4, 1156, 318, t('สถานี', 'Station')]]
      .map(([i, x, y, name]) => `<button type="button" class="modtag ${mod === i ? 'on' : ''} ${arriving && i === 2 ? 'reached' : ''}" aria-pressed="${mod === i}" data-act="${i === 1 ? 'go:ring' : `mod:${i}`}" data-away="${i === 1 ? 'fade' : 'side'}" style="left:${x}px;top:${y}px"><b class="${i === 1 && full ? 'done' : ''}">${i}</b>${name}</button>`).join('');
    const M = MODULES[mod];
    const say = mod === 1
      ? (full ? t('วงแหวนครบแล้ว! แสงแรกวิ่งไปถึงโมดูล 2 แล้ว เห็นไหม', 'The ring is ready! The first light has reached module 2.') : t('แสงเริ่มจากวงแหวนตรงนี้ ไปดัดลำแรกกัน', 'It all starts at this ring. Let us bend the first beam!'))
      : t('แสงยังมาไม่ถึงตรงนี้ ต้องสร้างวงแหวนก่อนนะ', 'No light here yet. The ring comes first!');
    return `<div class="frame"><div class="stage">${art(o, t('แผนที่ 4 โมดูล จากวงแหวนถึงสถานีทดลอง', 'Map of 4 modules, from ring to station'))}${tags}</div>
      <div class="modcard card" data-away="down"><div><div class="kicker">${t('โมดูล', 'Module')} ${mod}</div><h2>${L(M.name)}</h2><p>${L(M.text)}</p></div>${mod === 1 ? btn(I.play(28) + `<span>${t('เข้าไปดู', 'Go in')}</span>`, 'go:ring', 'lime big') : `<div class="soon">${t('เร็วๆ นี้', 'Coming soon')}</div>`}</div></div>
      ${head('First Bend to Closed Orbit', t('เส้นทางของแสง', 'The path of light'), 'go:title', t('กลับหน้าแรก', 'Back to title'))}${top(round(I.book(), 'go:book', t('ดูผลที่ยิง', 'See your shots')))}${mascot(say)}`;
  }

  function ring(pick) {
    const cx = 580, cy = 432, r = 232;
    let o = `<circle data-hub cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--track)" stroke-width="60"/>`, nodes = '';
    for (const i of range(8, 1)) {
      const a = -90 + (i - 1) * 45, [x, y] = pol(cx, cy, r, a), got = stars()[i] || 0, real = i <= 4;
      if (got) o += `<path d="${arc(cx, cy, r, a - 21.5, a + 21.5)}" fill="none" stroke="var(--line)" stroke-width="66"/><path d="${arc(cx, cy, r, a - 21, a + 21)}" fill="none" stroke="var(--lime)" stroke-width="60"/>`;
      o += `<path d="${arc(cx, cy, r, a - 21, a + 21)}" fill="none" stroke="var(--${got ? 'blue' : 'off'})" stroke-width="${got ? 8 : 4}"${got ? '' : ' stroke-dasharray="8 11"'}/>`;
      if (pick === i) o += `<circle class="halo" cx="${x}" cy="${y}" r="54" fill="none" stroke="var(--blue)" stroke-width="6"/>`;
      nodes += `<button type="button" data-in="pop" class="node ${got ? 'got' : ''} ${real ? '' : 'later'}" aria-pressed="${pick === i}" aria-label="${t('ด่าน', 'Level')} ${i}${real ? `, ${got} ${t('ดาว', 'stars')}` : ''}" data-act="pick:${i}" style="left:${x - 42}px;top:${y - 42}px">${i}</button>`;
      if (real) nodes += `<div class="nodestars" data-in="pop" aria-hidden="true" style="left:${x - 46}px;top:${y + 48}px">${range(3).map((n) => star(n < got, 24)).join('')}</div>`;
    }
    o += `<circle cx="${cx}" cy="${cy}" r="104" fill="var(--card)" stroke="var(--line)" stroke-width="3"/><text x="${cx}" y="${cy + 6}" text-anchor="middle" font-size="58" font-weight="700" fill="var(--text)">${done()}/${LEVELS.length}</text><text x="${cx}" y="${cy + 40}" text-anchor="middle" font-size="18" fill="var(--sub)">${t('ด่านที่ผ่านแล้ว', 'levels done')}</text>`;
    const T = LEVEL_TEXT[Math.min(pick, 5)];
    const say = done() >= 4 ? t('ครบทั้งสี่ด่านแล้ว สุดยอด! กลับไปเก็บสามดาวได้นะ', 'All four levels done! Come back for three stars any time.')
      : done() ? t(`ติดตั้งแล้ว ${done()} ส่วน ไปต่อกันเลย!`, `${done()} ring part${done() > 1 ? 's' : ''} installed. Keep going!`)
        : t('วงแหวนยังว่างอยู่ เริ่มจากด่าน 1 นะ', 'The ring is empty. Start with level 1!');
    return `<div class="frame"><div class="stage">${art(o, t('วงแหวนเลือกด่าน', 'Level ring'))}${nodes}</div>
      <div class="pickcard card" data-in="side"><div class="kicker">${t('ด่าน', 'Level')} ${pick}</div><h2>${L(T.name)}</h2><p>${L(T.goal)}</p><div class="learn"><b>${t('จะได้เรียนรู้', 'You will learn')}</b><span>${L(T.learn)}</span></div><div class="grow"></div>${pick <= 4 ? btn(I.play(34) + `<span>${t('เล่นด่านนี้', 'Play')}</span>`, `play:${pick}`, 'lime xl') : `<div class="soon">${t('เร็วๆ นี้', 'Coming soon')}</div>`}</div></div>
      ${head(t('โมดูล 1', 'Module 1'), t('สร้างวงแหวน', 'Build the ring'), 'go:world', t('กลับแผนที่ใหญ่', 'Back to the map'))}${top(round(I.book(), 'go:book', t('ดูผลที่ยิง', 'See your shots')))}${mascot(say)}`;
  }

  function play(session) {
    const { id, inventory, girders } = session.level, T = LEVEL_TEXT[id];
    const tool = (inner, act, label, extra = '') => `<div class="tool" data-tool="${act}"><button type="button" class="btn round flat" data-act="${act}" aria-label="${attr(label)}" ${extra}>${inner}</button><span aria-hidden="true">${label}</span></div>`;
    const tray = inventory
      ? `<button type="button" class="tray" id="tray" aria-label="${t('หยิบแม่เหล็ก', 'Take a magnet')}"><span class="chip"><i></i><i></i></span><span><b id="left"></b><small>${t('ลากไปวาง', 'Drag to place')}</small></span><span class="bin" aria-hidden="true">${I.close()}<em class="far">${t('ลากมาลบ', 'Remove here')}</em><em class="near">${t('ปล่อยเลย', 'Let go')}</em></span></button>`
      : '';
    return `<div id="play">
      <div id="slots">${girders.map((g, i) => `<button type="button" class="slot" data-act="slot:${i}" aria-label="${t('วางแม่เหล็กที่ฐาน', 'Place a magnet on stand')} ${i + 1}">+</button>`).join('')}</div>
      <div class="toplevel">${round(I.back(), 'go:ring', t('กลับไปเลือกด่าน', 'Back to levels'))}</div>
      <div class="mission card"><b class="no">${id}</b><div><small>${L(T.name)}</small><h1 id="goal">${L(T.goal)}</h1></div><span class="gev" id="gev"></span></div>${T.stages ? `<ol id="stages">${T.stages.map((s, i) => `<li><b></b>${L(s.name)} <small>${session.level.stages[i].E} GeV</small></li>`).join('')}</ol>` : ''}<div class="slow" id="slow"></div>
      ${top(round(I.book(), 'peekBook', t('ดูผลที่ยิง', 'See your shots')), 'pause')}
      <div id="cap" role="group" aria-label="${t('ความแรงของแม่เหล็ก', 'Magnet strength')}">
        <svg id="band" aria-hidden="true"></svg>
        <button type="button" class="ringbtn neg" id="minus" data-hold="-1" aria-label="${t('ลดค่า B', 'Lower B')}">−</button>
        <button type="button" class="ringbtn pos" id="plus" data-hold="1" aria-label="${t('เพิ่มค่า B', 'Raise B')}">+</button>
        <input id="bRange" type="range" min="-2" max="2" step="0.01" aria-label="${t('แถบปรับค่า B', 'B slider')}">
        <label id="knob"><input id="bText" inputmode="decimal" autocomplete="off" aria-label="${t('ค่า B หน่วยเทสลา', 'B in tesla')}"><small>T</small></label>
        ${id >= 3 ? `<button type="button" class="ringbtn" id="copy" data-act="link" aria-pressed="true">${I.link()}<span>${t('ปรับพร้อมกัน', 'Set together')}</span></button>` : ''}
      </div>
      <div id="rot"><svg id="swing" aria-hidden="true"></svg><button type="button" class="ringbtn" id="grip" data-act="turn:-1" title="${t('ลากวนเพื่อหมุนแม่เหล็ก', 'Drag round to turn the magnet')}" aria-label="${t('หมุนแม่เหล็ก 15 องศา หรือลากวน', 'Turn the magnet 15 degrees, or drag round')}">${I.swing()}</button></div>
      <div id="miss" role="status"></div><div id="pass" role="status" hidden></div>
      <div class="dock card${inventory ? '' : ' bare'}" id="dock">${tray}<div class="tools">${tool(I.line(), 'line', t('เส้นไกด์', 'Guide line'))}${tool('1×', 'speed', t('ความเร็ว', 'Speed'), 'id="speed"')}${tool(I.undo(), 'undo', t('ย้อนกลับ', 'Undo'), 'id="undo"')}${tool(I.clear(), 'reset', t('เริ่มด่านใหม่', 'Restart'))}</div></div>
      <div class="firebase"></div><button type="button" id="fire" class="btn lime" data-act="fire"></button>
      <button type="button" class="btn round" id="recenter" data-act="recenter" aria-label="${t('กลับมุมกล้องเริ่มต้น', 'Reset the view')}" title="${t('กลับมุมกล้องเริ่มต้น', 'Reset the view')}" hidden>${I.recenter()}</button>
      <div class="bottomright">${btn(I.line() + `<span>${t('เส้นไกด์', 'Guide line')}</span>`, 'line', 'small60', t('เส้นไกด์', 'Guide line'))}${btn('', 'view', 'small60', t('สลับมุมมอง 2D หรือ 3D', 'Switch 2D or 3D view'))}${btn(`<i class="fx">ƒ</i><span>${t('ฟิสิกส์', 'Physics')}</span>`, 'phys', 'small60')}</div>
      <div id="phys" class="card" hidden></div>
      ${mascot('', 'hint')}<div id="ghost" aria-hidden="true" hidden><svg viewBox="0 0 90 84" width="90" height="84" stroke="#27251F" stroke-width="3" stroke-linejoin="round"><path class="low" d="M8 54L45 36L82 54L45 74Z"/><path d="M8 54V62L45 82L82 62V54L45 74Z" fill="#D8A860"/><path d="M8 24V32L45 52L82 32V24L45 44Z" fill="#D8A860"/><path class="high" d="M8 24L45 4L82 24L45 44Z"/></svg></div>
      <svg id="spots" aria-hidden="true" hidden></svg><svg id="point" aria-hidden="true" hidden></svg><div id="coach" aria-live="polite" hidden></div><div id="winhost"></div></div>`;
  }

  // The one line of help above the fire button: the lesson's sentence, or a hint.
  function coachLine(text) {
    return `<span class="face"><img src="${MASCOT}" alt="">${MOOD_SVG}</span><p>${t(text.split(' ').map((part) => `<span>${part}</span>`).join(' '), text)}</p><button type="button" class="quiet" data-act="coachSkip">${t('ข้ามการสอน', 'Skip')}</button>`;
  }
  function hintLine(text, { more, answer }) {
    return `<span class="face thinking"><img src="${MASCOT}" alt="">${MOOD_SVG}</span><p>${text}</p>${answer ? btn(t('ตั้งให้เลย', 'Set it for me'), 'solve', 'lime small') : ''}${more ? btn(t('ใบ้อีก', 'More'), 'hint', 'small') : ''}<button type="button" class="quiet" data-act="tipClose" aria-label="${t('ปิดคำใบ้', 'Close the hint')}">${I.close()}</button>`;
  }

  // The ring of the level map in small, with the part that this level adds.
  function ringPart(id) {
    const n = done(), part = (i) => `<path class="${i === id ? 'new' : stars()[i] ? 'got' : ''}" d="${arc(36, 36, 26, -89 + (i - 1) * 90, -1 + (i - 1) * 90)}"/>`;
    return `<svg class="ringpart" viewBox="0 0 72 72" role="img" aria-label="${t(`ต่อวงแหวนแล้ว ${n} จาก 4 ส่วน`, `${n} of 4 parts of the ring built`)}"><circle cx="36" cy="36" r="26" class="edge"/><circle cx="36" cy="36" r="26"/>${[1, 2, 3, 4].map(part).join('')}<circle cx="36" cy="36" r="26" class="beam"/></svg>`;
  }

  function winCard(session) {
    const { id } = session.level, shot = session.lastShot, T = LEVEL_TEXT[id], got = shot.stars ?? 1;
    const top = precisionTier(id, 3), near = shot.cm <= top.cm, straight = top.degrees === null || shot.degrees <= top.degrees;
    const off = `${t('คลาดจากกลางเป้า', 'Off centre by')} ${measure(shot.cm, top.cm)} cm${shot.degrees != null ? ` · ${t('เอียง', 'tilted')} ${measure(shot.degrees, top.degrees ?? Infinity)}°` : ''}`;
    const missing = !near && !straight ? t('ปรับให้ใกล้กลางเป้าและตรงขึ้นอีกนิด', 'Get closer to the centre and straighter')
      : !near ? t('ปรับให้ใกล้กลางเป้าขึ้นอีกนิด', 'Get closer to the centre') : t('ระยะได้แล้ว เหลือแค่เข้าให้ตรงขึ้น', 'Close enough! Now arrive straighter');
    return `<div class="wincard card" role="dialog" aria-label="${t('ผ่านด่านแล้ว', 'Level complete')}"><div class="stars" role="img" aria-label="${got}/3">${[1, 2, 3].map((i) => star(got >= i)).join('')}</div>
      ${ringPart(id)}<div class="soft center"><b>${t(`ยิงไป ${shot.no} ครั้ง`, `${shot.no} shot${shot.no > 1 ? 's' : ''} fired`)}</b><br><span>${off}</span>${got < 3 ? `<br><span>${missing}</span>` : ''}</div>
      <div><div class="kicker">${t('ค้นพบ', 'Discovered')}</div><p>${L(T.found)}</p></div><div class="grow"></div>
      ${id < 4 ? btn(t('ด่านต่อไป', 'Next level') + I.play(28), `play:${id + 1}`, 'lime xl') : btn(t('ดูวงแหวนที่สร้าง', 'See the ring'), 'ending', 'lime xl')}<div class="pair">${btn(t('ปรับต่อ', 'Adjust'), 'keep')}${btn(t('ดูผลที่ยิง', 'Your shots'), 'peekBook')}${btn(t('เลือกด่าน', 'Levels'), 'go:ring')}</div></div>`;
  }

  function stageCard(session) {
    const next = session.level.stages[session.stage + 1].E;
    // A banner over the dock, as in the first game: the table and the beam stay in view.
    const ring = (r, fill = 'none') => `<circle cx="36" cy="36" r="${r}" fill="${fill}"/>`;
    return `<div class="stagecard card" role="dialog" aria-label="${t('ผ่านขั้นที่ 1', 'Step 1 complete')}">
      <svg class="aim" viewBox="0 0 72 72" aria-hidden="true" stroke="var(--line)" stroke-width="3">${ring(32, 'var(--lime)')}${ring(20, 'var(--card)')}<path d="M36 6v60M6 36h60"/>${ring(5, 'var(--blue)')}</svg>
      <div class="say"><h2>${t('ผ่านขั้นที่ 1 แล้ว!', 'Step 1 done!')}</h2><p>${t(`ต่อไปเพิ่มพลังงานเป็น ${next} GeV ลำจะเลี้ยวยากขึ้น`, `Next, ${next} GeV. The beam gets harder to bend.`)}</p></div>
      <div class="go">${btn(t('ไปขั้นที่ 2', 'Go to step 2'), 'stage', 'lime big')}<button type="button" class="more" data-act="peekBook">${t('ดูผลละเอียด', 'See the results')}</button></div></div>`;
  }

  const measure = (value, limit) => value.toFixed(value > limit && +value.toFixed(1) <= limit ? 2 : 1);
  function starRule(id) {
    const { cm, degrees } = precisionTier(id, 3);
    return degrees === null ? t(`คลาดไม่เกิน ${cm} cm`, `within ${cm} cm`) : t(`คลาดไม่เกิน ${cm} cm และเอียงไม่เกิน ${degrees}°`, `within ${cm} cm and ${degrees}°`);
  }
  // How good a shot that reached the target was: stars, distance and tilt.
  function score(shot, level) {
    const stars = shot.kind === 'win' && shot.stage === level.stages.length - 1 ? starsForMetrics(level.id, shot.cm, shot.degrees) : null;
    if (shot.kind !== 'win' || !Number.isFinite(shot.cm)) return '';
    const top = precisionTier(level.id, 3);
    const tilt = Number.isFinite(shot.degrees) ? ` · ${measure(shot.degrees, top.degrees ?? Infinity)}°` : '';
    return `<span class="score">${stars ? `<span class="rank" role="img" aria-label="${stars}/3">${'★'.repeat(stars)}</span> ` : ''}${measure(shot.cm, top.cm)} cm${tilt}</span>`;
  }
  function outcome(shot, level) {
    if (shot.kind === 'win') return t('เข้าเป้า', 'On target');
    if (shot.kind === 'wall') return t('ชนผนัง', 'Hit a wall');
    if (shot.kind === 'yoke') return level.goalType === 'ring' ? t(`เลี้ยวได้ ${Math.abs(shot.turned).toFixed(0)}° แล้วชน yoke`, `Hit the yoke after ${Math.abs(shot.turned).toFixed(0)}°`) : t('ชน yoke', 'Hit the yoke');
    if (shot.kind === 'loop') return t('วนอยู่ในแม่เหล็ก', 'Stuck in a loop');
    if (shot.kind === 'angle') return t(`ถึงเป้าแต่เอียง ${shot.degrees.toFixed(0)}°`, `Reached it, tilted ${shot.degrees.toFixed(0)}°`);
    if (level.goalType === 'ring') {
      if (shot.kind === 'closure') return t(`ครบวง แต่คลาด ${shot.cm.toFixed(0)} cm ${shot.degrees.toFixed(1)}°`, `Full lap, off by ${shot.cm.toFixed(0)} cm, ${shot.degrees.toFixed(1)}°`);
      if (shot.turned < -1) return t('เลี้ยวผิดทาง', 'Turned the wrong way');
      return t(`เลี้ยวรวม ${Math.abs(shot.turned).toFixed(0)}° จาก 360°`, `Turned ${Math.abs(shot.turned).toFixed(0)}° of 360°`);
    }
    return t(`ห่างเป้า ${shot.cm.toFixed(0)} cm`, `Missed by ${shot.cm.toFixed(0)} cm`);
  }
  // All B values of a shot in as few words as possible.
  function fieldText(shot) {
    const values = shot.magnets.map((m) => signedField(m.B));
    if (!values.length) return t('ไม่มีแม่เหล็ก', 'no magnets');
    const same = values.every((v) => v === values[0]);
    return `${same ? values[0] + (values.length > 1 ? ` ×${values.length}` : '') : values.length > 3 ? t('หลายค่า', 'mixed') : values.join(' / ')} T`;
  }

  // `pickNo` is the shot whose magnets are drawn; the newest one unless a row is tapped.
  function book(id, pickNo = null) {
    const level = LEVELS[id - 1], shots = ctx.progress.book[id] ?? [], T = LEVEL_TEXT[id], b = drawnArea(level, shots);
    const s = Math.min(780 / (b.maxX - b.minX), 530 / (b.maxZ - b.minZ));
    const px = (x, z) => [402 + (x - (b.minX + b.maxX) / 2) * s, 277 + (z - (b.minZ + b.maxZ) / 2) * s];
    const boxOf = (m, style) => { const [x, y] = px(m.x, m.z); return `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${(-(m.angle ?? 0) * 180 / Math.PI).toFixed(1)})"><rect x="${-m.length * s / 2}" y="${-m.width * s / 2}" width="${m.length * s}" height="${m.width * s}" rx="10" stroke="var(--line)" stroke-width="2.5" ${style}/></g>`; };
    const path = (pts) => range(pts.length / 2).map((i) => px(pts[i * 2], pts[i * 2 + 1]).map((v) => v.toFixed(1)).join(',')).join(' ');
    // The card itself is the table: one plain colour, no grid.
    const [left, up] = px(b.minX, b.minZ), wide = (b.maxX - b.minX) * s, high = (b.maxZ - b.minZ) * s;
    let o = '';
    for (const w of level.obstacles) o += boxOf(w, 'fill="var(--track)"');
    const picked = shots.find((shot) => shot.no === pickNo) ?? shots.at(-1), magnets = picked?.magnets ?? level.preplaced;
    for (const m of magnets) o += boxOf(m, `fill="var(--${m.B < 0 ? 'red' : m.B > 0 ? 'blue' : 'off'})" fill-opacity=".35"`) + fieldMarks(m, s, px(m.x, m.z));
    const g = level.target ?? level.start, [gx, gy] = px(g.x, g.z), gr = (g.r ?? 0.3) * s;
    o += `<circle cx="${gx}" cy="${gy}" r="${gr}" fill="var(--lime)" stroke="var(--line)" stroke-width="2.5"/><circle cx="${gx}" cy="${gy}" r="${gr * 0.45}" fill="var(--card)" stroke="var(--line)" stroke-width="2.500"/><path d="M${gx - gr * 0.85} ${gy}h${gr * 1.7}M${gx} ${gy - gr * 0.85}v${gr * 1.7}" stroke="var(--line)" stroke-width="2"/><circle cx="${gx}" cy="${gy}" r="2.5" fill="var(--red)"/>`;
    const [sx, sy] = px((level.launch ?? level.start).x, level.start.z);
    o += `<circle cx="${sx}" cy="${sy}" r="9" fill="var(--card)" stroke="var(--line)" stroke-width="3"/>`;
    const colors = ['var(--off)', 'var(--sub)', '#B07CD8', '#F0A030', 'var(--red)', 'var(--red)'].slice(-Math.max(1, shots.length));
    const look = (shot, i) => (shot.kind === 'win' ? ['var(--blue)', ''] : [colors[i], i % 2 ? '3 10' : '12 9']);
    const line = (shot) => {
      const i = shots.indexOf(shot), [color, dash] = look(shot, i), on = shot === picked;
      return `<g opacity="${on ? 1 : 0.38}"><polyline points="${path(shot.pts)}" fill="none" stroke="${color}" stroke-width="${on ? 6.5 : 4.5}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${dash}"/>${arrows(shot.pts, px, color, on ? [0.25, 0.75] : [0.88])}</g>`;
    };
    for (const shot of shots) if (shot !== picked) o += line(shot);
    if (picked) o += line(picked);
    // The values, unless they are all the same on a crowded ring: the table has that one.
    if (magnets.length <= 4 || magnets.some((m) => m.B !== magnets[0].B)) {
      for (const m of magnets) {
        const [x, y] = px(m.x, m.z), a = m.angle ?? 0, low = (Math.abs(Math.sin(a)) * m.length + Math.abs(Math.cos(a)) * m.width) * s / 2;
        o += `<text x="${x.toFixed(1)}" y="${(y + low + 24).toFixed(1)}" text-anchor="middle" font-size="20" font-weight="700" fill="var(--text)" stroke="var(--card)" stroke-width="6" paint-order="stroke">${signedField(m.B)} T</text>`;
      }
    }
    const best = bestShot(level, shots);
    const rows = shots.map((shot, i) => { const [color, dash] = look(shot, i), got = score(shot, level); return `<tr class="${shot.kind === 'win' ? 'hit' : ''} ${shot === picked ? 'picked' : ''}" data-act="bookShot:${shot.no}"><td><svg aria-hidden="true" width="40" height="10"><path d="M4 5H36" stroke="${color}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${dash}"/></svg></td><td><button type="button" class="rowbtn" data-act="bookShot:${shot.no}" aria-pressed="${shot === picked}" aria-label="${t('ดูการยิงครั้งที่', 'Show shot')} ${shot.no}">${shot.no}</button>${level.stages.length > 1 ? `<small> · ${level.stages[shot.stage]?.E ?? ''} GeV</small>` : ''}</td><td><b>${fieldText(shot)}</b></td><td>${got || outcome(shot, level)}${shot === best ? ` <em>${t('ดีที่สุด', 'Best')}</em>` : ''}</td></tr>`; }).join('');
    const tabs = `<div class="seg" role="group" aria-label="${t('เลือกด่าน', 'Choose level')}">${[1, 2, 3, 4].map((i) => `<button type="button" aria-pressed="${i === id}" data-act="bookLv:${i}">${t('ด่าน', 'Level')} ${i}</button>`).join('')}</div>`;
    return `<div class="frame"><div class="bookart card"><svg role="img" aria-label="${t('ทุกการยิงซ้อนกัน', 'All shots overlaid')}" viewBox="${[left - 6, up - 6, wide + 12, high + 12].map((v) => v.toFixed(1)).join(' ')}">${o}</svg>${shots.length ? `<div class="fieldkey"><span>${fieldSign(1)}<i>${t('B ขึ้น (+)', 'B up (+)')}</i></span><span>${fieldSign(-1)}<i>${t('B ลง (−)', 'B down (−)')}</i></span></div>` : ''}${shots.length > 1 ? `<div class="fieldkey tip"><i>${t('แตะแถวเพื่อดูรอบนั้น', 'Tap a row to see that shot')}</i></div>` : ''}</div>
      <div class="booktable card"><table><thead><tr>${[t('เส้น', 'Line'), t('ครั้งที่', 'Shot'), t('สนาม B', 'Field B'), t('ผล', 'Result')].map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>${shots.length ? '' : `<p>${t('ยังไม่ได้ยิงในด่านนี้', 'No shots in this level yet')}</p>`}<div class="grow"></div><div class="soft law"><b class="formula">ρ = 3.3356 p / |B|</b><span>${t('ρ รัศมีโค้ง (m) · p โมเมนตัม (GeV/c) · B สนาม (T)', 'ρ radius (m) · p momentum (GeV/c) · B field (T)')}</span></div><p class="note" ${shots.length > 3 ? 'data-long' : ''}>${L(T.note)}</p><p class="rule">${t('3 ดาว', '3 stars')}: ${starRule(id)}</p></div></div>
      ${head(t('ผลการยิงแต่ละครั้ง', 'Every shot so far'), L(T.name), 'bookBack', t('ย้อนกลับ', 'Back'))}<div class="topright">${tabs}</div>
      <div class="bottomright"><div class="lawchip"><b>ρ = 3.3356 p / |B|</b><small>${t('3 ดาว', '3 stars')}: ${starRule(id)}</small></div>${btn(ctx.playing(id) ? t('กลับไปเล่นต่อ', 'Back to the level') : t('เล่นด่านนี้', 'Play this level'), ctx.playing(id) ? 'bookBack' : `play:${id}`, 'lime big')}</div>`;
  }

  // ---- dialogs ----
  const dialog = (name, title, inner, width) => `<div class="scrim" data-scrim><div class="dialog card" role="dialog" aria-modal="true" aria-label="${attr(title)}" style="width:${width}px"><div class="dlghead"><h2>${title}</h2>${btn(I.close(), 'close', 'round flat s52', t('ปิด', 'Close'))}</div>${inner}</div></div>`;
  const row = (label, note, control) => `<div class="row"><div><b>${label}</b>${note ? `<small>${note}</small>` : ''}</div>${control}</div>`;
  const sw = (key, label) => `<button type="button" class="switch" role="switch" aria-label="${attr(label)}" aria-checked="${ctx.settings[key]}" data-act="toggle:${key}"><span></span></button>`;
  const vol = (key, label) => `<label class="vol"><span>${label}</span><input type="range" min="0" max="100" value="${ctx.settings[key]}" data-vol="${key}"><output>${ctx.settings[key]}%</output></label>`;
  const seg = (key, items, label) => `<div class="seg" role="group" aria-label="${attr(label)}">${items.map(([value, text]) => `<button type="button" aria-pressed="${ctx.settings[key] === value}" data-act="set:${key}:${value}">${text}</button>`).join('')}</div>`;

  function settings(tab) {
    const tabs = [['sound', t('เสียง', 'Sound')], ['view', t('การแสดงผล', 'Display')], ['lang', t('ภาษา', 'Language')], ['game', t('การเล่น', 'Gameplay')], ['data', t('ข้อมูล', 'Data')]];
    const mute = t('ปิดเสียงทั้งหมด', 'Mute everything'), reduce = t('ลดการเคลื่อนไหว', 'Reduce motion'), guide = t('คำแนะนำจากน้องแสงจ้า', 'Tips from Saeng Ja');
    const panes = {
      sound: () => row(mute, '', sw('mute', mute)) + vol('music', t('เพลง', 'Music')) + vol('effects', t('เอฟเฟกต์', 'Effects')),
      view: () => row(t('ธีม', 'Theme'), '', seg('theme', [['light', t('สว่าง', 'Light')], ['dark', t('มืด', 'Dark')], ['auto', t('ตามเครื่อง', 'Auto')]], t('ธีม', 'Theme'))) + row(t('มุมมองกระดาน', 'Board view'), '', seg('view', [['3d', '3D'], ['2d', '2D']], t('มุมมองกระดาน', 'Board view'))) + row(reduce, t('ยิงแล้วเห็นผลทันที แม่เหล็กพลิกทันที', 'Shots and magnet flips finish at once'), sw('reduce', reduce)),
      lang: () => row(t('ภาษาในเกม', 'Game language'), t('เปลี่ยนได้ทันที ไม่ต้องเริ่มใหม่', 'Changes right away'), seg('lang', [['th', 'ไทย'], ['en', 'English']], t('ภาษาในเกม', 'Game language'))),
      game: () => row(guide, t('แตะที่น้องแสงจ้าเพื่อขอคำใบ้ได้เสมอ', 'You can always tap Saeng Ja for a hint'), sw('guide', guide)),
      data: () => row(t('ล้างความคืบหน้า', 'Clear progress'), t('ลบดาวและผลที่ยิง ให้ผู้เล่นคนถัดไปเริ่มใหม่', 'Removes stars and results for the next player'), btn(t('ล้าง', 'Clear'), 'open:wipe', 'small')) + row(t('เกี่ยวกับเกม', 'About'), '', btn(t('เปิดดู', 'Open'), 'open:about', 'small')),
    };
    return dialog('settings', t('ตั้งค่า', 'Settings'), `<div class="setgrid"><nav aria-label="${t('หมวดตั้งค่า', 'Settings sections')}">${tabs.map(([key, name]) => `<button type="button" aria-pressed="${tab === key}" data-act="tab:${key}">${name}</button>`).join('')}</nav><div class="soft pane">${panes[tab]()}</div></div><div class="pair foot">${btn(t('วิธีเล่น', 'How to play'), 'open:help')}${btn(I.film() + `<span>${t('ดูคัตซีนอีกครั้ง', 'Watch the intro again')}</span>`, 'go:story')}</div>`, 980);
  }

  function help(tab) {
    const touch = tab === 'touch';
    const ink = 'stroke="var(--line)" stroke-width="3"', wide = 'fill="none" stroke-linecap="round" stroke-width="6"';
    const point = (x, y, on = 'left', s = 0.8) => (touch ? hand(x, y, s) : mouse(x + 4, y + 4, on, s * 0.95));
    const mag = (x, y, turn = 0) => topMagnet(x, y, turn, 74, 46, { out: 1, letter: 'S' });
    const target = (x, y) => `<circle cx="${x}" cy="${y}" r="17" fill="var(--lime)" ${ink}/><circle cx="${x}" cy="${y}" r="6" fill="var(--card)" ${ink}/>`;
    const steps = [
      [`${mag(150, 78)}<path d="M96 112A62 62 0 0196 14" fill="none" stroke="var(--line)" stroke-width="26" stroke-linecap="round"/><path d="M96 112A62 62 0 0196 14" fill="none" stroke="var(--card)" stroke-width="20" stroke-linecap="round"/><path d="M75 60A62 62 0 0196 14" fill="none" stroke="var(--blue)" stroke-width="8" stroke-linecap="round"/><path d="M96 112A62 62 0 0175 66" fill="none" stroke="var(--red)" stroke-width="8" stroke-linecap="round"/><circle cx="80" cy="38" r="12" fill="var(--lime)" ${ink}/>${arrow('M46 84Q36 56 50 26')}${point(82, 42)}`,
        t('ปรับแรงแม่เหล็ก', 'Set the magnet'), touch ? t('ใช้นิ้วลากแถบโค้ง ขึ้นหรือลง', 'Slide the curved bar up or down') : t('กดค้างแล้วลากแถบโค้ง ขึ้นหรือลง', 'Hold and drag the curved bar')],
      [`<path d="M14 84H70" stroke="var(--blue)" ${wide}/>${mag(104, 82)}<path d="M66 84C110 84 140 70 196 36" stroke="#4CA72E" fill="none" stroke-width="5" stroke-dasharray="12 9"/>${target(208, 28)}`,
        t('ดูเส้นประ', 'Watch the dashed line'), t('เส้นประบอกว่าลำจะไปไหน เป็นสีเขียวเมื่อเข้าเป้า', 'It shows where the beam will go. Green means on target')],
      [`<circle cx="112" cy="58" r="46" fill="var(--lime)" ${ink}/><path d="M98 36l36 22-36 22z" fill="#27251F"/>${point(140, 66)}`, t('ยิง', 'Fire'), touch ? t('แตะปุ่มใหญ่ ยิงกี่ครั้งก็ได้', 'Tap the big button, as often as you like') : t('คลิกปุ่มใหญ่ ยิงกี่ครั้งก็ได้', 'Click the big button, as often as you like')],
    ];
    const tray = (x) => `<rect x="${x}" y="58" width="62" height="34" rx="17" fill="var(--card)" ${ink}/><rect x="${x + 18}" y="66" width="26" height="7" rx="3" fill="var(--blue)"/><rect x="${x + 18}" y="77" width="26" height="7" rx="3" fill="var(--red)"/>`;
    const small = (x, y, turn = 0) => topMagnet(x, y, turn, 44, 28, { out: 1 });
    const table = '<path d="M20 62L70 22L142 40L92 86Z" fill="var(--card)" stroke="var(--line)" stroke-width="3" stroke-linejoin="round"/>';
    const two = (a, b) => hand(...a, 0.62) + hand(...b, 0.62);
    const more = [
      [t('แม่เหล็ก', 'Magnets'), [
        [`${tray(6)}${small(124, 28)}${arrow('M46 52Q62 26 90 26')}${point(124, 30, 'left', 0.7)}`, t('ลากไปวาง', 'Drag to place')],
        [`${small(74, 56, -20)}${arrow('M36 40A44 44 0 01112 34')}${point(114, 40, 'left', 0.7)}`, t('ลากลูกศรเพื่อหมุน', 'Drag the arrow to turn')],
        [`<rect x="6" y="58" width="62" height="34" rx="17" fill="var(--red)" ${ink}/><path d="M30 68l14 14m0-14l-14 14" ${ink} stroke-linecap="round"/>${small(124, 28)}${arrow('M100 34Q74 34 60 50')}${point(124, 30, 'left', 0.7)}`, t('ลากคืนถาดเพื่อลบ', 'Drag back to remove')],
      ]],
      [t('มุมมอง', 'View'), touch ? [
        [`${table}${arrow('M64 52H108')}${hand(62, 52, 0.7)}`, t('นิ้วเดียว: เลื่อน', 'One finger: move')],
        [`${table}${arrow('M56 40A34 34 0 01104 38')}${arrow('M104 66A34 34 0 0156 68')}${two([60, 52], [102, 46])}`, t('สองนิ้วบิด: หมุน', 'Two fingers: turn')],
        [`${table}${arrow('M70 52L44 66')}${arrow('M90 46L118 32')}${two([62, 58], [104, 42])}`, t('สองนิ้วกาง: ซูม', 'Spread: zoom')],
      ] : [
        [`${table}${arrow('M44 52H72')}${mouse(96, 34, 'left', 0.95)}`, t('ลากพื้นโต๊ะ: เลื่อน', 'Drag the table: move')],
        [`${table}${arrow('M36 60A40 40 0 0166 26')}${mouse(96, 34, 'right', 0.95)}`, t('คลิกขวาลาก: หมุน', 'Right-drag: turn')],
        [`${table}${arrow('M66 54V30')}${arrow('M66 54V76')}${mouse(96, 34, 'wheel', 0.95)}`, t('ลูกกลิ้ง: ซูม', 'Wheel: zoom')],
      ]],
    ];
    const pick = `<div class="seg helpseg" role="group">${[['mouse', t('เมาส์', 'Mouse'), mouse(13, 3, 'left', 0.5)], ['touch', t('นิ้ว', 'Touch'), hand(9, 3, 0.58)]].map(([key, name, pic]) => `<button type="button" aria-pressed="${(key === 'touch') === touch}" data-act="help:${key}"><svg aria-hidden="true" width="34" height="32" viewBox="-3 0 34 32">${pic}</svg>${name}</button>`).join('')}</div>`;
    const keys = touch ? '' : `<p class="keys">${t('<kbd>Space</kbd> ยิง <kbd>←</kbd><kbd>→</kbd> ปรับแรง <kbd>Q</kbd><kbd>E</kbd> หมุน <kbd>Delete</kbd> เอาออก', '<kbd>Space</kbd> fire <kbd>←</kbd><kbd>→</kbd> strength <kbd>Q</kbd><kbd>E</kbd> turn <kbd>Delete</kbd> remove')}</p>`;
    return dialog('help', t('วิธีเล่น', 'How to play'), `<svg width="0" height="0" style="position:absolute">${tip}</svg>${pick}<div class="steps">${steps.map(([pic, name, text], i) => `<div class="soft"><svg aria-hidden="true" viewBox="0 -2 240 130">${pic}</svg><b>${i + 1}. ${name}</b><span>${text}</span></div>`).join('')}</div><div class="more">${more.map(([name, items]) => `<section class="soft"><b>${name}</b><div>${items.map(([pic, text]) => `<figure><svg aria-hidden="true" viewBox="0 0 160 100">${pic}</svg><figcaption>${text}</figcaption></figure>`).join('')}</div></section>`).join('')}</div><div class="helpfoot">${btn(t('ดูการสอนในด่านอีกครั้ง', 'Show the level guide again'), 'coachAgain', 'small')}${keys}${btn(t('เข้าใจแล้ว', 'Got it'), 'close', 'lime big')}</div>`, 1080);
  }

  const overs = {
    settings, help,
    pause: () => dialog('pause', t('เมนู', 'Menu'), `<div class="stack">${btn(I.play(28) + `<span>${t('เล่นต่อ', 'Resume')}</span>`, 'close', 'lime big')}${btn(t('วิธีเล่น', 'How to play'), 'open:help', 'big')}${btn(t('ตั้งค่า', 'Settings'), 'open:settings', 'big')}${btn(t('กลับไปเลือกด่าน', 'Back to levels'), 'go:ring', 'big')}</div>`, 460),
    wipe: () => dialog('wipe', t('ล้างความคืบหน้าทั้งหมด?', 'Clear all progress?'), `<p>${t('ดาวและผลที่ยิงทุกด่านจะหายไป เอากลับมาไม่ได้ ส่วนเสียง ภาษา และธีมยังอยู่เหมือนเดิม', 'All stars and results will be gone for good. Sound, language and theme stay as they are.')}</p><div class="pair">${btn(t('เก็บไว้ก่อน', 'Keep it'), 'close', 'big')}${btn(t('ล้างทั้งหมด', 'Clear everything'), 'wipe', 'danger big')}</div>`, 580),
    about: () => dialog('about', t('เกี่ยวกับเกม', 'About'), `<p>${t('สื่อการเรียนรู้แสงซินโครตรอน ผ่านการทดลองควบคุมลำอิเล็กตรอนด้วยสนามแม่เหล็ก', 'Learn about synchrotron light by steering an electron beam with magnets.')}</p><p class="sub">${t('แบบจำลองนี้ย่อความจริงให้เข้าใจง่าย ภาพแผนที่และวงแหวนเป็นภาพประกอบ ไม่ได้วาดตามสัดส่วนจริง ในเครื่องจริงเขากลับทิศสนามด้วยการกลับกระแสไฟฟ้า ไม่ได้พลิกแม่เหล็ก', 'This is a simplified model. The map and ring are illustrations, not drawn to scale. Real machines reverse a field by reversing the current, not by turning the magnet over.')}</p>`, 600),
  };

  return { t, L, coachLine, hintLine, title, story, world, ring, play, winCard, stageCard, book, outcome, fieldText, over: (name, arg) => overs[name](arg) };
}
