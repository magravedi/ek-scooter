/* The city: map, buildings, what is solid, and the quickest way from one place to another.
   Everything is laid out on a flat square grid ("flat" x, z), then warp() bends the grid so the streets curve.
   North is -z, east is +x. No driving rules in here. */
import * as THREE from 'three';
import { Build, clamp, lerp, rng, pick } from './kit.js';
import { SHOPS, CUSTOMERS } from './orders.js';
import { DRAW, onlooker } from './things.js';

/* ---------- Map ---------- */
export const P = 58, N = 5;                 // metres from street to street, blocks along each side
export const ROAD = 5.4, FACE = 7.4;        // from the middle of a street to its edge, and to the shop fronts
export const HALF = P * N / 2, IN = P / 2 - FACE, EDGE = HALF + 6.15;
const DEEP = 6;
export const MAP = [ // rows from north to south
  ['homes', 'homes', 'lake', 'lake', 'homes'],
  ['homes', 'market', 'market', 'market', 'market'],
  ['temple', 'market', 'garden', 'market', 'market'],
  ['homes', 'market', 'market', 'maidan', 'tent'],
  ['homes', 'homes', 'homes', 'new', 'new'],
];
const OPEN = { lake: 1, temple: 1, garden: 1, maidan: 1, tent: 1 };
export const LABELS = [['Purani Colony', .5, 0], ['Jheel', 2.5, 0], ['Lake Road', 4, 0], ['Phool Gali', 0, 1], ['Bazaar', 1.5, 1], ['Thana', 4, 1], ['Mandir', 0, 2], ['Garden', 2, 2], ['Clinic', 4, 2], ['Gandhi Nagar', 0, 3], ['Sabzi Mandi', 1.5, 3], ['Maidan', 3, 3], ['Shaadi', 4, 3], ['Hostel', 0, 4], ['School', 1, 4], ['Station Road', 2, 4], ['New Colony', 3.5, 4]];

const A = 8, KA = 1 / 38, PA = .6, B = 7, KB = 1 / 42, PB = 2;
export const warp = (x, z) => [x + A * Math.sin(z * KA + PA), z + B * Math.sin(x * KB + PB)];
export function unwarp(X, Z) { let x = X, z = Z; for (let i = 0; i < 4; i++) { x = X - A * Math.sin(z * KA + PA); z = Z - B * Math.sin(x * KB + PB); } return [x, z]; }
// A flat direction, seen in the bent world
export function bendDir(x, z, dx, dz) { const a = dx + A * KA * Math.cos(z * KA + PA) * dz, b = dz + B * KB * Math.cos(x * KB + PB) * dx, l = Math.hypot(a, b) || 1; return [a / l, b / l]; }
export function bendNormal(x, z, nx, nz) { const a = nx - B * KB * Math.cos(x * KB + PB) * nz, b = nz - A * KA * Math.cos(z * KA + PA) * nx, l = Math.hypot(a, b) || 1; return [a / l, b / l]; } // same for the direction a wall faces
export const heading = (dx, dz) => Math.atan2(dx, -dz); // 0 is north, turning right is positive
export const cellMid = (c, r) => [(c + .5) * P - HALF, (r + .5) * P - HALF];
export const line = i => i * P - HALF; // middle of street number i
export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // north, east, south, west

/* ---------- Streets as a network ---------- */
export function hasRoad(i, j, d) { // from crossing (i, j) going in direction d
  const a = i + DIRS[d][0], b = j + DIRS[d][1];
  if (a < 0 || b < 0 || a > N || b > N) return false;
  return !(i == 3 && a == 3 && Math.min(j, b) == 0); // the lake covers this one
}
const id = (i, j) => i * (N + 1) + j, COUNT = (N + 1) ** 2;
const far = Array.from({ length: COUNT }, (_, a) => Array.from({ length: COUNT }, (_, b) => a == b ? 0 : 1e9)), via = far.map(r => r.map(() => -1));
for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) for (let d = 0; d < 4; d++) if (hasRoad(i, j, d)) { const b = id(i + DIRS[d][0], j + DIRS[d][1]); far[id(i, j)][b] = P; via[id(i, j)][b] = b; }
for (let k = 0; k < COUNT; k++) for (let a = 0; a < COUNT; a++) for (let b = 0; b < COUNT; b++) if (far[a][k] + far[k][b] < far[a][b] - 1e-6) { far[a][b] = far[a][k] + far[k][b]; via[a][b] = via[a][k]; }
const nodeAt = n => [line(n / (N + 1) | 0), line(n % (N + 1))];

// The nearest point in the middle of a street: { x, z, up (runs north-south), ends: the two crossings, off: how far away }
export function nearRoad(x, z) {
  let best = null;
  const i0 = clamp(Math.floor((x + HALF) / P), 0, N - 1), j0 = clamp(Math.floor((z + HALF) / P), 0, N - 1);
  const test = (px, pz, up, a, b) => { const off = Math.hypot(px - x, pz - z); if (!best || off < best.off) best = { x: px, z: pz, up, ends: [a, b], off }; };
  for (let j = Math.max(0, j0 - 1); j <= Math.min(N - 1, j0 + 1); j++) for (const i of [i0, i0 + 1]) if (hasRoad(i, j, 2)) test(line(i), clamp(z, line(j), line(j + 1)), true, id(i, j), id(i, j + 1));
  for (let i = Math.max(0, i0 - 1); i <= Math.min(N - 1, i0 + 1); i++) for (const j of [j0, j0 + 1]) test(clamp(x, line(i), line(i + 1)), line(j), false, id(i, j), id(i + 1, j));
  return best;
}
/* Quickest way along the streets. Returns { points: flat [x, z] from start to end, length }.
   dir: the way the scooter faces (flat), so it does not ask for a U-turn unless that is much shorter. */
export function route(from, to, dir) {
  const a = nearRoad(...from), b = nearRoad(...to), same = a.ends[0] == b.ends[0] && a.ends[1] == b.ends[1];
  const back = (px, pz) => { if (!dir) return 0; const x = px - from[0], z = pz - from[1], l = Math.hypot(x, z); return l > 5 && (x * dir[0] + z * dir[1]) / l < -.3 ? 14 : 0; };
  let best = same ? { cost: Math.hypot(a.x - b.x, a.z - b.z) + back(b.x, b.z), mid: [] } : null;
  for (const s of a.ends) for (const e of b.ends) {
    const p = nodeAt(s), q = nodeAt(e), cost = Math.hypot(p[0] - a.x, p[1] - a.z) + far[s][e] + Math.hypot(q[0] - b.x, q[1] - b.z) + back(...p);
    if (!best || cost < best.cost - .01) { const mid = [p]; let n = s; while (n != e) { n = via[n][e]; mid.push(nodeAt(n)); } best = { cost, mid }; }
  }
  const points = [[from[0], from[1]], [a.x, a.z], ...best.mid, [b.x, b.z], [to[0], to[1]]].filter((p, i, l) => !i || Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) > .5);
  let length = 0; for (let i = 1; i < points.length; i++) length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  return { points, length };
}

