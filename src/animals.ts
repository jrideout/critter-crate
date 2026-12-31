// The animals. Heads and bodies are smooth shapes with the face and tummy painted on, so edges stay crisp at any size;
// ears, arms, legs and tails are swept tubes and petals. They face +z and fit in a box about 1 unit tall.
import * as THREE from 'three';
import { rng, type Vec3 } from './rules';

type Spot = [x: number, y: number];
type Tube = [x: number, y: number, z: number, thickness: number][];
type Color = string | ((t: number) => string); // one colour, or a colour for each place along a shape
type RGB = [number, number, number];
export type Pose = string | null | undefined; // 'leap' or none
type Shape = 'ball' | 'orb' | 'cone' | 'pipe' | 'box' | 'disc' | 'ring' | 'dome';

// A mesh with its drawn outline as its only child, apart from a hat or a bow.
export type Figure = THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
export type Kit = InstanceType<typeof Animals.Kit>;

export const Animals = (() => {
  const V = (...a: [x?: number, y?: number, z?: number]) => new THREE.Vector3(...a),
    pi = Math.PI,
    clamp = (v: number) => Math.max(0, Math.min(1, v)),
    step = (a: number, b: number, v: number) => {
      const t = clamp((v - a) / (b - a));
      return t * t * (3 - 2 * t);
    },
    bell = (v: number, w: number) => Math.exp((-v * v) / (w * w));
  let G: Record<Shape, THREE.BufferGeometry> | undefined;
  const shapes = () =>
    G ||
    (G = {
      ball: new THREE.SphereGeometry(1, 18, 13),
      orb: new THREE.SphereGeometry(1, 44, 30),
      cone: new THREE.ConeGeometry(1, 2, 24),
      pipe: new THREE.CylinderGeometry(1, 1, 2, 28),
      box: new THREE.BoxGeometry(2, 2, 2),
      disc: new THREE.SphereGeometry(1, 56, 13),
      ring: new THREE.TorusGeometry(1, 0.3, 12, 40),
      dome: new THREE.SphereGeometry(1, 36, 16, 0, pi * 2, 0, pi / 2)
    });
  const SHADE = new THREE.Color('#c98f86'),
    WHITE = new THREE.Color('#ffffff'),
    tone = (c: THREE.Color, a: number): RGB => {
      const s = WHITE.clone().lerp(SHADE, a);
      return [c.r * s.r, c.g * s.g, c.b * s.b];
    };
  // Collects parts into one mesh. q is the detail: 0 for the meadow, 1 for small pictures, 2 for close up.
  class Kit {
    headOnly: boolean | undefined;
    q: number;
    p: number[]; // places, normals, colours, spots on the picture, triangles, and the triangles that get an outline
    n: number[];
    c: number[];
    u: number[];
    i: number[];
    o: number[];
    bare: boolean;
    leap?: boolean;
    head!: Vec3;
    on!: (x: number, y: number, out?: number) => Vec3;
    constructor(headOnly?: boolean, q = 1) {
      this.headOnly = headOnly;
      this.q = q;
      this.p = [];
      this.n = [];
      this.c = [];
      this.u = [];
      this.i = [];
      this.o = [];
      this.bare = false;
    }
    vert(p: THREE.Vector3, n: THREE.Vector3, c: RGB, u: Spot = [0.003, 0.997]) {
      this.p.push(p.x, p.y, p.z);
      this.n.push(n.x, n.y, n.z);
      this.c.push(...c);
      this.u.push(...u);
    }
    tri(o: number, list: ArrayLike<number> & Iterable<number>, ink = !this.bare) {
      for (const i of list) {
        this.i.push(o + i);
        if (ink) this.o.push(o + i);
      }
    }
    add(type: Shape, col: string, pos: Vec3, size: number | Vec3, rot?: Vec3): this {
      if (this.headOnly && pos[1] < -0.1) return this;
      const s: Vec3 = typeof size === 'number' ? [size, size, size] : size,
        big = Math.max(...s),
        g = shapes()[type === 'ball' && big > 0.07 && this.q ? 'orb' : type],
        inked = !this.bare && !(type === 'ball' && big < 0.05),
        m = new THREE.Matrix4().compose(V(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))), V(...s)),
        nm = new THREE.Matrix3().getNormalMatrix(m),
        o = this.p.length / 3,
        c = new THREE.Color(col),
        v = V(),
        w = V(),
        P = g.attributes.position,
        N = g.attributes.normal;
      for (let i = 0; i < P.count; i++)
        this.vert(v.fromBufferAttribute(P, i).applyMatrix4(m), w.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(), [c.r, c.g, c.b]);
      this.tri(o, g.index!.array, inked);
      return this;
    }
    two(type: Shape, col: string, [x, y, z]: Vec3, size: number | Vec3, rot: Vec3 = [0, 0, 0]) {
      this.add(type, col, [x, y, z], size, rot);
      return this.add(type, col, [-x, y, z], size, [rot[0], -rot[1], -rot[2]]);
    }
    // A ball bent by f, which takes a direction and gives a place. col(d) gives a color; page 0 or 1 paints it from that half of the picture instead.
    blob(
      f: (d: THREE.Vector3) => THREE.Vector3,
      rows: number,
      segs: number,
      col: (d: THREE.Vector3, p: THREE.Vector3) => RGB,
      page?: number
    ) {
      const o = this.p.length / 3,
        e = 0.012,
        idx: number[] = [];
      for (let i = 0; i <= rows; i++)
        for (let j = 0; j <= segs; j++) {
          const t = clamp(i / rows) * pi,
            a = (j / segs) * pi * 2,
            d = V(Math.sin(t) * Math.cos(a), Math.sin(t) * Math.sin(a), Math.cos(t)),
            p = f(d),
            t1 = Math.abs(d.y) < 0.9 ? V(0, 1, 0).cross(d).normalize() : V(1, 0, 0).cross(d).normalize(),
            t2 = d.clone().cross(t1),
            n = f(d.clone().addScaledVector(t1, e).normalize())
              .sub(f(d.clone().addScaledVector(t1, -e).normalize()))
              .cross(f(d.clone().addScaledVector(t2, e).normalize()).sub(f(d.clone().addScaledVector(t2, -e).normalize())))
              .normalize();
          const r = 1 - (1 - t / pi) ** 2;
          this.vert(
            p,
            n,
            col(d, p),
            page === undefined ? undefined : [(page + 0.5 + 0.47 * r * Math.cos(a)) / 2, 0.5 + 0.47 * r * Math.sin(a)]
          );
          if (i < rows && j < segs) {
            const q = i * (segs + 1) + j,
              w = q + segs + 1;
            idx.push(q, w, q + 1, q + 1, w, w + 1);
          }
        }
      this.tri(o, idx);
      return this;
    }
    // A skin over rings: f(t, a) gives a place for t from 0 to 1 and the angle a. col(t) gives its color. Used for the islands.
    loft(f: (t: number, a: number) => THREE.Vector3, rows: number, segs: number, col: (t: number, a: number) => string) {
      const o = this.p.length / 3,
        e = 0.004,
        idx: number[] = [];
      for (let i = 0; i <= rows; i++)
        for (let j = 0; j <= segs; j++) {
          const t = i / rows,
            a = (j / segs) * pi * 2,
            n = f(t, a + 0.02)
              .sub(f(t, a - 0.02))
              .cross(f(Math.min(1, t + e), a).sub(f(Math.max(0, t - e), a)));
          if (n.lengthSq() < 1e-14) n.set(0, t < 0.5 ? 1 : -1, 0);
          const c = new THREE.Color(col(t, a));
          this.vert(f(t, a), n.normalize(), [c.r, c.g, c.b]);
          if (i < rows && j < segs) {
            const q = i * (segs + 1) + j,
              w = q + segs + 1;
            idx.push(q, q + 1, w, q + 1, w + 1, w);
          }
        }
      this.tri(o, idx);
      return this;
    }
    // A round tube along points [x, y, z, thickness]. col is a color or a function of how far along it is (0 to 1). flat squashes it sideways.
    tube(pts: Tube, col: Color, flat = 1) {
      const N = this.q > 1 ? 40 : this.q ? 26 : 14,
        S = this.q > 1 ? 24 : this.q ? 18 : 10,
        cur = new THREE.CatmullRomCurve3(pts.map(p => V(p[0], p[1], p[2]))),
        rad = (t: number) => {
          const f = t * (pts.length - 1),
            i = Math.min(pts.length - 2, Math.floor(f)),
            k = step(0, 1, f - i);
          return pts[i][3] * (1 - k) + pts[i + 1][3] * k;
        },
        o = this.p.length / 3,
        idx: number[] = [];
      let side: THREE.Vector3 | null = null;
      const cap = 6,
        rings = [];
      for (let i = cap; i > 0; i--) rings.push([0, -Math.sin(((i / cap) * pi) / 2), Math.cos(((i / cap) * pi) / 2)]);
      for (let i = 0; i <= N; i++) rings.push([i / N, 0, 1]);
      for (let i = 1; i <= cap; i++) rings.push([1, Math.sin(((i / cap) * pi) / 2), Math.cos(((i / cap) * pi) / 2)]);
      rings.forEach(([t, out, w], i) => {
        const c = cur.getPoint(t),
          T = cur.getTangent(t).normalize(),
          r = rad(t);
        side = side
          ? side.addScaledVector(T, -side.dot(T)).normalize()
          : (Math.abs(T.z) < 0.8 ? V(0, 0, 1) : V(0, 1, 0)).cross(T).normalize();
        const up = T.clone().cross(side),
          k = new THREE.Color(typeof col === 'function' ? col(t) : col);
        for (let j = 0; j <= S; j++) {
          const a = (j / S) * pi * 2,
            n = side
              .clone()
              .multiplyScalar(Math.cos(a) * w)
              .addScaledVector(up, Math.sin(a) * w * flat);
          this.vert(
            c
              .clone()
              .addScaledVector(n, r)
              .addScaledVector(T, out * r),
            side
              .clone()
              .multiplyScalar(Math.cos(a) * w * flat)
              .addScaledVector(up, Math.sin(a) * w)
              .addScaledVector(T, out)
              .normalize(),
            [k.r, k.g, k.b]
          );
          if (i < rings.length - 1 && j < S) {
            const q = i * (S + 1) + j,
              z = q + S + 1;
            idx.push(q, q + 1, z, q + 1, z + 1, z);
          }
        }
      });
      this.tri(o, idx);
      return this;
    }
    tubes(pts: Tube, col: Color, flat?: number) {
      this.tube(pts, col, flat);
      return this.tube(
        pts.map(([x, ...r]): Tube[number] => [-x, ...r]),
        col,
        flat
      );
    }
    // A leaf shape standing on pos: ears, spikes, horns, tufts. point: 0 round top, 1 sharp. Turned by rot about its foot.
    petal(col: Color, [x, y, z]: Vec3, [w, h, d]: Vec3, rot: Vec3 = [0, 0, 0], point = 0.8, push = 0) {
      const R = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
        f = (v: THREE.Vector3) => {
          const u = (v.y + 1) / 2,
            k = 1 - point * u ** 1.6;
          return V(v.x * w * k, u * h, v.z * d * k + push)
            .applyQuaternion(R)
            .add(V(x, y, z));
        },
        n: Spot = this.q > 1 ? [26, 34] : this.q ? [18, 24] : [10, 14];
      const g = typeof col === 'function' ? col : () => col;
      return this.blob(f, ...n, v => {
        const c = new THREE.Color(g((v.y + 1) / 2));
        return [c.r, c.g, c.b];
      });
    }
    petals(col: Color, [x, y, z]: Vec3, s: Vec3, [a, b, c]: Vec3 = [0, 0, 0], point?: number, push?: number) {
      this.petal(col, [x, y, z], s, [a, b, c], point, push);
      return this.petal(col, [-x, y, z], s, [a, -b, -c], point, push);
    }
    done() {
      const F = (a: [number[], number]) => new THREE.Float32BufferAttribute(a[0], a[1]),
        g = new THREE.BufferGeometry();
      g.setAttribute('position', F([this.p, 3]));
      g.setAttribute('normal', F([this.n, 3]));
      g.setAttribute('color', F([this.c, 3]));
      g.setAttribute('uv', F([this.u, 2]));
      g.setIndex(this.i);
      const k = new THREE.BufferGeometry();
      k.setAttribute('position', g.attributes.position);
      k.setAttribute('normal', g.attributes.normal);
      k.setIndex(this.o);
      g.userData.ink = k;
      return g;
    } // ink: the parts that get an outline; eyes, cheeks and other small features don't
    soft(f: (k: this) => unknown) {
      const b = this.bare;
      this.bare = true;
      f(this);
      this.bare = b;
      return this;
    }
  }
  const DARK = '#2b1716',
    CREAM = '#fff6e6',
    LINE = '#5a3226';

  // ---------- painting: x and y are angles from the middle of the face, so 0.4 is a bit to the side and 1.5 is the ear ----------
  class Paint {
    g: CanvasRenderingContext2D;
    S: number;
    cx: number;
    cy: number;
    R: number;
    constructor(g: CanvasRenderingContext2D, page: number, S: number) {
      this.g = g;
      this.S = S;
      this.cx = (page + 0.5) * S;
      this.cy = S / 2;
      this.R = 0.47 * S;
    }
    at(x: number, y: number): Spot {
      const t = Math.min(pi, Math.hypot(x, y)) || 1e-6,
        r = (this.R * (1 - (1 - t / pi) ** 2)) / Math.hypot(x, y) || 0;
      return [this.cx + x * r, this.cy - y * r];
    }
    all(c: string) {
      this.g.fillStyle = c;
      this.g.beginPath();
      this.g.arc(this.cx, this.cy, this.R * 1.05, 0, 7);
      this.g.fill();
      return this;
    }
    path(pts: Spot[], shut?: boolean) {
      const g = this.g;
      g.beginPath();
      pts.forEach((p, i) => {
        const q = this.at(...p);
        i ? g.lineTo(...q) : g.moveTo(...q);
      });
      if (shut) g.closePath();
    }
    smooth(pts: Spot[], shut?: boolean) {
      return new THREE.CatmullRomCurve3(
        pts.map(([x, y]) => V(x, y, 0)),
        shut,
        'centripetal'
      )
        .getPoints(pts.length * 12)
        .map((p): Spot => [p.x, p.y]);
    }
    shape(c: string, pts: Spot[]) {
      this.path(this.smooth(pts, true), true);
      this.g.fillStyle = c;
      this.g.fill();
      return this;
    }
    both(c: string, half: Spot[]) {
      return this.shape(c, [
        ...half,
        ...half
          .slice()
          .reverse()
          .filter(p => Math.abs(p[0]) > 0.001)
          .map(([x, y]): Spot => [-x, y])
      ]);
    } // half an outline, from top to bottom, mirrored
    oval(c: string, x: number, y: number, a: number, b: number, r = 0) {
      const p: Spot[] = [];
      for (let i = 0; i < 48; i++) {
        const t = (i / 48) * pi * 2,
          u = Math.cos(t) * a,
          v = Math.sin(t) * b;
        p.push([x + u * Math.cos(r) - v * Math.sin(r), y + u * Math.sin(r) + v * Math.cos(r)]);
      }
      this.path(p, true);
      this.g.fillStyle = c;
      this.g.fill();
      return this;
    }
    ovals(c: string, x: number, y: number, a: number, b: number, r = 0) {
      return this.oval(c, x, y, a, b, r).oval(c, -x, y, a, b, -r);
    }
    line(c: string, w: number, pts: Spot[]) {
      this.path(this.smooth(pts));
      this.g.strokeStyle = c;
      this.g.lineWidth = w * this.R * 0.62;
      this.g.lineCap = this.g.lineJoin = 'round';
      this.g.stroke();
      return this;
    }
    lines(c: string, w: number, pts: Spot[]) {
      return this.line(c, w, pts).line(
        c,
        w,
        pts.map(([x, y]): Spot => [-x, y])
      );
    }
    glow(c: string, x: number, y: number, a: number, b: number, k = 0.8) {
      const g = this.g,
        [X, Y] = this.at(x, y),
        s = this.R * 0.62;
      g.save();
      g.translate(X, Y);
      g.scale(a * s, b * s);
      const q = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      q.addColorStop(0, c);
      q.addColorStop(0.45, c);
      q.addColorStop(1, c + '00');
      g.globalAlpha = k;
      g.fillStyle = q;
      g.beginPath();
      g.arc(0, 0, 1, 0, 7);
      g.fill();
      g.restore();
      return this;
    }
    glows(c: string, x: number, y: number, a: number, b: number, k?: number) {
      return this.glow(c, x, y, a, b, k).glow(c, -x, y, a, b, k);
    }
  }
  // What makes one kind of animal: colours, the shape of its head and body, and how its face and tummy are painted.
  interface Look {
    c: string; // main colour
    bc?: string; // body, where it differs
    limb?: string;
    leg?: string;
    feet?: string;
    arm?: [string, string]; // near the shoulder, and the paw
    head?: Vec3;
    body?: Vec3;
    foot?: Vec3;
    by?: number;
    snout?: number; // how far it sticks out, how wide, and where
    sw?: number;
    sy?: number;
    cheek?: number;
    top?: number;
    nose?: string;
    ny?: number;
    ns?: number;
    hold?: boolean;
    wing?: boolean;
    arms?: boolean;
    thick?: number;
    tail?: Tube;
    tailc?: Color;
    flat?: number;
    face: (p: Paint, glad: boolean) => unknown;
    belly?: (p: Paint) => unknown;
  }
  type Entry = [kind: string, name: string, what: string, line: string, look: Look, more: (k: Kit) => Kit];
  interface Kind {
    kind: string;
    name: string;
    what: string;
    line: string;
    o: Look;
    make: (k: Kit, pose?: Pose) => Kit;
  }
  const eyes = (p: Paint, { x = 0.43, y = -0.04, r = 0.15, tint = '#7a4630' } = {}) => {
    for (const s of [1, -1]) {
      p.oval(DARK, s * x, y, r, r * 1.22)
        .glow(tint, s * x, y - r * 0.62, r * 0.78, r * 0.5, 0.95)
        .oval('#ffffff', s * x - r * 0.3, y + r * 0.48, r * 0.36, r * 0.42)
        .oval('#ffffff', s * x + r * 0.36, y - r * 0.5, r * 0.16, r * 0.18);
    }
    return p;
  };
  const cheeks = (p: Paint, c = '#ff8f8a', x = 0.74, y = -0.36) => p.glows(c, x, y, 0.2, 0.13, 0.75);
  const brows = (p: Paint, c: string, x = 0.4, y = 0.27) =>
    p.lines(c, 0.032, [
      [x - 0.07, y],
      [x, y + 0.035],
      [x + 0.08, y + 0.01]
    ]);
  const mouth = (p: Paint, y = -0.5, glad?: boolean, c = LINE) => {
    if (glad)
      return p
        .shape('#8a2f33', [
          [-0.2, y + 0.03],
          [0, y - 0.02],
          [0.2, y + 0.03],
          [0.15, y - 0.16],
          [0, y - 0.25],
          [-0.15, y - 0.16]
        ])
        .oval('#ff8b8f', 0, y - 0.165, 0.1, 0.06)
        .line(c, 0.03, [
          [-0.24, y + 0.06],
          [-0.2, y + 0.03],
          [0, y - 0.02],
          [0.2, y + 0.03],
          [0.24, y + 0.06]
        ]);
    return p
      .line(c, 0.032, [
        [0, y + 0.1],
        [0, y]
      ])
      .lines(c, 0.032, [
        [0, y],
        [0.05, y - 0.055],
        [0.12, y - 0.06],
        [0.18, y - 0.005]
      ]);
  };
  const whisk = (p: Paint, c = '#5a3a2e') =>
    p
      .lines(c, 0.016, [
        [0.62, -0.36],
        [0.86, -0.3],
        [1.08, -0.3]
      ])
      .lines(c, 0.016, [
        [0.62, -0.45],
        [0.86, -0.46],
        [1.06, -0.52]
      ]);
  const tummy = (p: Paint, c: string, a = 0.8, b = 1.02, y = -0.12) => p.oval(c, 0, y, a, b);

  // ---------- the shared build: a big head, a pear-shaped body, arms and legs that can leap ----------
  function build(k: Kit, o: Look, pose: Pose) {
    const leap = pose === 'leap',
      [rx, ry, rz] = o.head || [0.335, 0.29, 0.29],
      C = 0.16,
      sn = o.snout === undefined ? 0.05 : o.snout,
      sy = o.sy === undefined ? -0.36 : o.sy,
      ck = o.cheek === undefined ? 0.06 : o.cheek,
      det: Spot = k.q > 1 ? [54, 76] : k.q ? [40, 56] : [24, 34];
    const head = (d: THREE.Vector3) =>
      V(
        d.x * rx * (1 + ck * bell(d.y + 0.4, 0.42) - (o.top || 0) * Math.max(0, d.y) ** 2),
        C + d.y * ry,
        d.z * rz + (d.z > 0 ? sn * bell(d.x, o.sw || 0.4) * bell(d.y - sy, 0.3) : 0)
      );
    k.head = [rx * (1 + ck * 0.6), ry, C];
    const dir = (x: number, y: number) => {
      const t = Math.hypot(x, y) || 1e-6;
      return V((Math.sin(t) * x) / t, (Math.sin(t) * y) / t, Math.cos(t));
    };
    k.on = (x, y, out = 0) => {
      const p = head(dir(x, y)),
        n = p
          .clone()
          .sub(V(0, C, 0))
          .normalize();
      return p.addScaledVector(n, out).toArray();
    }; // a place on the face
    k.blob(head, ...det, d => tone(WHITE, 0.26 * step(0.1, -1, d.y)), 0);
    if (o.nose) {
      const [x, y, s] = [0, o.ny || -0.3, o.ns || 1];
      k.soft(q =>
        q
          .add('ball', o.nose!, k.on(x, y, 0.004), [0.046 * s, 0.031 * s, 0.026])
          .add('ball', '#ffffff', k.on(-0.035, y + 0.06 * s, 0.026), [0.013 * s, 0.007 * s, 0.005])
      );
    }
    if (!k.headOnly) {
      const [bx, by, bz] = o.body || [0.215, 0.25, 0.19],
        cy = o.by === undefined ? -0.2 : o.by,
        limb = o.limb || o.c,
        leg = o.leg || limb,
        [ca, cb] = o.arm || [o.c, limb],
        arm = (t: number) => (t > 0.52 ? cb : ca),
        a = o.thick || 0.062,
        hands: Tube =
          o.hold && !leap
            ? [
                [0.16, -0.06, 0.06, a],
                [0.21, -0.16, 0.15, a],
                [0.075, -0.17, 0.23, a * 0.95]
              ]
            : leap
              ? [
                  [0.13, -0.08, 0.02, a],
                  [0.27, -0.03, 0.05, a * 0.95],
                  [0.4, 0.1, 0.09, a * 1.02]
                ]
              : [
                  [0.15, -0.06, 0.03, a * 0.95],
                  [0.225, -0.15, 0.06, a],
                  [0.245, -0.25, 0.1, a * 1.02]
                ];
      k.blob(
        d => {
          const w = 1 - 0.2 * d.y - 0.12 * Math.max(0, d.y) ** 2;
          return V(d.x * bx * w, cy + d.y * by, d.z * bz * w);
        },
        ...(det.map(n => Math.round(n * 0.8)) as Spot),
        (d, p) => tone(WHITE, 0.5 * step(-0.12, 0.0, p.y) + 0.2 * step(-0.3, -0.46, p.y)),
        1
      );
      if (o.arms !== false) {
        if (o.wing)
          k.tubes(
            leap
              ? [
                  [0.14, -0.07, 0, 0.06],
                  [0.29, 0.0, 0.02, 0.085],
                  [0.44, 0.15, 0.04, 0.035]
                ]
              : [
                  [0.14, -0.05, 0, 0.05],
                  [0.25, -0.16, 0.03, 0.085],
                  [0.31, -0.29, 0.06, 0.035]
                ],
            limb,
            0.5
          );
        else k.tubes(hands, arm);
      }
      const F = o.feet || leg,
        foot = o.foot || [0.082, 0.058, 0.115];
      if (leap) {
        k.tube(
          [
            [0.1, -0.36, 0.02, 0.078],
            [0.16, -0.47, 0.05, 0.072],
            [0.2, -0.55, 0.1, 0.07]
          ],
          t => (t > 0.6 ? F : o.leg || o.c)
        );
        k.tube(
          [
            [-0.1, -0.36, 0.02, 0.078],
            [-0.13, -0.49, -0.02, 0.072],
            [-0.12, -0.59, -0.06, 0.07]
          ],
          t => (t > 0.6 ? F : o.leg || o.c)
        );
        k.add('ball', F, [0.21, -0.56, 0.14], foot, [-0.5, 0.3, 0.3]).add('ball', F, [-0.12, -0.61, -0.01], foot, [0.5, -0.2, 0]);
      } else k.two('ball', o.leg || o.c, [0.115, -0.375, 0.05], [0.095, 0.1, 0.1]).two('ball', F, [0.12, -0.43, 0.1], foot, [0, 0.25, 0]);
      if (o.tail)
        k.tube(
          leap ? o.tail.map(([x, y, z, r], i): Tube[number] => [x + i * 0.02, y + i * 0.03, z, r]) : o.tail,
          o.tailc || o.c,
          o.flat || 1
        );
    }
    return k;
  }
  const picture = (o: Look, S: number, pose: Pose) => {
    const c = document.createElement('canvas'),
      g = c.getContext('2d')!;
    c.width = S * 2;
    c.height = S;
    g.fillStyle = '#fff';
    g.fillRect(0, 0, S * 2, S);
    const h = new Paint(g, 0, S),
      b = new Paint(g, 1, S);
    h.all(o.c).glow('#ffffff', -0.15, 0.75, 1.1, 0.75, 0.2);
    b.all(o.bc || o.c);
    if (o.belly) o.belly(b);
    o.face(h, pose === 'leap');
    return c;
  };
  // ears
  interface Ear {
    x?: number;
    y?: number;
    s?: Vec3;
    r?: number;
    tip?: string;
    p?: number;
  }
  const point = (k: Kit, c: string, inner: string, { x = 0.2, y = 0.33, s = [0.115, 0.25, 0.055], r = -0.38, tip, p = 0.82 }: Ear = {}) =>
    k
      .petals(tip ? u => (u > 0.66 ? tip : c) : c, [x, y, 0], s, [-0.08, -0.12, r], p)
      .soft(q => q.petals(inner, [x, y + 0.028, 0], [s[0] * 0.62, s[1] * 0.76, s[2] * 0.7], [-0.08, -0.12, r], p, s[2] * 0.52));
  const round = (k: Kit, c: string, inner: string, x = 0.25, y = 0.38, r = 0.095) =>
    k
      .two('ball', c, [x, y, -0.01], [r, r, r * 0.55])
      .soft(q => q.two('ball', inner, [x, y - r * 0.06, 0.018], [r * 0.66, r * 0.66, r * 0.42]));
  const tuft = (k: Kit, c: string, n = 3) => {
    for (let i = 0; i < n; i++)
      k.petal(
        c,
        [(i - (n - 1) / 2) * 0.035, 0.425, 0.04],
        [0.026, 0.075 - Math.abs(i - (n - 1) / 2) * 0.015, 0.022],
        [0.25, 0, -(i - (n - 1) / 2) * 0.55],
        0.85
      );
    return k;
  };
  const fluffs = (k: Kit, c: string, x = 0.315, y = 0.1) => {
    for (const [d, r] of [
      [0, -1.9],
      [-0.055, -2.15]
    ])
      k.petals(c, [x - (d ? 0.02 : 0), y + d, 0.05], [0.04, 0.085, 0.03], [0, 0, r], 0.85);
    return k;
  };
  const LIST = (
    [
      [
        'fox',
        'Maple',
        'fox',
        'Already planning where to hide next.',
        {
          c: '#ef8b45',
          nose: DARK,
          snout: 0.085,
          sw: 0.34,
          cheek: 0.12,
          top: 0.06,
          arm: ['#ef8b45', '#5d3527'],
          feet: '#5d3527',
          face: (p, g) => {
            p.shape(CREAM, [
              [-1.7, 0.0],
              [-1.15, -0.16],
              [-0.78, -0.32],
              [-0.4, -0.34],
              [-0.17, -0.2],
              [0, -0.13],
              [0.17, -0.2],
              [0.4, -0.34],
              [0.78, -0.32],
              [1.15, -0.16],
              [1.7, 0.0],
              [1.6, -1.2],
              [0, -1.9],
              [-1.6, -1.2]
            ]);
            brows(eyes(p), '#a5502a');
            mouth(p, -0.5, g);
            cheeks(p, '#ffab90', 0.8, -0.4);
          },
          belly: p =>
            p.both(CREAM, [
              [0, 1.5],
              [0.5, 1.1],
              [0.55, 0.45],
              [0.62, -0.3],
              [0.42, -0.95],
              [0, -1.1]
            ]),
          tail: [
            [0.08, -0.32, -0.14, 0.05],
            [0.22, -0.33, -0.24, 0.1],
            [0.36, -0.2, -0.26, 0.13],
            [0.4, -0.02, -0.22, 0.1],
            [0.37, 0.1, -0.2, 0.025]
          ],
          tailc: t => (t > 0.66 ? CREAM : '#ef8b45')
        },
        k => fluffs(tuft(point(k, '#ef8b45', '#ffe3cb', { s: [0.125, 0.27, 0.055], tip: '#5d3527' }), '#ef8b45'), '#ef8b45')
      ],
      [
        'penguin',
        'Pebble',
        'penguin',
        'Waddles faster than you’d think.',
        {
          c: '#5c7096',
          wing: true,
          feet: '#f8a63c',
          foot: [0.085, 0.035, 0.115],
          snout: 0.015,
          cheek: 0.03,
          body: [0.235, 0.27, 0.205],
          limb: '#5c7096',
          leg: '#5c7096',
          face: p =>
            cheeks(
              eyes(
                p.both('#ffffff', [
                  [0, 0.1],
                  [0.16, 0.34],
                  [0.42, 0.47],
                  [0.7, 0.36],
                  [0.86, 0.02],
                  [0.8, -0.42],
                  [0.5, -0.82],
                  [0, -0.95]
                ]),
                { x: 0.41, y: 0.0, r: 0.14 }
              ),
              '#ffb3a8',
              0.62,
              -0.32
            ),
          belly: p =>
            p.both('#ffffff', [
              [0, 1.45],
              [0.6, 1.1],
              [0.95, 0.3],
              [0.92, -0.5],
              [0.6, -1.15],
              [0, -1.35]
            ])
        },
        k => {
          k.soft(q =>
            q
              .add('ball', '#e98a24', k.on(0, -0.32, 0.005), [0.05, 0.022, 0.05])
              .add('ball', '#ffab3d', k.on(0, -0.25, 0.012), [0.062, 0.03, 0.06])
          );
          return tuft(k, '#5c7096', 3);
        }
      ],
      [
        'otter',
        'Skipper',
        'otter',
        'Never lets go of a favorite rock.',
        {
          c: '#94755d',
          head: [0.32, 0.28, 0.285],
          nose: '#4a2c24',
          ns: 1.25,
          ny: -0.24,
          snout: 0.055,
          sw: 0.5,
          cheek: 0.08,
          hold: true,
          limb: '#86674f',
          arm: ['#94755d', '#86674f'],
          face: (p, g) => {
            p.both('#f0dcc0', [
              [0, -0.12],
              [0.3, -0.14],
              [0.62, -0.24],
              [0.92, -0.45],
              [0.95, -0.9],
              [0.55, -1.4],
              [0, -1.55]
            ]);
            whisk(cheeks(mouth(brows(eyes(p, { y: 0.02 }), '#6b4d3a', 0.4, 0.32), -0.45, g), '#ff9f92', 0.78, -0.3));
          },
          belly: p =>
            p.both('#f0dcc0', [
              [0, 1.6],
              [0.45, 1.1],
              [0.6, 0.2],
              [0.68, -0.5],
              [0.4, -1.05],
              [0, -1.15]
            ]),
          tail: [
            [0.06, -0.38, -0.14, 0.09],
            [0.2, -0.41, -0.24, 0.08],
            [0.36, -0.41, -0.3, 0.055],
            [0.47, -0.36, -0.3, 0.02]
          ]
        },
        k => {
          round(tuft(k, '#94755d', 2), '#94755d', '#6b4d3a', 0.29, 0.3, 0.058);
          if (!k.headOnly && !k.leap)
            k.add('ball', '#9fabbb', [0, -0.15, 0.26], [0.075, 0.055, 0.05]).soft(q =>
              q.add('ball', '#c3ccd8', [-0.02, -0.125, 0.295], [0.03, 0.014, 0.012])
            );
          return k;
        }
      ],
      [
        'red panda',
        'Rusty',
        'red panda',
        'Stands up tall to look scary. It doesn’t work.',
        {
          c: '#d56f38',
          nose: DARK,
          snout: 0.055,
          cheek: 0.12,
          arm: ['#7a3d2a', '#4f2a20'],
          leg: '#6a3425',
          feet: '#4f2a20',
          bc: '#c8622f',
          face: (p, g) => {
            p.ovals(CREAM, 0.98, -0.3, 0.34, 0.36, 0.3)
              .shape(CREAM, [
                [-0.5, -0.42],
                [-0.3, -0.16],
                [0, -0.08],
                [0.3, -0.16],
                [0.5, -0.42],
                [0.42, -0.85],
                [0, -1.05],
                [-0.42, -0.85]
              ])
              .ovals('#8a3d24', 0.62, -0.42, 0.15, 0.42, 0.22)
              .ovals(CREAM, 0.4, 0.36, 0.15, 0.085, 0.25);
            eyes(p);
            mouth(p, -0.48, g);
          },
          belly: p =>
            p.both('#6a3425', [
              [0, 1.6],
              [0.7, 1.1],
              [0.9, 0.2],
              [0.9, -0.6],
              [0.5, -1.2],
              [0, -1.3]
            ]),
          tail: [
            [0.08, -0.34, -0.14, 0.06],
            [0.24, -0.36, -0.24, 0.1],
            [0.38, -0.24, -0.27, 0.115],
            [0.44, -0.06, -0.24, 0.105],
            [0.42, 0.09, -0.2, 0.06]
          ],
          tailc: t => (Math.floor(t * 9) % 2 ? '#8f4527' : '#e58a4c')
        },
        k => fluffs(tuft(point(k, CREAM, '#6a3425', { x: 0.21, y: 0.3, s: [0.13, 0.22, 0.055], p: 0.62 }), '#d56f38', 3), CREAM, 0.31, 0.16)
      ],
      [
        'kitten',
        'Biscuit',
        'kitten',
        'Was not stuck. Was napping.',
        {
          c: '#f6bd76',
          nose: '#f07f86',
          ns: 0.8,
          snout: 0.045,
          cheek: 0.08,
          feet: CREAM,
          arm: ['#f6bd76', CREAM],
          face: (p, g) => {
            p.both(CREAM, [
              [0, -0.12],
              [0.22, -0.2],
              [0.5, -0.4],
              [0.5, -0.75],
              [0, -1.05]
            ])
              .line('#d98c42', 0.075, [
                [0, 0.95],
                [0, 0.5]
              ])
              .lines('#d98c42', 0.07, [
                [0.2, 0.92],
                [0.16, 0.58]
              ])
              .lines('#d98c42', 0.06, [
                [1.15, -0.05],
                [0.9, -0.1]
              ])
              .lines('#d98c42', 0.06, [
                [1.15, -0.28],
                [0.93, -0.3]
              ]);
            whisk(cheeks(mouth(eyes(p, { tint: '#5f8f4a' }), -0.47, g)));
          },
          belly: p => tummy(p, CREAM, 0.62, 0.95),
          tail: [
            [0.07, -0.36, -0.15, 0.05],
            [0.22, -0.4, -0.24, 0.05],
            [0.38, -0.32, -0.27, 0.05],
            [0.4, -0.14, -0.24, 0.05],
            [0.33, -0.02, -0.22, 0.046]
          ],
          tailc: t => (t > 0.82 ? CREAM : Math.floor(t * 11) % 3 === 1 ? '#d98c42' : '#f6bd76')
        },
        k => point(k, '#f6bd76', '#ffb9b2', { s: [0.12, 0.22, 0.055], p: 0.75 })
      ],
      [
        'bunny',
        'Clover',
        'bunny',
        'Counted every carrot. Twice.',
        {
          c: '#fbf3ec',
          nose: '#f58a9b',
          ns: 0.75,
          snout: 0.035,
          cheek: 0.09,
          belly: p => tummy(p, '#ffffff', 0.65, 0.95),
          face: (p, g) => {
            cheeks(brows(eyes(p), '#d9b9a6'), '#ff9fa6', 0.74, -0.34);
            mouth(p, -0.46, g, '#9a6a60');
            if (!g)
              p.shape('#ffffff', [
                [-0.055, -0.5],
                [0.055, -0.5],
                [0.05, -0.62],
                [-0.05, -0.62]
              ]).line('#d9b9a6', 0.014, [
                [0, -0.5],
                [0, -0.61]
              ]);
          }
        },
        k => {
          k.petals('#fbf3ec', [0.1, 0.36, -0.01], [0.085, 0.37, 0.05], [-0.1, -0.1, -0.2], 0.3).soft(q =>
            q.petals('#ffbcc4', [0.1, 0.4, -0.01], [0.052, 0.28, 0.036], [-0.1, -0.1, -0.2], 0.3, 0.024)
          );
          if (!k.headOnly) k.add('ball', '#ffffff', [0, -0.3, -0.22], 0.085);
          return k;
        }
      ],
      [
        'chick',
        'Dot',
        'chick',
        'Follows anyone wearing yellow.',
        {
          c: '#ffd64a',
          wing: true,
          limb: '#f7c233',
          leg: '#ffd64a',
          feet: '#ff9635',
          foot: [0.075, 0.03, 0.1],
          snout: 0.01,
          cheek: 0.1,
          body: [0.23, 0.25, 0.205],
          face: p => cheeks(brows(eyes(p, { r: 0.14 }), '#d99a1c'), '#ff9d5c', 0.72, -0.3),
          belly: p => p.glow('#fff0a8', 0, -0.2, 1.3, 1.6, 0.9)
        },
        k => {
          k.soft(q =>
            q
              .add('ball', '#ee7f1f', k.on(0, -0.33, 0.004), [0.045, 0.02, 0.045])
              .add('ball', '#ff9f3f', k.on(0, -0.26, 0.01), [0.056, 0.028, 0.055])
          );
          tuft(k, '#ffd64a', 3);
          if (!k.headOnly) k.petal('#f7c233', [0, -0.3, -0.17], [0.09, 0.15, 0.035], [-1.15, 0, 0], 0.5);
          return k;
        }
      ],
      [
        'piglet',
        'Truffle',
        'piglet',
        'Smelled the way out ages ago.',
        {
          c: '#ffb0ba',
          feet: '#e8899a',
          arm: ['#ffb0ba', '#e8899a'],
          snout: 0.03,
          sy: -0.26,
          cheek: 0.08,
          face: (p, g) => {
            cheeks(brows(eyes(p), '#d97a8a'), '#ff7d8f', 0.76, -0.34);
            mouth(p, -0.62, g, '#a84a5c');
          },
          belly: p => tummy(p, '#ffd2d7', 0.66, 0.95),
          tail: [
            [0, -0.3, -0.18, 0.02],
            [0.06, -0.27, -0.25, 0.02],
            [0.0, -0.22, -0.27, 0.02],
            [-0.03, -0.27, -0.3, 0.018],
            [0.05, -0.29, -0.33, 0.014]
          ]
        },
        k => {
          k.petals('#ff9aaa', [0.19, 0.37, 0.03], [0.1, 0.19, 0.035], [0.75, -0.2, -0.5], 0.7);
          const c = k.on(0, -0.25, 0.015);
          return k
            .add('ball', '#ff96a6', c, [0.092, 0.07, 0.042])
            .soft(q => q.two('ball', '#b9566b', [0.032, c[1], c[2] + 0.038], [0.014, 0.024, 0.009]));
        }
      ],
      [
        'frog',
        'Lilypad',
        'frog',
        'Says “ribbit” with great confidence.',
        {
          c: '#7ac74f',
          head: [0.35, 0.235, 0.28],
          snout: 0.02,
          cheek: 0.08,
          body: [0.22, 0.24, 0.19],
          face: (p, g) => {
            p.both('#e6f3b8', [
              [0, -0.5],
              [0.5, -0.46],
              [1, -0.42],
              [1.1, -0.8],
              [0.6, -1.4],
              [0, -1.6]
            ]);
            if (g)
              p.shape('#8a2f33', [
                [-0.42, -0.24],
                [0, -0.32],
                [0.42, -0.24],
                [0.3, -0.52],
                [0, -0.64],
                [-0.3, -0.52]
              ]).oval('#ff8b8f', 0, -0.51, 0.17, 0.09);
            p.line('#3f6f2b', 0.034, [
              [-0.62, -0.16],
              [-0.45, -0.25],
              [0, -0.33],
              [0.45, -0.25],
              [0.62, -0.16]
            ]);
            p.ovals('#4f8f35', 0.07, -0.02, 0.022, 0.03);
            cheeks(p, '#ff9f8a', 0.86, -0.24);
          },
          belly: p => tummy(p, '#e6f3b8', 0.8, 1.05)
        },
        k => {
          k.two('ball', '#7ac74f', [0.165, 0.365, 0.09], 0.108);
          k.soft(q => {
            q.two('ball', '#ffffff', [0.167, 0.377, 0.128], [0.082, 0.085, 0.078]).two(
              'ball',
              DARK,
              [0.163, 0.377, 0.166],
              [0.052, 0.062, 0.046]
            );
            for (const s of [1, -1])
              q.add('ball', '#ffffff', [s * 0.163 - 0.017, 0.403, 0.205], [0.017, 0.02, 0.009]).add(
                'ball',
                '#ffffff',
                [s * 0.163 + 0.018, 0.352, 0.206],
                [0.008, 0.009, 0.006]
              );
          });
          if (!k.headOnly && !k.leap) k.two('ball', '#6cb844', [0.215, -0.37, 0.0], [0.09, 0.1, 0.14]);
          return k;
        }
      ],
      [
        'bear cub',
        'Bramble',
        'bear cub',
        'Has honey on one paw. Always.',
        {
          c: '#a9714a',
          nose: DARK,
          snout: 0.06,
          face: (p, g) => {
            p.oval('#f1d6b0', 0, -0.42, 0.42, 0.33);
            cheeks(mouth(brows(eyes(p), '#7c4b2e'), -0.49, g), '#ff9a86');
          },
          belly: p => tummy(p, '#ecc79c', 0.66, 0.92)
        },
        k => {
          round(tuft(k, '#a9714a', 2), '#a9714a', '#ecc79c');
          if (!k.headOnly) {
            k.add('ball', '#a9714a', [0, -0.3, -0.2], 0.06);
            const h: Vec3 = k.leap ? [0.41, 0.12, 0.1] : [0.25, -0.262, 0.115];
            k.soft(q => q.add('ball', '#f6b93b', h, [0.069, 0.058, 0.069]));
          }
          return k;
        }
      ],
      [
        'hedgehog',
        'Thistle',
        'hedgehog',
        'Very huggable, from the front.',
        {
          c: '#f3d4ac',
          head: [0.31, 0.275, 0.27],
          nose: DARK,
          snout: 0.085,
          sw: 0.3,
          cheek: 0.06,
          face: (p, g) => {
            p.glow('#fff1d8', 0, -0.45, 0.8, 0.6, 0.9);
            cheeks(mouth(brows(eyes(p), '#a9785a'), -0.5, g), '#ff9a86');
          },
          belly: p => tummy(p, '#fff1d8', 0.7, 0.95)
        },
        k => {
          const R = rng(4),
            n = k.q ? 120 : 70;
          for (let i = 0; i < n; i++) {
            const y = 1 - ((i + 0.5) / n) * 1.62,
              a = i * 2.39996,
              r = Math.sqrt(Math.max(0, 1 - y * y)),
              v = V(Math.cos(a) * r, y, Math.sin(a) * r);
            if (v.z > 0.32 - Math.max(0, y - 0.55) * -0.9 || (k.headOnly && y < -0.5)) continue;
            const e = new THREE.Euler().setFromQuaternion(
                new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(v.x, v.y + 0.25, v.z - 0.35).normalize())
              ),
              c = R() < 0.5 ? '#7d5342' : '#94664e',
              y0 = 0.05 + v.y * 0.33;
            k.petal(u => (u > 0.72 ? '#d9b58c' : c), [v.x * 0.29, y0, v.z * 0.27 - 0.03], [0.058, 0.15, 0.045], [e.x, e.y, e.z], 0.9);
          }
          return round(k, '#f3d4ac', '#e0a98c', 0.25, 0.32, 0.055);
        }
      ],
      [
        'puppy',
        'Waffles',
        'puppy',
        'You are already best friends.',
        {
          c: '#fdf2e2',
          nose: DARK,
          snout: 0.065,
          ns: 1.1,
          feet: '#fdf2e2',
          face: (p, g) => {
            p.shape('#cf9463', [
              [0.12, 0.3],
              [0.45, 0.5],
              [0.85, 0.3],
              [0.9, -0.1],
              [0.62, -0.34],
              [0.3, -0.24],
              [0.13, 0.0]
            ]);
            cheeks(mouth(brows(eyes(p), '#a8703f'), -0.5, g));
            if (!g)
              p.shape('#ff8b98', [
                [-0.07, -0.545],
                [0.07, -0.545],
                [0.075, -0.68],
                [0, -0.73],
                [-0.075, -0.68]
              ]).line('#e0687a', 0.014, [
                [0, -0.56],
                [0, -0.67]
              ]);
          },
          belly: p => tummy(p, '#ffffff', 0.62, 0.92),
          tail: [
            [0.04, -0.34, -0.16, 0.04],
            [0.14, -0.3, -0.25, 0.042],
            [0.22, -0.18, -0.28, 0.036],
            [0.24, -0.08, -0.26, 0.02]
          ],
          tailc: '#cf9463'
        },
        k => k.petals('#a96c42', [0.235, 0.37, 0.0], [0.1, 0.33, 0.05], [0.15, -0.15, -2.62], 0.15)
      ],
      [
        'koala',
        'Gumdrop',
        'koala',
        'Sleeps 20 hours a day. Busy schedule.',
        {
          c: '#aab3c3',
          snout: 0.03,
          face: (p, g) => {
            p.glow('#d9dfe8', 0, -0.62, 0.7, 0.4, 0.9);
            cheeks(brows(eyes(p, { x: 0.46 }), '#7f899b'), '#ff9fa6', 0.8, -0.34);
            mouth(p, -0.62, g);
          },
          belly: p => tummy(p, '#f3f5f8', 0.7, 0.98)
        },
        k => {
          round(k, '#aab3c3', '#ffd0d6', 0.315, 0.29, 0.14);
          for (const s of [1, -1])
            for (const r of [-0.2, -0.75]) k.petal('#f3f5f8', [s * 0.3, 0.23, 0.045], [0.03, 0.1, 0.02], [0.1, 0, s * (r - 1.1)], 0.8);
          const n = k.on(0, -0.22, 0.01);
          return k.soft(q =>
            q
              .add('ball', '#434b5c', n, [0.056, 0.083, 0.042])
              .add('ball', '#8d97aa', [n[0] - 0.016, n[1] + 0.04, n[2] + 0.034], [0.015, 0.018, 0.008])
          );
        }
      ],
      [
        'lamb',
        'Pudding',
        'lamb',
        'Soft on the outside. Soft on the inside.',
        {
          c: '#f8e6d4',
          head: [0.265, 0.255, 0.255],
          snout: 0.035,
          cheek: 0.05,
          nose: '#e58a92',
          ns: 0.7,
          arm: ['#fffaf1', '#7b6560'],
          leg: '#7b6560',
          feet: '#7b6560',
          bc: '#fffaf1',
          face: (p, g) => {
            cheeks(brows(eyes(p, { r: 0.165, x: 0.46 }), '#cfae98'), '#ff9fa6', 0.76, -0.34);
            mouth(p, -0.47, g, '#9a6a60');
          }
        },
        k => {
          k.petals('#f0d6c2', [0.235, 0.2, 0.0], [0.055, 0.19, 0.035], [0, 0, -1.95], 0.35);
          const C = '#fffaf1';
          if (!k.headOnly)
            for (let i = 0; i < 30; i++) {
              const y = 1 - (i + 0.5) / 15,
                a = i * 2.4,
                r = Math.sqrt(1 - y * y);
              k.add('ball', C, [Math.cos(a) * r * 0.2, -0.19 + y * 0.18, Math.sin(a) * r * 0.18], 0.083);
            }
          for (let i = 0; i < 16; i++) {
            const a = i * 2.4,
              r = Math.sqrt(i / 16);
            k.add('ball', C, [Math.cos(a) * r * 0.21, 0.385 - r * r * 0.1, Math.sin(a) * r * 0.2 - 0.02], 0.082);
          }
          return k;
        }
      ],
      [
        'turtle',
        'Sprocket',
        'turtle',
        'Will catch up with you later.',
        {
          c: '#98d47a',
          snout: 0.03,
          cheek: 0.08,
          face: (p, g) => {
            p.glow('#d8f0b0', 0, -0.55, 0.8, 0.45, 0.9)
              .ovals('#7fbf62', 0.62, 0.72, 0.13, 0.1)
              .oval('#7fbf62', 0, 0.88, 0.13, 0.1)
              .ovals('#7fbf62', 0.28, 0.62, 0.07, 0.055);
            cheeks(eyes(p), '#ff9f8a');
            p.ovals('#5f9a4a', 0.06, -0.27, 0.018, 0.025);
            if (g) mouth(p, -0.44, g);
            else
              p.line('#4d7f3c', 0.034, [
                [-0.24, -0.38],
                [-0.12, -0.45],
                [0, -0.47],
                [0.12, -0.45],
                [0.24, -0.38]
              ]);
          },
          belly: p => {
            tummy(p, '#f8ebb8', 0.85, 1.1);
            for (const y of [0.35, -0.1, -0.55])
              p.line('#e2cd8a', 0.03, [
                [-0.7, y],
                [0, y - 0.06],
                [0.7, y]
              ]);
          },
          tail: [
            [0, -0.38, -0.2, 0.045],
            [0.03, -0.42, -0.3, 0.03],
            [0.05, -0.42, -0.36, 0.012]
          ]
        },
        k => {
          if (!k.headOnly) {
            k.add('ball', '#f3dc9c', [0, -0.17, -0.13], [0.315, 0.315, 0.09])
              .add('ball', '#5f9f62', [0, -0.17, -0.16], [0.285, 0.29, 0.2])
              .soft(q => {
                for (const [x, y] of [
                  [0, 0],
                  [0.14, 0.1],
                  [-0.14, 0.1],
                  [0.14, -0.12],
                  [-0.14, -0.12]
                ])
                  q.add('ball', '#86c47c', [x, -0.17 + y, -0.33 + (x ? 0.065 : 0)], [0.075, 0.075, 0.05]);
              });
          }
          return k;
        }
      ],
      [
        'owl',
        'Professor',
        'owl',
        'Knew who was in there all along.',
        {
          c: '#93739f',
          wing: true,
          limb: '#7a5b8a',
          leg: '#93739f',
          feet: '#ffb340',
          foot: [0.07, 0.035, 0.09],
          snout: 0.01,
          body: [0.23, 0.26, 0.2],
          face: p => {
            p.both('#f6e6d0', [
              [0, 0.06],
              [0.2, 0.36],
              [0.48, 0.46],
              [0.82, 0.28],
              [0.9, -0.1],
              [0.72, -0.5],
              [0.35, -0.62],
              [0, -0.42]
            ]);
            for (const s of [1, -1])
              p.oval('#ffc940', s * 0.42, -0.05, 0.27, 0.28)
                .oval(DARK, s * 0.41, -0.05, 0.165, 0.185)
                .glow('#7a4630', s * 0.41, -0.16, 0.12, 0.08, 0.9)
                .oval('#ffffff', s * 0.41 - 0.05, 0.03, 0.058, 0.066)
                .oval('#ffffff', s * 0.41 + 0.06, -0.13, 0.025, 0.028);
            for (const x of [-0.24, 0, 0.24])
              p.line('#765684', 0.04, [
                [x - 0.06, 0.86],
                [x, 0.78],
                [x + 0.06, 0.86]
              ]);
          },
          belly: p => {
            tummy(p, '#f6e6d0', 0.78, 1.05);
            for (const [y, n] of [
              [0.35, 3],
              [0, 4],
              [-0.35, 3]
            ])
              for (let i = 0; i < n; i++) {
                const x = (i - (n - 1) / 2) * 0.34;
                p.line('#c9a58f', 0.034, [
                  [x - 0.07, y + 0.05],
                  [x, y - 0.03],
                  [x + 0.07, y + 0.05]
                ]);
              }
          }
        },
        k => {
          k.petals('#7a5b8a', [0.2, 0.33, 0.03], [0.08, 0.2, 0.045], [0.1, 0, -0.6], 0.85);
          return k.soft(q =>
            q.petal('#ffa838', [0, k.on(0, -0.1)[1], k.on(0, -0.1)[2] - 0.005], [0.042, 0.1, 0.04], [pi - 0.15, 0, 0], 0.8)
          );
        }
      ],
      [
        'panda',
        'Bao',
        'panda',
        'Ate the instructions.',
        {
          c: '#fefaf4',
          limb: '#3a3642',
          nose: DARK,
          snout: 0.045,
          arm: ['#3a3642', '#3a3642'],
          leg: '#3a3642',
          face: (p, g) => {
            p.ovals('#3a3642', 0.46, -0.08, 0.215, 0.285, -0.42);
            for (const s of [1, -1])
              p.oval('#141018', s * 0.43, -0.03, 0.125, 0.15)
                .glow('#7a5a4a', s * 0.43, -0.1, 0.09, 0.055, 0.9)
                .oval('#ffffff', s * 0.43 - 0.035, 0.035, 0.05, 0.06)
                .oval('#ffffff', s * 0.43 + 0.045, -0.095, 0.022, 0.025);
            cheeks(mouth(p, -0.5, g), '#ff9fa6', 0.8, -0.42);
          },
          belly: p =>
            p.both('#3a3642', [
              [0, 2.6],
              [1.6, 1.8],
              [2.2, 0.6],
              [1.5, 0.62],
              [0.8, 0.72],
              [0, 0.78]
            ])
        },
        k => round(k, '#3a3642', '#5a5464', 0.25, 0.37, 0.1)
      ],
      [
        'monkey',
        'Pickles',
        'monkey',
        'Pressed all the buttons.',
        {
          c: '#94593a',
          snout: 0.055,
          sw: 0.5,
          sy: -0.42,
          face: (p, g) => {
            p.both('#f6cfa6', [
              [0, 0.14],
              [0.2, 0.34],
              [0.48, 0.38],
              [0.74, 0.16],
              [0.72, -0.18],
              [0.86, -0.45],
              [0.68, -0.82],
              [0, -0.98]
            ]);
            brows(eyes(p), '#94593a', 0.4, 0.28);
            p.ovals('#a86a4c', 0.05, -0.3, 0.02, 0.026);
            cheeks(p, '#ff9a86', 0.68, -0.44);
            if (g) mouth(p, -0.5, g);
            else
              p.line(LINE, 0.034, [
                [-0.26, -0.47],
                [-0.13, -0.56],
                [0, -0.585],
                [0.13, -0.56],
                [0.26, -0.47]
              ]);
          },
          belly: p => tummy(p, '#f6cfa6', 0.64, 0.92),
          arm: ['#94593a', '#f6cfa6'],
          feet: '#f6cfa6',
          tail: [
            [0.05, -0.36, -0.16, 0.032],
            [0.2, -0.4, -0.24, 0.032],
            [0.36, -0.28, -0.28, 0.032],
            [0.36, -0.08, -0.27, 0.032],
            [0.24, -0.04, -0.26, 0.03],
            [0.26, -0.15, -0.26, 0.024]
          ]
        },
        k => tuft(round(k, '#94593a', '#f6cfa6', 0.335, 0.16, 0.1), '#94593a', 3)
      ],
      [
        'elephant',
        'Tilly',
        'elephant',
        'Remembers every cube you bumped.',
        {
          c: '#93b5da',
          feet: '#7d9fc7',
          snout: 0.02,
          face: (p, g) => {
            cheeks(brows(eyes(p, { x: 0.47 }), '#6485ad', 0.45), '#ff9fae', 0.8, -0.34);
            if (g) mouth(p, -0.72, g);
          },
          belly: p => tummy(p, '#c3d8ee', 0.68, 0.95),
          tail: [
            [0, -0.3, -0.18, 0.02],
            [0.05, -0.36, -0.26, 0.016],
            [0.08, -0.42, -0.29, 0.022]
          ]
        },
        k => {
          const e: Vec3 = [0.33, 0.2, -0.03];
          k.two('ball', '#93b5da', e, [0.185, 0.205, 0.04], [0, -0.35, 0]).soft(q =>
            q.two('ball', '#ffc3cc', [e[0] + 0.01, e[1], e[2] + 0.024], [0.135, 0.155, 0.034], [0, -0.35, 0])
          );
          return k.tube(
            k.leap
              ? [
                  [0, 0.11, 0.24, 0.07],
                  [0, 0.05, 0.37, 0.06],
                  [0.0, 0.1, 0.48, 0.05],
                  [0, 0.22, 0.5, 0.045]
                ]
              : [
                  [0, 0.11, 0.24, 0.072],
                  [0, 0.03, 0.36, 0.062],
                  [0, -0.08, 0.4, 0.05],
                  [0.02, -0.13, 0.47, 0.043]
                ],
            '#93b5da'
          );
        }
      ],
      [
        'raccoon',
        'Bandit',
        'raccoon',
        'Those snacks were like that already.',
        {
          c: '#979fae',
          nose: DARK,
          snout: 0.07,
          sw: 0.34,
          cheek: 0.11,
          arm: ['#979fae', '#474c5b'],
          feet: '#474c5b',
          face: (p, g) => {
            p.both('#f4f6f9', [
              [0, 0.28],
              [0.24, 0.4],
              [0.7, 0.34],
              [1.15, 0.02],
              [1.3, -0.4],
              [0.8, -0.9],
              [0, -1.1]
            ])
              .shape('#444958', [
                [0.1, -0.02],
                [0.3, 0.18],
                [0.62, 0.14],
                [1.0, -0.16],
                [1.12, -0.42],
                [0.78, -0.42],
                [0.42, -0.32],
                [0.18, -0.2]
              ])
              .shape('#444958', [
                [-0.1, -0.02],
                [-0.3, 0.18],
                [-0.62, 0.14],
                [-1.0, -0.16],
                [-1.12, -0.42],
                [-0.78, -0.42],
                [-0.42, -0.32],
                [-0.18, -0.2]
              ])
              .both('#979fae', [
                [0, 0.75],
                [0.2, 0.46],
                [0.08, 0.02],
                [0, -0.2]
              ]);
            for (const s of [1, -1])
              p.oval('#17131c', s * 0.42, -0.05, 0.125, 0.15)
                .glow('#8a6a50', s * 0.42, -0.12, 0.09, 0.055, 0.9)
                .oval('#ffffff', s * 0.42 - 0.035, 0.015, 0.05, 0.06)
                .oval('#ffffff', s * 0.42 + 0.045, -0.115, 0.022, 0.025);
            mouth(p, -0.5, g);
          },
          belly: p => tummy(p, '#eef1f5', 0.64, 0.92),
          tail: [
            [0.08, -0.34, -0.14, 0.055],
            [0.24, -0.36, -0.24, 0.09],
            [0.38, -0.24, -0.27, 0.1],
            [0.44, -0.06, -0.24, 0.09],
            [0.42, 0.08, -0.2, 0.05]
          ],
          tailc: t => (Math.floor(t * 9) % 2 ? '#474c5b' : '#b7bec9')
        },
        k => fluffs(round(k, '#979fae', '#474c5b', 0.23, 0.37, 0.09), '#f4f6f9', 0.31, 0.1)
      ],
      [
        'axolotl',
        'Bubbles',
        'axolotl',
        'Smiling since birth.',
        {
          c: '#ffbdd1',
          head: [0.35, 0.255, 0.275],
          snout: 0.015,
          cheek: 0.06,
          face: (p, g) => {
            p.glow('#ffe3ec', 0, -0.6, 0.9, 0.45, 0.9);
            cheeks(eyes(p, { x: 0.6, y: 0, r: 0.135 }), '#ff7fa4', 0.82, -0.27);
            if (g) mouth(p, -0.36, g);
            else
              p.line('#b8486f', 0.036, [
                [-0.36, -0.2],
                [-0.2, -0.31],
                [0, -0.35],
                [0.2, -0.31],
                [0.36, -0.2]
              ]);
          },
          belly: p => tummy(p, '#ffe6ee', 0.7, 0.98),
          tail: [
            [0.02, -0.34, -0.14, 0.08],
            [0.12, -0.35, -0.27, 0.1],
            [0.26, -0.28, -0.36, 0.08],
            [0.36, -0.18, -0.38, 0.02]
          ],
          flat: 0.4,
          tailc: t => (t > 0.5 ? '#ff9dbd' : '#ffbdd1')
        },
        k => {
          for (const [y, a, l] of [
            [0.3, 0.75, 0.17],
            [0.19, 0.2, 0.19],
            [0.08, -0.35, 0.16]
          ]) {
            const p: Vec3 = [0.3, y, -0.03],
              e: Vec3 = [0.3 + Math.cos(a) * l, y + Math.sin(a) * l, -0.05];
            k.tubes(
              [
                [...p, 0.036],
                [(p[0] + e[0]) / 2, (p[1] + e[1]) / 2 + 0.012, -0.04, 0.03],
                [...e, 0.034]
              ],
              '#f2628f'
            );
            if (k.q)
              for (const t of [0.45, 0.7, 0.92])
                for (const s of [1, -1])
                  k.petals(
                    '#f985a8',
                    [p[0] + (e[0] - p[0]) * t, p[1] + (e[1] - p[1]) * t, -0.04],
                    [0.017, 0.06, 0.013],
                    [0, 0, a - pi / 2 + s * 1.0],
                    0.5
                  );
          }
          return k;
        }
      ],
      [
        'beaver',
        'Chip',
        'beaver',
        'Knows some champions down at the dam.',
        {
          c: '#9f6a43',
          nose: DARK,
          ns: 1.2,
          snout: 0.06,
          sw: 0.45,
          cheek: 0.09,
          feet: '#e8953f',
          foot: [0.085, 0.035, 0.115],
          face: (p, g) => {
            p.oval('#ecc899', 0, -0.45, 0.5, 0.35);
            cheeks(brows(eyes(p), '#75482b'), '#ff9a86', 0.78, -0.34);
            mouth(p, -0.45, g);
            p.shape('#ffffff', [
              [-0.1, -0.5],
              [0.1, -0.5],
              [0.095, -0.7],
              [-0.095, -0.7]
            ]).line('#c9b8a4', 0.016, [
              [0, -0.5],
              [0, -0.69]
            ]);
          },
          belly: p => tummy(p, '#e2b684', 0.68, 0.95)
        },
        k => {
          round(tuft(k, '#9f6a43', 3), '#9f6a43', '#d29a68', 0.25, 0.37, 0.065);
          if (!k.headOnly) k.petal('#6b4433', [0.0, -0.33, -0.12], [0.13, 0.4, 0.035], [-1.35, 0.0, -0.5], 0.12);
          return k;
        }
      ],
      [
        'lion cub',
        'Marigold',
        'lion cub',
        'Still working on the roar.',
        {
          c: '#ffcf70',
          nose: '#b8574b',
          snout: 0.055,
          face: (p, g) => {
            p.oval('#fff4dc', 0, -0.42, 0.42, 0.33);
            cheeks(mouth(brows(eyes(p), '#c98a30'), -0.49, g), '#ff9a6e');
          },
          belly: p => tummy(p, '#fff0cc', 0.66, 0.95),
          tail: [
            [0.05, -0.36, -0.16, 0.03],
            [0.2, -0.38, -0.25, 0.03],
            [0.34, -0.26, -0.28, 0.03],
            [0.36, -0.1, -0.26, 0.055],
            [0.34, 0.0, -0.24, 0.03]
          ],
          tailc: t => (t > 0.66 ? '#d96f2c' : '#ffcf70')
        },
        k => {
          const n = 18;
          for (const [r, w, o, c, z] of [
            [1, 0.16, 0, '#e8823a', -0.02],
            [0.86, 0.15, 0.5, '#f29a4a', 0.035]
          ] as [number, number, number, string, number][])
            for (let i = 0; i < n; i++) {
              const a = ((i + o) / n) * pi * 2,
                x = Math.cos(a),
                y = Math.sin(a);
              k.petal(c, [x * 0.25 * r, 0.16 + y * 0.22 * r, z], [0.075, w + 0.06, 0.06], [0, 0, a - pi / 2], 0.7);
            }
          return round(k, '#ffcf70', '#ffe6b0', 0.225, 0.385, 0.072);
        }
      ],
      [
        'baby dragon',
        'Ember',
        'baby dragon',
        'Hiccups tiny sparks. Sorry about the curtains.',
        {
          c: '#9a7bec',
          snout: 0.07,
          sw: 0.5,
          cheek: 0.08,
          face: (p, g) => {
            p.glow('#c3aefa', 0, -0.5, 0.75, 0.42, 0.9);
            p.ovals('#5a3fb0', 0.1, -0.26, 0.03, 0.038).ovals('#8263d8', 0.55, 0.62, 0.1, 0.08).oval('#8263d8', 0, 0.55, 0.08, 0.065);
            cheeks(brows(eyes(p, { tint: '#c98a2a' }), '#6a4cc4'), '#ff8fc0', 0.78, -0.34);
            if (g) mouth(p, -0.46, g);
            else
              p.line('#5a3fb0', 0.034, [
                [-0.3, -0.42],
                [-0.15, -0.52],
                [0, -0.55],
                [0.15, -0.52],
                [0.3, -0.42]
              ]);
          },
          belly: p => {
            tummy(p, '#ffe9a6', 0.7, 1.05);
            for (const y of [0.5, 0.15, -0.2, -0.55])
              p.line('#eec873', 0.028, [
                [-0.56, y],
                [0, y - 0.06],
                [0.56, y]
              ]);
          },
          tail: [
            [0.03, -0.34, -0.14, 0.09],
            [0.16, -0.38, -0.26, 0.07],
            [0.32, -0.36, -0.34, 0.05],
            [0.42, -0.24, -0.36, 0.03],
            [0.44, -0.14, -0.35, 0.018]
          ]
        },
        k => {
          k.petals('#ffe3a0', [0.13, 0.37, -0.02], [0.045, 0.17, 0.045], [-0.25, 0, -0.3], 0.85);
          for (let i = 0; i < 4; i++) {
            const a = 0.1 + i * 0.5;
            k.petal('#ff94b8', [0, 0.16 + Math.cos(a) * 0.27, -Math.sin(a) * 0.27], [0.028, 0.11, 0.06], [-a, 0, 0], 0.8);
          }
          if (!k.headOnly)
            for (const [h, a, w] of [
              [0.32, -0.75, 0.085],
              [0.3, -1.2, 0.08],
              [0.24, -1.7, 0.07]
            ])
              k.petals('#ff94b8', [0.12, -0.08, -0.17], [w, h, 0.022], [-0.1, -0.3, a - (k.leap ? -0.3 : 0)], 0.4);
          if (!k.headOnly) k.petal('#ff94b8', [0.44, -0.16, -0.35], [0.055, 0.12, 0.025], [0, 0, -0.15], 0.8);
          return k;
        }
      ]
    ] as Entry[]
  ).map(([kind, name, what, line, o, more]): Kind => ({
    kind,
    name,
    what,
    line,
    o,
    make: (k, pose) => {
      k.leap = pose === 'leap';
      return more(build(k, o, pose));
    }
  }));
  // Nimbus, the cloud who sneezed. Waits in the very last crate.
  const NIMBUS: Kind = {
    kind: 'nimbus',
    name: 'Nimbus',
    what: 'cloud',
    line: '“Is it all right if I stay?”',
    o: {
      c: '#e4f0fb',
      face: (p, g) => {
        p.glow('#ffffff', 0, 0.5, 1.2, 0.8, 0.8);
        cheeks(brows(eyes(p, { r: 0.15, tint: '#5f83b0' }), '#8fa9c6'), '#ff9cab', 0.74, -0.33);
        if (g) mouth(p, -0.36, g, '#5b6f8a');
        else
          p.line('#5b6f8a', 0.034, [
            [-0.12, -0.33],
            [-0.06, -0.38],
            [0, -0.39],
            [0.06, -0.38],
            [0.12, -0.33]
          ]);
      }
    },
    make: k => {
      const c = '#e4f0fb',
        d = '#c8ddf2',
        det: Spot = k.q > 1 ? [54, 76] : k.q ? [40, 56] : [24, 34],
        head = (v: THREE.Vector3) => V(v.x * 0.335, 0.1 + v.y * 0.315, v.z * 0.32);
      k.head = [0.335, 0.315, 0.1];
      for (const [x, y, z, r] of [
        [-0.31, -0.03, -0.03, 0.22],
        [0.31, -0.03, -0.03, 0.22],
        [-0.2, 0.28, -0.05, 0.22],
        [0.17, 0.33, -0.05, 0.24]
      ])
        k.add('ball', c, [x, y, z], r);
      for (const [x, y, z, r] of [
        [-0.17, -0.18, 0.02, 0.2],
        [0.17, -0.18, 0.02, 0.2],
        [0, -0.2, 0.03, 0.2]
      ])
        k.add('ball', d, [x, y, z], r);
      k.blob(head, ...det, v => tone(WHITE, 0.12 * step(0, -1, v.y)), 0);
      return k
        .add('ring', '#e5494f', [0, -0.2, 0.02], [0.29, 0.24, 0.26], [pi / 2, 0, 0])
        .add('ball', '#cf3a42', [0.2, -0.2, 0.24], [0.075, 0.065, 0.05])
        .petal('#e5494f', [0.22, -0.2, 0.24], [0.055, 0.24, 0.03], [0.2, 0, pi + 0.55], 0.1)
        .petal('#e5494f', [0.19, -0.2, 0.25], [0.055, 0.25, 0.03], [0.2, 0, pi + 0.1], 0.1);
    }
  };
  const kindOf = (i: number) => LIST[i] || NIMBUS,
    geos = new Map<string, THREE.BufferGeometry>(),
    skins = new Map<string, THREE.MeshStandardMaterial>(),
    memo = <T>(m: Map<string, T>, k: string, f: () => T) => {
      if (!m.has(k)) m.set(k, f());
      return m.get(k)!;
    };
  let mat: THREE.MeshStandardMaterial | undefined;
  const soft = () => (mat = mat || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }));
  const SIZE = [320, 512, 1024],
    skin = (i: number, q: number, pose?: Pose, golden?: boolean) => {
      const key = [i, q, pose === 'leap', !!golden].join();
      if (q > 1)
        for (const [k, m] of skins)
          if (k.split(',')[1] === '2' && +k.split(',')[0] !== i) {
            m.map!.dispose();
            m.dispose();
            skins.delete(k);
          }
      return memo(skins, key, () => {
        const t = new THREE.CanvasTexture(picture(kindOf(i).o, SIZE[q], pose));
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 4;
        return new THREE.MeshStandardMaterial({
          vertexColors: true,
          map: t,
          roughness: golden ? 0.28 : 0.75,
          ...(golden ? { color: '#ffd75e', emissive: '#8a5a00', emissiveIntensity: 0.35, metalness: 0.25 } : {})
        });
      });
    }; // close-up pictures are large, so only the current animal keeps one
  const line = new THREE.MeshBasicMaterial({ color: '#4d2a20', side: THREE.BackSide });
  line.onBeforeCompile = q => {
    q.vertexShader = q.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * .0095;');
  }; // the drawn outline
  const inked = (g: THREE.BufferGeometry, m: THREE.Material): Figure => {
    const o = new THREE.Mesh(g, m);
    o.castShadow = o.receiveShadow = true;
    const l = new THREE.Mesh(g.userData.ink || g, line);
    l.raycast = () => {};
    o.add(l);
    return o;
  };
  const geo = (i: number, q: number, pose?: Pose, headOnly?: boolean) =>
    memo(geos, [i, q, pose || '', !!headOnly].join(), () => {
      const k = kindOf(i).make(new Kit(headOnly, q), pose),
        g = k.done();
      g.userData.head = k.head;
      return g;
    });
  let cap: THREE.BufferGeometry | undefined,
    bow: THREE.BufferGeometry | undefined,
    iceGeo: THREE.BufferGeometry | undefined,
    iceMat: THREE.MeshStandardMaterial | undefined;
  return {
    LIST,
    ice() {
      iceGeo = iceGeo || new THREE.BoxGeometry(1.04, 1.04, 1.04);
      iceMat =
        iceMat ||
        new THREE.MeshStandardMaterial({
          color: '#e6f9ff',
          emissive: '#7ed4f7',
          emissiveIntensity: 0.25,
          transparent: true,
          opacity: 0.36,
          roughness: 0.14,
          depthWrite: false
        });
      const o = new THREE.Mesh(iceGeo, iceMat);
      o.raycast = () => {};
      return o;
    },
    cap() {
      cap =
        cap ||
        new Kit()
          .add('dome', '#8b76d6', [0, 0.03, 0], [0.3, 0.27, 0.3])
          .add('ball', '#8b76d6', [0.17, 0.24, 0], [0.17, 0.1, 0.13], [0, 0, -0.5])
          .add('cone', '#8b76d6', [0.32, 0.13, 0], [0.09, 0.13, 0.09], [0, 0, -2.6])
          .add('ball', '#fffaf0', [0.38, 0.02, 0], 0.08)
          .add('ring', '#fffaf0', [0, 0.04, 0], [0.27, 0.27, 0.2], [pi / 2, 0, 0])
          .done();
      return inked(cap, soft());
    },
    bow() {
      bow =
        bow ||
        new Kit()
          .two('cone', '#ec4c55', [0.17, 0, 0], [0.14, 0.15, 0.07], [0, 0, pi / 2])
          .add('ball', '#c9343f', [0, 0, 0], 0.075)
          .two('cone', '#ec4c55', [0.1, -0.2, 0], [0.06, 0.14, 0.03], [0, 0, 0.5])
          .done();
      return inked(bow, soft());
    },
    of: (i: number): Kind & { i: number; golden: boolean } => {
      if (i === LIST.length) return { ...NIMBUS, i, golden: false };
      const n = i > LIST.length ? i - LIST.length - 1 : i,
        a = LIST[n % LIST.length];
      return { ...a, i: n % LIST.length, golden: i > LIST.length };
    }, // the crate after the last animal holds Nimbus; after that, animals come back golden
    head(i: number) {
      const g = geo(i, 1, '', true),
        m = inked(g, skin(i, 1));
      m.userData.head = g.userData.head;
      return m;
    },
    Kit,
    ink: (g: THREE.BufferGeometry) => inked(g, soft()),
    mesh: (i: number, golden?: boolean, pose?: Pose, q = 1) => inked(geo(i, q, pose), skin(i, q, pose, golden)),
    pose(m: Figure, i: number, golden: boolean, pose: Pose, q = 2) {
      const g = geo(i, q, pose);
      m.geometry = g;
      m.material = skin(i, q, pose, golden);
      (m.children[0] as Figure).geometry = g.userData.ink;
    } // the same animal in another pose: 'leap' or none
  };
})();
