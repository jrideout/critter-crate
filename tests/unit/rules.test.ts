import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { build, rng } from '../../src/rules';
import { levelDef } from '../../src/levels';
import { Daily } from '../../src/daily';
import { SECOND, dailyBuild } from '../../src/daily2';
import { SnackSim } from '../../src/snacksim';
import { SNACK_LEVELS } from '../../src/snacklevels';
import { replay } from './replay';

const fixture = (name: string) => readFileSync(new URL('../fixtures/' + name, import.meta.url), 'utf8');

// To change a level on purpose, run RECORD=1 npm test and read which games changed in tests/fixtures/rules.json.
describe('the games play exactly as recorded', () => {
  let now: ReturnType<typeof replay>;
  const was: ReturnType<typeof replay> = JSON.parse(fixture('rules.json'));
  beforeAll(async () => {
    // These files also hold the drawing and touch code, which listens to the page as it loads.
    vi.stubGlobal('addEventListener', () => {});
    vi.stubGlobal('document', { addEventListener() {}, hidden: true });
    vi.stubGlobal('Path2D', class {});
    const [stacks, trio, drop] = await Promise.all([import('../../src/stacks'), import('../../src/trio'), import('../../src/drop')]);
    now = replay({ rng, build, levelDef, SnackSim, SNACK_LEVELS, ...stacks, ...trio, ...drop });
    if (process.env.RECORD) {
      Object.assign(was, now);
      writeFileSync(new URL('../fixtures/rules.json', import.meta.url), JSON.stringify(now, null, 1) + '\n');
    }
  }, 60_000);
  it.each(['levels', 'stacks', 'trio', 'snack', 'drop'] as const)('%s', game => expect(now[game]).toEqual(was[game]));
});

// Everyone gets the same Puzzle of the Day, so a day's puzzle must never change once it is out.
// The second edition has a list of its own: puzzles SECOND, SECOND + 1, and so on.
it.each([
  ['first edition, ten years', 'daily-puzzles.txt', Daily.FIRST + 1, Daily.build],
  ['second edition, four years', 'daily-puzzles-2.txt', SECOND, dailyBuild]
] as const)('daily puzzles are unchanged and can all be solved: %s', { timeout: 120_000 }, (_, file, first, make) => {
  const plain = ({ x, y, z, id, d, k, ...rest }: any) => ({ x, y, z, id, d, k, ...rest });
  fixture(file)
    .trim()
    .split('\n')
    .forEach((hash, n) => {
      const day = first + n,
        p = make(day),
        s = p.start();
      for (const id of p.plan) {
        s.awake.add(id);
        if (p.blocks[id].k === 'shy' && !p.sneaks(s, p.blocks[id])) throw new Error(`puzzle ${Daily.number(day)} hides a shy cube`);
        if (p.tap(s, id, false).r !== 'go') throw new Error(`puzzle ${Daily.number(day)} gets stuck`);
      }
      if (s.left.size) throw new Error(`puzzle ${Daily.number(day)} is not solved by its plan`);
      const got = createHash('sha1')
        .update(JSON.stringify(p.blocks.map(plain)))
        .digest('hex')
        .slice(0, 8);
      if (got !== hash) throw new Error(`puzzle ${Daily.number(day)} changed`);
    });
});
it('the second edition takes over on Monday 4 January 2027, and not before', () => {
  expect(SECOND - 100_000).toBe(Date.UTC(2027, 0, 4) / 864e5);
  expect(dailyBuild(SECOND - 1).blocks).toEqual(Daily.build(SECOND - 1).blocks);
  expect(dailyBuild(SECOND).blocks).not.toEqual(Daily.build(SECOND).blocks);
});
