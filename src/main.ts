// Entry point: screen coordination, meadow & title scenes, input, frame loop, and boot.
import * as THREE from 'three';
import { rng, type Kind } from './rules';
import { LEVELS } from './levels';
import { Cubes } from './cubes';
import { Animals, type Pose } from './animals';
import { Sound } from './sound';
import { Sky, type Air } from './sky';
import { HATS, Hats } from './hats';
import { Music } from './music';
import { Modes, Flat } from './play2d';
import { ISLES, App, type ModeId } from './app';
import './stacks';
import './snapper';
import './trio';
import './drop';
import './starlight';
import { Meadow, type Folk } from './meadow';
import { keepOffline, trySwap } from './offline';
import { $, DAY, Save, STAR, buzz, calm, clampN, dayLog, isDay, keep, putBy, streak, upTo, type Screen } from './save';
import {
  R3,
  TIMES,
  V,
  aimCam,
  anims,
  aside,
  bodyPic,
  cam,
  clearConfetti,
  clearLand,
  clearPile,
  confetti,
  daylight,
  fit,
  flushPortrait,
  fx,
  headPic,
  hour,
  land,
  liftOf,
  night,
  orbit,
  paintSky,
  pics,
  pile,
  puff,
  puffMat,
  roundPic,
  scene,
  setAnimal,
  shot,
  size,
  stage,
  step,
  stepConfetti,
  strike,
  timeOf,
  tint,
  under,
  urls,
  wobble
} from './stage';
import {
  Phone,
  cardModal,
  closeModal,
  dayCard,
  dayText,
  leave,
  map,
  modal,
  mpause,
  picker,
  settings,
  snap,
  stepScenePic,
  unlockSecret,
  wireUi
} from './ui';
import { BEGIN, ENDING, chest, comic, luggage, story } from './story';
import {
  clearCrate,
  finishDay,
  getCrate,
  highlightMate,
  hint,
  home,
  initCrateHud,
  lost,
  openLevel,
  pause,
  sees,
  start,
  tapCube,
  undo,
  viewFor,
  wireCrate
} from './crate-mode';
import './style.css';

// ---------- wire save, audio & App host ----------
Save.music = Save.music !== false;
Sound.on = Save.sound !== false;
Music.on = Save.music;

const LOOKS: Record<Exclude<ModeId, 'crate'>, [string, string, Air]> = {
  stacks: ['#e6f6ff', '#a9d6ee', 'clouds'],
  snack: ['#fff1e0', '#f9c9b4', 'petals'],
  trio: ['#fbf0dc', '#e9cfa8', 'leaves'],
  drop: ['#dff3ff', '#9fcdeb', 'clouds'],
  starlight: ['#353a7a', '#191c42', 'stars']
};

function show(s: Screen) {
  stage.mode = s;
  document.body.dataset.s = s;
  pile.visible = s !== 'meadow' && s !== 'map';
  if (s !== 'mini') {
    Flat.close();
    Music.play(s === 'play' || s === 'won' ? 'crate' : s === 'meadow' ? (night() ? 'night' : 'meadow') : 'home');
  }
  if (s !== 'meadow') {
    daylight();
    clearLand();
  }
  land.visible = s === 'meadow';
  if (s !== 'won') clearConfetti();
}

function play(m: ModeId, level: number) {
  if (m === 'crate') return openLevel(level);
  clearPile();
  clearCrate();
  clearTimeout(App.sayT);
  $('msay').textContent = '';
  App.tip = false;
  show('mini');
  Music.play(m);
  tint(LOOKS[m][0], LOOKS[m][1]);
  Sky.set(LOOKS[m][2]);
  Flat.open(m, level);
}

function enter(m: ModeId) {
  if (m === 'crate') return Save.cur && Save.cur.left.length ? start(Save.cur.i) : upTo() ? map() : openLevel(0);
  play(m, m === 'drop' ? 0 : App.next(m));
}

