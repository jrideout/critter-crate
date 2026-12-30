// WebGL stage, camera, lights, animations, effects, and single-renderer portraits.
import * as THREE from 'three';
import type { Kind } from './rules';
import { ISLANDS } from './levels';
import { Cubes } from './cubes';
import { Animals, type Figure, type Pose } from './animals';
import { Sky, type Air } from './sky';
import { Hats } from './hats';
import { Flat } from './play2d';
import type { Folk } from './meadow';
import { $, Save, calm, type Portrait, type Puff, type Screen } from './save';

export interface Anim {
  t: number;
  ms: number;
  f: (t: number) => void;
  end?: (() => unknown) | null;
  e: (t: number) => number;
  tag: string | null;
}

export type Hour = 'dawn' | 'day' | 'dusk' | 'night';

// the sky's two colours, what floats by, then the sun and the light from around: colour, ground colour, strength
export const TIMES: Record<Hour, [string, string, Air, string, number, string, string, number]> = {
  dawn: ['#ffe9d2', '#f3b8c0', 'clouds', '#ffd9b8', 1.7, '#fff0e6', '#eebfc4', 2.1],
  day: ['#d9f1f2', '#8fcfd8', 'clouds', '#fff6e8', 1.9, '#ffffff', '#f6d6cc', 2.45],
  dusk: ['#ffd9b0', '#c99ad0', 'clouds', '#ffb98a', 1.8, '#ffe6dc', '#c79ac0', 1.95],
  night: ['#5e64ad', '#2a2c5e', 'stars', '#a9b8ff', 0.9, '#a9b4f0', '#4a4470', 1.35]
};

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export const R3 = new THREE.WebGLRenderer({
  canvas: $<HTMLCanvasElement>('view'),
  alpha: true,
  antialias: true,
  powerPreference: 'high-performance'
});
R3.shadowMap.enabled = true;
R3.shadowMap.type = THREE.PCFSoftShadowMap;

export const scene = new THREE.Scene(),
  cam = new THREE.PerspectiveCamera(28, 1, 0.5, 90),
  pile = new THREE.Group(),
  land = new THREE.Group(),
  fx = new THREE.Group();
scene.add(pile, land, fx);
Sky.init($<HTMLCanvasElement>('sky'));

export const sun = new THREE.DirectionalLight('#fff6e8', 1.9);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.bias = -0.0012;
sun.shadow.normalBias = 0.025;
sun.shadow.radius = 4;
export const hemi = new THREE.HemisphereLight('#ffffff', '#f6d6cc', 2.45);
export const fill = new THREE.DirectionalLight('#fff4ee', 0.75);
scene.add(hemi, sun, sun.target, fill, fill.target); // fill: lights the side of the crate that the sun misses

export const orbit = {
  yaw: 0.6,
  pitch: 0.42,
  dist: 14,
  zoom: 1,
  vy: 0,
  vp: 0,
  lo: -1.45,
  hi: 1.45,
  aim: null as { yaw: number; pitch: number } | null,
  y: 0,
  lift: 0
};

export const stage = {
  W: 1,
  H: 1,
  span: 3,
  girth: 3,
  shadow: 4,
  ratio: Math.min(devicePixelRatio || 1, 3),
  hold: false,
  mode: 'title' as Screen,
  animal: null as Figure | null,
  hop: 0,
  folk: [] as Folk[],
  near: null as Folk | null,
  lamps: [] as THREE.Sprite[],
  shift: 0,
  contextLost: false
};

export const hour = () => (new Date().getHours() + stage.shift) % 24;
export const timeOf = (h: number): Hour => (h < 5 || h >= 20 ? 'night' : h < 8 ? 'dawn' : h < 17 ? 'day' : 'dusk');
export const night = () => timeOf(hour()) === 'night';

export const tint = (a: string, b: string) => {
  const q = document.documentElement.style;
  q.setProperty('--a', a);
  q.setProperty('--b', b);
};

export function paintSky(i: number) {
  const s = ISLANDS[i];
  tint(s.sky[0], s.sky[1]);
  Sky.set(s.air);
}

export function daylight(k: Hour = 'day') {
  const t = TIMES[k];
  sun.color.set(t[3]);
  sun.intensity = t[4];
  hemi.color.set(t[5]);
  hemi.groundColor.set(t[6]);
  hemi.intensity = t[7];
}

