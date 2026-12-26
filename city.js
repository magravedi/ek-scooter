/* The city: map, buildings, what is solid, and the quickest way from one place to another.
   Everything is laid out on a flat square grid ("flat" x, z), then warp() bends the grid so the streets curve.
   North is -z, east is +x. No driving rules in here. */
import * as THREE from 'three';
import { Build, clamp, lerp, rng, pick, WALL, GROUND, WINDOW, BULB, KERB } from './kit.js';
import { SHOPS, CUSTOMERS, PLACES } from './orders.js';
import { DRAW, onlooker } from './things.js';

/* ---------- Map ---------- */
export const P = 58, N = 5;                 // metres from street to street, blocks along each side
export const ROAD = 5.4, FACE = 7.4;        // from the middle of a street to its edge, and to the shop fronts
export const HALF = P * N / 2, IN = P / 2 - FACE, EDGE = HALF + 6.15;
const DEEP = 6;
export const RAIL = { c: 1, x: 1.5 * P - HALF, gap: 3.9, gate: 5.2, end: HALF + FACE + 32 }; // the railway through the second column of blocks: how wide the cut between the houses is, where the gates stand, where the tunnels begin (all half widths, flat map)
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
export const placeSpot = k => spot(PLACES[k], PLACES[k].w);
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

