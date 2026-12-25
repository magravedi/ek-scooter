/* Ek Scooter, Chaar Log: open city deliveries, single player.
   Order: tuning, scene, crew, street life, orders, riding, crash, drawing, camera, sound, input, map, screens, loop.
   The city is in city.js, the orders in orders.js, models in things.js, Blender characters in friends.js. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { friend, pose } from './friends.js';
import { Build, clamp, lerp, ease, turnTo, rng, pick } from './kit.js';
import * as city from './city.js';
import { ITEMS, FIRST_ITEMS, SHOPS, CUSTOMERS } from './orders.js';
import { itemMesh, rider, scooterMesh, spawn } from './things.js';
{
const $ = id => document.getElementById(id);
const { P, N, HALF, ROAD, warp, unwarp, heading, bendDir, DIRS, line } = city;

/* ---------- Tuning: change the feel of the game here ---------- */
const T = {
  cruise: 7.5, top: 16, back: 2.6,   // speed in m/s without gas, with gas, backwards
  accel: 7, coast: 3.5, brake: 15,
  grass: 10.5,        // top speed off the road
  steer: 8.6,         // how hard it can turn, m/s2 sideways
  tight: 4.4,         // below this speed the turn gets no tighter
  follow: 1.3,        // how strongly the scooter lines up with the street by itself
  topple: 5.2,        // gravity takes over as the load leans. Each item has its own steady, sway, jolt and fragile, see orders.js
  damp: 1.5,
  rush: 16,           // corners throw the load harder the faster you go: throw x (0.6 + speed / rush)
  fall: 0.95,         // radians of lean at which it falls
  savesUntil: 4,      // Bunty catches the first fall on your first 4 orders
  smash: 9.5,         // hitting a wall or tree harder than this is a crash, softer is a bump
  hit: 4.5,           // the same for cows, carts and autos
  ring: 4.6, slow: 10, // size of the stop circle, and the fastest you may enter it
  pace: 7.8, spare: 11, // time allowed = street distance / pace + spare seconds
};
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const V = () => new THREE.Vector3(), rnd = a => (Math.random() * 2 - 1) * a, any = a => a[Math.random() * a.length | 0];

/* ---------- Scene ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene();
const lights = s => { s.add(new THREE.HemisphereLight('#dff4ff', '#c98a5a', 1.9)); const l = new THREE.DirectionalLight('#fff0c8', 3.1); s.add(l, l.target); return l; };
{
  const c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const g = c.getContext('2d'), l = g.createLinearGradient(0, 0, 0, 256);
  l.addColorStop(0, '#3fb1cf'); l.addColorStop(.42, '#a9dfdc'); l.addColorStop(.6, '#ffe3b0'); l.addColorStop(1, '#ffd49a');
  g.fillStyle = l; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; scene.background = t;
}
scene.fog = new THREE.Fog('#f7dfb6', 70, 190);
const sun = lights(scene);
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0012; sun.shadow.normalBias = .04;
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 32, bottom: -30, near: 1, far: 120 });
const camera = new THREE.PerspectiveCamera(62, 1, .25, 330);
const hills = (() => { // hazy skyline that travels with you, so the town never ends in nothing
  const p = [], c = [], R = rng(12), a = new THREE.Color('#d9cfa6'), b = new THREE.Color('#c3cdb0');
  for (let i = 0; i < 44; i++) { const q = i / 44 * Math.PI * 2 + R() * .1, w = 26 + R() * 34, h = 9 + R() * 22, r = 235, x = Math.sin(q), z = Math.cos(q), k = R() < .5 ? a : b; for (const [u, y] of [[-w, -8], [w, -8], [w * .2 * (R() - .5), h]]) { p.push(x * r + z * u, y, z * r - x * u); c.push(k.r, k.g, k.b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = 32; scene.add(m); return m;
})();
scene.add(city.group);

/* ---------- The scooter and its crew ---------- */
const rig = new THREE.Group(), bike = new THREE.Group(), cargo = new THREE.Group(), scooter = scooterMesh();
const crew = [
  { name: 'Chotu', m: rider('#ffc21c', '#7a1f6b', '#1f1722', { size: .72, stand: true, arms: 1.9 }), at: [0, 1.1, -.62] },
  { name: 'Raju', m: rider('#e8257a', '#2d56b3', '#1f1722', { helmet: '#ff8a1c', arms: 1.3 }), at: [0, 1.25, -.08] },
  { name: 'Pinky', m: rider('#7a3fb0', '#ffc21c', '#1f1722', { plait: true, arms: 1.35 }), at: [0, 1.28, .4] },
  { name: 'Bunty', m: rider('#3f9142', '#5a4034', '#1f1722', { size: 1.12, arms: -1.1 }), at: [0, 1.32, .88] },
];
// Blender characters, see friends.js. The code-made rider above stays in place if a file does not load.
const loading = new GLTFLoader().loadAsync('models/raju.glb').then(f => { crew[1].next = friend(f.scene, { grip: [.3, 1.17, -.93] }); }).catch(e => console.warn('Raju model did not load, using the simple one.', e));
function act(dt) { // reads the state of the ride and never changes it
  const lean = Math.abs(G.tilt), crash = G.mode == 'crash', time = G.clock + (G.after || 0);
  crew.forEach((c, i) => {
    const m = c.m; if (!m.faces) return;
    const b = crash && G.bodies.find(q => q.m == m), speed = b ? b.v.length() : G.v;
    const mood = crash ? (G.after > 1 && speed < 1.2 ? 'dazed' : 'scream') : G.mode == 'menu' ? 'calm' : lean > .5 || G.y > .45 ? 'scream' : lean > .26 || G.y > .1 || (carrying() && G.job.t <= 0) ? 'worried' : 'calm';
    const look = G.mode == 'ride' && lean > .24 && (lean > .5 || Math.sin(time * 4 + i) > -.3);
    pose(m, { dt, time, mood, look, crash, speed, steer: G.st, air: G.y });
  });
}
scene.add(rig); rig.add(bike);
const items = {}; for (const k in ITEMS) items[k] = itemMesh(k); // one of each, moved between shop, scooter and customer
function mount() {
  for (const c of crew) if (c.next) { c.m.removeFromParent(); c.m = c.next; c.next = null; }
  bike.add(scooter, cargo); scooter.position.set(0, 0, 0); scooter.quaternion.identity(); cargo.position.set(0, .87, 1.46);
  for (const c of crew) { bike.add(c.m); c.m.position.set(...c.at); c.m.rotation.set(0, 0, 0); c.m.arms.forEach(a => a.rotation.set(a.rest, 0, 0)); }
}
const bits = Array.from({ length: 20 }, (_, i) => { const m = new Build().put(i % 4 == 3 ? 'box' : 'ball', '#ffffff', 0, 0, 0, .2, .2, .2).mesh(true, new THREE.MeshLambertMaterial()); m.visible = false; m.half = new THREE.Vector3(.1, .1, .1); scene.add(m); return m; });
const dust = Array.from({ length: 16 }, () => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(.5, 0), new THREE.MeshLambertMaterial({ color: '#e8c79a', transparent: true })); m.visible = false; m.life = 0; scene.add(m); return m; });
function puff(x, y, z, n, size, color = '#e8c79a') { for (const d of dust) if (n && d.life <= 0) { n--; d.life = 1; d.size = size; d.visible = true; d.material.color.set(color); d.position.set(x + rnd(size / 2), y, z + rnd(size / 2)); d.v = [rnd(1), 1 + Math.random(), rnd(1)]; } }

