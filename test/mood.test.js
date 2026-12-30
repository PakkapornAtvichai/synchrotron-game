import { describe, expect, test } from 'vitest';
import { LEVELS } from '../src/levels.js';
import { CRIES, MOOD_SVG, moodOf } from '../src/lab/mood.js';
import { PlaySession } from '../src/lab/session.js';

const shoot = (session) => { session.fire(); return session.land(); };
const withField = (level, B) => {
  const session = new PlaySession(level);
  session.setField(session.mags[0].id, B);
  return session;
};
const miss = (kind, more = {}, goalType = 'target') =>
  ({ phase: 'miss', stage: 0, level: { goalType }, lastShot: { stage: 0, kind, ...more } });

describe('Saeng Ja reacts to what happened', () => {
  test('no face before the first shot or in flight', () => {
    const session = new PlaySession(LEVELS[0]);
    expect(moodOf(session, false)).toBe(null);
    session.fire();
    expect(moodOf(session, false)).toBe(null);
  });

  test('happy on a real winning shot of level 1', () => {
    const level = LEVELS[0];
    const session = withField(level, level.solution[0].magnets[0].B);
    expect(shoot(session).kind).toBe('win');
    expect(moodOf(session, false)).toBe('happy');
  });

  test('the face goes once the magnets are changed', () => {
    const session = new PlaySession(LEVELS[1]);
    expect(shoot(session).kind).toBe('wall');
    expect(moodOf(session, false)).toBe('dizzy');
    expect(moodOf(session, true)).toBe(null);
  });

  test('near and far misses differ', () => {
    expect(moodOf(miss('out', { cm: 60 }), false)).toBe('close');
    expect(moodOf(miss('out', { cm: 400 }), false)).toBe(null);
    expect(moodOf(miss('angle'), false)).toBe('close');
    expect(moodOf(miss('closure', {}, 'ring'), false)).toBe('close');
    expect(moodOf(miss('out', { turned: 345 }, 'ring'), false)).toBe('close');
    expect(moodOf(miss('out', { turned: 90 }, 'ring'), false)).toBe(null);
    for (const kind of ['yoke', 'wall', 'loop']) expect(moodOf(miss(kind), false)).toBe('dizzy');
  });

  test('every mood has a face, and every shot mood has a cry in both languages', () => {
    for (const mood of ['happy', 'close', 'dizzy', 'think']) expect(MOOD_SVG).toContain(`data-face="${mood}"`);
    for (const mood of ['happy', 'close', 'dizzy']) expect(CRIES[mood]).toHaveLength(2);
  });
});