/* ---------- Signs, film posters and wall paintings: one shared picture, 1024 x 2048 ---------- */
const NAMES = [['राजा टेलर्स', '#e8257a', '#fff'], ['Chai & समोसा', '#ffc21c', '#2b1230'], ['मोबाइल Repair', '#00837f', '#fff'], ['पान भंडार', '#1f7a46', '#ffe27a'], ['साड़ी Palace', '#7a1f6b', '#ffd35c'], ['मिठाई घर', '#fff6dc', '#d11a3f'], ['Cycle Works', '#2d56b3', '#fff'], ['किराना Store', '#ff8a1c', '#2b1230'], ['पुस्तक Depot', '#2b1230', '#ffe27a'], ['Gupta Electricals', '#d8342a', '#fff6dc'], ['बैंड बाजा Party', '#d11a3f', '#ffe27a'], ['आयुर्वेदिक दवा', '#dff0c8', '#1f5a34'], ['चश्मा Ghar', '#3fb1cf', '#fff'], ['STD PCO Xerox', '#ffd21c', '#d11a3f'], ['ढाबा Pure Veg', '#1f8a4c', '#fff'], ['चप्पल Bazaar', '#fff6dc', '#2d56b3']];
const PLAIN = NAMES.length, ROWS = 22;
for (const s of Object.values(SHOPS)) NAMES.push([s.name, ...s.colors]);
for (const c of CUSTOMERS) if (c.gate) NAMES.push([c.gate[2], c.gate[0] == 'house' ? '#fff6dc' : '#2d56b3', c.gate[0] == 'house' ? '#2b1230' : '#fff']);
NAMES.push(['Boat Club', '#2d56b3', '#fff'], ['Railway Station', '#ffd21c', '#2b1230'], ['Shubh Vivah', '#d11a3f', '#ffe27a'], ['Shri Mandir', '#ff8a1c', '#fff6dc'], ['Raju Garage', '#ffc21c', '#2b1230'], ['Bharosa Petrol', '#e8251a', '#fff'], ['RTO Office', '#2f6f8f', '#fff'], ['Kaka ki Chai', '#8a3a2a', '#ffe27a']);
const HINDI = { 'Railway Station': 'रेलवे स्टेशन', 'Shubh Vivah': 'शुभ विवाह', 'Shri Mandir': 'श्री मंदिर', 'Bharosa Petrol': 'भरोसा पेट्रोल', 'Kaka ki Chai': 'काका की चाय', 'Police Thana': 'पुलिस थाना', 'Raju Garage': 'राजू Garage' }; // painted instead of the English name
const signNo = t => NAMES.findIndex(n => n[0] == t), signAt = i => [(i / ROWS | 0) * 512, i % ROWS * 64, 512, 64];
const ART = { // [x, y, width, height] in the picture
  film0: [0, 1408, 256, 320], film1: [256, 1408, 256, 320], film2: [512, 1408, 256, 320], film3: [768, 1408, 256, 320], ad0: [0, 1728, 512, 128], ad1: [512, 1728, 512, 128], ad2: [0, 1856, 512, 128],
  rang0: [512, 1856, 128, 128], rang1: [640, 1856, 128, 128], rang2: [768, 1856, 128, 128], rang3: [896, 1856, 128, 128], horn: [0, 1984, 512, 64], ruko: [512, 1984, 256, 64], limit: [768, 1984, 64, 64], learner: [832, 1984, 64, 64],
};
const signCanvas = document.createElement('canvas'); signCanvas.width = 1024; signCanvas.height = 2048;
const signTex = new THREE.CanvasTexture(signCanvas); signTex.colorSpace = THREE.SRGBColorSpace; signTex.anisotropy = 4;
export const signMat = new THREE.MeshLambertMaterial({ map: signTex, emissive: '#ffffff', emissiveMap: signTex, emissiveIntensity: 0, alphaTest: .4 });
let words = '';
function paintSigns() {
  const g = signCanvas.getContext('2d'), T6 = Math.PI * 2; g.clearRect(0, 0, 1024, 2048); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const text = (t, x, y, size, fill, wide, font = 'Modak', edge) => { words += t; g.font = `${font == 'Modak' ? '' : '800 '}${size}px ${font == 'Modak' ? 'Modak' : '"Baloo 2"'},sans-serif`; if (edge) { g.strokeStyle = edge; g.lineWidth = size * .2; g.strokeText(t, x, y, wide); } g.fillStyle = fill; g.fillText(t, x, y, wide); };
  const box = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, ball = (c, x, y, r, q = r) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, q, 0, 0, T6); g.fill(); };
  NAMES.forEach(([t, bg, fg], i) => { const [x, y] = signAt(i); box(bg, x, y, 512, 64); g.strokeStyle = fg; g.lineWidth = 3; g.strokeRect(x + 6, y + 6, 500, 52); text(HINDI[t] || t, x + 256, y + 37, 44, fg, 470, 'Baloo'); });
  const rays = ([x, y, w, h], a, b, cy = .55) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); box(a, x, y, w, h); g.fillStyle = b; for (let i = 0; i < 12; i++) { const q = i / 12 * T6; g.beginPath(); g.moveTo(x + w / 2, y + h * cy); g.lineTo(x + w / 2 + Math.cos(q) * 400, y + h * cy + Math.sin(q) * 400); g.lineTo(x + w / 2 + Math.cos(q + .26) * 400, y + h * cy + Math.sin(q + .26) * 400); g.fill(); } g.restore(); };
  const face = (x, y, r, skin, { glasses, mo, plait, shirt = '#d11a3f' } = {}) => { g.fillStyle = shirt; g.beginPath(); g.ellipse(x, y + r * 1.95, r * 1.5, r, 0, Math.PI, 0); g.fill(); ball('#1f1722', x, y - r * .22, r * 1.1, r * 1.05); if (plait) ball('#1f1722', x + r, y + r * .6, r * .3, r * .9); ball(skin, x, y + r * .1, r * .9, r); if (glasses) { box('#1f1722', x - r * .8, y - r * .12, r * 1.6, r * .12); ball('#1f1722', x - r * .4, y + r * .06, r * .32, r * .25); ball('#1f1722', x + r * .4, y + r * .06, r * .32, r * .25); } else for (const s of [-1, 1]) { ball('#fff', x + s * r * .36, y + r * .05, r * .2); ball('#1f1722', x + s * r * .36, y + r * .05, r * .1); } if (mo) { ball('#1f1722', x - r * .24, y + r * .52, r * .32, r * .12); ball('#1f1722', x + r * .24, y + r * .52, r * .32, r * .12); } else { g.strokeStyle = '#7a1f2b'; g.lineWidth = r * .1; g.beginPath(); g.arc(x, y + r * .4, r * .32, .3, 2.8); g.stroke(); } };
  rays(ART.film0, '#ffc21c', '#ff7a14'); face(128, 1562, 54, '#b97a50', { glasses: 1, mo: 1 }); text('सुपर', 128, 1448, 62, '#fff', 230, 'Modak', '#8a1538'); text('स्कूटर', 128, 1692, 62, '#fff', 230, 'Modak', '#8a1538');
  rays(ART.film1, '#e8257a', '#c2185b'); ball('#ff8fc0', 352, 1560, 62); ball('#ff8fc0', 416, 1560, 62); face(338, 1570, 38, '#b97a50', { shirt: '#2d56b3' }); face(432, 1574, 36, '#c98b60', { plait: 1, shirt: '#ffc21c' }); text('दिल का', 384, 1446, 54, '#ffe27a', 230, 'Modak', '#4a0d2e'); text('METER', 384, 1694, 58, '#ffe27a', 230, 'Modak', '#4a0d2e');
  rays(ART.film2, '#1f2a6b', '#33429a'); ball('#f4ead6', 640, 1572, 46, 62); ball('#5a4034', 640, 1614, 24, 22); for (const s of [-1, 1]) { ball('#e6d9b8', 640 + s * 40, 1508, 9, 34); ball('#f4ead6', 640 + s * 62, 1552, 24, 11); ball('#e8251a', 640 + s * 20, 1560, 9); } text('बकरी', 640, 1448, 60, '#ff5a3c', 230, 'Modak', '#fff6dc'); text('RETURNS', 640, 1696, 44, '#ffe27a', 230, 'Modak', '#0f1640');
  rays(ART.film3, '#00a39b', '#0d857f'); [['#b97a50', 832, 1560, { mo: 1 }], ['#9a5f3c', 960, 1560, { glasses: 1, shirt: '#ffc21c' }], ['#c98b60', 864, 1610, { shirt: '#7a3fb0', plait: 1 }], ['#7d4a2c', 930, 1612, { shirt: '#ff8a1c' }]].forEach(([k, x, y, o]) => face(x, y, 32, k, o)); text('चार यार', 896, 1448, 58, '#fff6dc', 230, 'Modak', '#2b1230'); text('एक स्कूटर', 896, 1696, 44, '#ffc21c', 236, 'Modak', '#2b1230');
  box('#2d56b3', ...ART.ad0); box('#fff6dc', 0, 1844, 512, 12); ball('#ffc21c', 68, 1792, 46); box('#7a2a12', 54, 1762, 28, 62); box('#7a2a12', 61, 1744, 14, 22); box('#e8251a', 52, 1782, 32, 20); text('ठंडा सोडा', 306, 1778, 66, '#fff', 370); text('गर्मी भगाओ!', 306, 1828, 24, '#ffe27a', 370, 'Baloo');
  box('#ffd21c', ...ART.ad1); box('#d8342a', 512, 1728, 512, 14); box('#d8342a', 512, 1842, 512, 14); text('भरोसा CEMENT', 768, 1776, 58, '#d8342a', 480); text('दीवार नहीं हिलेगी', 768, 1822, 28, '#2b1230', 460, 'Baloo');
  box('#1f7a46', ...ART.ad2); ball('#fff6dc', 440, 1920, 52); box('#a8542a', 418, 1896, 44, 44); box('#fff', 414, 1892, 52, 8); text('काका मसाला', 196, 1900, 60, '#ffe27a', 370); text('रोज़ की चाय, असली स्वाद', 196, 1950, 25, '#fff', 370, 'Baloo');
  [['#e8257a', '#ffc21c', '#fff'], ['#2d56b3', '#fff', '#ff8a1c'], ['#fff', '#d11a3f', '#ffc21c'], ['#7a3fb0', '#ffb0d0', '#ffe27a']].forEach(([a, b, c], i) => { const x = 576 + i * 128, y = 1920, n = 8 + i % 2 * 4; ball(b, x, y, 50); for (let k = 0; k < n; k++) { const q = k / n * T6; ball(a, x + Math.cos(q) * 46, y + Math.sin(q) * 46, 15); ball(c, x + Math.cos(q) * 46, y + Math.sin(q) * 46, 7); } for (let k = 0; k < 8; k++) { const q = k / 8 * T6 + .39; g.save(); g.translate(x, y); g.rotate(q); ball(a, 22, 0, 16, 7); g.restore(); } ball(c, x, y, 11); });
  box('#d11a3f', ...ART.horn); box('#1f8a4c', 0, 1984, 70, 64); box('#1f8a4c', 442, 1984, 70, 64); for (const x of [35, 477]) { for (let k = 0; k < 6; k++) ball('#ffc21c', x + Math.cos(k * 1.047) * 14, 2016 + Math.sin(k * 1.047) * 14, 9); ball('#fff', x, 2016, 8); } text('HORN  OK  PLEASE', 256, 2019, 42, '#ffe27a', 360);
  box('#fff', ...ART.ruko); box('#2d56b3', 512, 1984, 256, 12); box('#e8251a', 512, 2036, 256, 12); text('पुलिस POLICE', 640, 2018, 34, '#1d2f7a', 240, 'Baloo');
  box('#fff6dc', ...ART.limit); ball('#e8251a', 800, 2016, 29); ball('#fff', 800, 2016, 21); text('40', 800, 2019, 27, '#1f1722', 40, 'Baloo'); box('#fff', ...ART.learner); text('L', 864, 2020, 58, '#e8251a', 60, 'Baloo');
  signTex.needsUpdate = true;
}
paintSigns(); Promise.all([document.fonts?.load('800 44px "Baloo 2"', words), document.fonts?.load('60px Modak', words)]).then(paintSigns).catch(() => {}); // the words tell the browser which letters to fetch
export function rangoli(size) { // one flat rangoli for festivals, drawn on the crossings
  const [x, y, w, h] = ART.rang0, g = new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, (x + 1 + u.getX(i) * (w - 2)) / 1024, 1 - (y + 1 + (1 - u.getY(i)) * (h - 2)) / 2048); return g;
}
class Signs {
  constructor() { this.p = []; this.u = []; }
  add(base, [px, py, pw, ph], x, y, z, w, h) {
    const n = Math.ceil(w / 6), l = (px + 1) / 1024, r = (px + pw - 1) / 1024, t = 1 - (py + 1) / 2048, b = 1 - (py + ph - 1) / 2048;
    for (let q = 0; q < n; q++) { const a = -w / 2 + w * q / n, e = a + w / n, k = lerp(l, r, q / n), m = lerp(l, r, (q + 1) / n); this.piece(base, [[a, -h / 2], [e, -h / 2], [e, h / 2], [a, h / 2]].map(([u, v]) => new THREE.Vector3(x + u, y + v, z)), [[k, b], [m, b], [m, t], [k, t]]); }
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
  constructor() { this.b = new Build({ bend: warp, tiers: true }); this.d = new Build({ bend: warp, tiers: true }); this.s = new Signs(); }
  at(x, y, z, ry = 0) { this.b.at(x, y, z, ry); this.d.at(x, y, z, ry); return this; }
  sign(i, x, y, z, w, h = w / 8) { this.s.add(this.b.base, signAt(i), x, y, z, w, h); }
  art(key, x, y, z, w, h, ry = 0, rx = 0) { this.s.add(this.b.base.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')).setPosition(x, y, z)), ART[key], 0, 0, 0, w, h); } // rx -90 degrees lays it on the ground
  glow(x, y, z, color, size) { const v = new THREE.Vector3(x, y, z).applyMatrix4(this.b.base), w = warp(v.x, v.z); LAMPS.push([w[0], v.y, w[1], color, size]); }
}
export const LAMPS = []; // lights at night: world [x, y, z, colour, size of the light on the road]
function garland(d, x0, x1, y, z, sag = .3, waves = 2) { const n = Math.ceil((x1 - x0) / .26); for (let i = 0; i <= n; i++) d.put('gem', i % 2 ? '#ff8a1c' : '#ffc21c', lerp(x0, x1, i / n), y - Math.abs(Math.sin(i / n * Math.PI * waves)) * sag, z, .27, .27, .27); }
const WALLS = { market: ['#ff9f7a', '#59c1b8', '#ffd166', '#f08fb0', '#8fb8e8', '#fbe7c0', '#c9e08a', '#e8785a', '#b79be0'], homes: ['#ffc9a3', '#a8dcd2', '#ffe39a', '#f6b7c9', '#b9d2f0', '#fbeccd', '#dbe8ab', '#f0a286', '#cfbcea'], new: ['#f6efe0', '#dfe9ee', '#f3dcc8', '#e6ead2', '#ecdfee'] };
const BRIGHT = ['#e8257a', '#ffc21c', '#00a39b', '#fff6dc', '#ff8a1c', '#4a7bd0'];
function windows(K, R, w, y, trim, z = .06) {
  for (const x of w > 7 ? [-w * .3, 0, w * .3] : [-w * .24, w * .24]) {
    K.d.slab(trim, x, y, z, 1.24, 1.5, .1).slab(WINDOW, x, y, z + .05, 1, 1.26, .1).slab(trim, x, y, z + .1, .07, 1.26, .06).slab(trim, x, y + .84, z + .14, 1.4, .08, .36);
    if (R() < .3) K.d.slab(pick(R, ['#e8257a', '#ffc21c', '#fff', '#4a7bd0']), x + .2, y - 1.02, .5, .7, .62, .03);
  }
}
function balcony(K, w, y, trim) { K.b.slab(trim, 0, y - 1.05, .45, w * .9, .14, .9); for (let i = 0; i < 7; i++) K.d.slab(trim, (i - 3) * w * .143, y - .65, .84, .06, .72, .06); K.d.slab(trim, 0, y - .28, .84, w * .9, .08, .1); }
function roofStuff(K, R, w, h) {
  const d = K.d;
  if (R() < .5) K.b.put('cyl', R() < .7 ? '#26242e' : '#e9e2d2', (R() - .5) * w * .4, h + .8, -2.6, 1.3, 1.35, 1.3);
  if (R() < .3) d.put('disc', '#dfe4e8', w * .3, h + .9, -1.2, 1, .1, 1, 1.1, .6).box('#6e6a72', w * .3, h + .5, -1.35, .07, .8, .07); else if (R() < .12) { const m = K.b.base.clone(); d.base.multiply(new THREE.Matrix4().setPosition(0, h, 0)); onlooker(d, R, w * .2, -1); d.base.copy(m); }
  if (R() < .3) { const y = h + 1.3; K.d.box('#8a6f60', -w * .35, y - .5, -1.6, .08, 1.3, .08).box('#8a6f60', w * .35, y - .5, -1.6, .08, 1.3, .08); for (let i = 0; i < 5; i++) K.d.box(pick(R, BRIGHT), (i - 2) * w * .13, y - .28, -1.6, .75, .75, .03); }
}
function flank(K, R, w, h, side) { // the blank side of a corner building
  for (let y = 5.1; y < h - .8; y += 3.2) for (const z of [-1.6, -4.4]) K.d.box('#fff6dc', side * w / 2, y, z, .16, 1.5, 1.2).box(WINDOW, side * w / 2, y, z, .22, 1.26, .96);
  const x = side * (w / 2 + .03), q = side * Math.PI / 2; if (R() < .5) K.art('ad' + (R() * 3 | 0), x, 1.95, -3, 5.4, 1.35, q); else { const f = R() * 4 | 0; for (let i = 0; i < 3; i++) K.art('film' + (f + i) % 4, x, 1.75 + i % 2 * .12, -3 + (i - 1) * 1.62, 1.5, 1.88, q); }
}
function shopFront(K, R, w, sign, colors, goods) {
  const { b, d } = K, open = goods || R() < .78, ow = w * .8, aw = colors ? colors[0] : pick(R, ['#e8257a', '#00837f', '#ff8a1c', '#2d56b3']);
  d.slab(open ? '#3a2233' : '#7d8f99', 0, 1.4, .05, ow, 2.3, .1);
  if (open) { const g = goods || BRIGHT; for (let i = 0; i < 12; i++) d.slab(pick(R, g), (i % 4 - 1.5) * ow * .235, .86 + (i / 4 | 0) * .6, .14, ow * .19, .34, .16); d.slab('#a56b3a', 0, .5, .42, ow * .94, .55, .42); for (let i = 0; i < 6; i++) d.put('bead', pick(R, g), (i - 2.5) * ow * .15, .88, .44, .32, .28, .3); d.put('gem', BULB, 0, 2.2, .4, .2, .26, .2); K.glow(0, 2.2, .5, '#ffb866', 7.5); if (R() < .45) garland(d, -ow / 2, ow / 2, 2.6, .3, .32, 3); }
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
    const c = pick(R, ['#8a4a2a', '#2f6f8f', '#1f7a46', '#8f2f4f']), x = (R() - .5) * w * .3; b.slab(pick(R, ['#b5533c', '#2f7f86', '#a3426a', '#c98a2c', '#4f7f4a']), 0, .5, .02, w - .1, 1, .05);
    if (R() < .7) K.art('rang' + (R() * 4 | 0), x, .055, 1.2, 1.35, 1.35, 0, -Math.PI / 2); if (R() < .4) garland(d, x - .75, x + .75, 2.62, .2, .2, 3); if (R() < .5) { d.put('gem', BULB, x + .95, 2.3, .3, .2, .26, .2); K.glow(x + .95, 2.3, .35, '#ffb866', 5); }
    d.slab(trim, x, 1.3, .06, 1.5, 2.5, .12).slab(c, x, 1.22, .12, 1.16, 2.24, .12).slab('#c9b48f', x, .12, .5, 1.8, .24, .9).slab(trim, x, 2.75, .4, 2, .12, .9);
    for (const s of [-1, 1]) if (Math.abs(x + s * w * .32) < w * .4) d.slab(trim, x + s * w * .32, 1.75, .06, 1.2, 1.3, .1).slab(WINDOW, x + s * w * .32, 1.75, .11, .96, 1.06, .1);
    for (const s of [-1, 1]) if (R() < .6) d.put('cyl', '#b9602c', x + s * 1.25, .24, .45, .42, .46, .42).put('ball', '#4d9e3f', x + s * 1.25, .66, .45, .6, .6, .6);
  }
  for (let f = 1; f < floors; f++) { const y = 3.3 * f + 1.8; windows(K, R, w, y, trim); if (R() < .5) balcony(K, w, y, trim); else if (R() < .4) d.slab('#e9ecec', w * .16, y - .5, .3, .8, .55, .5).slab('#8e9aa4', w * .16, y - .5, .54, .5, .4, .04); }
  if (corner) for (const q of corner == 2 ? [-1, 1] : [corner]) flank(K, R, w, h, q);
  roofStuff(K, R, w, h);
}
function placeFront(K, R, w, place) { // shops you collect from and gates you deliver to
  const { b, d } = K; if (place.kind) return townFront(K, R, w, place);
  if (place.goods) {
    const h = 7.2; b.box(place.colors[0], 0, h / 2, -DEEP / 2, w - .1, h, DEEP).box(place.colors[1], 0, h, -DEEP / 2, w + .1, .36, DEEP + .3); shopFront(K, R, w, signNo(place.name), place.colors, place.goods);
    windows(K, R, w, 5.5, place.colors[1]);
    const big = new Build({ bend: warp, tiers: true }), m = K.b.base; big.base.copy(m).multiply(new THREE.Matrix4().compose(new THREE.Vector3(0, h + .18, -1.9), new THREE.Quaternion(), new THREE.Vector3(6, 6, 6)));
    DRAW[place.key](big, true); for (const v of ['p', 'c', 's']) b[v] = b[v].concat(big[v]); // the giant pot, pizza and so on: seen from streets away
    return;
  }
  const [style, , name] = place.gate;
  if (style == 'house') {
    const h = 6.9, wall = pick(R, ['#ff9f7a', '#59c1b8', '#ffd166', '#f08fb0', '#8fb8e8']); b.box(wall, 0, h / 2, -DEEP / 2, w - .1, h, DEEP).box('#fff6dc', 0, h, -DEEP / 2, w + .1, .34, DEEP + .3);
    d.slab('#fff6dc', 0, 1.4, .08, 2.3, 2.8, .16).slab('#8a4a2a', 0, 1.3, .16, 1.8, 2.5, .14).slab('#ffc21c', 0, 1.3, .24, .06, 2.5, .04).slab('#c9b48f', 0, .12, .5, 3, .24, .9);
    for (const s of [-1, 1]) { d.slab('#fff6dc', s * w * .32, 1.8, .06, 1.5, 1.5, .1).slab(WINDOW, s * w * .32, 1.8, .12, 1.25, 1.25, .1).put('cyl', '#b9602c', s * 1.7, .3, .5, .5, .6, .5).put('ball', '#4d9e3f', s * 1.7, .85, .5, .75, .8, .75); }
    for (let i = 0; i < 15; i++) d.put('gem', i % 2 ? '#ff8a1c' : '#ffc21c', (i / 14 * 2 - 1) * 1.25, 2.72 - Math.sin(i / 14 * Math.PI * 3) ** 2 * .22, .3, .22, .22, .22);
    K.art('rang' + name.length % 4, 0, .055, 1.15, 1.6, 1.6, 0, -Math.PI / 2); K.glow(0, 2.9, .5, '#ffb866', 7);
    K.sign(signNo(name), 0, 3.3, .14, 5); windows(K, R, w, 5.2, '#fff6dc'); balcony(K, w, 5.2, '#fff6dc'); return;
  }
  const floors = style == 'office' ? 2 : name[0] == 'S' ? 2 : 4, h = 3.4 * floors + .6, wall = name == 'Police Thana' ? '#e8c9a0' : name == 'City Clinic' ? '#f4f7f7' : name[0] == 'S' ? '#ffe39a' : '#f0a286', trim = name == 'City Clinic' ? '#d8342a' : name == 'Police Thana' ? '#8a3a2a' : '#2d56b3';
  b.box(wall, 0, h / 2, -DEEP / 2, w - .1, h, DEEP).box(trim, 0, h, -DEEP / 2, w + .1, .4, DEEP + .3).slab(trim, 0, .4, .06, w, .8, .12).slab(trim, 0, 3.5, .5, w * .5, .3, 1); K.sign(signNo(name), 0, 4.45, .3, Math.min(w * .85, 11)); b.slab('#2b1230', 0, 4.45, .14, Math.min(w * .87, 11.3), 1.5, .28);
  for (const s of [-1, 1]) d.slab(trim, s * w * .235, 1.75, .8, .3, 3.5, .3);
  d.slab('#3a2233', 0, 1.35, .08, 2.8, 2.7, .1).slab('#c9b48f', 0, .12, .5, w * .5, .24, 1);
  const n = Math.max(2, Math.round(w / 3.4)); for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * w / n, y = f * 3.4 + (f ? 2.1 : 1.9); if ((!f && Math.abs(x) < w * .26) || (f == 1 && y < 5.6 && Math.abs(x) < 5.7)) continue; d.slab(trim, x, y, .08, 1.5, 1.5, .1).slab(WINDOW, x, y, .13, 1.25, 1.25, .1); if (style == 'block' && floors == 4 && R() < .5) d.slab(pick(R, BRIGHT), x, y - 1.05, .3, .8, .6, .03); }
  if (name == 'City Clinic') b.box('#d8342a', 0, h + 1.5, -1, .7, 2.4, .5).box('#d8342a', 0, h + 1.5, -1, 2.4, .7, .5);
  if (name == 'Police Thana') b.put('cyl', '#8e9aa4', w * .36, h + 1.8, -1, .12, 3.4, .12).box('#ff8a1c', w * .36 + .9, h + 3.2, -1, 1.7, .36, .05).box('#fff', w * .36 + .9, h + 2.84, -1, 1.7, .36, .05).box('#1f7a46', w * .36 + .9, h + 2.48, -1, 1.7, .36, .05);
  if (name[0] == 'S') b.box(wall, 0, h + 1.2, -1.5, 3.4, 2.4, 3).put('cone', trim, 0, h + 3.1, -1.5, 4.4, 1.6, 4.4).put('disc', '#fff', 0, h + 1.4, .02, 1.7, .12, 1.7, Math.PI / 2).slab('#2b1230', 0, h + 1.65, .1, .1, .6, .05).slab('#2b1230', .2, h + 1.4, .1, .45, .1, .05);
}
function townFront(K, R, w, { kind, name }) { // petrol pump, garage, licence office, chai stall. Each has something big on the roof, seen from streets away
  const { b, d } = K, dark = '#22202b';
  if (kind == 'pump') {
    b.box('#f4efe4', 0, 2.3, -DEEP + .4, w - .1, 4.6, .8).box('#e8251a', 0, 4.3, -DEEP + .9, w - .1, .5, .1).floor('#c4bab0', -w / 2, w / 2, -DEEP, .1, .05, 5, '#bbb1a8').box('#e8251a', 0, 5.2, -2.5, w - .5, .8, 5.2).box('#ffc21c', 0, 4.72, -2.5, w - .4, .18, 5.3);
    for (const x of [-4.6, 4.6]) b.put('cyl', '#fff6dc', x, 2.35, -3.4, .4, 4.7, .4);
    for (const x of [-2.4, 2.4]) { d.box('#8e8a90', x, .16, -1.7, 1.5, .3, 1).box('#e8251a', x, 1.05, -1.7, .95, 1.6, .6).box('#fff6dc', x, 2, -1.7, 1, .5, .64).slab(WINDOW, x, 2.02, -1.34, .7, .3, .06).slab('#fff6dc', x, 1.2, -1.38, .6, .7, .04).box(dark, x + .56, 1.2, -1.6, .1, .7, .14).box(dark, x + .62, .7, -1.5, .06, .9, .06); K.glow(x, 4.5, -1.6, '#fff0c8', 10); d.box(BULB, x, 4.6, -1.7, 1.6, .06, .5); }
    d.slab(WINDOW, w * .28, 1.6, -DEEP + .84, 2.4, 1.5, .08).slab('#8a4a2a', -w * .28, 1.2, -DEEP + .84, 1.3, 2.4, .08); K.sign(signNo(name), 0, 5.2, .13, w * .6, .74); K.art('ad1', -w * .05, 2.4, -DEEP + .86, 3.6, .9);
    b.lathe('#ffc21c', [[.01, 0], [.95, .35], [1.25, 1.05], [.95, 1.9], [.35, 2.9], [.01, 3.5]], 12, 0, 5.6, -2.4); d.put('ball', '#fff6dc', .5, 6.5, -1.45, .3, .8, .2); onlooker(d, R, .2, -1.5, ['#e8251a']); return;
  }
  if (kind == 'chai') {
    b.box('#d98a4a', 0, 1.7, -3, w - .1, 3.4, 5.9).box('#8fa3ad', 0, 3.5, -2.2, w + .3, .16, 6.2, .06); for (let i = 0; i < 9; i++) d.box('#7b8f99', (i - 4) * w * .115, 3.64, -2.2, .1, .1, 6.2, .06);
    d.slab('#3a2233', 0, 1.7, .03, w * .8, 2, .08).slab('#8a4a2a', 0, .55, .5, w * .82, 1.1, .8).slab('#c9a06a', 0, 1.13, .52, w * .86, .08, .9); d.lathe('#c9d2d8', [[.12, 0], [.26, .05], [.28, .25], [.14, .42], [.02, .46]], 9, -1.4, 1.17, .5).lathe('#c9d2d8', [[.2, 0], [.24, .22], [.2, .23]], 9, -.6, 1.17, .5); for (let i = 0; i < 6; i++) d.put('cyl', '#b5673a', .1 + i * .3, 1.28, .5 + i % 2 * .2, .13, .2, .13);
    for (let i = 0; i < 4; i++) d.put('cyl', BRIGHT[i], (i - 1.5) * 1.1, 2.1, .16, .34, .44, .24); K.sign(signNo(name), 0, 3.02, .95, w * .8, .78); b.box('#5a2a1c', 0, 3.02, .85, w * .84, .9, .14); d.put('gem', BULB, 1.8, 2.5, .6, .24, .3, .24); K.glow(0, 2.4, .8, '#ffa84a', 11);
    b.lathe('#c9d2d8', [[.5, 0], [1.25, .15], [1.45, .7], [1.05, 1.4], [.5, 1.7], [.2, 1.8], [.24, 2.05], [.01, 2.15]], 14, 0, 3.7, -2.4).put('cone', '#b4bec5', 1.65, 4.9, -2.4, .55, 1.5, .55, 0, 0, -.9).box('#8a4a2a', 0, 6.3, -2.4, 1.7, .16, .22).box('#8a4a2a', -.85, 5.85, -2.4, .16, .95, .22).box('#8a4a2a', .85, 5.85, -2.4, .16, .95, .22); onlooker(d, R, -2.6, .9); onlooker(d, R, 2.7, .9); return;
  }
  const garage = kind == 'garage', h = garage ? 6 : 7, wall = garage ? '#3a66c4' : '#f3e3b8', trim = garage ? '#ffc21c' : '#2f6f8f';
  b.box(wall, 0, h / 2, -DEEP / 2, w - .1, h, DEEP).box(trim, 0, h, -DEEP / 2, w + .1, .4, DEEP + .3); K.sign(signNo(name), 0, 4.6, .3, w * .78, 1.25); b.slab('#2b1230', 0, 4.6, .14, w * .8, 1.45, .28);
  if (garage) {
    d.slab('#2b2230', 0, 1.85, .04, w * .64, 3.4, .08); for (let i = 0; i < 4; i++) d.slab(i % 2 ? '#7d8a94' : '#8e9aa4', 0, 3.5 - i * .17, .12, w * .64, .17, .1); for (let i = 0; i < 14; i++) d.slab(i % 2 ? '#fff6dc' : dark, (i - 6.5) * w / 14.2, 3.76, .1, w / 14.2, .26, .1);
    for (const [x, y] of [[-3.1, 2.6], [-2.2, 2.6], [3, 2.7]]) d.put('disc', dark, x, y, .14, .8, .18, .8, Math.PI / 2).put('disc', '#c9c9c9', x, y, .16, .4, .18, .4, Math.PI / 2); for (let i = 0; i < 3; i++) d.put('disc', '#33303c', 5.6, .2 + i * .27, .6, .95, .25, .95).put('disc', '#33303c', -5.7, .2 + i * .27, .6, .95, .25, .95);
    d.slab('#e8251a', -1.6, .7, .2, 1.5, 1.2, .5).slab('#ffc21c', -1.6, 1, .48, 1.3, .06, .04).slab('#8a5a2c', 1.7, 1, .2, 2.4, .1, .6).put('bead', '#00a39b', 1.2, 1.25, .3, .5, .4, .3).put('cyl', '#c9d2d8', 2.2, 1.25, .3, .2, .4, .2); d.box(BULB, 0, 3.05, .3, 3, .08, .16); K.glow(0, 3, .6, '#fff0c8', 13);
    const s = '#e6edf0', y = h + 2.1; b.put('box', s, 0, y, -1.8, .75, 3.6, .4, 0, 0, .75); for (const q of [-1, 1]) { const x = -q * Math.sin(.75) * 2, v = y + q * Math.cos(.75) * 2; b.put('disc', s, x, v, -1.8, 1.9, .44, 1.9, Math.PI / 2).put('box', trim, x - q * .45, v + q * .5, -1.8, .72, .9, .5, 0, 0, .75); }
  } else {
    d.slab('#3a2233', 0, 1.35, .06, 2.4, 2.7, .1).slab('#c9b48f', 0, .12, .5, w * .5, .24, 1); for (const x of [-4.9, -2.9, 2.9, 4.9]) d.slab(trim, x, 1.8, .06, 1.5, 1.5, .1).slab(WINDOW, x, 1.8, .11, 1.25, 1.25, .1); for (let i = 0; i < 4; i++) d.put('cone', '#ff7a14', (i - 1.5) * 2.2 + (i > 1 ? .8 : -.8), .4, 1.3, .5, .75, .5);
    b.box('#2b1230', 0, h + 1.75, -.9, 3, 3, .2); K.art('learner', 0, h + 1.75, -.78, 2.7, 2.7); K.glow(0, 3.4, .8, '#fff0c8', 9);
    b.put('cyl', '#8e9aa4', w * .36, h + 1.8, -1, .12, 3.4, .12).box('#ff8a1c', w * .36 + .9, h + 3.2, -1, 1.7, .36, .05).box('#fff', w * .36 + .9, h + 2.84, -1, 1.7, .36, .05).box('#1f7a46', w * .36 + .9, h + 2.48, -1, 1.7, .36, .05);
  }
}
/* Along the streets: poles with lamps, a tangle of wires, and strings of flags, bulbs, marigolds or washing across the road.
   Local axes: +z runs along the street, the poles stand at x = 6.95 */
const POLE = 6.95;
function rope(d, color, a, b, sag, n = 4) { // a thin hanging line, seen from both sides
  const at = i => { const t = i / n; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - Math.sin(t * Math.PI) * sag, lerp(a[2], b[2], t)]; }, q = .035;
  for (let i = 0; i < n; i++) { const [x, y, z] = at(i), [u, v, w] = at(i + 1); d.quad(color, [x, y - q, z], [u, v - q, w], [u, v + q, w], [x, y + q, z]).quad(color, [u, v - q, w], [x, y - q, z], [x, y + q, z], [u, v + q, w]); }
}
function alongStreet(K, R, i, j, way) {
  if (!hasRoad(i, j, way)) return; const up = way == 2, go = t => K.at(up ? line(i) : line(i) + t, 0, up ? line(j) + t : line(j), up ? 0 : Math.PI / 2), { b, d } = K, grey = '#6b6470';
  const cut = !up && i == RAIL.c, spots = cut ? [10, 21, 48] : [10, 29, 48], on = up ? j + 1 < N && hasRoad(i, j + 1, 2) : i + 1 < N;
  spots.forEach((t, n) => {
    go(t); d.box(grey, POLE, 3.7, 0, .16, 7.4, .16).box(grey, POLE, 7, 0, 1.2, .1, .1).box(grey, 5.8, 6.3, 0, 2.3, .08, .08).box(grey, 4.75, 6.27, 0, .75, .1, .32).box(BULB, 4.75, 6.19, 0, .64, .08, .24); K.glow(4.75, 6.12, 0, '#ffb45c', 15);
    if (R() < .35) d.box('#8e9aa4', POLE - .1, 5.5, .3, .5, .75, .45); posts.push([up ? line(i) + POLE : line(i) + t, up ? line(j) + t : line(j) - POLE, .12, 1]);
    const next = n < 2 ? spots[n + 1] - t : on ? 20 : 0; if (next) for (const o of [-.5, 0, .5]) rope(d, '#3a3440', [POLE + o, 7.05, 0], [POLE + o, 7.05, next], .35 + R() * .7);
    if (R() < .6) rope(d, '#3a3440', [POLE, 6.9, 0], [-7.3, 5 + R() * 1.6, (R() - .5) * 7], .5 + R() * .6);
  });
  const cell = up ? [[i - 1, j], [i, j]] : [[i, j - 1], [i, j]], kinds = cell.map(([c, r]) => MAP[r]?.[c]); if (kinds.some(k => !k || OPEN[k])) return;
  for (const f of [.34, .67]) if (R() < .8) {
    const c = up ? [line(i), line(j) + P * f] : [line(i) + P * f, line(j)]; if (Object.keys(PLACES).some(k => Math.hypot(placeSpot(k).flat[0] - c[0], placeSpot(k).flat[1] - c[1]) < 9)) continue; // keep the view of a garage or pump clear
    go(P * f); const homes = kinds.some(k => k == 'homes'), q = R(), what = homes && q < .4 ? 'washing' : q < .55 ? 'bulbs' : q < .7 ? 'flowers' : 'flags', hue = pick(R, ['#ffc27a', '#ff8fc0', '#ffd98a']);
    const y = u => (what == 'washing' ? 6.3 : 6.7) + u * u * 1.1; rope(b, '#4a3a48', [-POLE, y(1) + .1, 0], [POLE, y(1) + .1, 0], 1.1, 8); for (const e of [-1, 1]) b.box(grey, e * POLE, 4.1, 0, .14, 8.2, .14);
    if (what == 'washing') for (let k = 0; k < 7; k++) { const u = (k - 3) / 3.6, x = u * POLE, w = .5 + R() * .4, h = .7 + R() * .6, c = pick(R, BRIGHT); b.quad(c, [x - w, y(u) - h, 0], [x + w, y(u) - h, 0], [x + w, y(u), 0], [x - w, y(u), 0]).quad(c, [x + w, y(u) - h, 0], [x - w, y(u) - h, 0], [x - w, y(u), 0], [x + w, y(u), 0]); }
    else for (let k = 0, n = what == 'flags' ? 22 : 26; k < n; k++) { const u = (k + .5) / n * 2 - 1, x = u * 6.8, h = y(u); if (what == 'flags') { const c = BRIGHT[k % 5]; b.quad(c, [x - .24, h + .06, 0], [x, h - .5, 0], [x + .24, h + .06, 0], [x, h - .5, 0]); } else if (what == 'bulbs') b.put('gem', BULB, x, h - .05, 0, .17, .2, .17); else b.put('gem', k % 2 ? '#ff8a1c' : '#ffc21c', x, h - .02, 0, .36, .36, .36); }
    if (what == 'bulbs') for (const x of [-3.4, 0, 3.4]) K.glow(x, y(x / POLE), 0, hue, x ? 0 : 13);
  }
}
function truck(K, x, z, turned, color) { // painted goods truck. Position on the flat map, turned: stands across
  K.at(x, 0, z, turned ? Math.PI / 2 : 0); const { b, d } = K, k = '#22202b';
  b.box(color, 0, 1.6, -2.5, 2.3, 1.7, 1.6).box('#ffc21c', 0, 2.75, -2.3, 2.4, .6, 1.6).box('#d8785a', 0, 1.9, .95, 2.4, 1.8, 4.7).box('#ffc21c', 0, 2.82, .95, 2.5, .12, 4.8).box(k, 0, .75, 0, 2, .3, 6);
  for (const s of [-1, 1]) { for (const q of [-2.3, 1.1, 2.4]) b.put('disc', k, s * .98, .5, q, 1, .34, 1, 0, 0, Math.PI / 2); K.art('ad' + (turned ? 0 : 2), s * 1.23, 1.95, .95, 4.4, 1.1, s * Math.PI / 2); d.box(BULB, s * .8, 1.05, -3.32, .3, .3, .06).box('#e8251a', s * .95, 1, 3.33, .25, .2, .05); }
  d.box(WINDOW, 0, 1.95, -3.31, 1.9, .8, .05).box(WINDOW, 0, 1.95, -2.7, 2.34, .7, .9).box(k, 0, .8, -3.4, 2.4, .3, .2); K.art('horn', 0, 2.2, 3.32, 2.3, .5); d.box('#ffc21c', 0, 1.45, 3.31, 2.2, .7, .04); garland(d, -1.1, 1.1, 2.5, -3.36, .3, 2);
  for (let i = 0; i < 5; i++) b.put('bead', i % 2 ? '#d9b98a' : '#c9a673', (i % 2 - .5) * .9, 3, -.6 + i * .75, 1.3, .7, 1.2); rects.push(turned ? [x - 3.4, x + 3.4, z - 1.2, z + 1.2] : [x - 1.2, x + 1.2, z - 3.4, z + 3.4]);
}
function builtCell(K, R, c, r, style) {
  const [mx, mz] = cellMid(c, r);
  rects.push([mx - IN, mx + IN, mz - IN, mz + IN]);
  for (const side of 'nsew') {
    const [ox, oz, ry] = SIDE[side], up = !!ox, lim = up ? IN - DEEP : IN;
    const mine = [...Object.entries(SHOPS).map(([key, s]) => ({ ...s, key, w: 10 })), ...Object.values(PLACES), ...CUSTOMERS.filter(q => q.gate).map(q => ({ ...q, w: q.gate[1] }))].filter(q => q.cell[0] == c && q.cell[1] == r && q.side == side).map(q => ({ ...q, t: along(side, q.f, q.w) })).sort((a, b) => a.t - b.t);
    // t runs east or south, so turn it into the building's own left-to-right
    const rail = c == RAIL.c && !up; if (rail) mine.push({ t: 0, w: 2 * RAIL.gap, rail }), mine.sort((a, b) => a.t - b.t);
    const put = (t, w, f) => { K.at(up ? mx + ox * IN : mx + t, 0, up ? mz + t : mz + oz * IN, ry); f(w); if (R() < .4) onlooker(K.d, R, (R() - .5) * w * .7, .85); };
    const fill = (a, z) => { const n = Math.round((z - a) / 8.4); if (z - a < 1) return; const k = Math.max(1, n), w = (z - a) / k; for (let i = 0; i < k; i++) { const t = a + (i + .5) * w, edge = q => Math.abs(q) > IN - .1 || (rail && Math.abs(q) < RAIL.gap + .1), end = up ? 0 : edge(t - w / 2) && edge(t + w / 2) ? 2 : edge(t - w / 2) ? -1 : edge(t + w / 2) ? 1 : 0; put(t, w, () => building(K, R, w, style, end == 2 ? 2 : end && end * (side == 'n' ? -1 : 1))); } };
    let from = -lim; for (const q of mine) { fill(from, q.t - q.w / 2); if (!q.rail) put(q.t, q.w, w => placeFront(K, R, w, q)); from = q.t + q.w / 2; } fill(from, lim);
  }
  K.at(mx, 0, mz); if (c == RAIL.c) cutting(K, R);
  for (let i = 0; i < 2; i++) { const x = (R() - .5) * 18; tree(K, R, c == RAIL.c ? x * .3 + (x < 0 ? -9.5 : 9.5) : x, (R() - .5) * 18, false); } // tree tops showing over the roofs
}

