/* Ek Scooter, Chaar Log: single-player prototype.
   Order: tuning, helpers, models, street, level, simulation, crash, camera, sound, input, screens, loop. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { friend, pose } from './friends.js';
{
const $ = id => document.getElementById(id);

/* ---------- Tuning: change the feel of the game here ---------- */
const T = {
  firstLength: 300, addLength: 75, maxLength: 750, // metres: delivery 1, extra per delivery, longest
  pace: 8.2, spare: 9, // time allowed = length / pace + spare seconds
  cruise: 8, top: 17, crawl: 2.5,
  accel: 7, coast: 3, brake: 15,
  steer: 7.5,         // sideways push at full steer, m/s2
  follow: 1.3,        // how strongly the scooter follows the road by itself
  rope: 3.4,          // ropes pull the fridge upright
  topple: 5.2,        // gravity takes over as it leans
  sway: 0.28,       // how much steering throws the fridge
  damp: 1.5,
  fall: 0.95,         // radians of lean at which it falls
  savesUntil: 4,      // deliveries 1 to 4: Bunty catches the first fall
  roadHalf: 5.4, wall: 6.1,
};

const lengthOf = n => Math.min(T.maxLength, T.firstLength + (n - 1) * T.addLength);

/* ---------- Helpers ---------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

// Road centre line. The street runs along -z; s is the distance travelled.
const bendIn = s => { const t = clamp((s - 40) / 100, 0, 1); return t * t * (3 - 2 * t); };
const cx = s => bendIn(s) * (9 * Math.sin(s / 70) + 5 * Math.sin(s / 31 + 1));
const tangent = s => Math.atan((cx(s + .5) - cx(s - .5)));

// Merges many simple coloured shapes into one mesh, so each object costs one draw call.
const unit = g => (g.index ? g.toNonIndexed() : g).attributes.position.array;
const SHAPES = {
  box: unit(new THREE.BoxGeometry(1, 1, 1)),
  cyl: unit(new THREE.CylinderGeometry(.5, .5, 1, 9)),
  cone: unit(new THREE.ConeGeometry(.5, 1, 7)),
  ball: unit(new THREE.IcosahedronGeometry(.5, 1)),
  disc: unit(new THREE.CylinderGeometry(.5, .5, 1, 14)),
};
const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
class Build {
  constructor() { this.p = []; this.c = []; this.base = new THREE.Matrix4(); }
  at(x, y, z, ry = 0) { this.base.makeRotationY(ry).setPosition(x, y, z); return this; }
  put(shape, color, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)).premultiply(this.base);
    const a = SHAPES[shape], c = new THREE.Color(color), v = new THREE.Vector3();
    for (let i = 0; i < a.length; i += 3) { v.set(a[i], a[i + 1], a[i + 2]).applyMatrix4(m); this.p.push(v.x, v.y, v.z); this.c.push(c.r, c.g, c.b); }
    return this;
  }
  box(...a) { return this.put('box', ...a); }
  quad(color, a, b, c, d) { const k = new THREE.Color(color); for (const q of [a, b, c, a, c, d]) { this.p.push(...q); this.c.push(k.r, k.g, k.b); } return this; }
  mesh(cast = true) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; return m;
  }
}

/* ---------- Scene ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene();
{
  const c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const g = c.getContext('2d'), l = g.createLinearGradient(0, 0, 0, 256);
  l.addColorStop(0, '#3fb1cf'); l.addColorStop(.42, '#a9dfdc'); l.addColorStop(.6, '#ffe3b0'); l.addColorStop(1, '#ffd49a');
  g.fillStyle = l; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; scene.background = t;
}
scene.fog = new THREE.Fog('#f7dfb6', 55, 150);
scene.add(new THREE.HemisphereLight('#dff4ff', '#c98a5a', 1.9));
const sun = new THREE.DirectionalLight('#fff0c8', 3.1);
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0012; sun.shadow.normalBias = .04;
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 34, bottom: -26, near: 1, far: 110 });
scene.add(sun, sun.target);
const camera = new THREE.PerspectiveCamera(62, 1, .1, 260);

/* ---------- Models. Replace any of these with Blender .glb files later ---------- */
function rider(shirt, trousers, hair, opt = {}) {
  const g = new THREE.Group(), k = opt.size || 1, skin = '#9a5f3c', b = new Build();
  b.box(shirt, 0, 0, 0, .44, .56, .28);
  b.put('ball', skin, 0, .47, 0, .34, .38, .34).put('ball', hair, 0, .56, .04, .38, .28, .38);
  b.box('#fff', -.08, .5, -.155, .07, .07, .03).box('#fff', .08, .5, -.155, .07, .07, .03).box('#1b1020', -.08, .5, -.172, .03, .04, .02).box('#1b1020', .08, .5, -.172, .03, .04, .02);
  b.box('#5b1f1f', 0, .37, -.16, .11, .035, .03);
  if (opt.plait) b.box(hair, 0, .28, .2, .1, .5, .1).put('ball', '#e8257a', 0, .02, .2, .14, .1, .14);
  if (opt.helmet) b.put('ball', opt.helmet, 0, .56, .03, .46, .4, .46).box('#fff', 0, .57, .03, .09, .43, .47);
  if (opt.stand) b.box(trousers, -.1, -.52, 0, .16, .56, .18).box(trousers, .1, -.52, 0, .16, .56, .18);
  else for (const x of [-.19, .19]) b.box(trousers, x * 1.25, -.26, -.17, .17, .18, .46, .15).box(trousers, x * 1.35, -.5, -.36, .14, .42, .15).box('#2b1230', x * 1.35, -.72, -.4, .14, .08, .26);
  g.add(b.mesh());
  g.arms = [-1, 1].map(side => {
    const a = new Build().box(shirt, 0, -.12, 0, .13, .26, .15).box(skin, 0, -.36, 0, .1, .28, .11).mesh();
    a.position.set(side * .28, .22, 0); a.rest = opt.arms || 1.25; a.rotation.x = a.rest; g.add(a); return a;
  });
  g.scale.setScalar(k); g.half = new THREE.Vector3(.24 * k, .5 * k, .22 * k); g.person = true; return g;
}
function scooterMesh() {
  const b = new Build(), body = '#00a39b', dark = '#22202b';
  for (const z of [-1.05, .95]) b.put('disc', dark, 0, .29, z, .58, .16, .58, 0, 0, Math.PI / 2).put('disc', '#d9d9d9', 0, .29, z, .28, .18, .28, 0, 0, Math.PI / 2);
  b.box(body, 0, .36, -.35, .46, .1, .95).box(body, 0, .72, -.86, .5, .8, .1, -.18).box(body, 0, .56, -1.06, .3, .12, .5);
  b.box(body, 0, .56, .62, .5, .48, 1.15).put('ball', body, -.24, .52, .72, .28, .46, .9).put('ball', body, .24, .52, .72, .28, .46, .9);
  b.box(dark, 0, .85, .45, .4, .12, 1.35).box(dark, 0, 1.12, -.92, .74, .06, .06).put('ball', '#fff3b8', 0, 1.02, -1.02, .24, .24, .16);
  b.box('#c9c9c9', 0, .82, 1.45, .66, .06, .72).box('#ffc21c', 0, .5, 1.24, .34, .18, .04).box('#e8251a', 0, .68, 1.24, .2, .09, .04);
  const m = b.mesh(); m.half = new THREE.Vector3(.35, .55, 1.2); return m;
}
const FR = .8;
function fridgeMesh() {
  const b = new Build(), w = '#f4f1e6';
  b.box(w, 0, 0, 0, .82, 1.62, .72).box('#cfc9b8', 0, .28, .365, .8, .025, .02);
  b.box('#e8257a', 0, .53, .37, .74, .44, .02).box('#e8257a', 0, -.27, .37, .74, 1.02, .02);
  b.box('#8a8a92', -.3, .5, .4, .05, .26, .05).box('#8a8a92', -.3, -.05, .4, .05, .42, .05);
  b.box('#ffc21c', .16, -.3, .386, .3, .3, .01, 0, 0, .78).box('#fff', .16, -.3, .392, .15, .15, .01, 0, 0, .78);
  for (const y of [-.45, .1]) b.box('#b07a35', 0, y, 0, .87, .05, .79);
  const m = b.mesh(); m.scale.setScalar(FR); m.half = new THREE.Vector3(.41, .81, .36).multiplyScalar(FR); return m;
}
function cowMesh(tone) {
  const b = new Build(), w = tone ? '#c98b56' : '#fbf4e4', d = '#6b4a35';
  b.box(w, 0, 1.02, 0, 1.55, .72, .68).put('ball', w, -.5, 1.42, 0, .5, .4, .46);
  for (const x of [-.6, .6]) for (const z of [-.2, .2]) b.box(w, x, .36, z, .16, .72, .16).box(d, x, .05, z, .18, .1, .18);
  b.box(w, -1.02, 1.36, 0, .52, .36, .34, 0, 0, .25).box('#e9b9a2', -1.3, 1.27, 0, .14, .24, .3);
  for (const z of [-.2, .2]) b.box(w, -.88, 1.5, z * 1.35, .1, .1, .26).put('cone', '#e8257a', -.86, 1.7, z * .7, .1, .34, .1).box('#1b1020', -1.12, 1.45, z * .88, .07, .08, .02);
  b.put('disc', '#ff8a1c', -.76, 1.2, 0, .62, .1, .62, 0, 0, 1.1).box(d, .8, 1, 0, .06, .7, .06, 0, 0, .1);
  if (!tone) b.box('#a8714a', .25, 1.1, .345, .5, .36, .02).box('#a8714a', .3, 1.1, -.345, .6, .3, .02);
  return b.mesh();
}
function goatMesh() {
  const b = new Build(), w = '#5a4034';
  b.box(w, 0, .56, 0, .74, .36, .32).box('#f4ead6', .2, .58, 0, .24, .37, .33);
  for (const x of [-.27, .27]) for (const z of [-.1, .1]) b.box(w, x, .2, z, .08, .4, .08);
  b.box(w, -.46, .86, 0, .3, .24, .2, 0, 0, .3).box('#f4ead6', -.52, .68, 0, .07, .16, .06).put('cone', '#e6d9b8', -.36, 1.05, .06, .06, .22, .06, 0, 0, -.5).put('cone', '#e6d9b8', -.36, 1.05, -.06, .06, .22, .06, 0, 0, -.5);
  return b.mesh();
}
function autoMesh() { // faces -z
  const b = new Build(), y = '#ffc21c', g = '#1f7a46', d = '#22202b';
  b.box(g, 0, .62, .25, 1.36, .62, 1.7).box(g, 0, .6, -.85, .9, .56, .6).box(y, 0, 1.84, .1, 1.42, .16, 2.05).box(y, 0, 1.4, 1.05, 1.36, .8, .1);
  for (const x of [-.63, .63]) b.box(y, x, 1.35, -.72, .08, .95, .08).box(y, x, 1.35, .55, .06, .9, .08);
  b.box('#bfe6ea', 0, 1.4, -.86, 1.16, .7, .03, -.12).box('#7b2b2b', 0, 1, .75, 1.2, .5, .24).box('#3e63b8', 0, 1.15, -.1, .42, .55, .28).put('ball', '#9a5f3c', 0, 1.57, -.1, .3, .32, .3);
  b.put('disc', d, 0, .28, -1.02, .56, .16, .56, 0, 0, 1.571).put('disc', d, -.62, .28, .72, .56, .16, .56, 0, 0, 1.571).put('disc', d, .62, .28, .72, .56, .16, .56, 0, 0, 1.571);
  b.put('ball', '#fff3b8', 0, .82, -1.16, .22, .22, .12).box('#e8251a', -.5, .75, 1.11, .16, .1, .03).box('#e8251a', .5, .75, 1.11, .16, .1, .03).box('#fff', 0, .5, 1.11, .5, .16, .03);
  return b.mesh();
}
function cartMesh() {
  const b = new Build(), w = '#8d5a2f', R = rng(5);
  b.box(w, 0, .82, 0, 1.3, .1, 2.1).box(w, 0, .95, -1.02, 1.3, .2, .06).box(w, 0, .95, 1.02, 1.3, .2, .06);
  for (const x of [-.6, .6]) for (const z of [-.6, .6]) b.put('disc', '#22202b', x, .34, z, .68, .07, .68, 0, 0, 1.571).put('disc', '#c9b58f', x, .34, z, .5, .09, .5, 0, 0, 1.571);
  for (let i = 0; i < 26; i++) b.put('ball', ['#ff8a1c', '#e8251a', '#ffc21c', '#4aa33a'][i >> 3] || '#ff8a1c', (R() - .5) * 1, .98 + R() * .14, -.85 + (i >> 3) * .5 + R() * .4, .24, .24, .24);
  for (const x of [-.58, .58]) b.box(w, x, 1.5, 0, .05, 1.3, .05);
  b.box('#e8257a', 0, 2.18, 0, 1.6, .06, 1.2, 0, 0, .06).box('#fff6dc', 0, 2.2, 0, .5, .06, 1.22, 0, 0, .06);
  return b.mesh();
}
function potholeMesh() {
  return new Build().put('disc', '#6f5a4a', 0, .012, 0, 1.75, .02, 1.45).put('disc', '#3a2c28', .04, .022, 0, 1.4, .02, 1.1).put('disc', '#7fa3a5', .12, .03, .05, .8, .02, .6).mesh(false);
}
function breakerMesh() {
  const b = new Build();
  for (let i = 0; i < 12; i++) b.put('cyl', i % 2 ? '#fff6dc' : '#ffb400', -4.95 + i * .9, -.02, 0, .32, .9, .9, 0, 0, 1.571);
  return b.mesh();
}
const PROTO = {}; // built once, cloned per obstacle
const make = { cow: () => cowMesh(0), cow2: () => cowMesh(1), goat: goatMesh, auto: autoMesh, cart: cartMesh, pothole: potholeMesh, breaker: breakerMesh };
const spawn = k => (PROTO[k] ||= make[k]()).clone();

