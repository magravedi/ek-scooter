/* What a crash looks like: how each delivery breaks, crumbs, splats on the road, dust clouds, dizzy stars and what lands on whose head.
   Only for show. The bodies themselves (friends, scooter, big pieces) are moved by tumble() in game.js. */
import * as THREE from 'three';
import { Build, clamp, ease } from './kit.js';
import { CARGO } from './things.js';

const rnd = a => (Math.random() * 2 - 1) * a, any = a => a[Math.random() * a.length | 0], TAU = Math.PI * 2, V = () => new THREE.Vector3();
const ring = (n, f) => { for (let i = 0; i < n; i++) f(Math.cos(i / n * TAU), Math.sin(i / n * TAU), i); };

/* ---------- Big pieces. Each one is drawn around its own middle ---------- */
const PIECES = {
  handi(b) { // the clay pot without its lid, still half full
    const clay = '#b9602c', dark = '#96481f'; b.lathe(clay, [[0, -.17], [.13, -.17], [.22, -.13], [.285, -.05], [.3, .02], [.27, .095, dark], [.215, .13], [.205, .15], [.235, .175], [.2, .18], [.18, .15, dark], [.16, .11, dark]], 20);
    ring(14, (x, z, i) => b.put('gem', i % 2 ? '#fff0cf' : '#ffc21c', x * .296, .04, z * .296, .04, .04, .04)); b.put('bead', '#ffd35c', 0, .1, 0, .37, .1, .37);
  },
  cloth(b) { b.lathe('#d3202f', [[.27, -.07], [.262, -.04], [.2, 0], [.12, .03], [.05, .045], [.035, .06], [.06, .09], [0, .1]], 24, 0, 0, 0, .06, 7); },
  box(b) { b.box('#e9c793', 0, 0, 0, .52, .082, .52).box('#d8342a', 0, 0, 0, .524, .026, .524).box('#fff6dc', 0, .042, 0, .5, .004, .5).put('disc', '#d8342a', 0, .046, 0, .3, .004, .3); },
  pizza(b) { b.put('disc', '#c98139', 0, 0, 0, .46, .035, .46).put('disc', '#ffd35c', 0, .012, 0, .4, .03, .4); ring(6, (x, z) => b.put('disc', '#d8342a', x * .13, .03, z * .13, .085, .012, .085)); ring(5, (x, z) => b.put('gem', '#3f9142', x * .07, .035, z * .07, .05, .025, .035)); },
  tin(b) { const s = '#c3ccd3', hi = '#eef3f6', lo = '#8e9aa4'; b.lathe(s, [[0, -.08], [.17, -.08, lo], [.18, -.06], [.18, -.02, hi], [.18, .05, s], [.188, .06, hi], [.188, .078, lo], [.165, .08, hi], [.16, -.03, lo], [0, -.03, '#f2b233']], 20).lathe('#e8257a', [[.1815, 0], [.1815, .018]], 20); },
  frame(b) { const lo = '#8e9aa4'; for (const s of [-1, 1]) b.box(lo, s * .195, 0, 0, .016, .74, .045).box(lo, s * .1, .395, 0, .2, .016, .04, 0, 0, -s * .3); b.box('#7a1f6b', 0, .42, 0, .13, .035, .05); },
  tray(b) { b.box('#a49bbb', 0, 0, 0, .54, .04, .54); for (let u = 0; u < 5; u++) for (let v = 0; v < 5; v++) if ((u * 2 + v) % 3) b.put('gem', '#8f86a8', (u - 2) * .1, .03, (v - 2) * .1, .06, .06, .06); },
  tier(b) { b.lathe('#ff9cc6', [[0, -.1], [.225, -.1], [.235, -.07], [.235, .07], [.215, .1, '#fff6e6'], [0, .1]], 24); ring(11, (x, z, i) => b.put('bead', '#fff6e6', x * .228, .07 - i % 3 * .03, z * .228, .065, .1 + i % 3 * .05, .04, 0, -i / 11 * TAU + Math.PI / 2)); },
  top(b) { b.lathe('#fff6e6', [[0, -.085], [.14, -.085], [.15, -.06], [.15, .065], [.135, .085, '#ff9cc6'], [0, .085]], 20); ring(3, (x, z, i) => b.put('cyl', ['#3fb1cf', '#ffc21c', '#4aa33a'][i], x * .075, .14, z * .075, .022, .13, .022, z * .25, 0, -x * .25).put('bead', '#ff8a1c', x * .09, .215, z * .09, .035, .06, .035)); b.put('bead', '#d8142f', 0, .11, 0, .06, .06, .06); },
  fish(b) {
    b.put('ball', '#ff7a14', 0, 0, 0, .34, .24, .17).put('ball', '#fff0cf', .04, -.05, 0, .2, .13, .15); for (const s of [-1, 1]) b.put('bead', '#ff9a2e', -.22, s * .06, 0, .2, .1, .035, 0, 0, -s * .7).put('bead', '#fff', .11, .035, s * .065, .075, .075, .04).put('bead', '#1b1020', .118, .035, s * .082, .038, .042, .024);
    b.put('bead', '#ff9a2e', 0, .13, 0, .17, .1, .03).put('bead', '#7a1f1f', .172, -.02, 0, .03, .05, .045);
  },
  egg(b) { b.put('disc', '#fffdf6', 0, 0, 0, .4, .03, .34).put('disc', '#fffdf6', .1, -.012, .11, .24, .03, .2).put('disc', '#fffdf6', -.12, -.012, -.08, .2, .03, .24).put('bead', '#ffb300', .01, .03, 0, .17, .1, .17); }, // fried, for a helmet
  floor(b) { b.lathe('#fff6e6', [[0, -.11], [.245, -.11], [.255, -.08], [.255, .08], [.235, .11, '#ff9cc6'], [0, .11]], 22); ring(10, (x, z, i) => b.put('gem', i % 2 ? '#ff8a1c' : '#ffc21c', x * .255, -.08, z * .255, .06, .055, .06)); },
  couple(b) { b.lathe('#fff6e6', [[0, -.09], [.115, -.09], [.12, .06], [.1, .08, '#ff9cc6'], [0, .08]], 18); for (const [x, c, h] of [[-.042, '#d11a3f', '#ffc21c'], [.042, '#fff0cf', '#d3202f']]) b.put('cone', c, x, .14, 0, .085, .12, .085).put('bead', '#9a5f3c', x, .215, 0, .055, .055, .055).put('bead', h, x, .24, .006, .062, .034, .062); },
  telly(b) { const w = '#8a5a2c', e = '#e9e0cb'; for (const s of [-1, 1]) b.box(w, s * .27, 0, 0, .04, .4, .3).box(w, 0, s * .19, 0, .58, .04, .3).box(e, s * .235, 0, -.14, .03, .36, .03).box(e, 0, s * .16, -.14, .48, .03, .03).box('#c9d2d8', s * .09, .31, 0, .012, .24, .012, 0, 0, -s * .85).put('bead', '#e8251a', s * .18, .39, 0, .03, .03, .03); }, // no screen left, so a face can look out
  tube(b) { b.box('#17324a', 0, 0, 0, .34, .26, .05).put('cone', '#4a4a58', 0, 0, .12, .28, .22, .24, Math.PI / 2); },
  kulfi(b) { b.put('cone', '#fff0cf', 0, 0, 0, .13, .26, .13, Math.PI).put('bead', '#a8d86a', 0, .12, 0, .12, .05, .12).put('cyl', '#d9a860', 0, .19, 0, .02, .12, .02); },
  jug(b) { const s = '#c3ccd3', hi = '#eef3f6'; b.lathe(s, [[0, -.18], [.07, -.18], [.105, -.13, hi], [.115, -.04], [.09, .08, hi], [.07, .13], [.095, .19, hi], [.07, .18], [.05, .1], [0, .05, '#fff3cf']], 18).lathe('#e8257a', [[.1165, -.06], [.1165, -.01]], 18); },
  glass(b) { b.lathe('#eef3f6', [[0, -.075], [.034, -.075], [.047, .075], [.038, .07], [0, .02, '#fff3cf']], 10); },
  thali(b) { b.lathe('#ffc21c', [[0, -.02], [.26, -.02], [.29, .02], [.27, .015], [0, 0]], 24); ring(12, (x, z, i) => b.put('gem', i % 2 ? '#ff8a1c' : '#ffc21c', x * .26, .02, z * .26, .06, .05, .06)); },
  modak(b) { b.lathe('#fff6e6', [[0, -.07], [.03, -.07], [.08, -.035], [.082, 0, '#fff0d4'], [.05, .045], [.016, .08, '#ffe2b0'], [0, .1, '#ffd08a']], 12, 0, 0, 0, .07, 6); },
  sweets(b) { b.box('#d11a3f', 0, 0, 0, .48, .12, .48).box('#ffc21c', 0, .054, 0, .494, .026, .494).box('#ffc21c', 0, 0, 0, .05, .124, .492).box('#ffc21c', 0, 0, 0, .492, .124, .05); },
  laddoo(b) { b.put('ball', '#ffab2e', 0, 0, 0, .15, .15, .15).put('gem', '#5cb84a', 0, .075, 0, .035, .02, .035); },
  safa(b, n) { const [c, d] = [['#e8257a', '#ffc21c'], ['#ffc21c', '#e8257a'], ['#1f8a4c', '#ffd84a'], ['#ff7a14', '#fff6e6']][n % 4]; b.lathe(c, [[.15, -.07], [.225, -.04], [.24, 0, d], [.215, .042], [.12, .065], [0, .07]], 20, 0, 0, 0, .035, 7).put('gem', '#ffc21c', 0, .06, -.2, .08, .13, .05); },
  cream(b) { b.put('bead', '#fff6e6', 0, 0, 0, .2, .13, .08).put('bead', '#ff9cc6', .07, .05, .01, .11, .09, .07).put('bead', '#fff6e6', -.08, -.05, .01, .1, .12, .07).put('bead', '#d8142f', .01, .03, -.045, .045, .045, .045); },
};
const glass = new THREE.MeshPhongMaterial({ color: '#d5f4ff', transparent: true, opacity: .34, shininess: 120, specular: '#ffffff', depthWrite: false, side: THREE.DoubleSide });
const store = {};
function piece(name, n = 0) { // made once, then used again
  return store[name + n] ||= (() => {
    const g = new THREE.Group(), b = new Build({ smooth: true });
    if (name == 'bowl') { const m = b.lathe('#ffffff', [[.1, -.24], [.21, -.21], [.268, -.12], [.28, -.03], [.27, .08], [.235, .16], [.195, .21], [.22, .25]], 22).mesh(false, glass); m.receiveShadow = false; g.add(m, new Build({ smooth: true }).lathe('#eafaff', [[.2, .235], [.225, .245], [.215, .262], [.194, .25]], 22).mesh()); }
    else { PIECES[name](b, n); g.add(b.mesh()); }
    g.children.forEach(m => m.scale.setScalar(CARGO)); return g;
  })();
}

