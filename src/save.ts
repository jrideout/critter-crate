// Shared DOM helpers, types, and browser save state.
import type * as THREE from 'three';
import { EDITION } from './levels';
import { SECOND } from './daily2';
import type { DayLog, SaveData, SavedCrate } from './app';
import type { G2 } from './play2d';

export type Screen = 'title' | 'map' | 'modes' | 'play' | 'won' | 'meadow' | 'mini';
export type Puff = 'puff' | 'z' | 'glow' | 'heart' | 'star' | 'spark';
export type Portrait = [make: () => THREE.Object3D, yaw?: number, pitch?: number, px?: number];
export type Item = [label: string, tap: () => void, look?: string];
export type Scene = (g: G2, t: number) => void; // draws one picture of the story, t seconds in
export type Comic = [words: string, draw: Scene][];

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
export const clampN = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
export const IPHONE = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
export const STAR = '<path d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5 1.4-7.1-5.3-5 7.2-.9z"/>';

export const Save: SaveData = {
  done: {},
  met: [],
  cur: null,
  dtry: null,
  days: {},
  sound: true,
  buzz: true,
  modes: {
    stacks: { done: {}, tries: {} },
    snack: { done: {}, tries: {} },
    trio: { done: {}, tries: {} },
    starlight: { done: {}, tries: {} },
    drop: { best: 0 }
  },
  fam: {},
  fed: {},
  hat: {},
  hearts: 0,
  fluff: 0,
  things: 0,
  keeps: [],
  day: { d: '', won: [] },
  taught: [],
  ...(() => {
    try {
      return JSON.parse(localStorage.getItem('critter-crate')!) || {};
    } catch (e) {
      return {};
    }
  })()
};

export const keep = () => {
  try {
    localStorage.setItem('critter-crate', JSON.stringify(Save));
  } catch (e) {}
};

export const upTo = () => {
  let i = 0;
  while (Save.done[i]) i++;
  return i;
};

export const buzz = (p: number | number[]) => {
  if (Save.buzz)
    try {
      navigator.vibrate && navigator.vibrate(p);
    } catch (e) {}
};

export const DAY = () => {
  const d = new Date();
  return 100000 + Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
};
export const isDay = (i: number) => i >= 100000; // the Puzzle of the Day: the same crate for everyone, a new one each day
export const putBy = (i: number, q?: SavedCrate | null) =>
  q && q.i === i && q.left.length && (q.v === EDITION || (isDay(i) && i < SECOND)) ? q : undefined;

export const dayLog = (i: number): DayLog | null => {
  const q = Save.days && Save.days[i];
  return q && typeof q === 'object' ? q : null;
};

export const streak = () => {
  const t = DAY(),
    q = dayLog(t) || dayLog(t - 1);
  return q ? Math.max(1, Math.floor(Number(q.k)) || 1) : 0;
}; // still alive until the end of the next day