export function size() {
  if (!Flat.cv) return;
  portraitBatch = false;
  portraitPx = 0;
  R3.shadowMap.enabled = true;
  Flat.size(innerWidth, innerHeight, devicePixelRatio || 1);
  stage.W = innerWidth;
  stage.H = innerHeight;
  R3.setPixelRatio(stage.ratio);
  R3.setSize(stage.W, stage.H, false);
  Sky.size(stage.W, stage.H);
  cam.aspect = stage.W / stage.H;
  cam.updateProjectionMatrix();
  fit();
}

export function fit() {
  const wide = Math.tan((14 * Math.PI) / 180),
    room =
      stage.mode === 'meadow'
        ? 0.9
        : stage.H < 520
          ? ({ title: 0.86, won: 0.74 } as Partial<Record<Screen, number>>)[stage.mode] || 1.12
          : stage.mode === 'title'
            ? stage.H < 700
              ? 0.54
              : 0.62
            : 0.78;
  orbit.dist =
    Math.max(
      stage.span / (wide * room),
      (stage.mode === 'play' || stage.mode === 'meadow' ? stage.girth : stage.span) / (((wide * stage.W) / stage.H) * 0.95)
    ) +
    stage.span * 0.4;
  Object.assign(sun.shadow.camera, {
    left: -stage.shadow,
    right: stage.shadow,
    top: stage.shadow,
    bottom: -stage.shadow,
    near: 1,
    far: 60
  });
  sun.shadow.camera.updateProjectionMatrix();
}

export const aside = () =>
  stage.H < 520 ? ({ title: 0.19, won: -0.13, meadow: 0.06 } as Partial<Record<Screen, number>>)[stage.mode] || 0 : 0;
export const liftOf = () => (stage.H < 520 && stage.mode === 'won' ? -0.1 : orbit.lift);

export function aimCam() {
  const c = Math.cos(orbit.pitch),
    d = orbit.dist * orbit.zoom;
  cam.position.set(Math.sin(orbit.yaw) * c * d, Math.sin(orbit.pitch) * d + orbit.y, Math.cos(orbit.yaw) * c * d);
  cam.up.set(0, 1, 0);
  cam.lookAt(0, orbit.y, 0);
  cam.updateMatrixWorld();
  const k = V(-0.42, 0.75, 0.62).applyQuaternion(cam.quaternion).normalize();
  if (stage.mode === 'meadow') k.set(-0.5, 0.9, 0.6).normalize();
  sun.position.copy(k).multiplyScalar(28);
  fill.position.copy(V(0.9, 0.05, 0.5).applyQuaternion(cam.quaternion));
  sun.target.position.set(0, stage.mode === 'meadow' ? 0 : orbit.y, 0);
  cam.setViewOffset(stage.W, stage.H, -aside() * stage.W, liftOf() * stage.H, stage.W, stage.H); // sideways, the title and the card sit beside the picture
}

