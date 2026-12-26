/* Ek Scooter, Chaar Log: open city deliveries, single player.
   Order: tuning, scene, crew, street life, orders, riding, crash, drawing, camera, sound, input, map, screens, loop.
   The city is in city.js, the orders in orders.js, models in things.js, Blender characters in friends.js. */
import * as THREE from 'three';
import { FRIENDS, loadFriend, friend, pose, push as shove } from './friends.js';
import { Build, clamp, lerp, ease, turnTo, rng, pick, air } from './kit.js';
import * as city from './city.js';
import { ITEMS, FIRST_ITEMS, SHOPS, CUSTOMERS, PLACES, NAKAS, RAMPS, FINES, FUEL_PRICE, CHAI_PRICE, TEST_PRICE, UPGRADES, PAINTS, PAINT_PRICE, EXTRAS, RANKS, SKILLS, SHOUTS, DEALS, SPECIALS, CALLS, RACES, RIVALS, FEASTS, FEAST } from './orders.js';
import * as daily from './daily.js';
import { makeScooter } from './scooter.js';
import { itemMesh, rider, spawn, policeBike, rivalBike, flagGate } from './things.js';
import { makeTraffic, live } from './traffic.js';
import { makeRail } from './rail.js';
import { makeMess } from './crash.js';
import { makeFestival, feastFor } from './festival.js';
import { makeBand } from './music.js';
import { makeSky, makeBirds, spotTexture, DAY_START, DAY_LENGTH } from './sky.js';
{
const $ = id => document.getElementById(id);
const { P, N, HALF, ROAD, warp, unwarp, heading, bendDir, DIRS, line, RAIL } = city;

/* ---------- Tuning: change the feel of the game here ---------- */
const T = {
  slow: 3, top: 16, back: 2.6,       // speed in m/s with the smallest push on the stick, with a full push, backwards
  cruise: 7.5,        // let go of the gas and it glides down to this speed, then keeps rolling until you brake. It never speeds up by itself
  accel: 7, brake: 15,
  roll: .35, wind: .07, // how gently it loses speed when you let go: roll + wind x speed, in m/s2
  coast: 3.5,         // the same on grass, where the ground holds the wheels
  smooth: 9, bite: 12, // how softly the pull of the engine and the bite of the brake build up. Higher is more sudden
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
  ring: 4.6, enter: 10, // size of the stop circle, and the fastest you may enter it
  pace: 7.8, spare: 11, // time allowed = street distance / pace + spare seconds
  range: 2300,        // metres on a full tank. Petrol is only used after your first delivery
  push: 5,            // speed with an empty tank, when the friends push
  chai: 45,           // seconds of steady hands after a chai
  police: true, limit: 12, // police stop you above this speed (12 m/s is 43 km/h). They start after 2 deliveries
  feasts: true, // festivals: true for their turns and real dates, false for none, or a name. The address with ?festival=diwali shows one at once
};
{ const k = new URLSearchParams(location.search).get('festival'); if (Object.hasOwn(FEASTS, k)) T.feasts = k; }
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const V = () => new THREE.Vector3(), rnd = a => (Math.random() * 2 - 1) * a, any = a => a[Math.random() * a.length | 0];

/* ---------- Scene ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene();
const lights = s => { s.add(new THREE.HemisphereLight('#dff4ff', '#c98a5a', 1.9)); const l = new THREE.DirectionalLight('#fff0c8', 3.1); s.add(l, l.target); return l; };
scene.fog = new THREE.Fog('#f7dfb6', 60, 215);
const sun = new THREE.DirectionalLight(), soft = new THREE.HemisphereLight(); scene.add(sun, sun.target, soft); // sky.js sets their colours
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0012; sun.shadow.normalBias = .04;
Object.assign(sun.shadow.camera, { left: -31, right: 31, top: 31, bottom: -31, near: 1, far: 130 });
const camera = new THREE.PerspectiveCamera(62, 1, .25, 330);
const hills = (() => { // hazy skyline that travels with you, so the town never ends in nothing
  const p = [], c = [], R = rng(12), a = new THREE.Color('#e2dcd6'), b = new THREE.Color('#cdd3d6');
  for (let i = 0; i < 44; i++) { const q = i / 44 * Math.PI * 2 + R() * .1, w = 26 + R() * 34, h = 9 + R() * 22, r = 235, x = Math.sin(q), z = Math.cos(q), k = R() < .5 ? a : b; for (const [u, y] of [[-w, -8], [w, -8], [w * .2 * (R() - .5), h]]) { p.push(x * r + z * u, y, z * r - x * u); c.push(k.r, k.g, k.b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = 32; scene.add(m); return m;
})();
scene.add(city.group);
const sky = makeSky(scene, sun, soft, hills); let day = DAY_START, birds = null; // day: seconds, see sky.js

/* ---------- The scooter and its crew ---------- */
const rig = new THREE.Group(), bike = new THREE.Group(), cargo = new THREE.Group(), scooter = makeScooter();
const crew = [
  { name: 'Chotu', m: rider('#ffc21c', '#7a1f6b', '#1f1722', { size: .72, stand: true, arms: 1.9 }) },
  { name: 'Raju', m: rider('#e8257a', '#2d56b3', '#1f1722', { helmet: '#ff8a1c', arms: 1.3 }) },
  { name: 'Pinky', m: rider('#7a3fb0', '#ffc21c', '#1f1722', { plait: true, arms: 1.35 }) },
  { name: 'Bunty', m: rider('#3f9142', '#5a4034', '#1f1722', { size: 1.12, arms: -1.1 }) },
];
let pusher = rider('#3f9142', '#5a4034', '#1f1722', { size: 1.12, stand: true, arms: 1.45 }); pusher.visible = false; scene.add(pusher); // Bunty, when the tank is empty
// Blender characters, see friends.js. The code-made riders above stay in place if a file does not load.
const loading = Promise.all(crew.map(c => { const who = c.name.toLowerCase(); c.at = FRIENDS[who].at; return loadFriend(who).then(f => { c.next = friend(f); if (who == 'bunty') { pusher.removeFromParent(); pusher = friend(f, { walking: true }); pusher.visible = false; scene.add(pusher); } }).catch(e => console.warn(c.name + ' did not load, using the simple one.', e)); }));
const hug = { half: null, lean: 0, at: null }; // what Bunty holds on to
function act(dt) { // reads the state of the ride and never changes it
  const lean = Math.abs(G.tilt), crash = G.mode == 'crash', time = G.clock + (G.after || 0);
  const load = !crash && carrying() && items[G.job.item].parent == cargo ? Object.assign(hug, { half: items[G.job.item].half, lean: cargo.rotation.z, at: cargo.position }) : null;
  crew.forEach((c, i) => {
    const m = c.m; if (!m.mesh) return;
    const b = crash && G.bodies.find(q => q.m == m), speed = b ? b.sit ? 0 : b.v.length() : G.v;
    const mood = chat ? (cops.some(c => c.talk) ? 'worried' : 'calm') : crash ? (b?.sit > .3 ? 'dazed' : 'scream') : G.mode == 'menu' ? 'calm' : lean > .5 || G.y > .45 ? 'scream' : lean > .26 || G.y > .1 || (carrying() && G.job.t <= 0) ? 'worried' : 'calm';
    const look = G.mode == 'ride' && i == 3 && G.grip > 0 || G.mode == 'ride' && lean > .24 && (lean > .5 || Math.sin(time * 4 + i) > -.3);
    pose(m, { dt, time, mood, look, crash, sit: b?.sit || 0, speed, steer: G.st, bar: scooter.bar, air: fest.party > 0 && G.mode == 'ride' ? .35 + Math.sin(time * 13 + i) * .3 : G.y, load });
  });
}
scene.add(rig); rig.add(bike);
const items = {}; for (const k in ITEMS) items[k] = itemMesh(k); // one of each, moved between shop, scooter and customer
const under = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: spotTexture(), color: '#2f7bff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); under.position.y = .09; under.renderOrder = 42; under.visible = false; rig.add(under);
function dressUp() { scooter.dress(PAINTS[save.paint]?.[1], save.up, save.worn); under.visible = save.worn.includes('glow'); } // paint, upgrades and extras on the scooter, see scooter.js
function mount() {
  dressUp();
  for (const c of crew) if (c.next) { c.m.removeFromParent(); c.m = c.next; c.next = null; }
  bike.add(scooter, cargo); scooter.whole(); cargo.position.set(0, .87, 1.46);
  for (const c of crew) { bike.add(c.m); c.m.position.set(...c.at); c.m.rotation.set(0, 0, 0); c.m.arms.forEach(a => a.rotation.set(a.rest, 0, 0)); }
  crew.forEach((c, i) => c.m.front = crew[i - 1]?.m);
}
const mess = makeMess({ scene, sfx: k => sfx(k), wet: (x, z) => city.wet(...unwarp(x, z)) }), puff = mess.puff; // everything that breaks, spills and smokes, see crash.js

const wind = (() => { // thin streaks rushing past when you ride fast
  const n = 22, g = new THREE.BufferGeometry(), a = new Float32Array(n * 6), list = Array.from({ length: n }, (_, i) => ({ q: i * 2.4, r: 2.6 + (i * 7 % 10) * .28, z: i * 1.31 % 16, l: 1 + i % 4 * .5 })); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })); m.frustumCulled = false; m.renderOrder = 43; m.visible = false; scene.add(m);
  m.blow = dt => { const k = calm || G.mode != 'ride' ? 0 : clamp((G.v - 12.5) / 5, 0, 1); m.visible = k > .02; if (!m.visible) return; m.material.opacity = k * .42; m.position.set(G.x, 1.6, G.z); m.rotation.y = -(G.cy ?? G.h); list.forEach((s, i) => { s.z = (s.z + G.v * 1.9 * dt) % 16; const x = Math.cos(s.q) * s.r, y = Math.abs(Math.sin(s.q)) * s.r * .8 - .9; a.set([x, y, s.z - 9, x, y, s.z - 9 - s.l], i * 6); }); g.attributes.position.needsUpdate = true; };
  return m;
})();