App.init(Save, {
  calm,
  keep,
  buzz,
  play,
  head: headPic,
  round: roundPic,
  body: bodyPic,
  ask: (title, text, btns) => modal(title, `<p>${text}</p>`, btns),
  card: cardModal
});

// ---------- title screen ----------
function title() {
  clearPile();
  clearCrate();
  paintSky(0);
  Sky.set('petals');
  tint('#fdeadb', '#f8bdb2');
  show('title');
  trySwap();
  let n = 0;
  const R = rng(3),
    kinds: Kind[] = ['plain', 'shy', 'sleepy', 'plain', 'friend', 'plain', 'shy', 'plain', 'sleepy', 'plain'];
  for (let y = 1; y >= -1; y--)
    for (let z = 1; z >= -1; z--)
      for (let x = -1; x <= 1; x++) {
        if (x >= 0 && y >= 0 && z >= 0) continue;
        const k = kinds[n++ % 10],
          b = { x, y, z, k, tie: 0, d: Math.floor(R() * 6) },
          m = new THREE.Mesh(Cubes.geo(Cubes.look(b)), Cubes.mat);
        if (R() < 0.3) b.d = z === 1 ? 4 : x === 1 ? 0 : 2;
        m.quaternion.copy(Cubes.turn(b.d));
        m.position.set(x, y, z);
        m.castShadow = m.receiveShadow = true;
        pile.add(m);
      }
  {
    const i = clampN(upTo() - 1, 0, LEVELS.length - 1);
    setAnimal(i, 1.75);
    Hats.wear(stage.animal!, i, Save.hat[i]);
  }
  Object.assign(stage.animal!.userData, { x: 0.42, y: 0.36, z: 0.42 });
  stage.span = 2.6;
  stage.shadow = 3.6;
  Object.assign(orbit, { yaw: 0.78, pitch: 0.5, zoom: 1, vy: 0, vp: 0, aim: null, y: 0, lift: -0.03, lo: -0.2, hi: 1.2 });
  pile.scale.setScalar(1);
  pile.rotation.y = 0;
  fit();
}

// ---------- meadow screen ----------
function shine() {
  // the meadow keeps the same hours as the player
  const k = timeOf(hour()),
    t = TIMES[k];
  tint(t[0], t[1]);
  Sky.set(t[2]);
  daylight(k);
  Music.play(k === 'night' ? 'night' : 'meadow');
  $('clock').innerHTML =
    k === 'night'
      ? '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M5 5l1.7 1.7M17.3 17.3L19 19M19 5l-1.7 1.7M6.7 17.3L5 19"/></svg>'
      : '<svg viewBox="0 0 24 24"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>';
  $('clock').setAttribute('aria-label', k === 'night' ? 'See the meadow by day' : 'See the meadow at night');
  for (const l of stage.lamps) l.visible = k === 'night' || k === 'dusk';
  for (const m of stage.folk) {
    const u = m.userData;
    u.nap = k === 'night' && u.a >= 0 && (u.a * 7 + (u.kin ? 3 : 0)) % 3 > 0;
    m.rotation.z = u.nap ? 0.16 : 0;
  }
}