// ---------- small animations ----------
export const anims = new Set<Anim>();
const ease = {
  out: (t: number) => 1 - (1 - t) ** 3,
  in: (t: number) => t * t,
  io: (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2),
  back: (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
  line: (t: number) => t
};
export function anim(ms: number, f: (t: number) => void, end?: (() => unknown) | null, e: keyof typeof ease = 'io') {
  const a: Anim = { t: 0, ms, f, end, e: ease[e], tag: null };
  anims.add(a);
  return a;
}
export const later = (ms: number, f: () => unknown) => anim(ms, () => {}, f);
export const stop = (tag: string) => {
  for (const a of anims) if (a.tag === tag) anims.delete(a);
};
export function step(dt: number) {
  for (const a of [...anims]) {
    if (!anims.has(a)) continue;
    a.t = Math.min(1, a.t + dt / a.ms);
    a.f(a.e(a.t));
    if (a.t >= 1) {
      anims.delete(a);
      a.end && a.end();
    }
  }
}

export function wobble(m: THREE.Object3D, k: number) {
  anim(
    420,
    (t: number) => {
      const q = Math.sin(t * 14) * (1 - t) * k;
      m.scale.set(1 + q, 1 - q, 1 + q);
    },
    () => m.scale.setScalar(1),
    'line'
  );
}

export function shiver(m: THREE.Object3D) {
  const a = m.position.clone(),
    r = V(1, 0, 0).applyQuaternion(cam.quaternion);
  anim(
    420,
    (t: number) => m.position.copy(a).addScaledVector(r, Math.sin(t * 34) * 0.05 * (1 - t)),
    () => m.position.copy(a),
    'line'
  );
}

export function clearFx() {
  for (const child of fx.children) if (child instanceof THREE.Sprite) child.material.dispose();
  fx.clear();
}

export function clearLand() {
  for (const l of stage.lamps) l.material.dispose();
  stage.lamps = [];
  land.clear();
}

export function clearPile() {
  anims.clear();
  pile.clear();
  clearFx();
  stage.animal = null;
}

export function setAnimal(i: number, scale: number) {
  const a = Animals.of(i);
  stage.animal = Animals.mesh(a.i, a.golden, undefined, 2);
  Object.assign(stage.animal.userData, { s: scale, i: a.i, golden: a.golden });
  stage.animal.scale.setScalar(scale);
  pile.add(stage.animal);
}

export function strike(pose: Pose) {
  if (!stage.animal || stage.animal.userData.pose === pose) return;
  stage.animal.userData.pose = pose;
  Animals.pose(stage.animal, stage.animal.userData.i, stage.animal.userData.golden, pose);
}

// ---------- puffs, sparks, sleepy z's ----------
const puffs: Partial<Record<Puff, THREE.Texture>> = {};
export function puffMat(k: Puff) {
  if (puffs[k]) return puffs[k]!;
  const c = document.createElement('canvas');
  c.width = c.height = 192;
  const g = c.getContext('2d')!;
  g.scale(3, 3);
  g.lineJoin = 'round';
  if (k === 'puff') {
    g.fillStyle = '#fff';
    for (const [x, y, q] of [
      [22, 38, 15],
      [38, 26, 17],
      [44, 42, 14],
      [28, 24, 12]
    ]) {
      g.beginPath();
      g.arc(x, y, q, 0, 7);
      g.fill();
    }
  } else if (k === 'z') {
    g.font = '700 52px Fredoka, sans-serif';
    g.textAlign = 'center';
    g.lineWidth = 8;
    g.strokeStyle = '#fff';
    g.strokeText('z', 32, 46);
    g.fillStyle = '#7f69cc';
    g.fillText('z', 32, 46);
  } else if (k === 'glow') {
    const q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    q.addColorStop(0, '#fff0b0');
    q.addColorStop(0.25, '#ffcf6a99');
    q.addColorStop(1, '#ffb04000');
    g.fillStyle = q;
    g.fillRect(0, 0, 64, 64);
  } else if (k === 'heart') {
    g.fillStyle = '#ff6b82';
    g.strokeStyle = '#fff';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(32, 56);
    g.bezierCurveTo(-8, 26, 14, 2, 32, 20);
    g.bezierCurveTo(50, 2, 72, 26, 32, 56);
    g.stroke();
    g.fill();
  } else {
    g.fillStyle = k === 'spark' ? '#ffffff' : '#ffce3f';
    g.strokeStyle = k === 'spark' ? '#ffe08a' : '#c98425';
    g.lineWidth = 3;
    g.beginPath();
    const n = k === 'spark' ? 8 : 10;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2,
        q = i % 2 ? (k === 'spark' ? 7 : 13) : 27;
      g.lineTo(32 + Math.cos(a) * q, 32 + Math.sin(a) * q);
    }
    g.closePath();
    g.fill();
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return (puffs[k] = t);
}

export function puff(k: Puff, at: THREE.Vector3, v: THREE.Vector3, s0: number, s1: number, ms: number, wait = 0) {
  if (calm || fx.children.length > 70) return;
  const run = () => {
    if (calm || fx.children.length > 70) return;
    const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffMat(k), transparent: true, depthWrite: false }));
    q.scale.setScalar(0.001);
    fx.add(q);
    anim(
      ms,
      (t: number) => {
        q.position.copy(at).addScaledVector(v, t);
        q.scale.setScalar(s0 + (s1 - s0) * t);
        q.material.opacity = t < 0.55 ? 1 : (1 - t) / 0.45;
        q.material.rotation = k === 'star' ? t * 3 : 0;
      },
      () => {
        fx.remove(q);
        q.material.dispose();
      },
      'out'
    );
  };
  wait ? later(wait, run) : run();
}

export const wild = (n: number) =>
  V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)
    .normalize()
    .multiplyScalar(n);