/* ---------- Street life: autos drive around, goats wander, the rest stays put ---------- */
let G = { mode: 'load', clock: 0, tilt: 0, x: 0, z: 0, h: 0, v: 0, y: 0, vy: 0, st: 0, pull: 0 };
const START = (() => { const s = city.shopSpot('biryani'), f = [s.flat[0], s.flat[1] + 44], w = warp(...f); return { x: w[0], z: w[1], h: heading(...bendDir(...f, 0, -1)), flat: f }; })();
const still = [], goats = [], autos = [], folk = [], nakas = [];
const near = (o, d) => Math.abs(o.x - G.x) < d && Math.abs(o.z - G.z) < d;
let herd = 0; const ALIVE = { cow: 1, goat: 1, auto: 1 };
function put(o, k) { o.k = k; o.m = ALIVE[k] ? makeTraffic(k, k == 'cow' ? +!!o.tone + 2 * herd++ : k == 'auto' ? o.i : herd++) : spawn(k); o.m.visible = false; o.wait = 0; scene.add(o.m); return o; }
function fix(o) { [o.x, o.z] = warp(...o.f); o.m.position.set(o.x, 0, o.z); o.m.rotation.y = -o.h; return o; }
{ // same places every time, so you learn the town
  const onStreet = ({ i, j, d, t }, off) => d == 2 ? [line(i) + off, line(j) + t] : [line(i) + t, line(j) + off], along = (q, f) => heading(...bendDir(...f, q.d == 2 ? 0 : 1, q.d == 2 ? 1 : 0));
  for (const q of RAMPS) { const f = onStreet(q, 0); still.push(fix(put({ f, rank: .5, h: along(q, f), up: q.d == 2 }, 'ramp'))); }
  for (const q of NAKAS) { const f = onStreet(q, q.side * 4.85), p = onStreet({ ...q, t: q.t + 2 }, q.side * 6.5), o = fix(put({ f, rank: .5, h: along(q, f) }, 'naka')); o.stand = warp(...p); still.push(o); nakas.push(o); }
  const R = rng(2026), keep = [START.flat, ...Object.keys(SHOPS).map(k => city.shopSpot(k).flat), ...CUSTOMERS.map(c => city.homeSpot(c).flat), ...Object.keys(PLACES).map(k => city.placeSpot(k).flat), ...still.map(o => o.f)];
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) for (const d of [1, 2]) if (city.hasRoad(i, j, d)) {
    const up = d == 2, spotAt = (t, off) => up ? [line(i) + off, line(j) + t] : [line(i) + t, line(j) + off]; let bump = 0;
    for (const t0 of [17, 29, 41]) {
      const t = t0 + (R() - .5) * 5, r = R(), side = R() < .5 ? -1 : 1, rank = R(), q = R(); if (R() < .3) continue;
      const free = (f, m) => keep.every(k => Math.hypot(k[0] - f[0], k[1] - f[1]) > m), h = f => heading(...bendDir(...f, up ? 0 : 1, up ? 1 : 0));
      if (r < .32) { const f = spotAt(t, side * (t0 == 29 ? R() * .9 : 2.5 + R() * .8)); if (free(f, 9) && !still.some(o => o.k == 'cow' && Math.hypot(o.f[0] - f[0], o.f[1] - f[1]) < 10)) still.push(fix(put({ f, rank, tone: q < .4, h: h(f) + (q < .75 ? Math.PI / 2 : 0) + (side < 0 ? Math.PI : 0) }, 'cow'))); }
      else if (r < .62) { const f = spotAt(t, side * (1 + R() * 2.6)); if (free(f, 7)) still.push(fix(put({ f, rank: rank * .8, h: h(f) }, 'pothole'))); }
      else if (r < .76) { const f = spotAt(t, side * 4.5); if (free(f, 11)) still.push(fix(put({ f, rank: rank * .7, h: h(f) }, 'cart'))); }
      else if (r < .88 && !bump && t0 != 29) { const f = spotAt(t, 0); if (free(f, 8)) { bump = 1; still.push(fix(put({ f, rank: rank * .6, h: h(f), up }, 'breaker'))); } }
      else if (r >= .88) { const f = spotAt(t, 0); if (free(f, 10)) for (let e = 0, n = 2 + (R() * 2 | 0); e < n; e++) goats.push(put({ up, rank, base: spotAt(t + e * 1.2, 0), off: side * (4.4 + R()), go: -side, rest: R() * 4, scared: 0, h: 0, x: 0, z: 0 }, 'goat')); }
    }
  }
}
{ // nothing stands or wanders on the railway crossings
  const busyTrack = f => { const j = Math.round((f[1] + HALF) / P); return Math.abs(f[1] - line(j)) < 8 && Math.abs(f[0] - RAIL.x) < 13; };
  for (let i = still.length; i--;) if (busyTrack(still[i].f)) { still[i].m.removeFromParent(); still.splice(i, 1); } for (let i = goats.length; i--;) if (busyTrack(goats[i].base)) { goats[i].m.removeFromParent(); goats.splice(i, 1); }
}
const rail = makeRail(scene);
const fest = makeFestival(scene, { sfx: k => sfx(k), puff, splash: mess.splash, calm, keep: [...Object.keys(SHOPS).map(k => city.shopSpot(k).flat), ...CUSTOMERS.map(c => city.homeSpot(c).flat), ...Object.keys(PLACES).map(k => city.placeSpot(k).flat)], posts: nakas.map(o => o.f) }); // see festival.js
function callFolk() { // once the city stands
  for (const [i, f] of city.FOLK.entries()) { const w = warp(...f); folk.push(Object.assign(put({ hx: w[0], hz: w[1], x: w[0], z: w[1], jump: 0, h: i * 1.7 }, 'folk' + i % 4))); }
  folk.push(...cops);
}
const cops = [0, 1, 2].map(i => { const m = rider(i == 1 ? '#fffaf0' : '#c9a25a', '#a07c3c', '#1f1722', { stand: true, mo: i != 2, bun: i == 2, cap: i == 1 ? '#fffaf0' : '#8a3a2a', arms: .2 }); scene.add(m); return { m, k: 'cop', base: .8, hx: 999, hz: 999, x: 999, z: 999, jump: 0, h: 0 }; }); // policemen on duty. Like everybody, they jump clear
const busy = () => clamp(level() / 12, 0, 1), awake = o => !o.gone && o.rank < .45 + .55 * busy(); // the town fills up as you deliver more
const SHAPE = { cow: [[0, 0, .5], [-.6, 0, .42], [.6, 0, .4], [-1.05, 0, .24]], cart: [[0, .55, .66], [0, -.55, .66]], auto: [[0, .55, .66], [0, -.6, .6]], rival: [[0, -.75, .36], [0, .05, .4], [0, .85, .4]], goat: [[0, 0, .3]], naka: [[0, .7, .4], [0, 0, .4], [0, -.7, .4]] }; // solid circles: right, back, radius
const SCOOTER = [[0, -.78, .34], [0, .1, .36], [0, .95, .36]];
const L = 7.6, LANE = 2.7;
function autoGo(o) { // choose where to turn next
  const ways = [0, 1, 2, 3].filter(d => d != (o.d + 2) % 4 && city.hasRoad(o.b[0], o.b[1], d) && !fest.shuts(o.b, [o.b[0] + DIRS[d][0], o.b[1] + DIRS[d][1]])); o.next = pick(o.R, ways.length ? ways : [(o.d + 2) % 4]);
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
    const a = [o.R() * (N + 1) | 0, o.R() * (N + 1) | 0], d = o.R() * 4 | 0; if (!city.hasRoad(...a, d) || fest.shuts(a, [a[0] + DIRS[d][0], a[1] + DIRS[d][1]])) continue;
    Object.assign(o, { a, d, b: [a[0] + DIRS[d][0], a[1] + DIRS[d][1]], s: o.R() * (P - 2 * L), v: 6, stuck: 0, brave: 0 });
    if (d % 2 && Math.min(a[0], o.b[0]) == RAIL.c && Math.abs(L + o.s - P / 2) < 9) { o.a = null; continue; } // never on the railway
    const w = warp(...autoSpot(o, Math.min(o.s, P - 2 * L))), g = Math.hypot(w[0] - G.x, w[1] - G.z);
    if ((hidden ? g > 75 : g > 22) && g < 150 && autos.every(q => q == o || !q.a || Math.hypot(q.x - w[0], q.z - w[1]) > 12)) { [o.x, o.z] = w; autoGo(o); return; }
  }
  o.x ??= 999; o.z ??= 999;
}
for (let i = 0; i < 12; i++) autos.push(put({ R: rng(900 + i), i, x: 999, z: 999, h: 0, vx: 0, vz: 0 }, 'auto'));
function gateFor(o) { // metres from an auto to the closed gate in front of it, or nothing
  if (o.d % 2 == 0 || Math.min(o.a[0], o.b[0]) != RAIL.c || !rail.shut[o.a[1]]) return; const left = P / 2 - RAIL.gate - 1.9 - L - o.s; if (left > -.8) return Math.max(0, left);
  const track = P / 2 - 4.2 - L - o.s; if (track > -.9 && rail.closed(o.a[1])) return Math.max(0, track); // already between the gates: stop before the rails
}
const onTrack = (o, w) => { const f = unwarp(o.x, o.z), j = Math.round((f[1] + HALF) / P); return Math.abs(f[1] - line(j)) < 8 && Math.abs(f[0] - RAIL.x) < w ? j : -1; };
function trains(dt) {
  if (rail.waits > 5) for (const o of autos) if (o.a && onTrack(o, 3.6) >= 0) autoPlace(o, true); // an auto that cannot get off the track must not hold up the town
  const here = [G.mode == 'crash' ? G.mid : G, G.rival, G.cop?.run ? G.cop : null, ...autos.filter(o => o.a)].filter(Boolean).map(o => onTrack(o, 3.6)), was = rail.waits;
  rail.step(dt, level() >= 2, j => here.includes(j)); if (was < .3 && rail.waits >= .3) { sfx('train'); if (onTrack(G, 3.6) >= 0) say('The train waits for you!', 1600); }
  const f = unwarp(G.x, G.z), j = clamp(Math.round((f[1] + HALF) / P), 0, N), far = Math.hypot(f[0] - RAIL.x, f[1] - line(j)); if (rail.shut[j] && far < 60) { if (!rail.told) { rail.told = 1; sfx('train'); } if ((rail.bell = (rail.bell || 0) - dt) <= 0) { rail.bell = .42; sfx('bell'); } if (rail.passing(j) && (rail.clack = (rail.clack || 0) - dt) <= 0) { rail.clack = .3; sfx('clack'); } } else rail.told = 0;
}
function street(dt) {
  trains(dt); if (G.mode == 'ride' || G.mode == 'crash') rivalRides(dt);
  const many = 5 + Math.round(7 * busy());
  for (const o of autos) {
    o.on = o.i < many; if (!o.on) { o.x = o.z = 999; o.a = null; continue; }
    if (!o.a || Math.hypot(o.x - G.x, o.z - G.z) > 165) autoPlace(o, !!o.a); if (!o.a) continue;
    const fx = Math.sin(o.h), fz = -Math.cos(o.h), turning = o.s > P - 2 * L - 5; let want = turning ? 4.4 : 6.4;
    const watch = (x, z, reach) => { const dx = x - o.x, dz = z - o.z, a = dx * fx + dz * fz, b = Math.abs(dx * fz - dz * fx); if (a > 0 && a < reach && b < 1.75) want = Math.min(want, a < reach * .62 ? 0 : 2.4); };
    watch(G.x, G.z, 9.5); if (G.mode == 'crash') watch(G.mid.x, G.mid.z, 9.5); // they also stop for a crash
    if (o.brave > 0) o.brave -= dt; else for (const q of autos) if (q != o && q.a) watch(q.x, q.z, 7);
    for (const g of goats) if (g.live && near(g, 60)) watch(g.x, g.z, 6); const gate = gateFor(o); if (gate !== undefined) { want = Math.min(want, gate * 1.1); o.stuck = 0; if (gate < 1) o.jam = 0; }
    o.jam = o.v < .4 && near(o, 8) && Math.abs(G.v) < 2.5 && !G.parked && !(G.hold > 0) ? (o.jam || 0) + dt : Math.max(0, (o.jam || 0) - dt * .7); // you and an auto block each other: after 4 seconds you can squeeze past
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
const FRESH = () => ({ cash: 0, done: 0, best: 0, fuel: 1, licence: false, up: {}, paint: 0, paints: [0], extras: [], worn: [], horn: 'plain', met: false, music: true, special: {}, daily: {} });
function tidy(v) { const f = FRESH(); for (const k in f) if (v[k] == null || typeof v[k] != typeof f[k] || Array.isArray(v[k]) != Array.isArray(f[k])) v[k] = f[k]; return v; } // older saves have fewer things in them
let save = FRESH(); try { save = tidy(JSON.parse(localStorage.getItem('ek-city') || '{}')); } catch {}
let run = null; // today's challenge while it is being played: the same scooter and the same streets for everybody
const level = () => run ? 12 : save.done, law = () => T.police && !run && save.done >= 2;
const up = k => run ? 0 : save.up[k] || 0, rank = () => RANKS.filter(r => save.done >= r[0]).pop()[1];
const steady = () => (1 - .1 * up('carrier')) * (G.chai > 0 ? .7 : 1) * (G.grip > 0 ? .35 : 1); // how much of every throw reaches the food
const keepSave = () => { try { localStorage.setItem('ek-city', JSON.stringify(save)); } catch {} };
let turn = save.done, lastHomes = [], lastItem = '', today = { cash: 0, done: 0 };
const carrying = () => !!G.job && G.job.phase == 'carry'; const shopOf = item => ITEMS[item].shop || item;
function newJob(kind, to) { // to: number of the customer, only for the daily challenge
  const item = kind || (turn < FIRST_ITEMS.length ? FIRST_ITEMS[turn] : any(Object.keys(ITEMS).filter(k => k != lastItem && !ITEMS[k].to))), it = ITEMS[item], shop = city.shopSpot(shopOf(item)), n = save.done;
  const all = CUSTOMERS.map((c, i) => { const s = city.homeSpot(c); return { i, s, len: city.route(shop.flat, s.flat).length }; });
  const lo = n < 2 ? 70 : 120, hi = n < 2 ? 190 : n < 5 ? 270 : 420, fit = all.filter(q => q.len > lo && q.len < hi && !lastHomes.includes(q.i)), who = name => CUSTOMERS.findIndex(c => c.name == name), names = it.to ? [...it.via, it.to].map(who) : [], c = all[names[0] ?? to] || any(fit.length ? fit : all);
  const stops = (names.length ? names : [c.i]).map(i => all[i]); let len = c.len; for (let i = 1; i < stops.length; i++) len += city.route(stops[i - 1].s.flat, stops[i].s.flat).length;
  lastItem = item; lastHomes = [c.i, ...lastHomes].slice(0, 4);
  G.job = { item, shop, stops, leg: 0, home: c.s, who: CUSTOMERS[c.i], len, limit: Math.ceil((len / T.pace + T.spare + 4 * (stops.length - 1)) * (run?.rule.limit || 1)), bonus: 0, phase: 'fetch', cond: 1, t: 0 }; G.job.t = G.job.limit; G.saved = false; G.hold = 0; G.way = G.deal = null;
  feast(); onDuty(); dress(); sfx('order'); showCard(); return G.job;
}
const lastLeg = j => j.leg >= j.stops.length - 1;
const stopAt = () => G.job && (G.job.phase == 'fetch' ? G.job.shop : G.job.phase == 'carry' ? G.job.home : null); // where the order wants you
const goal = () => G.test ? G.test.gates[G.test.i] : G.detour || stopAt(); // where the arrow points
const tint = () => G.test ? '#ffc21c' : G.detour ? DOOR[G.detour.kind].color : G.job?.phase == 'fetch' ? '#ffc21c' : '#e8257a';
function price(j) { // what the customer pays right now
  const base = ITEMS[j.item].pay + Math.round(j.len / 5), late = j.t <= 0, tip = late ? 0 : Math.round(j.t * 2), stars = 1 + (late ? 0 : 1) + (j.cond > .6 ? 1 : 0);
  return { base: Math.round(base * (.4 + .6 * j.cond) * (late ? .5 : 1)), tip, stars, late };
}
function loaded() { const j = G.job; j.phase = 'carry'; j.t = j.limit; j.cond = 1; j.held = false; keepPlace(j.shop); G.tilt = G.tv = 0; G.way = null; G.parked = true; const race = !run && !ITEMS[j.item].to && save.done >= RACES.from && (save.done - RACES.from) % RACES.every == 0; if (race) j.race = { who: RIVALS[((save.done - RACES.from) / RACES.every | 0) % RIVALS.length] }; callRival(); race ? say(`Race ${j.race.who.name}!`, 2200) : say(ITEMS[j.item].melt ? 'It melts! Go!' : 'Go, go, go!'); sfx('load'); showCard(); }
const keepPlace = at => { const j = G.job; j.from = at; j.fromT = j.t; j.fromCond = j.cond; }; // where Try again starts
function seen() { // somebody on the way has looked at the special order
  const j = G.job, was = j.who, at = j.home; keepPlace(at); j.leg++; j.home = j.stops[j.leg].s; j.who = CUSTOMERS[j.stops[j.leg].i]; j.held = false; G.tilt = G.tv = G.grip = G.help = 0; G.way = null; G.parked = true; dress(); stand(person(was), at); sfx('coin'); showCard();
  pic('npic', j.item); $('nwho').textContent = `${was.name} has seen it`; $('nstars').textContent = ''; $('nsay').textContent = `“${ITEMS[j.item].seen[j.leg - 1]}”`; $('npay').textContent = `Now take it to ${j.who.name}, ${j.who.where}.`; showNote(3600);
}
function askSpecial() { // the phone rings
  const k = SPECIALS.find(k => !(k in save.special)) || SPECIALS[(save.done / CALLS.every | 0) % SPECIALS.length], it = ITEMS[k]; sfx('ring');
  talk({ who: it.call[0], title: 'Special order!', text: `${it.call[1]} Pays ₹${it.pay} and more.`, say: it.call[2], opts: [['Take it', () => { turn++; newJob(k); say(it.name + '!', 1600); }], ['Not today', () => newJob()]] });
}
function nextUp() { if (run) return run.i < run.jobs.length ? nextRun() : endRun(); if (save.done >= CALLS.from && (save.done - CALLS.from) % CALLS.every == 0 && !G.cop) return askSpecial(); const k = feastNow(); if (k && k != fest.kind && !G.cop) return askFeast(k); newJob(); }
function delivered() {
  if (run) return scored(); const j = G.job, p = price(j), won = j.race && !j.race.lost ? RACES.prize : 0, sum = p.base + p.tip + won; j.phase = 'done'; if (G.rival) G.rival.off = away(); G.tilt = G.tv = G.grip = G.help = 0; G.parked = true;
  const was = rank(); save.cash += sum; save.done++; save.best = Math.max(save.best, sum); today.cash += sum; today.done++; turn = Math.max(turn + 1, save.done < FIRST_ITEMS.length ? save.done : 0); if (ITEMS[j.item].to) save.special[j.item] = Math.max(save.special[j.item] || 0, p.stars); keepSave();
  const deal = save.done > SKILLS.from; G.deal = deal ? { sum: sum - won, won, stars: p.stars, who: j.who.name } : null; G.wait = deal ? 3.4 : 2.6; G.last = { ...p, sum, won, item: j.item, who: j.who.name }; sfx('win'); buzz(40); note(j, p, sum, won); showCard(); if (rank() != was) say(`${rank()}!`, 2400);
}
/* ---------- Festivals. When, words and numbers are in orders.js, the looks in festival.js ----------
   Each changes the streets for three orders. Never in the challenge, so that scores can be compared. */
const crowded = (all, sideways, feast) => all + (camera.aspect > 1 ? sideways : 0) + (fest.kind ? feast : 0) * (fest.walk ? 2 : 1); // a phone on its side shows more town, a festival adds decorations, a procession a crowd: then simple houses, autos and animals start nearer
const feastNow = () => run || !T.feasts ? null : T.feasts === true ? feastFor(save.done) : T.feasts;
function askFeast(k) { const f = FEASTS[k]; sfx('win'); talk({ who: f.name, title: f.hello, text: `${f.text} First order: ${ITEMS[f.item].name}.`, say: f.say, opts: [['Take the order', () => { newJob(f.item); say(f.hello, 2000); }], ['Something else', () => { newJob(); say(f.hello, 2000); }]] }); }
function feast() { // with every new order: is there a festival, and where does its procession walk?
  const j = G.job; fest.set(feastNow()); for (const o of [...still, ...goats]) o.gone = false; const walk = fest.call(city.route(j.shop.flat, j.stops[0].s.flat).points, G, [j.shop.flat, ...j.stops.map(q => q.s.flat)]); if (!walk) return;
  j.t = j.limit += FEAST.wait; for (const g of goats) g.gone = true; for (const o of still) o.gone = ['cow', 'cart', 'ramp'].includes(o.k) && fest.inStreet(o.f); // the street is swept first, and goats do not like drums
  for (const o of autos) if (o.a) { if (fest.shuts(o.a, o.b)) autoPlace(o, true); else if (fest.shuts(o.b, [o.b[0] + DIRS[o.next][0], o.b[1] + DIRS[o.next][1]])) o.s > P - 2 * L ? autoPlace(o, true) : autoGo(o); }
}
const DODGE = ['Bach gaya!', 'Sukha sukha!', 'Missed us!'];
function festive(dt) { // what a festival does to the ride. Nothing here is ever a crash by itself
  if (!fest.kind) return; const j = G.job, fx = Math.sin(G.h), fz = -Math.cos(G.h);
  for (const [k, x, z, c] of fest.step(dt, { x: G.x, z: G.z, h: G.h, v: G.v, y: G.y, riding: !G.parked && !(G.hold > 0) && !G.test && !G.busy }, d => { const g = goal(); return g && ahead(city.route(unwarp(G.x, G.z), g.flat, [fx, fz]).points, d); }, (x, z) => city.onRoad(...unwarp(x, z)) && onTrack({ x, z }, 7) < 0)) {
    if (k == 'splat') { kick(FEAST.splat); fest.dye = Math.min(.96, fest.dye + .14); G.shake = Math.max(G.shake, .35); buzz(40); say(any(['Splash!', 'Rang barse!', 'Bura na mano!'])); puff(G.x, 1, G.z, 5, .9, c); }
    if (k == 'bang') { kick(FEAST.bang); G.shake = Math.max(G.shake, .5); if (G.y <= 0) { G.vy = 1.7; G.y = .01; } buzz(60); say('Patakha!'); sfx('bang'); }
    if (k == 'dodge') stunt(5, fest.kind == 'holi' ? any(DODGE) : any(CHEER));
    if (k == 'join') { if (carrying()) j.t += FEAST.time; save.cash += FEAST.gift; today.cash += FEAST.gift; say(`${FEASTS[fest.kind].join} ${carrying() ? `+${FEAST.time} s, ` : ''}+₹${FEAST.gift}`, 2200); sfx('win'); buzz(40); }
  }
  // The procession: you slow down in front of it and next to it, and slide around it. Nobody in it can be touched
  if (!fest.walk) return; const d = fest.gap(G.x, G.z); if (d > 15) return; const n = fest.push(G.x, G.z, 15), into = n ? -(fx * n[2] + fz * n[3]) * G.v : 0, most = Math.max(0, (d - 1.2) * 1.25);
  if (into > most) { if (into > most + 1 && G.v > 7 && G.clock - G.warned > 1.5) { G.warned = G.clock; say('Dheere, dheere!'); } G.v = Math.max(Math.min(G.v, 2.2), G.v * most / into); } if (d < 2.2 && G.v > FEAST.slow) G.v = Math.max(FEAST.slow, G.v - 12 * dt);
  for (const a of [.8, -.7]) { const x = G.x + fx * a, z = G.z + fz * a, q = fest.push(x, z, .5); if (!q) continue; G.x += q[0] - x; G.z += q[1] - z; const s = fx * -q[3] + fz * q[2] >= 0 ? 1 : -1; if (a > 0 && G.v > .3) G.h += turnTo(G.h, heading(-q[3] * s, q[2] * s)) * (1 - Math.exp(-4 * dt)); if (G.clock - G.scrape > 1) kick(.1); G.scrape = G.clock; }
}
/* ---------- Rival riders. Who they are and how fast is in orders.js ---------- */
const racers = {}, away = () => [G.x > 0 ? line(0) : line(N), G.z > 0 ? line(0) : line(N)]; // where a rival goes after the race: the far corner of the town
function callRival() { // the rival waits a little ahead of you and sets off when you do
  const j = G.job, r = j?.race; G.rival = null; if (!r || j.phase != 'carry') return; r.lost = false;
  const f = unwarp(G.x, G.z), way = city.route(f, j.home.flat, [Math.sin(G.h), -Math.cos(G.h)]).points, a = ahead(way, 6), b = ahead(way, 8), h = heading(b[0] - a[0], b[1] - a[1]);
  racers[r.who.name] ||= (() => { const m = rivalBike(r.who); m.visible = false; scene.add(m); return m; })(); G.rival = { k: 'rival', who: r.who, m: racers[r.who.name], x: a[0], z: a[1], h, v: 0, vx: 0, vz: 0, wob: 0, wait: 0, hit: -9, there: 0, t: 0, lead: 0 };
}
function rivalRides(dt) {
  const r = G.rival; if (!r) return; const j = G.job; r.t += dt; if (G.parked && !r.off && r.t < 60) return; const goal = r.off || j.home.flat, f = unwarp(r.x, r.z);
  if (r.off && (r.gone = (r.gone || 0) + dt) > 5 && !near(r, 60)) { G.rival = null; return; }
  if (!r.way || (r.wayT -= dt) <= 0) { const w = city.route(f, goal, [Math.sin(r.h), -Math.cos(r.h)]); r.way = w.points; r.left = w.length; r.wayT = .3; if (G.way && !r.off) r.lead = r.left - city.route(unwarp(G.x, G.z), goal).length; } // lead: how many metres you are in front
  const door = warp(...goal), togo = Math.hypot(door[0] - r.x, door[1] - r.z), last = togo < 13; if (last) r.left = togo;
  // Where to ride: on the left, a little restless, around whatever stands in the way
  const fx = Math.sin(r.h), fz = -Math.cos(r.h); let off = last ? 0 : 1.9 + Math.sin(G.clock * 1.3) * .5; for (const o of [G, ...still, ...autos]) { if (Math.abs(o.x - r.x) > 13 || Math.abs(o.z - r.z) > 13 || (o.k && !['cow', 'cart', 'naka', 'auto'].includes(o.k)) || (o.rank !== undefined && !awake(o))) continue; const dx = o.x - r.x, dz = o.z - r.z, a = dx * fx + dz * fz, b = -dx * fz + dz * fx; if (a > -.5 && a < 12 && Math.abs(b) < 1.9) off += (b > 0 ? 1 : -1) * 2.3 * (1 - a / 20); }
  off = last ? 0 : clamp(off, -3.9, 4); const p = last ? door : ahead(r.way, 4.5 + r.v * .25), pl = Math.hypot(p[0] - r.x, p[1] - r.z) || 1, ux = (p[0] - r.x) / pl, uz = (p[1] - r.z) / pl, a = heading(p[0] + uz * off - r.x, p[1] - ux * off - r.z), turnBy = turnTo(r.h, a);
  let want = r.off ? 11 : clamp(RACES.pace * (1 + r.lead / 90), RACES.pace * .8, RACES.pace * 1.3); if (Math.abs(turnBy) > .45) want = Math.min(want, 5.5); if (fest.gap(r.x, r.z) < 2.5) want = Math.min(want, FEAST.slow); if (!r.off && last) want = Math.min(want, Math.max(0, (togo - 2) * 1.2)); if (r.wob > 0) { r.wob -= dt; want = Math.min(want, 3); }
  { const k = clamp(Math.round((f[1] + HALF) / P), 0, N), d = f[0] - RAIL.x, s = Math.sign(d), left = Math.abs(d) - RAIL.gate - 1.5; if (rail.shut[k] && Math.abs(f[1] - line(k)) < 8 && left > -1 && left < 12 && fx * s < -.5) want = Math.min(want, Math.max(0, left * 1.2)); } // waits at the gate like everybody
  r.v = want < r.v ? Math.max(want, r.v - 13 * dt) : Math.min(want, r.v + 5.5 * dt); r.h += turnTo(r.h, a) * (1 - Math.exp(-7 * dt)) * Math.min(1, r.v / 2); r.st = ease(r.st || 0, clamp(turnBy, -1, 1), 6, dt); r.vx = Math.sin(r.h) * r.v; r.vz = -Math.cos(r.h) * r.v; r.x += r.vx * dt; r.z += r.vz * dt;
  { const w = outOfWall(r.x, r.z, .7), q = fest.push(...w, .8); [r.x, r.z] = q || w; }
  if (!r.off && togo < 3 && carrying() && (r.there += dt) > RACES.wait) { j.race.lost = true; r.off = away(); r.way = null; say(`${r.who.name} was first!`, 1800); sfx('peep'); }
}
function bumpRival() { // elbows: you both wobble, the rival more. Never a crash
  const r = G.rival; if (!r || !near(r, 5) || G.y > .9) return; const { hit } = meet(r); if (!hit) return; G.x += hit[0] * hit[2] * .4; G.z += hit[1] * hit[2] * .4; r.x -= hit[0] * hit[2] * .7; r.z -= hit[1] * hit[2] * .7;
  if (G.clock - r.hit < 4 || Math.abs(G.v) + r.v < 3) return; r.hit = G.clock; r.wob = 1.7; r.v *= .5; G.v *= .93; kick(.22); G.shake = Math.max(G.shake, .3); sfx('bonk'); buzz(40); puff(r.x, .3, r.z, 3, .5); stunt(10, 'Takkar!');
}

/* ---------- Today's challenge. Orders, rules and points are in daily.js ----------
   No police, petrol, garage, tea or haggling, and no upgrades, so a new player and an old one can compare scores. */
const best = () => save.daily.day == daily.today() ? save.daily.best || 0 : 0, dared = daily.dare();
function startRun(key = daily.today()) {
  audioOn(); hideAll(); const was = run ? run.was : day; run = null; const far = item => { const s = city.shopSpot(item); return CUSTOMERS.map((c, i) => [i, city.route(s.flat, city.homeSpot(c).flat).length]); };
  rail.reset(); run = { ...daily.plan(key, FIRST_ITEMS, far), i: 0, score: 0, list: [], fell: 0, was }; day = run.rule.day ?? DAY_START; nextRun();
}
function nextRun() { const q = run.jobs[run.i]; run.fell = 0; $('note').hidden = true; const j = newJob(q.item, q.who); j.phase = 'carry'; reset(j.shop, j); loaded(); say(run.i ? `Order ${run.i + 1} of ${run.jobs.length}!` : run.rule.name + '!', 1800); }
function scored() {
  const j = G.job, p = price(j), n = daily.points(j.cond, j.t, run.fell, j.bonus); j.phase = 'done'; G.tilt = G.tv = G.grip = G.help = 0; G.parked = true; run.list.push({ item: j.item, stars: p.stars, fell: run.fell, points: n }); run.score += n; run.i++; G.wait = 2.8; sfx('win'); buzz(40); showCard();
  note(j, p, 0); $('nwho').textContent = `${n} points`; $('npay').textContent = [`Food ${Math.round(j.cond * 100)}%`, p.late ? 'late' : `${Math.ceil(j.t)} s left`, j.bonus && `${j.bonus} for stunts`, run.fell && `${run.fell} dropped`].filter(Boolean).join(', '); showNote(2700);
}
function endRun() {
  const d = save.daily, key = run.key, first = d.day != key, old = first ? 0 : d.best; run.over = true; G.mode = 'talk'; G.parked = true; G.v = 0;
  if (first) { d.streak = d.day && daily.nextDay(d.day, key) ? (d.streak || 0) + 1 : 1; d.day = key; d.best = 0; d.prize = 100 + 20 * Math.min(5, d.streak); save.cash += d.prize; } d.best = Math.max(d.best, run.score); keepSave();
  $('rscore').textContent = run.score; $('rday').textContent = `${daily.pretty(key)}: ${run.rule.name}`; $('rlist').replaceChildren(...run.list.map(q => { const e = document.createElement('div'), i = new Image(), s = document.createElement('b'), t = document.createElement('span'); i.src = thumbs[q.item]?.src || ''; i.alt = ITEMS[q.item].name; s.textContent = '★'.repeat(q.stars) + '☆'.repeat(3 - q.stars); t.textContent = q.points + (q.fell ? `, ${q.fell} dropped` : ''); e.append(i, s, t); return e; }));
  $('rbest').textContent = [dared && (run.score > dared ? `You beat your friend by ${run.score - dared}!` : run.score == dared ? 'Same score as your friend!' : `Your friend is ${dared - run.score} ahead.`), first ? `First try today: +₹${d.prize}.` : run.score > old ? 'New best today!' : `Your best today is ${d.best}.`, d.streak > 1 && `${d.streak} days in a row.`].filter(Boolean).join(' ');
  $('share').textContent = 'Share my score'; $('hud').hidden = true; $('note').hidden = true; $('result').hidden = false; sfx('win'); hum();
}
function leaveRun() { if (!run) return; day = run.was; run = null; }
function backToWork() { hideAll(); leaveRun(); reset(backOnRoad()); newJob(); }
async function share() { // the phone's own share menu, or copy
  const text = daily.shareText(run.key, run.score, run.list), url = daily.link(run.key, run.score);
  if (navigator.share) { try { await navigator.share({ text, url }); return; } catch (e) { if (e.name == 'AbortError') return; } }
  try { await navigator.clipboard.writeText(`${text} ${url}`); $('share').textContent = 'Copied! Paste it anywhere'; } catch { prompt('Copy this:', `${text} ${url}`); }
}
/* ---------- What the friends can do. Numbers are in SKILLS, see orders.js ---------- */
function haggle() { // Pinky asks for more. Happy customers usually give in, grumpy ones pay less
  const d = G.deal; if (!d) return; G.deal = null; const yes = Math.random() < SKILLS.luck[d.stars], n = Math.round(d.sum * (yes ? SKILLS.more : SKILLS.less)); save.cash = Math.max(0, save.cash + (yes ? n : -n)); today.cash += yes ? n : -n; G.wait = 2.6; keepSave();
  $('nwho').textContent = yes ? `Pinky got ₹${n} more!` : `Pinky asked too much: -₹${n}`; $('nsay').textContent = `“${any(DEALS[yes ? 'yes' : 'no'])}”`; $('npay').textContent = `${d.who} paid ₹${d.sum + d.won + (yes ? n : -n)} in the end`; showNote(3200); sfx(yes ? 'coin' : 'creak');
}
function holdOn() { // Bunty hugs the food for a few seconds, once per delivery
  if (!carrying() || G.job.held || !(G.help > 0)) return; G.job.held = true; G.help = 0; G.grip = SKILLS.hold; G.warned = G.clock; say('Pakad liya!', 1200); buzz(40); sfx('load');
}
function lookout(dt) { // Chotu stands in front and shouts what is coming, and which way is free
  if (G.shout && (G.shout.t -= dt) <= 0) G.shout = null; if (save.done < SKILLS.from || G.v < 5 || G.y > 0 || G.test || G.hold > 0 || G.clock < (G.shoutAt || 0)) return;
  const fx = Math.sin(G.h), fz = -Math.cos(G.h), rel = o => { const dx = o.x - G.x, dz = o.z - G.z; return { a: dx * fx + dz * fz, b: -dx * fz + dz * fx, v: G.v - ((o.vx || 0) * fx + (o.vz || 0) * fz) }; }; let best = null; const all = [];
  for (const list of [still, goats, autos]) for (const o of list) {
    if (!near(o, 45) || o.k == 'ramp' || (list == still ? !awake(o) : list == goats ? !o.live : !o.a)) continue; const r = rel(o); if (r.a < 1 || r.v < 2) continue; r.o = o; r.t = r.a / r.v; if (o.k != 'breaker') all.push(r);
    if (r.t < .75 || r.t > SKILLS.warn || G.clock < (o.called || 0) || Math.abs(r.b) > (o.k == 'pothole' ? 1.1 : o.k == 'breaker' ? ROAD : 1.75) || (o.k == 'breaker' && G.v < 9.5)) continue; if (!best || r.t < best.t) best = r;
  }
  const cop = G.v > T.limit && !G.cop && G.clock > copWait && cops.find(c => { if (!c.post || c.seen) return false; const r = rel(c.post); return r.a > 14 && r.a < 40 && Math.abs(r.b) < 8; }); if (cop && !(cop.called == cop.post)) { cop.called = cop.post; return shout('police', 0, 'Slow down'); }
  { const f = unwarp(G.x, G.z), j = clamp(Math.round((f[1] + HALF) / P), 0, N), d = RAIL.x - f[0], a = Math.abs(d) - RAIL.gate; if (rail.shut[j] && rail.called != j && Math.abs(f[1] - line(j)) < 6 && d * fx > 0 && a > 3 && a < 34) { rail.called = j; return shout('phatak', 0, 'Train! Slow down'); } if (!rail.shut[rail.called]) rail.called = -1; }
  if (!best) return; best.o.called = G.clock + 8;
  const free = s => { const x = G.x + fx * best.a * .6 - fz * s * 2.3, z = G.z + fz * best.a * .6 + fx * s * 2.3; return city.onRoad(...unwarp(x, z)) && all.every(r => r == best || r.o.k == 'pothole' || r.t > SKILLS.warn + 1 || Math.abs(r.b - s * 2.3) > 1.6); }; // is there road, with nobody on it?
  const s = best.b > 0 ? -1 : 1, way = best.o.k == 'breaker' ? 0 : free(s) ? s : Math.abs(best.b) < .8 && free(-s) ? -s : 0; shout(best.o.k, way, way < 0 ? 'Go left' : way > 0 ? 'Go right' : 'Slow down');
}
function shout(k, side, go) { G.shout = { k, side, go, word: SHOUTS[k], t: 1.4 }; G.shoutAt = G.clock + SKILLS.rest; sfx('shout'); }
const action = () => { // the one big button: what it says now and what it does
  if (G.mode != 'ride') return null; if (G.help > 0 && carrying()) return ['Bunty, hold it!', holdOn]; if (G.deal) return [`Pinky, ask ₹${Math.round(G.deal.sum * SKILLS.more)} more!`, haggle];
  const offer = !G.cop && G.door && DOOR[G.door.kind].offer(); return offer ? [offer, () => enter()] : null;
};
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
  G = { mode: 'ride', x: at.x, z: at.z, h: at.h, v: 0, pull: 0, y: 0, vy: 0, st: 0, tilt: 0, tv: 0, clock: G.clock || 0, shake: 0, honk: 0, warned: -9, scrape: -9, bodies: [], cause: '', job, hold: 0, parked: true, saved: false, wait: 0, cy: at.h, road: true, trip: 0 };
  fest.again(); mess.clear(crew); mount(); $('hud').classList.remove('bang'); $('boom').className = ''; rig.visible = true; for (const o of autos) if (o.a && Math.hypot(o.x - G.x, o.z - G.z) < 16) autoPlace(o, true);
  callRival(); dress(); place(0); camReady = false; showCard();
}
function backOnRoad() { const f = unwarp(G.x, G.z), a = city.nearRoad(...f), d = a.up ? [0, 1] : [1, 0], b = bendDir(a.x, a.z, ...d), s = Math.abs(turnTo(G.h, heading(...b))) < Math.PI / 2 ? 1 : -1, l = [d[1] * s * LANE, -d[0] * s * LANE]; const w = warp(a.x + l[0], a.z + l[1]); return { x: w[0], z: w[1], h: heading(b[0] * s, b[1] * s) }; }
const kick = p => { if (carrying()) { const it = ITEMS[G.job.item]; p *= steady(); G.tv += p * it.jolt * (Math.abs(G.tilt) > .04 ? Math.sign(G.tilt) : Math.random() < .5 ? -1 : 1); hurt(p * .09); } };
const hurt = p => { const j = G.job; j.cond = Math.max(.05, j.cond - p * ITEMS[j.item].fragile * (run?.rule.hurt || 1)); };
function ride(dt) {
  G.clock += dt; G.honk -= dt; const j = G.job, load = carrying(); street(dt);
  if (G.parked && (input.gas || input.brake) && !(G.hold > 0)) G.parked = false; // only the gas sets off, steering never does
  if (load && !G.parked) { const was = j.t; j.t -= dt; j.cond = Math.max(.05, j.cond - (ITEMS[j.item].melt || 0) * dt); if (was > 0 && j.t <= 0) { say(run ? 'Late! Half points' : 'Late! Half pay'); sfx('creak'); } }
  if (G.wait > 0 && (G.wait -= dt) <= 0) return nextUp();
  // Speed. Holding the brake stops, then goes backwards.
  const f = unwarp(G.x, G.z), road = city.nearRoad(...f), onRoad = Math.max(Math.abs(road.x - f[0]), Math.abs(road.z - f[1])) < ROAD, dry = save.fuel <= 0 && !run, top = dry ? T.push : onRoad ? T.top + up('engine') * 1.1 : T.grass + up('tyres') * .7;
  if (!input.brake) G.rev = 0; else if (Math.abs(G.v) < .3) G.rev = (G.rev || 0) + dt;
  const halt = G.hold > 0 || G.busy || G.parked, easy = Math.min(T.cruise + up('engine') * .4, top), glide = G.v < 0 || (G.v < 1.2 && !input.gas) ? 0 : Math.min(G.v, easy); // glide: where it settles with no gas
  const want = halt ? 0 : input.brake ? (G.rev > .3 ? -T.back : 0) : input.gas ? Math.max(lerp(Math.min(T.slow, top), top, +input.gas), glide) : glide;
  const pull = want > G.v ? (T.accel + up('engine')) * (G.v < 0 ? 2 : 1 - G.v / (T.top * 1.25)) : -(halt || input.brake ? T.brake + up('brakes') * 3 : G.v > top + .1 ? T.coast : T.roll + T.wind * Math.abs(G.v));
  if (G.pull * pull < 0) G.pull = 0; // off the brake, the engine pulls at once, and the other way round
  G.pull = ease(G.pull, pull, halt || input.brake ? T.bite : T.smooth, dt); // no jerk: the push builds up and fades
  if (G.y <= 0) { const v = G.v + G.pull * dt; if ((v - want) * (G.v - want) <= 0) { G.v = want; G.pull = 0; } else G.v = v; }
  // Steering
  G.st = ease(G.st, input.steer, 9, dt);
  const grip = G.y > 0 ? .25 : 1, h0 = G.h, fast = Math.abs(G.v), crossing = onRoad && Math.min(...road.ends.map(n => Math.hypot(line(n / (N + 1) | 0) - f[0], line(n % (N + 1)) - f[1]))) < ROAD + 2;
  G.h += G.st * (T.steer + up('tyres') * .8) / Math.max(fast, T.tight) * clamp(fast / 2, 0, 1) * (G.v < 0 ? -1 : 1) * dt * grip;
  if (onRoad && !crossing && G.v > 1.5) { const d = heading(...bendDir(...f, road.up ? 0 : 1, road.up ? 1 : 0)); let off = turnTo(G.h, d); if (Math.abs(off) > Math.PI / 2) off = turnTo(G.h, d + Math.PI); if (Math.abs(off) < .6) G.h += off * T.follow * (1 - Math.min(1, Math.abs(G.st) * 1.6)) * dt * grip; }
  const side = G.v * (G.h - h0) / dt, fx = Math.sin(G.h), fz = -Math.cos(G.h);
  G.x += fx * G.v * dt; G.z += fz * G.v * dt; G.trip += fast * dt; if (save.done > 0 && !run) burn(fast * dt);
  if (G.y > 0 || G.vy > 0) { G.y += G.vy * dt; G.vy -= 15 * dt; if (G.y <= 0) { G.y = 0; G.vy = 0; kick(.35); G.shake = .5; puff(G.x, .1, G.z, 5, .6); sfx('thud'); if (G.jump) { const m = Math.round(Math.hypot(G.x - G.jump[0], G.z - G.jump[1])); G.jump = null; if (m > 4) stunt(5 + m, `${m} m jump!`); } } }
  if (onRoad != G.road) { G.road = onRoad; if (fast > 2 && G.y <= 0) { kick(.12 + fast * .012); G.vy = .7; G.y = .01; G.shake = Math.max(G.shake, .2); } } // kerb
  // The load: it stands up by itself, turning throws it, gravity wins once it leans too far.
  if (load) {
    const it = ITEMS[j.item], a = Math.abs(G.tilt); G.grip = Math.max(0, (G.grip || 0) - dt); G.help = !j.held && save.done >= SKILLS.from && a > .34 ? 1 : Math.max(0, (G.help || 0) - dt);
    if (G.grip > 0) G.tv -= (G.tilt * 9 + G.tv * 3.5) * dt; // Bunty holds it
    G.tv += (G.tilt * (-it.steady + T.topple * a) - it.sway * steady() * side * (.6 + fast / T.rush) - T.damp * G.tv + Math.sin(G.clock * 2.3) * .05 * fast / 10) * dt; G.tilt += G.tv * dt; if (a > .5) hurt(dt * .05);
    if (a > T.fall) {
      if ((level() >= T.savesUntil && !(run?.fell > 1)) || G.saved) return crash('tip');
      G.saved = true; G.tilt = Math.sign(G.tilt) * .8; G.tv = -Math.sign(G.tilt) * 2.4; G.warned = G.clock + 1; G.shake = .6; sfx('thud'); buzz(60); say('Bunty saved it!');
    }
    if (a > .5 && G.tilt * G.tv > 0 && G.clock - G.warned > 1.2) { G.warned = G.clock; say(G.tilt > 0 ? 'Steer right!' : 'Steer left!'); buzz(25); sfx('creak'); }
    G.peak = Math.max(G.peak || 0, a); if (G.peak > .62 && a < .16 && Math.abs(G.tv) < .6) { G.peak = 0; stunt(10, 'Kya balance!'); }
  } else { G.tilt = ease(G.tilt, 0, 5, dt); G.tv = G.peak = 0; }
  if (solid(dt) || railway() || others()) return; festive(dt); bumpRival(); lookout(dt);
  if (town(dt, fast)) return;
  // The stop circle
  const g = stopAt(); if (!g || G.busy || G.test) return; const d = Math.hypot(G.x - g.x, G.z - g.z);
  if (G.hold > 0) { G.hold -= dt; if (!G.passed && G.hold < .75) { G.passed = true; if (!load) toss(null); else if (lastLeg(j)) toss(inHand(person(j.who), j.item)); } if (G.hold <= 0) { G.passed = false; !load ? loaded() : lastLeg(j) ? delivered() : seen(); } }
  else if (d < T.ring && G.y <= 0) { if (fast < T.enter) { G.hold = 1.35; G.passed = false; } else if (G.clock - G.warned > 1.2) { G.warned = G.clock; say('Slow down!'); } }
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
function railway() { // the railway: gates stop you, the train never touches you
  const f = unwarp(G.x, G.z), j = Math.round((f[1] + HALF) / P), d = f[0] - RAIL.x, D = Math.abs(d), s = Math.sign(d) || 1, was = G.side; if (Math.abs(f[1] - line(j)) > 8 || D > 9) { G.side = 0; return false; } G.side = s;
  const into = -s * Math.sin(G.h) * G.v, back = to => { [G.x, G.z] = warp(RAIL.x + s * Math.min(to, D + .12), f[1]); if (into > 0) G.v = 0; };
  if (was && was != s) { if (rail.shut[j]) { stunt(10, 'Phatak paar!'); sfx('whoosh'); } else if (Math.abs(G.v) > 8 && G.y <= 0) { kick(.12); G.shake = Math.max(G.shake, .25); sfx('bump'); } }
  if (rail.passing(j) && D < 3) { back(3); if (into > 1) { kick(.3); G.shake = .5; sfx('thud'); say('Arre, the train!'); } return false; }
  if (rail.closed(j) && into > .05 && D > RAIL.gate - .1 && D < RAIL.gate + 1.3) { if (into > T.smash) { crash('phatak'); return true; } if (into > 1.5) { kick(.1 + into * .05); G.shake = Math.max(G.shake, .3); sfx('thud'); } if (into > .8) say('Phatak is closed!', 1400); back(RAIL.gate + 1.3); }
  return false;
}
const CHEER = ['Bach gaya!', 'Close one!', 'Arre baap re!', 'Side please!'];
function others() { // everything standing or moving on the street
  const fx = Math.sin(G.h) * G.v, fz = -Math.cos(G.h) * G.v;
  for (const list of [still, goats, autos]) for (const o of list) {
    if (!near(o, 7) || (list == still ? !awake(o) : list == goats ? !o.live : !o.a)) continue;
    if (o.k == 'pothole') { if (G.clock > o.wait && G.y < .1 && Math.hypot(o.x - G.x, o.z - G.z) < 1 && Math.abs(G.v) > 2) { o.wait = G.clock + 2; G.vy = 2; G.y = .01; kick(.5 + G.v * .025); G.shake = .7; sfx('thud'); say('Pothole!'); } continue; }
    if (o.k == 'ramp') {
      const p = unwarp(G.x, G.z), a = Math.abs(o.up ? p[1] - o.f[1] : p[0] - o.f[0]), b = Math.abs(o.up ? p[0] - o.f[0] : p[1] - o.f[1]);
      if (G.clock > o.wait && a < 2 && b < 1.5 && G.y <= 0 && Math.abs(G.v) > 1.5) { o.wait = G.clock + 1.5; G.vy = Math.max(5, 2.8 + G.v * .31); G.y = .01; if (G.v > 8) G.jump = [G.x, G.z]; kick(.18); sfx('whoosh'); } continue;
    }
    if (o.k == 'breaker') {
      const p = unwarp(G.x, G.z), a = Math.abs(o.up ? p[1] - o.f[1] : p[0] - o.f[0]), b = Math.abs(o.up ? p[0] - o.f[0] : p[1] - o.f[1]);
      if (G.clock > o.wait && a < .5 && b < ROAD && G.y <= 0) { o.wait = G.clock + 1.5; if (G.v > 9) { G.vy = 2.2 + G.v * .22; G.y = .01; kick(.3 + (G.v - 9) * .09); stunt(5, 'Hawa mein!'); } else { G.vy = 1; G.y = .01; } sfx('thud'); } continue;
    }
    if (o.jam > 4 && G.v < 5) continue; const { hit, gap } = meet(o); if (G.y > .9) continue;
    if (hit) {
      const close = -((fx - (o.vx || 0)) * hit[0] + (fz - (o.vz || 0)) * hit[1]); if (close > T.hit) { crash(o.k); return true; }
      G.x += hit[0] * hit[2]; G.z += hit[1] * hit[2]; G.v *= .9; if (close > 0 && G.v > 0) { const s = fz * hit[0] - fx * hit[1] >= 0 ? 1 : -1; G.h += turnTo(G.h, heading(-hit[1] * s, hit[0] * s)) * .06; } // a soft bump slides you around it
      if (o.k == 'goat') o.scared = 2;
      if (G.clock > o.wait) { o.wait = G.clock + 1; kick(.2); sfx(o.k == 'cow' ? 'moo' : 'thud'); if (o.k == 'cow') say('Moo.'); if (o.k == 'auto') say('Arre bhai!'); }
    } else if (gap < .75 && G.v > 6.5 && G.clock > o.wait) { const d = (o.x - G.x) * fx + (o.z - G.z) * fz; if (d < 0) { o.wait = G.clock + 6; if (o.k != 'naka') stunt(5, any(CHEER)); } }
  }
  return false;
}
/* Stunts: near misses, jumps and big saves. Each one within 6 seconds of the last pays more, up to 5 times */
function stunt(n, text) { G.chain = G.clock - (G.stuntAt ?? -9) < 6 ? Math.min(5, G.chain + 1) : 1; G.stuntAt = G.clock; n *= G.chain; if (run) { if (!carrying() || G.job.t <= 0) return; n *= daily.POINTS.stunt * (run.rule.stunt || 1); G.job.bonus += n; say(`${text} +${n}`); return sfx('coin'); } save.cash += n; today.cash += n; say(`${G.chain > 1 ? G.chain + 'x ' : ''}${text} +₹${n}`); sfx('coin'); }
function burn(m) { // petrol
  const was = save.fuel; save.fuel = Math.max(0, was - m / (T.range * (1 + .35 * up('tank'))));
  if (was > .25 && save.fuel <= .25) { say('Petrol low!', 1800); sfx('cough'); } if (was > 0 && save.fuel <= 0) { say('No petrol! Push!', 2200); sfx('cough'); keepSave(); }
}

/* ---------- Around town: petrol pumps, chai, garage, licence office, police ---------- */
const DOOR = { // what each kind of place offers. offer: text for the button, or nothing when there is no reason to stop
  pump: { color: '#e8251a', sign: '⛽', offer: () => save.fuel < .97 ? `Fill petrol ₹${fillCost()}` : '' },
  chai: { color: '#ff9a2e', sign: '☕', offer: () => G.chai > 5 ? '' : `Drink chai ₹${CHAI_PRICE}` },
  garage: { color: '#3a66c4', sign: '🔧', offer: () => 'Open the garage' },
  rto: { color: '#00a39b', sign: 'L', offer: () => save.licence ? '' : carrying() ? 'Deliver first, then the test' : 'Take the driving test' },
};
const places = Object.entries(PLACES).map(([id, p]) => ({ id, ...p, ...city.placeSpot(id) })), nearest = kind => { const f = unwarp(G.x, G.z); return places.filter(p => p.kind == kind).map(p => [city.route(f, p.flat).length, p]).sort((a, b) => a[0] - b[0])[0][1]; };
const fillCost = () => Math.max(1, Math.round((1 - save.fuel) * FUEL_PRICE * (1 + .35 * up('tank'))));
{ // a coloured ring on the road in front of each place
  const p = [], c = [], k = new THREE.Color(); for (const s of places) { k.set(DOOR[s.kind].color); const r = new THREE.RingGeometry(3, 3.45, 28).rotateX(-Math.PI / 2).toNonIndexed().attributes.position.array; for (let i = 0; i < r.length; i += 3) { p.push(r[i] + s.x, .06, r[i + 2] + s.z); c.push(k.r, k.g, k.b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .8, depthWrite: false })); m.renderOrder = 38; scene.add(m);
}
function town(dt, fast) { // true when a talk has started
  if (G.chai > 0 && (G.chai -= dt) <= 0) say('Chai khatam');
  if (G.busy) { const b = G.busy; b.t -= dt; b.each?.(dt); if (b.t <= 0) { G.busy = null; G.parked = true; b.done(); } return false; }
  if (G.test) return testing(dt); if (run) { G.door = null; return false; }
  const p = G.hold > 0 || G.y > 0 ? null : places.find(q => Math.hypot(G.x - q.x, G.z - q.z) < 4.2), text = p && fast < T.enter ? DOOR[p.kind].offer() : ''; G.door = text ? p : null;
  if (p && p == G.detour && fast < 8.5) { G.detour = null; G.way = null; if (text) { enter(p); return G.mode != 'ride'; } }
  return police(dt, fast);
}
function enter(p = G.door) {
  if (G.mode != 'ride' || !p || G.busy || G.cop) return; G.door = null; if (G.detour == p) { G.detour = null; G.way = null; }
  if (p.kind == 'pump') { const from = save.fuel, cost = fillCost(), pay = Math.min(cost, save.cash), to = Math.max(Math.min(1, from + .4), lerp(from, 1, pay / cost)); G.busy = { t: 1.6, each: () => save.fuel = lerp(to, from, clamp(G.busy.t / 1.6, 0, 1)), done: () => { save.fuel = to; save.cash -= pay; keepSave(); say(pay < cost ? 'Pay the rest later!' : 'Tank full!', 1500); sfx('coin'); } }; sfx('fill'); }
  if (p.kind == 'chai') { const pay = Math.min(CHAI_PRICE, save.cash); G.busy = { t: 1.3, done: () => { save.cash -= pay; G.chai = T.chai; keepSave(); say(pay < CHAI_PRICE ? 'On the house!' : 'Steady hands!', 1600); sfx('load'); } }; }
  if (p.kind == 'garage') openGarage('ride');
  if (p.kind == 'rto') carrying() ? say('Deliver first!') : askTest();
}

/* Driving test: six flag gates on the maidan */
const GATES = [[0, 16], [13, 8], [10, -9], [-3, -15], [-13, -3], [-4, 8]], TEST_TIME = 32, gates = GATES.map(() => { const m = flagGate(); m.visible = false; scene.add(m); return m; });
function askTest(again) {
  const pay = again ? 0 : Math.min(TEST_PRICE, save.cash);
  talk({ who: 'RTO Office', title: again ? 'Time up!' : 'Driving test', text: `Ride through 6 flag gates on the maidan in ${TEST_TIME} seconds. With a licence, police fines are half and nobody checks your papers.`, say: again ? '“Slow like a government file. Once more, free.”' : '“Four on one scooter? For the test, I will close one eye.”', opts: [[again ? 'Try again' : pay ? `Start the test ₹${pay}` : 'Start, pay when you can', () => { save.cash -= pay; keepSave(); const [cx, cz] = city.cellMid(3, 3); G.test = { i: 0, t: TEST_TIME, gates: GATES.map(([x, z]) => { const f = [cx + x, cz + z], w = warp(...f); return { x: w[0], z: w[1], flat: f }; }) }; G.way = null; G.detour = null; say('Follow the gates!', 1600); }], ['Later', () => { }]] });
}
function testing(dt) {
  const q = G.test, g = q.gates[q.i]; if (!G.parked) q.t -= dt;
  if (Math.hypot(G.x - g.x, G.z - g.z) < 2.5) { q.i++; sfx('coin'); if (q.i < q.gates.length) { say(`${q.i} of ${q.gates.length}`); G.way = null; return false; } G.test = null; G.way = null; save.licence = true; keepSave(); sfx('win'); talk({ who: 'RTO Office', title: 'Licence mil gaya!', card: true, text: 'Police fines are now half, and nobody checks your papers.', say: '“Very good. Now please, only two on the scooter.”', opts: [['Back to work', () => { }]] }); return true; }
  if (q.t <= 0) { G.test = null; G.way = null; askTest(true); return true; } return false;
}

/* Police: three of the posts are manned at a time. Ride fast past one and they whistle. Stop and talk, or run. */
const bikeCop = policeBike(); bikeCop.visible = false; scene.add(bikeCop);
let copWait = 0; const OFFICER = ['Hawaldar Shinde', 'Constable Pandey', 'Inspector Kaur'];
function onDuty() { // new posts with every order
  const free = nakas.filter(o => Math.hypot(o.x - G.x, o.z - G.z) > 40); cops.forEach((c, i) => { if (c.post && Math.hypot(c.post.x - G.x, c.post.z - G.z) < 40) return; const o = law() && free.length ? free.splice(Math.random() * free.length | 0, 1)[0] : null; c.post = o; c.seen = false; [c.x, c.z] = [c.hx, c.hz] = o ? o.stand : [999, 999]; });
}
function police(dt, fast) {
  const c = G.cop; if (!c) {
    if (law() && !G.rival && G.clock > copWait && !(G.hold > 0)) for (const [i, o] of cops.entries()) if (o.post && !o.seen && Math.hypot(o.post.x - G.x, o.post.z - G.z) < 9) {
      o.seen = true; const why = G.v > T.limit ? 'speed' : !save.licence && G.v > 3 && Math.random() < .4 ? 'papers' : ''; if (!why) continue;
      G.cop = { why, o, i, t: 6, kmh: Math.round(G.v * 3.6) }; sfx('whistle'); buzz(80); say('Ruko! Police!', 1800); break;
    }
    return false;
  }
  c.t -= dt; if (!c.run) { if (fast < 2.5 && G.y <= 0) { caught(false); return true; } if (c.t <= 0) { c.run = true; c.t = 16; const back = city.route(unwarp(G.x, G.z), c.o.post.f).points; [c.x, c.z] = ahead(back, 20); c.h = heading(G.x - c.x, G.z - c.z); c.v = 10; c.near = 0; say('Bhaago!', 1600); sfx('siren'); } return false; }
  // The chase: along the streets, a little slower than your top speed
  if (!c.way || (c.wayT -= dt) <= 0) { c.way = city.route(unwarp(c.x, c.z), unwarp(G.x, G.z)).points; c.wayT = .3; } const d = Math.hypot(G.x - c.x, G.z - c.z), to = d < 9 ? [G.x, G.z] : ahead(c.way, 5), a = heading(to[0] - c.x, to[1] - c.z);
  c.v = ease(c.v, d < 3 ? Math.max(1, G.v) : 10.8, 1.6, dt); c.h += turnTo(c.h, a) * (1 - Math.exp(-7 * dt)); const l = Math.hypot(to[0] - c.x, to[1] - c.z) || 1; if (d > 2.4) { c.x += (to[0] - c.x) / l * c.v * dt; c.z += (to[1] - c.z) / l * c.v * dt; const q = fest.push(c.x, c.z, .8); if (q) [c.x, c.z] = q; }
  if ((c.siren = (c.siren || 0) - dt) <= 0) { c.siren = 1.1; sfx('siren'); } if (c.t < 13) c.near = d < 4.5 ? c.near + dt : Math.max(0, c.near - dt); // three seconds of head start
  if (c.near > .9 || (c.t < 13 && d < 6 && fast < 2)) { caught(true); return true; } if (c.t <= 0 || d > 50) { G.cop = null; copWait = G.clock + 60; say('Bach gaye!', 1800); } return false;
}
function caught(ran) {
  const { why, i, kmh } = G.cop, name = OFFICER[i], fine = Math.round(FINES[why] * (ran ? 1.5 : 1) * (save.licence ? .5 : 1)); G.cop = null; copWait = G.clock + 60; let tried = false;
  { const c = cops[i]; c.x = G.x - Math.cos(G.h) * 1.75 + Math.sin(G.h) * .5; c.z = G.z - Math.sin(G.h) * 1.75 - Math.cos(G.h) * .5; c.h = heading(G.x - c.x, G.z - c.z); c.talk = true; }
  const free = !save.met && !ran; save.met = true; keepSave(); if (free) return talk({ who: name, title: 'Police!', text: why == 'speed' ? 'The limit is 40. This time it is only a warning.' : 'No licence? This time it is only a warning. Get one at the RTO office, see the map.', say: why == 'speed' ? `“${kmh} on a scooter with four people! Is it an aeroplane?”` : '“Licence dikhao. No? And who is driving?”', opts: [['Sorry, sir', () => { }]] });
  const ask = line => { const pay = Math.min(fine, save.cash), opts = [[pay < fine ? pay ? `Pay ₹${pay}, all we have` : 'Empty pockets, sir' : `Pay ₹${fine}`, () => { save.cash -= pay; keepSave(); say(pay ? `-₹${pay}` : 'Lecture only!', 1500); sfx('coin'); }]]; if (!tried && !ran) opts.push(['Say sorry nicely', () => { tried = true; if (Math.random() < .4) { say('Jao, jao!', 1500); return; } ask('“Sorry does not fill the challan book.”'); }]);
    talk({ who: name, title: ran ? 'Pakda gaya!' : why == 'speed' ? 'Too fast!' : 'Papers, please', text: (why == 'speed' ? `${kmh} km/h, and the limit is 40.` : 'You have no licence.') + (ran ? ' And you ran away.' : '') + (save.licence ? ' You have a licence, so the fine is half.' : ' With a licence the fine is half. The RTO office is on the map.'), say: line, opts }); };
  ask(ran ? '“I did not run this much in police training.”' : why == 'speed' ? any(['“Where is the fire? In the biryani?”', '“Four people, one brain. Whose turn is it today?”']) : any(['“Licence dikhao. That is a library card.”', '“Your photo is fine. Your licence is not here.”']));
}
let chat = null;
function talk(t) { // a short talk. The ride waits
  chat = t; G.mode = 'talk'; G.v = 0; G.parked = true; G.door = null; $('hud').hidden = true; $('talk').hidden = false; $('twho').textContent = t.who; $('ttitle').textContent = t.title; $('tsay').textContent = t.say; $('ttext').textContent = t.text; $('tcard').hidden = !t.card;
  $('topts').replaceChildren(...t.opts.map(([label], i) => { const b = document.createElement('button'); b.className = i ? 'alt' : 'go'; b.textContent = label; b.onclick = () => answer(i); return b; })); hum();
}
function answer(i) { const o = chat?.opts[i]; if (!o) return; chat = null; $('talk').hidden = true; $('hud').hidden = false; G.mode = 'ride'; o[1](); if (!chat) for (const c of cops) c.talk = false; showCard(); }
function honk() {
  if (G.mode != 'ride' || G.honk > 0) return; G.honk = .7; sfx('horn'); const fx = Math.sin(G.h), fz = -Math.cos(G.h);
  for (const o of [...goats, ...still]) { const dx = o.x - G.x, dz = o.z - G.z, d = Math.hypot(dx, dz); if (d < 28 && dx * fx + dz * fz > -2) { if (o.k == 'goat') o.scared = 2.4; if (o.k == 'cow' && d < 13 && !o.told && awake(o)) { o.told = 1; say("Cow doesn't care"); } } }
}

/* ---------- Crash: everything becomes a loose tumbling body. How the food breaks is in crash.js ---------- */
const BOOM = { tip: 'धड़ाम!', wall: 'धाड़!', cow: 'मूऽऽ!', goat: 'मेंऽऽ!', auto: 'ठाँय!', cart: 'फचाक!', lake: 'छपाक!', naka: 'टनाटन!', phatak: 'खटाक!' }; // the big comic word
const SHOW = 2.1, sat = [0, 0, 0, 0]; // seconds of crash before the end screen, and how far each friend sits up (0 to 1)
function crash(cause) {
  const load = carrying(), k = load ? G.job.item : null; G.mode = 'crash'; if (G.cop) copWait = G.clock + 40; G.cop = G.test = G.busy = G.jump = null; crew[3].m.visible = true; pusher.visible = false; under.visible = false; G.cause = cause; G.after = 0; G.lost = load; if (run && load) run.fell++; G.hold = 0; G.shake = calm ? 0 : 1.5; sfx('crash'); if (!EK.manual) band?.fall(); if (cause == 'lake') sfx('splash');
  $('hud').classList.add('bang'); $('msg').classList.remove('on'); $('word').textContent = BOOM[cause] || BOOM.tip; $('boom').className = 'on'; sat.fill(0);
  const f = [Math.sin(G.h), -Math.cos(G.h)], tip = Math.sign(G.tilt || 1), right = [-f[1], f[0]], hard = cause == 'tip' ? .62 : cause == 'lake' ? .8 : .28, side = cause == 'tip' ? tip * 1.5 : 0, go = [f[0] * G.v * hard + right[0] * side, f[1] * G.v * hard + right[1] * side];
  const loose = (m, up, spread, spin, more) => { scene.attach(m); const b = { m, half: m.half?.clone(), v: new THREE.Vector3(go[0] + rnd(spread), up, go[1] + rnd(spread)), w: new THREE.Vector3(rnd(spin), rnd(spin), rnd(spin)), person: m.person, ...more }; G.bodies.push(b); return b; };
  G.mid = V().set(G.x, 0, G.z); G.turn = tip; G.wide = 1.6; const at = k ? cargo.localToWorld(V().set(0, items[k].half.y, 0)) : cargo.getWorldPosition(V());
  crew.forEach((c, i) => { const b = loose(c.m, 3.6 + i * .5 + Math.random() * 1.6, 1.5, 7, { who: i, up: 1 + i * .11 + Math.random() * .1 }); b.w.addScaledVector(AX[0].clone().set(right[0], 0, right[1]), -5); });
  const front = scooter.loose(), s = loose(scooter, 1.6, .5, 1.5, { lie: true, heavy: true }); s.w.set(f[0], 0, f[1]).multiplyScalar(tip * 3.6); s.v.multiplyScalar(1.05);
  if (k) items[k].visible = false; const thrown = [go[0] * .8 + right[0] * tip * .9, go[1] * .8 + right[1] * tip * .9];
  mess.begin(k, at, thrown, (m, half, up) => { const b = loose(m, up, 1.5, 9, { half, food: true }); b.v.x = thrown[0] + rnd(1.5); b.v.z = thrown[1] + rnd(1.5); });
  { const m = front; scene.attach(m); const out = -tip * .5; G.bodies.push({ m, half: m.half, v: new THREE.Vector3(f[0] * 5 + right[0] * out, 2.6, f[1] * 5 + right[1] * out), w: V(), roll: 0 }); }
  mess.puff(G.x, .5, G.z, 13, .95, cause == 'lake' ? '#dff6ff' : undefined); mess.puff(G.x + f[0], .3, G.z + f[1], 5, .8, cause == 'lake' ? '#ffffff' : '#fff0d0'); buzz(120); arrow.visible = false;
}
const AX = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)], UP = new THREE.Vector3(0, 1, 0), tq = new THREE.Quaternion(), tv3 = new THREE.Vector3(), store3 = new THREE.Vector3(), te = new THREE.Euler();
const crashTurn = () => (G.cy ?? G.h) + G.turn * .5 + G.after * .1; // which way the crash camera looks
function tumble(dt) {
  G.after += dt; street(dt); const people = G.bodies.filter(b => b.person), blocks = G.after < SHOW + 1 ? [...still, ...autos, ...goats].filter(o => SHAPE[o.k] && o.m.visible && Math.hypot(o.x - G.mid.x, o.z - G.mid.z) < 9).flatMap(circles) : [];
  G.mid.set(0, 0, 0); for (const b of people) G.mid.addScaledVector(b.m.position, 1 / people.length);
  for (const b of G.bodies) {
    const p = b.m.position, f = unwarp(p.x, p.z), wet = city.wet(...f), base = wet ? -.55 : 0;
    if (b.person || b.heavy || b.food) { // stay together, so that everybody fits in the picture
      const dx = G.mid.x - p.x, dz = G.mid.z - p.z, d = Math.hypot(dx, dz), far = b.heavy ? 2 : 1.3; if (d > far) { const k = Math.min(9, (d - far) * 6) * dt / d; b.v.x += dx * k; b.v.z += dz * k; }
    }
    if (b.person) for (const q of G.bodies) if (q != b && (q.person || q.heavy) && Math.abs(p.y - q.m.position.y) < 1) { // nobody sits inside somebody else, or inside the scooter
      if (q.heavy) store3.set(0, 0, 1).applyQuaternion(q.m.quaternion); const along = q.heavy ? clamp((p.x - q.m.position.x) * store3.x + (p.z - q.m.position.z) * store3.z, -1.1, 1.3) : 0;
      const dx = p.x - q.m.position.x - store3.x * along, dz = p.z - q.m.position.z - store3.z * along, d = Math.hypot(dx, dz) || .01, want = q.heavy ? .95 : 1; if (d < want) { const k = Math.min(1, 7 * dt) * (want - d) / d; p.x += dx * k; p.z += dz * k; }
    }
    for (const [x, z, r] of b.half.y > .15 ? blocks : []) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || .01, want = r + .3; if (d < want && p.y < 1.3) { p.x = x + dx / d * want; p.z = z + dz / d * want; const q = (b.v.x * dx + b.v.z * dz) / d; if (q < 0) { b.v.x -= dx / d * q * 1.3; b.v.z -= dz / d * q * 1.3; } } }
    if (b.person && (b.sit || (G.after > b.up && (p.y < b.half.y + .35 || wet) && (Math.hypot(b.v.x, b.v.z) < 2.2 || G.after > b.up + .5)))) sitUp(b, p, base, dt);
    else if (b.roll !== undefined && !wet) rollOn(b, p, dt);
    else fall(b, p, base, wet, dt);
    const g = unwarp(p.x, p.z), t = city.touch(g[0], g[1], Math.max(.35, Math.min(b.half.x, .4) + .2), .2);
    if (t) { const n = city.bendNormal(...g, t[0], t[1]), q = b.v.x * n[0] + b.v.z * n[1]; [p.x, p.z] = warp(g[0] + t[0] * t[2], g[1] + t[1] * t[2]); if (q < 0) { b.v.x -= n[0] * q * 1.4; b.v.z -= n[1] * q * 1.4; } }
    { const q = fest.push(p.x, p.z, .45); if (q) { [p.x, p.z] = q; const v = b.v.x * q[2] + b.v.z * q[3]; if (v < 0) { b.v.x -= q[2] * v * 1.3; b.v.z -= q[3] * v * 1.3; } } } // never into the procession
    if (b.person && !b.m.mesh) b.m.arms.forEach((a, i) => a.rotation.x = p.y > .5 && b.v.length() > 1.5 ? Math.PI + Math.sin(G.after * 22 + i * 2) * .9 : ease(a.rotation.x, 2.6 + i * .5, 4, dt));
  }
  G.wide = Math.max(...people.map(b => Math.hypot(b.m.position.x - G.mid.x, b.m.position.z - G.mid.z)));
  mess.step(dt, crew, sat);
  if (G.lost ? G.after > SHOW && !G.shown : G.after > SHOW + .3) { if (G.lost) finish(); else { const at = backOnRoad(), j = G.job; reset(at, j); if (j?.phase == 'done') G.wait = 1; say(any(['Chalo, chalo!', 'Up, up, up!', 'Nobody saw that'])); } }
}
function sitUp(b, p, base, dt) { // sits up with a small hop and turns to the camera
  if (!b.sit) { b.from = b.m.quaternion.clone(); b.y0 = p.y; b.sit = 0; b.face = rnd(.35); }
  b.sit = Math.min(1, b.sit + dt * 3); sat[b.who] = b.sit; const t = b.sit, e = t * t * (3 - 2 * t), high = b.m.sit || b.half.y * .8, a = crashTurn() + Math.PI + b.face + turnTo(crashTurn() + Math.PI, heading(G.mid.x - p.x, G.mid.z - p.z)) * .12;
  b.m.quaternion.copy(b.from).slerp(tq.setFromEuler(te.set(0, -a, 0)), e); p.y = lerp(b.y0, base + high, e) + Math.sin(t * Math.PI) * .22 + (base ? Math.sin(G.after * 3 + p.x) * .06 : 0);
  b.v.x = ease(b.v.x, 0, 7, dt); b.v.z = ease(b.v.z, 0, 7, dt); b.v.y = 0; p.x += b.v.x * dt; p.z += b.v.z * dt; b.w.set(0, 0, 0);
}
function rollOn(b, p, dt) { // the front wheel runs away by itself, wobbles and falls over
  b.v.y -= 15 * dt; p.addScaledVector(b.v, dt); if (p.y < b.half.y) { p.y = b.half.y; b.v.y = b.v.y < -1.5 ? -b.v.y * .45 : 0; } const v = Math.hypot(b.v.x, b.v.z), k = 1 - .55 * dt; b.v.x *= k; b.v.z *= k; b.roll += v / b.half.y * dt;
  const lean = Math.sin(G.after * 9) * clamp(1.1 - v * .22, 0, .5); b.m.quaternion.setFromEuler(te.set(-b.roll, -heading(b.v.x, b.v.z), lean, 'YZX')); te.order = 'XYZ'; if (v < 1.5) { b.roll = undefined; b.w.set(b.v.z, 0, -b.v.x).multiplyScalar(1.5); }
}
function fall(b, p, base, wet, dt) {
  b.v.y -= 15 * dt; p.addScaledVector(b.v, dt); const w = b.w.length(); if (w > .01) b.m.quaternion.premultiply(tq.setFromAxisAngle(tv3.copy(b.w).divideScalar(w), w * dt));
  let best = 0, dot = -1, reach = 0, sgn = 1;
  AX.forEach((ax, i) => { const y = tv3.copy(ax).applyQuaternion(b.m.quaternion).y, e = b.half.getComponent(i); reach += Math.abs(y) * e; const q = (b.person && i == 1) || (b.lie && i) ? 0 : Math.abs(y); if (q > dot) { dot = q; best = i; sgn = Math.sign(y) || 1; } });
  if (p.y >= base + reach) return;
  if (wet) { if (!b.wet && b.half.y > .15) { b.wet = 1; puff(p.x, 0, p.z, 3, 1, '#dff6ff'); sfx('splash'); } b.v.y = ease(b.v.y, (base + reach - p.y) * 5 + Math.sin(G.after * 3 + p.x) * .2, 8, dt); b.v.x *= .96; b.v.z *= .96; b.w.multiplyScalar(.95); }
  else {
    p.y = reach; const hit = b.v.y < -2.5; if (hit && b.half.y > .2) { puff(p.x, .1, p.z, b.person || b.heavy ? 3 : 1, b.person || b.heavy ? .55 : .3); sfx('bump'); if (b.person) b.m.squash = .8; if (b.heavy) G.shake = Math.max(G.shake, calm ? 0 : .5); } if (hit && b.food) mess.pool(p.x, p.z);
    b.v.y = b.v.y < -1 ? -b.v.y * (b.heavy ? .22 : .36) : 0; const drag = b.heavy ? .95 : .86; b.v.x *= drag; b.v.z *= drag; b.w.multiplyScalar(.78);
    if (b.heavy && G.after < 1 && Math.hypot(b.v.x, b.v.z) > 1.4 && (b.spark = (b.spark || 0) + dt) > .03) { b.spark = 0; mess.sparks(store3.set(p.x, .08, p.z), b.v, 3); }
  }
  if (b.w.length() < 3) { tv3.copy(AX[best]).multiplyScalar(sgn).applyQuaternion(b.m.quaternion); tq.setFromUnitVectors(tv3, UP); const full = tq.clone().multiply(b.m.quaternion); b.m.quaternion.slerp(full, 1 - Math.exp(-9 * dt)); }
}
// Seen enough? A tap goes straight to the end screen
addEventListener('pointerdown', () => { if (G.mode == 'crash' && G.lost && !G.shown && G.after > .7) finish(); });