/* ---------- The railway through town. The train and the moving gates are in rail.js ---------- */
function track(K, z0, z1, y = .16) { // stones, sleepers and rails along the line. Local z, the line is at x = 0
  const { b, d } = K; b.floor('#a08d80', -2.3, 2.3, z0, z1, y, 8, '#98867a'); const n = Math.round((z1 - z0) / 1.25); for (let i = 0; i < n; i++) { const z = z0 + (i + .5) * (z1 - z0) / n; d.floor('#5a4034', -1.35, 1.35, z - .19, z + .19, y + .02, 9); }
  for (const s of [-.82, .82]) b.box('#8e9aa4', s, y + .07, (z0 + z1) / 2, .13, .14, z1 - z0);
}
function blocks(K, z) { for (const x of [-3.3, -2.2, -1.5, -.5, .5, 1.5, 2.2, 3.3]) K.b.box(Math.abs(x) % 1 > .4 ? '#fff6dc' : '#e8251a', x, .28, z, .42, .5, .42); } // low stones at the street: the train passes over them, a scooter does not
function cutting(K, R) { // the gap behind the houses: track, and a painted wall on both sides
  track(K, -ROADIN + .2, ROADIN - .2); const c = pick(R, ['#e8785a', '#59c1b8', '#f2b84f', '#8fb8e8']); for (const s of [-1, 1]) { K.b.box(c, s * (RAIL.gap + .1), 1.3, 0, .24, 2.6, 2 * (IN - DEEP)).box('#fff6dc', s * (RAIL.gap + .1), 2.66, 0, .4, .14, 2 * (IN - DEEP)); blocks(K, s * (IN - .5)); }
}
function hill(K, z) { // the train comes out of a tunnel here, z is the mouth
  const { b } = K; b.put('dome', '#7fae55', 0, -1.2, z - 13, 46, 24, 27).put('dome', '#6f9f4c', 17, -1.2, z - 17, 34, 17, 26).put('dome', '#8cb960', -18, -1.2, z - 18, 30, 14, 26);
  b.box('#c9b48f', 0, 2.9, z - .9, 7.4, 6.2, 2.4).box('#8f2f4f', 0, 6.1, z - .8, 8, .4, 2.8).box('#17121c', 0, 2.1, z + .32, 4.4, 4.2, .06); for (let i = 0; i < 7; i++) { const q = i / 6 * Math.PI; b.box(i % 2 ? '#fff6dc' : '#e8785a', Math.cos(q) * 2.45, 2.7 + Math.sin(q) * 2.1, z + .36, .8, .8, .12, 0, 0, q); }
}
function crossingSigns(K, j) { // what stands still at a crossing: posts, a cabin, the crossed boards
  for (const s of [-1, 1]) {
    K.at(RAIL.x + s * RAIL.gate, 0, line(j) - s * 6.3); const { b } = K; b.box('#4a4456', 0, .55, 0, .42, 1.1, .42).box('#fff6dc', .3 * s, 1.5, 0, .12, 3, .12).box('#22202b', 0, 2.75, 0, .9, .5, .14); for (const q of [-1, 1]) b.box(q > 0 ? '#e8251a' : '#fff6dc', .3 * s, 3.35, q * .02, 1.5, .24, .06, 0, 0, q * .6); posts.push([RAIL.x + s * RAIL.gate, line(j) - s * 6.3, .3]);
  }
}

