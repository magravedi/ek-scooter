/* The railway through town: a short passenger train, its timetable, and the gates on six streets.
   The line runs north to south through the second column of blocks, see RAIL in city.js. The train and the gates know nothing about
   scooters: game.js tells them which crossing is not free, and stops the scooter at a closed gate. */
import * as THREE from 'three';
import { Build, clamp, WALL, WINDOW, BULB } from './kit.js';
import { RAIL, N, line, warp, bendDir, heading } from './city.js';

export const TRAIN = { speed: 11, warn: 5.5, rest: 15, fall: 2.4 }; // m/s, seconds the bell rings before the train is there, seconds between two trains, seconds the arms need to come down
const CARS = [8.8, 9.2, 9.2, 9.2], GAP = .5, LENGTH = CARS.reduce((a, b) => a + b + GAP, 0), FROM = RAIL.end + 26; // it starts out of sight, inside the hill

function car(kind) { // faces -z
  const b = new Build(), k = '#22202b', w = '#fff6dc', l = CARS[kind ? 1 : 0], c = kind ? ['', '#2d56b3', '#e8257a', '#00837f'][kind] : '#ff8a1c';
  b.box(k, 0, .62, 0, 1.7, .5, l - 1.4); for (const z of [-l * .32, l * .32]) for (const s of [-1, 1]) b.box('#4a4456', s * .72, .42, z, .22, .62, 1.7);
  if (kind) {
    b.box(c, 0, 1.55, 0, 2.6, 1.4, l).box(w, 0, 2.65, 0, 2.56, .8, l).box(c, 0, 3.15, 0, 2.66, .22, l).box('#c9c2b4', 0, 3.36, 0, 2.1, .22, l - .3).box('#ffc21c', 0, 2.2, 0, 2.66, .1, l);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) b.box(WINDOW, s * 1.29, 2.66, (i - 2) * 1.35, .06, .58, .92); for (const s of [-1, 1]) for (const z of [-l / 2 + .75, l / 2 - .75]) b.box('#3a2233', s * 1.3, 1.95, z, .05, 1.9, .8);
    for (const [s, z, q] of [[1, -1.35, '#e8257a'], [-1, 1.35, '#ffc21c'], [1, 2.7, '#4aa33a']]) b.box(q, s * 1.36, 2.42, z, .2, .22, .42).put('gem', '#9a5f3c', s * 1.42, 2.68, z, .3, .36, .3); // people at the windows
  } else {
    b.box(c, 0, 1.6, .6, 2.3, 1.5, l - 2.6).box('#ffc21c', 0, 1.32, 0, 2.62, .2, l).box(k, 0, 1.02, 0, 2.6, .42, l).box(c, 0, 2.05, l / 2 - 1.5, 2.6, 2.4, 2.6).box(w, 0, 3.3, l / 2 - 1.5, 2.8, .2, 2.9).box(c, 0, 1.7, -l / 2 + .9, 2.5, 1.7, 1.7).box(w, 0, 2.45, -l / 2 + 1.2, 1.7, .5, 1.2);
    b.box(WINDOW, 0, 2.62, l / 2 - 2.83, 2.2, .62, .06); for (const s of [-1, 1]) b.box(WINDOW, s * 1.31, 2.62, l / 2 - 1.5, .06, .62, 1.5).box(BULB, s * .78, 1.85, -l / 2 + .02, .42, .42, .08).box('#e8251a', s * .5, .72, -l / 2 - .06, .34, .34, .2);
    for (let i = 0; i < 4; i++) b.box(k, 0, 2.38, -.9 + i * .8, 1.5, .1, .4); b.put('gem', '#ff8a1c', -.55, 1.45, -l / 2 - .02, .4, .4, .2).put('gem', '#ffc21c', 0, 1.36, -l / 2 - .02, .4, .4, .2).put('gem', '#ff8a1c', .55, 1.45, -l / 2 - .02, .4, .4, .2);
  }
  return b.mesh(true, WALL);
}
const ARM = 11.9;
function armMesh() { const b = new Build(), n = 7; for (let i = 0; i < n; i++) b.box(i % 2 ? '#fff6dc' : '#e8251a', 0, 0, (i + .5) * ARM / n, .13, .2, ARM / n); return b.box('#22202b', 0, -.05, -.75, .36, .5, .7).mesh(); }