/* ---------- Shop signs ---------- */
const SIGNS = [['Raja Tailors', '#e8257a', '#fff'], ['Chai & Samosa', '#ffc21c', '#2b1230'], ['Mobile Repair', '#00837f', '#fff'], ['Paan Corner', '#1f7a46', '#ffe27a'], ['Saree Palace', '#7a1f6b', '#ffd35c'], ['Sweet House', '#fff6dc', '#d11a3f'], ['Cycle Works', '#2d56b3', '#fff'], ['Fridge yahan utaro', '#e8257a', '#ffe27a']];
const signCanvas = document.createElement('canvas'); signCanvas.width = signCanvas.height = 1024;
const signTex = new THREE.CanvasTexture(signCanvas); signTex.colorSpace = THREE.SRGBColorSpace; signTex.anisotropy = 4;
const signMat = new THREE.MeshLambertMaterial({ map: signTex });
function paintSigns() {
  const g = signCanvas.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
  SIGNS.forEach(([t, bg, fg], i) => { const y = i * 128; g.fillStyle = bg; g.fillRect(0, y, 1024, 128); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(12, y + 12, 1000, 104); g.fillStyle = fg; g.font = '800 84px "Baloo 2",sans-serif'; g.fillText(t, 512, y + 72, 940); });
  signTex.needsUpdate = true;
}
paintSigns(); document.fonts?.load('800 84px "Baloo 2"').then(paintSigns).catch(() => {});
class Signs {
  constructor() { this.p = []; this.u = []; }
  add(m, i, x, y, z, w, h) {
    const v = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([a, b]) => new THREE.Vector3(x + a, y + b, z).applyMatrix4(m));
    const t = 1 - i / 8, b = t - 1 / 8, uv = [[0, b], [1, b], [1, t], [0, t]];
    for (const k of [0, 1, 2, 0, 2, 3]) { this.p.push(v[k].x, v[k].y, v[k].z); this.u.push(...uv[k]); }
  }
  mesh() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.computeVertexNormals(); return new THREE.Mesh(g, signMat); }
}