/* ---------- Open places ---------- */
function tree(K, R, x, z, solid = true, k = 1) { // tall trunks, so the camera passes under the leaves
  const m = K.b.base.elements, tall = (4.6 + R() * 1.6) * k;
  K.b.put('cyl', '#7a4a2b', x, tall / 2, z, .55 * k, tall, .55 * k);
  const a0 = R() * 6; for (let i = 0; i < 4; i++) K.b.put('ball', ['#3f9142', '#5cad3f', '#2f7a45'][i % 3], x + (i ? Math.cos(a0 + i * 2.1) * 1.35 : 0) * k, tall + (i ? .4 + R() * .7 : 1.7), z + (i ? Math.sin(a0 + i * 2.1) * 1.35 : 0) * k, 3.2 * k, 2.5 * k, 3.2 * k);
  if (k > 1.15) for (let i = 0; i < 12; i++) { const q = i * .53, h = 1.6 + R() * 1.8; K.d.box('#8a6238', x + Math.cos(q) * (1.2 + R()) * k, tall - h / 2, z + Math.sin(q) * (1.2 + R()) * k, .06, h, .06); } // banyan roots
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
        const out = v => { const kx = (P / 2 + ROADIN) / Math.max(1e-6, Math.abs(v[0] - cx)), kz = ROADIN / Math.max(1e-6, Math.abs(v[1])), k = Math.min(kx, kz); return [cx + (v[0] - cx) * k, v[1] * k]; };
        const P0 = out(p), P1 = out(q);
        b.quad('#8cc063', [p[0], .03, p[1]], [q[0], .03, q[1]], [P1[0], .03, P1[1]], [P0[0], .03, P0[1]]);
        b.quad('#e9dcc0', [p[0], .2, p[1]], [p[0], .02, p[1]], [q[0], .02, q[1]], [q[0], .2, q[1]]).quad('#f6ecd4', [s[0], .2, s[1]], [t[0], .2, t[1]], [q[0], .2, q[1]], [p[0], .2, p[1]]).quad('#b9a888', [s[0], .2, s[1]], [s[0], -.6, s[1]], [t[0], -.6, t[1]], [t[0], .2, t[1]]);
        b.quad('#33a5ca', [cx, -.32, 0], [t[0], -.32, t[1]], [s[0], -.32, s[1]], [s[0], -.32, s[1]]);
      }
      // corners the fan above cannot reach
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x = cx + sx * (P / 2 + ROADIN), z = sz * ROADIN; b.quad('#8cc063', ...(sx * sz > 0 ? [[x - sx * 9, .028, z], [x, .028, z], [x, .028, z - sz * 9], [x - sx * 9, .028, z - sz * 9]] : [[x, .028, z], [x - sx * 9, .028, z], [x - sx * 9, .028, z - sz * 9], [x, .028, z - sz * 9]])); }
    }
    for (let i = 0; i < 5; i++) tree(K, R, (i - 2) * 9 + R() * 2, -IN + 1.2 + R(), true, .9);
    if (c == 2) { // boat club
      const t = along('s', .35, 10); d.box('#2b1230', t, 3.35, IN - .3, 8.6, 1.2, .2); b.box('#fff6dc', t, 1.5, IN - 2, 8, 3, 3).box('#2d56b3', t, 3.1, IN - 2, 8.8, .3, 3.8); K.sign(signNo('Boat Club'), t, 3.35, IN - .18, 8.4, 1.05); d.slab('#3a2233', t, 1.2, IN - .45, 2, 2.4, .1); for (const s of [-1, 1]) d.slab(WINDOW, t + s * 2.6, 1.7, IN - .45, 1.6, 1.2, .1);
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
    b.box('#2b1230', 14, 3.1, 19.6, 6.4, 2.4, .2).box('#8a5a2c', 11.6, 1.2, 19.6, .2, 2.4, .2).box('#8a5a2c', 16.4, 1.2, 19.6, .2, 2.4, .2); d.box('#ffe27a', 13, 3.5, 19.48, 3, .3, .04).box('#fff', 14.4, 2.7, 19.48, 4, .3, .04); posts.push([mx + 11.6, mz + 19.6, .15], [mx + 16.4, mz + 19.6, .15]); truck(K, mx - 21.2, mz - 9, false, '#2d56b3'); K.at(mx, 0, mz);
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
    for (let i = 0; i < 26; i++) d.put('gem', i % 2 ? '#ff8a1c' : '#ffc21c', 6.75, 4 - Math.sin(i / 25 * Math.PI * 4) ** 2 * .35, (i / 25 - .5) * 6.4, .34, .34, .34); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { d.put('cone', '#b5602c', 7.9 + i * .05, 1.02 - i * .13, s * (2.9 + i * .5), .3, .16, .3, Math.PI).put('gem', BULB, 7.9 + i * .05, 1.18 - i * .13, s * (2.9 + i * .5), .12, .24, .12); } for (const [x, z] of [[8, 3.6], [8, -3.6], [4, 0]]) K.glow(x, 1.6, z, '#ff9a3c', 12);
    truck(K, mx, mz + 20.6, true, '#e8257a'); K.at(mx, 0, mz);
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
    for (const s of [-1, 1]) d.box('#d11a3f', s * 1.1, 1.6, -16, 1.6, 1.2, 1).box('#ffc21c', s * 1.1, 2.7, -16.4, 1.7, 1.8, .2); for (const [x, z] of [[-8, -4], [8, -4], [0, 4], [-8, 10], [8, 10]]) K.glow(x, 6.4, z, x ? '#ff8fc0' : '#ffc27a', 15); for (let i = 0; i < 24; i++) d.put('gem', i % 2 ? '#ff8a1c' : '#ffc21c', (i / 23 - .5) * 12.6, 6.9 - Math.sin(i / 23 * Math.PI * 5) ** 2 * .7, -17.2, .4, .4, .4);
    rects.push([mx - 6.5, mx + 6.5, mz - 18, mz - 12]);
    for (const [x, z] of [[-10, -4], [10, -3], [-9, 6]]) { b.put('disc', '#fff6dc', x, 1, z, 2.4, .12, 2.4).put('cyl', '#e8257a', x, .5, z, 1.9, 1, 1.9); for (let i = 0; i < 5; i++) d.put('ball', BRIGHT[i], x + Math.cos(i * 1.3) * .7, 1.18, z + Math.sin(i * 1.3) * .7, .36, .24, .36); posts.push([mx + x, mz + z, 1.15]); }
    for (let k = 0; k < 4; k++) for (let i = 0; i < 9; i++) d.put('gem', BULB, -14 + k * 9.3, 6.9 + Math.sin(i / 8 * Math.PI) * -.8, -9 + i * 2.8, .2, .2, .2);
    for (const [x, z] of [[-4, -8], [4, -7], [-6, 10], [6, 9], [12, 16], [-13, 17], [4, 1]]) folk(mx + x, mz + z);
  },
};
const TAU = Math.PI * 2, ROADIN = P / 2 - ROAD; // from the middle of a block to the road