/* ---------- Street life: autos drive around, goats wander, the rest stays put ---------- */
let G = { mode: 'load', clock: 0, tilt: 0, x: 0, z: 0, h: 0, v: 0, y: 0 };
const START = (() => { const s = city.shopSpot('biryani'), f = [s.flat[0], s.flat[1] + 44], w = warp(...f); return { x: w[0], z: w[1], h: heading(...bendDir(...f, 0, -1)), flat: f }; })();
const still = [], goats = [], autos = [], folk = [];
const near = (o, d) => Math.abs(o.x - G.x) < d && Math.abs(o.z - G.z) < d;
function put(o, k) { o.k = k; o.m = spawn(k == 'cow' && o.tone ? 'cow2' : k); o.m.visible = false; o.wait = 0; scene.add(o.m); return o; }
function fix(o) { [o.x, o.z] = warp(...o.f); o.m.position.set(o.x, 0, o.z); o.m.rotation.y = -o.h; return o; }
{ // same places every time, so you learn the town
  const R = rng(2026), keep = [START.flat, ...Object.keys(SHOPS).map(k => city.shopSpot(k).flat), ...CUSTOMERS.map(c => city.homeSpot(c).flat)];
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) for (const d of [1, 2]) if (city.hasRoad(i, j, d)) {
    const up = d == 2, spotAt = (t, off) => up ? [line(i) + off, line(j) + t] : [line(i) + t, line(j) + off]; let bump = 0;
    for (const t0 of [17, 29, 41]) {
      const t = t0 + (R() - .5) * 5, r = R(), side = R() < .5 ? -1 : 1, rank = R(), q = R(); if (R() < .3) continue;
      const free = (f, m) => keep.every(k => Math.hypot(k[0] - f[0], k[1] - f[1]) > m), h = f => heading(...bendDir(...f, up ? 0 : 1, up ? 1 : 0));
      if (r < .32) { const f = spotAt(t, side * R() * .9); if (free(f, 9)) still.push(fix(put({ f, rank, tone: q < .4, h: h(f) + (q < .75 ? Math.PI / 2 : 0) + (side < 0 ? Math.PI : 0) }, 'cow'))); }
      else if (r < .62) { const f = spotAt(t, side * (1 + R() * 2.6)); if (free(f, 7)) still.push(fix(put({ f, rank: rank * .8, h: h(f) }, 'pothole'))); }
      else if (r < .76) { const f = spotAt(t, side * 4.5); if (free(f, 11)) still.push(fix(put({ f, rank: rank * .7, h: h(f) }, 'cart'))); }
      else if (r < .88 && !bump && t0 != 29) { const f = spotAt(t, 0); if (free(f, 8)) { bump = 1; still.push(fix(put({ f, rank: rank * .6, h: h(f), up }, 'breaker'))); } }
      else if (r >= .88) { const f = spotAt(t, 0); if (free(f, 10)) for (let e = 0, n = 2 + (R() * 2 | 0); e < n; e++) goats.push(put({ up, rank, base: spotAt(t + e * 1.2, 0), off: side * (4.4 + R()), go: -side, rest: R() * 4, scared: 0, h: 0, x: 0, z: 0 }, 'goat')); }
    }
  }
}
function callFolk() { // once the city stands
  for (const [i, f] of city.FOLK.entries()) { const w = warp(...f); folk.push(Object.assign(put({ hx: w[0], hz: w[1], x: w[0], z: w[1], jump: 0, h: i * 1.7 }, 'folk' + i % 4))); }
}
const busy = () => clamp(save.done / 12, 0, 1), awake = o => o.rank < .45 + .55 * busy(); // the town fills up as you deliver more
const SHAPE = { cow: [[0, 0, .5], [-.6, 0, .42], [.6, 0, .4], [-1.05, 0, .24]], cart: [[0, .55, .66], [0, -.55, .66]], auto: [[0, .55, .66], [0, -.6, .6]], goat: [[0, 0, .3]] }; // solid circles: right, back, radius
const SCOOTER = [[0, -.78, .34], [0, .1, .36], [0, .95, .36]];
const L = 7.6, LANE = 2.7;
function autoGo(o) { // choose where to turn next
  const ways = [0, 1, 2, 3].filter(d => d != (o.d + 2) % 4 && city.hasRoad(o.b[0], o.b[1], d)); o.next = pick(o.R, ways.length ? ways : [(o.d + 2) % 4]);
  const turn = (o.next - o.d + 4) % 4; o.arc = turn == 0 ? 2 * L : turn == 3 ? 9 : 15;
}
function autoSpot(o, s) { // flat place after s metres on this street and the crossing after it
  const D = DIRS[o.d], l = [D[1], -D[0]], A = [line(o.a[0]), line(o.a[1])], end = P - 2 * L;
  if (s <= end) return [A[0] + D[0] * (L + s) + l[0] * LANE, A[1] + D[1] * (L + s) + l[1] * LANE];
  const t = clamp((s - end) / o.arc, 0, 1), E = DIRS[o.next], m = [E[1], -E[0]], B = [line(o.b[0]), line(o.b[1])], same = o.next == o.d;
  const p = [B[0] - D[0] * L + l[0] * LANE, B[1] - D[1] * L + l[1] * LANE], q = [B[0] + E[0] * L + m[0] * LANE, B[1] + E[1] * L + m[1] * LANE], c = same ? [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] : [B[0] + (l[0] + m[0]) * LANE, B[1] + (l[1] + m[1]) * LANE];
  const u = 1 - t; return [0, 1].map(i => u * u * p[i] + 2 * u * t * c[i] + t * t * q[i]);
}
function autoPlace(o, hidden) { // put an auto on a random street, out of sight
  for (let k = 0; k < 40; k++) {
    const a = [o.R() * (N + 1) | 0, o.R() * (N + 1) | 0], d = o.R() * 4 | 0; if (!city.hasRoad(...a, d)) continue;
    Object.assign(o, { a, d, b: [a[0] + DIRS[d][0], a[1] + DIRS[d][1]], s: o.R() * (P - 2 * L), v: 6, stuck: 0, brave: 0 });
    const w = warp(...autoSpot(o, Math.min(o.s, P - 2 * L))), g = Math.hypot(w[0] - G.x, w[1] - G.z);
    if ((hidden ? g > 75 : g > 22) && g < 150 && autos.every(q => q == o || !q.a || Math.hypot(q.x - w[0], q.z - w[1]) > 12)) { [o.x, o.z] = w; autoGo(o); return; }
  }
  o.x ??= 999; o.z ??= 999;
}
for (let i = 0; i < 12; i++) autos.push(put({ R: rng(900 + i), i, x: 999, z: 999, h: 0, vx: 0, vz: 0 }, 'auto'));
function street(dt) {
  const many = 5 + Math.round(7 * busy());
  for (const o of autos) {
    o.on = o.i < many; if (!o.on) { o.x = o.z = 999; o.a = null; continue; }
    if (!o.a || Math.hypot(o.x - G.x, o.z - G.z) > 165) autoPlace(o, !!o.a); if (!o.a) continue;
    const fx = Math.sin(o.h), fz = -Math.cos(o.h), turning = o.s > P - 2 * L - 5; let want = turning ? 4.4 : 6.4;
    const watch = (x, z, reach) => { const dx = x - o.x, dz = z - o.z, a = dx * fx + dz * fz, b = Math.abs(dx * fz - dz * fx); if (a > 0 && a < reach && b < 1.75) want = Math.min(want, a < reach * .62 ? 0 : 2.4); };
    if (G.mode != 'crash') watch(G.x, G.z, 9.5);
    if (o.brave > 0) o.brave -= dt; else for (const q of autos) if (q != o && q.a) watch(q.x, q.z, 7);
    for (const g of goats) if (g.live && near(g, 60)) watch(g.x, g.z, 6);
    o.stuck = o.v < .4 ? o.stuck + dt : 0; if (o.stuck > 2.5 + o.i * .3) { o.brave = 2; o.stuck = 0; if (near(o, 25)) sfx('peep'); }
    o.v += clamp(want - o.v, -9 * dt, 4 * dt); o.s += o.v * dt;
    if (o.s >= P - 2 * L + o.arc) { o.s -= P - 2 * L + o.arc; o.a = o.b; o.d = o.next; o.b = [o.a[0] + DIRS[o.d][0], o.a[1] + DIRS[o.d][1]]; autoGo(o); }
    const [x, z] = warp(...autoSpot(o, o.s)); o.vx = (x - o.x) / dt; o.vz = (z - o.z) / dt; if (Math.hypot(o.vx, o.vz) > 20) o.vx = o.vz = 0;
    if (o.v > .1) { const [ax, az] = warp(...autoSpot(o, o.s + .4)); o.h += turnTo(o.h, heading(ax - x, az - z)) * (o.fresh === o.a ? 1 - Math.exp(-10 * dt) : 1); o.fresh = o.a; } o.x = x; o.z = z;
  }
  for (const g of goats) {
    g.live = awake(g); if (!g.live) continue; const old = g.off;
    const scooterNear = Math.hypot(g.x - G.x, g.z - G.z) < 5.5 && G.v > 1; if (scooterNear && g.scared <= 0 && g.rest > 0) g.rest += dt; // a resting goat stays at the edge while you pass
    if (g.scared > 0) { g.scared -= dt; const out = Math.sign(g.off) || 1; g.off += out * 4.2 * dt; if (Math.abs(g.off) > 5.2) { g.off = out * 5.2; g.rest = Math.max(g.rest, 2.5); g.go = -out; } }
    else if (g.rest > 0) g.rest -= dt;
    else { g.off += g.go * 1.5 * dt; if (Math.abs(g.off) > 5.1 && g.off * g.go > 0) { g.go *= -1; g.rest = 2.5 + (g.base[0] * 7 + G.clock) % 3; } }
    g.moving = g.off - old; const f = [g.base[0] + (g.up ? g.off : 0), g.base[1] + (g.up ? 0 : g.off)]; [g.x, g.z] = warp(...f); g.vx = g.vz = 0;
  }
  for (const p of folk) { // everybody jumps clear, nobody can be hit
    if (!near(p, 30)) { p.x = ease(p.x, p.hx, 1, dt); p.z = ease(p.z, p.hz, 1, dt); continue; }
    const fx = Math.sin(G.h), fz = -Math.cos(G.h), sgn = Math.sign(G.v) || 1, dx = p.x - G.x, dz = p.z - G.z, d = Math.hypot(dx, dz) || .01, ahead = (dx * fx + dz * fz) * sgn, side = dx * -fz + dz * fx, fast = Math.abs(G.v);
    p.jump = Math.max(0, p.jump - dt * 2.2);
    if (G.mode == 'ride' && ((ahead > -1 && ahead < 1.5 + fast * .55 && Math.abs(side) < 1.7) || d < 2)) { const s = Math.sign(side) || 1; p.x += -fz * s * 7 * dt; p.z += fx * s * 7 * dt; if (p.jump <= 0) p.jump = 1; }
    else if (d > 6) { p.x = ease(p.x, p.hx, .8, dt); p.z = ease(p.z, p.hz, .8, dt); }
    const e = Math.hypot(p.x - G.x, p.z - G.z) || .01; if (e < 1.5) { p.x = G.x + (p.x - G.x) / e * 1.5; p.z = G.z + (p.z - G.z) / e * 1.5; }
  }
}
function circles(o) { const c = Math.cos(o.h), s = Math.sin(o.h); return SHAPE[o.k].map(([r, b, q]) => [o.x + r * c - b * s, o.z + r * s + b * c, q]); }
function meet(o) { // deepest overlap between the scooter and a thing: [push x, push z, depth, gap to the side]
  const c = Math.cos(G.h), s = Math.sin(G.h); let best = null, gap = 9;
  for (const [r, b, q] of SCOOTER) { const x = G.x + r * c - b * s, z = G.z + r * s + b * c; for (const [ox, oz, oq] of circles(o)) { const dx = x - ox, dz = z - oz, l = Math.hypot(dx, dz) || 1e-6, d = q + oq - l; gap = Math.min(gap, -d); if (d > 0 && (!best || d > best[2])) best = [dx / l, dz / l, d]; } }
  return { hit: best, gap };
}