/* ---------- Street, built in 40 m chunks ahead of the scooter ---------- */
const CH = 40, chunks = new Map();
const WALLS = ['#ff9f7a', '#59c1b8', '#ffd166', '#f08fb0', '#8fb8e8', '#fbe7c0', '#c9e08a', '#e8785a', '#b79be0'];
const pick = (R, a) => a[R() * a.length | 0];
function building(b, sg, R, w) {
  const floors = 1 + (R() * 2.6 | 0), h = 3.3 * floors + .4, wall = pick(R, WALLS), trim = pick(R, ['#fff6dc', '#ffffff', '#2f6f8f', '#8f2f4f']), d = 6;
  b.box(wall, 0, h / 2, -d / 2, w - .12, h, d).box(trim, 0, h, -d / 2, w + .06, .28, d + .2).box('#8a6f60', 0, .15, .12, w - .12, .3, .5);
  const open = R() < .72, ow = w * .74;
  b.box(open ? '#3a2233' : '#7d8f99', 0, 1.4, .02, ow, 2.3, .1);
  if (open) { for (let i = 0; i < 9; i++) b.box(pick(R, ['#e8257a', '#ffc21c', '#00a39b', '#fff6dc', '#ff8a1c', '#4a7bd0']), (i % 3 - 1) * ow * .29, .75 + (i / 3 | 0) * .62, .1, ow * .2, .34, .16); b.box('#a56b3a', 0, .5, .4, ow * .92, .5, .4); }
  else for (let i = 0; i < 6; i++) b.box('#6c7d87', 0, .5 + i * .36, .08, ow, .05, .05);
  const aw = pick(R, ['#e8257a', '#00837f', '#ff8a1c', '#2d56b3']);
  if (R() < .75) for (let i = 0; i < 6; i++) b.box(i % 2 ? '#fff6dc' : aw, (i - 2.5) * ow / 6 * 1.05, 2.55, .62, ow / 6 * 1.05, .06, 1.25, .32);
  sg.add(b.base, R() * 7 | 0, 0, 3.12, .1, w * .8, w * .1);
  for (let f = 1; f < floors; f++) {
    const y = 3.3 * f + 1.75;
    for (const x of [-w * .26, w * .26]) { b.box(trim, x, y, .03, 1.3, 1.5, .1).box('#355468', x, y, .07, 1.05, 1.25, .1).box(trim, x, y, .12, .07, 1.25, .06); if (R() < .4) b.box(pick(R, ['#e8257a', '#ffc21c', '#fff']), x + .2, y - .95, .4, .7, .6, .03); }
    if (R() < .6) { b.box(trim, 0, y - 1.15, .4, w * .9, .12, .85); for (let i = 0; i < 8; i++) b.box(trim, (i - 3.5) * w * .12, y - .75, .78, .06, .75, .06); b.box(trim, 0, y - .36, .78, w * .9, .08, .1); }
  }
  if (R() < .55) b.put('cyl', '#26242e', (R() - .5) * w * .4, h + .75, -2.4, 1.3, 1.3, 1.3);
}
function tree(b, R) {
  b.put('cyl', '#7a4a2b', 0, 1.5, -1.6, .5, 3, .5);
  for (let i = 0; i < 6; i++) b.put('ball', ['#3f9142', '#5cad3f', '#2f7a45'][i % 3], (R() - .5) * 3, 3.4 + R() * 1.6, -1.8 + (R() - .5) * 2.4, 2.5, 2, 2.5);
  b.put('disc', '#d9b48a', 0, .3, -1.6, 2.6, .6, 2.6);
}
function onlooker(b, R, x, z) {
  const c = pick(R, ['#e8257a', '#ff8a1c', '#fff6dc', '#2d56b3', '#4aa33a']);
  b.box(R() < .5 ? c : '#4a4456', x, .62, z, .34, .75, .26).box(c, x, 1.2, z, .44, .55, .28).put('ball', '#9a5f3c', x, 1.67, z, .32, .36, .32).put('ball', '#1f1722', x, 1.75, z - .04, .35, .27, .35);
}
function chunk(i) {
  const R = rng(i * 7919 + 13), b = new Build(), sg = new Signs(), s0 = i * CH, W = T.roadHalf;
  for (let k = 0; k < 10; k++) {
    const a = s0 + k * 4, z = a + 4, xa = cx(a), xb = cx(z);
    const strip = (c, l, r, y) => b.quad(c, [xa + l, y, -a], [xa + r, y, -a], [xb + r, y, -z], [xb + l, y, -z]);
    strip('#d8a878', -16, 16, -.03); strip(k % 2 ? '#8b7d80' : '#87797d', -W, W, 0);
    strip('#efd9b0', -W - .35, -W, .012); strip('#efd9b0', W, W + .35, .012);
    if (k % 2) strip('#fff6dc', -.09, .09, .014);
  }
  for (const side of [-1, 1]) for (let k = 0; k < 5; k++) {
    const s = s0 + 4 + k * 8, x = cx(s) + side * 7.4;
    b.at(x, 0, -s, (side < 0 ? 1 : -1) * Math.PI / 2 - tangent(s));
    if (R() < .16) tree(b, R); else building(b, sg, R, 8);
    if (R() < .55) onlooker(b, R, (R() - .5) * 6, .75);
  }
  const s = s0 + 20, x = cx(s);
  b.at(x, 0, -s, -tangent(s));
  for (const e of [-1, 1]) b.put('cyl', '#6e6a72', e * 6.5, 4.2, 0, .17, 8.4, .17).box('#6e6a72', e * 6.5, 8.1, 0, 1, .1, .1);
  for (let k = 0; k < 22; k++) { const u = k / 21 * 2 - 1, y = 6.9 + u * u * 1.2; b.box('#4a3a48', u * 6.5, y + .1, 0, .66, .03, .03); b.put('cone', ['#e8257a', '#ffc21c', '#00a39b', '#fff6dc', '#ff8a1c'][k % 5], u * 6.3, y - .16, 0, .42, .5, .05, Math.PI); }
  const g = new THREE.Group(); g.add(b.mesh(), sg.mesh()); scene.add(g); return g;
}
function streamStreet(s) {
  const a = Math.floor((s - 25) / CH), z = Math.floor((s + 150) / CH);
  for (const [i, g] of chunks) if (i < a || i > z) { g.children.forEach(m => m.geometry.dispose()); scene.remove(g); chunks.delete(i); }
  for (let i = a; i <= z; i++) if (!chunks.has(i)) { chunks.set(i, chunk(i)); if (chunks.size > 4) return; }
}
const gate = (() => {
  const b = new Build(), sg = new Signs(), R = rng(3);
  for (const e of [-1, 1]) for (let i = 0; i < 7; i++) b.box(i % 2 ? '#ffc21c' : '#e8257a', e * 5.6, .4 + i * .8, 0, .5, .8, .5);
  b.box('#2b1230', 0, 5.7, 0, 11.8, 1.5, .3); sg.add(new THREE.Matrix4(), 7, 0, 5.7, .17, 11.2, 1.4);
  for (let i = 0; i < 30; i++) b.put('ball', i % 2 ? '#ff8a1c' : '#ffc21c', (i / 29 * 2 - 1) * 5.7, 4.8 - Math.sin(i / 29 * Math.PI * 4) ** 2 * .3, .1, .34, .34, .34);
  for (let i = 0; i < 5; i++) onlooker(b, R, -4.6 + i * .7, -2);
  const g = new THREE.Group(); g.add(b.mesh(), sg.mesh()); scene.add(g); return g;
})();