/* ---------- How each delivery breaks ----------
   big: pieces [name, how many, half size, start height, how high they fly].
   crumbs: [how many, colours, size x y z, kind]. mess: chance that a crumb leaves a splat, its colours and size. pool: splats right where it falls.
   hat: what lands on whose head, 0 Chotu, 1 Raju, 2 Pinky, 3 Bunty. flip: upside down. */
const SPILL = {
  biryani: { big: [['handi', 1, [.3, .17, .3], -.06, 4.6], ['cloth', 1, [.26, .06, .26], .2, 7]], crumbs: [[62, ['#ffd35c', '#fff6dc', '#ffb52e', '#fff6dc'], [.045, .045, .13]], [9, ['#8a4a24', '#a85a2c'], [.15, .11, .12]], [9, ['#3f9142', '#5cb84a'], [.1, .03, .06]]], mess: .16, color: ['#e8a63a', '#f5c451'], size: .5, pool: 3, hat: [['handi', 3, true, .02]], sound: 'clay' },
  pizza: { big: [['box', 4, [.26, .05, .26], 0, 5], ['pizza', 2, [.23, .03, .23], .2, 7]], crumbs: [[16, ['#d8342a'], [.12, .03, .12]], [18, ['#ffd35c', '#ffe08a'], [.05, .04, .13]], [8, ['#3f9142'], [.09, .03, .07]]], mess: .22, color: ['#c8321f', '#ffc83d'], size: .42, pool: 2, hat: [['pizza', 1, false, .02]], sound: 'card' },
  dabba: { big: [['tin', 3, [.19, .08, .19], 0, 5.6], ['frame', 1, [.2, .38, .04], 0, 4]], crumbs: [[34, ['#fff6dc', '#fff6dc', '#ffe9b0'], [.045, .045, .12]], [12, ['#f2b233', '#e8902a'], [.09, .06, .09]], [8, ['#4aa33a', '#c8462a'], [.09, .07, .08]]], mess: .3, color: ['#e8902a', '#4f8a2c', '#d9a52a'], size: .55, pool: 3, hat: [['tin', 3, true, .02]], sound: 'steel' },
  eggs: { big: [['tray', 4, [.27, .03, .27], 0, 5]], crumbs: [[26, ['#fff3e0', '#fff3e0', '#e9c4a0'], [.13, .13, .17], 'egg'], [14, ['#fffdf6', '#f3dcc0'], [.07, .02, .05]]], mess: 0, color: ['#fffdf6'], size: .5, pool: 2, hat: [['egg', 1, false, .025]], sound: 'splat' },
  cake: { big: [['tier', 1, [.23, .1, .23], -.12, 4.4], ['top', 1, [.15, .09, .15], .15, 6.4]], crumbs: [[26, ['#ff9cc6', '#fff6e6'], [.13, .1, .12]], [16, ['#8a4a2a', '#a86036'], [.1, .08, .1]], [7, ['#d8142f'], [.08, .08, .08]], [5, ['#3fb1cf', '#ffc21c', '#4aa33a'], [.03, .03, .16]]], mess: .4, color: ['#ff9cc6', '#fff6e6'], size: .55, pool: 3, cream: true, hat: [['top', 2, false, .06]], sound: 'splat' },
  fish: { big: [['bowl', 1, [.27, .24, .27], 0, 5]], crumbs: [[44, ['#8fdcff', '#c9f0ff', '#5cc4f5'], [.09, .09, .09], 'drop'], [9, ['#e8257a', '#3fb1cf', '#fff6dc'], [.07, .06, .07]], [6, ['#3f9142'], [.03, .03, .2]]], mess: 0, color: ['#7fcdf0'], size: .95, pool: 3, hop: 0, sound: 'glass' },
  shaadi: { big: [['floor', 1, [.25, .11, .25], -.3, 3.8], ['tier', 1, [.23, .1, .23], 0, 5.2], ['couple', 1, [.12, .1, .12], .3, 7.4]], crumbs: [[24, ['#ff9cc6', '#fff6e6'], [.14, .11, .13]], [14, ['#8a4a2a', '#a86036'], [.1, .08, .1]], [16, ['#ffc21c', '#ff8a1c'], [.07, .06, .07]]], mess: .45, color: ['#ff9cc6', '#fff6e6'], size: .62, pool: 4, cream: true, hat: [['couple', 3, false, .06]], sound: 'splat' },
  tv: { big: [['telly', 1, [.28, .2, .15], 0, 4.6], ['tube', 1, [.17, .13, .12], 0, 6]], crumbs: [[22, ['#8fdcff', '#17324a', '#c9d2d8'], [.08, .02, .1]], [14, ['#8a5a2c', '#5f3b1c'], [.13, .03, .07]], [7, ['#e8251a', '#ffc21c', '#4aa33a'], [.03, .03, .14]]], mess: 0, color: ['#2b2b38'], size: .4, pool: 0, hat: [['telly', 1, false, -.36]], sound: 'glass' },
  kulfi: { big: [['handi', 1, [.3, .17, .3], -.05, 4.4], ['kulfi', 5, [.06, .13, .06], .15, 6.6]], crumbs: [[24, ['#e6f7ff', '#cdeefb'], [.09, .08, .09]], [12, ['#fff0cf', '#ffd9a0', '#a8d86a'], [.09, .08, .09]], [8, ['#c0502a', '#a03e1e'], [.14, .1, .11]]], mess: .35, color: ['#fff0cf', '#ffd9a0'], size: .5, pool: 3, hat: [['handi', 3, true, .02], ['kulfi', 1, true, .02]], sound: 'clay' },
  thandai: { big: [['jug', 1, [.11, .18, .11], .1, 6], ['glass', 5, [.05, .08, .05], 0, 6.4]], crumbs: [[34, ['#fff3cf', '#fff6e6'], [.08, .08, .08], 'drop'], [14, ['#5cb84a', '#ff5c9a'], [.05, .03, .05]]], mess: .3, color: ['#fff3cf', '#ffe9b0'], size: .6, pool: 4, hat: [['jug', 3, true, .08]], sound: 'steel' },
  modak: { big: [['thali', 1, [.27, .03, .27], -.1, 4.6], ['modak', 7, [.08, .08, .08], .1, 6.2]], crumbs: [[20, ['#fff6e6', '#ffe9c4'], [.09, .06, .08]], [14, ['#ff8a1c', '#ffc21c'], [.07, .06, .07]], [6, ['#3f9142'], [.14, .02, .08]]], mess: 0, color: ['#fff6e6'], size: .4, pool: 0, sound: 'steel' },
  mithai: { big: [['sweets', 3, [.24, .06, .24], 0, 5], ['laddoo', 6, [.075, .075, .075], .3, 6.6]], crumbs: [[24, ['#ffab2e', '#ffc861'], [.07, .07, .07]], [14, ['#8fd06a', '#ff9cc6'], [.1, .07, .1]], [8, ['#ffc21c'], [.03, .02, .2]]], mess: .15, color: ['#ffab2e', '#ff9cc6'], size: .4, pool: 1, hat: [['laddoo', 1, false, .06]], sound: 'card' },
  safa: { big: [['safa', 4, [.22, .07, .22], 0, 6]], crumbs: [[12, ['#ffc21c', '#e8257a'], [.05, .04, .16]], [8, ['#fff6e6', '#1f8a4c'], [.06, .02, .12]]], mess: 0, color: ['#e8257a'], size: .4, pool: 0, hat: [['safa', 0, false, .02], ['safa', 1, false, .02], ['safa', 2, false, .02], ['safa', 3, false, .02]], sound: 'card' },
};
const HEAD_WAIT = 1.35; // seconds until something lands on a head

