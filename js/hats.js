// Hats for the critters. Each opens once you have enough stars, counted over every game. A hat sits on top of the head, facing forward.
const HATS = (() => {
  const P = Math.PI, brim = (k, c, r = .3, y = .02) => k.add('pipe', c, [0, y, 0], [r, .022, r]);
  return [
    ['Party hat', 3, k => { k.add('cone', '#ff8fb0', [0, .19, 0], [.15, .19, .15]).add('ball', '#ffd257', [0, .4, 0], .06); for (const [a, y] of [[.3, .1], [2.2, .16], [4.2, .1], [1.2, .24]]) k.add('ball', '#fff4e4', [Math.sin(a) * (.14 - y * .3), y, Math.cos(a) * (.14 - y * .3)], .026); }],
    ['Daisy', 8, k => { for (let i = 0; i < 7; i++) k.add('ball', '#ffffff', [.17 + Math.cos(i * .9) * .075, .05 + Math.sin(i * .9) * .075, .13], [.05, .05, .025]); k.add('ball', '#ffcf45', [.17, .05, .155], [.045, .045, .03]); }],
    ['Straw hat', 15, k => brim(k, '#eec878', .36).add('dome', '#f5d995', [0, .02, 0], [.23, .2, .23]).add('pipe', '#e5614e', [0, .055, 0], [.235, .03, .235])],
    ['Beanie', 24, k => k.add('dome', '#6fb7ea', [0, -.05, 0], [.29, .26, .29]).add('ring', '#fff4e4', [0, -.03, 0], [.255, .255, .2], [P / 2, 0, 0]).add('ball', '#fff4e4', [0, .24, 0], .08)],
    ['Chef hat', 35, k => k.add('pipe', '#fffaf0', [0, .1, 0], [.18, .1, .18]).add('ball', '#fffaf0', [0, .28, 0], [.18, .13, .18]).add('ball', '#fffaf0', [.13, .25, 0], .13).add('ball', '#fffaf0', [-.13, .25, 0], .13).add('ball', '#fffaf0', [0, .25, .11], .13)],
    ['Sky Post cap', 48, k => k.add('dome', '#4f7fc4', [0, 0, 0], [.27, .19, .27]).add('ball', '#2f4f86', [0, .01, .24], [.2, .025, .13], [.15, 0, 0]).add('ball', '#ffcf45', [0, .1, .24], [.05, .05, .03]).add('ball', '#fff4e4', [.075, .11, .24], [.05, .03, .015]).add('ball', '#fff4e4', [-.075, .11, .24], [.05, .03, .015])],
    ['Strawberry', 62, k => { k.add('dome', '#ef5a5f', [0, -.04, 0], [.27, .33, .27]); for (let i = 0; i < 9; i++) { const a = i * .7, y = .03 + (i % 3) * .08; k.add('ball', '#ffe9a8', [Math.sin(a) * (.27 - y * .28), y, Math.cos(a) * (.27 - y * .28)], [.018, .026, .018]); } for (let i = 0; i < 5; i++) k.add('cone', '#6cc46b', [Math.cos(i * 1.26) * .08, .28, Math.sin(i * 1.26) * .08], [.04, .09, .025], [0, -i * 1.26, -1.3]); }],
    ['Wizard hat', 78, k => { brim(k, '#6d5bc4', .33); k.add('cone', '#7f6bd8', [0, .25, 0], [.2, .24, .2]).add('ring', '#ffcf45', [0, .06, 0], [.17, .17, .12], [P / 2, 0, 0]); for (const [x, y] of [[.05, .2], [-.05, .3], [.02, .38]]) k.add('ball', '#ffe48a', [x, y, .2 - y * .42 + .02], [.025, .025, .012]); }],
    ['Crown', 95, k => { k.add('pipe', '#fbc447', [0, .06, 0], [.2, .06, .2]); for (let i = 0; i < 6; i++) { const a = i * P / 3, x = Math.sin(a) * .18, z = Math.cos(a) * .18; k.add('cone', '#fbc447', [x, .18, z], [.055, .08, .055]).add('ball', i % 2 ? '#6fb7ea' : '#ef5a5f', [x, .27, z], .032); } }],
    ['Little cloud', 115, k => { for (const [x, y, z, r] of [[0, .16, 0, .15], [-.15, .12, 0, .11], [.15, .12, 0, .11], [.06, .24, -.02, .11]]) k.add('ball', '#dcebf9', [x, y, z], r); k.two('ball', '#2b1a22', [.05, .15, .14], [.018, .024, .012]).two('ball', '#ff9cab', [.1, .11, .125], [.022, .014, .01]); }]
  ].map(([name, stars, make]) => ({ name, stars, make }));
})();
const Hats = {
  geos: [], lift: { bunny: .02, frog: .04, chick: .03, hedgehog: .03, 'lion cub': .07, nimbus: .1 },
  mesh(h) { if (!this.geos[h]) { const k = new Animals.Kit(); HATS[h].make(k); this.geos[h] = k.done(); } return Animals.ink(this.geos[h]); },
  // Puts a hat on a mesh made by Animals.mesh, replacing any it wears. h is undefined for a bare head.
  wear(m, i, h) { if (m.userData.hat) { m.remove(m.userData.hat); m.userData.hat = null; } if (h === undefined || !HATS[h]) return m; const q = this.mesh(h), a = Animals.of(i); q.position.set(0, .43 + (this.lift[a.kind] || 0), 0); q.rotation.x = -.06; for (const c of [q, ...q.children]) c.raycast = () => {}; m.add(q); m.userData.hat = q; return m; },
  stars(S) { const sum = o => Object.values(o).reduce((a, b) => a + b, 0); return sum(S.done) + ['stacks', 'snack', 'trio'].reduce((n, m) => n + sum(S.modes[m].done), 0); },
  open(S) { const n = this.stars(S); return HATS.filter(h => h.stars <= n).length; }
};