/* ---------- The scooter and its crew ---------- */
const rig = new THREE.Group(), bike = new THREE.Group(), cargo = new THREE.Group();
const scooter = scooterMesh(), fridge = fridgeMesh();
const crew = [
  { name: 'Chotu', m: rider('#ffc21c', '#7a1f6b', '#1f1722', { size: .72, stand: true, arms: 1.9 }), at: [0, 1.1, -.62] },
  { name: 'Raju', m: rider('#e8257a', '#2d56b3', '#1f1722', { helmet: '#ff8a1c', arms: 1.3 }), at: [0, 1.25, -.08] },
  { name: 'Pinky', m: rider('#7a3fb0', '#ffc21c', '#1f1722', { plait: true, arms: 1.35 }), at: [0, 1.28, .4] },
  { name: 'Bunty', m: rider('#3f9142', '#5a4034', '#1f1722', { size: 1.12, arms: -1.5 }), at: [0, 1.32, .88] },
];
// Blender characters, see friends.js. The code-made rider above stays in place if a file does not load.
const loading = new GLTFLoader().loadAsync('models/raju.glb').then(f => { crew[1].next = friend(f.scene, { grip: [.3, 1.17, -.93] }); }).catch(e => console.warn('Raju model did not load, using the simple one.', e));
function act(dt) { // reads the state of the ride and never changes it
  const lean = Math.abs(G.tilt), crash = G.mode == 'crash', time = G.clock + (G.after || 0);
  crew.forEach((c, i) => {
    const m = c.m; if (!m.faces) return;
    const b = crash && G.bodies.find(q => q.m == m), speed = b ? b.v.length() : G.v;
    const mood = crash ? (G.after > 1 && speed < 1.2 ? 'dazed' : 'scream') : G.mode == 'menu' ? 'calm' : lean > .5 || G.y > .45 ? 'scream' : lean > .2 || G.y > .1 || (G.mode == 'done' && G.t <= 0) ? 'worried' : 'calm';
    const look = G.mode == 'ride' && lean > .24 && (lean > .5 || Math.sin(time * 4 + i) > -.3);
    pose(m, { dt, time, mood, look, crash, speed, steer: G.st, air: G.y });
  });
}
scene.add(rig); rig.add(bike);
function mount() {
  for (const c of crew) if (c.next) { c.m.removeFromParent(); c.m = c.next; c.next = null; }
  bike.add(scooter, cargo); scooter.position.set(0, 0, 0); scooter.quaternion.identity();
  cargo.position.set(0, .86, 1.5); cargo.add(fridge); fridge.position.set(0, .82 * FR, 0); fridge.quaternion.identity();
  for (const c of crew) { bike.add(c.m); c.m.position.set(...c.at); c.m.rotation.set(0, 0, 0); c.m.arms.forEach(a => a.rotation.set(a.rest, 0, 0)); }
}
mount();
const bits = Array.from({ length: 16 }, (_, i) => { const m = new Build().put(i % 4 == 3 ? 'box' : 'ball', ['#e8251a', '#4aa33a', '#ff8a1c', '#bfe6ea'][i % 4], 0, 0, 0, .22, .22, .22).mesh(); m.visible = false; m.half = new THREE.Vector3(.11, .11, .11); scene.add(m); return m; });
const dust = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(.5, 0), new THREE.MeshLambertMaterial({ color: '#e8c79a', transparent: true })); m.visible = false; m.life = 0; scene.add(m); return m; });
function puff(x, y, z, n, size) { for (const d of dust) if (n && d.life <= 0) { n--; d.life = 1; d.size = size; d.visible = true; d.position.set(x + (Math.random() - .5) * size, y, z + (Math.random() - .5) * size); d.v = [(Math.random() - .5) * 2, 1 + Math.random(), (Math.random() - .5) * 2]; } }

