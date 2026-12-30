// Story comics and Lost Luggage keepsakes.
import * as THREE from 'three';
import { Cubes, type Face } from './cubes';
import { Sound } from './sound';
import { Sky, type Art } from './sky';
import { Flat, type G2 } from './play2d';
import { App, KEEPS, type Button } from './app';
import { $, Save, keep, type Comic, type Item } from './save';
import { shot } from './stage';
import { film, menu, modal } from './ui';

// The twelve keepsakes, drawn simply.
function keepsake(g: G2, i: number, x: number, y: number) {
  g.save();
  g.translate(x, y);
  g.scale(1.25, 1.25);
  g.lineWidth = 4;
  g.strokeStyle = '#5b3129';
  g.lineJoin = g.lineCap = 'round';
  const f = (c: string, d: () => void) => {
      g.fillStyle = c;
      g.beginPath();
      d();
      g.fill();
      g.stroke();
    },
    box = (c: string, a: number, b: number, w: number, h: number, r = 6) => f(c, () => g.roundRect(a, b, w, h, r)),
    dot = (c: string, a: number, b: number, r: number, q = r) => f(c, () => g.ellipse(a, b, r, q, 0, 0, 7)),
    line = (c: string, w: number, ...p: [number, number][]) => {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.beginPath();
      p.forEach(([a, b]) => g.lineTo(a, b));
      g.stroke();
      g.strokeStyle = '#5b3129';
      g.lineWidth = 4;
    };
  [
    () => {
      f('#fbd3e2', () => {
        g.moveTo(-40, -8);
        g.lineTo(-30, -46);
        g.lineTo(52, -46);
        g.lineTo(42, -8);
        g.closePath();
      });
      f('#fff4e4', () => {
        g.moveTo(0, -30);
        g.lineTo(15, 0);
        g.lineTo(-15, 0);
        g.closePath();
      });
      dot('#f0c08a', 0, -34, 7);
      box('#f6a6c4', -44, -8, 88, 46);
      dot('#ff6b82', 0, 15, 9);
      line('#8a5a3c', 5, [44, 14], [56, 14], [56, 2]);
      dot('#ffcf45', 56, 0, 6);
    },
    () => {
      box('#e5494f', -26, -14, 48, 50, 20);
      dot('#e5494f', 30, 8, 12, 16);
      box('#fff4e4', -30, 30, 56, 14);
    },
    () => {
      box('#fbe9c2', -46, -32, 92, 68);
      line('#d9684f', 4, [-32, 18], [-10, -8], [14, 12], [34, -16]);
      dot('#9aa6b8', 34, -16, 6);
    },
    () => {
      g.rotate(-0.5);
      box('#c98d4c', -46, -12, 50, 24);
      box('#e8b95a', 0, -16, 46, 32);
    },
    () => {
      box('#dff0fb', -28, -26, 56, 64, 16);
      box('#b27a4c', -22, -40, 44, 14);
      Flat.star(g, -8, 6, 9);
      Flat.star(g, 11, 20, 7);
    },
    () => {
      box('#fffaf0', -46, -28, 92, 60);
      line('#b98f6b', 4, [-44, -24], [0, 8], [44, -24]);
      dot('#e5494f', 0, 8, 9);
    },
    () => {
      dot('#e8b95a', 0, 0, 36);
      Flat.star(g, 0, 0, 18, '#fff4e4', '#a8693f');
    },
    () => {
      box('#e5494f', -46, -14, 92, 24, 12);
      box('#e5494f', 10, 0, 24, 48);
      line('#fff4e4', 5, [-28, -10], [-28, 6]);
      line('#fff4e4', 5, [0, -10], [0, 6]);
    },
    () => {
      box('#fffaf0', -34, -42, 68, 84);
      dot('#ff9db0', 0, -14, 16);
      line('#cbb294', 4, [-20, 14], [20, 14]);
      line('#cbb294', 4, [-20, 27], [12, 27]);
    },
    () => {
      f('#fffaf0', () => {
        g.moveTo(-48, 4);
        g.lineTo(48, 4);
        g.lineTo(28, 34);
        g.lineTo(-28, 34);
        g.closePath();
      });
      f('#dcecf7', () => {
        g.moveTo(0, -38);
        g.lineTo(26, 4);
        g.lineTo(-26, 4);
        g.closePath();
      });
    },
    () => {
      f('#ffe48a', () => {
        g.arc(0, 0, 34, 0.9, 5.4);
        g.arc(16, -4, 26, 5, 1.3, true);
        g.closePath();
      });
    },
    () => {
      box('#fffaf0', -44, -40, 88, 82);
      box('#a9d6ee', -34, -30, 68, 50);
      dot('#ffffff', 14, -10, 15, 10);
      dot('#f08a43', -14, 8, 8);
    }
  ][i]();
  g.restore();
}