/* ---------- Drawing the current state ---------- */
let camReady = false; const cam = { p: V(), l: V() }, look = { yaw: 0, pitch: 0, held: false };
const HANDS = V(); let dustT = 0;
function place(dt) {
  if (G.mode != 'crash') {
    rig.position.set(G.x, G.y + (G.y > 0 ? 0 : Math.abs(Math.sin(G.clock * 17)) * .014 * Math.min(Math.abs(G.v), 6) / 6), G.z); rig.rotation.y = -G.h;
    bike.rotation.z = -G.st * .19 * Math.min(1, Math.abs(G.v) / 7); bike.rotation.x = clamp(G.vy * .05, -.2, .3) + clamp(G.pull * .0045, -.06, .03) * Math.min(1, Math.abs(G.v) / 3); // the nose lifts with the gas and dips with the brake
    cargo.rotation.z = -G.tilt - bike.rotation.z; // the lean on screen is exactly the lean that makes it fall
    crew.forEach((c, i) => {
      c.m.rotation.z = clamp(G.tilt * (.2 + i * .13), -.5, .5) + (fest.party > 0 && i != 1 ? Math.sin(G.clock * 6.6 + i) * .16 : 0); c.m.position.y = c.at[1] + (fest.party > 0 && i != 1 ? Math.abs(Math.sin(G.clock * 6.6 + i)) * .07 : 0) + (G.y > 0 ? .1 + i * .06 : Math.sin(G.clock * 15 + i) * .008 * Math.min(1, Math.abs(G.v) / 3));
      const up = G.y > .15 && i != 1; c.m.arms.forEach(a => a.rotation.x = ease(a.rotation.x, up ? 2.9 : a.rest, 12, dt || .016));
    });
    crew[1].m.arms.forEach((a, j) => a.rotation.x = a.rest + (j ? -1 : 1) * G.st * .3);
  }
  scooter.live(dt || .016, G.mode == 'crash' ? { speed: Math.max(0, 9 - G.after * 5), steer: Math.sin(G.after * 9) * Math.exp(-G.after * 2), pull: 0 } : { speed: G.v, steer: G.st, brakes: G.mode == 'ride' && (input.brake || G.hold > 0), pull: G.pull || 0, side: G.st * Math.min(Math.abs(G.v), 8) * 1.2 });
  act(dt || .016); const push = save.fuel <= 0 && G.mode == 'ride' && !G.busy; crew[3].m.visible = !push; pusher.visible = push;
  if (push) { const w = Math.min(1, Math.abs(G.v) / 3), s = Math.sin(G.clock * 11); pusher.position.set(G.x - Math.sin(G.h) * 2.15, .9 + Math.abs(s) * .07 * w, G.z + Math.cos(G.h) * 2.15); pusher.rotation.set(-.28 * w, -G.h, s * .06 * w, 'YXZ'); if (pusher.mesh) { pusher.position.set(G.x - Math.sin(G.h) * 2.3, .94 + Math.abs(s) * .03 * w, G.z + Math.cos(G.h) * 2.3); pusher.rotation.x = 0; shove(pusher, G.clock, w); } else pusher.arms.forEach(a => a.rotation.x = 1.5); }
  const show = (o, on) => { o.m.visible = on && near(o, 105); return o.m.visible; };
  const see = G.mode == 'crash' ? G.mid : G, now = G.clock + (G.after || 0), far = o => Math.hypot(o.x - camera.position.x, o.z - camera.position.z) * crowded(1, .3, .45);
  for (const o of still) if (show(o, awake(o)) && o.k == 'cow') live(o, dt, now, see, far(o));
  for (const g of goats) if (show(g, g.live)) { // turns to where it is going
    const d = Math.abs(g.moving) > .001 ? Math.sign(g.moving) : g.go || 1, q = heading(...bendDir(...g.base, g.up ? d : 0, g.up ? 0 : d)); g.h = q; g.face = g.face === undefined ? q : g.face + turnTo(g.face, q) * (1 - Math.exp(-9 * dt)); g.m.position.set(g.x, 0, g.z); g.m.rotation.y = -(g.face + Math.PI / 2); live(g, dt, now, see, far(g));
  }
  for (const o of autos) if (show(o, !!o.a)) { o.m.position.set(o.x, 0, o.z); o.m.rotation.y = -o.h; live(o, dt, now, see, far(o)); }
  for (const p of folk) if (show(p, true)) { p.m.position.set(p.x, (p.base || 0) + Math.sin(p.jump * Math.PI) * .7, p.z); if (p.k == 'cop') p.m.arms.forEach((a, i) => a.rotation.x = chat && p.talk ? (i ? 1.2 + Math.sin(performance.now() / 260) * .35 : .3) : G.cop && near(p, 30) ? (i ? 2.9 + Math.sin(G.clock * 12) * .3 : 1.5) : .2); if (near(p, 14)) p.h += turnTo(p.h, heading(G.x - p.x, G.z - p.z)) * .08; p.m.rotation.y = -p.h; }
  mess.draw(dt, crew, sat, camera.position);
  wind.blow(dt); if (G.mode == 'ride' && G.y <= 0 && (dustT -= dt) < 0 && (G.road === false ? G.v > 5 : input.brake && G.v > 7)) { dustT = .06; puff(G.x - Math.sin(G.h), .08, G.z + Math.cos(G.h), 2, G.road ? .2 : .42, G.road ? '#b9aea9' : undefined); }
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
  fest.draw(dt, see, camera.position, renderer.domElement.height, smooth.sharp < 1 || camera.aspect > 1 ? .75 : 1, Math.tan(camera.fov * Math.PI / 360) * camera.aspect); rail.draw(near, G.clock); for (const k in racers) racers[k].visible = racers[k] == G.rival?.m && near(G.rival, 110); if (G.rival) { const r = G.rival, w = r.wob > 0 ? Math.sin(G.clock * 15) * .3 * Math.min(1, r.wob) : 0; r.m.position.set(r.x, 0, r.z); r.m.rotation.set(0, -r.h, -(r.st || 0) * .3 * Math.min(1, r.v / 6) + w, 'YXZ'); r.m.who.arms.forEach((a, i) => a.rotation.x = r.off && i && j?.race?.lost ? 2.8 + Math.sin(G.clock * 9) * .3 : a.rest); }
  const chase = G.cop?.run && G.mode == 'ride'; bikeCop.visible = !!chase; if (chase) { const c = G.cop; bikeCop.position.set(c.x, 0, c.z); bikeCop.rotation.y = -c.h; bikeCop.lamps.forEach((l, i) => l.scale.setScalar(Math.floor(G.clock * 7) % 2 == i ? 1.7 : .7)); }
  gates.forEach((m, i) => { const q = G.test, a = q?.gates[i], b = q?.gates[i + 1] || q?.gates[i - 1]; m.visible = !!q && i >= q.i && G.mode == 'ride'; if (m.visible) { m.position.set(a.x, 0, a.z); m.rotation.y = -heading(b.x - a.x, b.z - a.z); m.scale.setScalar(i == q.i ? 1 : .8); } });
  mark.visible = !!g && G.mode == 'ride' && !(G.hold > 0) && !G.busy && !G.test;
  if (g) { const c = tint(); mark.position.set(g.x, 0, g.z); if (mark.c != c) { mark.c = c; for (const m of [mark.ring, mark.fill, mark.pin]) m.material.color.set(c); mark.beam.material.uniforms.c.value.set(c); } mark.pin.position.y = 4.6 + Math.sin(time * 4) * .35; mark.pin.rotation.y = time * 2; mark.ring.scale.setScalar(1 + Math.sin(time * 5) * .03); }
  if (G.mode == 'ride' && g) {
    if (!G.way || (G.wayT -= dt) <= 0) { const h = [Math.sin(G.h), -Math.cos(G.h)]; const f = unwarp(G.x, G.z); G.way = G.test && city.nearRoad(...f).off > 4 ? { points: [f, g.flat], length: Math.hypot(f[0] - g.flat[0], f[1] - g.flat[1]) } : G.test ? { points: [f, G.test.gates[0].flat], length: Math.hypot(f[0] - g.flat[0], f[1] - g.flat[1]) } : city.route(f, g.flat, h); G.wayT = .25; }
    const at = ahead(G.way.points, 15), d = Math.hypot(at[0] - G.x, at[1] - G.z); arrow.visible = Math.hypot(g.x - G.x, g.z - G.z) > (G.test ? 1 : 9) && !(G.hold > 0) && d > 2;
    const a = heading(at[0] - G.x, at[1] - G.z); arrow.h = arrow.h === undefined ? a : arrow.h + turnTo(arrow.h, a) * (1 - Math.exp(-9 * (dt || 1))); arrow.position.set(G.x, 3.05 + G.y + Math.sin(time * 5) * .06, G.z); arrow.rotation.set(0, -arrow.h, 0);
  } else arrow.visible = false;
  const s = G.mode == 'menu' || faces() ? 0 : 12; sun.target.position.set(G.x + Math.sin(G.cy ?? G.h) * s, 0, G.z - Math.cos(G.cy ?? G.h) * s);
  hills.position.set(G.x * .8, 0, G.z * .8); city.cull(G.x, G.z, crowded(1.11, .12, .08));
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
  // Start screen: on a phone the friends stand between the title and the card
  if (G.mode == 'menu' || faces()) { const a = G.h + Math.PI + .55 + Math.sin(G.clock * .35) * .4, r = tall ? 6.4 : 6.2; want.set(G.x - Math.sin(a) * r, tall ? 1.9 : 2.3, G.z + Math.cos(a) * r); see.set(G.x, tall ? -.35 : 1.2, G.z); if (faces()) { const t = performance.now() / 1000, q = G.h + ($garage() ? -2.05 + Math.sin(t * .4) * .65 : -2.5 + Math.sin(t * .3) * .12), d = tall ? 6.6 : 5.6; want.set(G.x - Math.sin(q) * d, 2.1, G.z + Math.cos(q) * d); see.set(G.x, .95, G.z); if (G.mode != 'menu') clearView(want, G.x, G.z); } }
  else if (G.mode == 'crash') {
    // low and close, all four in the picture, turning slowly. On a phone the friends stay above the end card
    const f = cam.mid ||= G.mid.clone(); f.lerp(G.mid, 1 - Math.exp(-7 * dt)); cam.wide = ease(cam.wide || 1.6, clamp(G.wide, .9, 2), 3, dt);
    const a = crashTurn(), r = (cam.wide + (tall ? .5 : 1.4)) / Math.tan(Math.atan(Math.tan(camera.fov * Math.PI / 360) * Math.min(camera.aspect, 1))); want.set(f.x - Math.sin(a) * r, 1.1 + r * .3, f.z + Math.cos(a) * r); cam.drop = ease(cam.drop || 0, G.shown ? 1 : 0, 4, dt); see.set(f.x, tall ? .35 - r * (.06 + .2 * cam.drop) : .1, f.z); if (!tall) { see.x += Math.cos(a) * r * .24 * cam.drop; see.z += Math.sin(a) * r * .24 * cam.drop; } // make room for the end card: below on a tall screen, at the right on a wide one
    clearView(want, f.x, f.z);
  } else {
    G.cy += turnTo(G.cy, G.h + G.st * .12) * (1 - Math.exp(-(G.v < 0 ? 2 : 4.2) * dt));
    const a = G.cy + look.yaw, v = Math.max(0, G.v), back = (tall ? 7 : 6.2) + v * .07, up = (tall ? 4.5 : 3.7) + look.pitch * 5;
    want.set(G.x - Math.sin(a) * back, up + G.y * .3, G.z + Math.cos(a) * back); see.set(G.x + Math.sin(a) * 6.5, (tall ? .55 : 1.05) - look.pitch, G.z - Math.cos(a) * 6.5); clearView(want, G.x, G.z);
  }
  if (G.mode != 'crash') cam.mid = cam.wide = cam.drop = null; const k = G.mode == 'ride' ? 11 : G.mode == 'crash' ? 4.2 : 3.2;
  if (!camReady) { cam.p.copy(want); cam.l.copy(see); camReady = true; } else { cam.p.lerp(want, 1 - Math.exp(-k * dt)); cam.l.lerp(see, 1 - Math.exp(-k * dt)); }
  if (G.mode != 'menu') [cam.p.x, cam.p.z] = outOfWall(cam.p.x, cam.p.z, 1.3); // awnings and balconies stick out about a metre
  camera.position.copy(cam.p); G.shake = Math.max(0, (G.shake || 0) - dt * 2.4);
  if (!calm && G.shake) { camera.position.x += rnd(.12) * G.shake; camera.position.y += rnd(.12) * G.shake; }
  camera.lookAt(cam.l);
  cam.off = ease(cam.off || 0, faces() ? 1 : 0, 6, dt); const W = innerWidth, H = innerHeight; if (cam.off > .01) camera.setViewOffset(W, H, tall ? 0 : W * .23 * cam.off, tall ? H * .27 * cam.off : 0, W, H); else if (camera.view?.enabled) camera.clearViewOffset(); // the garage list covers part of the screen, so the scooter moves aside
  const fov = (tall ? 68 : 57) + (G.mode == 'ride' ? clamp((G.v - 8) * 1.3, 0, 11) : 0);
  if (Math.abs(camera.fov - fov) > .05) { camera.fov = ease(camera.fov, fov, 4, dt); camera.updateProjectionMatrix(); }
}

