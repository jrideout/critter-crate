{
const $ = id => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const clampN = (v, a, b) => Math.max(a, Math.min(b, v)), SPARE = 5;
const STAR = '<path d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5 1.4-7.1-5.3-5 7.2-.9z"/>', FULL = [.6, .8, .995], COST = .07;   // the star bar: where the stars sit, and how far a wasted move sets it back

// ---------- what this browser remembers ----------
const Save = { done: {}, met: [], cur: null, sound: true, buzz: true, ...(() => { try { return JSON.parse(localStorage.getItem('critter-crate')) || {}; } catch (e) { return {}; } })() };
const keep = () => { try { localStorage.setItem('critter-crate', JSON.stringify(Save)); } catch (e) {} };
const upTo = () => { let i = 0; while (Save.done[i]) i++; return i; };
Sound.on = Save.sound !== false; App.init(Save);
const buzz = p => { if (Save.buzz) try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };

// ---------- the stage ----------
const R3 = new THREE.WebGLRenderer({ canvas: $('view'), alpha: true, antialias: true, powerPreference: 'high-performance' });
R3.shadowMap.enabled = true; R3.shadowMap.type = THREE.PCFSoftShadowMap; let ratio = Math.min(devicePixelRatio || 1, 2);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, .5, 90), pile = new THREE.Group(), land = new THREE.Group(), fx = new THREE.Group(); scene.add(pile, land, fx); Sky.init($('sky'));
const sun = new THREE.DirectionalLight('#fff6e8', 1.9); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0012; sun.shadow.normalBias = .025; sun.shadow.radius = 4; scene.add(new THREE.HemisphereLight('#ffffff', '#f6d6cc', 2.45), sun, sun.target);
const orbit = { yaw: .6, pitch: .42, dist: 14, zoom: 1, vy: 0, vp: 0, lo: -1.45, hi: 1.45, aim: null, y: 0, lift: 0 };
let W = 1, H = 1, span = 3, girth = 3, shadow = 4;
function size() { if (!Flat.cv) return; Flat.size(innerWidth, innerHeight, devicePixelRatio || 1); W = innerWidth; H = innerHeight; R3.setPixelRatio(ratio); R3.setSize(W, H, false); Sky.size(W, H); cam.aspect = W / H; cam.updateProjectionMatrix(); fit(); }
function fit() {
  const wide = Math.tan(14 * Math.PI / 180), room = mode === 'meadow' ? .9 : H < 520 ? .86 : mode === 'title' ? .62 : .78; orbit.dist = Math.max(span / (wide * room), (mode === 'play' || mode === 'meadow' ? girth : span) / (wide * W / H * .95)) + span * .4;
  Object.assign(sun.shadow.camera, { left: -shadow, right: shadow, top: shadow, bottom: -shadow, near: 1, far: 60 }); sun.shadow.camera.updateProjectionMatrix();
}
function aimCam() {
  const c = Math.cos(orbit.pitch), d = orbit.dist * orbit.zoom; cam.position.set(Math.sin(orbit.yaw) * c * d, Math.sin(orbit.pitch) * d + orbit.y, Math.cos(orbit.yaw) * c * d); cam.up.set(0, 1, 0); cam.lookAt(0, orbit.y, 0);
  cam.updateMatrixWorld(); const k = V(-.42, .75, .62).applyQuaternion(cam.quaternion).normalize(); if (mode === 'meadow') k.set(-.5, .9, .6).normalize(); sun.position.copy(k).multiplyScalar(28); sun.target.position.set(0, mode === 'meadow' ? 0 : orbit.y, 0);
  cam.setViewOffset(W, H, 0, orbit.lift * H, W, H);
}

// ---------- small animations ----------
const anims = new Set(), ease = { out: t => 1 - (1 - t) ** 3, in: t => t * t, io: t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2, back: t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, line: t => t };
function anim(ms, f, end, e = 'io') { const a = { t: 0, ms, f, end, e: ease[e], tag: null }; anims.add(a); return a; }
const later = (ms, f) => anim(ms, () => {}, f), stop = tag => { for (const a of anims) if (a.tag === tag) anims.delete(a); };
function step(dt) { for (const a of [...anims]) { if (!anims.has(a)) continue; a.t = Math.min(1, a.t + dt / a.ms); a.f(a.e(a.t)); if (a.t >= 1) { anims.delete(a); a.end && a.end(); } } }

// ---------- the crate being played ----------
let mode = 'title', G = null, animal = null, hop = 0;
const meshOf = id => G.mesh.get(id);
const home = b => V(b.x, b.y, b.z);
function clearPile() { anims.clear(); pile.clear(); fx.clear(); animal = null; }
function put(b, pop) { const m = Cubes.mesh(b, G.s.awake.has(b.id)); m.position.copy(home(b)); m.quaternion.copy(Cubes.facing(G.p, b, G.s.m)); m.userData.id = b.id; pile.add(m); G.mesh.set(b.id, m); if (pop) anim(260, t => m.scale.setScalar(Math.max(.01, t)), null, 'back'); return m; }
function setAnimal(i, scale) { const a = Animals.of(i); animal = Animals.mesh(a.i, a.golden); animal.userData.s = scale; animal.scale.setScalar(scale); pile.add(animal); }
function paintSky(i) { const s = ISLANDS[i], r = document.documentElement.style; r.setProperty('--a', s.sky[0]); r.setProperty('--b', s.sky[1]); Sky.set(s.air); }

function openLevel(i, saved) {
  clearPile(); const p = build(levelDef(i)); G = { i, p, s: p.start(), mesh: new Map(), past: [], spare: SPARE, hints: 3, over: false, more: false }; G.all = p.need(G.s);
  if (saved) { G.s = { left: new Set(saved.left), awake: new Set(saved.awake), m: saved.m }; G.spare = saved.spare; G.hints = saved.hints; G.more = !!saved.more; }
  for (const id of G.s.left) put(p.blocks[id]); setAnimal(i, .97); caps();
  span = Math.hypot(...p.size.map(n => n / 2)) * .98; girth = Math.hypot(p.size[0], p.size[2]) / 2; shadow = span + 1; Object.assign(orbit, { yaw: .62, pitch: .45, zoom: 1, vy: 0, vp: 0, aim: null, lo: -1.45, hi: 1.45, y: 0, lift: 0 }); show('play'); paintSky(Math.floor(i / 4) % 6); fit(); $('lv').textContent = 'Level ' + (i + 1); hud(); store();
  if (!calm) anim(700, t => { pile.scale.setScalar(.4 + .6 * t); pile.rotation.y = (1 - t) * -2; }, null, 'back');
  say(i === 0 && !saved ? 'Tap a cube. It flies the way its arrow points.' : '');
  const fresh = ['sleepy', 'friend', 'shy', 'dizzy'].filter(k => p.blocks.some(b => b.k === k) && !Save.met.includes(k)); if (fresh.length) meet(fresh);
}
function store() { if (!G || G.over) return; Save.cur = { i: G.i, left: [...G.s.left], awake: [...G.s.awake], m: G.s.m, spare: G.spare, hints: G.hints, more: G.more }; keep(); }
let sayT; function say(t, ms) { clearTimeout(sayT); $('say').textContent = t; if (t && ms) sayT = setTimeout(() => { $('say').textContent = ''; }, ms); }
const stars = () => { const v = 1 - Math.max(0, SPARE - G.spare) * COST - (G.more ? .35 : 0); return FULL.filter(f => v >= f).length || 1; };
function hud() {
  const need = G.p.need(G.s), v = clampN((1 - need / G.all) - Math.max(0, SPARE - G.spare) * COST - (G.more ? .35 : 0), 0, 1); $('mv').innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.500l8 4.500 8-4.500M12 12v9"/></svg>'.replace(/500/g, '5') + '<span></span>'; $('mv').lastChild.textContent = 'Moves ' + Math.max(0, need + G.spare); $('mv').classList.toggle('low', G.spare < 2);
  $('fill').style.width = v * 100 + '%'; [...$('bar').querySelectorAll('svg')].forEach((q, i) => { q.innerHTML = STAR; q.classList.toggle('on', v >= FULL[i]); q.classList.toggle('gone', stars() <= i); }); $('bar').setAttribute('aria-label', stars() + ' stars still possible');
  $('hintn').textContent = 'Hint ' + G.hints; $('hint').disabled = !G.hints; $('undo').disabled = !G.past.length;
}
// Sleepy cubes wear a nightcap where there is room above them, but never on top of an arrow.
function caps() { for (const b of G.p.blocks) { if (b.k !== 'sleepy' || b.d >> 1 !== 1) continue; const m = meshOf(b.id); if (!m) continue; const a = G.p.at.get(key(b.x, b.y + 1, b.z)), want = !G.s.awake.has(b.id) && !(a !== undefined && G.s.left.has(a)) && !G.p.core.has(key(b.x, b.y + 1, b.z)); if (want && !m.userData.cap) { const c = m.userData.cap = Animals.cap(); c.quaternion.copy(m.quaternion).invert(); c.position.set(0, .46, 0).applyQuaternion(c.quaternion); for (const q of [c, ...c.children]) q.raycast = () => {}; m.add(c); if (!calm) anim(300, t => c.scale.setScalar(Math.max(.01, t * .92)), null, 'back'); } else if (!want && m.userData.cap) { m.remove(m.userData.cap); m.userData.cap = null; } } }