/* ---------- Many small things in one draw call ---------- */
function swarm(scene, geometry, material, n) {
  const m = new THREE.InstancedMesh(geometry, material, n); m.setColorAt(0, new THREE.Color()); m.frustumCulled = false; m.receiveShadow = false; m.count = 0; m.visible = false; scene.add(m);
  const list = [], M = new THREE.Matrix4(); return { m, list, n, draw(f) { let k = 0; for (const o of list) { if (k >= n) break; f(o, M); m.setMatrixAt(k, M); m.setColorAt(k++, o.color); } m.count = k; m.visible = k > 0; if (k) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } } };
}
const round = detail => { const g = new THREE.IcosahedronGeometry(.5, detail), p = g.attributes.position, q = V(); for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i).normalize(); g.attributes.normal.setXYZ(i, q.x, q.y, q.z); } return g; };
function blob() { // an uneven puddle, a little thicker in the middle
  const n = 20, p = [], r = i => 1 + .13 * Math.sin(i / n * TAU * 3) + .1 * Math.sin(i / n * TAU * 5 + 1), at = (i, k, y) => { i %= n; const a = i / n * TAU; return [Math.cos(a) * r(i) * k * .5, y, Math.sin(a) * r(i) * k * .5]; };
  for (let i = 0; i < n; i++) p.push(0, 1, 0, ...at(i + 1, .72, .85), ...at(i, .72, .85), ...at(i, .72, .85), ...at(i + 1, .72, .85), ...at(i, 1, 0), ...at(i + 1, .72, .85), ...at(i + 1, 1, 0), ...at(i, 1, 0));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => [0, 1, 0][i % 3]), 3)); return g;
}
function star() { const p = [], at = (i, z) => { const a = i / 10 * TAU, r = i % 2 ? .22 : .5; return [Math.sin(a) * r, Math.cos(a) * r, z]; }; for (const z of [.08, -.08]) for (let i = 0; i < 10; i++) p.push(0, 0, z, ...at(i, 0), ...at(i + 1, 0)); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; }

