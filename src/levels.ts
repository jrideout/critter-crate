// Twenty-four rescues, four to an island. After those, endless() keeps making new ones.
// bias: how strongly arrows point through other cubes. Higher means fewer obvious first moves.
import type { Air } from './sky';
import { rng, type Kinds, type LevelDef, type Shape, type Vec3 } from './rules';

export const ISLANDS: { name: string; sky: [top: string, bottom: string]; air: Air }[] = [
  { name: 'Mint Grove', sky: ['#e3f5e2', '#a9dcbd'], air: 'leaves' },
  { name: 'Cloud Harbor', sky: ['#dff1f3', '#98cfd6'], air: 'clouds' },
  { name: 'Lavender Hill', sky: ['#efe7f9', '#c3b0e4'], air: 'petals' },
  { name: 'Honey Bay', sky: ['#fff3cf', '#f9d27c'], air: 'bees' },
  { name: 'Bubble Lagoon', sky: ['#cfeefa', '#79bfe0'], air: 'bubbles' },
  { name: 'Starry Point', sky: ['#7a76b8', '#3b3a72'], air: 'stars' }
];
const L = (shape: Shape, size: Vec3, bias: number, kinds: Kinds, seed: number): LevelDef => ({ shape, size, core: 1, bias, kinds, seed });
export const LEVELS = [
  L('bun', [3, 3, 3], 0.3, {}, 11),
  L('box', [3, 3, 3], 0.8, {}, 12),
  L('pillar', [3, 5, 3], 1, {}, 13),
  L('box', [3, 3, 3], 1, { sleepy: 5 }, 14),
  L('bun', [3, 5, 3], 1, { sleepy: 7 }, 21),
  L('gem', [5, 5, 5], 1, { sleepy: 6 }, 22),
  L('box', [3, 3, 3], 1, { friend: 3 }, 23),
  L('ears', [5, 5, 3], 1.2, { friend: 4, sleepy: 6 }, 24),
  L('box', [3, 3, 3], 1, { shy: 5 }, 31),
  L('gem', [5, 5, 5], 1.2, { shy: 7, sleepy: 4 }, 32),
  L('box', [5, 3, 3], 1.4, { shy: 6, friend: 4 }, 33),
  L('heart', [5, 5, 3], 1.4, { friend: 5, shy: 6, sleepy: 5 }, 34),
  L('bun', [3, 3, 3], 1, { dizzy: 3 }, 41),
  L('ball', [5, 5, 5], 1.4, { dizzy: 4, sleepy: 6 }, 42),
  L('pillar', [3, 7, 3], 1.6, { dizzy: 4, friend: 4 }, 43),
  L('plus', [5, 5, 5], 1.5, { dizzy: 4, shy: 7, sleepy: 6 }, 44),
  L('bun', [5, 5, 3], 1.7, { friend: 7, dizzy: 4 }, 51),
  L('whale', [7, 5, 3], 1.7, { shy: 10, sleepy: 8, dizzy: 4 }, 52),
  L('arch', [5, 5, 5], 1.6, { sleepy: 10, friend: 6, shy: 7, dizzy: 4 }, 53),
  L('steps', [5, 5, 5], 1.8, { friend: 7, shy: 9, dizzy: 5, sleepy: 8 }, 54),
  L('crown', [5, 5, 5], 1.9, { shy: 12, friend: 6, dizzy: 5 }, 61),
  L('box', [5, 5, 3], 1.8, { sleepy: 12, friend: 8, dizzy: 6, shy: 8 }, 62),
  L('arch', [5, 7, 3], 2, { friend: 9, shy: 12, dizzy: 6, sleepy: 10 }, 63),
  L('bun', [5, 5, 5], 2, { friend: 11, shy: 14, dizzy: 8, sleepy: 14 }, 64)
];
function endless(i: number) {
  // i: 24 and up. The same number always gives the same stack.
  const R = rng(i * 7919 + 5),
    pool = LEVELS.slice(4),
    b = pool[Math.floor(R() * pool.length)],
    n = (b.size[0] * b.size[1] * b.size[2]) / 10,
    some = () => Math.round(n * (0.3 + R() * 0.7));
  return L(
    b.shape,
    b.size,
    1.2 + R(),
    { sleepy: some(), shy: some(), friend: Math.round(some() * 0.7), dizzy: 2 + Math.floor(R() * 5) },
    i * 104729 + 7
  );
}
export const levelDef = (i: number) => (i < LEVELS.length ? LEVELS[i] : endless(i));
