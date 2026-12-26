/* Autos, cows and goats: how they look and how they move. Only for show, where they are and what they do is "Street life" in game.js.
   One of these is a single mesh with bones, so it costs one draw call. Every mesh holds two versions: a fine one for nearby, and a rough one for far away and for the shadow.
   Autos face -z. Cows and goats face -x, as the solid circles in game.js (SHAPE) expect. */
import * as THREE from 'three';
import { clamp, ease, turnTo, rng } from './kit.js';
import { Body, surface } from './scooter.js';

const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, MATT = 0, PAINT = .5, METAL = 1;
const FINE = 34; // metres: from here on the rough version is drawn

/* ---------- Shapes with bones ---------- */
class Rig extends Body {
  constructor(bones) { super(); this.bones = bones; this.names = Object.keys(bones); this.b = []; this.now = 0; } // bones: name: [x, y, z, parent]
  on(name) { this.now = this.names.indexOf(name); return this; }
  vert(...a) { super.vert(...a); this.b.push(this.now); }
  // A sheet that always shows its outside: away from the middle of all its points
  skin(nu, nv, f, color, look = MATT, more = {}) {
    const m = [0, 0, 0], q = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = f(i / nu, j / nv); q.push(p); p.forEach((v, k) => m[k] += v / (nu + 1) / (nv + 1)); }
    let s = 0; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = q[j * (nu + 1) + i], b = q[j * (nu + 1) + i + 1], c = q[(j + 1) * (nu + 1) + i + 1], u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; s += n[0] * (a[0] - m[0]) + n[1] * (a[1] - m[1]) + n[2] * (a[2] - m[2]); }
    return this.sheet(nu, nv, f, color, look, { ...more, flip: s < 0 });
  }
  // A limb or a body: rings [forward, up, half width, half height, sideways], lying one after another
  limb(rings, n, color, look = MATT, side = 0) {
    const at = v => { const k = Math.min(rings.length - 1, Math.round(v * (rings.length - 1))), r = rings[k], a = rings[Math.max(0, k - 1)], b = rings[Math.min(rings.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [r, -(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
    return this.skin(n, rings.length - 1, (u, v) => { const [r, nx, ny] = at(v), t = u * TAU, h = r[3] * sin(t) + (r[5] || 0) * Math.max(0, sin(t)) ** 3; // the sixth number: a hump
      return [-(r[0] + nx * h), r[1] + ny * h, side + (r[4] || 0) + r[2] * cos(t)]; }, color, look);
  }
}
function pack(fine, rough) { // both versions in one set of points
  const all = k => fine[k].concat(rough[k]), g = {}, n = fine.i.length, first = fine.p.length / 3, idx = fine.i.concat(rough.i.map(i => i + first));
  for (const [k, a, s] of [['position', 'p', 3], ['normal', 'n', 3], ['color', 'c', 3], ['art', 'a', 2], ['look', 'l', 2]]) g[k] = new THREE.Float32BufferAttribute(all(a), s);
  const b = all('b'), ix = new Uint8Array(b.length * 4), w = new Uint8Array(b.length * 4); b.forEach((v, i) => { ix[i * 4] = v; w[i * 4] = 255; }); g.skinIndex = new THREE.BufferAttribute(ix, 4); g.skinWeight = new THREE.BufferAttribute(w, 4, true);
  return { g, index: new THREE.BufferAttribute(idx.length > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1), fine: [0, n], rough: [n, idx.length - n], bones: fine.bones };
}
function grow(kind, radius, y) { // one more animal or auto. The points are shared, the bones are its own
  const p = kind.pack ||= pack(kind.draw(true), kind.draw(false)), geo = new THREE.BufferGeometry(); for (const k in p.g) geo.setAttribute(k, p.g[k]); geo.setIndex(p.index); geo.setDrawRange(...p.rough);
  const m = new THREE.SkinnedMesh(geo, surface()), names = Object.keys(p.bones), bone = {}, inv = []; let near = false;
  for (const k of names) { const [x, yy, z, up] = p.bones[k], b = bone[k] = new THREE.Bone(), q = up ? p.bones[up] : [0, 0, 0]; b.position.set(x - q[0], yy - q[1], z - q[2]); b.home = b.position.clone(); (up ? bone[up] : m).add(b); inv.push(new THREE.Matrix4().makeTranslation(-x, -yy, -z)); }
  m.bind(new THREE.Skeleton(names.map(k => bone[k]), inv), new THREE.Matrix4()); m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, y, 0), radius); m.castShadow = m.receiveShadow = true; m.bone = bone;
  m.onBeforeShadow = () => geo.setDrawRange(...p.rough); m.onAfterShadow = () => geo.setDrawRange(...(near ? p.fine : p.rough)); m.close = on => { near = on; geo.setDrawRange(...(on ? p.fine : p.rough)); };
  m.count = [p.fine[1] / 3, p.rough[1] / 3]; return m;
}

/* ---------- Auto rickshaw ---------- */
const DARK = '#22202b', CREAM = '#fff0cf', RED = '#e8251a', GOLD = '#ffc21c', STEEL = '#c9d2d8';
const AUTO = { body: [0, .5, .2], fork: [0, .62, -.98, 'body'], front: [0, .28, -1.02], left: [-.6, .28, .72], right: [.6, .28, .72], man: [0, .98, -.02, 'body'], head: [0, 1.4, -.04, 'man'], wave: [.22, 1.26, -.06, 'man'], guest: [0, 1.12, .62, 'body'], guest2: [0, 1.12, .62, 'body'], stop: [0, .72, 1.1, 'body'], charm: [0, 1.7, -.6, 'body'], flapl: [-.6, .42, 1.06, 'body'], flapr: [.6, .42, 1.06, 'body'] };
const AUTOS = [ // paint, canvas, shirt, skin of the driver, who rides in the back, picture on the back
  { paint: '#1f8a4c', top: '#ffc21c', shirt: '#c9a25a', skin: '#9a5f3c', back: 'goat', art: 'auto0' },
  { paint: '#23212c', top: '#ffc21c', shirt: '#dfe4e8', skin: '#a86b45', back: 'aunty', art: 'auto1' },
  { paint: '#ffb81c', top: '#23212c', shirt: '#c9a25a', skin: '#8a5233', back: 'kids', art: 'auto2' },
  { paint: '#e8257a', top: '#fff0cf', shirt: '#4a7bd0', skin: '#b3764e', back: 'uncle', art: 'auto3' },
];
const arch = z => .4 + .2 * Math.sqrt(Math.max(0, 1 - ((z - .72) / .36) ** 2)); // the body lets the back wheels out
function drawAuto(q, fine) {
  const b = new Rig(AUTO), n = (a, c) => fine ? a : c;
  if (!fine) { // boxes and a few round things, in the same colours and places
    b.on('body').box(q.paint, 0, .7, .66, 1.3, .6, .86, PAINT).box(q.paint, 0, .46, -.1, 1.2, .14, 1).box(q.paint, 0, .68, -.76, 1, .62, .44, PAINT).box(q.top, 0, 1.8, .16, 1.38, .16, 1.9).box(q.top, 0, 1.42, 1.02, 1.3, .84, .1);
    for (const s of [-1, 1]) b.box(q.top, s * .6, 1.36, -.72, .06, .8, .06).box(q.top, s * .63, 1.36, .42, .06, .8, .08).box(RED, s * .5, .72, 1.1, .15, .1, .03); b.box('#7b2b2b', 0, 1.06, .74, 1.14, .42, .2).box('#fff', 0, .56, 1.1, .4, .12, .03).ball('#fff3b8', 0, .84, -1.02, .2, .2, .1, PAINT, { glow: 1 }, 6);
    b.on('man').box(q.shirt, 0, 1.12, -.02, .42, .5, .28).on('head').ball(q.skin, 0, 1.53, -.05, .28, .32, .28, MATT, {}, 7);
    for (const k of ['front', 'left', 'right']) { const [x, y, z] = AUTO[k]; b.on(k).add(new THREE.CylinderGeometry(.28, .28, .14, 9), DARK, MATT, [x, y, z, 0, 0, Math.PI / 2]); } return b;
  }
  b.on('body');
  // Front: a round nose, its rim, lamps and the wheel cover
  const nose = (u, v) => { const a = (u - .5) * Math.PI * 1.02, w = .56 + .05 * v, d = .42 - .16 * v * v; return [sin(a) * w, .4 + v * .66, -.6 - cos(a) ** .8 * d]; };
  b.skin(12, 4, (u, v) => { const p = nose(clamp(u, .001, .999), v); return p.map(x => x || 0); }, (u, v) => v < .1 ? DARK : q.paint, PAINT); b.tube([0, .25, .5, .75, 1].map(u => nose(clamp(u, .02, .98), 1).map((x, k) => x + (k == 1 ? .01 : 0))), .025, STEEL, METAL, 5, 12);
  b.lathe([[0, .05], [.09, .04], [.12, 0], [.1, -.05]], STEEL, METAL, [0, .82, -1, -Math.PI / 2, 0, 0], 12).disc('#fff', 0, .82, -1.056, .095, PAINT, [0, Math.PI, 0], { art: 'lamp', glow: 1 }, 12);
  for (const s of [-1, 1]) b.ball('#ff8a1c', s * .36, .84, -.9, .1, .1, .07, PAINT, {}, 7);
  for (const s of [-1, 1]) b.tube([[s * .5, 1.05, -.66], [s * .56, 1.4, -.67], [s * .57, 1.74, -.6]], .022, DARK, PAINT, 5, 4).tube([[s * .56, 1.32, -.68], [s * .7, 1.4, -.74]], .012, STEEL, METAL, 4).ball(STEEL, s * .73, 1.44, -.75, .13, .17, .04, METAL, {}, 8);
  b.tube([[-.55, 1.42, -.68], [.55, 1.42, -.68]], .012, DARK, PAINT, 4); b.box('#2f6f8f', 0, 1.68, -.655, 1.08, .13, .02, PAINT); // a dark strip on top of the windscreen
  // Floor, and the back with room for the wheels
  b.box(q.paint, 0, .45, -.12, 1.16, .12, 1.1, PAINT).box(DARK, 0, .515, -.12, 1.1, .02, 1.04);
  const side = u => { const t = u * 4; if (t < 1.4) return [-.65, .22 + t / 1.4 * .7]; if (t > 2.6) return [.65, .22 + (4 - t) / 1.4 * .7]; const a = (t - 1.4) / 1.2 * Math.PI; return [-.65 * (Math.abs(cos(a)) ** .35) * Math.sign(cos(a)), .92 + .17 * sin(a) ** .5]; };
  b.skin(24, 4, (u, v) => { const [x, z] = side(u), lo = Math.abs(x) > .5 ? arch(z) : .4; v = [0, .5, .86, .87, 1][Math.round(v * 4)]; return [x * (1 - .04 * v), lo + (1.02 - lo) * v, z]; }, (u, v) => v > .6 ? CREAM : q.paint, PAINT);
  b.skin(1, 1, (u, v) => [(u - .5) * 1.24, 1.01, .24 + v * .82], '#3a2a30'); for (const s of [-1, 1]) b.box(q.paint, s * .6, .72, .22, .1, .6, .04, PAINT);
  // Seats. The guests sit on the back one
  b.box('#7b2b2b', 0, .9, .66, 1.12, .12, .5, PAINT).box('#8d3434', 0, 1.14, .9, 1.12, .42, .1, PAINT).box('#7b2b2b', 0, .84, .06, .8, .12, .34, PAINT).box(DARK, 0, .68, .06, .5, .24, .28);
  // Canvas roof, open sides, a back with a window
  const roof = (u, v) => { const a = (u - .5) * 2, z = -.74 + v * 1.8, e = 1 - .06 * (2 * v - 1) ** 4, x = Math.sign(a) * Math.min(1, Math.abs(a) * 1.25) * .69; return [x * e, 1.93 - .1 * (Math.abs(x) / .69) ** 3 - Math.max(0, Math.abs(a) - .8) * 1.05 - .07 * (2 * v - 1) ** 4 + .012 * cos(v * TAU * 3), z]; };
  b.sheet(10, 8, (u, v) => roof(1 - u, v), (u, v) => Math.abs(u - .5) > .42 ? CREAM : q.top, MATT, { both: '#5a4634' });
  for (const s of [-1, 1]) b.tube([[s * .62, 1, .36], [s * .64, 1.4, .4], [s * .64, 1.76, .4]], .022, DARK, PAINT, 5, 4); for (let i = 0; i < 7; i++) for (const s of [-1, 1]) b.add(new THREE.OctahedronGeometry(.036), i % 2 ? RED : GOLD, MATT, [s * .69, 1.6, -.62 + i * .26]);
  const cut = (x0, x1, y0, y1) => b.box(q.top, (x0 + x1) / 2, (y0 + y1) / 2, 1.03, x1 - x0, y1 - y0, .04); cut(-.63, -.42, 1.02, 1.76); cut(.42, .63, 1.02, 1.76); cut(-.42, .42, 1.02, 1.3); cut(-.42, .42, 1.62, 1.8); b.tube([[-.42, 1.3, 1.055], [.42, 1.3, 1.055], [.42, 1.62, 1.055], [-.42, 1.62, 1.055], [-.42, 1.3, 1.055]].map(p => p), .014, STEEL, METAL, 4, 16);
  b.sheet(2, 1, (u, v) => [(u - .5) * .92, .5 + (1 - v) * .54, 1.1 + .012 * (1 - Math.abs(2 * u - 1))], CREAM, PAINT, { flip: true, art: [q.art, (u, v) => [u, v]] });
  // Lamps, number plate, bumper, exhaust
  for (const s of [-1, 1]) b.box('#5d0f12', s * .54, .74, 1.085, .13, .13, .05, PAINT); b.tube([[-.6, .4, 1.06], [-.4, .38, 1.15], [.4, .38, 1.15], [.6, .4, 1.06]], .026, STEEL, METAL, 5, 10).box(GOLD, 0, .4, 1.185, .36, .1, .012).box(DARK, 0, .4, 1.19, .26, .035, .012).tube([[.3, .3, .8], [.34, .28, 1.16]], .03, STEEL, METAL, 6);
  b.on('stop'); for (const s of [-1, 1]) b.box('#ff4a3a', s * .54, .74, 1.115, .11, .11, .012, PAINT); // shows only when the auto brakes
  for (const [k, s] of [['flapl', -1], ['flapr', 1]]) b.on(k).box(DARK, s * .6, .29, 1.06, .2, .26, .015).box(s < 0 ? RED : GOLD, s * .6, .2, 1.07, .12, .05, .012);
  b.on('charm'); for (let i = 0; i < 4; i++) b.add(new THREE.OctahedronGeometry(i == 3 ? .05 : .035), ['#ff8a1c', '#ffc21c', '#ff8a1c', '#e8257a'][i], MATT, [0, 1.67 - i * .06, -.62]);
  // Handlebar and wheel cover turn with the front wheel
  b.on('fork').tube([[-.3, 1.08, -.4], [0, 1.02, -.56], [.3, 1.08, -.4]], .02, STEEL, METAL, 5, 6).tube([[0, 1.02, -.56], [0, .55, -.9]], .03, DARK, PAINT, 5); b.skin(6, 3, (u, v) => { const a = -.5 + u * 3.1, r = .335 - .03 * (2 * v - 1) ** 2; return [(v - .5) * .24, .28 + sin(a) * r, -1.02 + cos(a) * r]; }, q.paint, PAINT);
  for (const k of ['front', 'left', 'right']) { // rubber, a painted rim and nuts, so you can see it turn
    const [x, y, z] = AUTO[k], s = k == 'left' ? -1 : 1, turn = [x, y, z, 0, 0, Math.PI / 2]; b.on(k).lathe([[.19, -.07], [.26, -.075], [.28, -.03], [.28, .03], [.26, .075], [.19, .07]], '#1d1b23', MATT, turn, 12);
    for (const o of k == 'front' ? [-1, 1] : [s]) { b.disc(q.paint == '#ffb81c' ? '#23212c' : GOLD, x + o * .055, y, z, .2, PAINT, [0, o * Math.PI / 2, 0], {}, 12).ball(STEEL, x + o * .06, y, z, .05, .11, .11, METAL, {}, 5); for (let i = 0; i < 4; i++) b.box(DARK, x + o * .06, y + sin(i * TAU / 4) * .13, z + cos(i * TAU / 4) * .13, .012, .06, .06); }
  }
  // Driver: shirt, arms to the handlebar, moustache, a towel on the shoulder
  b.on('man').skin(10, 5, (u, v) => { const a = u * TAU, w = [.2, .23, .22, .23, .17, .07][Math.round(v * 5)]; return [cos(a) * w, .86 + v * .5, -.02 + sin(a) * w * .68]; }, q.shirt).tube([[-.21, 1.26, -.06], [-.3, 1.08, -.22], [-.28, 1.09, -.42]], .055, q.shirt, MATT, 6, 6).ball(q.skin, -.28, 1.1, -.42, .1, .09, .1, MATT, {}, 6).box('#e8453a', -.13, 1.32, -.02, .12, .035, .36).box('#fff', -.13, 1.33, -.02, .035, .035, .365);
  for (const s of [-1, 1]) b.tube([[s * .1, .92, -.06], [s * .14, .92, -.36], [s * .14, .55, -.44]], .07, '#6b5a4a', MATT, 6, 6); b.on('wave').tube([[.21, 1.26, -.06], [.3, 1.08, -.22], [.28, 1.09, -.42]], .055, q.shirt, MATT, 6, 6).ball(q.skin, .28, 1.1, -.42, .1, .09, .1, MATT, {}, 6);
  face(b.on('head'), 0, 1.53, -.05, q.skin, { mo: true });
  const [gx, gy, gz] = [0, 1.36, .62]; // guests, up to where the window shows them from behind
  const sit = (x, c, h = 0) => b.skin(9, 4, (u, v) => { const a = u * TAU, w = [.21, .22, .2, .17, .06][Math.round(v * 4)]; return [x + cos(a) * w, .92 + v * (.4 + h), gz + sin(a) * w * .7]; }, c);
  if (q.back == 'aunty') { sit(-.22, '#7a3fb0'); face(b.on('guest'), -.22, gy + .1, gz, '#b3764e', { bun: true }); b.on('guest2').box('#ffc21c', .26, 1.08, gz, .34, .24, .3).ball('#4aa33a', .2, 1.24, gz, .2, .16, .2, MATT, {}, 7).ball('#e8251a', .33, 1.23, gz - .04, .14, .14, .14, MATT, {}, 7); }
  else if (q.back == 'kids') { b.on('guest'); sit(-.24, '#fff', -.08); face(b, -.24, gy + .02, gz, '#9a5f3c', { small: true }); b.on('guest2'); sit(.24, '#fff', -.08); face(b, .24, gy + .02, gz, '#c08a5e', { small: true, bun: true }); }
  else if (q.back == 'uncle') { sit(.1, '#fff6dc', .02); face(b.on('guest'), .1, gy + .12, gz, '#8a5233', { mo: true, bald: true }); }
  else { b.on('body').limb([[-gz - .3, 1.02, .02, .02], [-gz - .25, 1.04, .15, .13], [-gz + .1, 1.08, .16, .15], [-gz + .28, 1.12, .02, .02]], 8, '#fbf4e4'); goatHead(b.on('guest'), 0, 1.44, gz + .1, '#fbf4e4', '#8a5a3c'); } // a goat, looking out of the back window
  return b;
}
function face(b, x, y, z, skin, { mo, bun, bald, small } = {}) { // looks to -z
  const k = small ? .86 : 1, at = (a, c, e) => [x + a * k, y + c * k, z + e * k], ball = (c, a, d, e, w, h, l, look = MATT, n = 5) => b.ball(c, ...at(a, d, e), w * k, h * k, l * k, look, {}, n);
  ball(skin, 0, 0, 0, .27, .32, .28, MATT, 9); ball(skin, 0, -.02, -.15, .06, .08, .07, MATT, 5); for (const s of [-1, 1]) { ball('#fff', s * .06, .03, -.12, .065, .065, .04, PAINT); ball('#17131c', s * .06, .03, -.137, .034, .04, .03, PAINT, 4); ball(skin, s * .14, 0, .01, .04, .08, .06, MATT, 4); }
  if (bald) for (const s of [-1, 1]) ball('#d9d5cf', s * .11, .03, .05, .1, .14, .18); else ball('#1f1722', 0, .06, .035, .295, .28, .27, MATT, 8); if (bun) { ball('#1f1722', 0, .06, .18, .15, .15, .12); ball('#ff8a1c', 0, .13, .2, .11, .05, .08); } if (mo) b.box(bald ? '#d9d5cf' : '#1f1722', ...at(0, -.065, -.138), .13, .03, .03);
}

/* ---------- Cow: a bored one with a hump, painted horns and marigolds ---------- */
const COW = { trunk: [0, 1.05, 0], neck: [-.56, 1.2, 0, 'trunk'], head: [-.9, 1.47, 0, 'neck'], jaw: [-1, 1.38, 0, 'head'], ear_l: [-.92, 1.53, .13, 'head'], ear_r: [-.92, 1.53, -.13, 'head'], tail1: [.76, 1.24, 0, 'trunk'], tail2: [.86, .98, 0, 'tail1'], tail3: [.88, .68, 0, 'tail2'] };
for (const [k, f] of [['f', .48], ['b', -.56]]) for (const [s, z] of [['l', .19], ['r', -.19]]) { COW['leg_' + k + s] = [-f, .86, z, 'trunk']; COW['shin_' + k + s] = [-f, .44, z, 'leg_' + k + s]; }
function drawCow(tone, fine) {
  const b = new Rig(COW), w = tone ? '#c98b56' : '#fbf4e4', low = tone ? '#6b4030' : '#e9dcc6', patch = '#a8714a', N = fine ? 14 : 6, S = fine ? 7 : 4;
  const spots = [[-.35, 1.22, .3, .3], [.3, 1.1, -.32, .34], [.55, 1.3, .16, .22], [-.1, .95, -.33, .2], [.1, 1.35, .1, .2]], hide = (u, v, q) => tone ? (q.y < .82 ? '#e2b27f' : w) : spots.some(([x, y, z, r]) => Math.hypot(q.x - x, q.y - y, q.z - z) < r) ? patch : w;
  const thin = r => fine ? r : r.filter((_, i) => i % 2 == 0 || i == r.length - 1);
  b.on('trunk').limb(thin([[-.8, 1.1, .02, .02], [-.78, 1.11, .16, .17], [-.68, 1.11, .27, .29], [-.42, 1.06, .32, .34], [-.05, 1.0, .36, .375], [.14, 1.01, .35, .365, 0, .02], [.26, 1.03, .335, .36, 0, .13], [.37, 1.05, .31, .345, 0, .2], [.48, 1.07, .275, .325, 0, .15], [.58, 1.1, .23, .285, 0, .03], [.68, 1.14, .16, .22], [.74, 1.16, .02, .03]]), N, hide);
  b.on('neck').limb(thin([[.44, 1.13, .2, .24], [.62, 1.2, .185, .22], [.78, 1.33, .145, .165], [.92, 1.45, .115, .125], [.97, 1.5, .02, .02]]), fine ? 10 : 6, w);
  if (fine) { b.skin(6, 5, (u, v) => { const t = u, z = (v < .5 ? v : 1 - v) * 0 + (v - .5) * .07; return [-.42 - t * .44, 1.02 + t * .3 - sin(v * Math.PI) * .2 * sin(clamp(t * 1.1, 0, 1) * Math.PI) - .03, z]; }, w); // loose skin under the neck
    for (let i = 0; i < 15; i++) { const a = i / 15 * TAU, r = .225; b.add(new THREE.IcosahedronGeometry(.05, 0), i % 3 ? '#ff8a1c' : '#ffc21c', MATT, [-.68 + cos(a) * r * .62, 1.24 + cos(a) * r * .95, sin(a) * r * .92]); }
    b.lathe([[0, .06], [.04, .05], [.055, -.01], [.07, -.05], [0, -.05]], GOLD, METAL, [-.84, .96, 0], 8); } else b.lathe([[.2, -.05], [.25, 0], [.2, .05]], '#ff8a1c', MATT, [-.68, 1.24, 0, 0, 0, 1], 8);
  // Head: wide forehead, soft pink nose, half closed eyes
  b.on('head').limb(thin([[.84, 1.53, .02, .02], [.87, 1.53, .12, .12], [.95, 1.5, .16, .155], [1.05, 1.44, .14, .14], [1.14, 1.38, .115, .115], [1.2, 1.345, .118, .108]]), fine ? 10 : 6, w).limb(thin([[1.18, 1.36, .115, .1], [1.24, 1.325, .13, .11], [1.3, 1.29, .105, .085], [1.325, 1.275, .02, .02]]), fine ? 10 : 6, '#e9b9a2', PAINT * .5);
  for (const s of [-1, 1]) {
    if (fine) { b.ball('#fff', -1.04, 1.5, s * .115, .1, .09, .06, PAINT, {}, 8).ball('#17131c', -1.06, 1.495, s * .135, .06, .07, .04, PAINT, {}, 7).ball(tone ? '#a86d3f' : '#e4d7bd', -1.035, 1.53, s * .118, .125, .07, .08, MATT, {}, 8).ball('#5b2f2a', -1.312, 1.315, s * .055, .03, .04, .04, MATT, {}, 5);
      const horn = s < 0 ? '#e8257a' : '#2d7fd0', p = [[-.9, 1.6, .07], [-.88, 1.69, .15], [-.9, 1.79, .17], [-.96, 1.88, .13]]; for (let i = 0; i < 3; i++) b.add(new THREE.CylinderGeometry([.034, .026, .006][i], [.04, .034, .026][i], Math.hypot(...p[i].map((v, k) => v - p[i + 1][k])) + .01, 7), i == 1 ? GOLD : horn, PAINT, place(p[i], p[i + 1], s)); }
    else b.add(new THREE.ConeGeometry(.045, .3, 4), s < 0 ? '#e8257a' : '#2d7fd0', PAINT, [-.9, 1.74, s * .12, s * .3, 0, 0]);
    b.on(s > 0 ? 'ear_l' : 'ear_r').ball(w, -.9, 1.53, s * .27, .13, .06, .3, MATT, {}, fine ? 7 : 4); if (fine) b.ball('#e9b9a2', -.93, 1.522, s * .27, .1, .045, .22, MATT, {}, 6); b.on('head');
  }
  if (fine) b.ball('#e8251a', -1.055, 1.565, 0, .05, .07, .06, MATT, {}, 6).on('jaw').limb([[1.0, 1.36, .02, .02], [1.06, 1.32, .08, .05], [1.18, 1.245, .09, .045], [1.25, 1.215, .075, .035], [1.28, 1.215, .01, .01]], 8, '#e9b9a2');
  for (const k of ['f', 'b']) for (const s of ['l', 'r']) { // thigh, knee, shin and hoof
    const [x, , z] = COW['leg_' + k + s], f = -x, back = k == 'b' ? 1 : 0; b.on('leg_' + k + s).limb(thin([[f - .02, 1.12, .03, .05], [f - .02 * back, 1.0, .1, .16 + .03 * back], [f, .8, .1, .13 + .03 * back], [f - .01, .6, .075, .085], [f - .02 * back, .44, .066, .07], [f - .02 * back, .4, .02, .02]]), S, w, MATT, z);
    b.on('shin_' + k + s).limb(thin([[f - .02 * back, .48, .03, .03], [f - .02 * back, .44, .068, .072], [f - .01 * back, .3, .048, .052], [f, .15, .05, .055], [f + .01, .1, .062, .066]]), S, low, MATT, z).limb([[f + .01, .11, .066, .07], [f + .03, .005, .08, .095], [f + .03, 0, .01, .01]], S, '#43302c', PAINT * .6, z);
  }
  b.on('tail1').limb([[-.72, 1.28, .03, .03], [-.8, 1.22, .03, .03], [-.86, .98, .024, .024]], fine ? 5 : 3, w).on('tail2').limb([[-.86, 1, .024, .024], [-.88, .68, .018, .018]], fine ? 5 : 3, w).on('tail3').limb([[-.88, .72, .016, .016], [-.885, .64, .05, .05], [-.88, .5, .055, .055], [-.87, .36, .01, .01]], fine ? 6 : 3, tone ? '#3a2620' : '#8a5a3c');
  return b;
}
const UP = new THREE.Vector3(0, 1, 0), DIR = new THREE.Vector3(), Q = new THREE.Quaternion(), EU = new THREE.Euler();
function place(a, c, s) { DIR.set(c[0] - a[0], c[1] - a[1], (c[2] - a[2]) * s).normalize(); EU.setFromQuaternion(Q.setFromUnitVectors(UP, DIR)); return [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2 * s, EU.x, EU.y, EU.z]; }

/* ---------- Goat: long floppy ears, a beard, and in winter somebody's old sweater ---------- */
const GOAT = { trunk: [0, .56, 0], neck: [-.26, .66, 0, 'trunk'], head: [-.42, .88, 0, 'neck'], ear_l: [-.42, .93, .07, 'head'], ear_r: [-.42, .93, -.07, 'head'], tail: [.37, .68, 0, 'trunk'] };
for (const [k, f] of [['f', .22], ['b', -.27]]) for (const [s, z] of [['l', .095], ['r', -.095]]) { GOAT['leg_' + k + s] = [-f, .48, z, 'trunk']; GOAT['shin_' + k + s] = [-f, .24, z, 'leg_' + k + s]; }
const GOATS = [{ coat: '#5a4034', belt: '#f4ead6' }, { coat: '#f4ead6', belt: '#8a5a3c' }, { coat: '#2e2830', belt: '#2e2830', knit: ['#e8251a', '#fff0cf'] }];
function drawGoat(q, fine) {
  const b = new Rig(GOAT), S = fine ? 6 : 3, thin = r => fine ? r : r.filter((_, i) => i % 2 == 0 || i == r.length - 1), hide = (u, v, p) => p.x < .2 && p.x > -.06 ? q.belt : q.coat;
  b.on('trunk').limb(thin([[-.38, .6, .01, .01], [-.37, .61, .09, .1], [-.3, .6, .135, .15], [-.1, .57, .155, .18], [.1, .58, .15, .175], [.24, .61, .125, .15], [.33, .64, .08, .1], [.36, .65, .01, .01]]), fine ? 11 : 6, hide);
  if (q.knit) { const e = .018; for (let i = 0; i < (fine ? 6 : 3); i++) { const w = fine ? .075 : .15, x0 = -.2 + i * w; b.limb([[x0, .578, .158 + e, .183 + e], [x0 + w, .582, .154 + e, .183 + e]], fine ? 11 : 6, q.knit[i % 2]); } }
  b.on('neck').limb(thin([[.16, .62, .1, .12], [.28, .7, .08, .095], [.37, .82, .058, .068], [.43, .9, .05, .055], [.45, .92, .01, .01]]), fine ? 8 : 5, q.coat);
  goatHead(b.on('head'), -.42, .92, 0, q.coat, q.belt == q.coat ? '#f4ead6' : q.belt, fine, true);
  b.on('tail').limb([[-.35, .67, .035, .02], [-.42, .75, .04, .022], [-.45, .82, .008, .008]], S, q.belt);
  for (const k of ['f', 'b']) for (const s of ['l', 'r']) { const [x, , z] = GOAT['leg_' + k + s], f = -x, t = k == 'b' ? .02 : 0; b.on('leg_' + k + s).limb(thin([[f, .64, .02, .03], [f, .56, .05, .075 + t], [f, .42, .045, .055 + t], [f, .24, .03, .032], [f, .22, .01, .01]]), S, q.coat, MATT, z).on('shin_' + k + s).limb(thin([[f, .26, .02, .02], [f, .23, .03, .032], [f, .09, .024, .026], [f, .06, .03, .032]]), S, q.coat == '#f4ead6' ? '#d9c8ac' : q.coat, MATT, z).limb([[f, .065, .032, .034], [f + .01, 0, .036, .042]], S, '#1d1820', MATT, z); }
  return b;
}
function goatHead(b, x, y, z, coat, ear, fine = true, bones = false) { // for a goat facing -x, or the one in the auto that looks to +z
  const turn = !bones, P = b.p.length / 3, n = fine ? 8 : 5; const fx = -x;
  b.limb([[fx - .05, y + .02, .01, .01], [fx - .03, y + .02, .055, .055], [fx + .04, y + .01, .065, .07], [fx + .13, y - .05, .045, .052], [fx + .19, y - .1, .04, .042], [fx + .215, y - .12, .01, .01]].filter((_, i) => fine || i != 1), n, coat, MATT, z);
  if (fine) b.limb([[fx + .1, y - .1, .012, .02], [fx + .12, y - .15, .02, .022], [fx + .11, y - .24, .004, .004]], 5, ear, MATT, z);
  for (const s of [-1, 1]) {
    if (fine) b.ball('#ffd35c', x - .055, y + .035, z + s * .056, .045, .045, .03, PAINT, {}, 6).box('#17131c', x - .058, y + .035, z + s * .072, .03, .012, .006); b.add(new THREE.ConeGeometry(.022, .2, fine ? 6 : 3), '#d8c6a0', MATT, [x + .06, y + .12, z + s * .04, s * .25, 0, -.75]);
    if (bones) b.on(s > 0 ? 'ear_l' : 'ear_r'); b.ball(ear, x + .005, y - .06, z + s * .085, .055, .2, .03, MATT, {}, fine ? 7 : 4); if (bones) b.on('head');
  }
  if (turn) for (let i = P; i < b.p.length / 3; i++) { const dx = b.p[i * 3] - x, dz = b.p[i * 3 + 2] - z, nx = b.n[i * 3], nz = b.n[i * 3 + 2]; b.p[i * 3] = x + dz; b.p[i * 3 + 2] = z - dx; b.n[i * 3] = nz; b.n[i * 3 + 2] = -nx; } // from -x round to +z
}

/* ---------- One of each kind, drawn once ---------- */
const KINDS = { cow: [0, 1].map(t => ({ draw: f => drawCow(t, f) })), goat: GOATS.map(q => ({ draw: f => drawGoat(q, f) })), auto: AUTOS.map(q => ({ draw: f => drawAuto(q, f) })) };
export function makeTraffic(kind, i) { const l = KINDS[kind], m = grow(l[i % l.length], { cow: 1.6, goat: .85, auto: 1.7 }[kind], { cow: 1, goat: .6, auto: 1 }[kind]); m.seed = i * 1.7; return m; }

/* ---------- Movement. o: the thing on the street, t: the clock, see: where the scooter is ---------- */
const swing = (t, seed, every, long) => { const k = (t + seed * 7.3) % every; return k < long ? sin(k / long * Math.PI) : 0; }; // now and then, something short
function look(o, see, reach) { const dx = see.x - o.x, dz = see.z - o.z, d = Math.hypot(dx, dz); return d < reach && d > .1 ? [turnTo(o.face ?? o.h, Math.atan2(dx, -dz)), d] : null; }
const LIVE = {
  auto(o, b, t, dt, see) {
    const v = o.v || 0, was = o.lastV ?? v, turned = turnTo(o.lastH ?? o.h, o.h), push = dt > 0 ? clamp((v - was) / dt, -9, 5) : 0; o.lastV = v; o.lastH = o.h;
    o.roll = (o.roll || 0) + v * dt / .28; for (const k of ['front', 'left', 'right']) b[k].rotation.x = -o.roll;
    o.bend = ease(o.bend || 0, dt > 0 ? clamp(turned / dt * 1.4 / Math.max(2, v), -.6, .6) : 0, 9, dt); b.fork.rotation.y = -o.bend; b.front.rotation.order = 'YXZ'; b.front.rotation.y = -o.bend;
    o.dip = ease(o.dip || 0, push, 7, dt); const m = Math.min(1, v / 3), shake = .35 + m; // an engine that shakes everything
    b.body.rotation.set(o.dip * .009 + sin(t * 9 + o.i) * .006 * m, 0, o.bend * .16 * m + sin(t * 6.1 + o.i * 2) * .012 * m); b.body.position.y = b.body.home.y + Math.abs(sin(t * 13 + o.i)) * .014 * shake;
    b.stop.scale.setScalar(o.dip < -.7 || v < .3 ? 1 : .001); b.charm.rotation.set(-o.dip * .07 + sin(t * 4 + o.i) * .12 * m, 0, sin(t * 3.3 + o.i) * .2 * m + o.bend); for (const k of ['flapl', 'flapr']) b[k].rotation.x = -.35 * m - Math.abs(sin(t * 15 + o.i)) * .14 * m;
    const s = look(o, see, 13), angry = o.v < .4 && s && s[1] < 9; // you are in the way: he looks at you and waves his hand
    o.gaze = ease(o.gaze || 0, s ? clamp(s[0], -1.25, 1.25) : sin(t * .4 + o.i * 2) * .25, 6, dt); o.mad = ease(o.mad || 0, angry ? 1 : 0, 6, dt); b.head.rotation.set(sin(t * 8 + o.i) * .02 * m, -o.gaze, 0); b.man.rotation.z = sin(t * 5 + o.i) * .015 * m + o.mad * .05;
    b.wave.rotation.set(o.mad * (1.5 + sin(t * 9) * .4), 0, o.mad * .35);
    for (const [k, q] of [['guest', 1], ['guest2', -1]]) b[k].rotation.set(o.dip * .02 + sin(t * 7 + o.i + q) * .015 * m, sin(t * .7 + o.i + q) * .3, sin(t * 5 + q) * .02 * m + o.bend * .3);
  },
  cow(o, b, t, dt, see) {
    const q = o.m.seed, s = look(o, see, 19); let to = sin(t * .23 + q) * .5, up = -.35 - .25 * sin(t * .17 + q); // slowly looks about, until you come
    if (s) { to = clamp(turnTo(0, s[0] + Math.PI / 2), -1.5, 1.5); up = 0; } o.gaze = ease(o.gaze || 0, to, 2.2, dt); o.nod = ease(o.nod || 0, up, 1.6, dt);
    b.neck.rotation.set(0, -o.gaze * .5, -o.nod * .5); b.head.rotation.set(o.gaze * .08, -o.gaze * .55, -o.nod * .4); b.jaw.rotation.set(0, sin(t * 4.4 + q) * .14, .02 + .035 * sin(t * 4.4 + q + 1)); // always chewing
    b.trunk.scale.set(1, 1, 1 + sin(t * 1.4 + q) * .012); const flick = swing(t, q, 3.1, .35), f2 = swing(t, q + 1, 4.3, .4); b.ear_l.rotation.set(.25 + flick * .7 * sin(t * 40), 0, 0); b.ear_r.rotation.set(-.25 - f2 * .7 * sin(t * 40), 0, 0);
    const slap = swing(t, q, 5.7, 1.1), w = sin(t * 1.5 + q) * .16 + slap * sin(t * 7) * .9; b.tail1.rotation.set(w * .6, 0, .06 + slap * .2); b.tail2.rotation.set(sin(t * 1.5 + q - .6) * .2 + slap * sin(t * 7 - .7) * .8, 0, 0); b.tail3.rotation.set(sin(t * 1.5 + q - 1.2) * .25 + slap * sin(t * 7 - 1.4), 0, 0);
    const stamp = swing(t, q, 8.9, .9); b.leg_bl.rotation.z = -stamp * .28; b.shin_bl.rotation.z = stamp * .75; b.leg_fr.rotation.z = -swing(t, q + 2, 11.3, .8) * .3; b.shin_fr.rotation.z = swing(t, q + 2, 11.3, .8) * .8; // a fly on the leg
  },
  goat(o, b, t, dt, see) {
    const q = o.m.seed, v = dt > 0 ? Math.abs(o.moving || 0) * 60 : 0, run = o.scared > 0 && v > .1; o.stride = (o.stride || 0) + v * dt * (run ? 3.4 : 7.5); o.go01 = ease(o.go01 || 0, v > .1 ? 1 : 0, 10, dt); o.rush = ease(o.rush || 0, run ? 1 : 0, 9, dt); const a = o.stride, g = o.go01, r = o.rush;
    for (const [k, walk, leap] of [['fl', 0, 0], ['br', .3, 2.6], ['fr', Math.PI, .4], ['bl', Math.PI + .3, 3]]) { const p = a + walk * (1 - r) + leap * r, w = g * (.5 + .4 * r); b['leg_' + k].rotation.z = -sin(p) * w; b['shin_' + k].rotation.z = Math.max(0, cos(p)) * w * 1.3; }
    b.trunk.position.y = b.trunk.home.y + g * (Math.abs(sin(a)) * .02 * (1 - r) + Math.max(0, sin(a + .6)) * .17 * r); b.trunk.rotation.z = sin(a + .2) * .2 * r * g; // little jumps when it runs
    const s = look(o, see, 12), eat = (1 - g) * (s ? 0 : clamp(sin(t * .5 + q) * 3, 0, 1)); o.gaze = ease(o.gaze || 0, s && g < .5 ? clamp(turnTo(0, s[0] + Math.PI / 2), -1.3, 1.3) : 0, 5, dt); o.eat = ease(o.eat || 0, eat, 4, dt);
    b.neck.rotation.set(0, -o.gaze * .5, o.eat * 1.25 + sin(a * 2) * .06 * g + .25 * r); b.head.rotation.set(sin(t * .9 + q) * .1 * (1 - g), -o.gaze * .5, -o.eat * .35 + sin(t * 9) * .05 * o.eat - .2 * r);
    const flop = sin(a * 2 - 1) * .3 * g + r * .5; b.ear_l.rotation.set(-.18 - flop - swing(t, q, 2.9, .3) * .8, 0, 0); b.ear_r.rotation.set(.18 + flop + swing(t, q + 1, 3.7, .3) * .8, 0, 0); b.tail.rotation.x = sin(t * 22) * .5 * Math.max(swing(t, q, 2.3, .7), r);
  },
};
export function live(o, dt, t, see, d) { o.m.close(d < FINE); LIVE[o.k](o, o.m.bone, t, dt, see); }