/* ---------- The town edge ---------- */
function outside(K, R, k, side) { // k: segment number along the edge
  const [ox, oz, ry] = SIDE[side], up = !!ox, t = (k + .5) * P - HALF, e = HALF + FACE, b = K.b, d = K.d;
  K.at(up ? ox * e : t, 0, up ? t : oz * e, ry + Math.PI); // +z looks back at the street
  const half = P / 2 + .01;
  const cut = !up && k == RAIL.c, wide = P / 2 - RAIL.gap - .6; if (cut) { track(K, -31.6, 1.8); blocks(K, -.35); hill(K, -32); }
  if (side == 's') { // railway
    b.floor('#c9a676', -half, half, -34, 0, .01, 8, '#c39f6e').box('#8b7a70', 0, .02, -9.5, P, .24, 4); if (cut) for (const s of [-1, 1]) b.box('#fff6dc', s * (P - wide) / 2, .55, -.35, wide, 1.1, .2); else b.box('#fff6dc', 0, .55, -.35, P, 1.1, .2);
    for (let i = 0; i < 26; i++) d.box('#5a4034', (i - 12.5) * P / 26, .26, -9.5, .4, .14, 2.9); for (const z of [-8.75, -10.25]) b.box('#8e9aa4', 0, .4, z, P, .16, .12);
    if (k == 2) { // station
      b.box('#e8785a', 0, 2.6, -3.4, 30, 5.2, 4.6).box('#fff6dc', 0, 5.3, -3.4, 31, .4, 5.4).box('#e8785a', 0, 6.4, -3.4, 8, 2.4, 4).put('cone', '#8f2f4f', 0, 8.6, -3.4, 10, 2.2, 5.4); K.sign(signNo('Railway Station'), 0, 4.1, -.85, 13, 1.5); b.box('#2b1230', 0, 4.1, -1.02, 13.4, 1.8, .2);
      for (let i = 0; i < 9; i++) if (Math.abs(i - 4) > 0) d.slab('#fff6dc', (i - 4) * 3.3, 1.6, -1.06, 2, 2.8, .1).slab(WINDOW, (i - 4) * 3.3, 1.5, -1, 1.6, 2.5, .1); d.slab('#3a2233', 0, 1.45, -1.05, 2.8, 2.9, .12); b.put('disc', '#fff', 0, 6.7, -1.34, 1.6, .12, 1.6, Math.PI / 2);
    }
    if (k > 1 && k < 4) for (let i = 0; i < 3; i++) { const x = (i - 1) * 19.3; b.box(k == 2 && !i ? '#d8342a' : '#2d56b3', x, 2.3, -9.5, 18.6, 3, 2.9).box('#e9e2d2', x, 3.9, -9.5, 18.4, .4, 2.7).box('#ffc21c', x, 1.5, -8.02, 18.6, .24, .06).box('#22202b', x, .7, -9.5, 15, .5, 2); for (let w = 0; w < 8; w++) d.box('#22303c', x + (w - 3.5) * 2.15, 2.75, -8.03, 1.4, .95, .05); }
    for (let i = 0; i < 5; i++) { const x = (i - 2) * 12 + R() * 5, z = -16 - R() * 8; if (!cut || Math.abs(x) > 6) tree(K, R, x, z, false); }
    return;
  }
  const field = side == 'n' ? '#8cc063' : side == 'e' ? '#d9b45f' : '#a8c765'; b.floor(field, -half, half, -46, 0, .01, 8, side == 'e' ? '#d1aa54' : '#9bbd5b');
  for (let i = 0; i < 7; i++) { const x = (i - 3) * P / 7; if (cut && i == 3) continue; b.box(pick(R, ['#f0d3a4', '#ffb999', '#bfe0d8', '#fbe0a0']), x, .7, -.3, P / 7 - .2, 1.4, .26).box('#fff6dc', x, 1.44, -.3, P / 7, .14, .4); if (R() < .5) d.slab(pick(R, BRIGHT), x, .8, -.16, 4.4, .7, .03); }
  for (let i = 0; i < 7; i++) { const x = (i - 3) * 8.2 + R() * 4, z = -3.4 - R() * 9, q = .9 + R() * .4; if (!cut || Math.abs(x) > 6) tree(K, R, x, z, false, q); }
  for (let i = 0; i < 2; i++) if (R() < .75 && !cut) { const x = (i - .5) * 30 + R() * 6, c = pick(R, WALLS.homes); b.box(c, x, 1.9, -17, 7, 3.8, 6).put('cone', '#c8603a', x, 4.8, -17, 11, 2.4, 9.5); d.slab('#8a4a2a', x, 1.1, -13.98, 1.2, 2.2, .1); }
  if (k == 2) { b.box('#8a5a2c', -7, 2, -1.2, .3, 4, .3).box('#8a5a2c', 7, 2, -1.2, .3, 4, .3).box(pick(R, ['#e8257a', '#00837f']), 0, 5.2, -1.2, 16, 3.6, .2); K.art(side == 'n' ? 'ad0' : side == 'e' ? 'ad1' : 'ad2', 0, 5.2, -1.08, 13.6, 3.4); }
}