/* ---------- Orders ---------- */
let save = { cash: 0, done: 0, best: 0 }; try { Object.assign(save, JSON.parse(localStorage.getItem('ek-city') || '{}')); } catch {}
const keepSave = () => { try { localStorage.setItem('ek-city', JSON.stringify(save)); } catch {} };
let turn = save.done, lastHomes = [], lastItem = '', today = { cash: 0, done: 0 };
const carrying = () => !!G.job && G.job.phase == 'carry';
function newJob(kind) {
  const item = kind || (turn < FIRST_ITEMS.length ? FIRST_ITEMS[turn] : any(Object.keys(ITEMS).filter(k => k != lastItem))), shop = city.shopSpot(item), n = save.done;
  const all = CUSTOMERS.map((c, i) => { const s = city.homeSpot(c); return { i, s, len: city.route(shop.flat, s.flat).length }; });
  const lo = n < 2 ? 70 : 120, hi = n < 2 ? 190 : n < 5 ? 270 : 420, fit = all.filter(q => q.len > lo && q.len < hi && !lastHomes.includes(q.i)), c = any(fit.length ? fit : all);
  lastItem = item; lastHomes = [c.i, ...lastHomes].slice(0, 4);
  G.job = { item, shop, home: c.s, who: CUSTOMERS[c.i], len: c.len, limit: Math.ceil(c.len / T.pace + T.spare), phase: 'fetch', cond: 1, t: 0 }; G.job.t = G.job.limit; G.saved = false; G.hold = 0; G.way = null;
  dress(); sfx('order'); showCard(); return G.job;
}
const goal = () => G.job && (G.job.phase == 'fetch' ? G.job.shop : G.job.phase == 'carry' ? G.job.home : null);
function price(j) { // what the customer pays right now
  const base = ITEMS[j.item].pay + Math.round(j.len / 5), late = j.t <= 0, tip = late ? 0 : Math.round(j.t * 2), stars = 1 + (late ? 0 : 1) + (j.cond > .6 ? 1 : 0);
  return { base: Math.round(base * (.4 + .6 * j.cond) * (late ? .5 : 1)), tip, stars, late };
}
function loaded() { const j = G.job; j.phase = 'carry'; j.t = j.limit; j.cond = 1; G.tilt = G.tv = 0; G.way = null; G.parked = true; say('Go, go, go!'); sfx('load'); showCard(); }
function delivered() {
  const j = G.job, p = price(j), sum = p.base + p.tip; j.phase = 'done'; G.tilt = G.tv = 0; G.parked = true;
  save.cash += sum; save.done++; save.best = Math.max(save.best, sum); today.cash += sum; today.done++; turn = Math.max(turn + 1, save.done < FIRST_ITEMS.length ? save.done : 0); keepSave();
  G.wait = 2.6; G.last = { ...p, sum, item: j.item, who: j.who.name }; sfx('win'); buzz(40); note(j, p, sum); showCard();
}
/* How they look: shopkeeper with the food, customer waving, a glowing circle where to stop */
const keeper = rider('#fff6dc', '#4a4456', '#1f1722', { stand: true, cap: '#ffffff', mo: true, arms: 1.35 }), people = {}; keeper.visible = false; scene.add(keeper);
const mark = (() => {
  const g = new THREE.Group(), flat = (r0, r1, o) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: o, depthWrite: false })); m.position.y = .07; g.add(m); return m; };
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(T.ring - .5, T.ring - .5, 1, 32, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color() } }, vertexShader: 'varying float h;void main(){h=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float h;uniform vec3 c;void main(){gl_FragColor=vec4(c,.5*(1.-h)*(1.-h));}' })); beam.position.y = 1.25; beam.scale.y = 2.4; g.add(beam);
  const pin = new Build({ smooth: true }).put('cone', '#ffffff', 0, 0, 0, 1.3, 1.5, 1.3, Math.PI).mesh(false, new THREE.MeshBasicMaterial({ fog: false })); pin.position.y = 5; g.add(pin);
  g.ring = flat(T.ring - .75, T.ring - .3, .95); g.fill = flat(0, T.ring - .75, .22); g.beam = beam; g.pin = pin; g.visible = false; scene.add(g); return g;
})();
const arrow = (() => { const s = new THREE.Shape(); [[0, 1.1], [.8, 0], [.3, 0], [.3, -.8], [-.3, -.8], [-.3, 0], [-.8, 0]].forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p)); const make = (k, c, y) => { const m = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).scale(k, 1, k), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, fog: false })); m.position.y = y; return m; }; const g = new THREE.Group(); g.add(make(1.28, '#2b1230', -.03), make(1, '#ffc21c', 0)); g.visible = false; scene.add(g); return g; })();
let fly = null; // the item travelling between two hands
function person(who) { return people[who.name] ||= (() => { const m = rider(who.look[0], who.look[1], '#1f1722', { stand: true, arms: .3, ...who.look[2] }); scene.add(m); return m; })(); }
const inHand = (m, k) => V().set(m.position.x + Math.sin(m.rotation.y + Math.PI) * .5, .8 + items[k].half.y, m.position.z + Math.cos(m.rotation.y + Math.PI) * .5);
function stand(m, s) { m.visible = true; m.position.set(s.sx, .8 * m.scale.x, s.sz); m.rotation.set(0, -s.face, 0); }
function dress() { // put the right people and food in place
  const j = G.job; fly = null; for (const k in items) items[k].removeFromParent(); for (const k in people) people[k].visible = false; keeper.visible = false; if (!j) return;
  stand(keeper, j.shop); stand(person(j.who), j.home); const m = items[j.item]; m.visible = true; m.rotation.set(0, 0, 0);
  if (j.phase == 'fetch') { scene.add(m); m.position.copy(inHand(keeper, j.item)); } else if (j.phase == 'done') { scene.add(m); m.position.copy(inHand(person(j.who), j.item)); } else { cargo.add(m); m.position.set(0, m.half.y, 0); }
}
function toss(to) { const m = items[G.job.item]; scene.attach(m); fly = { m, from: m.position.clone(), to, t: 0 }; }