/* ---------- Places: where a shop or customer stands ---------- */
const SIDE = { n: [0, -1, Math.PI], s: [0, 1, 0], e: [1, 0, Math.PI / 2], w: [-1, 0, -Math.PI / 2] }; // outward direction, and the turn that makes +z face the street
const along = (side, f, w) => { const lim = (side == 'n' || side == 's' ? IN : IN - DEEP) - w / 2; return clamp((f - .5) * 2 * IN, -lim, lim); };
export function spot({ cell: [c, r], side, f }, w = 10) {
  const [mx, mz] = cellMid(c, r), [ox, oz] = SIDE[side], t = along(side, f, w), up = !!ox;
  const at = d => up ? [mx + ox * (IN + d), mz + t] : [mx + t, mz + oz * (IN + d)];
  const go = [oz, -ox]; // riding this way keeps the place on the left, the Indian side of the road
  const stop = at(FACE - 3.2), stand = at(1.05), W = warp(...stop), S = warp(...stand), h = heading(...bendDir(...stop, ...go));
  return { flat: stop, x: W[0], z: W[1], h, sx: S[0], sz: S[1], face: heading(W[0] - S[0], W[1] - S[1]) };
}
export const shopSpot = k => spot(SHOPS[k]);
export const homeSpot = c => spot(c, c.gate ? c.gate[1] : 10);

/* ---------- Solid things ---------- */
const rects = [], posts = []; // rects: buildings [x0, x1, z0, z1]. posts: trees and poles [x, z, radius]
const LAKE = { x: line(3), z: cellMid(0, 0)[1], a: P - FACE - 4.2, b: IN - 4.2 };
export const wet = (x, z) => ((x - LAKE.x) / LAKE.a) ** 4 + ((z - LAKE.z) / LAKE.b) ** 4 < 1;
/* Deepest overlap of a circle (flat) with anything solid: [push x, push z, depth] or null. thin: smaller radius for posts */
export function touch(x, z, r, thin = r) {
  let best = 0, nx = 0, nz = 0;
  const hit = (d, a, b) => { if (d > best) { best = d; nx = a; nz = b; } };
  hit(x - EDGE - 1.25 + r, -1, 0); hit(-x - EDGE - 1.25 + r, 1, 0); hit(z - EDGE - 1.25 + r, 0, -1); hit(-z - EDGE - 1.25 + r, 0, 1);
  for (const [a, b, c, d] of rects) {
    if (x < a - r || x > b + r || z < c - r || z > d + r) continue;
    const px = clamp(x, a, b), pz = clamp(z, c, d), dx = x - px, dz = z - pz, l = Math.hypot(dx, dz);
    if (l > 1e-6) { if (l < r) hit(r - l, dx / l, dz / l); }
    else { const m = Math.min(x - a, b - x, z - c, d - z); m == x - a ? hit(r + m, -1, 0) : m == b - x ? hit(r + m, 1, 0) : m == z - c ? hit(r + m, 0, -1) : hit(r + m, 0, 1); }
  }
  for (const [a, b, q] of posts) { const dx = x - a, dz = z - b, l = Math.hypot(dx, dz) || 1e-6; if (l < q + thin) hit(q + thin - l, dx / l, dz / l); }
  return best ? [nx, nz, best] : null;
}
export const onRoad = (x, z) => { const a = nearRoad(x, z); return Math.max(Math.abs(a.x - x), Math.abs(a.z - z)) < ROAD; };

/* ---------- Signs: one shared picture, two columns of 16 ---------- */
const NAMES = [['Raja Tailors', '#e8257a', '#fff'], ['Chai & Samosa', '#ffc21c', '#2b1230'], ['Mobile Repair', '#00837f', '#fff'], ['Paan Corner', '#1f7a46', '#ffe27a'], ['Saree Palace', '#7a1f6b', '#ffd35c'], ['Sweet House', '#fff6dc', '#d11a3f'], ['Cycle Works', '#2d56b3', '#fff'], ['Kirana Store', '#ff8a1c', '#2b1230'], ['Book Depot', '#2b1230', '#ffe27a'], ['Gupta Electricals', '#d8342a', '#fff6dc']];
const PLAIN = NAMES.length;
for (const s of Object.values(SHOPS)) NAMES.push([s.name, ...s.colors]);
for (const c of CUSTOMERS) if (c.gate) NAMES.push([c.gate[2], c.gate[0] == 'house' ? '#fff6dc' : '#2d56b3', c.gate[0] == 'house' ? '#2b1230' : '#fff']);
NAMES.push(['Boat Club', '#2d56b3', '#fff'], ['Railway Station', '#ffd21c', '#2b1230'], ['Shubh Vivah', '#d11a3f', '#ffe27a'], ['Shri Mandir', '#ff8a1c', '#fff6dc']);
const signNo = t => NAMES.findIndex(n => n[0] == t);
const signCanvas = document.createElement('canvas'); signCanvas.width = signCanvas.height = 1024;
const signTex = new THREE.CanvasTexture(signCanvas); signTex.colorSpace = THREE.SRGBColorSpace; signTex.anisotropy = 4;
const signMat = new THREE.MeshLambertMaterial({ map: signTex });
function paintSigns() {
  const g = signCanvas.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
  NAMES.forEach(([t, bg, fg], i) => { const x = (i >> 4) * 512, y = i % 16 * 64; g.fillStyle = bg; g.fillRect(x, y, 512, 64); g.strokeStyle = fg; g.lineWidth = 3; g.strokeRect(x + 6, y + 6, 500, 52); g.fillStyle = fg; g.font = '800 43px "Baloo 2",sans-serif'; g.fillText(t, x + 256, y + 36, 470); });
  signTex.needsUpdate = true;
}
paintSigns(); document.fonts?.load('800 43px "Baloo 2"').then(paintSigns).catch(() => {});
class Signs {
  constructor() { this.p = []; this.u = []; }
  add(base, i, x, y, z, w, h) {
    const n = Math.ceil(w / 6), l0 = (i >> 4) / 2 + .002, t = 1 - i % 16 / 16 - .002, b = t - 1 / 16 + .004;
    for (let q = 0; q < n; q++) { const a = -w / 2 + w * q / n, e = a + w / n, l = l0 + .496 * q / n, r = l + .496 / n; this.piece(base, [[a, -h / 2], [e, -h / 2], [e, h / 2], [a, h / 2]].map(([u, k]) => new THREE.Vector3(x + u, y + k, z)), [[l, b], [r, b], [r, t], [l, t]]); }
  }
  piece(base, v, uv) {
    v.forEach(q => q.applyMatrix4(base));
    for (const k of [0, 1, 2, 0, 2, 3]) { this.p.push(...((q) => [q[0], v[k].y, q[1]])(warp(v[k].x, v[k].z))); this.u.push(...uv[k]); }
  }
  mesh() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.computeVertexNormals(); return new THREE.Mesh(g, signMat); }
}