export function chest(go: () => void) {
  const i = Save.keeps.length,
    k = KEEPS[i];
  if (k) Save.keeps.push(i);
  else Save.fluff += 25;
  keep();
  Sound.win();
  modal(
    'Lost Luggage',
    `<canvas class="scene" width="620" height="420"></canvas><p class="got2">${k ? k[0] : '+25 cloud fluff'}</p><p>${k ? k[1] : 'Packed to the brim with fluff.'}</p>`,
    [['Lovely', go, 'leaf']]
  );
  film((g, t) => {
    const q = g.createRadialGradient(310, 230, 10, 310, 230, 330);
    q.addColorStop(0, '#fff3b8');
    q.addColorStop(0.5, '#e5a07a');
    q.addColorStop(1, '#8a5564');
    g.fillStyle = q;
    g.fillRect(0, 0, 620, 420);
    g.save();
    g.translate(310, 250);
    g.rotate(t * 0.1);
    g.fillStyle = '#fff6c455';
    for (let i = 0; i < 10; i++) {
      g.rotate(Math.PI / 5);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(-40, -420);
      g.lineTo(40, -420);
      g.fill();
    }
    g.restore();
    g.lineWidth = 6;
    g.strokeStyle = '#54301f';
    g.fillStyle = '#8a5230';
    g.beginPath();
    g.roundRect(150, 130, 320, 150, 18);
    g.fill();
    g.stroke();
    g.fillStyle = '#6d3f26';
    g.beginPath();
    g.roundRect(172, 150, 276, 120, 10);
    g.fill();
    if (k) {
      const y = 168 + Math.sin(t * 2) * 8;
      g.save();
      g.translate(310, y);
      g.scale(1.5, 1.5);
      keepsake(g, i, 0, 0);
      g.restore();
    }
    g.fillStyle = '#a8693f';
    g.beginPath();
    g.roundRect(135, 262, 350, 120, 18);
    g.fill();
    g.stroke();
    g.fillStyle = '#e8b95a';
    for (const x of [200, 390]) {
      g.beginPath();
      g.roundRect(x, 250, 30, 36, 6);
      g.fill();
      g.stroke();
    }
    for (let i = 0; i < 14; i++) {
      const p = (t * 0.25 + i * 0.618) % 1;
      const a = i * 2.4 + Math.floor(t * 0.25 + i * 0.618) * 1.7,
        q = 0.25 + p * 0.75;
      Flat.star(g, 310 + Math.cos(a) * q * 290, 210 + Math.sin(a) * q * 190, 11 * (1 - p) + 2);
    }
  });
}

