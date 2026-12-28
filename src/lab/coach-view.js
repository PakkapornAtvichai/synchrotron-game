// Shows the teaching: one sentence that never leaves its place above the fire button, and
// one mouse or finger at the thing to touch. Which step it is comes from coach.js.
import { BEAM_Y } from './magnet3d.js';
import { hand, mouse } from './pointers.js';

const $ = (id) => document.getElementById(id);
const PRESS = { fire: '#fire', band: '#cap', tray: '#tray', slot: '.slot', magnet: '#board' };
const IDLE = 6000; // The mouse or finger comes back when nothing happened for so long.

/**
 * ctx: { board, session(), layer(), rect(el), band() -> { knob, toward(dir), out },
 *        touch(), busy(), html(step) }
 */
export function createCoachView(ctx) {
  let step = null, drawn = '', touched = 0;
  const at = (x, z, y = BEAM_Y) => ctx.board.project(x, y, z);
  const waiting = () => touched && performance.now() - touched < IDLE;

  // Where the mouse or finger goes, and for a drag to where. In layer pixels.
  function aim() {
    const session = ctx.session();
    if (step.at === 'fire') { const box = ctx.rect($('fire')); return { from: [box.x + box.w * 0.74, box.y + box.h * 0.66] }; }
    if (step.at === 'band') {
      const band = ctx.band();
      if (!band) return null;
      const [ox, oy] = band.out, to = band.toward(step.dir);
      return { from: [band.knob[0] + ox, band.knob[1] + oy], to: [to[0] + ox, to[1] + oy] };
    }
    if (step.at === 'tray') { const box = ctx.rect($('tray')); return { from: [box.x + 38, box.y + box.h / 2], to: at(step.spot.x, step.spot.z), carry: true }; }
    if (step.at === 'slot') { const [g] = session.freeSlots(), [x, y] = at(g.x, g.z, 0); return { from: [x + 8, y + 6] }; }
    const m = session.mags.find((o) => o.id === step.mag);
    return { from: at(m.x, m.z), to: step.spot && at(step.spot.x, step.spot.z) };
  }

  // The frame lies on the table, also while a magnet is on its way to it.
  function frame() {
    if (!step.spot) return;
    const { length, width } = ctx.session().level.magnetSize, { x, z } = step.spot, l = length / 2 + 0.15, d = width / 2 + 0.15;
    const points = [[-l, -d], [l, -d], [l, d], [-l, d]].map(([a, b]) => at(x + a, z + b, 0).map((n) => n.toFixed(1)).join()).join(' ');
    if ($('spots').dataset.at === points) return;
    $('spots').dataset.at = points;
    $('spots').innerHTML = `<polygon points="${points}"/>`;
  }

  function point({ from: [x, y], to, carry }) {
    const pic = ctx.touch() ? hand(0, 0, 1.25) : mouse(6, 6, 'left', 1.15);
    const chip = carry ? '<g stroke="#27251F" stroke-width="3"><rect x="-24" y="-20" width="48" height="16" rx="5" fill="#00A3E0"/><rect x="-24" y="4" width="48" height="16" rx="5" fill="#EF5A68"/></g>' : '';
    const style = to ? `--dx:${(to[0] - x).toFixed(1)}px;--dy:${(to[1] - y).toFixed(1)}px` : '';
    $('point').innerHTML = `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)})"><g class="${to ? 'pull' : 'tap'}" style="${style}">${chip}${pic}</g></g>`;
  }

  return {
    get step() { return step; },
    set(next) {
      if (`${step?.id}${step?.dir}${step?.mag}` !== `${next?.id}${next?.dir}${next?.mag}`) { touched = 0; drawn = ''; }
      step = next;
      const { w, h } = ctx.layer();
      for (const id of ['spots', 'point']) { $(id).setAttribute('width', w); $(id).setAttribute('height', h); }
      $('spots').toggleAttribute('hidden', !step?.spot);
      $('point').toggleAttribute('hidden', !step || ctx.busy());
      const html = ctx.html(step);
      if ($('coach').dataset.html !== html) { $('coach').dataset.html = html; $('coach').innerHTML = html; }
      $('coach').hidden = !html;
    },
    // After every frame, as the camera or the control may have moved.
    place() {
      if (!step) return;
      frame();
      const off = ctx.busy() || waiting() || ctx.board.moving;
      $('point').toggleAttribute('hidden', !!off);
      if (off) return;
      const spot = aim(), key = JSON.stringify([spot, ctx.touch()], (_, v) => (typeof v === 'number' ? Math.round(v) : v));
      if (!spot || key === drawn) return;
      drawn = key;
      point(spot);
    },
    // The mouse or finger has done its job once the player has started.
    touch(target) { if (step && target.closest?.(PRESS[step.at])) touched = performance.now(); },
  };
}
