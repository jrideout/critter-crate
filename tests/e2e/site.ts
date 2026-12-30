import { test as base, expect, type Page } from '@playwright/test';
import { createServer, type Server } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import type { AddressInfo } from 'node:net';

/* eslint-disable @typescript-eslint/no-explicit-any -- __crate is the game's own hook for tests; it only exists inside the page */
declare global {
  var __crate: any;
}

const TYPES: Record<string, string> = {
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.html': 'text/html',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2'
};
export const BUILD = process.env.SITE ?? 'dist';

// Serves a build the way GitHub Pages does: under /critter-crate/, and with ten minutes of browser caching.
export class Site {
  private server: Server;
  url = '';
  // Changes files on their way out, to stand in for a newer version.
  edit: (file: string, body: Buffer) => Buffer | string = (_, body) => body;
  constructor(public dir: string) {
    this.server = createServer((req, res) => {
      const path = decodeURIComponent(new URL(req.url!, 'http://x').pathname);
      const rel = normalize(path.replace(/^\/critter-crate\//, '') || 'index.html');
      const file = join(this.dir, rel);
      if (!path.startsWith('/critter-crate/') || rel.startsWith('..') || !existsSync(file) || !statSync(file).isFile())
        return void res.writeHead(404).end();
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'text/plain', 'cache-control': 'max-age=600' });
      res.end(this.edit(rel, readFileSync(file)));
    });
  }
  async open() {
    await new Promise<void>(done => this.server.listen(0, done));
    this.url = `http://localhost:${(this.server.address() as AddressInfo).port}/critter-crate/`;
    return this;
  }
  async close() {
    this.server.closeAllConnections();
    await new Promise(done => this.server.close(done));
  }
}

export const ready = (page: Page) =>
  page.waitForFunction(() => globalThis.__crate && document.body.dataset.s === 'title' && globalThis.__crate.mode === 'title');

type Start = (save?: object) => Promise<void>;
export const test = base.extend<{ site: Site; problems: string[]; start: Start }>({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  site: async ({}, use) => {
    const site = await new Site(BUILD).open();
    await use(site);
    await site.close();
  },
  // Anything the page complains about, or any request that leaves the game's own site, fails the test.
  problems: async ({ page, site }, use) => {
    const problems: string[] = [];
    page.on('pageerror', e => problems.push(e.message));
    page.on('console', m => m.type() === 'error' && problems.push(m.text()));
    page.on('request', r => /^(data|blob):/.test(r.url()) || r.url().startsWith(site.url) || problems.push('outside request ' + r.url()));
    await use(problems);
    expect(problems).toEqual([]);
  },
  // Opens the game, with a save already on the device if one is given.
  start: async ({ page, site, problems }, use) => {
    void problems;
    await use(async save => {
      if (save)
        await page.addInitScript(
          s => localStorage.getItem('critter-crate') ?? localStorage.setItem('critter-crate', s),
          JSON.stringify(save)
        );
      await page.goto(site.url);
      await ready(page);
    });
  }
});
export { expect };