// Puffs, sparks and sleepy z's: flat pictures that always face the player.
const puffs = {}; function puffMat(k) { if (puffs[k]) return puffs[k]; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.lineJoin = 'round';
  if (k === 'puff') { g.fillStyle = '#fff'; for (const [x, y, q] of [[22, 38, 15], [38, 26, 17], [44, 42, 14], [28, 24, 12]]) { g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); } } else if (k === 'z') { g.font = '700 52px Fredoka, sans-serif'; g.textAlign = 'center'; g.lineWidth = 8; g.strokeStyle = '#fff'; g.strokeText('z', 32, 46); g.fillStyle = '#7f69cc'; g.fillText('z', 32, 46); } else if (k === 'heart') { g.fillStyle = '#ff6b82'; g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(32, 56); g.bezierCurveTo(-8, 26, 14, 2, 32, 20); g.bezierCurveTo(50, 2, 72, 26, 32, 56); g.stroke(); g.fill(); } else { g.fillStyle = k === 'spark' ? '#ffffff' : '#ffce3f'; g.strokeStyle = k === 'spark' ? '#ffe08a' : '#c98425'; g.lineWidth = 3; g.beginPath(); const n = k === 'spark' ? 8 : 10; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 - Math.PI / 2, q = i % 2 ? (k === 'spark' ? 7 : 13) : 27; g.lineTo(32 + Math.cos(a) * q, 32 + Math.sin(a) * q); } g.closePath(); g.fill(); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return puffs[k] = t; }
function puff(k, at, v, s0, s1, ms, wait = 0) { if (calm || fx.children.length > 70) return; const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffMat(k), transparent: true, depthWrite: false })); q.scale.setScalar(.001); const run = () => { fx.add(q); anim(ms, t => { q.position.copy(at).addScaledVector(v, t); q.scale.setScalar(s0 + (s1 - s0) * t); q.material.opacity = t < .55 ? 1 : (1 - t) / .45; q.material.rotation = k === 'star' ? t * 3 : 0; }, () => { fx.remove(q); q.material.dispose(); }, 'out'); }; wait ? later(wait, run) : run(); }
const wild = n => V(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize().multiplyScalar(n);

// Is this shy cube's face towards the player?
function sees(b, from = cam.position) { const c = home(b); return V(...DIRS[b.d]).dot(from.clone().sub(c).normalize()) > .13; }

function tapCube(id) {
  if (!G || G.over || !G.s.left.has(id)) return; const { p, s } = G, b = p.blocks[id], before = p.copy(s), m = s.m, r = p.tap(s, id, b.k === 'shy' && sees(b)), mesh = meshOf(id); stop('hint');
  if (r.r === 'wake') { G.past.push(before); Sound.yawn(); mesh.geometry = Cubes.geo('awake'); wobble(mesh, .16); say('Good morning! Tap again to send it off.', 2600); caps(); for (let i = 0; i < 3; i++) puff('z', home(b).add(V(0, .6, 0)), V(.3 + i * .15, .7 + i * .2, 0).applyQuaternion(cam.quaternion), .2, .5, 900, i * 130); buzz(8); }
  else if (r.r === 'shy') { Sound.shy(); shiver(mesh); buzz([8, 40, 8]); say('Too shy! Spin the crate until you can’t see its face, then tap.', 3600); return; }
  else if (r.r === 'go') { G.past.push(before); Sound.go(); buzz(12); r.go.forEach((q, n) => fly(q, r.dirs[n])); if (r.go.length === 2) tieBow(r.go); caps(); for (const q of s.left) if (p.blocks[q].k === 'dizzy') spin(q, m); if (G.i === 0 && s.left.size === 15) say('Drag to spin the crate.', 3500); else if ($('say').textContent && s.left.size < 15) say(''); }
  else {
    r.go.forEach((q, n) => knock(q, r.dirs[n], r.hits[n])); G.spare -= r.r === 'bonk' ? 2 : 1; buzz(r.r === 'bonk' ? [40, 50, 40] : 30); say(r.r === 'bonk' ? 'Ouch! That one bonked the animal.' : b.k === 'friend' ? 'One of the friends is blocked.' : 'Something’s in the way.', 2200);
    if (G.spare < 0) { G.over = true; later(800, lost); }
  }
  hud(); store(); if (!s.left.size) won(); else if (r.r === 'go') { $('undo').classList.remove('nudge'); if (p.blocks.some(q => q.k === 'dizzy' && s.left.has(q.id)) && p.solve(s, 1200) === 'stuck') { say('There’s no way out from here. Undo a few moves and try another order.'); $('undo').classList.add('nudge'); } }
}
function fly(id, d) {
  const m = meshOf(id), v = V(...DIRS[d]), a = m.position.clone(); G.mesh.delete(id); m.userData.id = undefined; const far = span * 2 + 5; if (!calm) { for (let i = 0; i < 5; i++) puff('puff', a.clone().addScaledVector(v, -.2 + i * .3), wild(.45).addScaledVector(v, -.25), .3, .75 - i * .08, 520, i * 35); const w = v.clone().transformDirection(cam.matrixWorldInverse); Sky.gust(w.x * 42); trail(m, v); }
  anim(620, t => { m.position.copy(a).addScaledVector(v, t * far); const k = t < .75 ? 1 : 1 - (t - .75) * 4; m.scale.set(k * (1 - .12 * Math.sin(t * 3)), k * (1 - .12 * Math.sin(t * 3)), Math.max(.01, k * (1 + .35 * Math.sin(t * 3)))); }, () => pile.remove(m), 'in');
}
const windGeo = new THREE.ConeGeometry(.42, 1, 14, 1, true).translate(0, -.5, 0), windMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .42, depthWrite: false, side: THREE.DoubleSide });
function trail(m, v) { const w = new THREE.Mesh(windGeo, windMat); w.quaternion.setFromUnitVectors(V(0, 1, 0), v); fx.add(w); anim(600, t => { w.position.copy(m.position).addScaledVector(v, -.3); w.scale.set(1 - t * .5, .3 + t * 4.5, 1 - t * .5); }, () => fx.remove(w)); }
function tieBow(ids) { const b = Animals.bow(), [p, q] = ids.map(i => G.p.blocks[i]).map(home), ms = [...pile.children].filter(m => m.position.equals(p) || m.position.equals(q)); fx.add(b); anim(620, t => { if (ms.length === 2) b.position.copy(ms[0].position).add(ms[1].position).multiplyScalar(.5); b.position.addScaledVector(V(0, 0, 1).applyQuaternion(cam.quaternion), .6); b.quaternion.copy(cam.quaternion); b.scale.setScalar(1.3 * (t < .75 ? 1 : (1 - t) * 4)); }, () => fx.remove(b)); }
function knock(id, d, hit) {
  const m = meshOf(id), v = V(...DIRS[d]), a = home(G.p.blocks[id]), other = hit && hit.id !== undefined ? meshOf(hit.id) : null, go = hit ? hit.gap + (hit.animal ? .12 : .06) : .3, o = other && home(G.p.blocks[hit.id]);
  anim(90 + go * 45, t => m.position.copy(a).addScaledVector(v, go * t), () => {
    if (hit && hit.animal) { Sound.bonk(); hop = 1; } else Sound.bump(); const at = a.clone().addScaledVector(v, go + .5); if (hit) for (let i = 0; i < 6; i++) puff(i % 3 === 2 ? 'puff' : i % 3 ? 'spark' : 'star', at, wild(1), .22, .42, 520); const faces = [m, other].filter(q => q && q.geometry === Cubes.geo('plain')); for (const q of faces) q.geometry = Cubes.geo('ouch'); later(650, () => { for (const q of faces) q.geometry = Cubes.geo('plain'); });
    anim(330, t => { m.position.copy(a).addScaledVector(v, go * (1 - t)); const q = Math.sin(t * 9) * (1 - t) * .16; m.scale.set(1 + q, 1 + q, 1 - q * 1.6); if (other && other.userData.id !== undefined) other.position.copy(o).addScaledVector(v, Math.sin(t * Math.PI) * .09 * (1 - t)); }, () => { m.position.copy(a); m.scale.setScalar(1); if (other && other.userData.id !== undefined) other.position.copy(o); }, 'out');
  }, 'in');
}
function wobble(m, k) { anim(420, t => { const q = Math.sin(t * 14) * (1 - t) * k; m.scale.set(1 + q, 1 - q, 1 + q); }, () => m.scale.setScalar(1), 'line'); }
function shiver(m) { const a = m.position.clone(), r = V(1, 0, 0).applyQuaternion(cam.quaternion); anim(420, t => m.position.copy(a).addScaledVector(r, Math.sin(t * 34) * .05 * (1 - t)), () => m.position.copy(a), 'line'); }
function spin(id, m0) { const b = G.p.blocks[id], m = meshOf(id), a = Cubes.facing(G.p, b, m0), z = Cubes.facing(G.p, b, m0 + 1); stop('spin' + id); anim(300, t => m.quaternion.slerpQuaternions(a, z, Math.min(t, 1)), () => m.quaternion.copy(z), 'io').tag = 'spin' + id; }
function undo() {
  if (!G || G.over || !G.past.length) return; const s = G.past.pop(), was = G.s; G.s = s; for (const a of [...anims]) { anims.delete(a); a.f(1); a.end && a.end(); } anims.clear(); Sound.undo();   // finish what is moving, then step back
  for (const id of s.left) { const b = G.p.blocks[id], m = meshOf(id); if (!m) put(b, true); else { m.geometry = Cubes.geo(Cubes.look(b, s.awake.has(id))); if (b.k === 'dizzy' && was.m !== s.m) m.quaternion.copy(Cubes.facing(G.p, b, s.m)); m.position.copy(home(b)); m.scale.setScalar(1); } }
  caps(); $('undo').classList.remove('nudge'); say(''); hud(); store();
}

