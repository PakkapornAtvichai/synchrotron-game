// Sounds through Web Audio: decoded ahead of time, so they start with the action.
// The files are made by scripts/generate-lab-sounds.py.
const EFFECTS = {
  ui_tap: 0.7, select: 0.7, place: 0.85, remove: 0.7, rotate: 0.7, field: 0.6, flip: 0.55, flip_swoosh: 0.7,
  fire: 0.8, hit_yoke: 0.7, hit_wall: 0.7, miss: 0.7, target_hit: 0.8, stage_clear: 0.9, win: 0.95,
  star_1: 0.8, star_2: 0.8, star_3: 0.8, mascot: 0.6, page: 0.7, level_pick: 0.7, light_run: 0.85,
};
const MUSIC = { file: 'music_loop.mp3', gain: 0.6, seconds: 40 };

export function createSound(settings) {
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return { apply() {}, play() {} };
  const ctx = new Context({ latencyHint: 'interactive' });
  const buses = {};
  for (const name of ['music', 'effects']) {
    buses[name] = ctx.createGain();
    buses[name].connect(ctx.destination);
  }
  const buffers = new Map();
  let last = {};

  const load = (file) => {
    if (!buffers.has(file)) {
      const job = fetch(new URL(`audio/lab/${file}`, document.baseURI))
        .then((r) => { if (!r.ok) throw new Error(`${file}: ${r.status}`); return r.arrayBuffer(); })
        .then((bytes) => ctx.decodeAudioData(bytes))
        .then((buffer) => { buffers.set(file, buffer); return buffer; });
      job.catch(() => {});
      buffers.set(file, job);
    }
    return Promise.resolve(buffers.get(file));
  };

  function start(buffer, bus, gain, loop = false, { delay = 0, rate = 1 } = {}) {
    const source = ctx.createBufferSource(), level = ctx.createGain();
    source.buffer = buffer;
    source.loop = loop;
    source.playbackRate.value = rate;
    level.gain.value = gain;
    source.connect(level).connect(buses[bus]);
    source.start(ctx.currentTime + delay);
    return { source, level };
  }

  async function startMusic() {
    try {
      const { source } = start(await load(MUSIC.file), 'music', MUSIC.gain, true);
      source.loopEnd = MUSIC.seconds; // Some decoders leave MP3 padding at the end.
    } catch { /* No music: the game plays on. */ }
  }

  let musicStarted = false;
  function wake() {
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    if (musicStarted) return;
    musicStarted = true;
    startMusic();
  }
  for (const type of ['pointerdown', 'keydown', 'click']) window.addEventListener(type, wake, { capture: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) ctx.suspend().catch(() => {});
    else if (musicStarted) ctx.resume().catch(() => {});
  });
  for (const file of [...Object.keys(EFFECTS).map((name) => `${name}.mp3`)]) load(file);

  function apply(s) {
    for (const name of Object.keys(buses)) {
      buses[name].gain.setTargetAtTime(s.mute ? 0 : (s[name] / 100) ** 1.5, ctx.currentTime, 0.03);
    }
  }
  apply(settings);

  return {
    apply,
    // delay: seconds from now. rate: above 1 raises the pitch.
    play(name, { minGap = 0, delay = 0, rate = 1 } = {}) {
      const buffer = buffers.get(`${name}.mp3`);
      if (!(buffer instanceof AudioBuffer) || ctx.state !== 'running') return;
      if (minGap && ctx.currentTime - (last[name] ?? -9) < minGap) return;
      last[name] = ctx.currentTime;
      start(buffer, 'effects', EFFECTS[name], false, { delay, rate });
    },
  };
}