// Clouds, stars and hearts that stay around the freed animal and bob gently.
export function halo() {
  const y = orbit.yaw,
    right = V(Math.cos(y), 0, -Math.sin(y)),
    back = V(Math.sin(y), 0, Math.cos(y)).multiplyScalar(-1.2);
  (
    [
      ['puff', -1.5, 1.05, 0.95],
      ['puff', 1.55, 0.85, 1.05],
      ['puff', -1.35, -1.25, 0.75],
      ['puff', 1.4, -1.1, 0.8],
      ['star', -1.7, 0.1, 0.42],
      ['star', 1.75, -0.1, 0.46],
      ['star', -0.95, 1.6, 0.34],
      ['heart', 1.05, 1.55, 0.36],
      ['heart', -1.75, -0.6, 0.3],
      ['star', 1.8, 1.55, 0.3]
    ] as [Puff, number, number, number][]
  ).forEach(([k, x, h, s], i) => {
    const at = right
      .clone()
      .multiplyScalar(x)
      .add(back)
      .add(V(0, h, 0));
    later(120 + i * 45, () => {
      const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffMat(k), transparent: true, depthWrite: false }));
      q.scale.setScalar(0.001);
      q.position.copy(at);
      q.material.rotation = ((i % 3) - 1) * 0.25;
      fx.add(q);
      anim(
        520,
        (t: number) => {
          q.scale.setScalar(s * Math.max(0.01, t));
          q.position.copy(at).multiplyScalar(0.3 + 0.7 * t);
        },
        () => {
          q.userData = { at, i, s };
        },
        'back'
      );
    });
  });
}

// ---------- confetti ----------
const bits = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.24), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 110);
bits.frustumCulled = false;
bits.visible = false;
scene.add(bits);
const confettiDummy = new THREE.Object3D();
let party: { p: THREE.Vector3; v: THREE.Vector3; r: number; w: number }[] | null = null;

export function confetti(k: number) {
  const col = ['#f67f66', '#fbd25c', '#7fd8b1', '#a996e6', '#79c3ee', '#f7a8c9'];
  party = Array.from({ length: 110 }, (_, i) => {
    bits.setColorAt(i, new THREE.Color(col[i % 6]));
    const a = Math.random() * 6.28,
      u = Math.random();
    return {
      p: V(),
      v: V(Math.cos(a) * (1 + u * 3), 3 + Math.random() * 5, Math.sin(a) * (1 + u * 3)).multiplyScalar(k),
      r: Math.random() * 6,
      w: 3 + Math.random() * 6
    };
  });
  bits.instanceColor!.needsUpdate = true;
  bits.scale.setScalar(1);
  bits.visible = true;
  bits.userData.k = k;
}

export function clearConfetti() {
  bits.visible = false;
  party = null;
}

export function stepConfetti(s: number) {
  if (!party) return;
  party.forEach((q, i) => {
    q.v.y -= 6.5 * s * bits.userData.k;
    q.v.multiplyScalar(1 - s * 0.5);
    q.p.addScaledVector(q.v, s);
    q.r += q.w * s;
    confettiDummy.position.copy(q.p);
    confettiDummy.rotation.set(q.r, q.r * 0.7, q.r * 0.3);
    confettiDummy.updateMatrix();
    bits.setMatrixAt(i, confettiDummy.matrix);
  });
  bits.instanceMatrix.needsUpdate = true;
  if (party[0].p.y < -14) {
    party = null;
    bits.visible = false;
  }
}

// ---------- single-renderer portraits ----------
const portraitScene = new THREE.Scene();
const portraitLight = new THREE.DirectionalLight('#fff6e8', 2.3);
portraitLight.position.set(-1, 2, 3);
portraitScene.add(new THREE.HemisphereLight('#ffffff', '#f6d6cc', 2.45), portraitLight);
const portraitCam = new THREE.PerspectiveCamera(24, 1, 0.1, 20);
let portraitBatch = false,
  portraitPx = 0;

export function flushPortrait(rerender = true) {
  if (!portraitBatch) return;
  portraitBatch = false;
  portraitPx = 0;
  R3.shadowMap.enabled = true;
  R3.setPixelRatio(stage.ratio);
  R3.setSize(stage.W, stage.H, false);
  if (rerender && !stage.contextLost && !document.hidden && !['map', 'modes', 'mini'].includes(stage.mode)) {
    aimCam();
    R3.render(scene, cam);
  }
}

export const pics = new Map<string, HTMLCanvasElement>(),
  urls = new Map<string, string>();
const ROOM = 40e6; // phones only have so much room for pictures, so the ones not used for longest are let go

function keepPic(k: string, u: HTMLCanvasElement) {
  pics.set(k, u);
  let n = 0;
  for (const c of pics.values()) n += c.width * c.height * 4;
  for (const [q, c] of pics) {
    if (n <= ROOM || c === u) break;
    n -= c.width * c.height * 4;
    pics.delete(q);
    c.width = c.height = 0;
  }
  return u;
}

