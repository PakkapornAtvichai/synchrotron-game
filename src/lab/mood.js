// Saeng Ja's face after a shot. It only ever tells what has already happened.
const NEAR_CM = 100;      // Flew past the target, but not by much.
const NEAR_DEGREES = 30;  // A ring that almost closed.

export function moodOf(session, edited) {
  if (session.phase === 'win' || session.phase === 'stage') return 'happy';
  const shot = session.lastShot;
  // A change to the magnets starts a new try.
  if (session.phase !== 'miss' || edited || shot?.stage !== session.stage) return null;
  if (shot.kind === 'angle' || shot.kind === 'closure') return 'close';
  if (['yoke', 'wall', 'loop'].includes(shot.kind)) return 'dizzy';
  const near = session.level.goalType === 'ring' ? Math.abs(360 - shot.turned) <= NEAR_DEGREES : shot.cm <= NEAR_CM;
  return near ? 'close' : null;
}

export const CRIES = {
  happy: ['เย้!', 'Yay!'],
  close: ['อุ๊ย เฉียดไป!', 'So close!'],
  dizzy: ['โอ๊ย!', 'Ouch!'],
};

// New eyes and mouths drawn over the mascot picture, in its own 320 × 320 pixels.
const BLUE = '#17a0da', INK = '#1d1d1f';
const EYES = [128.1, 201.9], Y = 86.9;
const each = (draw) => EYES.map(draw).join('');
const blankEyes = each((x) => `<circle cx="${x}" cy="${Y}" r="15" fill="#fff"/>`);
const blankMouth = '<rect x="145" y="93.5" width="39" height="27" rx="6" fill="#fff"/>';
const star = (cx, cy, R, r) => `<path d="${Array.from({ length: 10 }, (_, i) => {
  const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r : R;
  return `${i ? 'L' : 'M'}${(cx + q * Math.cos(a)).toFixed(1)} ${(cy + q * Math.sin(a)).toFixed(1)}`;
}).join('')}Z" fill="#ffc61a" stroke="#8a6500" stroke-width="1.5" stroke-linejoin="round"/>`;

const FACES = {
  happy: blankEyes + each((x) => star(x, Y, 12, 5.5)),
  close: blankEyes + blankMouth + each((x) => `<circle cx="${x}" cy="${Y}" r="10" fill="${BLUE}"/><circle cx="${x + 3}" cy="${Y - 3}" r="3" fill="#fff"/>`)
    + `<ellipse cx="165" cy="107" rx="7" ry="9" fill="${INK}"/><path d="M228 52c6 10 9 14 9 19a9 9 0 0 1-18 0c0-5 3-9 9-19Z" fill="#8fd3f4" stroke="#1673a8" stroke-width="2"/>`,
  dizzy: blankEyes + blankMouth + each((x) => `<path d="M${x} ${Y}a2.5 2.5 0 0 1 5 0a5 5 0 0 1-10 0a7.5 7.5 0 0 1 15 0a10 10 0 0 1-20 0" fill="none" stroke="${BLUE}" stroke-width="2.6" stroke-linecap="round"/>`)
    + `<path d="M149 109q5-7 11 0t11 0t10 0" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>${star(92, 58, 10, 4.5)}${star(234, 55, 8, 3.5)}`,
  think: blankEyes + blankMouth + each((x) => `<circle cx="${x + 4}" cy="${Y - 6}" r="6.5" fill="${BLUE}"/>`)
    + `<path d="M154 108h20" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/><text x="165" y="74" font-size="30" font-weight="700" text-anchor="middle" fill="${BLUE}">?</text>`,
};

// Every face is there from the start; the style sheet shows the one that applies.
export const MOOD_SVG = `<svg class="mood" viewBox="0 0 320 320" aria-hidden="true">${Object.entries(FACES).map(([name, art]) => `<g data-face="${name}">${art}</g>`).join('')}</svg>`;