function lay(wide: boolean) {
  // builds the islands and points the camera at them
  clearLand();
  const n = App.isles(),
    q = Meadow.build(land, Save, n, wide);
  stage.folk = q.folk;
  stage.lamps = q.lamps.map(p => {
    const l = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: puffMat('glow'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    l.position.set(...p);
    l.scale.setScalar(2.6);
    land.add(l);
    return l;
  });
  shine();
  $('count').textContent = q.count + ' / ' + (Animals.LIST.length + 1);
  stage.girth = q.reach;
  stage.span = (q.high - q.low) / 2;
  stage.shadow = q.R + 3 + n * 2;
  Object.assign(orbit, {
    yaw: 0.05,
    pitch: 0.42,
    zoom: 1,
    vy: 0,
    vp: 0,
    aim: null,
    lo: 0.15,
    hi: 1.15,
    y: (q.high + q.low) / 2 / 0.91,
    lift: 0
  });
}

function meadow() {
  clearPile();
  clearCrate();
  show('meadow');
  stage.shift = 0;
  lay(stage.H < 520);
  fit();
  stage.near = null;
  bio();
}

function bio() {
  // the card under the meadow: who you tapped, or what grows next
  const box = $('bio'),
    p = (t: string, tag = 'span') => {
      const e = document.createElement(tag);
      e.textContent = t;
      return e;
    },
    u = stage.near && stage.near.userData;
  $('feed').hidden = !(u && u.a >= 0 && Save.hearts);
  $('dress').hidden = !(u && u.a >= 0 && !u.kin);
  $('feed').textContent = 'Give a heart (' + Save.hearts + ')';
  if (!u) {
    const goal = ISLES[App.isles()];
    box.replaceChildren(
      p(goal ? 'Cloud fluff ' + Save.fluff + ' of ' + goal : 'Every island is home', 'b'),
      p(
        night() && !Save.secret
          ? 'Psst… the critter on the title screen loves being tapped five times.'
          : goal
            ? 'Win games to lift a new island into the meadow.'
            : 'Tap anyone to say hello.'
      )
    );
    return;
  }
  if (u.a === -1) return box.replaceChildren(p('Someone’s still waiting to be rescued.'));
  if (u.a === -2)
    return box.replaceChildren(
      p(u.name![0].toUpperCase() + u.name!.slice(1), 'b'),
      p(u.name!.startsWith('A bed for') ? 'There’s always room for one more.' : 'Unpacked from a lost suitcase.')
    );
  const a = Animals.of(u.a),
    f = Save.fed[u.a] || 0;
  box.replaceChildren(
    p((u.gold ? 'Golden ' : '') + a.name + (u.kin ? '’s family' : ' the ' + a.what), 'b'),
    p(
      u.kin
        ? 'Reunited in Critter Stacks.'
        : u.nap
          ? 'Fast asleep. Shh.'
          : f >= 3
            ? 'Best friends! ' + a.line
            : f
              ? 'Fed ' + f + (f > 1 ? ' times. ' : ' time. ') + a.line
              : a.line
    )
  );
}

function greet(m: Folk) {
  stage.near = m;
  const u = m.userData;
  if (u.a === -1) Sound.shy();
  else if (u.a === -2) Sound.tick();
  else if (u.nap) {
    Sound.yawn();
    puff('z', m.position.clone().add(V(0.2, 0.6, 0.2)), V(0.3, 1, 0), 0.3, 0.7, 1400);
  } else {
    Sound.squeak();
    u.hop = 1;
  }
  bio();
}

function feed() {
  if (!stage.near || !Save.hearts) return;
  const u = stage.near.userData;
  Save.hearts--;
  Save.fed[u.a] = (Save.fed[u.a] || 0) + 1;
  keep();
  u.hop = 1;
  Sound.eat();
  buzz([10, 40, 10]);
  for (let i = 0; i < 6; i++)
    puff(
      'heart',
      stage.near.position.clone().add(V((i - 2.5) * 0.15, 0.5, 0.3)),
      V((i - 2.5) * 0.25, 1 + Math.random(), 0),
      0.25,
      0.5,
      1000,
      i * 70
    );
  if (Save.fed[u.a] === 3 && !u.kin) {
    const b = Animals.bow();
    b.scale.setScalar(0.62);
    b.position.set(0.17, 0.43, 0.12);
    b.raycast = () => {};
    stage.near.add(b);
  }
  bio();
}

function dress() {
  // pick a hat for the critter you tapped
  const u = stage.near!.userData,
    i = u.a,
    a = Animals.of(i),
    have = Hats.stars(Save),
    n = Hats.open(Save),
    pick = (h: number | undefined) => () => {
      if (h === undefined) delete Save.hat[i];
      else Save.hat[i] = h;
      keep();
      Hats.wear(stage.near!, i, h);
      u.hop = 1;
      Sound.squeak();
      closeModal();
    },
    cell = (h: number | undefined, open: boolean) => {
      const b = document.createElement('button'),
        im = shot(
          'w' + i + '-' + h,
          () => {
            const m = Hats.wear(Animals.mesh(i), i, h);
            m.position.y = -0.3;
            m.scale.setScalar(1.2);
            return m;
          },
          0.2,
          0.1,
          320
        ),
        c = document.createElement('canvas'),
        s = document.createElement('small');
      c.width = c.height = 224;
      c.getContext('2d')!.drawImage(im, 0, 0, 224, 224);
      s.textContent = h === undefined ? 'No hat' : open ? HATS[h].name : '★ ' + HATS[h].stars;
      b.append(c, s);
      b.disabled = !open;
      if (Save.hat[i] === h) b.className = 'sun';
      b.onclick = pick(h);
      return b;
    };
  modal('Hats for ' + a.name, '<p></p><div id="hats"></div>', [['Done', null, true]]);
  $('vb').firstChild!.textContent =
    n < HATS.length ? 'You have ' + have + ' stars. The next hat needs ' + HATS[n].stars + '.' : 'You have every hat!';
  $('hats').append(cell(undefined, true), ...HATS.map((_, h) => cell(h, h < n)));
}

wireUi({
  openLevel,
  start,
  play,
  enter,
  show,
  clearCrate,
  endingComic: go => comic(ENDING, go),
  chest,
  lay,
  bio
});
wireCrate(show);

// ---------- fingers, mouse and keys ----------
const cv = $<HTMLCanvasElement>('view'),
  fingers = new Map<number, { x: number; y: number; t?: number }>();
let moved = 0,
  pinch = 0,
  slop = 6,
  pressed: THREE.Object3D | null = null,
  pressedMate: THREE.Object3D | null = null;
const letGo = () => {
  if (pressed) {
    const m = pressed;
    pressed = null;
    if (m.userData.id !== undefined) m.scale.setScalar(1);
  }
  if (pressedMate) {
    const m = pressedMate;
    pressedMate = null;
    if (m.userData.id !== undefined) m.scale.setScalar(1);
  }
  highlightMate(null);
}; // a cube squashes under the finger; slide off and nothing happens
const gapOf = () => {
  const [a, b] = [...fingers.values()];
  return Math.hypot(a.x - b.x, a.y - b.y);
};

cv.addEventListener('pointerdown', e => {
  Sound.wake();
  try {
    cv.setPointerCapture(e.pointerId);
  } catch (_) {}
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (fingers.size === 1) {
    moved = 0;
    slop = e.pointerType === 'mouse' ? 6 : 13;
    const G = getCrate(),
      h = stage.mode === 'play' && G && !G.over && $('veil').hidden && under(e.clientX, e.clientY, slop);
    if (h && h.userData.id !== undefined && !anims.size) {
      pressed = h;
      h.scale.setScalar(0.91);
      const b = G.p.blocks[h.userData.id];
      if (b.k === 'friend' && b.mate !== undefined) {
        const mate = G.mesh.get(b.mate);
        if (mate) {
          pressedMate = mate;
          mate.scale.setScalar(0.91);
          highlightMate(b.id);
        }
      }
    }
  } else {
    letGo();
    moved = 99;
    pinch = gapOf();
  }
  orbit.vy = orbit.vp = 0;
});

cv.addEventListener('pointermove', e => {
  const f = fingers.get(e.pointerId);
  if (!f) {
    if (e.pointerType === 'mouse' && stage.mode === 'play' && $('veil').hidden && !anims.size) {
      const G = getCrate(),
        h = G && !G.over ? under(e.clientX, e.clientY, 6) : null;
      highlightMate(h && h.userData.id !== undefined ? h.userData.id : null);
    }
    return;
  }
  const dx = e.clientX - f.x,
    dy = e.clientY - f.y;
  f.x = e.clientX;
  f.y = e.clientY;
  moved += Math.hypot(dx, dy);
  if (fingers.size > 1) {
    const g = gapOf();
    orbit.zoom = clampN((orbit.zoom * pinch) / Math.max(20, g), 0.5, 1.5);
    pinch = g;
    return;
  }
  if (moved < slop || stage.mode === 'won') return;
  letGo();
  orbit.aim = null;
  const k = 4.6 / Math.min(stage.W, 560);
  orbit.yaw -= dx * k;
  orbit.pitch = clampN(orbit.pitch + dy * k, orbit.lo, orbit.hi);
  orbit.vy = -dx * k * 0.6;
  orbit.vp = dy * k * 0.6;
  f.t = e.timeStamp;
});

addEventListener('gesturestart', e => e.preventDefault());
addEventListener('contextmenu', e => {
  if (e.target === cv) e.preventDefault();
});

const lift = (e: PointerEvent) => {
  const f = fingers.get(e.pointerId);
  if (!f) return;
  fingers.delete(e.pointerId);
  letGo();
  if (e.type === 'pointerup' && moved < slop && !fingers.size) press(e.clientX, e.clientY);
  else if (f.t && e.timeStamp - f.t > 70) orbit.vy = orbit.vp = 0;
};
cv.addEventListener('pointerup', lift);
cv.addEventListener('pointercancel', lift);
cv.addEventListener(
  'wheel',
  e => {
    e.preventDefault();
    orbit.zoom = clampN(orbit.zoom * Math.exp(e.deltaY * 0.0012), 0.5, 1.5);
  },
  { passive: false }
);

let secretTaps = 0,
  secretAt = 0;

function press(x: number, y: number) {
  if (!$('veil').hidden) return;
  const h = under(x, y, slop);
  if (!h) return;
  if (stage.mode === 'meadow') greet(h as Folk);
  else if (h === stage.animal) {
    stage.hop = 1;
    buzz(10);
    if (stage.mode === 'title' && !Save.secret) {
      const now = performance.now();
      secretTaps = now - secretAt > 3500 ? 1 : secretTaps + 1;
      secretAt = now;
      if (secretTaps >= 5) {
        secretTaps = 0;
        if (!calm) confetti(0.68);
        unlockSecret();
        return;
      }
      Sound.hop(secretTaps);
      for (let i = 0; i < 3; i++)
        puff(
          'star',
          stage.animal.position.clone().add(V((i - 1) * 0.35, 0.7, 0.4)),
          V((i - 1) * 0.6, 1.3 + i * 0.2, 0),
          0.24,
          0.48,
          750,
          i * 60
        );
      return;
    }
    Sound.squeak();
  } else if (stage.mode === 'play') tapCube(h.userData.id);
  else if (stage.mode === 'title') {
    wobble(h, 0.14);
    Sound.tick();
  }
}

const held = new Set<string>();
addEventListener('keydown', e => {
  if (!$('veil').hidden) return;
  if (/^Arrow/.test(e.key) && ['play', 'title', 'meadow', 'won'].includes(stage.mode)) {
    held.add(e.key);
    e.preventDefault();
  }
  if (stage.mode === 'play' && !e.repeat && !e.metaKey && !e.ctrlKey) {
    const k = e.key.toLowerCase();
    if (k === 'u') undo();
    if (k === 'h') hint();
  }
});
addEventListener('keyup', e => held.delete(e.key));
addEventListener('blur', () => held.clear());

// ---------- UI button wiring ----------
const on = (id: string, f: () => unknown) => {
  $(id).onclick = () => {
    Sound.wake();
    Sound.tick();
    f();
  };
};
on('play', () => {
  if (Save.story) return picker();
  Save.story = true;
  keep();
  comic(BEGIN, picker);
});
on('tostory', story);
on('tomeadow', meadow);
on('modemeadow', meadow);
on('feed', feed);
on('dress', dress);
on('snap', snap);
on('clock', () => {
  stage.shift = stage.shift ? 0 : night() ? 12 + (hour() >= 20 ? 4 : 0) : (22 - hour() + 24) % 24;
  shine();
  stage.near = null;
  bio();
});
on('today', () => {
  const d = DAY();
  if (dayLog(d)) return dayCard(d, true);
  openLevel(d, putBy(d, Save.dcur));
});
on('mpause', mpause);
on('wmap', () => {
  const G = getCrate()!;
  return isDay(G.i) && dayLog(G.i) ? dayCard(G.i) : leave(map);
});
on('next', () => {
  const i = getCrate()!.i + 1;
  leave(() => (isDay(i) ? picker() : openLevel(i)));
});
$('undo').onclick = undo;
on('hint', hint);
on('pause', pause);
for (const b of document.querySelectorAll<HTMLElement>('.tohome'))
  b.onclick = () => {
    Sound.tick();
    stage.mode === 'modes' ? title() : picker();
  };
$('map').onclick = e => {
  const b = (e.target as Element).closest<HTMLButtonElement>('.stop');
  if (b && !b.disabled) {
    Sound.wake();
    Sound.tick();
    start(+b.dataset.i!);
  }
};
for (const b of document.querySelectorAll<HTMLElement>('.gear')) {
  b.innerHTML =
    '<svg viewBox="-20 -20 40 40" class="solid"><path d="M-4-18H4L5.5-12.5 10-10.5 15-13.5 19-7 15-3V3L19 7 15 13.5 10 10.5 5.5 12.5 4 18H-4L-5.5 12.5-10 10.5-15 13.5-19 7-15 3V-3L-19-7-15-13.5-10-10.5-5.5-12.5ZM0-6.5A6.5 6.5 0 1 0 0 6.5 6.5 6.5 0 1 0 0-6.5Z" fill-rule="evenodd"/></svg>';
  b.onclick = () => {
    Sound.wake();
    Sound.tick();
    settings();
  };
}

// ---------- every frame ----------
let sky = 0,
  last = 0,
  slow = 0,
  frames = 0,
  bad = 0,
  tick = 0;

function frame(now: number) {
  requestAnimationFrame(frame);
  const raw = now - last;
  last = now;
  if (document.hidden) return;
  const dt = Math.min(raw, 50);
  tick += dt;
  sky += dt;
  const G = getCrate();
  if (sky >= 30) {
    const flat = ['map', 'modes', 'mini'].includes(stage.mode),
      u = 0.5 / (Math.tan((14 * Math.PI) / 180) * orbit.dist * orbit.zoom),
      won = stage.mode === 'won',
      high = won && stage.animal ? stage.animal.position.y : 0,
      floor =
        stage.mode === 'meadow' || flat
          ? 0
          : clampN(
              0.5 - liftOf() + (stage.mode === 'title' ? 0.195 : won ? 1.86 * u : stage.span * u + 0.045),
              stage.H < 520 ? 0.5 : 0.3,
              0.9
            );
    Sky.rays = won ? clampN(0.5 - liftOf(), 0.2, 0.6) : 0;
    Sky.cx = 0.5 + (flat ? 0 : aside());
    Sky.dim = won ? 1 - high * 0.5 : stage.mode === 'title' ? 0.8 : 1;
    Sky.draw(
      sky / 1000,
      flat ? 0 : orbit.yaw,
      floor,
      (won
        ? 4.2 * u * stage.H * (1 - high * 0.25)
        : Math.min(stage.W * (stage.mode === 'title' ? 0.62 : 0.8), stage.span * 2 * u * stage.H)) *
        (G ? 0.35 + 0.65 * Math.sqrt(G.s.left.size / G.p.blocks.length) : 1),
      calm
    );
    sky = 0;
  }
  stepScenePic(dt);
  if (raw < 200 && !stage.hold) {
    slow += raw;
    if (++frames === 60) {
      bad = slow / 60 > 24 ? bad + 1 : 0;
      if (bad > 1) {
        bad = 0;
        if (stage.mode === 'mini') {
          if (Flat.cap > 1.5) {
            Flat.cap -= 0.5;
            size();
          }
        } else if (stage.ratio > 1.25) {
          stage.ratio = Math.max(1.25, stage.ratio - 0.4);
          size();
        }
      }
      slow = frames = 0;
    }
  } // too slow for two seconds running: draw a little less finely
  if (stage.mode === 'mini' && $('veil').hidden) Flat.frame(dt / 1000);
  if (['map', 'modes', 'mini'].includes(stage.mode)) return;
  step(dt);
  const s = dt / 1000;
  for (const [k, y, p] of [
    ['ArrowLeft', -1, 0],
    ['ArrowRight', 1, 0],
    ['ArrowUp', 0, 1],
    ['ArrowDown', 0, -1]
  ] as [string, number, number][])
    if (held.has(k)) {
      orbit.aim = null;
      orbit.yaw += y * s * 2.4;
      orbit.pitch = clampN(orbit.pitch + p * s * 2, orbit.lo, orbit.hi);
    }
  if (orbit.aim) {
    const k = 1 - Math.exp(-s * 7);
    orbit.yaw += (orbit.aim.yaw - orbit.yaw) * k;
    orbit.pitch += (orbit.aim.pitch - orbit.pitch) * k;
    if (Math.abs(orbit.aim.yaw - orbit.yaw) + Math.abs(orbit.aim.pitch - orbit.pitch) < 0.004) orbit.aim = null;
  } else if (!fingers.size) {
    orbit.yaw += orbit.vy;
    orbit.pitch = clampN(orbit.pitch + orbit.vp, orbit.lo, orbit.hi);
    const k = Math.exp(-s * 5);
    orbit.vy *= k;
    orbit.vp *= k;
    if (!calm && stage.mode === 'title') orbit.yaw += Math.cos(tick / 2600) * s * 0.1;
  }
  if (stage.mode === 'meadow') orbit.yaw = clampN(orbit.yaw, -0.8, 0.8);
  aimCam();
  if (stage.animal) {
    const animal = stage.animal;
    stage.hop = Math.max(0, stage.hop - s * 1.1);
    const k = animal.userData.s,
      party = stage.mode === 'won' && !calm ? Math.abs(Math.sin(tick / 210)) : Math.abs(Math.sin(stage.hop * 9)) * stage.hop,
      b = calm ? 0 : Math.sin(tick / 620) * 0.018;
    animal.scale.set(k * (1 + b - party * 0.05), k * (1 - b + party * 0.07), k * (1 + b - party * 0.05));
    if (stage.mode === 'title') strike(stage.hop > 0.25 && !Save.hat[animal.userData.i] ? 'leap' : undefined);
    animal.rotation.z = stage.mode === 'won' ? (calm ? -0.08 : Math.sin(tick / 420) * 0.09 - 0.04) : 0;
    animal.position.x = animal.userData.x || 0;
    animal.position.z = animal.userData.z || 0;
    animal.position.y = (animal.userData.y || 0) + party * (stage.mode === 'play' ? 0.06 : 0.32) * Math.min(k, 1.5);
    let d = (orbit.yaw - animal.rotation.y - pile.rotation.y) % 6.2832;
    if (d > Math.PI) d -= 6.2832;
    if (d < -Math.PI) d += 6.2832;
    animal.rotation.y += d * (1 - Math.exp(-s * 4));
  }
  if (stage.mode === 'meadow' && !calm)
    for (const m of stage.folk) {
      const u = m.userData;
      if (u.a < 0) continue;
      u.t -= s;
      if (u.nap && !u.hop) {
        const b = Math.sin(tick / 1100 + m.position.x * 3) * 0.025;
        m.scale.set(u.s! + b, u.s! - b * 1.4, u.s! + b);
        if (u.t < 0) {
          u.t = 4 + Math.random() * 7;
          puff('z', m.position.clone().add(V(0.2, 0.5, 0.2)), V(0.3, 0.9, 0), 0.25, 0.55, 1900);
        }
        continue;
      }
      if (u.t < 0 && !u.hop) {
        u.t = 3 + Math.random() * 8;
        u.hop = 0.55;
        u.turn = (Math.random() - 0.5) * 1.4;
      }
      if (u.hop) {
        u.hop = Math.max(0, u.hop - s * 0.9);
        const j = Math.abs(Math.sin(u.hop * 5.7));
        m.position.y = u.y + j * 0.4;
        m.scale.set(u.s! - j * 0.06, u.s! + j * 0.1, u.s! - j * 0.06);
        if (u.turn) {
          m.rotation.y += u.turn * s;
          if (!u.hop) u.turn = 0;
        }
      } else {
        const b = Math.sin(tick / 600 + m.position.x * 3) * 0.02;
        m.scale.set(u.s! + b, u.s! - b, u.s! + b);
      }
    }
  if (stage.mode === 'won' && !calm)
    for (const q of fx.children) if (q.userData.at) q.position.y = q.userData.at.y + Math.sin(tick / 700 + q.userData.i * 1.9) * 0.09;
  stepConfetti(s);
  if (!stage.contextLost) {
    flushPortrait(false);
    R3.render(scene, cam);
  }
}

addEventListener('resize', () => {
  const was = stage.H < 520;
  size();
  if (stage.mode === 'meadow' && was !== stage.H < 520) meadow();
});
for (const t of [400, 1200])
  setTimeout(() => {
    if (stage.W !== innerWidth || stage.H !== innerHeight) size();
  }, t);
addEventListener('pageshow', () => {
  if (stage.W !== innerWidth || stage.H !== innerHeight) size();
});

initCrateHud();
for (const q of $('mbar').querySelectorAll('svg')) q.innerHTML = STAR;
const font = document.fonts
  ? Promise.race([document.fonts.load('700 40px Fredoka'), new Promise(r => setTimeout(r, 1500))])
  : Promise.resolve();
font
  .catch(() => {})
  .then(() => {
    Flat.init($<HTMLCanvasElement>('board'));
    Cubes.init(Math.min(4, R3.capabilities.getMaxAnisotropy()));
    size();
    title();
    requestAnimationFrame(frame);
  });

(self as unknown as { __crate: Record<string, unknown> }).__crate = {
  App,
  Flat,
  Modes,
  pics,
  urls,
  dayCard,
  dayText,
  finishDay,
  dayLog,
  streak,
  zoo: (i: number, pose: Pose) => shot('z' + i + pose, () => Animals.mesh(i, false, pose || undefined), pose === 'side' ? 1.2 : 0.25, 0.12),
  dress,
  snap,
  shine,
  set shift(v: number) {
    stage.shift = v;
  },
  DAY,
  lost,
  set hold(v: boolean) {
    stage.hold = v;
    stage.ratio = Math.min(devicePixelRatio, 3);
    Flat.cap = 3;
    size();
  },
  play,
  picker,
  leave,
  comic,
  Phone,
  chest,
  BEGIN,
  ENDING,
  story,
  luggage,
  unlockSecret,
  get G() {
    return getCrate();
  },
  orbit,
  Save,
  tapCube,
  viewFor,
  openLevel,
  enter,
  meadow,
  map,
  title,
  undo,
  hint,
  get mode() {
    return stage.mode;
  },
  sees,
  press,
  cam,
  home,
  under: (x: number, y: number) => under(x, y, slop),
  Sky,
  get anims() {
    return anims.size;
  }
}; // for the automatic tests
keepOffline();
