// How the cubes look. Change LOOK to restyle them all: colours, faces, ribbon colours.
import * as THREE from 'three';
import { DIRS, type Block, type Puzzle } from './rules';

type Plain = 'plain' | 'ouch' | 'sleepy' | 'awake' | 'shy' | 'dizzy' | 'frost' | 'thawed';
export type Face = Plain | `friend${number}`; // friends come in one look for each ribbon

export const LOOK = {
  plain: { c: '#f67f66', name: 'Sunny', rule: 'Tap it and it flies the way its arrow points, as long as nothing is in the way.' },
  sleepy: { c: '#a996e6', name: 'Sleepy', rule: 'Fast asleep. The first tap wakes it up, and the next one sends it off.' },
  ouch: { c: '#f67f66' },
  awake: { c: '#bcaaf2' },
  shy: {
    c: '#7fd8b1',
    name: 'Shy',
    rule: 'It won’t leave while you’re looking at its face. Spin the crate so its face is turned away, then tap.'
  },
  friend: {
    c: '#fbd25c',
    name: 'Best friends',
    rule: 'Two cubes tied by the same ribbon and symbol always fly off together, so both need a clear way out.'
  },
  dizzy: {
    c: '#79c3ee',
    name: 'Dizzy',
    rule: 'It makes a quarter turn every time another cube leaves. Wait for the right moment, and never send it into the animal!'
  },
  frost: {
    c: '#9ce4f8',
    name: 'Frost',
    rule: 'Frozen solid! Free any touching cube first to crack its ice, then tap to send it off.'
  },
  thawed: { c: '#c8f1fc' },
  ribbons: [
    '#e8394d',
    '#3b6fe0',
    '#8b3fd0',
    '#12977f',
    '#f0629d',
    '#2c2f55',
    '#ee7a1c',
    '#7aa317',
    '#a5562f',
    '#5fc7ea',
    '#ffffff',
    '#b01362'
  ],
  arrow: '#fffaf0',
  ink: '#5b3129'
};
export const Cubes = {
  T: 384,
  COLS: 8,
  geos: new Map<Face, THREE.BufferGeometry>(),
  looks: [] as Face[],
  rows: 0,
  sheet: null! as HTMLCanvasElement,
  mat: null! as THREE.MeshStandardMaterial,
  // Every picture that goes on a cube is drawn once into one big sheet: arrow side, face, and back, for each look.
  init(aniso: number) {
    this.looks = ['plain', 'ouch', 'sleepy', 'awake', 'shy', 'dizzy', 'frost', 'thawed', ...LOOK.ribbons.map((_, i): Face => `friend${i}`)];
    const T = this.T,
      n = this.looks.length * 3,
      c = document.createElement('canvas');
    c.width = T * this.COLS;
    this.rows = Math.ceil(n / this.COLS);
    c.height = T * this.rows;
    const g = c.getContext('2d')!;
    g.lineCap = g.lineJoin = 'round';
    this.looks.forEach((k, i) =>
      [0, 1, 2].forEach(s => {
        const q = i * 3 + s;
        g.save();
        g.translate((q % this.COLS) * T, Math.floor(q / this.COLS) * T);
        g.scale(T / 256, T / 256);
        g.beginPath();
        g.rect(0, 0, 256, 256);
        g.clip();
        this.paint(g, k, s);
        g.restore();
      })
    );
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = aniso;
    this.sheet = c;
    this.mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.72, metalness: 0 });
  },
  paint(g: CanvasRenderingContext2D, k: Face, side: number) {
    this.art(g, k, side);
    g.lineWidth = 17;
    g.strokeStyle =
      '#' + new THREE.Color(LOOK[k.startsWith('friend') ? 'friend' : (k as Plain)].c).lerp(new THREE.Color('#5a1f1a'), 0.55).getHexString();
    g.strokeRect(5, 5, 246, 246);
  },
  art(g: CanvasRenderingContext2D, k: Face, side: number) {
    const fr = k.startsWith('friend'),
      tie = fr ? +k.slice(6) : -1,
      base = LOOK[fr ? 'friend' : (k as Plain)].c,
      ink = LOOK.ink,
      rib = fr && LOOK.ribbons[tie];
    // Distinct high-contrast emblem for each friend pair so pairs read clearly by shape as well as colour.
    const emblem = (idx: number, cx: number, cy: number, r: number, fill: string, edge?: string) => {
      g.save();
      g.translate(cx, cy);
      g.fillStyle = fill;
      g.beginPath();
      switch (idx % 12) {
        case 0: // heart
          g.moveTo(0, r * 0.95);
          g.bezierCurveTo(-r * 1.45, r * 0.05, -r * 0.8, -r * 1.05, 0, -r * 0.35);
          g.bezierCurveTo(r * 0.8, -r * 1.05, r * 1.45, r * 0.05, 0, r * 0.95);
          break;
        case 1: // star
          for (let i = 0; i < 10; i++) {
            const a = (i * Math.PI) / 5 - Math.PI / 2,
              q = i % 2 ? r * 0.48 : r * 1.08;
            g.lineTo(Math.cos(a) * q, Math.sin(a) * q);
          }
          g.closePath();
          break;
        case 2: // diamond
          g.moveTo(0, -r * 1.08);
          g.lineTo(r * 0.88, 0);
          g.lineTo(0, r * 1.08);
          g.lineTo(-r * 0.88, 0);
          g.closePath();
          break;
        case 3: // clover
          for (let i = 0; i < 3; i++) {
            const a = (i * Math.PI * 2) / 3 - Math.PI / 2;
            g.moveTo(Math.cos(a) * r * 0.46 + r * 0.48, Math.sin(a) * r * 0.46);
            g.arc(Math.cos(a) * r * 0.46, Math.sin(a) * r * 0.46, r * 0.48, 0, 7);
          }
          break;
        case 4: // moon
          g.arc(0, 0, r * 0.95, 0.5, 4.9);
          g.arc(r * 0.38, -r * 0.25, r * 0.72, 4.5, 0.9, true);
          g.closePath();
          break;
        case 5: // triangle
          g.moveTo(0, -r);
          g.lineTo(r, r * 0.85);
          g.lineTo(-r, r * 0.85);
          g.closePath();
          break;
        case 6: // flower
          for (let i = 0; i < 5; i++) {
            const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
            g.moveTo(Math.cos(a) * r * 0.55 + r * 0.38, Math.sin(a) * r * 0.55);
            g.arc(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.38, 0, 7);
          }
          g.moveTo(r * 0.34, 0);
          g.arc(0, 0, r * 0.34, 0, 7);
          break;
        case 7: // rounded square
          g.roundRect(-r * 0.82, -r * 0.82, r * 1.64, r * 1.64, r * 0.28);
          break;
        case 8: // hexagon
          for (let i = 0; i < 6; i++) {
            const a = (i * Math.PI) / 3 - Math.PI / 6;
            g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          g.closePath();
          break;
        case 9: // plus / cross
          g.roundRect(-r * 0.34, -r * 0.96, r * 0.68, r * 1.92, r * 0.22);
          g.roundRect(-r * 0.96, -r * 0.34, r * 1.92, r * 0.68, r * 0.22);
          break;
        case 10: // ring (donut)
          g.arc(0, 0, r * 0.95, 0, 7);
          g.moveTo(r * 0.45, 0);
          g.arc(0, 0, r * 0.45, 0, 7, true);
          break;
        default: // bowtie / hourglass
          g.moveTo(-r, -r * 0.72);
          g.lineTo(r, r * 0.72);
          g.lineTo(r, -r * 0.72);
          g.lineTo(-r, r * 0.72);
          g.closePath();
      }
      if (edge) {
        g.strokeStyle = edge;
        g.lineWidth = Math.max(3, r * 0.26);
        g.stroke();
      }
      g.fill('evenodd');
      g.restore();
    };
    const snowflake = (cx: number, cy: number, r: number, col: string) => {
      line(Math.max(4, r * 0.22), col, () => {
        for (let i = 0; i < 3; i++) {
          const a = (i * Math.PI) / 3;
          g.moveTo(cx - Math.cos(a) * r, cy - Math.sin(a) * r);
          g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        }
      });
    };
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 256);
    const shade = (f: number, to: string) => '#' + new THREE.Color(base).lerp(new THREE.Color(to), f).getHexString(); // a drawn outline on every edge, with a soft light just inside it
    const sheen = g.createLinearGradient(0, 0, 200, 256);
    sheen.addColorStop(0, 'rgba(255,255,255,.20)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
    g.fillStyle = sheen;
    g.fillRect(0, 0, 256, 256);
    g.lineWidth = 7;
    g.strokeStyle = shade(0.45, '#ffffff');
    g.beginPath();
    g.roundRect(17, 17, 222, 222, 30);
    g.stroke();
    const line = (w: number, col: string, f: () => void) => {
        g.lineWidth = w;
        g.strokeStyle = col;
        g.beginPath();
        f();
        g.stroke();
      },
      dot = (x: number, y: number, rx: number, ry: number, col: string) => {
        g.fillStyle = col;
        g.beginPath();
        g.ellipse(x, y, rx, ry, 0, 0, 7);
        g.fill();
      };
    if (rib) {
      g.fillStyle = rib;
      if (side === 0) g.fillRect(0, 170, 256, 38);
      else if (side === 2) {
        g.fillRect(109, 0, 38, 256);
        g.fillRect(0, 109, 256, 38);
        dot(128, 128, 42, 42, rib);
        emblem(tie, 128, 128, 24, rib === '#ffffff' ? ink : '#fffaf0');
      }
    }
    if (side === 0) {
      // the arrow points up the picture, which is the way the cube flies
      const arrow = () => {
        g.beginPath();
        g.moveTo(128, 44);
        g.lineTo(204, 126);
        g.lineTo(160, 126);
        g.lineTo(160, 206);
        g.lineTo(96, 206);
        g.lineTo(96, 126);
        g.lineTo(52, 126);
        g.closePath();
      };
      g.lineWidth = 23;
      g.strokeStyle = shade(0.32, '#5a1f1a');
      arrow();
      g.stroke();
      g.strokeStyle = g.fillStyle = LOOK.arrow;
      g.lineWidth = 13;
      arrow();
      g.stroke();
      g.fill();
      if (k === 'sleepy') {
        g.fillStyle = '#7a5fc4';
        g.beginPath();
        g.arc(128, 142, 25, 0.6, 4.9);
        g.arc(138, 133, 20, 4.45, 1.05, true);
        g.closePath();
        g.fill();
      } // marks that read the same whichever way the cube is turned: a moon, a swirl, a heart
      if (k === 'dizzy')
        line(13, '#2a86c8', () => {
          for (let a = 0; a < 12; a += 0.2) g.lineTo(128 + Math.cos(a) * a * 2.7, 138 + Math.sin(a) * a * 2.7);
        });
      if (rib) emblem(tie, 128, 152, 28, rib, rib === '#ffffff' ? ink : undefined);
      if (k === 'frost' || k === 'thawed') snowflake(128, 148, 24, k === 'frost' ? '#2c7eb0' : '#65b4dc');
      if (k === 'frost') {
        g.fillStyle = 'rgba(255,255,255,.55)';
        for (const [x, y] of [
          [22, 22],
          [234, 22],
          [22, 234],
          [234, 234]
        ]) {
          g.beginPath();
          g.arc(x, y, 22, 0, 7);
          g.fill();
        }
      }
      return;
    }
    if (side === 2) {
      if (!rib) {
        dot(128, 128, 40, 40, 'rgba(255,255,255,.55)');
        dot(128, 128, 22, 22, base);
      }
      return;
    }
    const cheeks = (c: string) => {
        dot(52, 156, 21, 14, c);
        dot(204, 156, 21, 14, c);
      },
      eye = (x: number, r = 21) => {
        dot(x, 116, r, r * 1.25, ink);
        dot(x + 7, 106, r * 0.36, r * 0.4, '#fff');
      };
    if (k === 'plain') {
      eye(84, 17);
      eye(172, 17);
      cheeks('#ffa99a');
      line(9, ink, () => g.arc(128, 142, 24, 0.4, Math.PI - 0.4));
    }
    if (k === 'ouch') {
      line(12, ink, () => {
        g.moveTo(64, 96);
        g.lineTo(98, 114);
        g.lineTo(64, 132);
      });
      line(12, ink, () => {
        g.moveTo(192, 96);
        g.lineTo(158, 114);
        g.lineTo(192, 132);
      });
      cheeks('#ffa99a');
      line(10, ink, () => g.arc(128, 194, 26, Math.PI + 0.4, -0.4));
    }
    if (k === 'sleepy') {
      for (const x of [84, 172]) line(11, ink, () => g.arc(x, 122, 22, 0.25, Math.PI - 0.25));
      cheeks('#e9a3d8');
      line(9, ink, () => g.arc(128, 158, 15, 0.3, Math.PI - 0.3));
    }
    if (k === 'awake') {
      eye(84);
      line(11, ink, () => g.arc(172, 112, 22, 0.25, Math.PI - 0.25));
      cheeks('#e58bd2');
      dot(128, 178, 25, 28, ink);
      dot(128, 192, 16, 12, '#ff8f94');
    }
    if (k === 'shy') {
      eye(88, 17);
      eye(168, 17);
      cheeks('#ff9d9d');
      line(9, ink, () => {
        g.moveTo(112, 158);
        g.quadraticCurveTo(120, 150, 128, 158);
        g.quadraticCurveTo(136, 166, 144, 158);
      });
      for (const [x, s] of [
        [70, 1],
        [186, -1]
      ]) {
        dot(x, 142, 36, 30, '#4fae88');
        dot(x, 138, 33, 27, '#9be8c8');
        for (const q of [-14, 2, 18])
          line(5, '#4fae88', () => {
            g.moveTo(x + q * s, 118);
            g.lineTo(x + q * s, 132);
          });
      }
    }
    if (rib) {
      for (const x of [84, 172]) line(12, ink, () => g.arc(x, 124, 19, Math.PI + 0.2, -0.2));
      cheeks('#ffb07a');
      line(12, ink, () => g.arc(128, 142, 34, 0.35, Math.PI - 0.35));
      g.fillStyle = rib;
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(128, 46);
        g.lineTo(128 + s * 58, 18);
        g.lineTo(128 + s * 58, 76);
        g.closePath();
        g.fill();
      }
      dot(128, 47, 19, 19, rib);
      emblem(tie, 128, 47, 11, rib === '#ffffff' ? ink : '#fffaf0');
    }
    if (k === 'frost') {
      // icy fringe across the top + shivering eyes and chattering mouth
      g.fillStyle = 'rgba(255,255,255,.72)';
      g.beginPath();
      g.moveTo(16, 16);
      g.lineTo(240, 16);
      g.lineTo(240, 48);
      for (let i = 5; i >= 0; i--) g.lineTo(20 + i * 44, i % 2 ? 72 : 44);
      g.closePath();
      g.fill();
      line(11, ink, () => {
        g.moveTo(64, 104);
        g.lineTo(96, 118);
        g.lineTo(64, 132);
        g.moveTo(192, 104);
        g.lineTo(160, 118);
        g.lineTo(192, 132);
      });
      cheeks('#75c8ea');
      line(10, ink, () => {
        g.moveTo(86, 174);
        for (let i = 0; i < 6; i++) g.lineTo(93 + i * 14, i % 2 ? 184 : 164);
      });
    }
    if (k === 'thawed') {
      for (const x of [84, 172]) line(11, ink, () => g.arc(x, 122, 20, Math.PI + 0.25, -0.25));
      cheeks('#ffb4b4');
      line(10, ink, () => g.arc(128, 146, 26, 0.35, Math.PI - 0.35));
      dot(194, 68, 9, 13, '#ffffffcc');
    }
    if (k === 'dizzy') {
      for (const x of [82, 174]) {
        dot(x, 112, 34, 34, '#fff');
        line(7, ink, () => {
          for (let a = 0; a < 13; a += 0.2) g.lineTo(x + Math.cos(a) * a * 2.1, 112 + Math.sin(a) * a * 2.1);
        });
      }
      line(11, ink, () => {
        g.moveTo(88, 178);
        for (let i = 1; i < 5; i++) g.quadraticCurveTo(78 + i * 20, 178 + (i % 2 ? -22 : 22), 88 + i * 20, 178);
      });
    }
  },
  // A soft-cornered cube. Local +z is the way it flies: its face is there, arrows run along the four sides, a button is on the back.
  geo(look: Face) {
    if (this.geos.has(look)) return this.geos.get(look)!;
    const h = 0.482,
      r = 0.13,
      S = [-h, -h + r * 0.3, -h + r, 0, h - r, h - r * 0.3, h],
      pos: number[] = [],
      nor: number[] = [],
      uv: number[] = [],
      idx: number[] = [],
      at = this.looks.indexOf(look) * 3,
      V = (a: number, b: number, c: number) => new THREE.Vector3(a, b, c);
    for (const [n, side] of [
      [V(1, 0, 0), 0],
      [V(-1, 0, 0), 0],
      [V(0, 1, 0), 0],
      [V(0, -1, 0), 0],
      [V(0, 0, 1), 1],
      [V(0, 0, -1), 2]
    ] as [THREE.Vector3, number][]) {
      const up = side ? V(0, 1, 0) : V(0, 0, 1),
        right = up.clone().cross(n),
        o = pos.length / 3,
        q = at + side,
        col = q % this.COLS,
        row = Math.floor(q / this.COLS);
      for (const b of S)
        for (const a of S) {
          const p = n.clone().multiplyScalar(h).addScaledVector(right, a).addScaledVector(up, b),
            i = p.clone().clampScalar(-(h - r), h - r),
            m = p.clone().sub(i).normalize(),
            e = i.addScaledVector(m, r);
          pos.push(e.x, e.y, e.z);
          nor.push(m.x, m.y, m.z);
          uv.push((col + 0.5 + (a / h) * 0.47) / this.COLS, 1 - (row + 0.5 - (b / h) * 0.47) / this.rows);
        }
      for (let j = 0; j < 6; j++)
        for (let i = 0; i < 6; i++) {
          const a = o + j * 7 + i;
          idx.push(a, a + 1, a + 8, a, a + 8, a + 7);
        }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeBoundingSphere();
    this.geos.set(look, g);
    return g;
  },
  look(b: Pick<Block, 'k' | 'tie'>, awake?: boolean, thawed?: boolean): Face {
    return b.k === 'friend'
      ? `friend${b.tie! % LOOK.ribbons.length}`
      : b.k === 'sleepy' && awake
        ? 'awake'
        : b.k === 'frost' && thawed
          ? 'thawed'
          : b.k;
  },
  turn(d: number, axis?: THREE.Vector3) {
    // the rotation that makes +z point along direction d
    const z = new THREE.Vector3(...DIRS[d]),
      x = axis ? axis.clone() : d >> 1 === 1 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0).cross(z);
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z));
  },
  facing(p: Puzzle, b: Block, m: number) {
    return b.k === 'dizzy'
      ? this.turn(p.dir(b, m), new THREE.Vector3(...DIRS[b.cyc![0]]).cross(new THREE.Vector3(...DIRS[b.cyc![1]])))
      : this.turn(b.d);
  },
  mesh(b: Block, awake: boolean, thawed = false) {
    const m = new THREE.Mesh(this.geo(this.look(b, awake, thawed)), this.mat);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
};