/* ---------- Level: same street layout on every retry, so practice pays off ---------- */
let obs = [], G = {};
const SIZE = { cow: [.85, .5], goat: [.35, .2], auto: [.66, 1.1], cart: [.68, 1.05] }; // half width across, half length along
const SEEDS = [1004, 2002, 3007, 4004, 5004, 6008];  // chosen street for each early delivery, see tests/drive.py
function level(n) {
  obs.forEach(o => scene.remove(o.m)); obs = [];
  const R = rng((SEEDS[n - 1] ?? n * 101 + 7)), add = (k, s, off, x = {}) => { const m = spawn(k == 'cow' && R() < .4 ? 'cow2' : k); scene.add(m); obs.push({ k, s, off, m, v: 0, vx: 0, flip: 1, ...x }); };
  const len = lengthOf(n), end = len - 30;
  let s = n == 1 ? 45 : 50, last = 0, breaker = n == 1 ? 190 : 130;
  while (s < end) {
    const hard = clamp((n - 1) * .13 + s / len * .2, 0, 1), r = R();
    if (s > breaker) { add('breaker', s, 0); breaker += 180; s += 26; continue; }
    let off = (R() * 2 - 1) * 3.6; if (Math.abs(off - last) < 1.6) off = -off; last = off;
    // Delivery 1 teaches steering and balance. Goats join on 2, oncoming autos on 3.
    if (r < .34) add('cow', s, off, { flip: R() < .5 ? 1 : -1 });
    else if (r < .52) n > 2 ? add('auto', s + 45, 2.7, { v: -6.5 }) : add('cart', s, Math.sign(off) * 4.2);
    else if (r < .64) add('auto', s, -2.7, { v: 4.5 });
    else if (r < .78) { if (n > 1) for (let i = 0, q = R() < .5 ? 1 : -1, c = 1 + (R() * 2.6 | 0); i < c; i++) add('goat', s + i * 1.1, q * (4.6 + i * .5), { vx: -q * (1.1 + R() * .5), flip: q }); else add('pothole', s, off); }
    else if (r < .9) add('cart', s, Math.sign(off) * 4.2);
    else add('pothole', s, off);
    if (n > 1 && R() < .15 + hard * .35) add('pothole', s + 7 + R() * 5, (R() * 2 - 1) * 3.8);
    s += lerp(31, 18, hard) + R() * 6;
  }
  gate.position.set(cx(len), 0, -len); gate.rotation.y = -tangent(len);
}

/* ---------- Simulation ---------- */
const input = { steer: 0, gas: false, brake: false };
function reset(n) {
  G = { mode: 'ride', n, s: 0, x: 0, h: 0, v: 5, y: 0, vy: 0, st: 0, tilt: 0, tv: 0, len: lengthOf(n), t: lengthOf(n) / T.pace + T.spare, cash: 0, near: 0, clock: 0, shake: 0, honk: 0, bodies: [], cause: '' };
  mount(); bits.forEach(b => b.visible = false); rig.visible = true; level(n);
  for (const g of chunks.values()) { g.children.forEach(m => m.geometry.dispose()); scene.remove(g); } chunks.clear();
  for (let i = 0; i < 8; i++) streamStreet(0);
  place(0); camReady = false;
}
const kick = p => { G.tv += p * (Math.abs(G.tilt) > .04 ? Math.sign(G.tilt) : Math.random() < .5 ? -1 : 1); };
function ride(dt) {
  G.clock += dt; G.t -= dt; G.honk -= dt;
  const goal = input.brake ? T.crawl : input.gas ? T.top : T.cruise;
  const rate = input.brake ? T.brake : goal > G.v ? T.accel * (1 - G.v / (T.top * 1.25)) : T.coast;
  if (G.y <= 0) G.v += clamp(goal - G.v, -rate * dt, rate * dt);
  G.st = ease(G.st, input.steer, 9, dt);
  const tan = tangent(G.s), h0 = G.h, grip = G.y > 0 ? .25 : 1;
  G.h += G.st * T.steer / Math.max(G.v, 5) * dt * grip + (tan - G.h) * T.follow * (1 - .75 * Math.abs(G.st)) * dt * grip;
  G.h = clamp(G.h, tan - .75, tan + .75);
  const side = G.v * (G.h - h0) / dt;
  G.x += Math.sin(G.h) * G.v * dt; G.s += Math.cos(G.h) * G.v * dt;
  if (G.y > 0 || G.vy > 0) { G.y += G.vy * dt; G.vy -= 15 * dt; if (G.y <= 0) { G.y = 0; G.vy = 0; kick(.35); G.shake = .5; puff(G.x, .1, -G.s, 5, .6); sfx('thud'); } }
  // Fridge: ropes hold it near upright, gravity wins once it leans too far.
  const a = Math.abs(G.tilt);
  G.tv += (G.tilt * (-T.rope + T.topple * a) - T.sway * side - T.damp * G.tv + Math.sin(G.clock * 2.3) * .05 * G.v / 10) * dt;
  G.tilt += G.tv * dt;
  const off = G.x - cx(G.s);
  if (a > T.fall) {
    if (G.n > T.savesUntil || G.saved) return crash('tip');
    G.saved = true; G.tilt = Math.sign(G.tilt) * .8; G.tv = -Math.sign(G.tilt) * 2.4; G.warned = G.clock + 1; G.shake = .6; sfx('thud'); buzz(60); say('Bunty saved it!');
  }
  if (Math.abs(off) > T.wall) return crash('wall');
  if (Math.abs(off) > T.roadHalf - .3) { G.shake = Math.max(G.shake, .25); G.v = Math.max(4, G.v - 9 * dt); }
  if (a > .5 && G.tilt * G.tv > 0 && G.clock - (G.warned || -9) > 1.2) { G.warned = G.clock; say(G.tilt > 0 ? 'Steer right!' : 'Steer left!'); buzz(25); sfx('creak'); }
  for (const o of obs) {
    const d = o.s - G.s; if (d > 95 || d < -14) continue;
    if (o.k == 'auto') {
      let want = o.v > 0 ? -2.7 : 2.7;
      if (o.scared > 0) { o.scared -= dt; want = o.v > 0 ? -4.4 : 4.4; }
      const dir = Math.sign(o.v);
      for (const q of obs) if ((q.k == 'cow' || q.k == 'cart') && (q.s - o.s) * dir > -2 && (q.s - o.s) * dir < 15 && Math.abs(q.off - want) < 2) want = q.off + (q.off > 1 || (q.off > -1 && want < q.off) ? -2.3 : 2.3);
      const p = o.off; o.off = ease(o.off, clamp(want, -4.5, 4.5), 1.5, dt); o.turn = (o.off - p) / dt; o.s += o.v * dt;
    }
    if (o.k == 'goat' && d < 42 && !o.gone) { o.off += o.vx * dt * (o.scared ? 3.4 : 1); o.walk = true; if (Math.abs(o.off) > 5.7 && o.off * o.vx > 0) { o.gone = true; o.walk = false; } }
    const lat = Math.abs(o.off - off), along = Math.abs(d);
    if (o.k == 'pothole') { if (!o.hit && along < .7 && lat < .85 && G.y < .1) { o.hit = 1; G.vy = 2; G.y = .01; kick(.55 + G.v * .025); G.shake = .7; sfx('thud'); say('Pothole!'); } continue; }
    if (o.k == 'breaker') { if (!o.hit && d < .5) { o.hit = 1; if (G.v > 9) { G.vy = 2.2 + G.v * .22; G.y = .01; kick(.3 + (G.v - 9) * .09); earn(15, 'Hawa mein!'); } else { G.vy = 1; G.y = .01; } sfx('thud'); } continue; }
    const [w, l] = SIZE[o.k];
    if (lat < w + .36 && along < l + .95 && G.y < .9) return crash(o.k);
    if (!o.passed && d < -.5) { o.passed = 1; if (lat < w + 1.15 && G.v > 6) { G.near++; earn(20, pickSay(['Bach gaya!', 'Close one!', 'Arre baap re!', 'Side please!'])); } }
  }
  if (G.t <= 0) { G.t = 0; return finish('late'); }
  if (G.s >= G.len) { G.cash += 200 + Math.round(G.t) * 5; finish('done'); }
}
const pickSay = a => a[Math.random() * a.length | 0];
function earn(n, text) { G.cash += n; say(`${text} +₹${n}`); }
function honk() {
  if (G.mode != 'ride' || G.honk > 0) return; G.honk = .7; sfx('horn');
  for (const o of obs) { const d = o.s - G.s; if (d > 0 && d < 34) { if (o.k == 'goat' || o.k == 'auto') o.scared = 2.2; if (o.k == 'cow' && d < 16 && !o.told) { o.told = 1; say("Cow doesn't care"); } } }
}