export function makeRail(scene) {
  const R = { s: 0, dir: 1, v: 0, rest: 3, on: false, waits: 0, down: Array(N + 1).fill(0), shut: Array(N + 1).fill(false) };
  const cars = CARS.map((_, i) => { const m = car(i); m.visible = false; scene.add(m); return m; }), red = new THREE.MeshBasicMaterial({ color: '#ff2418' });
  const posts = []; for (let j = 0; j <= N; j++) for (const s of [-1, 1]) {
    const f = [RAIL.x + s * RAIL.gate, line(j) - s * 6.3], w = warp(...f), d = bendDir(...f, 0, s), g = new THREE.Group(), arm = armMesh(), lamp = new Build().put('gem', '#ffffff', -.2, 2.75, 0, .5, .5, .5).put('gem', '#ffffff', .2, 2.75, 0, .5, .5, .5).mesh(false, red);
    arm.position.y = 1.02; g.add(arm, lamp); g.position.set(w[0], 0, w[1]); g.rotation.y = Math.atan2(d[0], d[1]); g.visible = false; scene.add(g); posts.push({ g, arm, lamp, j, x: w[0], z: w[1] });
  }
  const at = j => FROM + R.dir * line(j), ahead = j => at(j) - R.s; // metres from the front of the train to a crossing
  R.reset = () => { Object.assign(R, { s: 0, dir: 1, v: 0, rest: 3, on: false, waits: 0 }); R.down.fill(0); R.shut.fill(false); };
  R.closed = j => R.shut[j] && R.down[j] > .7; // the arm is low enough to stop you
  R.passing = j => R.on && ahead(j) < 7 && ahead(j) > -LENGTH - 7; // the train is on this street right now
  R.opens = j => Math.max(0, (ahead(j) + LENGTH + 8) / TRAIN.speed); // seconds until the gate goes up, when nobody is in the way
  R.front = () => R.dir * (R.s - FROM);
  /* taken(j): is somebody standing on the track there? Then the train brakes and waits. */
  R.step = (dt, running, taken) => {
    if (!R.on) { if (running && (R.rest -= dt) <= 0) { R.on = true; R.s = 0; R.v = TRAIN.speed; } }
    else {
      let want = TRAIN.speed; for (let j = 0; j <= N; j++) { const a = ahead(j); if (a > 0 && a < 24 && taken(j)) want = Math.min(want, Math.sqrt(2 * 5 * Math.max(0, a - 8.5))); }
      R.v = want < R.v ? Math.max(want, R.v - 14 * dt) : Math.min(want, R.v + 4 * dt); R.waits = R.v < .5 ? R.waits + dt : 0; R.s += R.v * dt;
      if (R.s > FROM + RAIL.end + LENGTH + 4) { R.on = false; R.rest = TRAIN.rest; R.dir *= -1; }
    }
    for (let j = 0; j <= N; j++) { R.shut[j] = R.on && ahead(j) < TRAIN.warn * TRAIN.speed && ahead(j) > -LENGTH - 8; R.down[j] = clamp(R.down[j] + (R.shut[j] ? dt / TRAIN.fall : -dt / 1.6), 0, 1); }
  };
  R.draw = (near, clock) => {
    let back = 0; cars.forEach((m, i) => {
      const z = R.dir * (R.s - back - CARS[i] / 2 - FROM), [x, y] = warp(RAIL.x, z); back += CARS[i] + GAP; m.visible = R.on && Math.abs(z) < RAIL.end + 5 && near({ x, z: y }, 125); if (!m.visible) return;
      m.position.set(x, .16 + Math.sin(clock * 9 + i * 1.7) * .015 * R.v / 11, y); m.rotation.y = -heading(...bendDir(RAIL.x, z, 0, R.dir)); m.rotation.z = Math.sin(clock * 3 + i) * .008 * R.v / 11;
    });
    for (const p of posts) { p.g.visible = near(p, 100); if (!p.g.visible) continue; const d = R.down[p.j], e = d * d * (3 - 2 * d); p.arm.rotation.x = -1.32 * (1 - e) + (d == 1 ? Math.sin(clock * 5) * .004 : 0); p.lamp.visible = R.shut[p.j] && Math.floor(clock * 3) % 2 == 0; }
  };
  R.length = LENGTH; return R;
}