/* ---------- Put it together, a piece at a time so the page can show progress ---------- */
export const group = new THREE.Group(), parts = []; // parts: { x, z, detail } for hiding far away details
export { FOLK, LAKE };
function finishBlock(K, x, z) {
  const g = new THREE.Group(), main = K.b.tiers([.3, .6], true, WALL), detail = K.d.p.length ? K.d.tiers([.2, .3], false, WALL) : null;
  main.onBeforeShadow = () => draw(main, 1); main.onAfterShadow = () => draw(main, main.userData.now); // small things throw no shadow
  g.add(main); if (detail) g.add(detail); if (K.s.p.length) g.add(K.s.mesh());
  group.add(g); const w = warp(x, z); parts.push({ x: w[0], z: w[1], g, main, detail });
}
function ground() {
  const b = new Build({ bend: warp }), E = HALF + ROAD, R = rng(77);
  for (let i = 0; i <= N; i++) { // only streets get tar, so the lake can lie lower
    const x = line(i), z0 = i == 3 ? line(1) - ROAD : -E; b.floor('#8b7d80', x - ROAD, x + ROAD, z0, E, 0, 6, '#87797d'); if (i == 3) b.floor('#8b7d80', x - ROAD, x + ROAD, -E, line(0) + ROAD, 0, 6, '#87797d');
    if (i < N) for (let j = 0; j <= N; j++) b.floor('#8b7d80', x + ROAD, x + P - ROAD, line(j) - ROAD, line(j) + ROAD, 0, 6, '#87797d');
  }
  const side = '#d8b184', side2 = '#d2a97b';
  for (const s of [-1, 1]) b.floor(side, s < 0 ? -HALF - FACE : HALF + ROAD, s < 0 ? -HALF - ROAD : HALF + FACE, -HALF - FACE, HALF + FACE, .03, 8, side2).floor(side, -HALF - ROAD, HALF + ROAD, s < 0 ? -HALF - FACE : HALF + ROAD, s < 0 ? -HALF - ROAD : HALF + FACE, .03, 8, side2);
  MAP.forEach((row, r) => row.forEach((kind, c) => {
    const [x, z] = cellMid(c, r), q = ROADIN; if (!OPEN[kind]) b.floor(side, x - q, x + q, z - q, z + q, .03, 8, side2);
    const n = 6; for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const t = -q + (i + .5) * 2 * q / n, l = 2 * q / n; b.box(KERB, x + t, .05, z + s * q, l, .16, .32); if (!(kind == 'lake' && (c == 2 ? s > 0 : s < 0))) b.box(KERB, x + s * q, .05, z + t, .32, .16, l); }
  }));
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) for (const d of [1, 2]) if (hasRoad(i, j, d)) {
    const x = line(i), z = line(j), up = d == 2, strip = (a, l, o, w) => up ? b.floor('#fff6dc', x + o - w / 2, x + o + w / 2, z + a, z + a + l, .014, 9) : b.floor('#fff6dc', x + a, x + a + l, z + o - w / 2, z + o + w / 2, .014, 9);
    for (let a = 11; a < P - 12; a += 7) strip(a, 3.4, 0, .18);
    if (i > 0 && j > 0 && i < N && j < N) for (const a of [6.6, P - 8.8]) for (let o = -4.4; o <= 4.5; o += 1.1) strip(a, 2.2, o, .55); // zebra crossings
  }
  for (let j = 0; j <= N; j++) { const x = RAIL.x, z = line(j); b.floor('#a39a94', x - 2.4, x + 2.4, z - FACE - .2, z + FACE + .2, .034, 5); for (const s of [-.82, .82]) b.floor('#5f666e', x + s - .1, x + s + .1, z - FACE - .2, z + FACE + .2, .05, 5); for (const s of [-1, 1]) b.floor('#fff6dc', x + s * 7 - .2, x + s * 7 + .2, s > 0 ? z + .3 : z - ROAD + .3, s > 0 ? z + ROAD - .3 : z - .3, .02, 6); }
  for (let i = 0; i < 90; i++) { const up = R() < .5, l = line(R() * (N + 1) | 0) + (R() - .5) * 8, t = (R() - .5) * 2 * HALF, x = up ? l : t, z = up ? t : l; if (onRoad(x, z)) b.put('disc', R() < .5 ? '#7c6f74' : '#94868a', x, .006, z, 1 + R() * 2, .01, 1 + R() * 2.4); }
  const tiles = new Map(), size = 2 * (E + FACE) / 4; // cut into 4 by 4 pieces, so the road behind the camera is not drawn
  for (let i = 0; i < b.p.length; i += 9) { const k = [0, 2].map(q => Math.max(0, Math.min(3, Math.floor((b.p[i + q] + b.p[i + q + 3] + b.p[i + q + 6]) / 3 / size + 2)))).join(); if (!tiles.has(k)) tiles.set(k, new Build()); const t = tiles.get(k); for (let q = i; q < i + 9; q++) { t.p.push(b.p[q]); t.c.push(b.c[q]); } }
  for (const t of tiles.values()) { const m = t.mesh(false, GROUND); m.renderOrder = 30; group.add(m); }
  const base = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#c9b57a' })); base.position.y = -.9; base.renderOrder = 31; group.add(base);
}
export const airways = () => { const at = (x, y, z) => { const w = warp(x, z); return [w[0], y, w[1]]; }; return [[at(...[cellMid(0, 2)[0], 13, cellMid(0, 2)[1]]), at(cellMid(2, 2)[0], 11, cellMid(2, 2)[1]), at(cellMid(1, 1)[0], 13, cellMid(1, 1)[1]), at(cellMid(3, 0)[0], 10, cellMid(3, 0)[1])], [at(cellMid(3, 3)[0], 21, cellMid(3, 3)[1]), at(cellMid(0, 1)[0], 19, cellMid(0, 1)[1]), at(cellMid(1, 3)[0], 22, cellMid(1, 3)[1]), at(cellMid(0, 4)[0], 20, cellMid(0, 4)[1]), at(cellMid(4, 0)[0], 21, cellMid(4, 0)[1]), at(cellMid(2, 1)[0], 23, cellMid(2, 1)[1])]]; };
export function* build() {
  const total = N * N + 4 * N + 1; let n = 0;
  ground(); yield ++n / total;
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const K = new Block(), R = rng(r * 131 + c * 17 + 5), kind = MAP[r][c]; cells[kind] ? cells[kind](K, R, c, r) : builtCell(K, R, c, r, kind); const Q = rng(r * 57 + c * 311 + 3); if (c == RAIL.c) { crossingSigns(K, r); if (r == N - 1) crossingSigns(K, N); } alongStreet(K, Q, c, r, 1); alongStreet(K, Q, c, r, 2); if (c == N - 1) alongStreet(K, Q, N, r, 2); if (r == N - 1) alongStreet(K, Q, c, N, 1); finishBlock(K, ...cellMid(c, r)); yield ++n / total; }
  for (const side of 'nsew') for (let k = 0; k < N; k++) { const K = new Block(), [ox, oz] = SIDE[side], t = (k + .5) * P - HALF, R = rng(k * 7 + side.charCodeAt(0)); outside(K, R, k, side); finishBlock(K, ox ? ox * (HALF + 20) : t, ox ? t : oz * (HALF + 20)); yield ++n / total; }
}
const draw = (m, n) => m.geometry.setDrawRange(0, m.userData.show[n]);
export function cull(x, z, near = 1) { for (const p of parts) { const e = Math.hypot(p.x - x, p.z - z), d = e * near; p.g.visible = e < 195; p.main.castShadow = d < 78; draw(p.main, p.main.userData.now = d < 62 ? 0 : d < 115 ? 1 : 2); if (p.detail) { p.detail.visible = d < 84; draw(p.detail, d < 45 ? 0 : d < 62 ? 1 : 2); } if (p.g.visible) for (const m of p.g.children) m.renderOrder = 1 + (d / 15 | 0); } } // near blocks are drawn first, so what they hide costs nothing }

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
  area('#6b5a58', RAIL.x - 1.6, RAIL.x + 1.6, -HALF - 34, HALF + 34); for (let z = -HALF - 32; z < HALF + 34; z += 6) area('#fffaf0', RAIL.x - 1, RAIL.x + 1, z, z + 3);
  g.fillStyle = '#4bb3d8'; g.beginPath(); for (let i = 0; i < 64; i++) { const u = Math.cos(i / 64 * TAU), v = Math.sin(i / 64 * TAU); g.lineTo(...go(LAKE.x + Math.sign(u) * Math.abs(u) ** .5 * LAKE.a, LAKE.z + Math.sign(v) * Math.abs(v) ** .5 * LAKE.b)); } g.fill();
  for (const [x, z, r, pole] of posts) { if (pole) continue; g.fillStyle = r > 2 ? '#e8785a' : '#4d9e3f'; g.beginPath(); g.arc(...go(x, z), (r > 2 ? 2.6 : 2) * PIC, 0, TAU); g.fill(); }
  for (const [a, b, d, e] of rects) if (b - a < 30) area('#e8785a', a, b, d, e);
  return c;
}