function soft() { // dust: thin at the edges, so puffs melt into each other
  const m = new THREE.MeshLambertMaterial({ emissive: '#6b5a48', emissiveIntensity: .55, transparent: true, depthWrite: false });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a*=.62*smoothstep(.12,.95,dot(normalize(normal),normalize(vViewPosition)));'); }; return m;
}
export function makeMess({ scene, sfx, wet }) {
  const lit = more => new THREE.MeshLambertMaterial(more), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = V(), S = V(), H = V(), tint = new Map(), color = c => { if (!tint.has(c)) tint.set(c, new THREE.Color(c)); return tint.get(c); };
  const small = swarm(scene, round(0), lit(), 150), eggs = swarm(scene, round(1), lit(), 30), splats = swarm(scene, blob(), lit({ color: new THREE.Color(1.3, 1.3, 1.3) }), 44), clouds = swarm(scene, round(1), soft(), 44), stars = swarm(scene, star(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 12);
  small.m.castShadow = eggs.m.castShadow = true; splats.m.receiveShadow = true; clouds.m.renderOrder = 38;
  let now = null; // the crash that is going on
  const splat = (x, z, size, c, high = .022, base = .012) => { if (wet(x, z)) return; if (splats.list.length >= splats.n) splats.list.splice(3, 1); splats.list.push({ x, z, size, color: color(c), high, y: base + splats.list.length % 9 * .0022, a: rnd(3), t: 0, w: .8 + Math.random() * .4 }); };
  const crack = (x, z) => { const s = .42 + Math.random() * .2; splat(x, z, s, '#fffdf6', .02); splat(x + rnd(.04), z + rnd(.04), s * .42, '#ffb300', .06, .02); };
  const throwBits = (n, colors, size, kind, at, v, spread, up) => { for (let i = 0; i < n; i++) { const l = kind == 'egg' ? eggs : small; if (l.list.length >= l.n) l.list.shift(); const k = .75 + Math.random() * .5; l.list.push({ kind, color: color(any(colors)), s: V().fromArray(size).multiplyScalar(k), p: V().set(at.x + rnd(.25), Math.max(.1, at.y + rnd(.2)), at.z + rnd(.25)), v: V().set(v[0] + rnd(spread), up * (.35 + Math.random() * .75), v[1] + rnd(spread)), e: new THREE.Euler(rnd(3), rnd(3), rnd(3)), w: [rnd(12), rnd(12), rnd(12)], life: kind == 'spark' ? .35 + Math.random() * .3 : 99 }); } };
  const topOf = c => c.head ? c.head.getWorldPosition(H) : H.copy(c.position).setY(c.position.y + .5);

  return {
    splash(x, z, size, c) { splat(x, z, size, c, .03); },
    puff(x, y, z, n, size, c = '#e8c79a') { while (n--) { if (clouds.list.length >= clouds.n) clouds.list.shift(); clouds.list.push({ p: V().set(x + rnd(size * .4), y + rnd(size * .15), z + rnd(size * .4)), v: V().set(rnd(1.1), .7 + Math.random() * .9, rnd(1.1)), size: size * (.7 + Math.random() * .6), t: 0, speed: 1.25 + Math.random() * .7, a: rnd(3), color: color(c) }); } },
    sparks(p, v, n = 2) { throwBits(n, ['#ffd35c', '#fff3a8', '#ff9a2e'], [.035, .035, .16], 'spark', p, [v.x * .6, v.z * .6], 1.6, 3.4); },
    // at: where the food was, v: its speed [x, z], add(mesh, half, up, lie): makes a loose body
    begin(kind, at, v, add) {
      now = { kind, hats: [], cream: [], t: 0 };
      if (!kind) return; const s = SPILL[kind];
      for (const [name, n, half, y, up] of s.big) for (let i = 0; i < n; i++) { const m = piece(name, i); m.scale.setScalar(1); m.position.set(at.x + rnd(.1), at.y + y * CARGO + (n > 1 ? (i - n / 2) * .12 : 0), at.z + rnd(.1)); m.rotation.set(0, rnd(1), 0); m.visible = true; scene.add(m); add(m, new THREE.Vector3(...half).multiplyScalar(CARGO), up * (.8 + i * .14)); }
      for (const [n, colors, size, k] of s.crumbs) throwBits(n, colors, size, k, at, v, 2.7, 6);
      now.hats = (s.hat || []).map(([name, who, flip, down]) => ({ name, who, flip, down })); now.pool = s.pool;
      if (kind == 'fish') { const m = piece('fish'); m.scale.setScalar(1); scene.add(m); now.fish = { m, p: V().copy(at), v: V().set(v[0] + rnd(1), 5.5, v[1] + rnd(1)), yaw: rnd(3), hops: 0 }; }
      sfx(s.sound);
    },
    step(dt, crew, sitting) {
      const T = now; if (!T) return; T.t += dt; const s = SPILL[T.kind];
      for (const l of [small, eggs]) for (let i = l.list.length - 1; i >= 0; i--) {
        const o = l.list[i], r = Math.min(o.s.x, o.s.y, o.s.z) * .5; if ((o.life -= dt) <= 0 || o.still) { if (o.life <= 0) l.list.splice(i, 1); continue; }
        o.v.y -= 15 * dt; o.p.addScaledVector(o.v, dt); o.e.x += o.w[0] * dt; o.e.y += o.w[1] * dt; o.e.z += o.w[2] * dt; if (o.p.y > r) continue;
        if (wet(o.p.x, o.p.z)) { l.list.splice(i, 1); continue; }
        const hard = o.v.y < -2.4; o.p.y = r;
        if (o.kind == 'drop') { if (Math.random() < .3) splat(o.p.x, o.p.z, .16 + Math.random() * .2, '#7fcdf0', .01); l.list.splice(i, 1); continue; }
        if (o.kind == 'egg') { if (hard && Math.random() < .62) { crack(o.p.x, o.p.z); l.list.splice(i, 1); sfx('splat'); continue; } o.v.y = hard ? -o.v.y * .25 : 0; o.v.x *= 1 - .9 * dt; o.v.z *= 1 - .9 * dt; o.w = [o.v.z * 9, 0, -o.v.x * 9]; o.e.z = o.v.lengthSq() < .1 ? 1.2 : o.e.z; if (o.v.lengthSq() < .02) o.still = true; continue; }
        if (hard) { if (s && Math.random() < s.mess) splat(o.p.x, o.p.z, s.size * (.35 + Math.random() * .5), any(s.color)); o.v.y *= -.28; o.v.x *= .5; o.v.z *= .5; } else { o.still = true; o.e.x = Math.PI / 2 * Math.round(o.e.x / Math.PI) * 2 + rnd(.2); o.e.z = rnd(.2); }
      }
      if (T.fish) this.flop(T.fish, dt, crew[0].m, sitting[0]);
      if (s?.cream && T.t > .4 && !T.cream.length) crew.forEach(({ m }, i) => { if (!m.head) return; const c = piece('cream', i); c.position.set([.03, -.06, .05, -.04][i], [.1, .06, .1, .1][i], [-.21, -.235, -.2, -.265][i]); c.rotation.set(0, 0, i * 1.3); c.scale.setScalar(.01); m.head.add(c); T.cream.push(c); if (!i) sfx('splat'); });
      for (const c of T.cream) c.scale.setScalar(ease(c.scale.x, .95, 14, dt));
      for (const [i, h] of T.hats.entries()) { // drops from the sky, onto a head
        const f = crew[h.who].m; if (h.done || !f.head || (!h.m && (T.t < HEAD_WAIT + i * .25 || sitting[h.who] < .7))) continue;
        if (!h.m) { h.m = piece(h.name, 9 + i); h.m.scale.setScalar(1); h.y = 5.2; h.v = -3; scene.add(h.m); }
        h.v -= 15 * dt; h.y += h.v * dt; topOf(f); const rest = f.top + h.down; h.m.rotation.set((h.flip ? Math.PI : 0) + h.y * .5, h.y, 0);
        if (h.y > rest) h.m.position.set(H.x, H.y + h.y, H.z);
        else { h.done = true; f.head.add(h.m); h.m.position.set(0, rest, .02); h.m.rotation.set((h.flip ? Math.PI : 0) + .1, .4, h.who % 2 ? .13 : -.13); f.squash = 1; sfx('bonk'); this.puff(H.x, H.y + rest, H.z, 3, .3, '#fff6dc'); }
      }
    },
    flop(o, dt, chotu, sat) { // the goldfish hops about, then into the pot on Chotu's head
      const m = o.m; if (o.home) { m.position.y = o.y + Math.abs(Math.sin(now.t * 9)) * .05; m.rotation.set(Math.PI / 2 + Math.sin(now.t * 18) * .25, 0, .5 + Math.sin(now.t * 9) * .2); return; }
      const jump = sat > .7 && now.t > 1.5 && chotu.head; o.v.y -= 15 * dt; o.p.addScaledVector(o.v, dt);
      if (o.aim && o.v.y < 0 && o.p.y <= topOf(chotu).y + chotu.top + .12) { o.home = true; o.y = chotu.top + .12; chotu.head.add(m); m.position.set(0, o.y, 0); chotu.squash = .7; sfx('bonk'); return; }
      if (o.p.y < .12 && o.v.y < 0) {
        o.p.y = .12; if (wet(o.p.x, o.p.z)) { m.visible = false; o.home = true; o.y = -9; sfx('splash'); return; }
        const to = topOf(chotu); if (jump && Math.hypot(to.x - o.p.x, to.z - o.p.z) < 7) { const up = 7.4, h = to.y + chotu.top, t = (up + Math.sqrt(Math.max(1, up * up - 30 * h))) / 15; o.v.set((to.x - o.p.x) / t, up, (to.z - o.p.z) / t); o.aim = true; }
        else { o.v.set(rnd(1.2), 2.4 + Math.random() * 1.6, rnd(1.2)); o.yaw += rnd(1.5); o.aim = false; splat(o.p.x, o.p.z, .22, '#7fcdf0', .01); }
        sfx('flop');
      }
      m.position.copy(o.p); m.rotation.set(Math.sin(now.t * 22) * .5, o.yaw, Math.sin(now.t * 16) * .7);
    },
    pool(x, z) { if (now?.pool > 0) { const s = SPILL[now.kind]; now.pool--; splat(x + rnd(.2), z + rnd(.2), s.size * (1.7 + Math.random() * .8), any(s.color), .04); } },
    draw(dt, crew, sitting, eye) {
      for (let i = clouds.list.length - 1; i >= 0; i--) { const o = clouds.list[i]; o.t += dt * o.speed; if (o.t >= 1) clouds.list.splice(i, 1); else { o.p.addScaledVector(o.v, dt); o.v.multiplyScalar(1 - 1.4 * dt); } }
      clouds.draw((o, M) => { const k = o.size * Math.min(1, .35 + o.t * 4) * Math.sqrt(1 - o.t); M.compose(o.p, Q.setFromEuler(E.set(o.a, o.a + o.t, 0)), S.set(k, k * .92, k)); });
      for (const l of [small, eggs]) l.draw((o, M) => M.compose(o.p, Q.setFromEuler(o.e), o.s));
      for (const o of splats.list) o.t = Math.min(1, o.t + dt * 5);
      splats.draw((o, M) => { const t = o.t, k = o.size * (t < 1 ? 1.12 * Math.sin(t * Math.PI * .62) : 1); M.compose(P.set(o.x, o.y, o.z), Q.setFromEuler(E.set(0, o.a, 0)), S.set(k * o.w, o.high, k)); });
      stars.list.length = 0; if (now) crew.forEach(({ m }, i) => { if (!(sitting[i] > .6)) return; const h = topOf(m).clone(), hat = now.hats.some(q => q.done && q.who == i); for (let k = 0; k < 3; k++) stars.list.push({ x: h.x, y: h.y + (m.top || .4) + (hat ? .34 : .16), z: h.z, a: now.t * 3.4 + k * TAU / 3 + i, color: color('#ffd21c') }); });
      stars.draw((o, M) => M.compose(P.set(o.x + Math.cos(o.a) * .36, o.y + Math.sin(o.a * 2) * .04, o.z + Math.sin(o.a) * .36), Q.setFromEuler(E.set(0, Math.atan2(eye.x - o.x, eye.z - o.z), Math.sin(o.a) * .4)), S.setScalar(.2)));
      for (const { m } of crew) if (m.mesh) { const q = m.squash || 0; m.scale.set(1 + q * .16, 1 - q * .24, 1 + q * .16); m.squash = Math.max(0, q - dt * 4); }
    },
    clear(crew) { if (!now) return; for (const k in store) store[k].removeFromParent(); for (const l of [small, eggs, splats, stars, clouds]) l.list.length = 0; for (const { m } of crew) if (m.mesh) { m.squash = 0; m.scale.setScalar(1); } now = null; },
  };
}