/* ---------- Sound, all synthesised ---------- */
let ac, engine, band, muted = false; // the band is in music.js
function audioOn() {
  if (ac) { ac.resume?.(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
    o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 320; g.gain.value = 0; o.connect(f).connect(g).connect(ac.destination); o.start(); engine = { o, g, f }; band = makeBand(ac, ac.destination);
  } catch { ac = null; }
}
function tone(type, f0, f1, dur, vol, at = 0) { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur); }
function noise(dur, vol, freq) { const n = ac.sampleRate * dur | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); f.frequency.value = freq; g.gain.value = vol; s.buffer = b; s.connect(f).connect(g).connect(ac.destination); s.start(); }
let lastBump = 0, lastSplat = 0;
function sfx(k) {
  if (!ac || muted || EK.manual) return;
  if (k == 'horn' && save.horn == 'truck') { for (const [t, d] of [[0, .22], [.28, .5]]) for (const f of [233, 294, 349]) tone('sawtooth', f, f * .98, d, .06, t); return; }
  if (k == 'horn' && save.horn == 'music') { [784, 988, 1175, 988, 1319, 1175, 988, 1175].forEach((f, i) => tone('square', f, f, .11, .07, i * .1)); return; }
  if (k == 'horn') { for (const t of [0, .16]) { tone('square', 620, 600, .13, .09, t); tone('square', 780, 760, .13, .07, t); } }
  if (k == 'whistle') for (const t of [0, .28]) for (let i = 0; i < 6; i++) tone('square', 2300 + i % 2 * 260, 2300 + i % 2 * 260, .05, .06, t + i * .04);
  if (k == 'siren') { tone('square', 760, 1020, .4, .035); tone('square', 1020, 760, .45, .035, .4); }
  if (k == 'coin') [1320, 1760].forEach((f, i) => tone('triangle', f, f, .12, .1, i * .06));
  if (k == 'whoosh') { noise(.45, .16, 900); tone('sine', 240, 620, .35, .08); }
  if (k == 'cough') for (const t of [0, .16, .3]) { tone('sawtooth', 90, 45, .1, .14, t); }
  if (k == 'fill') for (let i = 0; i < 9; i++) tone('sine', 220 + i * 22, 300 + i * 24, .11, .1, i * .16);
  if (k == 'ring') for (const at of [0, .1, .2, .3, .7, .8, .9, 1]) tone('square', at * 10 % 2 < 1 ? 880 : 1046, at * 10 % 2 < 1 ? 880 : 1046, .09, .05, at);
  if (k == 'shout') { tone('triangle', 480, 900, .09, .16); tone('sawtooth', 900, 620, .2, .05, .09); tone('triangle', 900, 620, .2, .15, .09); }
  if (k == 'bell') { tone('triangle', 1180, 1150, .3, .06); tone('sine', 2360, 2300, .2, .025); }
  if (k == 'train') for (const [t, d] of [[0, .35], [.45, .9]]) for (const f of [311, 370, 466]) tone('sawtooth', f, f * .99, d, .035, t);
  if (k == 'clack') for (const t of [0, .09]) { tone('sine', 110, 55, .07, .16, t); noise(.05, .07, 1600); }
  if (k == 'peep') { tone('square', 470, 460, .1, .04); tone('square', 470, 460, .18, .04, .15); }
  if (k == 'thud') { tone('sine', 150, 50, .2, .4); noise(.12, .25, 500); }
  if (k == 'scrape') noise(.2, .18, 1400);
  if (k == 'creak') tone('sawtooth', 210, 330, .3, .05);
  if (k == 'moo') tone('sawtooth', 150, 95, .7, .08);
  if (k == 'splash') noise(.9, .5, 1100);
  if (k == 'balloon') { noise(.22, .4, 1500); tone('sine', 520, 120, .12, .2); }
  if (k == 'fizz') noise(.7, .07, 6000);
  if (k == 'bang') { noise(.3, .6, 1800); tone('sine', 160, 45, .2, .4); }
  if (k == 'boom') { noise(.8, .1, 420); tone('sine', 85, 38, .45, .1); }
  if (k == 'splat' && ac.currentTime - lastSplat > .07) { lastSplat = ac.currentTime; noise(.16, .5, 700); tone('sine', 320, 70, .12, .16); }
  if (k == 'flop') { noise(.07, .3, 1500); tone('sine', 420, 180, .08, .12); }
  if (k == 'bonk') { tone('triangle', 520, 260, .22, .3); tone('sine', 1040, 700, .3, .12); }
  if (k == 'clay') { noise(.25, .45, 1800); tone('triangle', 340, 150, .2, .25); }
  if (k == 'card') for (const t of [0, .09, .2]) tone('sine', 170, 80, .08, .22, t);
  if (k == 'steel') [0, .11, .19, .34, .42].forEach((t, i) => { tone('triangle', 1250 + i * 170, 1180 + i * 170, .4, .1, t); tone('square', 2700 - i * 130, 2600, .1, .02, t); });
  if (k == 'glass') { noise(.3, .3, 5200); [2300, 3100, 2700, 3700].forEach((f, i) => tone('sine', f, f * .97, .3, .07, i * .06)); }
  if (k == 'crash') { noise(.7, .8, 2400); tone('sine', 190, 35, .5, .6); [1900, 2600, 3300].forEach((f, i) => tone('triangle', f, f * .8, .35, .07, .08 + i * .09)); }
  if (k == 'bump' && ac.currentTime - lastBump > .09) { lastBump = ac.currentTime; tone('sine', 120, 45, .14, .22); }
  if (k == 'order') [880, 1175].forEach((f, i) => tone('triangle', f, f, .16, .14, i * .11));
  if (k == 'load') { tone('sine', 200, 90, .14, .3); [523, 784].forEach((f, i) => tone('triangle', f, f, .14, .14, .06 + i * .09)); }
  if (k == 'win') [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, .28, .18, i * .12));
}
function hum() { // engine and band follow the ride
  if (!engine) return; const riding = G.mode == 'ride'; band.update({ play: save.music && !muted && !stopped && !EK.manual && !document.hidden && G.mode != 'load', speed: riding ? clamp((Math.abs(G.v) - 1) / 14, 0, 1) : 0, night: air.night.value, hurry: riding && carrying() && !G.parked && G.job.t < 10, soft: !riding, feast: fest.walk ? { kind: fest.kind, near: clamp(1 - (fest.gap(G.x, G.z) - 5) / 45, 0, 1) } : fest.kind == 'holi' ? { kind: 'holi', near: .6 } : null });
  const on = G.mode == 'ride' && !muted && !stopped; engine.g.gain.setTargetAtTime(on ? .035 + .035 * clamp(Math.abs(G.v) / 6, 0, 1) : 0, ac.currentTime, .05); engine.o.frequency.setTargetAtTime(42 + Math.abs(G.v) * 6 + Math.sin(G.clock * 60) * 5, ac.currentTime, .04); }
