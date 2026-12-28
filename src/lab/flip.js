// Turning a magnet over about its long axis reverses its field and carries the
// yoke to the other side. Slow wind-up, fast swing, then a hard landing.
export const FLIP_SECONDS = 0.68;
const WIND_UP = 0.26;

export function flipEase(t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  if (t < WIND_UP) return -0.045 * Math.sin((Math.PI * t) / WIND_UP);
  return ((t - WIND_UP) / (1 - WIND_UP)) ** 2.3;
}

// Upright (0) for B > 0, turned over (PI) for B < 0. At zero it stays as it was.
export function flipTarget(B, current) {
  return B > 0 ? 0 : B < 0 ? Math.PI : current;
}

// Height needed so that the turning corners clear the stand.
export function flipLift(angle, halfHeight, reach) {
  return Math.max(0, halfHeight * Math.abs(Math.cos(angle)) + reach * Math.abs(Math.sin(angle)) - halfHeight);
}