/* ---------- Buildings. Local axes: +z faces the street, z = 0 is the shop front ---------- */
// Each block has two meshes: b for the big shapes, d for small details that are only drawn nearby.
class Block {
  constructor() { this.b = new Build({ bend: warp }); this.d = new Build({ bend: warp }); this.s = new Signs(); }
  at(x, y, z, ry = 0) { this.b.at(x, y, z, ry); this.d.at(x, y, z, ry); return this; }
  sign(i, x, y, z, w, h = w / 8) { this.s.add(this.b.base, i, x, y, z, w, h); }
}
const WALLS = { market: ['#ff9f7a', '#59c1b8', '#ffd166', '#f08fb0', '#8fb8e8', '#fbe7c0', '#c9e08a', '#e8785a', '#b79be0'], homes: ['#ffc9a3', '#a8dcd2', '#ffe39a', '#f6b7c9', '#b9d2f0', '#fbeccd', '#dbe8ab', '#f0a286', '#cfbcea'], new: ['#f6efe0', '#dfe9ee', '#f3dcc8', '#e6ead2', '#ecdfee'] };
const BRIGHT = ['#e8257a', '#ffc21c', '#00a39b', '#fff6dc', '#ff8a1c', '#4a7bd0'];
function windows(K, R, w, y, trim, z = .06) {
  for (const x of w > 7 ? [-w * .3, 0, w * .3] : [-w * .24, w * .24]) {
    K.d.slab(trim, x, y, z, 1.24, 1.5, .1).slab('#355468', x, y, z + .05, 1, 1.26, .1).slab(trim, x, y, z + .1, .07, 1.26, .06).slab(trim, x, y + .84, z + .14, 1.4, .08, .36);
    if (R() < .3) K.d.slab(pick(R, ['#e8257a', '#ffc21c', '#fff', '#4a7bd0']), x + .2, y - 1.02, .5, .7, .62, .03);
  }
}
function balcony(K, w, y, trim) { K.b.slab(trim, 0, y - 1.05, .45, w * .9, .14, .9); for (let i = 0; i < 7; i++) K.d.slab(trim, (i - 3) * w * .143, y - .65, .84, .06, .72, .06); K.d.slab(trim, 0, y - .28, .84, w * .9, .08, .1); }
function roofStuff(K, R, w, h) {
  if (R() < .5) K.b.put('cyl', R() < .7 ? '#26242e' : '#e9e2d2', (R() - .5) * w * .4, h + .8, -2.6, 1.3, 1.35, 1.3);
  if (R() < .3) { const y = h + 1.3; K.d.box('#8a6f60', -w * .35, y - .5, -1.6, .08, 1.3, .08).box('#8a6f60', w * .35, y - .5, -1.6, .08, 1.3, .08); for (let i = 0; i < 5; i++) K.d.box(pick(R, BRIGHT), (i - 2) * w * .13, y - .28, -1.6, .75, .75, .03); }
}
function flank(K, R, w, h, side) { // the blank side of a corner building
  for (let y = 5.1; y < h - .8; y += 3.2) for (const z of [-1.6, -4.4]) K.d.box('#fff6dc', side * w / 2, y, z, .16, 1.5, 1.2).box('#355468', side * w / 2, y, z, .22, 1.26, .96);
  const c = pick(R, BRIGHT), e = pick(R, ['#2b1230', '#fff6dc', '#7a1f6b']); K.d.box(e, side * w / 2, 1.75, -3, .14, 2, 3.7).box(c, side * w / 2, 1.75, -3, .2, 1.8, 3.5).put('disc', '#fff6dc', side * w / 2, 1.8, -2.2, 1.1, .26, 1.1, 0, 0, Math.PI / 2);
}
function shopFront(K, R, w, sign, colors, goods) {
  const { b, d } = K, open = goods || R() < .78, ow = w * .8, aw = colors ? colors[0] : pick(R, ['#e8257a', '#00837f', '#ff8a1c', '#2d56b3']);
  d.slab(open ? '#3a2233' : '#7d8f99', 0, 1.4, .05, ow, 2.3, .1);
  if (open) { const g = goods || BRIGHT; for (let i = 0; i < 12; i++) d.slab(pick(R, g), (i % 4 - 1.5) * ow * .235, .86 + (i / 4 | 0) * .6, .14, ow * .19, .34, .16); d.slab('#a56b3a', 0, .5, .42, ow * .94, .55, .42); for (let i = 0; i < 6; i++) d.put('ball', pick(R, g), (i - 2.5) * ow * .15, .88, .44, .32, .28, .3); }
  else for (let i = 0; i < 6; i++) d.slab('#6c7d87', 0, .5 + i * .36, .11, ow, .05, .05);
  if (goods || R() < .8) for (let i = 0; i < 6; i++) b.box(i % 2 ? '#fff6dc' : aw, (i - 2.5) * w * .15, 2.55, .72, w * .15, .06, 1.35, .32);
  d.slab('#8a6f60', 0, .1, .3, w - .1, .2, .6);
  K.sign(sign, 0, goods ? 3.45 : 3.14, goods ? .3 : .14, w * (goods ? .96 : .86)); if (goods) b.slab('#2b1230', 0, 3.45, .14, w, 1.35, .28);
}
function building(K, R, w, style, corner) {
  const floors = style == 'new' ? 3 + (R() * 2.4 | 0) : style == 'homes' ? 1 + (R() * 2.2 | 0) : 1 + (R() * 2.7 | 0), h = 3.3 * floors + .5;
  const wall = pick(R, WALLS[style]), trim = pick(R, ['#fff6dc', '#ffffff', '#2f6f8f', '#8f2f4f']), { b, d } = K;
  b.box(wall, 0, h / 2, -DEEP / 2, w - .1, h, DEEP).box(trim, 0, h, -DEEP / 2, w + .06, .3, DEEP + .2);
  if (R() < (style == 'market' ? .92 : .3)) shopFront(K, R, w, R() * PLAIN | 0);
  else {
    const c = pick(R, ['#8a4a2a', '#2f6f8f', '#1f7a46', '#8f2f4f']), x = (R() - .5) * w * .3;
    d.slab(trim, x, 1.3, .06, 1.5, 2.5, .12).slab(c, x, 1.22, .12, 1.16, 2.24, .12).slab('#c9b48f', x, .12, .5, 1.8, .24, .9).slab(trim, x, 2.75, .4, 2, .12, .9);
    for (const s of [-1, 1]) if (Math.abs(x + s * w * .32) < w * .4) d.slab(trim, x + s * w * .32, 1.75, .06, 1.2, 1.3, .1).slab('#355468', x + s * w * .32, 1.75, .11, .96, 1.06, .1);
    for (const s of [-1, 1]) if (R() < .6) d.put('cyl', '#b9602c', x + s * 1.25, .24, .45, .42, .46, .42).put('ball', '#4d9e3f', x + s * 1.25, .66, .45, .6, .6, .6);
  }
  for (let f = 1; f < floors; f++) { const y = 3.3 * f + 1.8; windows(K, R, w, y, trim); if (R() < .5) balcony(K, w, y, trim); else if (R() < .4) d.slab('#e9ecec', w * .16, y - .5, .3, .8, .55, .5).slab('#8e9aa4', w * .16, y - .5, .54, .5, .4, .04); }
  if (corner) flank(K, R, w, h, corner);
  roofStuff(K, R, w, h);
}
function placeFront(K, R, w, place) { // shops you collect from and gates you deliver to
  const { b, d } = K;
  if (place.goods) {
    const h = 7.2; b.box(place.colors[0], 0, h / 2, -DEEP / 2, w - .1, h, DEEP).box(place.colors[1], 0, h, -DEEP / 2, w + .1, .36, DEEP + .3); shopFront(K, R, w, signNo(place.name), place.colors, place.goods);
    windows(K, R, w, 5.5, place.colors[1]);
    const big = new Build({ bend: warp }), m = K.b.base; big.base.copy(m).multiply(new THREE.Matrix4().compose(new THREE.Vector3(0, h + .18, -1.9), new THREE.Quaternion(), new THREE.Vector3(6, 6, 6)));
    DRAW[place.key](big, true); for (const v of ['p', 'c']) b[v] = b[v].concat(big[v]); // the giant pot, pizza and so on: seen from streets away
    return;
  }
  const [style, , name] = place.gate;
  if (style == 'house') {
    const h = 6.9, wall = pick(R, ['#ff9f7a', '#59c1b8', '#ffd166', '#f08fb0', '#8fb8e8']); b.box(wall, 0, h / 2, -DEEP / 2, w - .1, h, DEEP).box('#fff6dc', 0, h, -DEEP / 2, w + .1, .34, DEEP + .3);
    d.slab('#fff6dc', 0, 1.4, .08, 2.3, 2.8, .16).slab('#8a4a2a', 0, 1.3, .16, 1.8, 2.5, .14).slab('#ffc21c', 0, 1.3, .24, .06, 2.5, .04).slab('#c9b48f', 0, .12, .5, 3, .24, .9);
    for (const s of [-1, 1]) { d.slab('#fff6dc', s * w * .32, 1.8, .06, 1.5, 1.5, .1).slab('#355468', s * w * .32, 1.8, .12, 1.25, 1.25, .1).put('cyl', '#b9602c', s * 1.7, .3, .5, .5, .6, .5).put('ball', '#4d9e3f', s * 1.7, .85, .5, .75, .8, .75); }
    for (let i = 0; i < 15; i++) d.put('ball', i % 2 ? '#ff8a1c' : '#ffc21c', (i / 14 * 2 - 1) * 1.25, 2.72 - Math.sin(i / 14 * Math.PI * 3) ** 2 * .22, .3, .22, .22, .22);
    K.sign(signNo(name), 0, 3.3, .14, 5); windows(K, R, w, 5.2, '#fff6dc'); balcony(K, w, 5.2, '#fff6dc'); return;
  }
  const floors = style == 'office' ? 2 : name[0] == 'S' ? 2 : 4, h = 3.4 * floors + .6, wall = name == 'Police Thana' ? '#e8c9a0' : name == 'City Clinic' ? '#f4f7f7' : name[0] == 'S' ? '#ffe39a' : '#f0a286', trim = name == 'City Clinic' ? '#d8342a' : name == 'Police Thana' ? '#8a3a2a' : '#2d56b3';
  b.box(wall, 0, h / 2, -DEEP / 2, w - .1, h, DEEP).box(trim, 0, h, -DEEP / 2, w + .1, .4, DEEP + .3).slab(trim, 0, .4, .06, w, .8, .12).slab(trim, 0, 3.5, .5, w * .5, .3, 1); K.sign(signNo(name), 0, 4.45, .3, Math.min(w * .85, 11)); b.slab('#2b1230', 0, 4.45, .14, Math.min(w * .87, 11.3), 1.5, .28);
  for (const s of [-1, 1]) d.slab(trim, s * w * .235, 1.75, .8, .3, 3.5, .3);
  d.slab('#3a2233', 0, 1.35, .08, 2.8, 2.7, .1).slab('#c9b48f', 0, .12, .5, w * .5, .24, 1);
  const n = Math.max(2, Math.round(w / 3.4)); for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * w / n, y = f * 3.4 + (f ? 2.1 : 1.9); if ((!f && Math.abs(x) < w * .26) || (f == 1 && y < 5.6 && Math.abs(x) < 5.7)) continue; d.slab(trim, x, y, .08, 1.5, 1.5, .1).slab('#355468', x, y, .13, 1.25, 1.25, .1); if (style == 'block' && floors == 4 && R() < .5) d.slab(pick(R, BRIGHT), x, y - 1.05, .3, .8, .6, .03); }
  if (name == 'City Clinic') b.box('#d8342a', 0, h + 1.5, -1, .7, 2.4, .5).box('#d8342a', 0, h + 1.5, -1, 2.4, .7, .5);
  if (name == 'Police Thana') b.put('cyl', '#8e9aa4', w * .36, h + 1.8, -1, .12, 3.4, .12).box('#ff8a1c', w * .36 + .9, h + 3.2, -1, 1.7, .36, .05).box('#fff', w * .36 + .9, h + 2.84, -1, 1.7, .36, .05).box('#1f7a46', w * .36 + .9, h + 2.48, -1, 1.7, .36, .05);
  if (name[0] == 'S') b.box(wall, 0, h + 1.2, -1.5, 3.4, 2.4, 3).put('cone', trim, 0, h + 3.1, -1.5, 4.4, 1.6, 4.4).put('disc', '#fff', 0, h + 1.4, .02, 1.7, .12, 1.7, Math.PI / 2).slab('#2b1230', 0, h + 1.65, .1, .1, .6, .05).slab('#2b1230', .2, h + 1.4, .1, .45, .1, .05);
}
function builtCell(K, R, c, r, style) {
  const [mx, mz] = cellMid(c, r);
  rects.push([mx - IN, mx + IN, mz - IN, mz + IN]);
  for (const side of 'nsew') {
    const [ox, oz, ry] = SIDE[side], up = !!ox, lim = up ? IN - DEEP : IN;
    const mine = [...Object.entries(SHOPS).map(([key, s]) => ({ ...s, key, w: 10 })), ...CUSTOMERS.filter(q => q.gate).map(q => ({ ...q, w: q.gate[1] }))].filter(q => q.cell[0] == c && q.cell[1] == r && q.side == side).map(q => ({ ...q, t: along(side, q.f, q.w) })).sort((a, b) => a.t - b.t);
    // t runs east or south, so turn it into the building's own left-to-right
    const put = (t, w, f) => { K.at(up ? mx + ox * IN : mx + t, 0, up ? mz + t : mz + oz * IN, ry); f(w); if (R() < .4) onlooker(K.d, R, (R() - .5) * w * .7, .85); };
    const fill = (a, z) => { const n = Math.round((z - a) / 8.4); if (z - a < 1) return; const k = Math.max(1, n), w = (z - a) / k; for (let i = 0; i < k; i++) { const t = a + (i + .5) * w, end = !up && (t - w / 2 < -IN + .1 ? -1 : t + w / 2 > IN - .1 ? 1 : 0); put(t, w, () => building(K, R, w, style, end && end * (side == 'n' ? -1 : 1))); } };
    let from = -lim; for (const q of mine) { fill(from, q.t - q.w / 2); put(q.t, q.w, w => placeFront(K, R, w, q)); from = q.t + q.w / 2; } fill(from, lim);
  }
  K.at(mx, 0, mz); for (let i = 0; i < 2; i++) tree(K, R, (R() - .5) * 18, (R() - .5) * 18, false); // tree tops showing over the roofs
}