const back = (g: G2, a: string, b: string) => {
    const q = g.createLinearGradient(0, 0, 0, 420);
    q.addColorStop(0, a);
    q.addColorStop(1, b);
    g.fillStyle = q;
    g.fillRect(0, 0, 620, 420);
  },
  stamp = (g: G2, k: Art, x: number, y: number, s: number, r = 0) => {
    const q = Sky.art[k];
    g.save();
    g.translate(x, y);
    g.rotate(r);
    g.scale(s, s);
    g.drawImage(Sky.pic(k, ...q), -q[0] / 2, -q[1] / 2, q[0], q[1]);
    g.restore();
  },
  who = (g: G2, i: number, x: number, y: number, s: number, r = 0) => {
    s *= 1.3;
    g.save();
    g.translate(x, y);
    g.rotate(r);
    g.drawImage(App.body(i), -s / 2, -s / 2, s, s);
    g.restore();
  },
  stand = (g: G2, i: number, x: number, y: number, s: number, hop = 0) => {
    g.fillStyle = '#4d7d4c55';
    g.beginPath();
    g.ellipse(x, y, s * 0.3 * (1 - hop / 90), s * 0.07 * (1 - hop / 90), 0, 0, 7);
    g.fill();
    who(g, i, x, y - s * 0.395 - hop, s);
  },
  packling = (g: G2, k: Face, x: number, y: number, s: number, r = 0) => {
    g.save();
    g.translate(x, y);
    g.rotate(r);
    g.drawImage(
      shot(k, () => new THREE.Mesh(Cubes.geo(k), Cubes.mat), 0.62, 0.42),
      -s / 2,
      -s / 2,
      s,
      s
    );
    g.restore();
  };

export const BEGIN: Comic = [
  [
    'High above the Sky Islands lived Nimbus, a very small cloud with nobody to talk to.',
    (g, t) => {
      back(g, '#a9d8f2', '#fdf3df');
      stamp(g, 'cloud', 110, 110, 0.8);
      stamp(g, 'isle', 120, 330, 0.9);
      stamp(g, 'isle', 520, 300, 0.8);
      who(g, 24, 310, 180 + Math.sin(t * 1.6) * 8, 250);
    }
  ],
  [
    'One day he sneezed. The Sky Post was passing, and every parcel blew away, with the baby animals inside.',
    (g, t) => {
      back(g, '#a9d8f2', '#fdf3df');
      stamp(g, 'isle', 500, 350, 0.9);
      const a = Math.min(1, (t % 4) / 0.5);
      who(g, 24, 130 - Math.sin(a * Math.PI) * 14, 190, 230, -0.12 * Math.sin(a * Math.PI));
      for (let i = 0; i < 8; i++) {
        const p = ((t % 4) / 4 + i * 0.03) * 1.5;
        packling(
          g,
          (['plain', 'sleepy', 'shy'] as const)[i % 3],
          210 + p * (330 + i * 40),
          200 + (((i * 5) % 8) - 3.5) * p * 78,
          70 + (i % 3) * 14,
          t * (i % 2 ? 1 : -1) * 1.4
        );
        stamp(g, 'cloud', 230 + p * 420, 190 + (i - 3.5) * p * 40, 0.22 * Math.max(0, 1 - p));
      }
      if (t % 4 < 1.6) {
        g.save();
        g.translate(330, 60);
        g.rotate(-0.08);
        g.font = '700 58px Fredoka, sans-serif';
        g.textAlign = 'center';
        g.lineJoin = 'round';
        g.lineWidth = 14;
        g.strokeStyle = '#7d4030';
        g.strokeText('ACHOO!', 0, 20);
        g.fillStyle = '#fbcb5b';
        g.fillText('ACHOO!', 0, 20);
        g.restore();
      }
    }
  ],
  [
    'The parcels curled up tight to keep the little ones safe. They’re called Packlings, and each has its own habits.',
    (g, t) => {
      back(g, '#cdeedd', '#fdf3df');
      stamp(g, 'land', 310, 325, 1);
      (['sleepy', 'plain', 'shy'] as const).forEach((k, i) => {
        const h = Math.abs(Math.sin(t * 2 + i)) * 12;
        g.fillStyle = '#4d7d4c55';
        g.beginPath();
        g.ellipse(155 + i * 155, 288, 54 - h, 12 - h * 0.2, 0, 0, 7);
        g.fill();
        packling(g, k, 155 + i * 155, 226 - h, 200);
      });
    }
  ],
  [
    'You’re the new keeper. Find them, reunite them, feed them, unpack for them and tuck them in. The meadow grows as you do.',
    (g, t) => {
      back(g, '#bfe6f7', '#fff3d6');
      stamp(g, 'cloud', 120, 90, 0.7);
      stamp(g, 'cloud', 500, 70, 0.6);
      stamp(g, 'land', 310, 325, 1);
      [0, 2, 6, 1, 3].forEach((w, i) =>
        stand(g, w, [95, 310, 525, 203, 417][i], i < 3 ? 280 : 308, 175, Math.abs(Math.sin(t * 2.4 + i * 1.3)) * 14)
      );
    }
  ]
];

