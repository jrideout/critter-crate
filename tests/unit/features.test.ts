import { describe, expect, it } from 'vitest';
import { build } from '../../src/rules';
import { ISLANDS, LEVELS, levelDef } from '../../src/levels';
import { DropSim } from '../../src/dropsim';
import { StarGame, starDef } from '../../src/starsim';
import { App, type SaveData } from '../../src/app';

describe('Island 7 (Frost Peak) and Frost Packlings', () => {
  it('defines 7 islands with Frost Peak and 28 handcrafted levels', () => {
    expect(ISLANDS).toHaveLength(7);
    expect(ISLANDS[6].name).toBe('Frost Peak');
    expect(ISLANDS[6].air).toBe('snow');
    expect(LEVELS).toHaveLength(28);
  });

  it('freezes frost cubes until an adjacent cube leaves, without wasting a move', () => {
    const p = build(levelDef(24));
    const s = p.start();
    const frostCubes = p.blocks.filter(b => b.k === 'frost');
    expect(frostCubes.length).toBeGreaterThan(0);

    // Every frost cube starts frozen and tapping it returns 'frost' without advancing s.m.
    const f = frostCubes[0];
    expect(p.frozen(s, f)).toBe(true);
    expect(p.moves(s)).not.toContain(f.id);
    expect(p.tap(s, f.id, false)).toEqual({ r: 'frost' });
    expect(s.m).toBe(0);

    // Removing one orthogonal neighbour thaws it immediately.
    const neighborId = p.adj[f.id][0];
    s.left.delete(neighborId);
    expect(p.frozen(s, f)).toBe(false);
  });

  it('all Frost Peak levels (25-28) solve cleanly via their plan', () => {
    for (let i = 24; i < 28; i++) {
      const p = build(levelDef(i));
      expect(p.ok, `level ${i + 1}`).toBe(true);
      const s = p.start();
      for (const id of p.plan) {
        s.awake.add(id);
        expect(p.tap(s, id, false).r, `level ${i + 1} block ${id}`).toBe('go');
      }
      expect(s.left.size).toBe(0);
    }
  });
});

describe('Daily Drop determinism and persistence', () => {
  it('gives identical bag sequences for the same daily seed', () => {
    const day = 120900;
    const seed = Math.imul(day, 2654435761) >>> 0;
    const a = new DropSim(seed),
      b = new DropSim(seed);
    for (let i = 0; i < 25; i++) {
      expect(a.now).toBe(b.now);
      expect(a.next).toBe(b.next);
      a.drop(150);
      b.drop(150);
    }
  });

  it('tracks and sanitizes daily drop best scores', () => {
    const save = { modes: { drop: { best: 400, daily: { d: '120900', best: '750' } } } } as unknown as SaveData;
    App.init(save);
    expect(App.dailyDropBest('120900')).toBe(750);
    expect(App.dailyDropBest('120901')).toBe(0);
    expect(App.recordDailyDrop('120900', 900)).toBe(true);
    expect(App.dailyDropBest('120900')).toBe(900);
    expect(App.recordDailyDrop('120900', 600)).toBe(false);
    expect(App.dailyDropBest('120900')).toBe(900);
  });
});

describe('Starlight (secret 6th game)', () => {
  it('generates guaranteed-solvable constellations across levels 1-20', () => {
    for (let lvl = 0; lvl < 20; lvl++) {
      const g = new StarGame(starDef(lvl));
      expect(g.pairs.length).toBeGreaterThanOrEqual(4);
      const total = g.size * g.size;
      // Follow every pair's solution by dragging step by step.
      for (const pair of g.pairs) {
        const before = g.snapshot();
        expect(g.startDrag(pair.solution[0])).toBe(pair.id);
        for (let j = 1; j < pair.solution.length; j++) {
          const res = g.stepDrag(pair.id, pair.solution[j]);
          expect(j === pair.solution.length - 1 ? res : res === 'moved').toBe(j === pair.solution.length - 1 ? 'paired' : true);
        }
        g.pushPast(before);
      }
      expect(g.won, `level ${lvl + 1}`).toBe(true);
      expect(g.filled).toBe(total);
    }
  });

  it('supports cutting crossing paths, backtracking, undo, and hints', () => {
    const g = new StarGame(starDef(0));
    const p0 = g.pairs[0];
    const before = g.snapshot();
    g.startDrag(p0.solution[0]);
    g.stepDrag(p0.id, p0.solution[1]);
    g.stepDrag(p0.id, p0.solution[2]);
    expect(g.paths[p0.id]).toHaveLength(3);
    // Backtrack one cell.
    expect(g.stepDrag(p0.id, p0.solution[1])).toBe('back');
    expect(g.paths[p0.id]).toHaveLength(2);
    g.pushPast(before);
    expect(g.undo()).toBe(true);
    expect(g.paths[p0.id]).toEqual([]);

    // Hints solve every remaining pair cleanly.
    while (!g.won) expect(g.hint()).toBeGreaterThanOrEqual(0);
    expect(g.won).toBe(true);
  });
});