/* ---------- Open places ---------- */
function tree(K, R, x, z, solid = true, k = 1) { // tall trunks, so the camera passes under the leaves
  const m = K.b.base.elements, tall = (4.6 + R() * 1.6) * k;
  K.b.put('cyl', '#7a4a2b', x, tall / 2, z, .55 * k, tall, .55 * k);
  const a0 = R() * 6; for (let i = 0; i < 4; i++) K.b.put('ball', ['#3f9142', '#5cad3f', '#2f7a45'][i % 3], x + (i ? Math.cos(a0 + i * 2.1) * 1.35 : 0) * k, tall + (i ? .4 + R() * .7 : 1.7), z + (i ? Math.sin(a0 + i * 2.1) * 1.35 : 0) * k, 3.2 * k, 2.5 * k, 3.2 * k);
  if (solid) posts.push([m[12] + x, m[14] + z, .28 * k]);
}
function bench(K, x, z, ry) { K.d.box('#8a5a2c', x, .5, z, 1.8, .1, .5, 0, ry).box('#8a5a2c', x + Math.sin(ry) * -.25, .85, z + Math.cos(ry) * -.25, 1.8, .4, .08, 0, ry).box('#6e6a72', x, .24, z, 1.5, .46, .3, 0, ry); }
const FOLK = []; // people who jump out of the way, see game.js
const folk = (x, z) => FOLK.push([x, z]);
const cells = {
  lake(K, R, c, r) {
    const [mx, mz] = cellMid(c, r); K.at(mx, 0, mz);
    const inland = c == 2 ? -1 : 1, d = K.d, b = K.b;
    // bank and stone edge, following the same outline as wet()
    if (c == 2) {
      const cx = P / 2, edge = (q, k) => { const u = Math.cos(q), v = Math.sin(q); return [cx + Math.sign(u) * Math.abs(u) ** .5 * LAKE.a * k, Math.sign(v) * Math.abs(v) ** .5 * LAKE.b * k]; }, n = 72;
      for (let i = 0; i < n; i++) {
        const p = edge(i / n * TAU, 1), q = edge((i + 1) / n * TAU, 1), s = edge(i / n * TAU, .955), t = edge((i + 1) / n * TAU, .955);
        const out = v => { const kx = (P + ROADIN) / Math.max(1e-6, Math.abs(v[0] - cx)), kz = ROADIN / Math.max(1e-6, Math.abs(v[1])), k = Math.min(kx, kz); return [cx + (v[0] - cx) * k, v[1] * k]; };
        const P0 = out(p), P1 = out(q);
        b.quad('#8cc063', [p[0], .03, p[1]], [q[0], .03, q[1]], [P1[0], .03, P1[1]], [P0[0], .03, P0[1]]);
        b.quad('#e9dcc0', [p[0], .2, p[1]], [p[0], .02, p[1]], [q[0], .02, q[1]], [q[0], .2, q[1]]).quad('#f6ecd4', [s[0], .2, s[1]], [t[0], .2, t[1]], [q[0], .2, q[1]], [p[0], .2, p[1]]).quad('#b9a888', [s[0], .2, s[1]], [s[0], -.6, s[1]], [t[0], -.6, t[1]], [t[0], .2, t[1]]);
        b.quad('#33a5ca', [cx, -.32, 0], [t[0], -.32, t[1]], [s[0], -.32, s[1]], [s[0], -.32, s[1]]);
      }
      // corners the fan above cannot reach
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x = cx + sx * (P + ROADIN), z = sz * ROADIN; b.quad('#8cc063', ...(sx * sz > 0 ? [[x - sx * 9, .028, z], [x, .028, z], [x, .028, z - sz * 9], [x - sx * 9, .028, z - sz * 9]] : [[x, .028, z], [x - sx * 9, .028, z], [x - sx * 9, .028, z - sz * 9], [x, .028, z - sz * 9]])); }
    }
    for (let i = 0; i < 5; i++) tree(K, R, (i - 2) * 9 + R() * 2, -IN + 1.2 + R(), true, .9);
    if (c == 2) { // boat club
      const t = along('s', .35, 10); d.box('#2b1230', t, 3.35, IN - .3, 8.6, 1.2, .2); b.box('#fff6dc', t, 1.5, IN - 2, 8, 3, 3).box('#2d56b3', t, 3.1, IN - 2, 8.8, .3, 3.8); K.sign(signNo('Boat Club'), t, 3.35, IN - .18, 8.4, 1.05); d.slab('#3a2233', t, 1.2, IN - .45, 2, 2.4, .1); for (const s of [-1, 1]) d.slab('#355468', t + s * 2.6, 1.7, IN - .45, 1.6, 1.2, .1);
      rects.push([mx + t - 4, mx + t + 4, mz + IN - 3.5, mz + IN - .5]);
    }
    for (let i = 0; i < 4; i++) { const x = (R() - .5) * 28 - inland * 6, z = (R() - .5) * 22, a = R() * 6, c1 = BRIGHT[i % 6]; b.box(c1, x, -.05, z, 1.3, .55, 3.2, 0, a).box('#8a5a2c', x, .1, z, 1, .3, 2.7, 0, a).put('cone', c1, x + Math.sin(a) * -1.8, -.02, z + Math.cos(a) * -1.8, .95, .9, .5, -Math.PI / 2, a, 0).box('#fff6dc', x, .3, z, 1.1, .08, .4, 0, a); }
    for (let i = 0; i < 26; i++) { const x = (R() - .5) * 38 - inland * 6, z = (R() - .5) * 27, w = 1.2 + R() * 2.6; d.quad(i % 3 ? '#5cc0de' : '#8fd8ea', [x - w, -.3, z], [x, -.3, z + .16], [x + w, -.3, z], [x, -.3, z - .16]); }
    for (let i = 0; i < 6; i++) { const x = (R() - .5) * 30, z = (R() - .5) * 24; d.put('ball', '#fff', x, -.15, z, .5, .4, .8).put('ball', '#fff', x, .15, z - .4, .26, .3, .26).put('cone', '#ff8a1c', x, .14, z - .6, .1, .2, .1, -Math.PI / 2); }
    for (const x of [-12, 4, 14]) bench(K, x - inland * 2, IN - .9, 0), folk(mx + x + 2.5, mz + IN - 2);
  },
  garden(K, R, c, r) {
    const [mx, mz] = cellMid(c, r), b = K.b, d = K.d; K.at(mx, 0, mz);
    b.floor('#86c25a', -ROADIN, ROADIN, -ROADIN, ROADIN, .03, 6, '#7dba53').floor('#e9d2a4', -2, 2, -ROADIN, ROADIN, .045).floor('#e9d2a4', -ROADIN, ROADIN, -2, 2, .046).put('disc', '#e9d2a4', 0, .03, 0, 17, .05, 17);
    b.put('disc', '#c9b48f', 0, .3, 0, 4.6, .6, 4.6).box('#e8785a', 0, 5, 0, 2.4, 9, 2.4).box('#fff6dc', 0, 9.6, 0, 2.9, .4, 2.9).box('#fff6dc', 0, 11, 0, 2.5, 2.5, 2.5).put('cone', '#8f2f4f', 0, 13.5, 0, 4, 2.8, 4).put('ball', '#ffc21c', 0, 15, 0, .5, .5, .5);
    for (const [x, z, q] of [[0, 1.27, 0], [0, -1.27, Math.PI], [1.27, 0, Math.PI / 2], [-1.27, 0, -Math.PI / 2]]) b.put('disc', '#2b1230', x, 11, z, 1.9, .06, 1.9, Math.PI / 2, 0, -q).put('disc', '#fff', x * 1.03, 11, z * 1.03, 1.65, .08, 1.65, Math.PI / 2, 0, -q).box('#2b1230', x * 1.09, 11.3, z * 1.09, x ? .04 : .12, .7, z ? .04 : .12).box('#2b1230', x * 1.09 + (z ? .24 : 0), 11, z * 1.09 + (x ? .24 : 0), x ? .04 : .55, .12, z ? .04 : .55);
    posts.push([mx, mz, 2.3]);
    for (const x of [-16.5, -8.5, 8.5, 16.5]) for (const z of [-16.5, -8.5, 8.5, 16.5]) if (Math.abs(x) + Math.abs(z) > 18) tree(K, R, x + R() * 2 - 1, z + R() * 2 - 1);
    for (const [x, z, q] of [[-5.5, 10, Math.PI / 2], [5.5, -10, -Math.PI / 2], [10, 5.5, Math.PI], [-10, -5.5, 0]]) bench(K, x, z, q);
    for (const s of [-1, 1]) for (const t of [-1, 1]) for (let i = 0; i < 8; i++) for (const q of [0, 1]) { const u = t * (4 + i * 2.1), v = s * 20.8; d.put('ball', '#4d9e3f', q ? v : u, .15, q ? u : v, 1.9, .5, .9).put('ball', BRIGHT[(i + q) % 6], q ? v : u, .42, q ? u : v, .4, .3, .4); }
    for (const [x, z] of [[-6, 4], [7, 3], [4, -7], [-12, 12], [13, -5], [-4, -13]]) folk(mx + x, mz + z);
  },
  maidan(K, R, c, r) {
    const [mx, mz] = cellMid(c, r), b = K.b, d = K.d; K.at(mx, 0, mz);
    b.floor('#e2bb82', -ROADIN, ROADIN, -ROADIN, ROADIN, .03, 6, '#dcb479').floor('#f0d9a6', -1.7, 1.7, -10.5, 10.5, .045);
    for (const s of [-1, 1]) { for (const x of [-.24, 0, .24]) d.box('#fff6dc', x, .42, s * 9.4, .07, .84, .07); d.floor('#ffffff', -1.3, 1.3, s * 8.2 - .06, s * 8.2 + .06, .055); }
    for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; d.box('#ffffff', Math.cos(a) * 18.5, .05, Math.sin(a) * 18.5, .3, .06, 1.2, 0, -a); }
    for (const [x, z] of [[-20, -20], [20, -19], [-20, 20], [20, 20], [-20.5, 3]]) tree(K, R, x, z);
    b.box('#2b1230', 14, 3.1, 19.6, 6.4, 2.4, .2).box('#8a5a2c', 11.6, 1.2, 19.6, .2, 2.4, .2).box('#8a5a2c', 16.4, 1.2, 19.6, .2, 2.4, .2); d.box('#ffe27a', 13, 3.5, 19.48, 3, .3, .04).box('#fff', 14.4, 2.7, 19.48, 4, .3, .04); posts.push([mx + 11.6, mz + 19.6, .15], [mx + 16.4, mz + 19.6, .15]);
    for (const [x, z] of [[.8, 9], [-.7, -9.5], [4, -4], [-7, 2], [9, 6], [-10, -11], [12, -10]]) folk(mx + x, mz + z);
  },
  temple(K, R, c, r) {
    const [mx, mz] = cellMid(c, r), b = K.b, d = K.d, w = '#fff0d8', o = '#ff8a1c'; K.at(mx, 0, mz);
    b.floor('#e6d3b4', -ROADIN, ROADIN, -ROADIN, ROADIN, .03, 4, '#dcc6a2');
    b.box('#d9b48a', 0, .4, 0, 15, .8, 13).box('#e9cba0', 0, 1, 0, 13.6, .5, 11.6); for (let i = 0; i < 4; i++) d.box('#cba679', 7.7 + i * .5, .5 - i * .13, 0, .5, 1 - i * .26, 5);
    b.box(w, -2, 3.2, 0, 7, 4, 7).box(o, -2, 5.3, 0, 7.6, .4, 7.6);
    for (let i = 0; i < 6; i++) { const s = 6.4 - i * 1.02; b.box(i % 2 ? o : w, -2, 6 + i * 1.35, 0, s, 1.4, s).box('#ffc21c', -2, 6.7 + i * 1.35, 0, s + .25, .14, s + .25); }
    b.put('ball', '#ffc21c', -2, 14.2, 0, 1.5, 1.2, 1.5).put('cone', '#ffc21c', -2, 15.3, 0, .6, 1.5, .6).put('cyl', '#8a5a2c', -2, 16.4, 0, .1, 2.6, .1).box('#e8251a', -2, 17.2, .7, .05, .9, 1.4);
    b.box(w, 4, 4.5, 0, 5.4, .5, 7).put('dome', o, 4, 4.7, 0, 5, 4, 5.6); for (const x of [2, 6.2]) for (const z of [-3, -1.4, 1.4, 3]) b.put('cyl', '#ffd166', x, 2.75, z, .5, 3.1, .5);
    K.at(mx + 6.7, 0, mz, Math.PI / 2); K.sign(signNo('Shri Mandir'), 0, 4.5, .06, 5.6, .5); d.put('cone', '#d9a520', 0, 3.4, -.4, .7, .7, .7); K.at(mx, 0, mz);
    for (let i = 0; i < 16; i++) d.put('ball', i % 2 ? '#ff8a1c' : '#ffc21c', 6.75, 4 - Math.sin(i / 15 * Math.PI * 4) ** 2 * .35, (i / 15 - .5) * 6.4, .3, .3, .3);
    rects.push([mx - 7.5, mx + 9.5, mz - 6.5, mz + 6.5]);
    for (const [x, z, k] of [[-16, -15, 1.3], [-15, 15, 1.2], [15, -16, 1], [15, 17, 1]]) { tree(K, R, x, z, true, k); b.put('disc', '#d8785a', x, .3, z, 2.6 * k, .6, 2.6 * k); posts.push([mx + x, mz + z, 1.3 * k]); }
    for (const [x, z] of [[12, 3], [13, -4], [3, 11], [-6, -11], [-12, 2]]) folk(mx + x, mz + z);
  },
  tent(K, R, c, r) {
    const [mx, mz] = cellMid(c, r), b = K.b, d = K.d; K.at(mx, 0, mz);
    b.floor('#cdb584', -ROADIN, ROADIN, -ROADIN, ROADIN, .03, 6, '#c6ad7a').floor('#d11a3f', -2.2, 2.2, -8, 21, .05);
    for (let i = 0; i < 10; i++) { const x0 = -14 + i * 2.8, x1 = x0 + 2.8, col = ['#e8257a', '#fff6dc', '#ffc21c', '#fff6dc'][i % 4], top = x => 9.4 - Math.abs(x) * .13; // high enough to ride under
      for (const [z0, z1, y0, y1] of [[-10, 2, 7, null], [2, 14, null, 7]]) { const a = y0 ?? top(x0), a2 = y0 ?? top(x1), e = y1 ?? top(x0), e2 = y1 ?? top(x1); b.quad(col, [x0, e, z1], [x1, e2, z1], [x1, a2, z0], [x0, a, z0]).quad('#f6c9a0', [x0, a, z0], [x1, a2, z0], [x1, e2, z1], [x0, e, z1]); }
      for (const z of [-10, 14]) b.put('cone', col, (x0 + x1) / 2, 6.75, z, 2.7, 1.1, .1, Math.PI); }
    for (const x of [-14, 0, 14]) for (const z of [-10, 14]) if (x || z < 0) { for (let i = 0; i < 7; i++) b.put('cyl', i % 2 ? '#fff6dc' : '#e8257a', x, .5 + i, z, .3, 1, .3); posts.push([mx + x, mz + z, .2]); }
    b.box('#8f2f4f', 0, .5, -15, 13, 1, 6).box('#7a1f6b', 0, 4, -17.6, 13, 6.4, .4).box('#ffc21c', 0, 7.3, -17.6, 13.4, .4, .6); K.sign(signNo('Shubh Vivah'), 0, 5.4, -17.36, 9.5, 1.3);
    for (const s of [-1, 1]) d.box('#d11a3f', s * 1.1, 1.6, -16, 1.6, 1.2, 1).box('#ffc21c', s * 1.1, 2.7, -16.4, 1.7, 1.8, .2); for (let i = 0; i < 24; i++) d.put('ball', i % 2 ? '#ff8a1c' : '#ffc21c', (i / 23 - .5) * 12.6, 6.9 - Math.sin(i / 23 * Math.PI * 5) ** 2 * .7, -17.2, .4, .4, .4);
    rects.push([mx - 6.5, mx + 6.5, mz - 18, mz - 12]);
    for (const [x, z] of [[-10, -4], [10, -3], [-9, 6]]) { b.put('disc', '#fff6dc', x, 1, z, 2.4, .12, 2.4).put('cyl', '#e8257a', x, .5, z, 1.9, 1, 1.9); for (let i = 0; i < 5; i++) d.put('ball', BRIGHT[i], x + Math.cos(i * 1.3) * .7, 1.18, z + Math.sin(i * 1.3) * .7, .36, .24, .36); posts.push([mx + x, mz + z, 1.15]); }
    for (let k = 0; k < 4; k++) for (let i = 0; i < 9; i++) d.put('ball', '#fff3a8', -14 + k * 9.3, 6.9 + Math.sin(i / 8 * Math.PI) * -.8, -9 + i * 2.8, .2, .2, .2);
    for (const [x, z] of [[-4, -8], [4, -7], [-6, 10], [6, 9], [12, 16], [-13, 17], [4, 1]]) folk(mx + x, mz + z);
  },
};
const TAU = Math.PI * 2, ROADIN = P / 2 - ROAD; // from the middle of a block to the road