export const ENDING: Comic = [
  [
    'The last crate held no lost animal. It was Nimbus, hiding. “I’m sorry about the sneeze. I thought you’d all be cross.”',
    (g, t) => {
      back(g, '#b9c8ee', '#f7dfe6');
      stamp(g, 'land', 310, 345, 1);
      g.fillStyle = '#a8693f';
      g.strokeStyle = '#6a4331';
      g.lineWidth = 6;
      g.beginPath();
      g.roundRect(190, 90, 240, 220, 12);
      g.fill();
      g.stroke();
      g.fillStyle = '#5f3a26';
      g.fillRect(210, 110, 200, 180);
      who(g, 24, 310, 215 + Math.sin(t * 1.4) * 3, 200);
    }
  ],
  [
    'Nobody was cross. In the meadow there was one bed left, and it was exactly the size of a cloud.',
    (g, t) => {
      back(g, '#f9c9b4', '#fff3d6');
      stamp(g, 'land', 310, 345, 1);
      [2, 6, 1, 5].forEach((w, i) => stand(g, w, [175, 445, 75, 545][i], i < 2 ? 296 : 318, 165, Math.abs(Math.sin(t * 2.6 + i)) * 12));
      g.fillStyle = '#b27a4c';
      g.beginPath();
      g.roundRect(215, 285, 190, 34, 8);
      g.fill();
      g.fillStyle = '#cfe6fa';
      g.beginPath();
      g.roundRect(222, 262, 176, 34, 14);
      g.fill();
      who(g, 24, 310, 205 + Math.sin(t * 1.4) * 5, 180);
      for (let i = 0; i < 3; i++) Flat.star(g, 230 + i * 80, 70 + Math.sin(t * 2 + i) * 6 - (i === 1 ? 14 : 0), 22);
    }
  ]
];

export function comic(list: Comic, go: () => void, i = 0) {
  const last = i === list.length - 1;
  modal(list === BEGIN ? 'The Big Sneeze' : 'One Last Crate', '<canvas class="scene" width="620" height="420"></canvas><p></p>', [
    ...(last ? [] : [['Skip', go] as Button]),
    [last ? (list === BEGIN ? 'Let’s go' : 'Welcome home, Nimbus') : 'Next', last ? go : () => comic(list, go, i + 1), true]
  ]);
  $('vb').lastChild!.textContent = list[i][0];
  film(list[i][1]);
  if (list === BEGIN && i === 1) Sound.sneeze();
}

export function story() {
  menu('The story', [
    ['How it began', () => comic(BEGIN, () => {})],
    ...(Save.ended ? [['One last crate', () => comic(ENDING, () => {})] as Item] : []),
    ['Lost luggage: ' + Save.keeps.length + ' of ' + KEEPS.length, luggage]
  ]);
}

export function luggage() {
  modal(
    'Lost luggage',
    Save.keeps.length
      ? Save.keeps
          .map(i => `<div class="cu"><canvas width="304" height="304"></canvas><div><b>${KEEPS[i][0]}</b>${KEEPS[i][1]}</div></div>`)
          .join('')
      : '<p>Win all five games in one day to open a lost suitcase. Each one holds a keepsake and a piece of the story.</p>',
    [['Close', null, true]]
  );
  $('vb')
    .querySelectorAll('canvas')
    .forEach((c, i) => {
      const g = c.getContext('2d')!;
      g.scale(2, 2);
      keepsake(g, Save.keeps[i], 76, 76);
    });
}
