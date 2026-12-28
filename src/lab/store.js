// Progress and settings of the Light Lab version, kept apart from the original
// game's saves so that both versions can be played in one browser.
import { starsForMetrics } from '../precision-score.js';

const KEY = 'lightlab.m1.v1';
export const KEEP_SHOTS = 6;

export const DEFAULT_SETTINGS = Object.freeze({
  theme: 'light', lang: 'th', mute: false, music: 60, effects: 85, reduce: false, guide: true, line: true, view: '3d',
});
const CHOICES = { theme: ['light', 'dark', 'auto'], lang: ['th', 'en'], view: ['3d', '2d'] };

export function cleanSettings(value) {
  const out = { ...DEFAULT_SETTINGS };
  for (const [key, fallback] of Object.entries(DEFAULT_SETTINGS)) {
    const v = value?.[key];
    if (CHOICES[key]) { if (CHOICES[key].includes(v)) out[key] = v; }
    else if (typeof fallback === 'boolean') { if (typeof v === 'boolean') out[key] = v; }
    else if (Number.isFinite(v)) out[key] = Math.max(0, Math.min(100, v));
  }
  return out;
}

export function cleanProgress(value) {
  const stars = {}, book = {}, coached = {};
  for (const id of [1, 2, 3, 4]) {
    const s = value?.stars?.[id];
    if (Number.isInteger(s) && s >= 1 && s <= 3) stars[id] = s;
    if (value?.coached?.[id] === true) coached[id] = true;
    if (Array.isArray(value?.book?.[id])) {
      book[id] = value.book[id].filter((shot) => Array.isArray(shot?.pts) && Array.isArray(shot?.magnets)).slice(-KEEP_SHOTS);
    }
  }
  return { stars, book, coached, seenStory: value?.seenStory === true };
}

// The best shot that finished the level: most stars, then nearest, then straightest.
export function bestShot(level, shots) {
  const stars = (s) => starsForMetrics(level.id, s.cm, s.degrees) ?? 0;
  return shots.filter((s) => s.kind === 'win' && s.stage === level.stages.length - 1)
    .toSorted((a, b) => stars(b) - stars(a) || a.cm - b.cm || (a.degrees ?? 0) - (b.degrees ?? 0))[0] ?? null;
}

// The notebook keeps the latest shots, and the best one even when it is older.
export function keepShots(level, shots) {
  const latest = shots.slice(-KEEP_SHOTS), best = bestShot(level, shots);
  return !best || latest.includes(best) ? latest : [best, ...latest.slice(1)];
}

// Every 10th point is plenty for the notebook drawing.
export function notebookEntry(shot) {
  const pts = [];
  for (let i = 0; i < shot.pts.length; i += 20) pts.push(+shot.pts[i].toFixed(2), +shot.pts[i + 1].toFixed(2));
  pts.push(+shot.end[0].toFixed(2), +shot.end[1].toFixed(2));
  const { no, stage, kind, cm, degrees, turned, magnets } = shot;
  return { no, stage, kind, cm, degrees, turned, magnets, pts };
}

export function loadStore(storage) {
  let raw = null;
  try { raw = JSON.parse(storage.getItem(KEY)); } catch { /* Missing, blocked or damaged: start fresh. */ }
  return { settings: cleanSettings(raw?.settings), progress: cleanProgress(raw?.progress) };
}

export function saveStore(storage, { settings, progress }) {
  try { storage.setItem(KEY, JSON.stringify({ settings, progress })); } catch { /* Playing still works without saving. */ }
}