/* ---------- Riding ---------- */
const input = { steer: 0, gas: false, brake: false };
function reset(at, job) { // stand the scooter up at a place { x, z, h }
  G = { mode: 'ride', x: at.x, z: at.z, h: at.h, v: 0, y: 0, vy: 0, st: 0, tilt: 0, tv: 0, clock: G.clock || 0, shake: 0, honk: 0, warned: -9, scrape: -9, bodies: [], cause: '', job, hold: 0, parked: true, saved: false, wait: 0, cy: at.h, road: true, trip: 0 };
  mount(); bits.forEach(b => b.visible = false); rig.visible = true; for (const o of autos) if (o.a && Math.hypot(o.x - G.x, o.z - G.z) < 16) autoPlace(o, true);
  dress(); place(0); camReady = false; showCard();
}
function backOnRoad() { const f = unwarp(G.x, G.z), a = city.nearRoad(...f), d = a.up ? [0, 1] : [1, 0], b = bendDir(a.x, a.z, ...d), s = Math.abs(turnTo(G.h, heading(...b))) < Math.PI / 2 ? 1 : -1, l = [d[1] * s * LANE, -d[0] * s * LANE]; const w = warp(a.x + l[0], a.z + l[1]); return { x: w[0], z: w[1], h: heading(b[0] * s, b[1] * s) }; }
const kick = p => { if (carrying()) { const it = ITEMS[G.job.item]; G.tv += p * it.jolt * (Math.abs(G.tilt) > .04 ? Math.sign(G.tilt) : Math.random() < .5 ? -1 : 1); hurt(p * .09); } };
const hurt = p => { const j = G.job; j.cond = Math.max(.05, j.cond - p * ITEMS[j.item].fragile); };
function ride(dt) {
  G.clock += dt; G.honk -= dt; const j = G.job, load = carrying(); street(dt);
  if (G.parked && (input.gas || input.brake || Math.abs(input.steer) > .2) && !(G.hold > 0)) { G.parked = false; }
  if (load && !G.parked) { const was = j.t; j.t -= dt; if (was > 0 && j.t <= 0) { say('Late! Half pay'); sfx('creak'); } }
  if (G.wait > 0 && (G.wait -= dt) <= 0) newJob();
  // Speed. Holding the brake stops, then goes backwards.
  const f = unwarp(G.x, G.z), road = city.nearRoad(...f), onRoad = Math.max(Math.abs(road.x - f[0]), Math.abs(road.z - f[1])) < ROAD, top = onRoad ? T.top : T.grass;
  if (!input.brake) G.rev = 0; else if (Math.abs(G.v) < .3) G.rev = (G.rev || 0) + dt;
  const want = G.hold > 0 || G.parked ? 0 : input.brake ? (G.rev > .3 ? -T.back : 0) : input.gas ? top : Math.min(T.cruise, top);
  const rate = want < G.v ? (G.hold > 0 || input.brake ? T.brake : T.coast) : T.accel * (G.v < 0 ? 2 : 1 - G.v / (T.top * 1.25));
  if (G.y <= 0) G.v += clamp(want - G.v, -rate * dt, rate * dt);
  // Steering
  G.st = ease(G.st, input.steer, 9, dt);
  const grip = G.y > 0 ? .25 : 1, h0 = G.h, fast = Math.abs(G.v), crossing = onRoad && Math.min(...road.ends.map(n => Math.hypot(line(n / (N + 1) | 0) - f[0], line(n % (N + 1)) - f[1]))) < ROAD + 2;
  G.h += G.st * T.steer / Math.max(fast, T.tight) * clamp(fast / 2, 0, 1) * (G.v < 0 ? -1 : 1) * dt * grip;
  if (onRoad && !crossing && G.v > 1.5) { const d = heading(...bendDir(...f, road.up ? 0 : 1, road.up ? 1 : 0)); let off = turnTo(G.h, d); if (Math.abs(off) > Math.PI / 2) off = turnTo(G.h, d + Math.PI); if (Math.abs(off) < .6) G.h += off * T.follow * (1 - Math.min(1, Math.abs(G.st) * 1.6)) * dt * grip; }
  const side = G.v * (G.h - h0) / dt, fx = Math.sin(G.h), fz = -Math.cos(G.h);
  G.x += fx * G.v * dt; G.z += fz * G.v * dt; G.trip += fast * dt;
  if (G.y > 0 || G.vy > 0) { G.y += G.vy * dt; G.vy -= 15 * dt; if (G.y <= 0) { G.y = 0; G.vy = 0; kick(.35); G.shake = .5; puff(G.x, .1, G.z, 5, .6); sfx('thud'); } }
  if (onRoad != G.road) { G.road = onRoad; if (fast > 2 && G.y <= 0) { kick(.12 + fast * .012); G.vy = .7; G.y = .01; G.shake = Math.max(G.shake, .2); } } // kerb
  // The load: it stands up by itself, turning throws it, gravity wins once it leans too far.
  if (load) {
    const it = ITEMS[j.item], a = Math.abs(G.tilt);
    G.tv += (G.tilt * (-it.steady + T.topple * a) - it.sway * side * (.6 + fast / T.rush) - T.damp * G.tv + Math.sin(G.clock * 2.3) * .05 * fast / 10) * dt; G.tilt += G.tv * dt; if (a > .5) hurt(dt * .05);
    if (a > T.fall) {
      if (save.done >= T.savesUntil || G.saved) return crash('tip');
      G.saved = true; G.tilt = Math.sign(G.tilt) * .8; G.tv = -Math.sign(G.tilt) * 2.4; G.warned = G.clock + 1; G.shake = .6; sfx('thud'); buzz(60); say('Bunty saved it!');
    }
    if (a > .5 && G.tilt * G.tv > 0 && G.clock - G.warned > 1.2) { G.warned = G.clock; say(G.tilt > 0 ? 'Steer right!' : 'Steer left!'); buzz(25); sfx('creak'); }
  } else { G.tilt = ease(G.tilt, 0, 5, dt); G.tv = 0; }
  if (solid(dt) || others()) return;
  // The stop circle
  const g = goal(); if (!g) return; const d = Math.hypot(G.x - g.x, G.z - g.z);
  if (G.hold > 0) { G.hold -= dt; if (!G.passed && G.hold < .75) { G.passed = true; if (load) toss(inHand(person(j.who), j.item)); else toss(null); } if (G.hold <= 0) { G.passed = false; load ? delivered() : loaded(); } }
  else if (d < T.ring && G.y <= 0) { if (fast < T.slow) { G.hold = 1.35; G.passed = false; } else if (G.clock - G.warned > 1.2) { G.warned = G.clock; say('Slow down!'); } }
}
function solid(dt) { // walls, trees and water. Hard hits crash, soft ones slide along.
  const f = unwarp(G.x, G.z), fx = Math.sin(G.h), fz = -Math.cos(G.h), nose = unwarp(G.x + fx * .5, G.z + fz * .5);
  if (city.wet(...nose) && G.y < .5) { crash('lake'); return true; }
  const t = city.touch(f[0], f[1], 1.25, .5); if (!t) return false;
  const [nx, nz] = city.bendNormal(...f, t[0], t[1]), into = -(fx * nx + fz * nz) * G.v, w = warp(f[0] + t[0] * t[2], f[1] + t[1] * t[2]);
  if (into > T.smash) { crash('wall'); return true; }
  [G.x, G.z] = w; if (into < .2) return false;
  if (G.clock - G.scrape > .5) { kick(.08 + into * .06); G.shake = Math.max(G.shake, .1 + into * .07); sfx(into > 2.5 ? 'thud' : 'scrape'); puff(G.x + fx, .3, G.z + fz, 2, .5); } G.scrape = G.clock;
  if (G.v < 0) { G.v = 0; return false; }
  const s = fx * -nz + fz * nx >= 0 ? 1 : -1, slide = heading(-nz * s, nx * s); G.h += turnTo(G.h, slide) * (1 - Math.exp(-5 * dt)); G.v = Math.max(Math.min(G.v, 2), G.v - into * 5 * dt); return false;
}
const CHEER = ['Bach gaya!', 'Close one!', 'Arre baap re!', 'Side please!'];
function others() { // everything standing or moving on the street
  const fx = Math.sin(G.h) * G.v, fz = -Math.cos(G.h) * G.v;
  for (const list of [still, goats, autos]) for (const o of list) {
    if (!near(o, 7) || (list == still ? !awake(o) : list == goats ? !o.live : !o.a)) continue;
    if (o.k == 'pothole') { if (G.clock > o.wait && G.y < .1 && Math.hypot(o.x - G.x, o.z - G.z) < 1 && Math.abs(G.v) > 2) { o.wait = G.clock + 2; G.vy = 2; G.y = .01; kick(.5 + G.v * .025); G.shake = .7; sfx('thud'); say('Pothole!'); } continue; }
    if (o.k == 'breaker') {
      const p = unwarp(G.x, G.z), a = Math.abs(o.up ? p[1] - o.f[1] : p[0] - o.f[0]), b = Math.abs(o.up ? p[0] - o.f[0] : p[1] - o.f[1]);
      if (G.clock > o.wait && a < .5 && b < ROAD && G.y <= 0) { o.wait = G.clock + 1.5; if (G.v > 9) { G.vy = 2.2 + G.v * .22; G.y = .01; kick(.3 + (G.v - 9) * .09); earn(10, 'Hawa mein!'); } else { G.vy = 1; G.y = .01; } sfx('thud'); } continue;
    }
    const { hit, gap } = meet(o); if (G.y > .9) continue;
    if (hit) {
      const close = -((fx - (o.vx || 0)) * hit[0] + (fz - (o.vz || 0)) * hit[1]); if (close > T.hit) { crash(o.k); return true; }
      G.x += hit[0] * hit[2]; G.z += hit[1] * hit[2]; G.v *= .9; if (o.k == 'goat') o.scared = 2; if (o.k == 'auto') o.v = 0;
      if (G.clock > o.wait) { o.wait = G.clock + 1; kick(.2); sfx(o.k == 'cow' ? 'moo' : 'thud'); if (o.k == 'cow') say('Moo.'); if (o.k == 'auto') say('Arre bhai!'); }
    } else if (gap < .75 && G.v > 6.5 && G.clock > o.wait) { const d = (o.x - G.x) * fx + (o.z - G.z) * fz; if (d < 0) { o.wait = G.clock + 6; earn(5, any(CHEER)); } }
  }
  return false;
}
function earn(n, text) { save.cash += n; today.cash += n; say(`${text} +₹${n}`); }
function honk() {
  if (G.mode != 'ride' || G.honk > 0) return; G.honk = .7; sfx('horn'); const fx = Math.sin(G.h), fz = -Math.cos(G.h);
  for (const o of [...goats, ...still]) { const dx = o.x - G.x, dz = o.z - G.z, d = Math.hypot(dx, dz); if (d < 28 && dx * fx + dz * fz > -2) { if (o.k == 'goat') o.scared = 2.4; if (o.k == 'cow' && d < 13 && !o.told && awake(o)) { o.told = 1; say("Cow doesn't care"); } } }
}