/* ---------- Crash: everything becomes a loose tumbling body ---------- */
const V = () => new THREE.Vector3(), rnd = a => (Math.random() * 2 - 1) * a;
function crash(cause) {
  G.mode = 'crash'; G.cause = cause; G.after = 0; G.shake = calm ? 0 : 1.4; sfx('crash');
  const f = [Math.sin(G.h), -Math.cos(G.h)], hard = cause == 'tip' ? .75 : .45, tip = Math.sign(G.tilt || 1);
  const loose = (m, up, spread, spin) => { scene.attach(m); const k = m.scale.x; G.bodies.push({ m, half: m.half.clone(), v: new THREE.Vector3(f[0] * G.v * hard + rnd(spread), up, f[1] * G.v * hard + rnd(spread)), w: new THREE.Vector3(rnd(spin), rnd(spin), rnd(spin)), person: m.person }); };
  loose(fridge, cause == 'tip' ? 2 : 5, 1, 4); const fb = G.bodies[0]; fb.v.x += tip * (cause == 'tip' ? 3 : 1); if (cause != 'tip') fb.v.addScaledVector(new THREE.Vector3(f[0], 0, f[1]), G.v * .45);
  loose(scooter, 1.8, 1, 3);
  crew.forEach((c, i) => loose(c.m, 4 + Math.random() * 3, 2.8, 8));
  bits.forEach(b => { b.visible = true; b.position.copy(fridge.position); G.bodies.push({ m: b, half: b.half, v: new THREE.Vector3(f[0] * G.v * .5 + rnd(4), 3 + Math.random() * 5, f[1] * G.v * .5 + rnd(4)), w: new THREE.Vector3(rnd(9), rnd(9), rnd(9)) }); });
  puff(G.x, .5, -G.s, 14, 1.5); buzz(120);
}
const AX = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)], UP = new THREE.Vector3(0, 1, 0), tq = new THREE.Quaternion(), tv3 = new THREE.Vector3();
function tumble(dt) {
  G.after += dt;
  for (const b of G.bodies) {
    const p = b.m.position; b.v.y -= 15 * dt; p.addScaledVector(b.v, dt);
    const w = b.w.length(); if (w > .01) b.m.quaternion.premultiply(tq.setFromAxisAngle(tv3.copy(b.w).divideScalar(w), w * dt));
    let best = 0, dot = -1, reach = 0, sgn = 1;
    AX.forEach((ax, i) => { const y = tv3.copy(ax).applyQuaternion(b.m.quaternion).y, e = b.half.getComponent(i); reach += Math.abs(y) * e; const q = b.person && i == 1 ? 0 : Math.abs(y); if (q > dot) { dot = q; best = i; sgn = Math.sign(y) || 1; } });
    if (p.y < reach) {
      p.y = reach; if (b.v.y < -2.5 && b.half.y > .2) puff(p.x, .1, p.z, 2, .6), sfx('bump');
      b.v.y = b.v.y < -1 ? -b.v.y * .36 : 0; b.v.x *= .8; b.v.z *= .8; b.w.multiplyScalar(.72);
      if (b.w.length() < 3) { tv3.copy(AX[best]).multiplyScalar(sgn).applyQuaternion(b.m.quaternion); tq.setFromUnitVectors(tv3, UP); const full = tq.clone().multiply(b.m.quaternion); b.m.quaternion.slerp(full, 1 - Math.exp(-9 * dt)); }
    }
    const o = p.x - cx(-p.z), lim = T.wall + .9 - b.half.x; if (Math.abs(o) > lim) { p.x = cx(-p.z) + Math.sign(o) * lim; b.v.x *= -.4; }
    if (b.person) b.m.arms.forEach((a, i) => a.rotation.x = p.y > .5 && b.v.length() > 1.5 ? Math.PI + Math.sin(G.after * 22 + i * 2) * .9 : ease(a.rotation.x, 2.6 + i * .5, 4, dt));
  }
  if (G.after > 1.9 && !G.shown) finish(G.cause);
}