const buzz = n => { try { navigator.vibrate?.(n); } catch {} };

/* ---------- Input ---------- */
const keys = {}; let padId = null, padX = 0, padSteer = 0, padGas = 0, padBrake = false;
const held = {}, knob = $('stick').firstElementChild;
const readKeys = () => { const k = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0); input.steer = k || padSteer; input.gas = keys.ArrowUp || keys.KeyW || held.gas ? 1 : padGas; input.brake = !!(keys.ArrowDown || keys.KeyS || held.brake || padBrake); }; // gas: 0 to 1
addEventListener('keydown', e => {
  if (/^Arrow|^Space$/.test(e.code)) e.preventDefault(); if (e.repeat) return; keys[e.code] = true; readKeys();
  if (e.code == 'Space' && document.activeElement?.tagName != 'BUTTON') honk();
  if (!e.repeat && (e.code == 'KeyE' || e.code == 'Enter')) action()?.[1](); if (e.code == 'KeyM') bigMap($('atlas').hidden); if (e.code == 'KeyN') $('mute').click();
  if (e.code == 'KeyP' || e.code == 'Escape') { if (!$('atlas').hidden) bigMap(false); else pause(!stopped); }
  if ((e.code == 'Enter' || e.code == 'KeyR') && !$('end').hidden && document.activeElement?.tagName != 'BUTTON') $('again').click();
});
addEventListener('keyup', e => { keys[e.code] = false; readKeys(); });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; readKeys(); });
/* The stick goes both ways: left and right steers, up is gas, down is brake. A small push does a little, a full push does everything.
   It jumps to wherever your thumb lands, and follows sideways if the thumb slides too far. It never follows up or down:
   if it did, easing the thumb back from full gas would land below the middle and slam the brake. */