/* ---------- Crash: everything becomes a loose tumbling body ---------- */
function crash(cause) {
  const load = carrying(), k = load ? G.job.item : null; G.mode = 'crash'; G.cause = cause; G.after = 0; G.lost = load; G.hold = 0; G.shake = calm ? 0 : 1.4; sfx('crash'); if (cause == 'lake') sfx('splash');
  const f = [Math.sin(G.h), -Math.cos(G.h)], hard = cause == 'tip' ? .75 : cause == 'lake' ? .9 : .4, tip = Math.sign(G.tilt || 1), right = [-f[1], f[0]];
  const loose = (m, up, spread, spin) => { scene.attach(m); const b = { m, half: m.half.clone(), v: new THREE.Vector3(f[0] * G.v * hard + rnd(spread), up, f[1] * G.v * hard + rnd(spread)), w: new THREE.Vector3(rnd(spin), rnd(spin), rnd(spin)), person: m.person }; G.bodies.push(b); return b; };
  if (load) { const m = items[k], b = loose(m, cause == 'tip' ? 2.6 : 5.5, .8, 6), q = tip * (cause == 'tip' ? 2.6 : .8); b.v.x += right[0] * q; b.v.z += right[1] * q; if (cause != 'tip') b.v.addScaledVector(new THREE.Vector3(f[0], 0, f[1]), G.v * .5); }
  loose(scooter, 1.8, 1, 3); crew.forEach(c => loose(c.m, 4 + Math.random() * 3, 2.8, 8));
  if (load) { const p = items[k].position; bits.forEach((b, i) => { b.visible = true; b.material.color.set(ITEMS[k].bits[i % 4]); b.position.copy(p); G.bodies.push({ m: b, half: b.half, v: new THREE.Vector3(f[0] * G.v * .5 + rnd(4), 2 + Math.random() * 5, f[1] * G.v * .5 + rnd(4)), w: new THREE.Vector3(rnd(9), rnd(9), rnd(9)) }); }); }
  puff(G.x, .5, G.z, 14, 1.5, cause == 'lake' ? '#dff6ff' : undefined); buzz(120); arrow.visible = false;
}
const AX = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)], UP = new THREE.Vector3(0, 1, 0), tq = new THREE.Quaternion(), tv3 = new THREE.Vector3();
function tumble(dt) {
  G.after += dt; street(dt);
  for (const b of G.bodies) {
    const p = b.m.position; b.v.y -= 15 * dt; p.addScaledVector(b.v, dt);
    const w = b.w.length(); if (w > .01) b.m.quaternion.premultiply(tq.setFromAxisAngle(tv3.copy(b.w).divideScalar(w), w * dt));
    let best = 0, dot = -1, reach = 0, sgn = 1; const f = unwarp(p.x, p.z), wet = city.wet(...f), base = wet ? -.55 : 0;
    AX.forEach((ax, i) => { const y = tv3.copy(ax).applyQuaternion(b.m.quaternion).y, e = b.half.getComponent(i); reach += Math.abs(y) * e; const q = b.person && i == 1 ? 0 : Math.abs(y); if (q > dot) { dot = q; best = i; sgn = Math.sign(y) || 1; } });
    if (p.y < base + reach) {
      if (wet) { if (!b.wet && b.half.y > .15) { b.wet = 1; puff(p.x, 0, p.z, 3, 1, '#dff6ff'); sfx('splash'); } b.v.y = ease(b.v.y, (base + reach - p.y) * 5 + Math.sin(G.after * 3 + p.x) * .2, 8, dt); b.v.x *= .96; b.v.z *= .96; b.w.multiplyScalar(.95); }
      else { p.y = reach; if (b.v.y < -2.5 && b.half.y > .2) puff(p.x, .1, p.z, 2, .6), sfx('bump'); b.v.y = b.v.y < -1 ? -b.v.y * .36 : 0; b.v.x *= .8; b.v.z *= .8; b.w.multiplyScalar(.72); }
      if (b.w.length() < 3) { tv3.copy(AX[best]).multiplyScalar(sgn).applyQuaternion(b.m.quaternion); tq.setFromUnitVectors(tv3, UP); const full = tq.clone().multiply(b.m.quaternion); b.m.quaternion.slerp(full, 1 - Math.exp(-9 * dt)); }
    }
    const t = city.touch(f[0], f[1], Math.max(.35, b.half.x + .2), .2);
    if (t) { const n = city.bendNormal(...f, t[0], t[1]), q = b.v.x * n[0] + b.v.z * n[1]; [p.x, p.z] = warp(f[0] + t[0] * t[2], f[1] + t[1] * t[2]); if (q < 0) { b.v.x -= n[0] * q * 1.4; b.v.z -= n[1] * q * 1.4; } }
    if (b.person) b.m.arms.forEach((a, i) => a.rotation.x = p.y > .5 && b.v.length() > 1.5 ? Math.PI + Math.sin(G.after * 22 + i * 2) * .9 : ease(a.rotation.x, 2.6 + i * .5, 4, dt));
  }
  if (G.lost ? G.after > 1.9 && !G.shown : G.after > 2.3) { if (G.lost) finish(); else { const at = backOnRoad(), j = G.job; reset(at, j); if (j?.phase == 'done') G.wait = 1; say(any(['Chalo, chalo!', 'Up, up, up!', 'Nobody saw that'])); } }
}