/* ---------- Drawing the current state ---------- */
let camReady = false; const cam = { p: V(), l: V() };
function place(dt) {
  if (G.mode == 'ride' || G.mode == 'done' || G.mode == 'menu') {
    rig.position.set(G.x, G.y + (G.y > 0 ? 0 : Math.abs(Math.sin(G.clock * 17)) * .014 * Math.min(G.v, 6) / 6), -G.s); rig.rotation.y = -G.h;
    bike.rotation.z = -G.st * .15 * Math.min(1, G.v / 8); bike.rotation.x = clamp(G.vy * .05, -.2, .3);
    cargo.rotation.z = -G.tilt - bike.rotation.z; // the lean on screen is exactly the lean that makes it fall
    crew.forEach((c, i) => {
      c.m.rotation.z = clamp(G.tilt * (.3 + i * .16), -.6, .6); c.m.position.y = c.at[1] + (G.y > 0 ? .1 + i * .06 : Math.sin(G.clock * 15 + i) * .008);
      const up = G.y > .15 && i != 1; c.m.arms.forEach((a, j) => a.rotation.x = ease(a.rotation.x, up ? 2.9 : a.rest, 12, dt || .016));
    });
    crew[1].m.arms.forEach((a, j) => a.rotation.x = a.rest + (j ? -1 : 1) * G.st * .3);
  }
  act(dt || .016);
  for (const o of obs) {
    const vis = o.s - G.s < 150 && o.s - G.s > -22; o.m.visible = vis; if (!vis) continue;
    o.m.position.set(cx(o.s) + o.off, o.walk ? Math.abs(Math.sin(G.clock * 11 + o.s)) * .1 : 0, -o.s);
    const t = -tangent(o.s);
    o.m.rotation.y = o.k == 'auto' ? (o.v < 0 ? t + Math.PI : t) - (o.turn || 0) * .12 : o.k == 'cow' || o.k == 'goat' ? t + (o.flip < 0 ? Math.PI : 0) : t;
    if (o.k == 'cow') o.m.rotation.z = Math.sin(G.clock * 1.4 + o.s) * .015;
  }
  for (const d of dust) if (d.life > 0) { d.life -= dt * 1.7; d.position.x += d.v[0] * dt; d.position.y += d.v[1] * dt; d.position.z += d.v[2] * dt; d.scale.setScalar(d.size * (1.5 - d.life)); d.material.opacity = clamp(d.life, 0, 1) * .8; d.visible = d.life > 0; }
  sun.target.position.set(G.x, 0, -G.s - 12); sun.position.set(G.x + 22, 40, -G.s + 14);
}
function shoot(dt) {
  const tall = camera.aspect < 1, want = V(), look = V();
  if (G.mode == 'menu') { const a = .75 + Math.sin(G.clock * .35) * .35, r = tall ? 8.6 : 6.6; want.set(G.x + Math.sin(a) * r, 2.7, -G.s - Math.cos(a) * r); look.set(G.x, tall ? .9 : 1.3, -G.s + .3); }
  else if (G.mode == 'crash' || G.shown == 'crash') {
    const f = V(); for (const b of G.bodies.slice(0, 6)) f.addScaledVector(b.m.position, 1 / 6);
    const mid = cx(-f.z), away = Math.sign(mid - f.x) || 1, a = .35 + G.after * .1;
    want.set(clamp(f.x + away * Math.sin(a) * 8, mid - 4.6, mid + 4.6), 5.2, f.z + Math.cos(a) * (tall ? 9.5 : 7.5)); look.set(f.x, tall ? -1.6 : -.4, f.z);
  }
  else { const h = lerp(G.h, tangent(G.s + 8), .6), back = (tall ? 6.9 : 5.9) + G.v * .06; const sx = clamp(tall ? 1.7 : 2.1, 0, 5.2 - (G.x - cx(G.s))); want.set(G.x - Math.sin(h) * back + sx, (tall ? 5.1 : 4.2) + G.y * .3, -G.s + Math.cos(h) * back); look.set(G.x + Math.sin(h) * 8 - sx * .5, tall ? .2 : .9, -G.s - Math.cos(h) * 8); }
  const k = G.mode == 'ride' || G.mode == 'done' ? 9 : 3.2;
  if (!camReady) { cam.p.copy(want); cam.l.copy(look); camReady = true; } else { cam.p.lerp(want, 1 - Math.exp(-k * dt)); cam.l.lerp(look, 1 - Math.exp(-k * dt)); }
  camera.position.copy(cam.p); G.shake = Math.max(0, (G.shake || 0) - dt * 2.4);
  if (!calm && G.shake) { camera.position.x += rnd(.12) * G.shake; camera.position.y += rnd(.12) * G.shake; }
  camera.lookAt(cam.l);
  const fov = (tall ? 68 : 56) + (G.mode == 'ride' ? clamp((G.v - 8) * 1.3, 0, 12) : 0);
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
  if (!ac || muted) return;
  if (k == 'horn') { for (const t of [0, .16]) { tone('square', 620, 600, .13, .09, t); tone('square', 780, 760, .13, .07, t); } }
  if (k == 'thud') { tone('sine', 150, 50, .2, .4); noise(.12, .25, 500); }
  if (k == 'creak') tone('sawtooth', 210, 330, .3, .05);
  if (k == 'crash') { noise(.7, .8, 2400); tone('sine', 190, 35, .5, .6); [1900, 2600, 3300].forEach((f, i) => tone('triangle', f, f * .8, .35, .07, .08 + i * .09)); }
  if (k == 'bump' && ac.currentTime - lastBump > .09) { lastBump = ac.currentTime; tone('sine', 120, 45, .14, .22); }
  if (k == 'win') [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, .28, .18, i * .12));
}
function hum() { if (!engine) return; const on = G.mode == 'ride' && !muted && !stopped; engine.g.gain.setTargetAtTime(on ? .07 : 0, ac.currentTime, .05); engine.o.frequency.setTargetAtTime(42 + G.v * 6 + Math.sin(G.clock * 60) * 5, ac.currentTime, .04); }
const buzz = n => { try { navigator.vibrate?.(n); } catch {} };