// ---------- hints: find a cube that keeps the crate solvable, and turn the crate so it can be seen ----------
const ray = new THREE.Raycaster();
function firstHit(from, to) { ray.set(from, to.clone().sub(from).normalize()); const h = ray.intersectObjects(pile.children, false).find(q => q.object.userData.id !== undefined || q.object === animal); return h && h.object.userData.id; }
function viewFor(id) {                                                // the nearest angle from which this cube can be tapped
  const b = G.p.blocks[id], c = home(b), d = orbit.dist; let best = null; pile.updateMatrixWorld(true);
  for (let p = -1.4; p <= 1.41; p += .2) for (let y = 0; y < 6.28; y += .2618) {
    const from = V(Math.sin(y) * Math.cos(p) * d, Math.sin(p) * d, Math.cos(y) * Math.cos(p) * d); if (b.k === 'shy' && sees(b, from)) continue;
    let dy = (y - orbit.yaw) % 6.2832; if (dy > Math.PI) dy -= 6.2832; if (dy < -Math.PI) dy += 6.2832; const cost = Math.abs(dy) + Math.abs(p - orbit.pitch) * 1.2; if (best && cost >= best.cost) continue;
    if (firstHit(from, c.clone().add(V(.011, .013, .007))) === id) best = { yaw: orbit.yaw + dy, pitch: p, cost };
  }
  return best;
}
function hint() {
  if (!G || G.over || !G.hints) return; let r = G.p.solve(G.s, 4000); if (r === 'stuck') { say('There’s no way out from here. Undo a few moves first.', 3500); $('undo').classList.add('nudge'); return; } if (!r) r = G.p.moves(G.s); if (!r.length) return;
  let id = r[0], v = viewFor(id); if (!v && G.p.blocks[id].k === 'friend') { id = G.p.blocks[id].mate; v = viewFor(id); } if (v && v.cost > .15) Object.assign(orbit, { aim: v, vy: 0, vp: 0 }); G.hints--; hud(); store(); const m = meshOf(id); say('Try this one.', 2600);
  stop('hint'); const a = anim(2600, t => m.scale.setScalar(1 + .13 * Math.abs(Math.sin(t * 16))), () => m.scale.setScalar(1), 'line'); a.tag = 'hint';
}

// ---------- winning and losing ----------
const bits = new THREE.InstancedMesh(new THREE.PlaneGeometry(.16, .24), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 110); bits.frustumCulled = false; bits.visible = false; scene.add(bits); let party = null;
function confetti(k) { const col = ['#f67f66', '#fbd25c', '#7fd8b1', '#a996e6', '#79c3ee', '#f7a8c9']; party = Array.from({ length: 110 }, (_, i) => { bits.setColorAt(i, new THREE.Color(col[i % 6])); const a = Math.random() * 6.28, u = Math.random(); return { p: V(), v: V(Math.cos(a) * (1 + u * 3), 3 + Math.random() * 5, Math.sin(a) * (1 + u * 3)).multiplyScalar(k), r: Math.random() * 6, w: 3 + Math.random() * 6 }; }); bits.instanceColor.needsUpdate = true; bits.scale.setScalar(1); bits.visible = true; bits.userData.k = k; }
function won() {
  G.over = true; const n = stars(), i = G.i, a = Animals.of(i); Save.done[i] = Math.max(Save.done[i] || 0, n); Save.cur = null; keep(); say(''); const got = App.stamp('crate');
  later(420, () => {
    show('won'); Sound.win(); hop = 1; buzz([20, 60, 20, 60, 40]); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; puff(i % 3 ? 'puff' : 'star', V(), V(Math.cos(a) * 2.3, Math.sin(a) * 2.3, 0).applyQuaternion(cam.quaternion), .5, 1.3, 1000, 60); } const s0 = animal.scale.x, s1 = 2.7, d0 = span; animal.userData.s = s1; if (!calm) confetti(.62); Object.assign(orbit, { aim: { yaw: orbit.yaw, pitch: .12 }, vy: 0, vp: 0, zoom: 1 });
    anim(700, t => { animal.userData.s = s0 + (s1 - s0) * t; span = d0 + (2.5 - d0) * t; orbit.lift = .1 * t; fit(); }, null, 'back');
    $('an').textContent = (a.golden ? 'Golden ' : '') + a.name + ' the ' + a.what; $('al').textContent = a.line; $('stars').innerHTML = [0, 1, 2].map(q => `<svg viewBox="0 0 24 24" class="${q < n ? '' : 'off'}">${STAR}</svg>`).join(''); $('stars').setAttribute('aria-label', n + ' of 3 stars'); $('sl').textContent = n === 3 ? 'Not a single bump!' : 'Three stars take no bumps at all.';
    $('got').replaceChildren(...got.map(t => { const q = document.createElement('p'); q.textContent = t; return q; })); $('next').focus({ preventScroll: true });
  });
}
function lost() { Sound.lose(); const btns = [['Retry', () => openLevel(G.i), 'coral']]; if (!G.more) btns.unshift(['Keep going', () => { G.more = true; G.over = false; G.spare = 3; hud(); store(); }]); modal('Out of moves', G.more ? '<p>Too many bumps. Fresh start?</p>' : '<p>Too many bumps. Start over, or keep going with a few extra moves for one star.</p>', btns); }

// ---------- pop-up cards ----------
let scenePic = null;
function modal(title, html, btns) { scenePic = null; $('veil').className = ''; $('vh').textContent = title; $('vb').innerHTML = html; $('vr').replaceChildren(...btns.map(([t, f, go]) => { const b = document.createElement('button'); b.textContent = t; if (go) b.className = go === true ? 'sun' : go; b.onclick = () => { $('veil').hidden = true; Sound.tick(); f && f(); }; return b; })); $('veil').hidden = false; $('vr').lastChild.focus({ preventScroll: true }); }
let small; const pics = new Map();
function shot(k, make, yaw = .5, pitch = .3) {                        // a little portrait of a cube or an animal, kept as a canvas
  if (pics.has(k)) return pics.get(k); if (!small) { const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setSize(208, 208, false); const s = new THREE.Scene(), l = new THREE.DirectionalLight('#fff6e8', 2.3), c = new THREE.PerspectiveCamera(24, 1, .1, 20); l.position.set(-1, 2, 3); s.add(new THREE.HemisphereLight('#ffffff', '#f6d6cc', 2.45), l); small = { r, s, c }; }
  const { r, s, c } = small, m = make(); s.add(m); c.position.set(Math.sin(yaw) * Math.cos(pitch) * 3.7, Math.sin(pitch) * 3.7, Math.cos(yaw) * Math.cos(pitch) * 3.7); c.lookAt(0, 0, 0); r.render(s, c); const u = document.createElement('canvas'); u.width = u.height = 208; u.getContext('2d').drawImage(r.domElement, 0, 0); s.remove(m); pics.set(k, u); return u;
}
const pic = (...a) => { const c = shot(...a); return c.url = c.url || c.toDataURL(); };
const cubePic = k => pic(k, () => { const m = new THREE.Mesh(Cubes.geo(k === 'friend' ? 'friend0' : k), Cubes.mat); return m; }, .62, .42), animalPic = i => { const a = Animals.of(i); return pic('a' + a.i + a.golden, () => Animals.mesh(a.i, a.golden), .25, .1); };
Object.assign(App, { calm, keep, buzz, play, head: i => shot('h' + i, () => { const m = Animals.head(i); m.position.set(0, -.36, 0); m.scale.setScalar(1.7); return m; }, .06, .05), body: i => shot('b' + i, () => Animals.mesh(i), .2, .1),
  ask: (title, text, btns) => modal(title, `<p>${text}</p>`, btns),
  card(m, level, n, line, out) { Sound.win(); const drop = m === 'drop'; modal(drop ? 'Score ' + level : 'Level ' + (level + 1) + ' done!', `<div class="st" role="img" aria-label="${n} of 3 stars">${[0, 1, 2].map(q => `<svg viewBox="0 0 24 24" class="${q < n ? '' : 'off'}">${STAR}</svg>`).join('')}</div><p>${line}</p>${out.map(t => `<p class="got">${t}</p>`).join('')}`, [['Games', () => leave(picker)], [drop ? 'Play again' : 'Next level', () => leave(() => play(m, drop ? 0 : level + 1)), 'leaf']]); } });