/* ---------- The town edge ---------- */
function outside(K, R, k, side) { // k: segment number along the edge
  const [ox, oz, ry] = SIDE[side], up = !!ox, t = (k + .5) * P - HALF, e = HALF + FACE, b = K.b, d = K.d;
  K.at(up ? ox * e : t, 0, up ? t : oz * e, ry + Math.PI); // +z looks back at the street
  const half = P / 2 + .01;
  if (side == 's') { // railway
    b.floor('#c9a676', -half, half, -34, 0, .01, 8, '#c39f6e').box('#8b7a70', 0, .1, -9.5, P, .24, 4).box('#fff6dc', 0, .55, -.35, P, 1.1, .2);
    for (let i = 0; i < 26; i++) d.box('#5a4034', (i - 12.5) * P / 26, .26, -9.5, .4, .14, 2.9); for (const z of [-8.75, -10.25]) b.box('#8e9aa4', 0, .4, z, P, .16, .12);
    if (k == 2) { // station
      b.box('#e8785a', 0, 2.6, -3.4, 30, 5.2, 4.6).box('#fff6dc', 0, 5.3, -3.4, 31, .4, 5.4).box('#e8785a', 0, 6.4, -3.4, 8, 2.4, 4).put('cone', '#8f2f4f', 0, 8.6, -3.4, 10, 2.2, 5.4); K.sign(signNo('Railway Station'), 0, 4.1, -.85, 13, 1.5); b.box('#2b1230', 0, 4.1, -1.02, 13.4, 1.8, .2);
      for (let i = 0; i < 9; i++) if (Math.abs(i - 4) > 0) d.slab('#fff6dc', (i - 4) * 3.3, 1.6, -1.06, 2, 2.8, .1).slab('#355468', (i - 4) * 3.3, 1.5, -1, 1.6, 2.5, .1); d.slab('#3a2233', 0, 1.45, -1.05, 2.8, 2.9, .12); b.put('disc', '#fff', 0, 6.7, -1.34, 1.6, .12, 1.6, Math.PI / 2);
    }
    if (k > 0 && k < 4) for (let i = 0; i < 3; i++) { const x = (i - 1) * 19.3; b.box(k == 1 && !i ? '#d8342a' : '#2d56b3', x, 2.3, -9.5, 18.6, 3, 2.9).box('#e9e2d2', x, 3.9, -9.5, 18.4, .4, 2.7).box('#ffc21c', x, 1.5, -8.02, 18.6, .24, .06).box('#22202b', x, .7, -9.5, 15, .5, 2); for (let w = 0; w < 8; w++) d.box('#22303c', x + (w - 3.5) * 2.15, 2.75, -8.03, 1.4, .95, .05); }
    for (let i = 0; i < 5; i++) tree(K, R, (i - 2) * 12 + R() * 5, -16 - R() * 8, false);
    return;
  }
  const field = side == 'n' ? '#8cc063' : side == 'e' ? '#d9b45f' : '#a8c765'; b.floor(field, -half, half, -46, 0, .01, 8, side == 'e' ? '#d1aa54' : '#9bbd5b');
  for (let i = 0; i < 7; i++) { const x = (i - 3) * P / 7; b.box(pick(R, ['#f0d3a4', '#ffb999', '#bfe0d8', '#fbe0a0']), x, .7, -.3, P / 7 - .2, 1.4, .26).box('#fff6dc', x, 1.44, -.3, P / 7, .14, .4); if (R() < .5) d.slab(pick(R, BRIGHT), x, .8, -.16, 4.4, .7, .03); }
  for (let i = 0; i < 7; i++) tree(K, R, (i - 3) * 8.2 + R() * 4, -3.4 - R() * 9, false, .9 + R() * .4);
  for (let i = 0; i < 2; i++) if (R() < .75) { const x = (i - .5) * 30 + R() * 6, c = pick(R, WALLS.homes); b.box(c, x, 1.9, -17, 7, 3.8, 6).put('cone', '#c8603a', x, 4.8, -17, 11, 2.4, 9.5); d.slab('#8a4a2a', x, 1.1, -13.98, 1.2, 2.2, .1); }
  if (k == 2) { b.box('#8a5a2c', -7, 2, -1.2, .3, 4, .3).box('#8a5a2c', 7, 2, -1.2, .3, 4, .3).box(pick(R, ['#e8257a', '#00837f']), 0, 5.2, -1.2, 16, 3.6, .2); K.sign(side == 'n' ? 1 : side == 'e' ? 4 : 7, 0, 5.2, -1.08, 15, 1.9); }
}