/* ---------- Input ---------- */
const keys = {}; let padId = null, padX = 0, padSteer = 0;
const readKeys = () => { const k = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0); input.steer = k || padSteer; input.gas = !!(keys.ArrowUp || keys.KeyW || held.gas); input.brake = !!(keys.ArrowDown || keys.KeyS || held.brake); };
const held = {}, knob = $('stick').firstElementChild;
addEventListener('keydown', e => {
  if (/^Arrow|^Space$/.test(e.code)) e.preventDefault(); if (e.repeat) return; keys[e.code] = true; readKeys();
  if (e.code == 'Space') honk(); if (e.code == 'KeyP' || e.code == 'Escape') pause(!stopped); if (e.code == 'KeyM') $('mute').click();
  if ((e.code == 'Enter' || e.code == 'KeyR') && !$('end').hidden && document.activeElement != $('again')) $('again').click();
});
addEventListener('keyup', e => { keys[e.code] = false; readKeys(); });
const pad = $('pad'), setPad = v => { padSteer = v; knob.style.transform = `translateX(${v * 50}px)`; readKeys(); };
pad.addEventListener('pointerdown', e => { if (padId !== null) return; padId = e.pointerId; padX = e.clientX; try { pad.setPointerCapture(padId); } catch {} e.preventDefault(); });
pad.addEventListener('pointermove', e => { if (e.pointerId === padId) { const d = clamp((e.clientX - padX) / 52, -1, 1); if (Math.abs(e.clientX - padX) > 52) padX = e.clientX - Math.sign(d) * 52; setPad(d); } });
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(t, e => { if (e.pointerId === padId) { padId = null; setPad(0); } });
for (const id of ['gas', 'brake', 'horn']) {
  const b = $(id), set = v => { held[id] = v; b.classList.toggle('on', v); readKeys(); if (v && id == 'horn') honk(); };
  b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {} set(true); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => set(false));
}
for (const t of ['contextmenu', 'gesturestart', 'dblclick']) addEventListener(t, e => e.preventDefault());

/* ---------- Screens ---------- */
let stopped = false, runs = 0, best = 0, next = 1; try { best = +localStorage.getItem('ek-best') || 0; } catch {}
let msgT; function say(t) { const m = $('msg'); m.textContent = t; m.classList.add('on'); clearTimeout(msgT); msgT = setTimeout(() => m.classList.remove('on'), 900); }
const WHY = {
  tip: ['Fridge gone', ['Bunty had one job: hold the fridge.', 'The ropes were tied by Bunty. That explains it.']],
  cow: ['Cow wins', ['The cow was here first.', 'Raju tried to negotiate with a cow.']],
  goat: ['Goat verdict', ['Pinky said "it will move". It did not move.', 'The goat is fine. The fridge is not.']],
  auto: ['Auto-matic', ['The auto driver says it was your mistake.', 'Raju and the auto both had right of way.']],
  cart: ['Fruit salad', ['You owe one fruit seller an apology.', 'Chotu was looking at the mangoes.']],
  wall: ['Shop visit', ['Raju parked inside the shop.', 'Pinky wanted to go shopping anyway.']],
  late: ['Order cancelled', ['The customer bought a matka instead.', 'Too slow. Even the goat got there first.']],
  done: ['Delivered!', ['Fridge is cold, customer is happy, nobody is hurt.', 'Four friends, one fridge, zero scratches.']],
};
function finish(cause) {
  G.shown = cause == 'done' || cause == 'late' ? 'still' : 'crash'; if (G.shown == 'still') { G.mode = 'done'; sfx(cause == 'done' ? 'win' : 'creak'); }
  runs++; const top = G.cash > best; if (top) { best = G.cash; try { localStorage.setItem('ek-best', best); } catch {} }
  next = cause == 'done' ? G.n + 1 : G.n;
  $('etitle').textContent = WHY[cause][0]; $('ewhy').textContent = pickSay(WHY[cause][1]);
  $('edist').textContent = `${Math.min(G.len, G.s | 0)}/${G.len}`; $('ecash').textContent = '₹' + G.cash; $('ebest').textContent = '₹' + best;
  $('again').textContent = cause == 'done' ? `Delivery ${next}, busier street` : 'Try again'; $('eruns').textContent = `Delivery ${G.n}, attempt ${runs} this sitting`;
  $('hud').hidden = true; $('end').hidden = false;
}
function go() { audioOn(); $('start').hidden = $('end').hidden = $('paused').hidden = true; $('hud').hidden = false; stopped = false; padId = null; held.gas = held.brake = false; setPad(0); reset(next); say(`${G.len} m to go`); }
function pause(on) { if (G.mode != 'ride' && on) return; stopped = on; $('paused').hidden = !on; $('hud').hidden = on || G.mode != 'ride'; hum(); }
$('play').onclick = $('again').onclick = go; $('pause').onclick = () => pause(true); $('resume').onclick = () => pause(false);
$('mute').onclick = () => { muted = !muted; $('mute').textContent = muted ? 'Sound off' : 'Sound on'; };
document.addEventListener('visibilitychange', () => { if (document.hidden && G.mode == 'ride') pause(true); });

/* ---------- Loop ---------- */
const el = { time: $('time'), cash: $('cash'), track: $('track').firstElementChild, bar: $('bar').firstElementChild };
function hudDraw() { const t = Math.ceil(G.t); if (el.t !== t) { el.t = t; el.time.textContent = t; el.time.classList.toggle('low', t <= 15); } if (el.c !== G.cash) { el.c = G.cash; el.cash.textContent = '₹' + G.cash; } el.track.style.width = clamp(G.s / G.len * 100, 0, 100) + '%'; el.bar.style.left = 50 + clamp(G.tilt / T.fall, -1, 1) * 48 + '%'; }
const STEP = 1 / 60;
function step(dt = STEP) { if (G.mode == 'ride') ride(dt); else if (G.mode == 'crash') tumble(dt); else if (G.mode == 'done') { G.clock += dt; G.v = Math.max(0, G.v - 9 * dt); G.s += G.v * dt; G.x = ease(G.x, cx(G.s), 2, dt); G.h = tangent(G.s); G.tilt = ease(G.tilt, 0, 3, dt); G.st = ease(G.st, 0, 4, dt); } else G.clock += dt; }
function size() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', size); size();
let prev = 0, acc = 0;
function frame(now) {
  if (!EK.manual) requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - prev) / 1000 || 0); prev = now;
  if (stopped) return;
  acc += dt * (G.mode == 'crash' && G.after < .45 && !calm ? .35 : 1); while (acc >= STEP) { step(); acc -= STEP; }
  streamStreet(G.s); place(dt); shoot(dt); if (G.mode == 'ride') hudDraw(); hum();
  renderer.render(scene, camera);
}
// Handle for automated tests and for Claude Code: EK.G is the live state, EK.step() advances 1/60 s.
const EK = window.EK = { T, SEEDS, lengthOf, input, step, frame, go, honk, cx, tangent, SIZE, renderer, get G() { return G; }, get obs() { return obs; }, set next(n) { next = n; }, manual: false };
reset(1); G.mode = 'menu'; G.v = 0; G.s = 6;
// Wait for the characters, but never more than 8 seconds on a slow connection.
Promise.race([loading, new Promise(r => setTimeout(r, 8000))]).then(() => { if (G.mode == 'menu') mount(); $('play').disabled = false; $('play').textContent = 'Start delivery'; });
// Keep the current delivery number when the page is updated while open.
window.claude?.hot?.snapshot?.(() => ({ next, runs })); window.claude?.hot?.ready?.(d => { if (d?.next) { next = d.next; runs = d.runs | 0; } });
requestAnimationFrame(frame);
}