/* ---------- Drawing the current state ---------- */
let camReady = false; const cam = { p: V(), l: V() }, look = { yaw: 0, pitch: 0, held: false };
const HANDS = V();
function place(dt) {
  if (G.mode != 'crash') {
    rig.position.set(G.x, G.y + (G.y > 0 ? 0 : Math.abs(Math.sin(G.clock * 17)) * .014 * Math.min(Math.abs(G.v), 6) / 6), G.z); rig.rotation.y = -G.h;
    bike.rotation.z = -G.st * .19 * Math.min(1, Math.abs(G.v) / 7); bike.rotation.x = clamp(G.vy * .05, -.2, .3);
    cargo.rotation.z = -G.tilt - bike.rotation.z; // the lean on screen is exactly the lean that makes it fall
    crew.forEach((c, i) => {
      c.m.rotation.z = clamp(G.tilt * (.2 + i * .13), -.5, .5); c.m.position.y = c.at[1] + (G.y > 0 ? .1 + i * .06 : Math.sin(G.clock * 15 + i) * .008 * Math.min(1, Math.abs(G.v) / 3));
      const up = G.y > .15 && i != 1; c.m.arms.forEach(a => a.rotation.x = ease(a.rotation.x, up ? 2.9 : a.rest, 12, dt || .016));
    });
    crew[1].m.arms.forEach((a, j) => a.rotation.x = a.rest + (j ? -1 : 1) * G.st * .3);
  }
  act(dt || .016);
  const show = (o, on) => { o.m.visible = on && near(o, 125); return o.m.visible; };
  for (const o of still) if (show(o, awake(o)) && o.k == 'cow') o.m.rotation.z = Math.sin(G.clock * 1.4 + o.x) * .015;
  for (const g of goats) if (show(g, g.live)) { g.m.position.set(g.x, g.moving ? Math.abs(Math.sin(G.clock * (g.scared > 0 ? 18 : 11) + g.z)) * .1 : 0, g.z); const d = g.go || 1, q = heading(...bendDir(...g.base, g.up ? d : 0, g.up ? 0 : d)); g.h = q + Math.PI / 2; g.m.rotation.y = -g.h; }
  for (const o of autos) if (show(o, !!o.a)) { o.m.position.set(o.x, Math.abs(Math.sin(G.clock * 13 + o.i)) * .015, o.z); o.m.rotation.y = -o.h; }
  for (const p of folk) if (show(p, true)) { p.m.position.set(p.x, Math.sin(p.jump * Math.PI) * .7, p.z); if (near(p, 14)) p.h += turnTo(p.h, heading(G.x - p.x, G.z - p.z)) * .08; p.m.rotation.y = -p.h; }
  for (const d of dust) if (d.life > 0) { d.life -= dt * 1.7; d.position.x += d.v[0] * dt; d.position.y += d.v[1] * dt; d.position.z += d.v[2] * dt; d.scale.setScalar(d.size * (1.5 - d.life)); d.material.opacity = clamp(d.life, 0, 1) * .8; d.visible = d.life > 0; }
  // People at the shop and the door, the glowing circle, and the arrow above the scooter
  const j = G.job, g = goal(), time = performance.now() / 1000;
  if (j) {
    const who = person(j.who), wave = j.phase == 'carry' && Math.hypot(G.x - j.home.x, G.z - j.home.z) < 60, happy = j.phase == 'done';
    who.position.y = .8 * who.scale.x + (happy ? Math.abs(Math.sin(time * 8)) * .25 : 0); who.arms.forEach((a, i) => { a.rotation.x = happy && !fly ? 1.35 : wave ? 2.8 + Math.sin(time * 9 + i * 2) * .4 : .25; });
    keeper.arms.forEach(a => a.rotation.x = j.phase == 'fetch' ? 1.35 : .2);
  }
  if (fly) {
    const f = fly; f.t += dt / .6; const to = f.to || cargo.localToWorld(HANDS.set(0, f.m.half.y, 0)), t = clamp(f.t, 0, 1), e = t * t * (3 - 2 * t); f.m.position.lerpVectors(f.from, to, e); f.m.position.y += Math.sin(t * Math.PI) * .9; f.m.rotation.set(0, e * 6.28, 0);
    if (t >= 1) { if (!f.to) { cargo.add(f.m); f.m.position.set(0, f.m.half.y, 0); } f.m.rotation.set(0, 0, 0); fly = null; }
  }
  mark.visible = !!g && G.mode == 'ride' && !(G.hold > 0);
  if (g) { const c = j.phase == 'fetch' ? '#ffc21c' : '#e8257a'; mark.position.set(g.x, 0, g.z); if (mark.c != c) { mark.c = c; for (const m of [mark.ring, mark.fill, mark.pin]) m.material.color.set(c); mark.beam.material.uniforms.c.value.set(c); } mark.pin.position.y = 4.6 + Math.sin(time * 4) * .35; mark.pin.rotation.y = time * 2; mark.ring.scale.setScalar(1 + Math.sin(time * 5) * .03); }
  if (G.mode == 'ride' && g) {
    if (!G.way || (G.wayT -= dt) <= 0) { const h = [Math.sin(G.h), -Math.cos(G.h)]; G.way = city.route(unwarp(G.x, G.z), g.flat, h); G.wayT = .25; }
    const at = ahead(G.way.points, 15), d = Math.hypot(at[0] - G.x, at[1] - G.z); arrow.visible = Math.hypot(g.x - G.x, g.z - G.z) > 9 && !(G.hold > 0) && d > 2;
    const a = heading(at[0] - G.x, at[1] - G.z); arrow.h = arrow.h === undefined ? a : arrow.h + turnTo(arrow.h, a) * (1 - Math.exp(-9 * (dt || 1))); arrow.position.set(G.x, 3.05 + G.y + Math.sin(time * 5) * .06, G.z); arrow.rotation.set(0, -arrow.h, 0);
  } else arrow.visible = false;
  const s = G.mode == 'menu' ? 0 : 12; sun.target.position.set(G.x + Math.sin(G.cy ?? G.h) * s, 0, G.z - Math.cos(G.cy ?? G.h) * s); sun.position.set(sun.target.position.x + 22, 40, sun.target.position.z + 26);
  hills.position.set(G.x * .8, 0, G.z * .8); city.cull(G.x, G.z);
}
function ahead(points, d) { // world place d metres along the way
  for (let i = 1; i < points.length; i++) { const a = points[i - 1], b = points[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d <= l) return warp(lerp(a[0], b[0], d / l), lerp(a[1], b[1], d / l)); d -= l; }
  return warp(...points[points.length - 1]);
}
function clearView(want, x, z) { // walk from the scooter to where the camera wants to be, sliding along any wall on the way
  const n = 9, dx = (want.x - x) / n, dz = (want.z - z) / n, far = Math.hypot(want.x - x, want.z - z); let px = x, pz = z;
  for (let i = 0; i < n; i++) { px += dx; pz += dz; [px, pz] = outOfWall(px, pz, 1.7); }
  want.x = px; want.z = pz; want.y += clamp(far - Math.hypot(px - x, pz - z), 0, 6) * .5;
}
function outOfWall(x, z, r) { const f = unwarp(x, z), t = city.touch(f[0], f[1], r, .1); return t ? warp(f[0] + t[0] * t[2], f[1] + t[1] * t[2]) : [x, z]; }
function shoot(dt) {
  const tall = camera.aspect < 1, want = V(), see = V();
  if (!look.held && G.mode == 'ride' && Math.abs(G.v) > 1) { look.yaw = ease(look.yaw, 0, 2.2, dt); look.pitch = ease(look.pitch, 0, 2.2, dt); }
  if (G.mode == 'menu') { const a = G.h + Math.PI + .55 + Math.sin(G.clock * .35) * .4, r = tall ? 8.8 : 6.8; want.set(G.x - Math.sin(a) * r, 2.5, G.z + Math.cos(a) * r); see.set(G.x, tall ? .7 : 1.2, G.z); }
  else if (G.mode == 'crash') {
    const f = V(), n = Math.min(G.bodies.length, G.lost ? 6 : 5); for (const b of G.bodies.slice(0, n)) f.addScaledVector(b.m.position, 1 / n);
    const a = (G.cy ?? G.h) + .35 + G.after * .1, r = tall ? 9.8 : 7.8; want.set(f.x - Math.sin(a) * r, 5.2, f.z + Math.cos(a) * r); see.set(f.x, tall ? -1.6 : -.4, f.z); clearView(want, f.x, f.z);
  } else {
    G.cy += turnTo(G.cy, G.h + G.st * .12) * (1 - Math.exp(-(G.v < 0 ? 2 : 4.2) * dt));
    const a = G.cy + look.yaw, v = Math.max(0, G.v), back = (tall ? 7 : 6.2) + v * .07, up = (tall ? 4.5 : 3.7) + look.pitch * 5;
    want.set(G.x - Math.sin(a) * back, up + G.y * .3, G.z + Math.cos(a) * back); see.set(G.x + Math.sin(a) * 6.5, (tall ? .55 : 1.05) - look.pitch, G.z - Math.cos(a) * 6.5); clearView(want, G.x, G.z);
  }
  const k = G.mode == 'ride' ? 11 : 3.2;
  if (!camReady) { cam.p.copy(want); cam.l.copy(see); camReady = true; } else { cam.p.lerp(want, 1 - Math.exp(-k * dt)); cam.l.lerp(see, 1 - Math.exp(-k * dt)); }
  if (G.mode != 'menu') [cam.p.x, cam.p.z] = outOfWall(cam.p.x, cam.p.z, 1.3); // awnings and balconies stick out about a metre
  camera.position.copy(cam.p); G.shake = Math.max(0, (G.shake || 0) - dt * 2.4);
  if (!calm && G.shake) { camera.position.x += rnd(.12) * G.shake; camera.position.y += rnd(.12) * G.shake; }
  camera.lookAt(cam.l);
  const fov = (tall ? 68 : 57) + (G.mode == 'ride' ? clamp((G.v - 8) * 1.3, 0, 11) : 0);
  if (Math.abs(camera.fov - fov) > .05) { camera.fov = ease(camera.fov, fov, 4, dt); camera.updateProjectionMatrix(); }
}

/* ---------- Sound, all synthesised ---------- */
let ac, engine, muted = false;
function audioOn() {
  if (ac) { ac.resume?.(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
    o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 320; g.gain.value = 0; o.connect(f).connect(g).connect(ac.destination); o.start(); engine = { o, g, f };
  } catch { ac = null; }
}
function tone(type, f0, f1, dur, vol, at = 0) { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur); }
function noise(dur, vol, freq) { const n = ac.sampleRate * dur | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); f.frequency.value = freq; g.gain.value = vol; s.buffer = b; s.connect(f).connect(g).connect(ac.destination); s.start(); }
let lastBump = 0;
function sfx(k) {
  if (!ac || muted || EK.manual) return;
  if (k == 'horn') { for (const t of [0, .16]) { tone('square', 620, 600, .13, .09, t); tone('square', 780, 760, .13, .07, t); } }
  if (k == 'peep') { tone('square', 470, 460, .1, .04); tone('square', 470, 460, .18, .04, .15); }
  if (k == 'thud') { tone('sine', 150, 50, .2, .4); noise(.12, .25, 500); }
  if (k == 'scrape') noise(.2, .18, 1400);
  if (k == 'creak') tone('sawtooth', 210, 330, .3, .05);
  if (k == 'moo') tone('sawtooth', 150, 95, .7, .08);
  if (k == 'splash') noise(.9, .5, 1100);
  if (k == 'crash') { noise(.7, .8, 2400); tone('sine', 190, 35, .5, .6); [1900, 2600, 3300].forEach((f, i) => tone('triangle', f, f * .8, .35, .07, .08 + i * .09)); }
  if (k == 'bump' && ac.currentTime - lastBump > .09) { lastBump = ac.currentTime; tone('sine', 120, 45, .14, .22); }
  if (k == 'order') [880, 1175].forEach((f, i) => tone('triangle', f, f, .16, .14, i * .11));
  if (k == 'load') { tone('sine', 200, 90, .14, .3); [523, 784].forEach((f, i) => tone('triangle', f, f, .14, .14, .06 + i * .09)); }
  if (k == 'win') [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, .28, .18, i * .12));
}
function hum() { if (!engine) return; const on = G.mode == 'ride' && !muted && !stopped; engine.g.gain.setTargetAtTime(on ? .035 + .035 * clamp(Math.abs(G.v) / 6, 0, 1) : 0, ac.currentTime, .05); engine.o.frequency.setTargetAtTime(42 + Math.abs(G.v) * 6 + Math.sin(G.clock * 60) * 5, ac.currentTime, .04); }
const buzz = n => { try { navigator.vibrate?.(n); } catch {} };

