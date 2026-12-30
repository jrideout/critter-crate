// Keeps the games hard enough to be worth playing, and fair: pretend players try every level.
// careless players do the obvious thing, careful ones look a step ahead. Neither uses undo, hints or any other help.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { build, rng } from '../../src/rules';
import { levelDef } from '../../src/levels';
import { SNACK_LEVELS } from '../../src/snacklevels';
import type * as StacksFile from '../../src/stacks';
import type * as TrioFile from '../../src/trio';
import type * as DropFile from '../../src/drop';
import type * as Players from './players';

let P: typeof Players, S: typeof StacksFile, T: typeof TrioFile, D: typeof DropFile;
beforeAll(async () => {
  vi.stubGlobal('addEventListener', () => {});
  vi.stubGlobal('document', { addEventListener() {}, hidden: true });
  vi.stubGlobal('Path2D', class {});
  [P, S, T, D] = await Promise.all([import('./players'), import('../../src/stacks'), import('../../src/trio'), import('../../src/drop')]);
}, 60_000);
const share = (n: number, f: (k: number) => boolean) => Array.from({ length: n }, (_, k) => f(k)).filter(Boolean).length / n,
  range = (a: number, b: number) => Array.from({ length: b - a }, (_, i) => a + i);

describe('Crate Rescue', { timeout: 60_000 }, () => {
  it('every crate has a way out, and the solver behind the hints finds it', () => {
    for (const i of range(0, 80)) {
      const p = build(levelDef(i));
      expect(p.ok, `level ${i + 1}`).toBe(true);
      expect(Array.isArray(p.solve(p.start(), 4000)), `level ${i + 1}`).toBe(true);
    }
  });
  it('from the tenth level on, only about a quarter of the cubes can leave at any time', () => {
    for (const i of range(9, 64)) expect(P.openings(build(levelDef(i))), `level ${i + 1}`).toBeLessThan(0.36);
  });
  it('later crates trap a player who never looks ahead', () => {
    const stuck = range(12, 64).map(i => {
      const p = build(levelDef(i));
      return share(20, k => P.crate(p, rng(k), 99, 0).end === 'stuck');
    });
    expect(stuck.reduce((a, b) => a + b) / stuck.length).toBeGreaterThan(0.35);
  });
});
describe('Critter Stacks', { timeout: 120_000 }, () => {
  const wins = (i: number, careful: boolean, n: number) =>
    share(n, k => P.stacks(new S.StackGame(S.stackDef(i), i * 77 + 5 + k * 1013), rng(k + 9), careful).won);
  it('the first levels are gentle', () => {
    for (const i of range(0, 3)) expect(wins(i, false, 20), `level ${i + 1}`).toBeGreaterThan(0.85);
  });
  it('careless play loses more often than not on the later levels', () => {
    for (const i of range(14, 20)) expect(wins(i, false, 20), `level ${i + 1}`).toBeLessThan(0.5);
  });
  it('careful play wins most games on every level', () => {
    for (const i of range(0, 20)) expect(wins(i, true, 14), `level ${i + 1}`).toBeGreaterThan(0.5);
  });
});
describe('Tray Trio', { timeout: 120_000 }, () => {
  const wins = (i: number, careful: boolean) => share(20, k => P.trio(new T.TrioGame(T.trioDef(i), i * 53 + 9), rng(k + 9), careful));
  it('careless play fails the later levels', () => {
    for (const i of range(11, 20)) expect(wins(i, false), `level ${i + 1}`).toBeLessThan(0.3);
  });
  it('careful play wins', () => {
    for (const i of range(0, 20)) expect(wins(i, true), `level ${i + 1}`).toBeGreaterThan(0.4);
  });
});
describe('Snack Snapper', { timeout: 120_000 }, () => {
  it('no level needs split-second taps', () => {
    SNACK_LEVELS.forEach((d, i) => expect(P.relaxed(d, d.plan, 100, 7).fed, `level ${i + 1}`).toBeGreaterThan(0.85));
  });
  it('from the sixth level on, guessing rarely works', () => {
    SNACK_LEVELS.forEach((d, i) => i > 4 && expect(P.guess(d, 200).fed, `level ${i + 1}`).toBeLessThan(0.25));
  });
});
it('Critter Drop: a steady player gets some stars, but seldom all three', { timeout: 120_000 }, () => {
  const scores = range(0, 20).map(k => P.drop(new D.DropSim(k + 1), rng(k + 5)).score),
    [one, , three] = D.STEPS;
  expect(scores.filter(s => s >= one).length).toBeGreaterThan(17);
  expect(scores.filter(s => s >= three).length).toBeLessThan(12);
});
