import { defineConfig } from '@playwright/test';

// The tests play the finished build, the same files that get published. Each test starts its own little web server (see site.ts).
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120_000,
  // Machines without a graphics chip, like GitHub's, draw only a frame or two a second, and the game's animations wait for frames.
  expect: { timeout: 45_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 4,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    trace: 'retain-on-failure',
    launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }
  }
});
