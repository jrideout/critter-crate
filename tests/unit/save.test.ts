import { describe, expect, it } from 'vitest';
import { App, KEEPS, type SaveData } from '../../src/app';

describe('App.clean sanitizes corrupted and partial saves', () => {
  it('repairs invalid day, met, keeps, taught, and modes fields', () => {
    const broken = {
      done: { x: 9, 0: 'three', 1: 7 },
      met: 'sleepy',
      keeps: [-1, 0, 2, 99, 'bad', 2],
      taught: 42,
      day: { d: 123, won: 'crate' },
      modes: { stacks: 5, snack: [], trio: null, drop: 'bad' },
      fluff: 'lots',
      hearts: -5,
      things: NaN,
      fam: null,
      fed: 'no',
      hat: [],
      days: { 120816: null },
      dtry: 'bad'
    } as unknown as SaveData;

    App.init(broken);

    expect(broken.done).toEqual({ 1: 3 });
    expect(broken.met).toEqual([]);
    expect(broken.keeps).toEqual([0, 2]);
    expect(broken.taught).toEqual([]);
    expect(broken.day).toEqual({ d: '', won: [] });
    expect(broken.modes).toEqual({
      stacks: { done: {}, tries: {} },
      snack: { done: {}, tries: {} },
      trio: { done: {}, tries: {} },
      starlight: { done: {}, tries: {} },
      drop: { best: 0 }
    });
    expect(broken.secret).toBe(false);
    expect(broken.fluff).toBe(0);
    expect(broken.hearts).toBe(0);
    expect(broken.things).toBe(0);
    expect(broken.dtry).toBeNull();
    expect(() => App.today()).not.toThrow();
    expect(() => App.stamp('crate')).not.toThrow();
  });

  it('filters invalid entries and deduplicates array fields', () => {
    const partial = {
      met: ['sleepy', 'bogus', 'sleepy', 'shy', 12],
      keeps: [0, KEEPS.length - 1, KEEPS.length, 0, 1.9],
      taught: ['snack', null, 'snack', 'trio'],
      day: { d: '2026-12-30', won: ['crate', 'bogus', 'crate', 'drop'], chest: 1 }
    } as unknown as SaveData;

    App.init(partial);

    expect(partial.met).toEqual(['sleepy', 'shy']);
    expect(partial.keeps).toEqual([0, KEEPS.length - 1, 1]);
    expect(partial.taught).toEqual(['snack', 'trio']);
    expect(partial.day).toEqual({ d: '2026-12-30', won: ['crate', 'drop'], chest: true });
  });
});
