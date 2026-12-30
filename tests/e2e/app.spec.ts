import { test, expect, ready, Site, BUILD } from './site';

// A save as the first public versions wrote it, part-way through level 6.
const SAVE = {
  done: { 0: 3, 1: 2, 2: 1, 3: 3, 4: 2 },
  met: ['sleepy', 'friend'],
  cur: { i: 5, left: [0, 1, 2, 3], awake: [2], m: 9, spare: 4, hints: 2, more: false, slips: [[1, 0]] },
  sound: false,
  buzz: true,
  story: true,
  app: true,
  music: false,
  fluff: 250,
  things: 9,
  hearts: 4,
  keeps: [0, 1, 2],
  fam: { 0: 2, 1: 1 },
  fed: { 2: 3 },
  hat: { 0: 0, 1: 3 },
  taught: ['snack'],
  modes: { stacks: { done: { 0: 3, 1: 2 }, tries: {} }, snack: { done: { 0: 3 } }, trio: { done: { 0: 1 } }, drop: { best: 900 } }
};

test('a new player gets the story, then the game picker', async ({ page, start }) => {
  await start();
  await page.locator('#play').tap();
  await expect(page.locator('#vh')).toHaveText('The Big Sneeze');
  for (let i = 0; i < 4; i++) await page.locator('#vr button').last().tap();
  await expect(page.locator('body')).toHaveAttribute('data-s', 'modes');
  await expect(page.locator('#cards button')).toHaveCount(5);
});

test('saved progress from earlier versions is kept', async ({ page, start }) => {
  await start(SAVE);
  await page.locator('#play').tap();
  await expect(page.locator('#cards button').first()).toContainText('Level 6');
  await expect(page.locator('#cards button').last()).toContainText('Best 900');
  await page.locator('#cards button').first().tap();
  await expect(page.locator('#lv')).toHaveText('Level 6');
  // The levels were remade since, so the crate itself starts over (see EDITION in levels.ts).
  expect(await page.evaluate(() => __crate.G.s.left.size)).toBe(await page.evaluate(() => __crate.G.p.blocks.length));
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('critter-crate')!));
  for (const k of ['done', 'fluff', 'hearts', 'things', 'keeps', 'fam', 'fed', 'hat', 'sound', 'music', 'taught'] as const)
    expect(saved[k], k).toEqual(SAVE[k]);
});

test('a damaged save does not stop the game', async ({ page, start }) => {
  await start({
    done: { x: 9, 0: 'three', 1: 7 },
    fluff: 'lots',
    hat: [],
    modes: 5,
    days: { 120816: null },
    day: 'bad',
    met: 99,
    keeps: 'none',
    taught: null
  });
  expect(await page.evaluate(() => [__crate.Save.done, __crate.Save.fluff, __crate.Save.day.won, __crate.Save.met])).toEqual([
    { 1: 3 },
    0,
    [],
    []
  ]);
});

test('every screen opens', async ({ page, start }) => {
  await start(SAVE);
  for (const [open, screen] of [
    ['picker', 'modes'],
    ['map', 'map'],
    ['meadow', 'meadow'],
    ['title', 'title']
  ]) {
    await page.evaluate(f => __crate[f](), open);
    await expect(page.locator('body')).toHaveAttribute('data-s', screen);
    await page.waitForTimeout(400);
  }
  await page.evaluate(() => (__crate.meadow(), __crate.snap()));
  await expect(page.locator('#vh')).toHaveText('A postcard home');
});

test('plays without a connection', async ({ page, site, start, context }) => {
  await start(SAVE);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await site.close();
  await context.setOffline(true);
  await page.reload();
  await ready(page);
  await page.evaluate(() => __crate.play('snack', 0));
  await expect(page.locator('body')).toHaveAttribute('data-s', 'mini');
  expect(await page.evaluate(() => document.fonts.check('700 40px Fredoka'))).toBe(true);
});

test('an open copy updates itself, but never during a game', async ({ page, site, start }) => {
  let loads = 0;
  page.on('load', () => loads++);
  await start(SAVE);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await page.reload();
  await ready(page);
  await page.evaluate(() => (__crate.openLevel(0), (__crate.Save.fluff = 77)));
  loads = 0;
  // A newer version: other styles, and so another cache name.
  if (process.env.NEXT) site.dir = process.env.NEXT;
  else
    site.edit = (f, b) =>
      f === 'style.css' ? b + '/* next */' : f === 'sw.js' ? String(b).replace(/critter-crate-(\w+)/, 'critter-crate-next$1') : b;
  const cached = () => page.evaluate(async () => (await caches.keys()).join());
  const before = await cached();
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect.poll(cached, { timeout: 20_000 }).not.toContain(before);
  await page.waitForTimeout(1000);
  expect(loads).toBe(0);
  await expect(page.locator('body')).toHaveAttribute('data-s', 'play');
  await page.evaluate(() => (__crate.undo(), __crate.tapCube(__crate.G.p.plan[0]), __crate.title()));
  await expect.poll(() => loads, { timeout: 20_000 }).toBe(1);
  await ready(page);
  expect(await page.evaluate(() => [__crate.Save.fluff, __crate.Save.cur.i])).toEqual([77, 0]);
  expect((await cached()).split(',')).toHaveLength(1);
});

test('modals close on Escape, trap Tab focus, and WebGL canvas prevents default context loss', async ({ page, start }) => {
  await start(SAVE);
  await page.locator('#play').tap();
  await page.locator('section[data-s="modes"] .gear').tap();
  await expect(page.locator('#veil')).toBeVisible();
  // Tab wraps inside the modal card.
  for (let i = 0; i < 10; i++) await page.keyboard.press('Tab');
  expect(await page.evaluate(() => !!document.activeElement?.closest('#veil .card'))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.locator('#veil')).toBeHidden();
  // WebGL context loss listener calls preventDefault() so restoration can run.
  const prevented = await page.evaluate(() => {
    const e = new Event('webglcontextlost', { cancelable: true });
    document.getElementById('view')!.dispatchEvent(e);
    return e.defaultPrevented;
  });
  expect(prevented).toBe(true);
});

test('every file kept for offline play exists', async ({ page }) => {
  const site = await new Site(BUILD).open();
  const sw = await (await page.request.get(site.url + 'sw.js')).text();
  const files: string[] = JSON.parse(sw.match(/FILES = (\[.*?\])/s)![1]);
  for (const need of ['./', 'manifest.webmanifest', 'style.css']) expect(files).toContain(need);
  for (const f of files) expect((await page.request.get(site.url + f)).status(), f).toBe(200);
  await site.close();
});