/* ---------- Put it together, a piece at a time so the page can show progress ---------- */
export const group = new THREE.Group(), parts = []; // parts: { x, z, detail } for hiding far away details
export { FOLK, LAKE };
function finishBlock(K, x, z) {
  const g = new THREE.Group(), main = K.b.mesh(), detail = K.d.p.length ? K.d.mesh(false) : null; g.add(main); if (detail) g.add(detail); if (K.s.p.length) g.add(K.s.mesh());
  group.add(g); const w = warp(x, z); parts.push({ x: w[0], z: w[1], g, detail });
}
function ground() {
  const b = new Build({ bend: warp }), E = HALF + ROAD, R = rng(77);
  for (let i = 0; i <= N; i++) { // only streets get tar, so the lake can lie lower
    const x = line(i), z0 = i == 3 ? line(1) - ROAD : -E; b.floor('#8b7d80', x - ROAD, x + ROAD, z0, E, 0, 6, '#87797d'); if (i == 3) b.floor('#8b7d80', x - ROAD, x + ROAD, -E, line(0) + ROAD, 0, 6, '#87797d');
    if (i < N) for (let j = 0; j <= N; j++) b.floor('#8b7d80', x + ROAD, x + P - ROAD, line(j) - ROAD, line(j) + ROAD, 0, 6, '#87797d');
  }
  const side = '#d8b184', side2 = '#d2a97b', kerb = '#f3dfb8';
  for (const s of [-1, 1]) b.floor(side, s < 0 ? -HALF - FACE : HALF + ROAD, s < 0 ? -HALF - ROAD : HALF + FACE, -HALF - FACE, HALF + FACE, .03, 8, side2).floor(side, -HALF - ROAD, HALF + ROAD, s < 0 ? -HALF - FACE : HALF + ROAD, s < 0 ? -HALF - ROAD : HALF + FACE, .03, 8, side2);
  MAP.forEach((row, r) => row.forEach((kind, c) => {
    const [x, z] = cellMid(c, r), q = ROADIN; if (!OPEN[kind]) b.floor(side, x - q, x + q, z - q, z + q, .03, 8, side2);
    const n = 6; for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const t = -q + (i + .5) * 2 * q / n, l = 2 * q / n; b.box(i % 2 ? kerb : '#e6cd9f', x + t, .05, z + s * q, l, .14, .32); if (!(kind == 'lake' && (c == 2 ? s > 0 : s < 0))) b.box(i % 2 ? kerb : '#e6cd9f', x + s * q, .05, z + t, .32, .14, l); }
  }));
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) for (const d of [1, 2]) if (hasRoad(i, j, d)) {
    const x = line(i), z = line(j), up = d == 2, strip = (a, l, o, w) => up ? b.floor('#fff6dc', x + o - w / 2, x + o + w / 2, z + a, z + a + l, .014, 9) : b.floor('#fff6dc', x + a, x + a + l, z + o - w / 2, z + o + w / 2, .014, 9);
    for (let a = 11; a < P - 12; a += 7) strip(a, 3.4, 0, .18);
    if (i > 0 && j > 0 && i < N && j < N) for (const a of [6.6, P - 8.8]) for (let o = -4.4; o <= 4.5; o += 1.1) strip(a, 2.2, o, .55); // zebra crossings
  }
  for (let i = 0; i < 90; i++) { const up = R() < .5, l = line(R() * (N + 1) | 0) + (R() - .5) * 8, t = (R() - .5) * 2 * HALF, x = up ? l : t, z = up ? t : l; if (onRoad(x, z)) b.put('disc', R() < .5 ? '#7c6f74' : '#94868a', x, .006, z, 1 + R() * 2, .01, 1 + R() * 2.4); }
  const m = b.mesh(false); m.renderOrder = 30; group.add(m);
  const base = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#c9b57a' })); base.position.y = -.9; base.renderOrder = 31; group.add(base);
}
function bunting() {
  const b = new Build({ bend: warp }), R = rng(9), flags = ['#e8257a', '#ffc21c', '#00a39b', '#fff6dc', '#ff8a1c'];
  const built = (c, r) => c >= 0 && r >= 0 && c < N && r < N && !OPEN[MAP[r][c]];
  for (let i = 1; i < N; i++) for (let k = 0; k < N; k++) for (const up of [0, 1]) if (up ? built(i - 1, k) && built(i, k) : built(k, i - 1) && built(k, i)) for (const f of [.32, .68]) if (R() < .75) {
    const t = line(k) + P * f; b.at(up ? line(i) : t, 0, up ? t : line(i), up ? 0 : Math.PI / 2);
    for (const e of [-1, 1]) b.put('cyl', '#6e6a72', e * 6.95, 4.2, 0, .17, 8.4, .17).box('#6e6a72', e * 6.95, 8.1, 0, 1, .1, .1);
    for (let q = 0; q < 22; q++) { const u = q / 21 * 2 - 1, y = 6.9 + u * u * 1.2; b.box('#4a3a48', u * 6.9, y + .1, 0, .68, .03, .03).put('cone', flags[q % 5], u * 6.7, y - .16, 0, .42, .5, .05, Math.PI); }
  }
  const m = b.mesh(); group.add(m);
}
export function* build() {
  const total = N * N + 4 * N + 2; let n = 0;
  ground(); yield ++n / total; bunting(); yield ++n / total;
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const K = new Block(), R = rng(r * 131 + c * 17 + 5), kind = MAP[r][c]; cells[kind] ? cells[kind](K, R, c, r) : builtCell(K, R, c, r, kind); finishBlock(K, ...cellMid(c, r)); yield ++n / total; }
  for (const side of 'nsew') for (let k = 0; k < N; k++) { const K = new Block(), [ox, oz] = SIDE[side], t = (k + .5) * P - HALF, R = rng(k * 7 + side.charCodeAt(0)); outside(K, R, k, side); finishBlock(K, ox ? ox * (HALF + 20) : t, ox ? t : oz * (HALF + 20)); yield ++n / total; }
}
export function cull(x, z) { for (const p of parts) { const d = Math.hypot(p.x - x, p.z - z); p.g.visible = d < 195; if (p.detail) p.detail.visible = d < 84; if (p.g.visible) for (const m of p.g.children) m.renderOrder = 1 + (d / 15 | 0); } } // near blocks are drawn first, so what they hide costs nothing }