const pad = $('pad'), stick = $('stick'), REACH = 42; let padY = 0, home = null;
const setPad = (x, y = 0) => { // -1 to 1
  const free = (v, dead) => Math.sign(v) * clamp((Math.abs(v) - dead) / (1 - dead), 0, 1); padSteer = Math.sign(x) * Math.abs(free(x, .1)) ** 1.3; padGas = clamp((-y - .28) / .6, 0, 1); padBrake = y > .5 && y > Math.abs(x) * .8;
  knob.style.transform = `translate(${x * REACH}px,${y * REACH}px)`; readKeys();
};
const moveStick = () => { stick.style.transform = padId === null ? '' : `translate(${padX - home[0]}px,${padY - home[1]}px)`; };
pad.addEventListener('pointerdown', e => {
  if (padId !== null) return; padId = e.pointerId; stick.style.transform = ''; const r = stick.getBoundingClientRect(), m = r.width / 2; home = [r.left + m, r.top + m];
  padX = Math.max(m + 4, e.clientX); padY = Math.min(innerHeight - m - 4, e.clientY); try { pad.setPointerCapture(padId); } catch {} moveStick(); padTo(e); e.preventDefault();
});
const padTo = e => { let x = e.clientX - padX, y = e.clientY - padY; const l = Math.hypot(x, y); if (l > REACH) { const k = 1 - REACH / l; if (l > REACH * 1.5) { padX += x * (1 - REACH * 1.5 / l); moveStick(); } x -= x * k; y -= y * k; } setPad(x / REACH, y / REACH); };
pad.addEventListener('pointermove', e => { if (e.pointerId === padId) padTo(e); });
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(t, e => { if (e.pointerId === padId) { padId = null; moveStick(); setPad(0); } });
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
function dot(g, x, y, r, fill, text, ink = '#2b1230') { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#2b1230'; g.fill(); g.beginPath(); g.arc(x, y, r * .74, 0, 7); g.fillStyle = fill; g.fill(); if (text) { g.fillStyle = ink; g.font = `800 ${r}px "Baloo 2",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y + r * .08); } }
function wedge(g, x, y, r, a) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, -r); g.lineTo(r * .72, r * .8); g.lineTo(0, r * .4); g.lineTo(-r * .72, r * .8); g.closePath(); g.fillStyle = '#fff'; g.strokeStyle = '#2b1230'; g.lineWidth = r * .32; g.lineJoin = 'round'; g.stroke(); g.fill(); g.restore(); }
function drawRail(g, k, u) { // gates, and the train while it runs. Red: closed
  for (let j = 0; j <= N; j++) dot(g, ...k(...warp(RAIL.x, line(j))), (rail.shut[j] ? 5.2 : 3.6) * u, rail.shut[j] ? '#ff2418' : '#fff6dc'); if (!rail.on) return;
  g.beginPath(); for (let i = 0; i <= 5; i++) { const z = rail.front() - rail.dir * rail.length * i / 5; if (Math.abs(z) < RAIL.end) g.lineTo(...k(...warp(RAIL.x, z))); } g.lineCap = 'round'; g.strokeStyle = '#2b1230'; g.lineWidth = 7.5 * u; g.stroke(); g.strokeStyle = '#ff8a1c'; g.lineWidth = 4 * u; g.stroke();
}
const drum = (g, k, r) => { if (fest.walk) dot(g, ...k(fest.walk.x, fest.walk.z), r, '#ff7a14', '♪', '#fff'); }; // the procession on both maps
function drawMini() {
  const s = Math.round(mini.clientWidth * DPR); if (!s || !picture) return; if (mini.width != s) mini.width = mini.height = s;
  const g = mini.getContext('2d'), c = s / 2, z = s / 150, a = -(G.cy ?? G.h), cos = Math.cos(a), sin = Math.sin(a), k = (x, y) => { x = (x - G.x) * z; y = (y - G.z) * z; return [c + x * cos - y * sin, c + x * sin + y * cos]; };
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#b9cf8a'; g.fillRect(0, 0, s, s);
  g.save(); g.translate(c, c); g.rotate(a); g.scale(z / city.PIC, z / city.PIC); g.translate(-(G.x + city.SPAN / 2) * city.PIC, -(G.z + city.SPAN / 2) * city.PIC); g.drawImage(picture, 0, 0); g.restore();
  const t = goal(); if (t) { trace(g, k); g.strokeStyle = '#2b1230'; g.lineWidth = 5.4 * DPR; g.stroke(); g.strokeStyle = tint(); g.lineWidth = 3 * DPR; g.stroke(); let [x, y] = k(t.x, t.z); const d = Math.hypot(x - c, y - c), m = c - 9 * DPR; if (d > m) { x = c + (x - c) / d * m; y = c + (y - c) / d * m; } dot(g, x, y, 7.5 * DPR, tint()); }
  drawRail(g, k, DPR); drum(g, k, 7 * DPR); if (G.rival && !G.rival.off) { const [x, y] = k(G.rival.x, G.rival.z); if (Math.hypot(x - c, y - c) < c - 5 * DPR) dot(g, x, y, 6.5 * DPR, G.rival.who.bike); }
  for (const p of places) { const [x, y] = k(p.sx, p.sz), low = p.kind == 'pump' && save.fuel < .3; if (Math.hypot(x - c, y - c) < c - 6 * DPR && (p.kind != 'rto' || !save.licence)) dot(g, x, y, (low ? 8 + Math.sin(performance.now() / 130) * 1.5 : 5.5) * DPR, DOOR[p.kind].color); }
  const n = [c + Math.sin(a) * (c - 8 * DPR), c - Math.cos(a) * (c - 8 * DPR)]; g.fillStyle = '#2b1230'; g.beginPath(); g.arc(...n, 7 * DPR, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = `800 ${10 * DPR}px "Baloo 2",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', n[0], n[1] + DPR);
  wedge(g, c, c, 8 * DPR, G.h + a);
}
let spots = []; // where the stops are on the big map, for tapping
function drawAtlas(c = $('big'), small) { // small: the little picture on the start screen, without names
  const s = Math.round(c.clientWidth * DPR); if (!s) return; c.width = c.height = s; const g = c.getContext('2d'), crop = 2 * (HALF + 24), z = s / crop, k = (x, y) => [(x + crop / 2) * z, (y + crop / 2) * z], u = s / 380;
  g.drawImage(picture, (city.SPAN - crop) / 2 * city.PIC, (city.SPAN - crop) / 2 * city.PIC, crop * city.PIC, crop * city.PIC, 0, 0, s, s);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const t = goal(); if (t) { trace(g, k); g.strokeStyle = '#2b1230'; g.lineWidth = 8 * u; g.stroke(); g.strokeStyle = tint(); g.lineWidth = 4.6 * u; g.stroke(); }
  g.font = `700 ${12.5 * u}px "Baloo 2",sans-serif`; if (!small) for (const [name, cx, cy] of city.LABELS) { const [x, y] = k(...warp(...city.cellMid(cx, cy))); g.strokeStyle = '#fff6dc'; g.lineWidth = 3.4 * u; name.split(' ').forEach((w, i, l) => { const q = y + (i - (l.length - 1) / 2) * 12 * u; g.strokeText(w, x, q); g.fillStyle = '#2b1230'; g.fillText(w, x, q); }); }
  for (const i in SHOPS) { const p = city.shopSpot(i), [x, y] = k(p.sx, p.sz), r = (small ? 27 : 11) * u; g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#fff6dc'; g.fill(); g.clip(); if (thumbs[i]) g.drawImage(thumbs[i], x - r, y - r, 2 * r, 2 * r); g.restore(); g.beginPath(); g.arc(x, y, r, 0, 7); g.strokeStyle = '#2b1230'; g.lineWidth = 2 * u; g.stroke(); }
  if (!small) { spots = []; for (const p of places) { const [x, y] = k(p.sx, p.sz), on = G.detour == p; if (on) { g.beginPath(); g.arc(x, y, 15 * u, 0, 7); g.fillStyle = '#ffc21c'; g.fill(); } dot(g, x, y, 11 * u, p.kind == 'rto' ? '#fff' : DOOR[p.kind].color, DOOR[p.kind].sign, p.kind == 'rto' ? '#e8251a' : '#fff'); spots.push([x / DPR, y / DPR, p]); } }
  if (!small) { drawRail(g, k, u * 1.2); drum(g, k, 11 * u); }
  const s2 = stopAt(); if (s2) { const [x, y] = k(s2.x, s2.z); if (G.job.phase == 'carry') dot(g, x, y, 10 * u, '#ff4f9a', '★'); else { g.beginPath(); g.arc(x, y, 14 * u, 0, 7); g.strokeStyle = '#ffc21c'; g.lineWidth = 4 * u; g.stroke(); } }
  if (!small) wedge(g, ...k(G.x, G.z), 11 * u, G.h);
}
function bigMap(on) { // also opens from the start screen
  const menu = G.mode == 'menu'; if (on && G.mode != 'ride' && !menu) return;
  stopped = on; $('atlas').hidden = !on; $(menu ? 'start' : 'hud').hidden = on; $('mapback').textContent = menu ? 'Back' : 'Back to riding'; $('maphelp').hidden = menu; if (on) drawAtlas(); hum();
}
$('big').addEventListener('click', e => { // tap a pump, chai stall, garage or the licence office to go there. Tap again to cancel
  if (G.mode != 'ride' || G.test) return; const r = e.currentTarget.getBoundingClientRect(), x = e.clientX - r.left - 4, y = e.clientY - r.top - 4, hit = spots.map(s => [Math.hypot(s[0] - x, s[1] - y), s[2]]).sort((a, b) => a[0] - b[0])[0]; if (!hit || hit[0] > 30) return;
  headTo(G.detour == hit[1] ? null : hit[1]); place(0); drawAtlas();
});
function headTo(p) { if (run) return; G.detour = p; G.way = null; showCard(); if (p) say(`To ${p.name}!`, 1500); }

/* ---------- Screens ---------- */
let stopped = false, msgT, noteT;
function say(t, ms = 1000) { const m = $('msg'); m.textContent = t; m.classList.add('on'); clearTimeout(msgT); msgT = setTimeout(() => m.classList.remove('on'), ms); }
const pic = (id, k) => { const i = $(id); if (thumbs[k]) i.src = thumbs[k].src; };
function showCard() { // the order card at the top
  const j = G.job, c = $('card'), stop = G.test || G.detour; c.hidden = !stop && (!j || j.phase == 'done'); $('bal').hidden = !carrying(); $('time').hidden = !carrying() && !G.test; $('skip').hidden = !!G.test || carrying() || !(G.detour || j?.phase == 'fetch'); $('skip').textContent = G.detour ? 'Cancel stop' : 'Other order'; if (c.hidden) return;
  if (stop) { const k = G.test ? 'rto' : G.detour.kind; $('thumb').src = icon(k); c.classList.remove('carry'); $('step').textContent = G.test ? 'Driving test' : 'Going to'; $('what').textContent = G.test ? `Gate ${G.test.i + 1} of ${G.test.gates.length}` : G.detour.name; $('where').textContent = G.test ? 'on the maidan' : 'then back to the order'; if (j && carrying()) $('load').textContent = ITEMS[j.item].name; return; }
  const it = ITEMS[j.item], fetch = j.phase == 'fetch'; pic('thumb', j.item); c.classList.toggle('carry', !fetch);
  $('step').textContent = fetch ? 'Pick up' : run ? `${run.i + 1} of ${run.jobs.length}` : lastLeg(j) ? 'Deliver' : 'Show it'; $('what').textContent = fetch ? SHOPS[shopOf(j.item)].name : j.who.name; $('where').textContent = fetch ? it.name : `at ${j.who.where}`; $('load').textContent = it.name;
}
const icons = {}; // round signs for pump, chai, garage and licence office
function icon(k) { return icons[k] ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 100; dot(c.getContext('2d'), 50, 50, 44, k == 'rto' ? '#fff' : DOOR[k].color, DOOR[k].sign, k == 'rto' ? '#e8251a' : '#fff'); return c.toDataURL(); })(); }
function note(j, p, sum, won) { // paid
  pic('npic', j.item); $('nwho').textContent = `${j.who.name} paid ₹${sum}`; $('nsay').textContent = `“${any(j.who.thanks)}”`; $('nstars').textContent = '★'.repeat(p.stars) + '☆'.repeat(3 - p.stars);
  if (won) $('nsay').textContent = `${j.race.who.name}: “${j.race.who.lose}”`; $('npay').textContent = (won ? `You won the race: ₹${won}! ` : j.race ? `${j.race.who.name} was first, no prize. ` : '') + (p.late ? 'Late, half pay.' : `₹${p.base} for the order, ₹${p.tip} tip.`) + (G.deal ? ['', ' Bad mood, haggling is risky.', ' Haggling may fail.', ' Happy, a good time to haggle!'][p.stars] : ''); showNote(5200);
}
function showNote(ms) { $('note').hidden = false; clearTimeout(noteT); noteT = setTimeout(() => $('note').hidden = true, ms); }
const WHY = {
  tip: ['Dropped it', null],
  cow: ['Cow wins', ['The cow was here first.', 'Raju tried to negotiate with a cow.']],
  goat: ['Goat verdict', ['Pinky said "it will move". It did not move.', 'The goat is fine. The order is not.']],
  auto: ['Auto-matic', ['The auto driver says it was your mistake.', 'Raju and the auto both had right of way.']],
  cart: ['Fruit salad', ['You owe one fruit seller an apology.', 'Chotu was looking at the mangoes.']],
  wall: ['Hello, wall', ['Raju parked inside the wall.', 'Pinky wanted to go shopping anyway.']],
  naka: ['Naka bandi', ['The barricade did not move. It never does.', 'Raju thought it was a finishing line.']],
  phatak: ['Phatak band', ['The gate was closed. So were Raju\'s eyes.', 'Even the train driver shook his head.']],
  lake: ['Swimming class', ['Only Chotu can swim.', 'The scooter is now a boat. A bad boat.']],
};
function finish() {
  G.shown = true; const j = G.job, w = WHY[G.cause]; $('etitle').textContent = w[0]; $('ewhy').textContent = (w[1] ? any(w[1]) + ' ' : '') + ITEMS[j.item].fell;
  $('again').textContent = run ? 'Carry on' : 'Try again'; $('other').textContent = run ? 'Stop the challenge' : 'Take another order'; $('garage2').hidden = $('end').querySelector('.nums').hidden = !!run;
  $('erank').textContent = run ? `Order ${run.i + 1} of ${run.jobs.length}, ${run.score} points so far. Each fall costs ${daily.POINTS.drop}.` : j.leg ? `Start again from ${CUSTOMERS[j.stops[j.leg - 1].i].name}.` : rank(); $('edone').textContent = today.done; $('ecash').textContent = '₹' + today.cash; $('etotal').textContent = '₹' + save.cash; pic('epic', j.item); keepSave(); $('hud').hidden = true; $('end').hidden = false; $('end').classList.add('new'); setTimeout(() => $('end').classList.remove('new'), 350); // a late tap must not press a button by mistake
}
/* The garage: opens at Raju Garage, from the start screen and after a crash */
let bay = null, tab = 'up'; const $garage = () => !!bay, faces = () => !!bay || !!chat || !!run?.over; // bay: where it was opened from. faces: the camera looks at the four from the front
function openGarage(from) {
  audioOn(); if (from == 'end') { const j = G.job; reset(backOnRoad(), j); G.shown = true; G.parked = true; if (j) items[j.item].visible = false; } if (from != 'start') G.mode = 'talk';
  bay = from; G.v = 0; G.door = null; for (const id of ['hud', 'start', 'end']) $(id).hidden = true; $('garage').hidden = false; $('gdone').textContent = from == 'ride' ? 'Ride on' : 'Done'; drawGarage(); hum();
}
function closeGarage() { const from = bay; bay = null; $('garage').hidden = true; keepSave(); if (from == 'ride') { G.mode = 'ride'; G.parked = true; $('hud').hidden = false; showCard(); } else { $(from).hidden = false; if (from == 'end') $('etotal').textContent = '₹' + save.cash; } }
function buy(cost, what) { if (save.cash < cost) return; save.cash -= cost; what(); keepSave(); dressUp(); sfx(cost ? 'load' : 'coin'); puff(G.x, .5, G.z, 4, .7, '#fff2c4'); drawGarage(); }
function drawGarage() {
  const tag = (t, c, ...kids) => { const e = document.createElement(t); if (c) e.className = c; e.append(...kids); return e; }, list = $('glist'), y = list.scrollTop; $('gcash').textContent = '₹' + save.cash; for (const b of $('gtabs').children) b.classList.toggle('on', b.dataset.tab == tab);
  const btn = (text, cost, fn, on) => { const b = tag('button', 'buy' + (on ? ' on' : ''), text); b.disabled = !fn || save.cash < cost; if (fn) b.onclick = () => buy(cost, fn); return b; }, row = (name, why, mid, b) => tag('div', 'row', tag('div', '', tag('b', '', name), tag('small', '', why)), mid || tag('i'), b);
  if (tab == 'up') list.replaceChildren(...Object.entries(UPGRADES).map(([k, u]) => { const n = up(k), cost = u.cost[n]; return row(u.name, cost > save.cash ? `${u.why}. ₹${cost - save.cash} more needed` : u.why, tag('span', 'pips', ...u.cost.map((_, i) => tag('i', i < n ? 'on' : ''))), cost ? btn('₹' + cost, cost, () => save.up[k] = n + 1) : btn('Full', 0, null, true)); }));
  if (tab == 'paint') list.replaceChildren(tag('div', 'paints', ...PAINTS.map(([name, c], i) => { const own = save.paints.includes(i), b = btn(own ? name : `₹${PAINT_PRICE}`, own ? 0 : PAINT_PRICE, () => { save.paint = i; if (!own) save.paints.push(i); }, save.paint == i); const s = tag('i'); s.style.background = c; b.prepend(s); b.setAttribute('aria-label', `${name}, ${own ? 'yours' : '₹' + PAINT_PRICE}`); return b; })));
  if (tab == 'extra') list.replaceChildren(...Object.entries(EXTRAS).map(([k, x]) => { const own = save.extras.includes(k), on = x.horn ? save.horn == k : save.worn.includes(k), flip = () => { if (x.horn) { save.horn = on ? 'plain' : k; setTimeout(() => sfx('horn'), 250); } else save.worn = on ? save.worn.filter(q => q != k) : [...save.worn, k]; }; return row(x.name, x.horn ? 'A new sound' : 'Only for style', '', own ? btn(on ? 'Take off' : 'Use', 0, flip, on) : btn('₹' + x.cost, x.cost, () => { save.extras.push(k); flip(); })); }));
  list.scrollTop = y;
}
for (const b of $('gtabs').children) b.onclick = () => { tab = b.dataset.tab; $('glist').scrollTop = 0; drawGarage(); };
$('gdone').onclick = closeGarage; $('garage1').onclick = () => openGarage('start'); $('garage2').onclick = () => openGarage('end'); $('do').onclick = e => { e.currentTarget.blur(); action()?.[1](); };
$('fuel').onclick = () => { if (G.mode == 'ride' && !G.test) headTo(G.detour?.kind == 'pump' ? null : nearest('pump')); };
function hideAll() { for (const id of ['start', 'end', 'paused', 'atlas', 'note', 'talk', 'garage', 'result']) $(id).hidden = true; $('hud').hidden = false; stopped = false; padId = null; held.gas = held.brake = false; moveStick(); setPad(0); look.yaw = look.pitch = 0; }
function start() { audioOn(); hideAll(); leaveRun(); reset(START); const k = feastNow(); newJob(k ? FEASTS[k].item : undefined); say(k ? FEASTS[k].hello : 'New order!', k ? 2200 : 1000); }
function again() { const j = G.job; audioOn(); hideAll(); if (!j) return start(); Object.assign(j, { phase: 'carry', cond: j.fromCond || 1, t: j.fromT || j.limit, held: false, bonus: 0 }); reset(j.from || j.shop, j); say('Again!'); }
function other() { if (run) return backToWork(); hideAll(); const at = backOnRoad(); reset(at); turn++; newJob(); }
function skip() { if (G.detour) return headTo(null); if (G.job?.phase != 'fetch' || G.hold > 0) return; turn++; newJob(); say('New order!'); }
function pause(on) { if (G.mode != 'ride' && on) return; $('daily2').hidden = save.done < 2; $('daily2').textContent = run ? 'Stop the challenge' : "Today's challenge"; stopped = on; $('paused').hidden = !on; $('hud').hidden = on || G.mode != 'ride'; hum(); }
$('play').onclick = start; $('again').onclick = again; $('other').onclick = other; $('skip').onclick = e => { e.currentTarget.blur(); skip(); }; $('pause').onclick = () => pause(true); $('resume').onclick = () => pause(false); mini.onclick = () => bigMap(true); $('mapback').onclick = () => bigMap(false); $('seemap').onclick = $('peek').onclick = () => bigMap(true);
$('mute').onclick = () => { muted = !muted; $('mute').textContent = muted ? 'Sound: off' : 'Sound: on'; };
const showMusic = () => { $('band').textContent = save.music ? 'Music: on' : 'Music: off'; }; showMusic();
$('daily1').onclick = $('rerun').onclick = () => startRun(); $('daily2').onclick = () => run ? backToWork() : startRun(); $('share').onclick = share; $('work').onclick = backToWork;
$('band').onclick = () => { save.music = !save.music; keepSave(); showMusic(); };
document.addEventListener('visibilitychange', () => { if (document.hidden && G.mode == 'ride' && !stopped) pause(true); });

/* ---------- Loop ---------- */
const el = { bar: $('bar').firstElementChild };
function put1(id, v) { if (el[id] !== v) { el[id] = v; $(id).textContent = v; } }
function news() { // the one line in the middle of the screen: police first, then the gate in front of you, then the race
  const c = G.cop; if (c) return ['', c.run ? `Get away! ${Math.ceil(c.t)}` : `Police! Brake and stop: ${Math.ceil(c.t)}`]; const f = unwarp(G.x, G.z), j = clamp(Math.round((f[1] + HALF) / P), 0, N), d = Math.abs(f[0] - RAIL.x);
  if (rail.shut[j] && Math.abs(f[1] - line(j)) < 7 && d > 3 && d < 28 && (RAIL.x - f[0]) * Math.sin(G.h) > 0) return ['gate', `Train! Gate opens in ${Math.ceil(rail.opens(j))}`];
  if (fest.walk) { const w = fest.walk, d = fest.gap(G.x, G.z), front = (w.x - G.x) * Math.sin(G.h) - (w.z - G.z) * Math.cos(G.h) > 0, name = FEASTS[fest.kind].walk; if (d < 4 && !w.joined) return ['fest', fest.joined > 0 ? 'Dance with them!' : `Stop here: +${FEAST.time} s`]; if (d > 17 && d < 48 && front && /* closer than that you see it, and the line would cover it */ fest.inStreet(f, 6)) return ['fest', `${name} ahead, pass slowly`]; }
  const r = G.rival; if (r && !r.off && carrying()) { const m = Math.round(Math.abs(r.lead) / 5) * 5, n = r.who.name.split(' ')[1]; return ['race', G.parked ? `First to the door: ₹${RACES.prize}` : m < 5 ? `${n} is next to you` : `${n} is ${m} m ${r.lead > 0 ? 'behind' : 'ahead'}`]; }
}
let stood = 0; const touchy = matchMedia('(pointer: coarse)').matches;
function hudDraw() {
  const wait = G.mode == 'ride' && Math.abs(G.v) < .3 && !input.gas && !input.brake && !G.busy && !(G.hold > 0) && G.job && G.job.phase != 'done'; $('gas').classList.toggle('nudge', wait); // standing still: show how to set off
  if (!wait || news()?.[0] == 'gate') stood = G.clock; else if (G.clock - stood > 3) { stood = G.clock - .5; say(touchy ? 'Push the stick up' : 'Up arrow to go'); }
  put1('cash', run ? `${run.score + (carrying() ? G.job.bonus : 0)} points` : '₹' + save.cash); const kmh = Math.round(Math.abs(G.v) * 3.6); put1('kmh', kmh); $('kmh').classList.toggle('fast', law() && G.v > T.limit); const f = save.fuel.toFixed(2); if (el.f !== f) { el.f = f; $('fuel').style.setProperty('--f', f); $('fuel').classList.toggle('low', f <= .25); }
  const c = G.cop, act = action(); $('do').hidden = !act; if (act) put1('do', act[0]); const w = G.shout; if (el.w !== w) { el.w = w; $('shout').className = w ? 'on ' + (w.side < 0 ? 'l' : w.side > 0 ? 'r' : '') : ''; if (w) { $('sword').textContent = w.word; $('sgo').textContent = w.side < 0 ? '← ' + w.go : w.side > 0 ? w.go + ' →' : w.go; } } const line1 = news(); $('cop').hidden = !line1; if (line1) { put1('cop', line1[1]); $('cop').className = line1[0]; }
  const j = G.job, g = goal(); if (g && G.way) put1('dist', Math.max(0, Math.round(G.way.length / 5) * 5) + ' m'); if (G.test) { const t = Math.max(0, Math.ceil(G.test.t)); put1('time', t + ' s'); $('time').classList.toggle('low', t <= 10); const w = `Gate ${G.test.i + 1} of ${G.test.gates.length}`; if ($('what').textContent != w) showCard(); return; } if (!j) return;
  if (carrying()) { const t = Math.max(0, Math.ceil(j.t)); put1('time', t ? t + ' s' : 'Late'); $('time').classList.toggle('low', t <= 10); put1('cond', (G.grip > 0 ? 'Bunty has it, ' : G.chai > 0 ? `chai ${Math.ceil(G.chai)} s, ` : '') + Math.round(j.cond * 100) + '%'); el.bar.style.left = 50 + clamp(G.tilt / T.fall, -1, 1) * 47 + '%'; }
}
const STEP = 1 / 60;
function step(dt = STEP) { if (G.mode == 'ride') ride(dt); else if (G.mode == 'crash') tumble(dt); else if (G.mode == 'menu' || G.mode == 'talk') { G.clock += dt; street(dt); } }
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
  acc += dt * (G.mode == 'crash' && G.after < .5 && !calm ? .4 : 1); while (acc >= STEP) { step(); acc -= STEP; }
  if (G.mode == 'ride' || G.mode == 'crash') { const s = (day % DAY_LENGTH + DAY_LENGTH) % DAY_LENGTH, late = fest.kind == 'diwali'; day += !late ? dt : s < 275 || s > 412 ? dt * (calm ? 9999 : 75) : s < 400 ? dt : 0; if (late && calm) day = 300; } // Diwali is at night: the sun goes down quickly and waits
  place(dt); shoot(dt); light(); if (G.mode == 'ride') { hudDraw(); if (tick++ % 2 == 0) drawMini(); } hum();
  renderer.render(scene, camera);
}
function light() { // the time of day, everybody's headlights, pigeons and kites
  sky.update(day, camera, G, G.mode == 'crash' ? [] : headlights()); city.signMat.emissiveIntensity = air.night.value * .6; under.material.opacity = .3 + .7 * air.night.value; if (faces()) soft.intensity *= 1.45; birds?.(performance.now() / 1000, air.night.value);
}
function headlights() {
  const l = [];
  for (const o of autos) if (o.a && l.length < 14 && near(o, 110)) for (const s of [-1, 1]) l.push([o.x + Math.sin(o.h) * 1.25 + Math.cos(o.h) * s * .42, .72, o.z - Math.cos(o.h) * 1.25 + Math.sin(o.h) * s * .42]);
  return l;
}
function takeThumbs() { // little pictures of the food for the cards and the map
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(24, 1, .1, 20), l = lights(s); l.position.set(2, 4, 3); s.background = new THREE.Color('#ffe3a3');
  const r = renderer.getPixelRatio(); renderer.setPixelRatio(1); renderer.setSize(128, 128, false);
  for (const k in items) { const m = items[k], h = Math.max(m.half.x * 1.25, m.half.y); s.add(m); m.position.set(0, 0, 0); m.rotation.set(0, .5, 0); c.position.set(0, h * 2.6, h * 5.8); c.lookAt(0, -h * .04, 0); renderer.render(s, c); const i = new Image(); i.src = renderer.domElement.toDataURL('image/png'); thumbs[k] = i; m.removeFromParent(); m.rotation.set(0, 0, 0); }
  renderer.setPixelRatio(r); size();
}
// Handle for automated tests and for Claude Code: EK.G is the live state, EK.step() advances 1/60 s.
const EK = window.EK = { place, T, ITEMS, SHOPS, CUSTOMERS, city, input, step, frame, start, again, other, skip, honk, newJob, reset, loaded, goal, price, renderer, scene, camera, still, goats, autos, folk, crew, smooth, keepSmooth, items, meet, nakas, awake, look, bigMap, thumbs, get save() { return save; }, set save(v) { save = tidy(v); copWait = 0; showMusic(); }, get band() { return band; }, places, nearest, enter, daily, startRun, backToWork, SPECIALS, fest, FEASTS, FEAST, feastFor, feastNow, askFeast, RACES, rail, onTrack, get run() { return run; }, action, haggle, SKILLS, answer, openGarage, closeGarage, headTo, cops, nakas, FRESH, get chat() { return chat; }, get today() { return today; }, get turn() { return turn; }, set turn(v) { turn = v; }, crashNow: c => crash(c), get G() { return G; }, get day() { return day; }, set day(v) { day = v; }, sky, manual: false };
(async () => { // build the city in small pieces so the page never freezes
  const b = $('play'); let t = performance.now(); for (const p of city.build()) if (performance.now() - t > 40) { b.textContent = `Building the city ${Math.round(p * 100)}%`; await new Promise(r => setTimeout(r)); t = performance.now(); }
  callFolk(); sky.lamps(city.LAMPS); birds = makeBirds(scene, ...city.airways()); picture = city.mapPicture(); takeThumbs(); Promise.all(Object.values(thumbs).map(i => i.decode().catch(() => {}))).then(() => { drawAtlas($('peek'), true); $('seemap').disabled = false; });
  const poster = city.spot({ cell: [1, 2], side: 'w', f: .5 }); // a sunny shop front for the start screen. The ride itself begins at START
  Object.assign(G, { x: poster.x, z: poster.z, h: poster.h, cy: poster.h, st: 0, vy: 0, bodies: [] }); mount(); G.mode = 'menu';
  await Promise.race([loading, new Promise(r => setTimeout(r, 8000))]); // wait for the characters, but never more than 8 seconds
  if (G.mode == 'menu') mount(); b.disabled = false; b.textContent = save.done ? 'Back to work' : 'Start work'; $('garage1').hidden = !save.done && !save.cash; $('daily1').hidden = save.done < 2; document.querySelector('#start ul').hidden = save.done > 2; $('dare').hidden = !dared; $('dare').textContent = `A friend dares you: ${dared} points today.` + (save.done < 2 ? ' Two deliveries first, then the challenge opens.' : ''); if (best()) $('daily1').textContent = `Challenge, best ${best()}`; $('rank').textContent = save.done ? `${rank()}. ${save.done} deliveries, ₹${save.cash} saved.` : 'Ride anywhere. 6 shops, 13 customers.';
})().catch(e => { console.error(e); $('play').textContent = 'Something broke. Reload the page.'; });
requestAnimationFrame(frame);
}