function meet(ks) { const k = ks.shift(); Save.met.push(k); keep(); modal(LOOK[k].name, `<img alt="" src="${cubePic(k)}"><p>${LOOK[k].rule}</p>`, [['Got it', () => ks.length && meet(ks), true]]); }
function guide() { modal('The cubes', ['plain', ...['sleepy', 'friend', 'shy', 'dizzy'].filter(k => Save.met.includes(k))].map(k => `<div class="cu"><img alt="" src="${cubePic(k)}"><div><b>${LOOK[k].name}</b>${LOOK[k].rule}</div></div>`).join('') + '<p>A bump wastes a move. Bonking the animal wastes two.</p>', [['Got it', null, true]]); }
function menu(title, items) { modal(title, '', [['Close', null, true]]); $('vb').replaceChildren(...items.map(([t, f, c]) => { const b = document.createElement('button'); b.textContent = t; b.className = 'wide ' + (c || ''); b.onclick = () => { $('veil').hidden = true; Sound.tick(); f(); }; return b; })); }
function pause() { menu('Paused', [['How the cubes work', guide], ['Restart level', () => openLevel(G.i), 'bark'], ['Rescue map', map], ['All games', picker]]); $('vr').lastChild.textContent = 'Resume'; }
function settings() { const flip = k => () => { Save[k] = !Save[k]; if (k === 'sound') { Sound.on = Save.sound; Sound.wake(); Sound.tick(); } else buzz(25); keep(); settings(); }; menu('Settings', [['Sound: ' + (Save.sound ? 'on' : 'off'), flip('sound')], ...(navigator.vibrate && matchMedia('(pointer:coarse)').matches ? [['Vibration: ' + (Save.buzz ? 'on' : 'off'), flip('buzz')]] : []), ...(Phone.can ? [['Add to your home screen', () => Phone.card()]] : [])]); if (IPHONE && Save.sound) { const p = document.createElement('p'); p.className = 'fine'; p.textContent = 'No sound? Check Silent Mode.'; $('vb').firstChild.after(p); } }
const IPHONE = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