/* ---------- Map picture: 2 dots per metre, north up ---------- */
export const PIC = 2, SPAN = 2 * (HALF + 34); // metres across
export function mapPicture() {
  const c = document.createElement('canvas'); c.width = c.height = SPAN * PIC; const g = c.getContext('2d'), k = SPAN / 2;
  const go = (x, z) => { const [a, b] = warp(x, z); return [(a + k) * PIC, (b + k) * PIC]; };
  const area = (color, x0, x1, z0, z1) => { g.fillStyle = color; g.beginPath(); for (let e = 0; e < 4; e++) for (let i = 0; i < 8; i++) { const t = i / 8, q = [[lerp(x0, x1, t), z0], [x1, lerp(z0, z1, t)], [lerp(x1, x0, t), z1], [x0, lerp(z1, z0, t)]][e]; g.lineTo(...go(...q)); } g.closePath(); g.fill(); };
  g.fillStyle = '#b9cf8a'; g.fillRect(0, 0, c.width, c.height); area('#8b7a70', -HALF - 30, HALF + 30, HALF + FACE + 7.5, HALF + FACE + 11.5);
  area('#fffaf0', -HALF - ROAD, HALF + ROAD, -HALF - ROAD, HALF + ROAD);
  const tint = { homes: '#f3c9a5', market: '#f6b08a', new: '#d9cfe0', garden: '#86c25a', maidan: '#e2bb82', temple: '#ffcf8a', tent: '#f3a3b8', lake: '#8cc063' };
  MAP.forEach((row, r) => row.forEach((kind, c) => { const [x, z] = cellMid(c, r), q = ROADIN; area(tint[kind], x - q, x + q + (kind == 'lake' && c == 2 ? 2 * ROAD + 1 : 0), z - q, z + q); }));
  g.fillStyle = '#4bb3d8'; g.beginPath(); for (let i = 0; i < 64; i++) { const u = Math.cos(i / 64 * TAU), v = Math.sin(i / 64 * TAU); g.lineTo(...go(LAKE.x + Math.sign(u) * Math.abs(u) ** .5 * LAKE.a, LAKE.z + Math.sign(v) * Math.abs(v) ** .5 * LAKE.b)); } g.fill();
  for (const [x, z, r] of posts) { g.fillStyle = r > 2 ? '#e8785a' : '#4d9e3f'; g.beginPath(); g.arc(...go(x, z), (r > 2 ? 2.6 : 2) * PIC, 0, TAU); g.fill(); }
  for (const [a, b, d, e] of rects) if (b - a < 30) area('#e8785a', a, b, d, e);
  return c;
}
