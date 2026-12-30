// The level menu as one continuous screen: from the map, the other modules slide away,
// the chosen module's part grows into its level ring, and the levels appear round it.
// It works for any module whose map art marks `data-hub` and `data-hubart`, with the rest
// marked `data-away`, and whose level screen marks `data-hub` and `data-in`.
const EASE = 'cubic-bezier(.4, 0, .2, 1)';
const hubOf = (root) => root.querySelector('[data-hub]')?.getBoundingClientRect();
const play = (el, frames, duration, delay = 0) => el.animate(frames, { duration, delay, easing: EASE, fill: 'both' });
// The movement, in the units of the drawing, that takes the hub to another place on screen.
function moveTo(art, from, to) {
  const hub = art.querySelector('[data-hub]'), k = from.width / (2 * hub.r.baseVal.value);
  art.style.transformOrigin = `${hub.cx.baseVal.value}px ${hub.cy.baseVal.value}px`;
  return `translate(${(to.x + to.width / 2 - from.x - from.width / 2) / k}px, ${(to.y + to.height / 2 - from.y - from.height / 2) / k}px) scale(${to.width / from.width})`;
}
const away = (el) => ({ down: '0 240px', fade: '0 0' })[el.dataset.away] ?? '900px 0';

let leaving = null; // The copy of the map that is on its way out.
export function endZoom(screen) {
  if (!leaving) return;
  leaving.remove();
  leaving = null;
  screen.getAnimations({ subtree: true }).forEach((a) => a.cancel());
}

// Call with a function that draws the level screen into `screen`.
export function zoomIn(screen, draw) {
  endZoom(screen);
  const ghost = screen.cloneNode(true);
  ghost.id = 'leaving';
  ghost.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
  ghost.inert = true;
  draw();
  const from = hubOf(screen.parentNode.insertBefore(ghost, screen.nextSibling)), to = hubOf(screen);
  if (!from?.width || !to?.width) { ghost.remove(); return; }
  leaving = ghost;
  for (const el of ghost.querySelectorAll('[data-away]')) play(el, [{ translate: '0 0', opacity: 1 }, { translate: away(el), opacity: 0 }], 380);
  const art = ghost.querySelector('[data-hubart]');
  play(art, [{ transform: 'none' }, { transform: moveTo(art, from, to) }], 500, 240);
  play(ghost, [{ opacity: 1 }, { opacity: 0 }], 220, 700);
  play(screen, [{ opacity: 0 }, { opacity: 1 }], 220, 700);
  screen.querySelectorAll('[data-in="pop"]').forEach((el, i) => play(el, [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: getComputedStyle(el).scale }], 220, 800 + i * 25));
  let last;
  for (const el of screen.querySelectorAll('[data-in="side"]')) last = play(el, [{ translate: '520px 0', opacity: 0 }, { translate: '0 0', opacity: 1 }], 380, 820);
  const done = () => { if (leaving === ghost) endZoom(screen); };
  last.finished.then(done, () => {});
}

// The way back: the ring shrinks into its place and the other modules return.
export function zoomOut(screen, draw) {
  endZoom(screen);
  const from = hubOf(screen);
  draw();
  const art = screen.querySelector('[data-hubart]'), to = hubOf(screen);
  if (!from?.width || !to?.width) return;
  play(art, [{ transform: moveTo(art, to, from) }, { transform: 'none' }], 500).finished.then((a) => a.cancel(), () => {});
  for (const el of screen.querySelectorAll('[data-away]')) play(el, [{ translate: away(el), opacity: 0 }, { translate: '0 0', opacity: 1 }], 380, 220).finished.then((a) => a.cancel(), () => {});
}