export function shot(k: string, make: () => THREE.Object3D, yaw = 0.5, pitch = 0.3, px = 448) {
  // a little portrait of a cube or an animal, kept as a canvas, rendered on the single WebGL context
  const had = pics.get(k);
  if (had) {
    pics.delete(k);
    pics.set(k, had);
    return had;
  }
  const u = document.createElement('canvas');
  u.width = u.height = px;
  if (stage.contextLost) return u;
  if (!portraitBatch) {
    portraitBatch = true;
    R3.shadowMap.enabled = false;
    R3.setPixelRatio(1);
    queueMicrotask(() => flushPortrait(true));
  }
  if (portraitPx !== px) R3.setSize((portraitPx = px), px, false);
  const m = make();
  portraitScene.add(m);
  portraitCam.position.set(Math.sin(yaw) * Math.cos(pitch) * 3.7, Math.sin(pitch) * 3.7, Math.cos(yaw) * Math.cos(pitch) * 3.7);
  portraitCam.lookAt(0, 0, 0);
  R3.render(portraitScene, portraitCam);
  u.getContext('2d')!.drawImage(R3.domElement, 0, 0);
  portraitScene.remove(m);
  return keepPic(k, u);
}

export const pic = (k: string, ...a: Portrait) => {
  if (!urls.has(k)) {
    const c = shot(k, ...a);
    if (stage.contextLost) return c.toDataURL();
    urls.set(k, c.toDataURL());
    pics.delete(k);
    c.width = c.height = 0;
  }
  return urls.get(k)!;
};

export const cubePic = (k: Kind) => pic(k, () => new THREE.Mesh(Cubes.geo(k === 'friend' ? 'friend0' : k), Cubes.mat), 0.62, 0.42);

export const animalPic = (i: number) => {
  const a = Animals.of(i);
  return pic('a' + a.i + a.golden, () => Animals.mesh(a.i, a.golden), 0.25, 0.1);
};

export const headPic = (i: number) =>
  shot(
    'h' + i,
    () => {
      const m = Animals.head(i);
      m.position.set(0, -0.36, 0);
      m.scale.setScalar(1.7);
      return m;
    },
    0.06,
    0.05
  );

export const roundPic = (i: number, need = 256) => {
  const px = Math.min(1100, Math.ceil(need / 64) * 64);
  return shot(
    'r' + i + '-' + px,
    () => {
      const m = Animals.head(i);
      const [a, b, y] = m.userData.head;
      const z = 0.345;
      m.scale.set(z / a, z / b, 1.1);
      m.position.set(0, (-y * z) / b, 0);
      return m;
    },
    0,
    0,
    px
  );
};

export const bodyPic = (i: number, dressed?: boolean) => {
  const h = dressed ? Save.hat[i] : undefined;
  return shot(
    'b' + i + '-' + h,
    () => {
      const m = Hats.wear(Animals.mesh(i), i, h);
      if (h !== undefined) {
        m.scale.setScalar(0.86);
        m.position.y = -0.1;
      }
      return m;
    },
    0.2,
    0.1
  );
};

// ---------- raycasting ----------
export const ray = new THREE.Raycaster();
export function under(x: number, y: number, slop = 6) {
  aimCam();
  scene.updateMatrixWorld(true);
  const list = stage.mode === 'meadow' ? stage.folk : pile.children,
    ok = (q: THREE.Intersection) => q.object === stage.animal || q.object.userData.id !== undefined || stage.mode !== 'play',
    at = (a: number, b: number) => {
      ray.setFromCamera(new THREE.Vector2(((a + 0.037) / stage.W) * 2 - 1, 1 - ((b + 0.043) / stage.H) * 2), cam);
      const h = ray.intersectObjects(list, false).find(ok);
      return h && h.object;
    };
  const h = at(x, y);
  if (h || slop < 10) return h;
  for (const d of [8, 16])
    for (let i = 0; i < 8; i++) {
      const q = at(x + Math.cos(i * 0.785) * d, y + Math.sin(i * 0.785) * d);
      if (q) return q;
    }
}

// ---------- WebGL context loss recovery ----------
R3.domElement.addEventListener('webglcontextlost', e => {
  e.preventDefault();
  stage.contextLost = true;
  portraitBatch = false;
  portraitPx = 0;
});

R3.domElement.addEventListener('webglcontextrestored', () => {
  stage.contextLost = false;
  portraitBatch = false;
  portraitPx = 0;
  R3.shadowMap.enabled = true;
  R3.setPixelRatio(stage.ratio);
  R3.setSize(stage.W, stage.H, false);
  R3.shadowMap.needsUpdate = true;
  for (const t of Object.values(puffs)) if (t) t.needsUpdate = true;
  if (!document.hidden && !['map', 'modes', 'mini'].includes(stage.mode)) {
    aimCam();
    R3.render(scene, cam);
  }
});