/* ---------- Input ---------- */
const keys = {}; let padId = null, padX = 0, padSteer = 0;
const held = {}, knob = $('stick').firstElementChild;
const readKeys = () => { const k = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0); input.steer = k || padSteer; input.gas = !!(keys.ArrowUp || keys.KeyW || held.gas); input.brake = !!(keys.ArrowDown || keys.KeyS || held.brake); };
addEventListener('keydown', e => {
  if (/^Arrow|^Space$/.test(e.code)) e.preventDefault(); if (e.repeat) return; keys[e.code] = true; readKeys();
  if (e.code == 'Space' && document.activeElement?.tagName != 'BUTTON') honk();
  if (e.code == 'KeyM') bigMap($('atlas').hidden); if (e.code == 'KeyN') $('mute').click();
  if (e.code == 'KeyP' || e.code == 'Escape') { if (!$('atlas').hidden) bigMap(false); else pause(!stopped); }
  if ((e.code == 'Enter' || e.code == 'KeyR') && !$('end').hidden && document.activeElement?.tagName != 'BUTTON') $('again').click();
});
addEventListener('keyup', e => { keys[e.code] = false; readKeys(); });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; readKeys(); });
const pad = $('pad'), setPad = v => { padSteer = v; knob.style.transform = `translateX(${v * 50}px)`; readKeys(); };
pad.addEventListener('pointerdown', e => { if (padId !== null) return; padId = e.pointerId; padX = e.clientX; try { pad.setPointerCapture(padId); } catch {} e.preventDefault(); });
pad.addEventListener('pointermove', e => { if (e.pointerId === padId) { const d = clamp((e.clientX - padX) / 52, -1, 1); if (Math.abs(e.clientX - padX) > 52) padX = e.clientX - Math.sign(d) * 52; setPad(d); } });
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(t, e => { if (e.pointerId === padId) { padId = null; setPad(0); } });
for (const id of ['gas', 'brake', 'horn']) {
  const b = $(id), set = v => { held[id] = v; b.classList.toggle('on', v); readKeys(); if (v && id == 'horn') honk(); };
  b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {} set(true); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => set(false));
}
{ // drag anywhere else to look around, all the way round
  let id = null, x = 0, y = 0; const c = $('view');
  c.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; x = e.clientX; y = e.clientY; look.held = true; try { c.setPointerCapture(id); } catch {} });
  c.addEventListener('pointermove', e => { if (e.pointerId !== id) return; look.yaw += (e.clientX - x) * .009; look.pitch = clamp(look.pitch + (e.clientY - y) * .004, -.45, .8); x = e.clientX; y = e.clientY; });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) c.addEventListener(t, e => { if (e.pointerId === id) { id = null; look.held = false; look.yaw = Math.atan2(Math.sin(look.yaw), Math.cos(look.yaw)); } });
}
for (const t of ['contextmenu', 'gesturestart', 'dblclick']) addEventListener(t, e => e.preventDefault());

