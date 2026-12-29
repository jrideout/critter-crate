import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { build, rng } from '../../src/rules';
import { levelDef } from '../../src/levels';
import { Daily } from '../../src/daily';
import { SnackSim } from '../../src/snacksim';
import { SNACK_LEVELS } from '../../src/snacklevels';
import { replay } from './replay';

const fixture = (name: string) => readFileSync(new URL('../fixtures/' + name, import.meta.url), 'utf8');

describe('the games play exactly as the original JavaScript did', () => {
  let now: ReturnType<typeof replay>;
  const was: ReturnType<typeof replay> = JSON.parse(fixture('rules.json'));
  beforeAll(async () => {
    // These files also hold the drawing and touch code, which listens to the page as it loads.
    vi.stubGlobal('addEventListener', () => {});
    vi.stubGlobal('document', { addEventListener() {}, hidden: true });
    vi.stubGlobal('Path2D', class {});
    const [stacks, trio, drop] = await Promise.all([import('../../src/stacks'), import('../../src/trio'), import('../../src/drop')]);
    now = replay({ rng, build, levelDef, SnackSim, SNACK_LEVELS, ...stacks, ...trio, ...drop });
  }, 60_000);
  it.each(['levels', 'stacks', 'trio', 'snack', 'drop'] as const)('%s', game => expect(now[game]).toEqual(was[game]));
});

// Everyone gets the same Puzzle of the Day, so a day's puzzle must never change once it is out.
it('ten years of daily puzzles are unchanged and can all be solved', { timeout: 120_000 }, () => {
  const was = fixture('daily-puzzles.txt').trim().split('\n');
  const plain = ({ x, y, z, id, d, k, ...rest }: any) => ({ x, y, z, id, d, k, ...rest });
  was.forEach((hash, n) => {
    const day = Daily.FIRST + 1 + n,
      p = Daily.build(day),
      s = p.start();
    for (const id of p.plan) {
      s.awake.add(id);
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