// ---------- screens ----------
function show(s) { mode = s; document.body.dataset.s = s; pile.visible = s !== 'meadow' && s !== 'map'; if (s !== 'mini') Flat.close(); if (s !== 'meadow') land.clear(); land.visible = s === 'meadow'; if (s !== 'won') { bits.visible = false; party = null; } }
function title() {
  clearPile(); G = null; paintSky(0); Sky.set('petals'); document.documentElement.style.setProperty('--a', '#fdeadb'); document.documentElement.style.setProperty('--b', '#f8bdb2'); show('title'); let n = 0; const R = rng(3), kinds = ['plain', 'shy', 'sleepy', 'plain', 'friend', 'plain', 'shy', 'plain', 'sleepy', 'plain'];
  for (let y = 1; y >= -1; y--) for (let z = 1; z >= -1; z--) for (let x = -1; x <= 1; x++) { if (x >= 0 && y >= 0 && z >= 0) continue; const k = kinds[n++ % 10], b = { x, y, z, k, tie: 0, d: Math.floor(R() * 6) }, m = new THREE.Mesh(Cubes.geo(Cubes.look(b)), Cubes.mat); if (R() < .3) b.d = z === 1 ? 4 : x === 1 ? 0 : 2; m.quaternion.copy(Cubes.turn(b.d)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; pile.add(m); }
  setAnimal(clampN(upTo() - 1, 0, LEVELS.length - 1), 1.75); Object.assign(animal.userData, { x: .42, y: .36, z: .42 }); span = 2.6; shadow = 3.6; Object.assign(orbit, { yaw: .78, pitch: .5, zoom: 1, vy: 0, vp: 0, aim: null, y: 0, lift: -.03, lo: -.2, hi: 1.2 }); pile.scale.setScalar(1); pile.rotation.y = 0; fit();
}
const TREE = (x, y, s, c = '#6fbb74') => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-4 0h8v-26h-8z" fill="#8a6246"/><g fill="${c}" stroke="#4d7d4c" stroke-width="2.5"><circle cx="-13" cy="-34" r="14"/><circle cx="13" cy="-33" r="13"/><circle cy="-48" r="18"/></g></g>`, LOCK = '<svg class="lock" viewBox="0 0 24 24"><path d="M8 11V8a4 4 0 018 0v3"/><rect x="5" y="11" width="14" height="9" rx="2.5"/></svg>', FLAG = '<svg class="flag" viewBox="0 0 30 40"><path d="M6 38V4" stroke="#8a6246" stroke-width="4"/><path d="M6 4l20 7-20 8z" fill="#ff8a5c" stroke="#b5502f" stroke-width="2"/></svg>';
function map() {
  clearPile(); show('map'); paintSky(1); const at = upTo(), total = Math.max(LEVELS.length, at + 1), gap = 112, groups = Math.ceil(total / 4), band = 4 * gap + 190, X = i => 50 + 25 * Math.sin(i * 1.15), Y = i => Math.floor(i / 4) * band + 118 + (i % 4) * gap, T = $('map'), tint = ['#a8d98c', '#9fd8a0', '#b6d594', '#d3d987', '#94d6a8', '#8fb7a4']; let h = '';
  for (let g = 0; g < groups; g++) { const f = g % 2 ? 'translate(360 0) scale(-1 1)' : ''; h += `<div class="isle" style="top:${g * band}px;height:${band}px"><svg viewBox="0 0 360 ${band}" preserveAspectRatio="none"><g transform="${f}"><path d="M20 90V500Q60 545 96 548 Q130 596 176 566 Q216 604 262 556 Q318 548 342 496V110Z" fill="#b48a66" stroke="#7d5a40" stroke-width="3"/><path d="M34 512Q80 530 104 528T180 544T256 534T330 500" fill="none" stroke="#96704f" stroke-width="9" stroke-linecap="round"/><path d="M22 120Q14 40 88 44Q130 16 190 34Q262 14 304 52Q352 70 342 150Q352 260 338 330Q352 430 334 494Q300 534 232 514Q180 540 122 514Q50 530 24 484Q8 420 24 330Q10 230 22 120Z" fill="${tint[g % 6]}" stroke="#5f8f52" stroke-width="3"/><path d="M60 130Q90 80 160 84M210 470Q270 480 296 440" stroke="#ffffff55" stroke-width="12" stroke-linecap="round" fill="none"/>${TREE(58, 128, 1)}${TREE(305, 208, 1.15, '#7cc57c')}${TREE(52, 372, .9, g % 3 === 2 ? '#f5a9c0' : '#7cc57c')}${TREE(300, 470, .85)}<g fill="#fff">${[[290, 110], [70, 230], [308, 320], [92, 470], [250, 60]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5"/><circle cx="${x + 9}" cy="${y + 5}" r="4" fill="#ffd75e"/>`).join('')}</g></g>${g < groups - 1 ? `<g stroke="#7d5a40" stroke-width="3" fill="#c79a6d">${[0, 1, 2, 3, 4, 5, 6].map(q => `<rect x="156" y="${522 + q * 17}" width="48" height="13" rx="4"/>`).join('')}</g>` : ''}</svg><b class="pill">${ISLANDS[g % 6].name}</b></div>`; }
  h += `<svg class="path" viewBox="0 0 100 ${groups * band}" preserveAspectRatio="none">${Array.from({ length: groups }, (_, g) => `<path vector-effect="non-scaling-stroke" d="M${[0, 1, 2, 3].map(q => g * 4 + q).filter(i => i < total).map(i => X(i) + ' ' + Y(i)).join('L')}"/>`).join('')}</svg>`;
  for (let i = 0; i < total; i++) { const d = Save.done[i]; h += `<button class="stop ${d ? 'has' : i === at ? 'now' : 'off'}" data-i="${i}" style="left:${X(i)}%;top:${Y(i)}px" ${i > at ? 'disabled' : ''} aria-label="Level ${i + 1}${d ? ', ' + d + ' of 3 stars' : i > at ? ', locked' : ''}">${i + 1}${d ? `<img alt="" src="${animalPic(i)}"><span>${[0, 1, 2].map(q => `<svg viewBox="0 0 24 24" class="${q < d ? '' : 'dim'}">${STAR}</svg>`).join('')}</span>` : i === at ? FLAG : LOCK}</button>`; }
  T.innerHTML = `<div id="trail" style="height:${groups * band}px">${h}</div>`; T.scrollTop = Y(at) - T.clientHeight / 2; $('mapn').textContent = at ? at + ' rescued' : 'Rescue map';
}
function start(i) { Save.cur && Save.cur.i === i && Save.cur.left.length ? openLevel(i, Save.cur) : openLevel(i); }
let folk = [], near = null;
function meadow() {
  clearPile(); G = null; show('meadow'); paintSky(1); Sky.set('clouds'); const n = App.isles(), q = Meadow.build(land, Save, n); folk = q.folk; $('count').textContent = q.count + ' / ' + (LEVELS.length + 1); girth = q.R + .35; span = (q.high - q.low) / 2; shadow = q.R + 3 + n * 2;
  Object.assign(orbit, { yaw: .12, pitch: .42, zoom: 1, vy: 0, vp: 0, aim: null, lo: .15, hi: 1.15, y: (q.high + q.low) / 2 / .91, lift: 0 }); fit(); near = null; bio();
}
function bio() {                                                      // the card under the meadow: who you tapped, or what grows next
  const box = $('bio'), p = (t, tag = 'span') => { const e = document.createElement(tag); e.textContent = t; return e; }, u = near && near.userData; $('feed').hidden = !(u && u.a >= 0 && Save.hearts); $('feed').textContent = 'Give a heart (' + Save.hearts + ')';
  if (!u) { const goal = ISLES[App.isles()]; box.replaceChildren(p(goal ? 'Cloud fluff ' + Save.fluff + ' of ' + goal : 'Every island is home', 'b'), p(goal ? 'Win games to lift a new island into the meadow.' : 'Tap anyone to say hello.')); return; }
  if (u.a === -1) return box.replaceChildren(p('Someone’s still waiting to be rescued.')); if (u.a === -2) return box.replaceChildren(p(u.name[0].toUpperCase() + u.name.slice(1), 'b'), p('Unpacked from a lost suitcase.'));
  const a = Animals.of(u.a), f = Save.fed[u.a] || 0; box.replaceChildren(p((u.gold ? 'Golden ' : '') + a.name + (u.kin ? '’s family' : ' the ' + a.what), 'b'), p(u.kin ? 'Reunited in Critter Stacks.' : f >= 3 ? 'Best friends! ' + a.line : f ? 'Fed ' + f + (f > 1 ? ' times. ' : ' time. ') + a.line : a.line));
}
function greet(m) { near = m; const u = m.userData; if (u.a === -1) Sound.shy(); else if (u.a === -2) Sound.tick(); else { Sound.squeak(); u.hop = 1; } bio(); }
function feed() { if (!near || !Save.hearts) return; const u = near.userData; Save.hearts--; Save.fed[u.a] = (Save.fed[u.a] || 0) + 1; keep(); u.hop = 1; Sound.eat(); buzz([10, 40, 10]); for (let i = 0; i < 6; i++) puff('heart', near.position.clone().add(V((i - 2.5) * .15, .5, .3)), V((i - 2.5) * .25, 1 + Math.random(), 0), .25, .5, 1000, i * 70); if (Save.fed[u.a] === 3 && !u.kin) { const b = Animals.bow(); b.scale.setScalar(.62); b.position.set(.17, .43, .12); b.raycast = () => {}; near.add(b); } bio(); }

// ---------- the five games ----------
const LOOKS = { stacks: ['#e6f6ff', '#a9d6ee', 'clouds'], snack: ['#fff1e0', '#f9c9b4', 'petals'], trio: ['#fbf0dc', '#e9cfa8', 'leaves'], drop: ['#dff3ff', '#9fcdeb', 'clouds'] }, tint = (a, b) => { const q = document.documentElement.style; q.setProperty('--a', a); q.setProperty('--b', b); };
function play(m, level) { if (m === 'crate') return openLevel(level); clearPile(); G = null; clearTimeout(App.sayT); $('msay').textContent = ''; App.tip = false; show('mini'); tint(...LOOKS[m]); Sky.set(LOOKS[m][2]); Flat.open(m, level); }
function enter(m) { if (m === 'crate') return Save.cur && Save.cur.left.length ? openLevel(Save.cur.i, Save.cur) : upTo() ? map() : openLevel(0); play(m, m === 'drop' ? 0 : App.next(m)); }
function mpause() {
  const m = Flat.mode, id = m.id, i = m.level; menu('Paused', [[id === 'drop' ? 'Start again' : 'Restart level', () => play(id, i), 'bark'], ...(id === 'drop' ? [] : [['Choose a level', () => levels(id)]]), ['All games', picker]]); $('vr').lastChild.textContent = 'Resume';
}
function levels(id) {
  const q = Save.modes[id].done, top = App.next(id); modal('Choose a level', '<div id="levels"></div>', [['Back', mpause]]); for (let i = 0; i <= Math.max(top, 19); i++) { const b = document.createElement('button'), s = document.createElement('small'); s.textContent = q[i] ? '★'.repeat(q[i]) : i === top ? 'next' : '\u00a0'; b.append(i + 1, s); b.disabled = !q[i] && i !== top; if (i === top) b.className = 'sun'; b.onclick = () => { $('veil').hidden = true; Sound.tick(); play(id, i); }; $('levels').append(b); }
}
const PAW = '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="16" rx="5.6" ry="4.6"/><ellipse cx="5" cy="10.5" rx="2.2" ry="2.9"/><ellipse cx="19" cy="10.5" rx="2.2" ry="2.9"/><ellipse cx="9.2" cy="6" rx="2.2" ry="3"/><ellipse cx="14.8" cy="6" rx="2.2" ry="3"/></svg>';
function art(m, c) {                                                  // the picture on each game's card
  const g = c.getContext('2d'), W = c.width, H = c.height, sky = g.createLinearGradient(0, 0, 0, H), im = (q, x, y, s) => g.drawImage(q, x - s / 2, y - s / 2, s, s); sky.addColorStop(0, { crate: '#c9ecdf', stacks: '#cfe9fb', snack: '#ffe3d6', trio: '#fbe6bd', drop: '#cfeafa' }[m]); sky.addColorStop(1, '#fffaf0'); g.fillStyle = sky; g.fillRect(0, 0, W, H); g.lineCap = g.lineJoin = 'round';
  const hill = col => { g.fillStyle = col; g.beginPath(); g.ellipse(W / 2, H * 1.12, W * .62, H * .42, 0, 0, 7); g.fill(); };
  if (m === 'crate') { hill('#9ad67f'); im(shot('sleepy', () => new THREE.Mesh(Cubes.geo('sleepy'), Cubes.mat), .62, .42), W * .3, H * .6, H * .85); im(shot('shy', () => new THREE.Mesh(Cubes.geo('shy'), Cubes.mat), .62, .42), W * .7, H * .62, H * .85); im(App.body(clampN(upTo() - 1, 0, 23)), W * .5, H * .5, H * .92); }
  if (m === 'stacks') { const hex = (x, y, r, col, edge) => { g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(x + Math.cos(i * Math.PI / 3 + Math.PI / 6) * r, y + Math.sin(i * Math.PI / 3 + Math.PI / 6) * r * .62); g.closePath(); g.fillStyle = col; g.fill(); g.lineWidth = 3; g.strokeStyle = edge; g.stroke(); }; [[.24, .8, 4, 0, '#ffb27a', '#b5653a'], [.76, .8, 5, 1, '#9db8e8', '#4f69a0'], [.5, .92, 7, 5, '#fbdfe6', '#c07f92']].forEach(([x, y, n, who, col, e]) => { for (let i = 0; i < n; i++) hex(W * x, H * y - i * H * .075, H * .27, col, e); im(App.head(who), W * x, H * y - (n - 1) * H * .075 - H * .06, H * .42); }); }
  if (m === 'snack') { g.lineWidth = 6; g.strokeStyle = '#b07a4c'; g.beginPath(); g.moveTo(W * .3, 0); g.quadraticCurveTo(W * .4, H * .2, W * .42, H * .34); g.moveTo(W * .56, 0); g.lineTo(W * .43, H * .34); g.stroke(); const b = H * .15; g.fillStyle = '#ff9db0'; g.beginPath(); g.arc(W * .42, H * .44, b, 0, 7); g.fill(); g.lineWidth = 4; g.strokeStyle = '#8a4a5a'; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); for (let i = 0; i < 26; i++) g.lineTo(W * .42 + Math.cos(i * .5) * i * b / 32, H * .44 + Math.sin(i * .5) * i * b / 32); g.stroke(); im(App.body(3), W * .68, H * .66, H * .82); }
  if (m === 'trio') { g.fillStyle = '#a8693f'; g.strokeStyle = '#6a4331'; g.lineWidth = 4; g.beginPath(); g.roundRect(W * .1, H * .5, W * .8, H * .4, 12); g.fill(); g.stroke(); g.fillStyle = '#7b4a2f'; g.beginPath(); g.roundRect(W * .15, H * .56, W * .7, H * .27, 8); g.fill(); LUG_ART(g, W, H); }
  if (m === 'drop') { g.fillStyle = '#e8c394'; g.strokeStyle = '#6a4331'; g.lineWidth = 5; g.beginPath(); g.roundRect(W * .16, H * .34, W * .68, H * .62, 8); g.fill(); g.stroke(); im(App.head(1), W * .33, H * .74, H * .56); im(App.head(0), W * .54, H * .77, H * .5); im(App.head(5), W * .72, H * .78, H * .42); im(App.head(6), W * .5, H * .22, H * .36); }
}
function LUG_ART(g, W, H) { [0, 0, 0].forEach((_, i) => { const x = W * (.3 + i * .2), y = H * (.5 - (i === 1 ? .2 : .06)), s = H * .42; g.save(); g.translate(x, y); g.rotate((i - 1) * .16); g.drawImage(Modes.trio.tile('teddy', false), -s / 2, -s * .54, s, s * 1.08); g.restore(); }); }
function picker() {
  clearPile(); G = null; show('modes'); tint('#fff6e6', '#f6d9b4'); Sky.set('petals'); const day = App.today(), n = day.won.length;
  $('stamps').innerHTML = [0, 1, 2, 3, 4].map(i => i < n ? `<span class="on">${PAW}</span>` : `<span>+${DAILY[i]}</span>`).join(''); $('stamps').setAttribute('role', 'img'); $('stamps').setAttribute('aria-label', n + ' of 5 daily stamps'); $('stampt').textContent = n === 5 ? 'All five stamped! New bonuses tomorrow.' : n ? `Win ${5 - n} more today to open the Lost Luggage chest.` : 'Win each game once today for bonus fluff and a Lost Luggage chest.';
  $('cards').replaceChildren(...MODES.map(([id, name, what]) => { const b = document.createElement('button'), c = document.createElement('canvas'), s = document.createElement('small'), tag = document.createElement('em'); c.width = 310; c.height = id === 'drop' ? 148 : 200; art(id, c); s.textContent = what; b.append(c, name, s); const at = id === 'crate' ? (Save.cur ? Save.cur.i : upTo()) : id === 'drop' ? 0 : App.next(id); s.textContent = id === 'drop' ? (App.best() ? 'Best ' + App.best() : what) : at ? 'Level ' + (at + 1) : what; if (!day.won.includes(id)) { tag.textContent = '+' + DAILY[n] + ' fluff'; b.append(tag); } b.onclick = () => { Sound.wake(); Sound.tick(); enter(id); }; return b; })); $('picker').scrollTop = 0;
}

// ---------- between games: the chest, the ending, the home screen card. Never during play ----------
function leave(go) {
  const d = App.today(), on = () => leave(go); if (d.chest) { d.chest = false; keep(); return chest(on); } if (Save.done[24] && !Save.ended) { Save.ended = true; keep(); return comic(ENDING, on); } if (Phone.can && !Save.app) return Phone.card(go); go();
}
function chest(go) { const i = Save.keeps.length, k = KEEPS[i]; if (k) Save.keeps.push(i); else Save.fluff += 25; keep(); Sound.win(); modal('Lost Luggage', `<canvas class="scene" width="620" height="420"></canvas><p class="got2">${k ? k[0] : '+25 cloud fluff'}</p><p>${k ? k[1] : 'Packed to the brim with fluff.'}</p>`, [['Lovely', go, 'leaf']]); film((g, t) => {
  const q = g.createRadialGradient(310, 230, 10, 310, 230, 330); q.addColorStop(0, '#fff3b8'); q.addColorStop(.5, '#e5a07a'); q.addColorStop(1, '#8a5564'); g.fillStyle = q; g.fillRect(0, 0, 620, 420); g.save(); g.translate(310, 250); g.rotate(t * .1); g.fillStyle = '#fff6c455'; for (let i = 0; i < 10; i++) { g.rotate(Math.PI / 5); g.beginPath(); g.moveTo(0, 0); g.lineTo(-40, -420); g.lineTo(40, -420); g.fill(); } g.restore();
  g.lineWidth = 6; g.strokeStyle = '#54301f'; g.fillStyle = '#8a5230'; g.beginPath(); g.roundRect(150, 130, 320, 150, 18); g.fill(); g.stroke(); g.fillStyle = '#6d3f26'; g.beginPath(); g.roundRect(172, 150, 276, 120, 10); g.fill(); if (k) { const y = 168 + Math.sin(t * 2) * 8; keepsake(g, i, 310, y); } g.fillStyle = '#a8693f'; g.beginPath(); g.roundRect(135, 262, 350, 120, 18); g.fill(); g.stroke(); g.fillStyle = '#e8b95a'; for (const x of [200, 390]) { g.beginPath(); g.roundRect(x, 250, 30, 36, 6); g.fill(); g.stroke(); } for (let i = 0; i < 14; i++) { const p = (t * .25 + i * .618) % 1; Flat.star(g, 310 + Math.cos(i * 2.4) * p * 290, 240 + Math.sin(i * 2.4) * p * 200, 9 * (1 - p) + 2); }
}); }
// The twelve keepsakes, drawn simply.
function keepsake(g, i, x, y) {
  g.save(); g.translate(x, y); g.scale(1.25, 1.25); g.lineWidth = 4; g.strokeStyle = '#5b3129'; g.lineJoin = g.lineCap = 'round'; const f = (c, d) => { g.fillStyle = c; g.beginPath(); d(); g.fill(); g.stroke(); }, box = (c, a, b, w, h, r = 6) => f(c, () => g.roundRect(a, b, w, h, r)), dot = (c, a, b, r, q = r) => f(c, () => g.ellipse(a, b, r, q, 0, 0, 7)), line = (c, w, ...p) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); p.forEach(([a, b]) => g.lineTo(a, b)); g.stroke(); g.strokeStyle = '#5b3129'; g.lineWidth = 4; };
  [() => { box('#f6a6c4', -42, -12, 84, 50); box('#fbd3e2', -42, -30, 84, 18); dot('#fff4e4', 0, -40, 9, 13); dot('#ffcf45', 50, 12, 7); }, () => { box('#e5494f', -26, -14, 48, 50, 20); dot('#e5494f', 30, 8, 12, 16); box('#fff4e4', -30, 30, 56, 14); }, () => { box('#fbe9c2', -46, -32, 92, 68); line('#d9684f', 4, [-32, 18], [-10, -8], [14, 12], [34, -16]); dot('#9aa6b8', 34, -16, 6); }, () => { g.rotate(-.5); box('#c98d4c', -46, -12, 50, 24); box('#e8b95a', 0, -16, 46, 32); }, () => { box('#dff0fb', -28, -26, 56, 64, 16); box('#b27a4c', -22, -40, 44, 14); Flat.star(g, -8, 6, 9); Flat.star(g, 11, 20, 7); }, () => { box('#fffaf0', -46, -28, 92, 60); line('#b98f6b', 4, [-44, -24], [0, 8], [44, -24]); dot('#e5494f', 0, 8, 9); },
    () => { dot('#e8b95a', 0, 0, 36); Flat.star(g, 0, 0, 18, '#fff4e4', '#a8693f'); }, () => { box('#e5494f', -46, -14, 92, 24, 12); box('#e5494f', 10, 0, 24, 48); line('#fff4e4', 5, [-28, -10], [-28, 6]); line('#fff4e4', 5, [0, -10], [0, 6]); }, () => { box('#fffaf0', -34, -42, 68, 84); dot('#ff9db0', 0, -14, 16); line('#cbb294', 4, [-20, 14], [20, 14]); line('#cbb294', 4, [-20, 27], [12, 27]); }, () => { f('#fffaf0', () => { g.moveTo(-48, 4); g.lineTo(48, 4); g.lineTo(28, 34); g.lineTo(-28, 34); g.closePath(); }); f('#dcecf7', () => { g.moveTo(0, -38); g.lineTo(26, 4); g.lineTo(-26, 4); g.closePath(); }); }, () => { f('#ffe48a', () => { g.arc(0, 0, 34, .9, 5.4); g.arc(16, -4, 26, 5, 1.3, true); g.closePath(); }); }, () => { box('#fffaf0', -44, -40, 88, 82); box('#a9d6ee', -34, -30, 68, 50); dot('#ffffff', 14, -10, 15, 10); dot('#f08a43', -14, 8, 8); }][i](); g.restore();
}

// ---------- the story ----------
function film(f) { const c = $('vb').querySelector('.scene'); scenePic = { g: c.getContext('2d'), f, t: 0 }; }
const back = (g, a, b) => { const q = g.createLinearGradient(0, 0, 0, 420); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, 620, 420); }, stamp = (g, k, x, y, s, r = 0) => { const q = Sky.art[k]; g.save(); g.translate(x, y); g.rotate(r); g.scale(s, s); g.drawImage(Sky.pic(k, ...q), -q[0] / 2, -q[1] / 2); g.restore(); }, who = (g, i, x, y, s, r = 0) => { s *= 1.3; g.save(); g.translate(x, y); g.rotate(r); g.drawImage(App.body(i), -s / 2, -s / 2, s, s); g.restore(); }, packling = (g, k, x, y, s, r = 0) => { g.save(); g.translate(x, y); g.rotate(r); g.drawImage(shot(k, () => new THREE.Mesh(Cubes.geo(k), Cubes.mat), .62, .42), -s / 2, -s / 2, s, s); g.restore(); };
const BEGIN = [
  ['High above the Sky Islands lived Nimbus, a very small cloud with nobody to talk to.', (g, t) => { back(g, '#a9d8f2', '#fdf3df'); stamp(g, 'cloud', 110, 110, .8); stamp(g, 'isle', 120, 330, .9); stamp(g, 'isle', 520, 300, .8); who(g, 24, 310, 180 + Math.sin(t * 1.6) * 8, 250); }],
  ['One day he sneezed. The Sky Post was passing, and every parcel blew away, with the baby animals inside.', (g, t) => { back(g, '#a9d8f2', '#fdf3df'); stamp(g, 'isle', 500, 350, .9); const a = Math.min(1, (t % 4) / .5); who(g, 24, 130 - Math.sin(a * Math.PI) * 14, 190, 230, -.12 * Math.sin(a * Math.PI)); for (let i = 0; i < 8; i++) { const p = ((t % 4) / 4 + i * .03) * 1.5; packling(g, ['plain', 'sleepy', 'shy'][i % 3], 210 + p * (330 + i * 40), 200 + (i - 3.5) * p * 85, 70 + (i % 3) * 14, t * (i % 2 ? 1 : -1) * 1.4); stamp(g, 'cloud', 230 + p * 420, 190 + (i - 3.5) * p * 40, .22 * Math.max(0, 1 - p)); } }],
  ['The parcels curled up tight to keep the little ones safe. They’re called Packlings, and each has its own habits.', (g, t) => { back(g, '#cdeedd', '#fdf3df'); stamp(g, 'isle', 310, 330, 2); ['sleepy', 'plain', 'shy'].forEach((k, i) => packling(g, k, 160 + i * 150, 210 - Math.abs(Math.sin(t * 2 + i)) * 12, 190)); }],
  ['You’re the new keeper. Find them, reunite them, feed them, unpack for them and tuck them in. The meadow grows as you do.', (g, t) => { back(g, '#bfe6f7', '#fff3d6'); stamp(g, 'isle', 310, 340, 2.2); [0, 1, 2, 3, 6].forEach((w, i) => who(g, w, 110 + i * 100, 225 + (i % 2) * 34 - Math.abs(Math.sin(t * 2.4 + i * 1.3)) * 14, 170)); }]
], ENDING = [
  ['The last crate held no lost animal. It was Nimbus, hiding. “I’m sorry about the sneeze. I thought you’d all be cross.”', (g, t) => { back(g, '#b9c8ee', '#f7dfe6'); stamp(g, 'isle', 310, 350, 2); g.fillStyle = '#a8693f'; g.strokeStyle = '#6a4331'; g.lineWidth = 6; g.beginPath(); g.roundRect(190, 90, 240, 220, 12); g.fill(); g.stroke(); g.fillStyle = '#5f3a26'; g.fillRect(210, 110, 200, 180); who(g, 24, 310, 215 + Math.sin(t * 1.4) * 3, 200); }],
  ['Nobody was cross. In the meadow there was one bed left, and it was exactly the size of a cloud.', (g, t) => { back(g, '#f9c9b4', '#fff3d6'); stamp(g, 'isle', 310, 350, 2.2); [1, 2, 6, 5].forEach((w, i) => who(g, w, [90, 190, 430, 530][i], 230 + (i % 3 ? 0 : 20) - Math.abs(Math.sin(t * 2.6 + i)) * 12, 160)); g.fillStyle = '#b27a4c'; g.beginPath(); g.roundRect(215, 285, 190, 34, 8); g.fill(); g.fillStyle = '#cfe6fa'; g.beginPath(); g.roundRect(222, 262, 176, 34, 14); g.fill(); who(g, 24, 310, 205 + Math.sin(t * 1.4) * 5, 180); for (let i = 0; i < 3; i++) Flat.star(g, 230 + i * 80, 70 + Math.sin(t * 2 + i) * 6 - (i === 1 ? 14 : 0), 22); }]
];
function comic(list, go, i = 0) { const last = i === list.length - 1; modal(list === BEGIN ? 'The Big Sneeze' : 'One Last Crate', '<canvas class="scene" width="620" height="420"></canvas><p></p>', [...(last ? [] : [['Skip', go]]), [last ? (list === BEGIN ? 'Let’s go' : 'Welcome home, Nimbus') : 'Next', last ? go : () => comic(list, go, i + 1), true]]); $('vb').lastChild.textContent = list[i][0]; film(list[i][1]); if (list === BEGIN && i === 1) Sound.sneeze(); }
function story() { menu('The story', [['How it began', () => comic(BEGIN, () => {})], ...(Save.ended ? [['One last crate', () => comic(ENDING, () => {})]] : []), ['Lost luggage: ' + Save.keeps.length + ' of ' + KEEPS.length, luggage]]); }
function luggage() { modal('Lost luggage', Save.keeps.length ? Save.keeps.map(i => `<div class="cu"><canvas width="152" height="152"></canvas><div><b>${KEEPS[i][0]}</b>${KEEPS[i][1]}</div></div>`).join('') : '<p>Win all five games in one day to open a lost suitcase. Each one holds a keepsake and a piece of the story.</p>', [['Close', null, true]]); $('vb').querySelectorAll('canvas').forEach((c, i) => keepsake(c.getContext('2d'), Save.keeps[i], 76, 76)); }

// ---------- keeping the game on a phone's home screen ----------
const Phone = (() => {
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1), already = navigator.standalone || ['standalone', 'fullscreen'].some(m => matchMedia(`(display-mode:${m})`).matches), SHARE = '<svg viewBox="0 0 24 24" aria-label="Share"><path d="M12 15V3.5M8 7l4-4 4 4M7 11H5v10h14V11h-2"/></svg>', DOTS = '<svg viewBox="0 0 24 24" aria-label="menu" class="solid"><circle cx="12" cy="5" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="12" cy="19" r="2.2"/></svg>';
  let prompt = null; const site = !!document.querySelector('link[rel=manifest]'); addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; });   // Android can install straight from the card on the game's own site
  return { can: !already && (ios || /Android/.test(ua)), card(go) {
    Save.app = true; keep(); const sheet = (h, b) => { modal('Keep it one tap away', h, b); $('veil').className = 'sheet'; }, steps = ios ? ['Open this page in Safari, if it isn’t already.', `Tap Share ${SHARE}`, 'Scroll down and tap <b>Add to Home Screen</b>.', 'Name it Critter Crate and tap <b>Add</b>.'] : ['Open this page in Chrome, if it isn’t already.', `Tap the menu ${DOTS}`, 'Tap <b>Add to Home screen</b>.', 'Name it Critter Crate, then tap <b>Install</b> or <b>Add</b>.'];
    if (prompt) { const q = prompt; return sheet('<p>Install Critter Crate and it opens full screen from your home screen, like any other app.</p>', [['Not now', go], ['Install', () => { prompt = null; q.prompt(); go && go(); }, 'leaf']]); }
    if (site && ios) steps.splice(3, 1, 'Leave <b>Open as Web App</b> on if you see it, then tap <b>Add</b>.'); if (site) steps[0] = steps[0].replace('page', 'game');
    sheet(`<p>${site ? 'Critter Crate opens full screen from your home screen, like any other app.' : 'Put Critter Crate on your home screen, next to your apps.'}</p><ol class="steps">${steps.map(s => `<li><span>${s}</span></li>`).join('')}</ol>${site && !ios ? '' : '<p class="fine">Your progress is saved in this browser. The home screen version ' + (site ? 'starts' : 'may start') + ' fresh.</p>'}`, [['Got it', go, true]]);
  } };
})();

// ---------- fingers, mouse and keys ----------
const cv = $('view'), fingers = new Map(); let moved = 0, pinch = 0, slop = 6, pressed = null;
const letGo = () => { if (pressed) { const m = pressed; pressed = null; if (m.userData.id !== undefined) m.scale.setScalar(1); } };   // a cube squashes under the finger; slide off and nothing happens
const gapOf = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
cv.addEventListener('pointerdown', e => { Sound.wake(); try { cv.setPointerCapture(e.pointerId); } catch (_) {} fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (fingers.size === 1) { moved = 0; slop = e.pointerType === 'mouse' ? 6 : 13; const h = mode === 'play' && !G.over && $('veil').hidden && under(e.clientX, e.clientY); if (h && h.userData.id !== undefined && !anims.size) { pressed = h; h.scale.setScalar(.91); } } else { letGo(); moved = 99; pinch = gapOf(); } orbit.vy = orbit.vp = 0; });
cv.addEventListener('pointermove', e => {
  const f = fingers.get(e.pointerId); if (!f) return; const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY; moved += Math.hypot(dx, dy);
  if (fingers.size > 1) { const g = gapOf(); orbit.zoom = clampN(orbit.zoom * pinch / Math.max(20, g), .5, 1.5); pinch = g; return; }
  if (moved < slop || mode === 'won') return; letGo(); orbit.aim = null; const k = 4.6 / Math.min(W, 560); orbit.yaw -= dx * k; orbit.pitch = clampN(orbit.pitch + dy * k, orbit.lo, orbit.hi); orbit.vy = -dx * k * .6; orbit.vp = dy * k * .6; f.t = e.timeStamp;
});
addEventListener('gesturestart', e => e.preventDefault()); addEventListener('contextmenu', e => { if (e.target === cv) e.preventDefault(); });
const lift = e => { const f = fingers.get(e.pointerId); if (!f) return; fingers.delete(e.pointerId); letGo(); if (e.type === 'pointerup' && moved < slop && !fingers.size) press(e.clientX, e.clientY); else if (f.t && e.timeStamp - f.t > 70) orbit.vy = orbit.vp = 0; };
cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
cv.addEventListener('wheel', e => { e.preventDefault(); orbit.zoom = clampN(orbit.zoom * Math.exp(e.deltaY * .0012), .5, 1.5); }, { passive: false });
// What is under this point? A finger that lands just beside a cube still gets the nearest one.
function under(x, y) {
  aimCam(); scene.updateMatrixWorld(true); const list = mode === 'meadow' ? folk : pile.children, ok = q => q.object === animal || q.object.userData.id !== undefined || mode !== 'play', at = (a, b) => { ray.setFromCamera(new THREE.Vector2((a + .037) / W * 2 - 1, 1 - (b + .043) / H * 2), cam); const h = ray.intersectObjects(list, false).find(ok); return h && h.object; };
  const h = at(x, y); if (h || slop < 10) return h; for (const d of [8, 16]) for (let i = 0; i < 8; i++) { const q = at(x + Math.cos(i * .785) * d, y + Math.sin(i * .785) * d); if (q) return q; }
}
function press(x, y) {
  if (!$('veil').hidden) return; const h = under(x, y); if (!h) return;
  if (mode === 'meadow') greet(h); else if (h === animal) { hop = 1; Sound.squeak(); buzz(10); } else if (mode === 'play') tapCube(h.userData.id); else if (mode === 'title') { wobble(h, .14); Sound.tick(); }
}
const held = new Set(); addEventListener('keydown', e => { if (!$('veil').hidden) return; if (/^Arrow/.test(e.key) && ['play', 'title', 'meadow', 'won'].includes(mode)) { held.add(e.key); e.preventDefault(); } if (mode === 'play' && !e.repeat && !e.metaKey && !e.ctrlKey) { if (e.key === 'u') undo(); if (e.key === 'h') hint(); } }); addEventListener('keyup', e => held.delete(e.key)); addEventListener('blur', () => held.clear());
const on = (id, f) => { $(id).onclick = () => { Sound.wake(); Sound.tick(); f(); }; };
on('play', () => { if (Save.story) return picker(); Save.story = true; keep(); comic(BEGIN, picker); }); on('tostory', story); on('tomeadow', meadow); on('modemeadow', meadow); on('feed', feed); on('mpause', mpause); on('wmap', () => leave(map)); on('next', () => { const i = G.i + 1; leave(() => openLevel(i)); }); $('undo').onclick = undo; on('hint', hint); on('pause', pause);
for (const b of document.querySelectorAll('.tohome')) b.onclick = () => { Sound.tick(); mode === 'modes' ? title() : picker(); };
$('map').onclick = e => { const b = e.target.closest('.stop'); if (b && !b.disabled) { Sound.wake(); Sound.tick(); start(+b.dataset.i); } };
for (const b of document.querySelectorAll('.gear')) { b.innerHTML = '<svg viewBox="-20 -20 40 40" class="solid"><path d="M-4-18H4L5.5-12.5 10-10.5 15-13.5 19-7 15-3V3L19 7 15 13.5 10 10.5 5.5 12.5 4 18H-4L-5.5 12.5-10 10.5-15 13.5-19 7-15 3V-3L-19-7-15-13.5-10-10.5-5.5-12.5ZM0-6.5A6.5 6.5 0 1 0 0 6.5 6.5 6.5 0 1 0 0-6.5Z" fill-rule="evenodd"/></svg>'; b.onclick = () => { Sound.wake(); Sound.tick(); settings(); }; }

// ---------- every frame ----------
let sky = 0, last = 0, slow = 0, frames = 0, tick = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw = now - last; last = now; if (document.hidden) return; const dt = Math.min(raw, 50); tick += dt; sky += dt;
  if (sky >= 30) { const flat = ['map', 'modes', 'mini'].includes(mode), floor = mode === 'meadow' || flat ? 0 : clampN(.5 - orbit.lift + (mode === 'title' ? .21 : .5 * span / (Math.tan(14 * Math.PI / 180) * orbit.dist * orbit.zoom) + .045), .3, .86); Sky.draw(sky / 1000, flat ? 0 : orbit.yaw, floor, Math.min(W * .8, span * H / (Math.tan(14 * Math.PI / 180) * orbit.dist * orbit.zoom)) * (G ? .35 + .65 * Math.sqrt(G.s.left.size / G.p.blocks.length) : 1), calm); sky = 0; }
  if (scenePic && !$('veil').hidden) { scenePic.t += calm ? 0 : dt / 1000; if (!calm || !scenePic.once) scenePic.f(scenePic.g, scenePic.t || .001); scenePic.once = true; }
  if (mode === 'mini' && $('veil').hidden) Flat.frame(dt / 1000); if (['map', 'modes', 'mini'].includes(mode)) return;
  if (raw < 200) { slow += raw; if (++frames === 60) { if (slow / 60 > 27 && ratio > 1) { ratio = Math.max(1, ratio - .35); size(); } slow = frames = 0; } }
  step(dt); const s = dt / 1000;
  for (const [k, y, p] of [['ArrowLeft', -1, 0], ['ArrowRight', 1, 0], ['ArrowUp', 0, 1], ['ArrowDown', 0, -1]]) if (held.has(k)) { orbit.aim = null; orbit.yaw += y * s * 2.4; orbit.pitch = clampN(orbit.pitch + p * s * 2, orbit.lo, orbit.hi); }
  if (orbit.aim) { const k = 1 - Math.exp(-s * 7); orbit.yaw += (orbit.aim.yaw - orbit.yaw) * k; orbit.pitch += (orbit.aim.pitch - orbit.pitch) * k; if (Math.abs(orbit.aim.yaw - orbit.yaw) + Math.abs(orbit.aim.pitch - orbit.pitch) < .004) orbit.aim = null; }
  else if (!fingers.size) { orbit.yaw += orbit.vy; orbit.pitch = clampN(orbit.pitch + orbit.vp, orbit.lo, orbit.hi); const k = Math.exp(-s * 5); orbit.vy *= k; orbit.vp *= k; if (!calm && mode === 'title') orbit.yaw += Math.cos(tick / 2600) * s * .1; }
  if (mode === 'meadow') orbit.yaw = clampN(orbit.yaw, -.8, .8);
  aimCam();
  if (animal) { hop = Math.max(0, hop - s * 1.1); const k = animal.userData.s, party = mode === 'won' && !calm ? Math.abs(Math.sin(tick / 210)) : Math.abs(Math.sin(hop * 9)) * hop, b = calm ? 0 : Math.sin(tick / 620) * .018; animal.scale.set(k * (1 + b - party * .05), k * (1 - b + party * .07), k * (1 + b - party * .05)); animal.position.x = animal.userData.x || 0; animal.position.z = animal.userData.z || 0; animal.position.y = (animal.userData.y || 0) + party * (mode === 'play' ? .06 : .32) * Math.min(k, 1.5); let d = (orbit.yaw - animal.rotation.y - pile.rotation.y) % 6.2832; if (d > Math.PI) d -= 6.2832; if (d < -Math.PI) d += 6.2832; animal.rotation.y += d * (1 - Math.exp(-s * 4)); }
  if (mode === 'meadow' && !calm) for (const m of folk) { const u = m.userData; if (u.a < 0) continue; u.t -= s; if (u.t < 0 && !u.hop) { u.t = 3 + Math.random() * 8; u.hop = .55; u.turn = (Math.random() - .5) * 1.4; } if (u.hop) { u.hop = Math.max(0, u.hop - s * .9); const j = Math.abs(Math.sin(u.hop * 5.7)); m.position.y = u.y + j * .4; m.scale.set(u.s - j * .06, u.s + j * .1, u.s - j * .06); if (u.turn) { m.rotation.y += u.turn * s; if (!u.hop) u.turn = 0; } } else { const b = Math.sin(tick / 600 + m.position.x * 3) * .02; m.scale.set(u.s + b, u.s - b, u.s + b); } }
  if (party) { const o = new THREE.Object3D(); party.forEach((q, i) => { q.v.y -= 6.5 * s * bits.userData.k; q.v.multiplyScalar(1 - s * .5); q.p.addScaledVector(q.v, s); q.r += q.w * s; o.position.copy(q.p); o.rotation.set(q.r, q.r * .7, q.r * .3); o.updateMatrix(); bits.setMatrixAt(i, o.matrix); }); bits.instanceMatrix.needsUpdate = true; if (party[0].p.y < -14) { party = null; bits.visible = false; } }
  R3.render(scene, cam);
}
addEventListener('resize', size); for (const t of [400, 1200]) setTimeout(() => { if (W !== innerWidth || H !== innerHeight) size(); }, t); addEventListener('pageshow', () => { if (W !== innerWidth || H !== innerHeight) size(); }); for (const q of $('mbar').querySelectorAll('svg')) q.innerHTML = STAR;
const font = document.fonts ? Promise.race([document.fonts.load('700 40px Fredoka'), new Promise(r => setTimeout(r, 1500))]) : Promise.resolve();
font.catch(() => {}).then(() => { Flat.init($('board')); Cubes.init(Math.min(4, R3.capabilities.getMaxAnisotropy())); size(); title(); requestAnimationFrame(frame); });
self.__crate = { play, picker, leave, comic, Phone, chest, BEGIN, ENDING, story, luggage, get G() { return G; }, orbit, Save, tapCube, viewFor, openLevel, meadow, map, title, undo, hint, get mode() { return mode; }, sees, press, cam, home, under, Sky, get anims() { return anims.size; } };   // for the automatic tests
}