/* ---------- Map: the small round one turns with you, the big one has names ---------- */
let picture; const mini = $('mini'), DPR = Math.min(devicePixelRatio || 1, 2), thumbs = {};
function trace(g, k) { if (!G.way) return; g.beginPath(); for (let i = 1; i < G.way.points.length; i++) for (let t = 0; t <= 6; t++) { const a = G.way.points[i - 1], b = G.way.points[i], w = warp(lerp(a[0], b[0], t / 6), lerp(a[1], b[1], t / 6)); g.lineTo(...k(...w)); } g.lineJoin = g.lineCap = 'round'; }
function dot(g, x, y, r, fill, text) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#2b1230'; g.fill(); g.beginPath(); g.arc(x, y, r * .74, 0, 7); g.fillStyle = fill; g.fill(); if (text) { g.fillStyle = '#2b1230'; g.font = `800 ${r}px "Baloo 2",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y + r * .08); } }
function wedge(g, x, y, r, a) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, -r); g.lineTo(r * .72, r * .8); g.lineTo(0, r * .4); g.lineTo(-r * .72, r * .8); g.closePath(); g.fillStyle = '#fff'; g.strokeStyle = '#2b1230'; g.lineWidth = r * .32; g.lineJoin = 'round'; g.stroke(); g.fill(); g.restore(); }
function drawMini() {
  const s = Math.round(mini.clientWidth * DPR); if (!s || !picture) return; if (mini.width != s) mini.width = mini.height = s;
  const g = mini.getContext('2d'), c = s / 2, z = s / 150, a = -(G.cy ?? G.h), cos = Math.cos(a), sin = Math.sin(a), k = (x, y) => { x = (x - G.x) * z; y = (y - G.z) * z; return [c + x * cos - y * sin, c + x * sin + y * cos]; };
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#b9cf8a'; g.fillRect(0, 0, s, s);
  g.save(); g.translate(c, c); g.rotate(a); g.scale(z / city.PIC, z / city.PIC); g.translate(-(G.x + city.SPAN / 2) * city.PIC, -(G.z + city.SPAN / 2) * city.PIC); g.drawImage(picture, 0, 0); g.restore();
  const t = goal(); if (t) { trace(g, k); g.strokeStyle = '#2b1230'; g.lineWidth = 5.4 * DPR; g.stroke(); g.strokeStyle = G.job.phase == 'fetch' ? '#ffc21c' : '#ff4f9a'; g.lineWidth = 3 * DPR; g.stroke(); let [x, y] = k(t.x, t.z); const d = Math.hypot(x - c, y - c), m = c - 9 * DPR; if (d > m) { x = c + (x - c) / d * m; y = c + (y - c) / d * m; } dot(g, x, y, 7.5 * DPR, G.job.phase == 'fetch' ? '#ffc21c' : '#ff4f9a'); }
  const n = [c + Math.sin(a) * (c - 8 * DPR), c - Math.cos(a) * (c - 8 * DPR)]; g.fillStyle = '#2b1230'; g.beginPath(); g.arc(...n, 7 * DPR, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = `800 ${10 * DPR}px "Baloo 2",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', n[0], n[1] + DPR);
  wedge(g, c, c, 8 * DPR, G.h + a);
}
function drawAtlas(c = $('big'), small) { // small: the little picture on the start screen, without names
  const s = Math.round(c.clientWidth * DPR); if (!s) return; c.width = c.height = s; const g = c.getContext('2d'), crop = 2 * (HALF + 24), z = s / crop, k = (x, y) => [(x + crop / 2) * z, (y + crop / 2) * z], u = s / 380;
  g.drawImage(picture, (city.SPAN - crop) / 2 * city.PIC, (city.SPAN - crop) / 2 * city.PIC, crop * city.PIC, crop * city.PIC, 0, 0, s, s);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const t = goal(); if (t) { trace(g, k); g.strokeStyle = '#2b1230'; g.lineWidth = 8 * u; g.stroke(); g.strokeStyle = G.job.phase == 'fetch' ? '#ffc21c' : '#ff4f9a'; g.lineWidth = 4.6 * u; g.stroke(); }
  g.font = `700 ${12.5 * u}px "Baloo 2",sans-serif`; if (!small) for (const [name, cx, cy] of city.LABELS) { const [x, y] = k(...warp(...city.cellMid(cx, cy))); g.strokeStyle = '#fff6dc'; g.lineWidth = 3.4 * u; name.split(' ').forEach((w, i, l) => { const q = y + (i - (l.length - 1) / 2) * 12 * u; g.strokeText(w, x, q); g.fillStyle = '#2b1230'; g.fillText(w, x, q); }); }
  for (const i in SHOPS) { const p = city.shopSpot(i), [x, y] = k(p.sx, p.sz), r = (small ? 27 : 11) * u; g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#fff6dc'; g.fill(); g.clip(); if (thumbs[i]) g.drawImage(thumbs[i], x - r, y - r, 2 * r, 2 * r); g.restore(); g.beginPath(); g.arc(x, y, r, 0, 7); g.strokeStyle = '#2b1230'; g.lineWidth = 2 * u; g.stroke(); }
  if (t) { const [x, y] = k(t.x, t.z); if (G.job.phase == 'carry') dot(g, x, y, 10 * u, '#ff4f9a', '★'); else { g.beginPath(); g.arc(x, y, 14 * u, 0, 7); g.strokeStyle = '#ffc21c'; g.lineWidth = 4 * u; g.stroke(); } }
  if (!small) wedge(g, ...k(G.x, G.z), 11 * u, G.h);
}
function bigMap(on) { // also opens from the start screen
  const menu = G.mode == 'menu'; if (on && G.mode != 'ride' && !menu) return;
  stopped = on; $('atlas').hidden = !on; $(menu ? 'start' : 'hud').hidden = on; $('mapback').textContent = menu ? 'Back' : 'Back to riding'; if (on) drawAtlas(); hum();
}

/* ---------- Screens ---------- */
let stopped = false, msgT, noteT;
function say(t) { const m = $('msg'); m.textContent = t; m.classList.add('on'); clearTimeout(msgT); msgT = setTimeout(() => m.classList.remove('on'), 1000); }
const pic = (id, k) => { const i = $(id); if (thumbs[k]) i.src = thumbs[k].src; };
function showCard() { // the order card at the top
  const j = G.job, c = $('card'); c.hidden = !j || j.phase == 'done'; $('bal').hidden = $('time').hidden = !carrying(); $('skip').hidden = !j || j.phase != 'fetch'; if (c.hidden) return;
  const it = ITEMS[j.item], fetch = j.phase == 'fetch'; pic('thumb', j.item); c.classList.toggle('carry', !fetch);
  $('step').textContent = fetch ? 'Pick up' : 'Deliver'; $('what').textContent = fetch ? it.name : j.who.name; $('where').textContent = fetch ? `from ${SHOPS[j.item].name}` : `at ${j.who.where}`; $('load').textContent = it.name;
}
function note(j, p, sum) { // paid
  pic('npic', j.item); $('nwho').textContent = `${j.who.name} paid ₹${sum}`; $('nsay').textContent = `“${any(j.who.thanks)}”`; $('nstars').textContent = '★'.repeat(p.stars) + '☆'.repeat(3 - p.stars);
  $('npay').textContent = p.late ? 'Late, half pay' : `₹${p.base} for the order, ₹${p.tip} tip for speed`; $('note').hidden = false; clearTimeout(noteT); noteT = setTimeout(() => $('note').hidden = true, 5200);
}
const WHY = {
  tip: ['Dropped it', null],
  cow: ['Cow wins', ['The cow was here first.', 'Raju tried to negotiate with a cow.']],
  goat: ['Goat verdict', ['Pinky said "it will move". It did not move.', 'The goat is fine. The order is not.']],
  auto: ['Auto-matic', ['The auto driver says it was your mistake.', 'Raju and the auto both had right of way.']],
  cart: ['Fruit salad', ['You owe one fruit seller an apology.', 'Chotu was looking at the mangoes.']],
  wall: ['Hello, wall', ['Raju parked inside the wall.', 'Pinky wanted to go shopping anyway.']],
  lake: ['Swimming class', ['Only Chotu can swim.', 'The scooter is now a boat. A bad boat.']],
};
function finish() {
  G.shown = true; const j = G.job, w = WHY[G.cause]; $('etitle').textContent = w[0]; $('ewhy').textContent = (w[1] ? any(w[1]) + ' ' : '') + ITEMS[j.item].fell;
  $('edone').textContent = today.done; $('ecash').textContent = '₹' + today.cash; $('etotal').textContent = '₹' + save.cash; pic('epic', j.item); keepSave(); $('hud').hidden = true; $('end').hidden = false;
}
function hideAll() { for (const id of ['start', 'end', 'paused', 'atlas', 'note']) $(id).hidden = true; $('hud').hidden = false; stopped = false; padId = null; held.gas = held.brake = false; setPad(0); look.yaw = look.pitch = 0; }
function start() { audioOn(); hideAll(); reset(START); newJob(); say('New order!'); }
function again() { const j = G.job; audioOn(); hideAll(); if (!j) return start(); Object.assign(j, { phase: 'carry', cond: 1, t: j.limit }); reset(j.shop, j); say('Again!'); }
function other() { hideAll(); const at = backOnRoad(); reset(at); turn++; newJob(); }
function skip() { if (G.job?.phase != 'fetch' || G.hold > 0) return; turn++; newJob(); say('New order!'); }
function pause(on) { if (G.mode != 'ride' && on) return; stopped = on; $('paused').hidden = !on; $('hud').hidden = on || G.mode != 'ride'; hum(); }
$('play').onclick = start; $('again').onclick = again; $('other').onclick = other; $('skip').onclick = e => { e.currentTarget.blur(); skip(); }; $('pause').onclick = () => pause(true); $('resume').onclick = () => pause(false); mini.onclick = () => bigMap(true); $('mapback').onclick = () => bigMap(false); $('seemap').onclick = $('peek').onclick = () => bigMap(true);
$('mute').onclick = () => { muted = !muted; $('mute').textContent = muted ? 'Sound: off' : 'Sound: on'; };
document.addEventListener('visibilitychange', () => { if (document.hidden && G.mode == 'ride' && !stopped) pause(true); });

/* ---------- Loop ---------- */
const el = { bar: $('bar').firstElementChild };
function put1(id, v) { if (el[id] !== v) { el[id] = v; $(id).textContent = v; } }
let stood = 0; const touchy = matchMedia('(pointer: coarse)').matches;
function hudDraw() {
  const wait = G.mode == 'ride' && G.parked && !(G.hold > 0) && G.job && G.job.phase != 'done'; $('gas').classList.toggle('nudge', wait); // standing still: show how to set off
  if (!wait) stood = G.clock; else if (G.clock - stood > 3) { stood = G.clock - .5; say(touchy ? 'Hold Gas to go' : 'Up arrow to go'); }
  put1('cash', '₹' + save.cash); const j = G.job; if (!j) return; const g = goal(); if (g && G.way) put1('dist', Math.max(0, Math.round(G.way.length / 5) * 5) + ' m');
  if (carrying()) { const t = Math.max(0, Math.ceil(j.t)); put1('time', t ? t + ' s' : 'Late'); $('time').classList.toggle('low', t <= 10); put1('cond', Math.round(j.cond * 100) + '%'); el.bar.style.left = 50 + clamp(G.tilt / T.fall, -1, 1) * 47 + '%'; }
}
const STEP = 1 / 60;
function step(dt = STEP) { if (G.mode == 'ride') ride(dt); else if (G.mode == 'crash') tumble(dt); else if (G.mode == 'menu') { G.clock += dt; street(dt); } }
function size() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); if (!$('atlas').hidden) drawAtlas(); }
addEventListener('resize', size); size();
let prev = 0, acc = 0, tick = 0;
const smooth = { sharp: Math.min(devicePixelRatio || 1, 1.75), sum: 0, n: -40, before: 0, old: 0, done: false };
function keepSmooth(ms) { // slow device: draw less sharply, but only if that really helps (battery savers cap the speed whatever you do)
  const q = smooth; if (q.done || ms > 120) return; if (++q.n > 0) q.sum += ms; if (q.n < 70) return; const mean = q.sum / q.n; q.sum = q.n = 0;
  const set = v => { q.sharp = v; renderer.setPixelRatio(v); size(); q.n = -8; };
  if (q.before) { if (mean > q.before * .9) { set(q.old); q.done = true; return; } q.before = 0; }
  if (mean > 20.5 && q.sharp > .8) { q.before = mean; q.old = q.sharp; set(Math.max(.75, q.sharp * .74)); }
}
function frame(now) {
  if (!EK.manual) requestAnimationFrame(frame);
  if (!EK.manual && !stopped) keepSmooth(now - prev); const dt = Math.min(.05, (now - prev) / 1000 || 0); prev = now;
  if (stopped || G.mode == 'load') return;
  acc += dt * (G.mode == 'crash' && G.after < .45 && !calm ? .35 : 1); while (acc >= STEP) { step(); acc -= STEP; }
  place(dt); shoot(dt); if (G.mode == 'ride') { hudDraw(); if (tick++ % 2 == 0) drawMini(); } hum();
  renderer.render(scene, camera);
}
function takeThumbs() { // little pictures of the food for the cards and the map
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(24, 1, .1, 20), l = lights(s); l.position.set(2, 4, 3); s.background = new THREE.Color('#ffe3a3');
  const r = renderer.getPixelRatio(); renderer.setPixelRatio(1); renderer.setSize(128, 128, false);
  for (const k in items) { const m = items[k], h = Math.max(m.half.x * 1.25, m.half.y); s.add(m); m.position.set(0, 0, 0); m.rotation.set(0, .5, 0); c.position.set(0, h * 2.6, h * 5.8); c.lookAt(0, -h * .04, 0); renderer.render(s, c); const i = new Image(); i.src = renderer.domElement.toDataURL('image/png'); thumbs[k] = i; m.removeFromParent(); m.rotation.set(0, 0, 0); }
  renderer.setPixelRatio(r); size();
}
// Handle for automated tests and for Claude Code: EK.G is the live state, EK.step() advances 1/60 s.
const EK = window.EK = { T, ITEMS, SHOPS, CUSTOMERS, city, input, step, frame, start, again, other, skip, honk, newJob, reset, loaded, goal, price, renderer, scene, camera, still, goats, autos, folk, crew, smooth, keepSmooth, items, meet, awake, look, bigMap, thumbs, get save() { return save; }, set save(v) { save = v; }, get today() { return today; }, get turn() { return turn; }, set turn(v) { turn = v; }, get G() { return G; }, manual: false };
(async () => { // build the city in small pieces so the page never freezes
  const b = $('play'); let t = performance.now(); for (const p of city.build()) if (performance.now() - t > 40) { b.textContent = `Building the city ${Math.round(p * 100)}%`; await new Promise(r => setTimeout(r)); t = performance.now(); }
  callFolk(); picture = city.mapPicture(); takeThumbs(); Promise.all(Object.values(thumbs).map(i => i.decode().catch(() => {}))).then(() => { drawAtlas($('peek'), true); $('seemap').disabled = false; });
  Object.assign(G, { x: START.x, z: START.z, h: START.h, cy: START.h, st: 0, vy: 0, bodies: [] }); mount(); G.mode = 'menu';
  await Promise.race([loading, new Promise(r => setTimeout(r, 8000))]); // wait for the characters, but never more than 8 seconds
  if (G.mode == 'menu') mount(); b.disabled = false; b.textContent = save.done ? 'Back to work' : 'Start work';
})().catch(e => { console.error(e); $('play').textContent = 'Something broke. Reload the page.'; });
requestAnimationFrame(frame);
}
