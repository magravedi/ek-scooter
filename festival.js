/* Festivals: Holi, Ganpati, Diwali and weddings. What the town puts up, the procession, balloons, fireworks and all the little lights.
   Names, words, dates and numbers are in orders.js (FEASTS, FEAST). What it does to the ride is under "Festivals" in game.js.
   The procession is made of people and of something holy, so nothing can ever hit it: push() keeps everybody outside. */
import * as THREE from 'three';
import { Build, BULB, WALL, air, clamp, lerp, rng } from './kit.js';
import { DIRS, N, P, RAIL, bendDir, hasRoad, heading, line, signMat, rangoli, touch, unwarp, warp } from './city.js';
import { FEASTS, FEAST } from './orders.js';

const TAU = Math.PI * 2, V = () => new THREE.Vector3(), rnd = a => (Math.random() * 2 - 1) * a, any = a => a[Math.random() * a.length | 0];
export const GULAL = ['#ff2f8e', '#ffc81e', '#2fc24f', '#2f8fff', '#ff7a14', '#a03bff'];
const FIRE = [['#ffd35c', '#fff3c0'], ['#ff4f9a', '#ffd0e6'], ['#5cff9a', '#e6ffd8'], ['#5cb8ff', '#e0f2ff'], ['#ff7a3c', '#ffe0a0'], ['#c08aff', '#f2e4ff']];

/* ---------- When ---------- */
export function feastFor(done, date = new Date()) { // on the real days the town celebrates too, else by turns
  if (done < 2) return null; const d = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  for (const k in FEASTS) if (FEASTS[k].days.some(([a, b]) => d >= a && d <= b)) return k;
  const n = done - FEAST.from, keys = Object.keys(FEASTS); return n >= 0 && n % FEAST.every < FEAST.last ? keys[(n / FEAST.every | 0) % keys.length] : null;
}

/* ---------- What hangs over the streets and stands along them. Local axes: x across the street, -z along it ---------- */
const sag = x => 5.3 + .95 * (x / 7) ** 2;
function rope(b, c, from = -6.9, to = 6.9, n = 6, y = sag) { for (let i = 0; i < n; i++) { const a = lerp(from, to, i / n), e = lerp(from, to, (i + 1) / n), l = Math.hypot(e - a, y(e) - y(a)); b.put('box', c, (a + e) / 2, (y(a) + y(e)) / 2, 0, l, .035, .035, 0, 0, Math.atan2(y(e) - y(a), e - a)); } }
const poles = b => { for (const s of [-1, 1]) b.put('box', '#a8793f', s * 6.95, 3.15, 0, .09, 6.3, .09); };
const both = (b, c, p, q, r, s) => b.quad(c, p, q, r, s).quad(c, s, r, q, p);
const DECOR = {
  holi: {
    over(b) { poles(b); rope(b, '#fff6dc'); for (let i = 0; i < 19; i++) { const x = -6.3 + i * .7, y = sag(x); both(b, GULAL[i % 6], [x - .3, y, 0], [x, y - .62, 0], [x, y - .62, 0], [x + .3, y, 0]); } return []; },
    side(b) { b.put('disc', '#c9d2d8', 0, .1, 0, 1.15, .06, 1.15); for (let i = 0; i < 5; i++) b.put('cone', GULAL[i], Math.cos(i / 5 * TAU) * .33, .28, Math.sin(i / 5 * TAU) * .33, .4, .34, .4); return []; },
  },
  ganpati: {
    over(b) { poles(b); const y = x => sag(x) - Math.abs(Math.sin(x / 7 * Math.PI * 2)) * .42; for (let i = 0; i <= 42; i++) { const x = -6.8 + i * .324; b.put('gem', i % 6 < 3 ? '#ff8a1c' : '#ffc21c', x, y(x), 0, .42, .27, .3, i, 0, 0); if (i % 6 == 0) b.put('gem', '#3f9142', x, y(x) - .34, 0, .15, .56, .05); } both(b, '#ff7a14', [-.75, sag(0) - .1, .05], [0, sag(0) - 1.05, .05], [0, sag(0) - 1.05, .05], [.75, sag(0) - .1, .05]); return []; },
    side(b) { b.put('box', '#a8793f', 0, 1.7, 0, .07, 3.4, .07); both(b, '#ff7a14', [0, 3.35, 0], [0, 2.45, 0], [0, 2.6, 1.15], [0, 2.95, 1.3]); b.put('cone', '#b9602c', 0, .16, 0, .5, .34, .5, Math.PI); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; b.put('gem', i % 2 ? '#3f9142' : '#5cb84a', Math.cos(a) * .24, .85, Math.sin(a) * .24, .3, 1.2, .1, Math.sin(a) * .5, -a, -Math.cos(a) * .5); } return []; },
  },
  diwali: {
    over(b) { poles(b); rope(b, '#2b1230'); const l = []; for (let i = 0; i < 24; i++) { const x = -6.6 + i * .574; b.put('gem', BULB, x, sag(x) - .13, 0, .17, .24, .17); if (i % 2) l.push([x, sag(x) - .15, 0, ['#ffb03c', '#ff5c8a', '#58d6ff', '#8dff6a'][(i >> 1) % 4], 1]); }
      for (const [x, c, d] of [[-3.4, '#ff7a14', '#ffc21c'], [0, '#e8257a', '#ffc21c'], [3.4, '#7a3fb0', '#ff8fc0']]) { const y = sag(x) - .72; b.put('gem', c, x, y, 0, .95, 1.05, .95).put('gem', d, x, y, 0, 1.02, .3, 1.02).put('box', '#2b1230', x, y + .56, 0, .03, .3, .03); for (const s of [-.16, 0, .16]) both(b, d, [x + s - .05, y - .4, 0], [x + s - .05, y - 1, 0], [x + s + .05, y - 1, 0], [x + s + .05, y - .4, 0]); l.push([x, y, 0, '#ffb45c', 3.4]); } return l; },
    side(b) { const l = []; for (let i = 0; i < 5; i++) { const z = (i - 2) * .52, x = i % 2 ? .1 : -.06; b.put('cone', '#b9602c', x, .12, z, .3, .2, .3, Math.PI).put('gem', BULB, x, .33, z, .1, .26, .1); l.push([x, .34, z, '#ffa53c', 1.05]); } return l; },
  },
  wedding: {
    over(b) { poles(b); const l = []; for (let i = 0; i < 6; i++) { const a = -6.9 + i * 2.3, n = 4, c = i % 2 ? '#fff0f4' : '#ff7aae', y = u => sag(a + u * 2.3) + .15 - Math.sin(u * Math.PI) * .55; for (let k = 0; k < n; k++) { const p = k / n, q = (k + 1) / n; both(b, c, [a + p * 2.3, y(p) + .1, 0], [a + p * 2.3, y(p) - .42 - Math.sin(p * Math.PI) * .2, 0], [a + q * 2.3, y(q) - .42 - Math.sin(q * Math.PI) * .2, 0], [a + q * 2.3, y(q) + .1, 0]); } b.put('gem', '#ffc21c', a, sag(a) + .1, 0, .4, .5, .4); } for (let i = 0; i < 16; i++) { const x = -6.5 + i * .866; b.put('gem', BULB, x, sag(x) - .72, 0, .15, .2, .15); if (i % 2) l.push([x, sag(x) - .72, 0, '#ffc678', 1]); } return l; },
    side(b) { b.put('cyl', '#fff6e6', 0, .75, 0, .22, 1.5, .22).put('cyl', '#ffc21c', 0, .08, 0, .46, .16, .46); for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 1.62 + (i % 3) * .1; b.put('gem', ['#ff7aae', '#fff6e6', '#d11a3f'][i % 3], Math.cos(a) * .2, y, Math.sin(a) * .2, .3, .28, .3); } for (let i = 0; i < 6; i++) b.put('gem', i % 2 ? '#ff8a1c' : '#ffc21c', Math.cos(i * 1.05) * .14, .4 + i * .18, Math.sin(i * 1.05) * .14, .17, .17, .17); b.put('gem', BULB, 0, 2.02, 0, .26, .3, .26); return [[0, 2.02, 0, '#ffd08a', 1.8]]; },
  },
};

/* ---------- The procession ---------- */
const LONG = 7.7, WIDE = 2.6, LEFT = 1.25; // half length and half width of the crowd, and how far left of the middle of the street it walks
const beat = { value: 0 };
let crowdMat; const crowdSurface = () => crowdMat ||= (() => { // everybody bounces on the beat, each in their own way
  const m = new THREE.MeshLambertMaterial({ vertexColors: true }); m.customProgramCacheKey = () => 'crowd';
  m.onBeforeCompile = s => { s.uniforms.uBeat = beat; s.vertexShader = 'attribute vec3 dance;uniform float uBeat;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat hop=abs(sin(uBeat*3.1416+dance.x));transformed.y+=hop*.15*dance.y+sin(uBeat*6.2832+dance.x)*.09*dance.z;transformed.x+=transformed.y*.055*sin(uBeat*1.5708+dance.x*2.)*dance.y;'); }; return m;
})();
class Crowd {
  constructor(rough) { // rough: for far away, a third of the triangles
    const b = this.b = new Build({ smooth: true }); this.d = []; this.lights = []; if (!rough) return;
    const put = b.put.bind(b), lathe = b.lathe.bind(b); b.put = (s, c, x, y, z, sx, sy, sz, ...turn) => Math.max(sx, sy, sz) < .19 ? b : put({ bead: 'gem', ball: 'gem', cyl: 'box', disc: 'gem' }[s] || s, c, x, y, z, sx, sy, sz, ...turn); b.lathe = (c, l, n, ...a) => lathe(c, l, 7, ...a);
  }
  mark(phase, hop, arm = 0) { while (this.d.length < this.b.p.length) this.d.push(phase, hop, arm); }
  // One person, facing -z. arms: up, drum, horn, lamp, flag or fold. seat: no legs, for the groom on the horse
  person(x, y, z, turn, o) {
    const b = this.b.at(x, y, z, turn), { top = '#fff6e6', low = '#fff6e6', skin = ['#9a5f3c', '#7d4a2c', '#b97a50'][this.d.length % 3], hop = 1, phase = x * 1.7 + z * 2.3, arms = 'up' } = o; this.mark(0, 0);
    if (o.saree) b.put('cone', top, 0, .62, 0, .72, 1.5, .64).put('box', low, 0, 1.12, -.02, .12, .62, .34, 0, 0, .5); else { if (!o.seat) for (const s of [-1, 1]) b.put('box', low, s * .1, .4, 0, .16, .8, .18); b.put('cyl', top, 0, .92, 0, .46, .5, .34); }
    b.put('cyl', top, 0, 1.22, 0, .44, .5, .3).put('bead', skin, 0, 1.63, 0, .31, .35, .31); for (const s of [-1, 1]) b.put('gem', '#1b1020', s * .07, 1.66, -.145, .055, .07, .03);
    if (o.mo) b.put('box', '#1f1722', 0, 1.57, -.15, .15, .035, .03);
    if (o.turban) { b.put('bead', o.turban, 0, 1.78, .01, .44, .24, .44).put('gem', o.turban, 0, 1.95, -.06, .14, .24, .1).put('gem', '#ffc21c', 0, 1.82, -.21, .1, .14, .06); } else { b.put('bead', '#1f1722', 0, 1.71, .03, .34, .26, .34); if (o.saree) b.put('gem', '#1f1722', 0, 1.66, .2, .24, .24, .2).put('gem', '#ff8fc0', .08, 1.74, .22, .13, .13, .1); }
    this.mark(phase, hop);
    if (arms == 'up') for (const s of [-1, 1]) b.put('box', top, s * .3, 1.55, -.02, .12, .42, .13, 0, 0, -s * .42).put('box', skin, s * .42, 1.86, -.04, .09, .3, .1, 0, 0, -s * .2);
    if (arms == 'drum') { for (const s of [-1, 1]) b.put('box', top, s * .28, 1.24, -.12, .12, .4, .13, .7, 0, 0).put('box', '#e8c48a', s * .36, 1.2, -.42, .035, .035, .42, .5, s * .3, 0); }
    if (arms == 'horn') for (const s of [-1, 1]) b.put('box', top, s * .2, 1.38, -.2, .11, .11, .42, 0, -s * .35, 0);
    if (arms == 'lamp' || arms == 'flag') { b.put('box', top, .27, 1.36, -.12, .12, .12, .36, 0, 0, 0).put('box', top, -.27, 1.16, 0, .12, .46, .13); } if (arms == 'fold') for (const s of [-1, 1]) b.put('box', top, s * .16, 1.2, -.18, .11, .34, .12, .9, s * .5, 0);
    this.mark(phase, hop, arms == 'up' ? 1 : arms == 'drum' ? 1.6 : .3);
    if (arms == 'drum') { const c = o.drum || '#b5302a'; b.put('cyl', c, 0, 1.02, -.38, .46, .62, .46, 0, 0, Math.PI / 2); for (const s of [-1, 1]) b.put('cyl', '#fff0d6', s * .32, 1.02, -.38, .42, .03, .42, 0, 0, Math.PI / 2).put('cyl', '#ffc21c', s * .27, 1.02, -.38, .49, .05, .49, 0, 0, Math.PI / 2); }
    if (arms == 'horn') { const up = .25; b.put('cyl', '#ffc83c', 0, 1.62, -.5, .06, .62, .06, Math.PI / 2 + up).put('cone', '#ffc83c', 0, 1.74, -.86, .38, .3, .38, -Math.PI / 2 + up + Math.PI).put('bead', '#e0a020', 0, 1.56, -.36, .16, .22, .3); }
    if (arms == 'lamp') { b.put('box', '#ffc83c', .3, 1.75, -.3, .05, 1.3, .05); for (const [u, v] of [[0, 2.6], [-.24, 2.4], [.24, 2.4]]) b.put('gem', '#fff3c0', .3 + u, v, -.3, .24, .32, .24).put('gem', '#ff7aae', .3 + u, v - .18, -.3, .2, .12, .2); }
    if (arms == 'flag') { b.put('box', '#a8793f', .3, 2.1, -.3, .05, 2.6, .05); const f = o.flag || '#ff7a14'; both(b, f, [.3, 3.4, -.3], [.3, 2.5, -.3], [.36, 2.62, .5], [.4, 3.05, .95]); }
    this.mark(phase, hop);
    if (arms == 'lamp') { const c = Math.cos(turn), s = Math.sin(turn); this.lights.push([x + .3 * c - .3 * s, y + 2.45, z - .3 * s * 0 - .3 * c, '#ffd08a', 2.6]); }
  }
  mesh() { this.mark(0, 0); const m = this.b.mesh(false, crowdSurface()); m.geometry.setAttribute('dance', new THREE.Float32BufferAttribute(this.d, 3)); m.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.6, 0), 10); return m; }
  shade(list) { const b = this.b.at(0, 0, 0); for (const [x, z, w, l] of list) b.put('disc', '#5d5156', x, .012, z, w, .012, l); this.mark(0, 0); } // soft shadows on the road: real ones would cost too much
}
function idol(b) { // Ganpati, seated, looking ahead. Stands on y = 0, about 2 metres high
  const skin = '#f3a878', deep = '#e08a5a', gold = '#ffc21c', cloth = '#ffd84a', red = '#d11a3f';
  b.lathe('#d11a3f', [[.86, 0], [.92, .06, gold], [.92, .14], [.84, .2, gold], [0, .2]], 18);
  b.put('disc', gold, 0, 1.28, .5, 2.05, .08, 2.05, Math.PI / 2).put('disc', '#ff8a1c', 0, 1.28, .46, 1.7, .08, 1.7, Math.PI / 2); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; b.put('gem', i % 2 ? '#ffc21c' : '#ff7a14', Math.cos(a) * 1.08, 1.28 + Math.sin(a) * 1.08, .5, .3, .22, .12, 0, 0, a); }
  for (const s of [-1, 1]) b.put('bead', cloth, s * .36, .36, -.18, .74, .34, .52, 0, s * .35, 0).put('bead', skin, s * .14, .27, -.46, .36, .16, .22, 0, s * .5, 0);
  b.put('bead', skin, 0, .72, -.02, .86, .8, .74).put('bead', skin, 0, 1.06, .04, .74, .52, .5).put('bead', cloth, 0, .5, 0, .92, .36, .8).put('bead', red, 0, .56, -.3, .3, .34, .2);
  for (const s of [-1, 1]) { b.put('bead', skin, s * .44, 1.02, .04, .24, .46, .24, 0, 0, s * .55).put('bead', skin, s * .52, 1.3, .16, .18, .5, .18, 0, 0, -s * .35).put('bead', gold, s * .5, 1.14, .1, .22, .07, .22); }
  b.put('bead', skin, -.56, .92, -.24, .16, .16, .4, .5).put('bead', skin, -.56, 1.08, -.42, .2, .28, .1).put('gem', red, -.56, 1.08, -.48, .07, .07, .03); // the hand that blesses
  b.put('bead', skin, .5, .82, -.3, .16, .16, .42, .15).put('bead', '#fff6e6', .46, .93, -.5, .2, .2, .2).put('cone', '#fff6e6', .46, 1.04, -.5, .1, .12, .1); // and the hand with the modak
  b.put('gem', '#ff8fc0', -.62, 1.62, .14, .26, .22, .26).put('gem', '#ff5c9a', -.62, 1.7, .14, .15, .2, .15).put('cyl', gold, .62, 1.66, .14, .05, .36, .05).put('gem', gold, .62, 1.84, .1, .2, .14, .1);
  b.put('bead', skin, 0, 1.45, -.04, .58, .56, .52); for (const s of [-1, 1]) b.put('bead', deep, s * .46, 1.46, .02, .5, .56, .1, 0, s * .4, s * .12).put('bead', '#ffc4a0', s * .45, 1.45, -.03, .34, .4, .06, 0, s * .4, s * .12).put('bead', '#ffffff', s * .13, 1.5, -.27, .1, .1, .06).put('bead', '#2b1230', s * .125, 1.5, -.3, .05, .07, .03).put('gem', gold, s * .5, 1.16, -.02, .1, .14, .08);
  { const t = [[0, 1.38, -.29, .25], [0, 1.22, -.37, .21], [.01, 1.08, -.41, .18], [.05, .96, -.43, .16], [.13, .87, -.45, .14], [.22, .85, -.46, .12], [.29, .89, -.46, .1]]; for (let i = 0; i < 18; i++) { const k = i / 17 * 5.999, a = t[k | 0], q = t[(k | 0) + 1], [x, y, z, r] = a.map((v, j) => lerp(v, q[j], k % 1)); b.put('ball', skin, x, y, z, r, r, r); } } b.put('cone', '#ffffff', -.15, 1.24, -.32, .07, .2, .07, -2.2);
  b.put('box', red, 0, 1.63, -.285, .035, .14, .03); for (const s of [-1, 1]) b.put('box', '#ffffff', s * .05, 1.63, -.283, .02, .13, .02);
  b.lathe(gold, [[.27, 1.62], [.31, 1.67], [.25, 1.72], [.27, 1.8], [.17, 1.95], [.19, 1.98], [.07, 2.12], [0, 2.2]], 14, 0, 0, -.02); b.put('gem', red, 0, 1.76, -.29, .12, .16, .06).put('gem', '#1f8a4c', 0, 1.94, -.2, .08, .1, .05);
  for (let i = 0; i < 17; i++) { const a = i / 16 * Math.PI; b.put('gem', i % 2 ? '#ff8a1c' : '#ffc21c', Math.cos(a) * .42, 1.16 - Math.sin(a) * .62, -.26 - Math.sin(a) * .2, .13, .13, .13); }
}
const MAKE = {
  ganpati(rough) {
    const c = new Crowd(rough), b = c.b, saf = '#ff7a14', wh = '#fff6e6'; for (const s of [-1, 1]) c.person(s * 1.5, 0, -6.6, 0, { arms: 'flag', turban: saf, mo: s > 0 });
    for (const z of [-5.1, -3.7]) for (const x of [-1.6, 0, 1.6]) c.person(x, 0, z + Math.abs(x) * .12, 0, { arms: 'drum', turban: x ? saf : '#e8257a', mo: x == 0, drum: x ? '#b5302a' : '#1f8a4c' });
    c.person(-1.7, 0, -2.1, -.5, { top: '#e8257a', low: '#ffc21c', saree: true }); c.person(.1, 0, -2.2, .3, { top: '#ffc21c', low: '#4a4456' }); c.person(1.75, 0, -2, .6, { top: '#2fa84f', low: '#e8257a', saree: true });
    c.person(-2.1, 0, 3.9, .3, { top: '#3fb1cf', low: '#4a4456' }); c.person(2, 0, 4.1, -.3, { top: saf, low: wh, turban: '#d11a3f' }); c.person(-.9, 0, 5.3, -.2, { top: '#7a3fb0', low: '#ffc21c', saree: true }); c.person(.9, 0, 5.5, .2, { top: wh, low: wh, turban: saf }); c.person(0, 0, 6.7, 0, { top: '#e8257a', low: '#4a4456' });
    c.mark(0, 0); b.at(0, 0, 1.3); // the cart
    b.put('box', '#8a4a24', 0, .72, 0, 2.5, .16, 3.5); for (const s of [-1, 1]) { b.put('box', '#d11a3f', s * 1.27, .5, 0, .05, .56, 3.5).put('box', '#ffc21c', s * 1.3, .72, 0, .05, .1, 3.54).put('box', '#d11a3f', 0, .5, s * 1.76, 2.5, .56, .05).put('box', '#ffc21c', 0, .72, s * 1.79, 2.54, .1, .05); for (const z of [-1.1, 1.1]) b.put('disc', '#2b1230', s * 1.18, .28, z, .56, .12, .56, 0, 0, Math.PI / 2); for (const z of [-1.55, 1.55]) { b.put('cyl', '#ffc21c', s * 1.12, 2.1, z, .1, 2.7, .1); for (let i = 0; i < 6; i++) b.put('gem', i % 2 ? '#ff8a1c' : '#fff6e6', s * 1.12, 1 + i * .42, z, .24, .24, .24); } }
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { b.put('gem', i % 2 ? '#ff8a1c' : '#ffc21c', s * 1.33, .62 - Math.abs(Math.sin(i / 8 * TAU)) * .16, -1.6 + i * .4, .22, .22, .22); if (i < 7) b.put('gem', i % 2 ? '#ff8a1c' : '#ffc21c', -1.12 + i * .373, .62 - Math.abs(Math.sin(i / 6 * TAU)) * .16, s * 1.83, .22, .22, .22); }
    b.put('box', '#d11a3f', 0, 3.48, 0, 2.7, .12, 3.6).put('box', '#ffc21c', 0, 3.4, 0, 2.76, .06, 3.66).lathe('#ff7a14', [[1.2, 3.54], [.9, 3.72, '#d11a3f'], [.46, 3.92], [.12, 4.12, '#ffc21c'], [.2, 4.24, '#ffc21c'], [.05, 4.4, '#ffc21c'], [0, 4.42, '#ffc21c']], 14); for (const s of [-1, 1]) { for (let i = 0; i < 12; i++) b.put('gem', i % 2 ? '#ffc21c' : '#e8257a', s * 1.36, 3.27, -1.7 + i * .309, .2, .32, .16); for (let i = 0; i < 9; i++) b.put('gem', i % 2 ? '#ffc21c' : '#e8257a', -1.24 + i * .31, 3.27, s * 1.8, .16, .32, .2); }
    b.at(0, .8, 1.35); idol(b); c.mark(0, 0); for (const s of [-1, 1]) for (const z of [-1.5, 1.6]) c.lights.push([s * 1.12, 3.1, 1.3 + z, '#ffc06a', 2.2]); c.lights.push([0, 2.2, -.3, '#ffcf80', 3.4]);
    c.shade([[0, 1.3, 3, 4], ...[-5, -3.6].flatMap(z => [-1.6, 0, 1.6].map(x => [x, z, .8, .8])), ...[[-1.5, -6.6], [1.5, -6.6], [-1.7, -2.1], [.1, -2.2], [1.75, -2], [-2.1, 3.9], [2, 4.1], [-.9, 5.3], [.9, 5.5], [0, 6.7]].map(q => [...q, .8, .8])]); return c;
  },
  wedding(rough) {
    const c = new Crowd(rough), b = c.b, red = '#c8142e', gold = '#ffc83c'; for (const s of [-1, 1]) c.person(s * 1, 0, -6.5, 0, { arms: 'drum', top: red, low: '#fff6e6', turban: gold, drum: '#e8a02a', mo: s < 0 });
    for (const x of [-1.7, -.6, .6, 1.7]) c.person(x, 0, -5 + Math.abs(x) * .15, 0, { arms: 'horn', top: red, low: '#fff6e6', turban: red, hop: .5, mo: x > 0 });
    c.person(-1.5, 0, -3, -.7, { top: '#7a3fb0', low: gold, saree: true }); c.person(0, 0, -3.3, 2.9, { top: '#2d56b3', low: '#4a4456' }); c.person(1.5, 0, -2.9, .7, { top: '#ff7a14', low: '#e8257a', saree: true }); c.person(-.7, 0, -1.9, .4, { top: '#1f8a4c', low: '#fff6e6', turban: '#e8257a', mo: true }); c.person(.9, 0, -1.8, -.4, { top: '#ffd84a', low: '#4a4456' });
    for (const s of [-1, 1]) for (const z of [-4, .9, 5.4]) c.person(s * 2.3, 0, z, 0, { arms: 'lamp', top: '#3b2a4a', low: '#4a4456', hop: .3 });
    c.person(-.8, 0, 4.7, .2, { top: '#e8257a', low: gold, saree: true }); c.person(.8, 0, 4.9, -.2, { top: '#00a39b', low: '#fff6e6', turban: '#ffc21c' }); c.person(0, 0, 6.2, 0, { top: '#fff6e6', low: '#fff6e6', turban: '#e8257a', mo: true });
    c.mark(0, 0); b.at(0, 0, 1.5); const wh = '#fbf4ea', sh = '#e6d9c8'; // the horse, and the groom who waits to get there
    b.put('bead', wh, 0, 1.28, 0, .66, .72, 1.6).put('bead', wh, 0, 1.36, -.55, .56, .66, .62).put('bead', wh, 0, 1.78, -.86, .32, .92, .44, -.5).put('bead', wh, 0, 2.12, -1.16, .27, .3, .56, -.45).put('bead', sh, 0, 2.02, -1.38, .22, .2, .22).put('bead', wh, 0, 1.36, .6, .62, .66, .6); for (const s of [-1, 1]) { b.put('cone', wh, s * .09, 2.36, -1, .09, .2, .07).put('gem', '#1b1020', s * .125, 2.16, -1.2, .04, .07, .07); for (const z of [-.55, .6]) b.put('cyl', wh, s * .19, .56, z, .16, .86, .18).put('cyl', '#5a4034', s * .19, .07, z, .18, .14, .2).put('cyl', gold, s * .19, .3, z, .2, .07, .21); }
    for (let i = 0; i < 6; i++) b.put('gem', '#e0cdb4', 0, 2.22 - i * .16, -.86 + i * .1, .1, .26, .2); b.put('gem', '#e0cdb4', 0, 1.1, .98, .2, .95, .2, .2).put('gem', '#e8257a', 0, 2.52, -1.08, .12, .42, .12).put('box', red, 0, 2.2, -1.13, .3, .05, .5, -.45).put('bead', red, 0, 1.42, .02, .74, .6, .98); for (let i = 0; i < 10; i++) for (const s of [-1, 1]) b.put('gem', gold, s * .37, 1.24, -.42 + i * .1, .08, .14, .08); c.mark(1, .35);
    c.person(0, .78, 1.55, 0, { top: '#fff0cf', low: red, seat: true, turban: red, arms: 'fold', hop: .35, phase: 1 }); b.at(0, .78, 1.55); for (const s of [-1, 1]) b.put('box', red, s * .33, .62, -.1, .18, .62, .24, -.2); for (let i = 0; i < 5; i++) b.put('box', gold, (i - 2) * .06, 1.62, -.19, .03, .34, .02); for (let i = 0; i < 9; i++) { const a = i / 8 * Math.PI; b.put('gem', i % 2 ? red : '#fff6e6', Math.cos(a) * .22, 1.3 - Math.sin(a) * .38, -.2, .12, .12, .1); } c.mark(1, .35);
    c.person(.2, 0, 3.1, 0, { arms: 'fold', top: '#8a1538', low: '#fff6e6', turban: gold, hop: .3, mo: true }); b.at(0, 0, 1.9); b.put('box', gold, .12, 2.5, .8, .05, 2.7, .05, .18).lathe(red, [[1.02, 3.62], [1.02, 3.68, gold], [.8, 3.88, gold], [.5, 4.04], [.1, 4.14, gold], [0, 4.3, gold]], 14); for (let i = 0; i < 14; i++) b.put('gem', gold, Math.cos(i / 14 * TAU) * 1.02, 3.55, Math.sin(i / 14 * TAU) * 1.02, .13, .22, .13); c.mark(1, .2);
    c.lights.push([0, 3.4, 1.9, '#ffb0c8', 2.6]); c.shade([[0, 1.6, 1.3, 2.6], ...[[-1, -6.5], [1, -6.5], [-1.7, -4.8], [-.6, -5], [.6, -5], [1.7, -4.8], [-1.5, -3], [0, -3.3], [1.5, -2.9], [-.7, -1.9], [.9, -1.8], [-.8, 4.7], [.8, 4.9], [0, 6.2], [.2, 3.1], ...[-4, .9, 5.4].flatMap(z => [[-2.3, z], [2.3, z]])].map(q => [...q, .8, .8])]); return c;
  },
};

/* ---------- Many small lights in one draw call: bulbs, flames, sparks, rockets ---------- */
function lightDots(scene, n, night) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), g = new THREE.BufferGeometry(), a = [[pos, 'position', 3], [col, 'color', 3], [size, 'size', 1]].map(([d, k, q]) => { const t = new THREE.BufferAttribute(d, q); g.setAttribute(k, t); return t; }), high = { value: 800 };
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uHigh: high, uNight: night ? air.night : { value: 1 } }, vertexShader: 'attribute float size;attribute vec3 color;uniform float uHigh;varying vec3 vC;void main(){vC=color;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(180.,size*uHigh*projectionMatrix[1][1]*.5/max(.1,-p.z));}', fragmentShader: 'varying vec3 vC;uniform float uNight;void main(){float d=length(gl_PointCoord-.5)*2.,k=max(0.,1.-d);gl_FragColor=vec4(vC*(k*k*.75+smoothstep(.8,1.,k)*.8)*(.12+.88*uNight),1.);}' }));
  m.frustumCulled = false; m.renderOrder = 43; m.visible = false; scene.add(m); const c = new THREE.Color(); let k = 0;
  return { m, high, n, begin() { k = 0; }, add(x, y, z, colour, s, bright = 1) { if (k >= n) return; c.set(colour); pos.set([x, y, z], k * 3); col.set([c.r * bright, c.g * bright, c.b * bright], k * 3); size[k++] = s; }, end() { g.setDrawRange(0, k); m.visible = k > 0; if (k) for (const t of a) t.needsUpdate = true; } };
}

/* ---------- Everything together ---------- */
export function makeFestival(scene, { sfx, puff, splash, keep, posts, calm }) { // keep: places that must stay free (flat). posts: police posts (flat)
  const over = [], side = [], cross = [], R = rng(61), free = (f, m) => keep.every(k => Math.hypot(k[0] - f[0], k[1] - f[1]) > m), spot = (f, up, turn = 0) => { const w = warp(...f), h = heading(...bendDir(...f, up ? 0 : 1, up ? 1 : 0)); return { x: w[0], z: w[1], h: h + turn }; };
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { cross.push(spot([line(i), line(j)], true)); for (const d of [1, 2]) if (hasRoad(i, j, d)) {
    const up = d == 2, at = (t, o) => up ? [line(i) + o, line(j) + t] : [line(i) + t, line(j) + o], rail = t => !up && i == RAIL.c && Math.abs(t - P / 2) < 13;
    for (const t of [10, 22.7, 35.3, 48]) if (!rail(t)) over.push(spot(at(t, 0), up));
    for (const t of [9.5, 16.5, 23.5, 34, 41, 48.5]) for (const s of [-1, 1]) { const f = at(t, s * 6.05); if (!rail(t) && free(f, 4.6) && !touch(...f, .5)) side.push(spot(f, up)); }
  } }
  const still = lightDots(scene, 620, true), lively = lightDots(scene, 560, false), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V().set(1, 1, 1), W = V(), UP = V().set(0, 1, 0), store = {};
  const copies = (geometry, material, n) => { const m = new THREE.InstancedMesh(geometry, material, n); m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; scene.add(m); return m; };
  const rug = copies(rangoli(4.6), signMat, 36); rug.renderOrder = 36; // rangoli on the crossings
  const balls = copies(new THREE.IcosahedronGeometry(.5, 1), new THREE.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: .12 }), 8), rings = copies(new THREE.RingGeometry(.78, 1, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: .9, depthWrite: false }), 4), petals = copies(new THREE.OctahedronGeometry(.5), new THREE.MeshLambertMaterial(), 70), tone = new THREE.Color(); rings.renderOrder = 39; for (const m of [balls, rings, petals]) m.setColorAt(0, tone);
  const fill = (m, list, f) => { let k = 0; for (const o of list) { if (k >= m.instanceMatrix.count) break; const c = f(o); m.setMatrixAt(k, M); if (c) m.setColorAt(k, tone.set(c)); k++; } m.count = k; m.visible = k > 0; if (k) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } };
  const decor = k => store[k] ||= ['over', 'side'].map((w, i) => { const b = new Build(), l = DECOR[k][w](b), m = copies(b.mesh(false).geometry, WALL, i ? 28 : 9); return { m, l }; });
  const crowds = {}, crowd = k => crowds[k] ||= (() => { const g = new THREE.Group(), c = MAKE[k](), fine = c.mesh(), rough = MAKE[k](true).mesh(); g.add(fine, rough); g.visible = false; scene.add(g); return { m: g, fine, rough, lights: c.lights }; })();
  const F = { kind: null, walk: null, tricks: [], joined: 0, sparks: [], petals: [], tick: 0, rest: 3, boom: 1, seen: [1e9, 0, 0], time: 0 };
  const burst = (n, at, speed, life, colours, size, up = 0, spread = 1, drop = 5) => { for (let i = 0; i < n; i++) { if (F.sparks.length > 440) F.sparks.shift(); const y = Math.random() * 2 - 1, a = Math.random() * TAU, r = Math.sqrt(1 - y * y), v = speed * (.75 + Math.random() * .35); F.sparks.push({ x: at[0], y: at[1], z: at[2], vx: Math.cos(a) * r * v * spread, vy: y * v * spread + up * (.7 + Math.random() * .5), vz: Math.sin(a) * r * v * spread, t: 0, life: life * (.7 + Math.random() * .5), c: any(colours), size, drop }); } };

  /* Where the crowd is. flat street: a (start), D (direction), t (metres walked) */
  const place = () => { const w = F.walk, l = [w.D[1], -w.D[0]], f = [w.a[0] + w.D[0] * w.t + l[0] * LEFT, w.a[1] + w.D[1] * w.t + l[1] * LEFT]; [w.x, w.z] = warp(...f); w.h = heading(...bendDir(...f, ...w.D)); w.f = f; };
  const local = (x, z) => { const w = F.walk, s = Math.sin(w.h), c = Math.cos(w.h), dx = x - w.x, dz = z - w.z; return [dx * c + dz * s, dx * s - dz * c]; }; // right of it, in front of it

  return Object.assign(F, {
    set(kind) { // called with every new order
      if (F.kind == kind) return; if (F.kind) for (const { m } of decor(F.kind)) { m.count = 0; m.visible = false; } F.kind = kind; F.off(); F.tricks.length = 0; F.rest = 3; F.seen = [1e9, 0, 0]; air.holi.value = kind == 'holi' ? 1 : 0; F.dye = kind == 'holi' ? .45 : 0;
    },
    off() { if (F.walk) crowd(F.walk.kind).m.visible = false; F.walk = null; F.joined = 0; },
    // Puts the procession on the way from the shop to the customer, walking towards you. Never where somebody has to stop, on the railway, or in front of your eyes
    call(points, me, stops) {
      F.off(); if (!MAKE[F.kind]) return; const fit = [];
      for (let k = 1; k < points.length; k++) { const p = points[k - 1], q = points[k], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < P - 1) continue; const D = [Math.sign(Math.round(p[0] - q[0])), Math.sign(Math.round(p[1] - q[1]))], n = Math.round(l / P);
        for (let i = 0; i < n; i++) { const a = [q[0] + D[0] * P * i, q[1] + D[1] * P * i], mid = [a[0] + D[0] * P / 2, a[1] + D[1] * P / 2], inside = f => Math.abs(f[0] - mid[0]) < (D[0] ? P / 2 - 2 : 7) && Math.abs(f[1] - mid[1]) < (D[1] ? P / 2 - 2 : 7); if ((D[0] && Math.abs(mid[0] - RAIL.x) < 9) || stops.some(inside) || posts.some(inside)) continue; const w = warp(...mid), d = Math.hypot(w[0] - me.x, w[1] - me.z); if (d > 62) fit.push({ a, D, d, mid }); } }
      const w = any(fit); if (!w) return; F.walk = { kind: F.kind, a: w.a, D: w.D, mid: w.mid, t: 20, x: 0, z: 0, h: 0, start: 20 }; place(); return F.walk;
    },
    again() { F.tricks.length = 0; F.rest = 3; F.party = 0; if (F.walk) { F.walk.t = F.walk.start; F.joined = 0; place(); } },
    shuts(a, b) { const w = F.walk; return !!w && Math.abs((line(a[0]) + line(b[0])) / 2 - w.mid[0]) < 1 && Math.abs((line(a[1]) + line(b[1])) / 2 - w.mid[1]) < 1; }, // no autos on this street
    inStreet(f, m = 0) { const w = F.walk; return !!w && Math.abs(f[0] - w.mid[0]) < (w.D[0] ? P / 2 : 7) + m && Math.abs(f[1] - w.mid[1]) < (w.D[1] ? P / 2 : 7) + m; },
    gap(x, z) { if (!F.walk) return 1e9; const [a, b] = local(x, z), u = Math.max(0, Math.abs(a) - WIDE), v = Math.max(0, Math.abs(b) - LONG); return Math.hypot(u, v); },
    push(x, z, r) { // the nearest place outside the crowd: [x, z, normal x, normal z], or nothing when it is already outside
      const w = F.walk; if (!w || Math.hypot(x - w.x, z - w.z) > 9 + r) return null; const [a, b] = local(x, z), ca = clamp(a, -WIDE, WIDE), cb = clamp(b, -LONG, LONG); let da = a - ca, db = b - cb, l = Math.hypot(da, db); if (l >= r) return null;
      if (l < 1e-6) { const u = WIDE - Math.abs(a), v = LONG - Math.abs(b); if (u < v) { da = Math.sign(a) || -1; db = 0; l = -u; } else { da = 0; db = Math.sign(b) || 1; l = -v; } } else { da /= l; db /= l; }
      const s = Math.sin(w.h), c = Math.cos(w.h), nx = da * c + db * s, nz = da * s - db * c, m = r - l; return [x + nx * m, z + nz * m, nx, nz];
    },
    /* One step of the ride. me: { x, z, h, v, y, riding }. way(d): the place d metres further on. Tells what happened: [what, x, z] */
    step(dt, me, way, road) {
      const out = []; F.time += dt; if (F.party > 0) F.party -= dt; if (!F.kind) return out; const w = F.walk;
      if (w) { const [a, b] = local(me.x, me.z); if (w.t < P - 18 && !(Math.abs(a) < WIDE + .8 && b > 0 && b < LONG + 3.5)) { w.t += .8 * dt; place(); } const d = F.gap(me.x, me.z); if (me.riding && !w.joined) { F.joined = d < 3.2 && Math.abs(me.v) < 4.5 ? F.joined + dt : Math.max(0, F.joined - dt); if (F.joined > 1.8) { w.joined = true; F.party = 4; F.petal(60, me); out.push(['join', me.x, me.z]); } } }
      const fx = Math.sin(me.h), fz = -Math.cos(me.h); if (me.riding && me.v > 4.5 && (F.kind == 'holi' || F.kind == 'diwali') && (F.rest -= dt) <= 0 && F.tricks.length < 3) F.kind == 'holi' ? F.throwOne(me, fx, fz, road) : F.lightOne(me, way, road);
      for (let i = F.tricks.length - 1; i >= 0; i--) {
        const o = F.tricks[i], d = Math.hypot(o.x - me.x, o.z - me.z); o.t += dt;
        if (o.k == 'balloon') { if (o.t < o.fly) continue; F.tricks.splice(i, 1); out.push([d < 1.35 && me.y < .9 && me.riding ? 'splat' : d < 4 && me.riding ? 'dodge' : 'miss', o.x, o.z, o.c]); splash(o.x, o.z, 1.7 + Math.random() * .7, o.c); puff(o.x, .3, o.z, 4, .8, o.c); sfx(d < 25 ? 'balloon' : ''); continue; }
        if (o.k == 'chakri') { const a = o.t * 2.1; o.x = o.x0 + Math.sin(a) * .7; o.z = o.z0 + Math.cos(a * 1.3) * .7; }
        if (!o.hit && o.t > .3 && d < (o.k == 'chakri' ? 1.15 : 1) && me.y < .9 && me.riding) { o.hit = true; burst(26, [o.x, .3, o.z], 4, .5, FIRE[0], .3, 2); out.push(['bang', o.x, o.z]); }
        else if (!o.hit && !o.past && d < 2.9 && me.riding && (o.x - me.x) * fx + (o.z - me.z) * fz < 0) { o.past = true; out.push(['dodge', o.x, o.z]); }
        if (o.t > o.life || d > 75) F.tricks.splice(i, 1);
      }
      return out;
    },
    throwOne(me, fx, fz, road) { // a balloon that comes down where you will be, more or less
      F.rest = 2.6 + Math.random() * 2.4; const T = 1.55, off = rnd(2.3), v = Math.min(me.v, 15), x = me.x + fx * v * T - fz * off, z = me.z + fz * v * T + fx * off; if (!road(x, z)) { F.rest = .5; return; }
      const s = Math.random() < .5 ? -1 : 1; F.tricks.push({ k: 'balloon', x, z, sx: x - fz * s * 8 + fx * 3, sz: z + fx * s * 8 + fz * 3, t: 0, fly: T, c: any(GULAL) });
    },
    lightOne(me, way, road) { // a firework on the road ahead, with a free side to pass
      F.rest = 3.2 + Math.random() * 2.6; const p = way(24 + me.v * .9), q = way(27 + me.v * .9); if (!p) return; const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, off = 1.4 + rnd(2.2), x = p[0] + (q[1] - p[1]) / l * off, z = p[1] - (q[0] - p[0]) / l * off; if (l < 2 || !road(x, z) || F.tricks.some(o => Math.hypot(o.x - x, o.z - z) < 12)) { F.rest = .6; return; }
      const k = Math.random() < .55 ? 'chakri' : 'anar'; F.tricks.push({ k, x, z, x0: x, z0: z, t: 0, life: 7, c: any(FIRE) }); sfx('fizz');
    },
    petal(n, at) { for (let i = 0; i < n; i++) { if (F.petals.length > 69) F.petals.shift(); F.petals.push({ x: at.x + rnd(3), y: 3 + Math.random() * 3.2, z: at.z + rnd(3), a: Math.random() * TAU, v: .9 + Math.random() * .7, s: .1 + Math.random() * .1, c: F.kind == 'wedding' ? any(['#ff5c8a', '#d11a3f', '#fff0f4']) : any(['#ff8a1c', '#ffc21c', '#ff5c8a']) }); } },
    /* Only looks. eye: the camera, high: height of the picture in dots */
    draw(dt, me, eye, high, far, wide = 1.05) { // wide: how far to the side the camera sees, per metre ahead
      still.high.value = lively.high.value = high; air.dye.value += ((F.kind == 'holi' ? F.dye : 0) - air.dye.value) * Math.min(1, dt * 3);
      if (!F.kind) { if (still.m.visible || rug.visible) { still.begin(); still.end(); rug.count = 0; rug.visible = false; } }
      else {
        const dx = me.x - eye.x, dz = me.z - eye.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
        if (Math.hypot(F.seen[0] - me.x, F.seen[1] - me.z) > 3 || Math.abs(Math.sin((F.seen[2] - Math.atan2(ux, uz)) / 2)) > .08) { // which decorations are near and in view
          F.seen = [me.x, me.z, Math.atan2(ux, uz)]; still.begin(); const pick = (list, reach, n) => list.map(o => [o, Math.hypot(o.x - me.x, o.z - me.z)]).filter(([o, d]) => { if (d > reach) return false; const a = (o.x - eye.x) * ux + (o.z - eye.z) * uz, b = Math.abs((o.x - eye.x) * uz - (o.z - eye.z) * ux); return a > -7 && b < a * wide + 9; }).sort((a, b) => a[1] - b[1]).slice(0, n).map(q => q[0]);
          decor(F.kind).forEach(({ m, l: lights }, i) => { const list = pick(i ? side : over, (i ? 46 : 62) * far, m.instanceMatrix.count); fill(m, list, o => { M.compose(W.set(o.x, 0, o.z), Q.setFromAxisAngle(UP, -o.h), S); }); for (const o of list) { const c = Math.cos(o.h), s = Math.sin(o.h); for (const [x, y, z, colour, size] of lights) still.add(o.x + x * c - z * s, y, o.z + x * s + z * c, colour, size); } });
          fill(rug, F.kind == 'holi' ? [] : pick(cross, 90, 9), o => { M.compose(W.set(o.x, .03, o.z), Q.setFromAxisAngle(UP, -o.h), S); }); still.end();
        }
      }
      const w = F.walk; if (w) { const c = crowd(w.kind); const d = Math.hypot(w.x - me.x, w.z - me.z); c.m.visible = d < 95; c.rough.visible = !(c.fine.visible = d < 25); c.m.position.set(w.x, 0, w.z); c.m.rotation.y = -w.h; F.tick += dt; beat.value = F.tick * 2.1; }
      // Balloons, spinners and fountains
      fill(balls, F.tricks, o => { if (o.k == 'balloon') { const t = Math.min(1, o.t / o.fly); M.compose(W.set(lerp(o.sx, o.x, t), 6.5 * (1 - t) + Math.sin(t * Math.PI) * 3 + .15, lerp(o.sz, o.z, t)), Q.identity(), S.set(.5, .58, .5)); } else M.compose(W.set(o.x, o.k == 'anar' ? .2 : .1, o.z), Q.setFromAxisAngle(UP, o.t * 14), o.k == 'anar' ? S.set(.34, .5, .34) : S.set(.62, .1, .62)); S.set(1, 1, 1); return o.k == 'balloon' ? o.c : o.c[0]; });
      fill(rings, F.tricks.filter(o => o.k == 'balloon'), o => { const k = 1.35 * (1.7 - .7 * Math.min(1, o.t / o.fly)); M.compose(W.set(o.x, .06, o.z), Q.identity(), S.set(k, 1, k)); S.set(1, 1, 1); return o.c; });
      for (const o of F.tricks) if (o.k != 'balloon') { o.fire = (o.fire || 0) + dt; if (o.fire > .03) { o.fire = 0; if (o.k == 'anar') burst(5, [o.x, .45, o.z], 1.3, .95, o.c, .26, 6.6, 1, 11); else for (let i = 0; i < 3; i++) { const a = o.t * 15 + i * 2.1; F.sparks.push({ x: o.x + Math.cos(a) * .3, y: .16, z: o.z + Math.sin(a) * .3, vx: -Math.sin(a) * 5.5, vy: .7, vz: Math.cos(a) * 5.5, t: 0, life: .34, c: any(o.c), size: .24, drop: 4 }); } } }
      // Fireworks in the sky, ahead of you
      if ((F.kind == 'diwali' || (F.kind == 'wedding' && air.night.value > .4)) && (F.boom -= dt) <= 0) { F.boom = F.kind == 'diwali' ? .55 + Math.random() * .8 : 2.5 + Math.random() * 3; const a = Math.atan2(me.x - eye.x, me.z - eye.z) + rnd(.75), d = 75 + Math.random() * 60, x = me.x + Math.sin(a) * d, z = me.z + Math.cos(a) * d; F.rocket = [...(F.rocket || []), { x, z, y: 8, top: 5 + d * (.17 + Math.random() * .11), c: any(FIRE) }].slice(-4); }
      F.rocket = (F.rocket || []).filter(o => { o.y += 34 * dt; if (o.y < o.top) return true; burst(calm ? 30 : 58, [o.x, o.top, o.z], 13, 1.5, o.c, 1.5, 0, 1, 5); sfx('boom'); return false; });
      lively.begin(); for (const o of F.rocket) for (let i = 0; i < 4; i++) lively.add(o.x, o.y - i * 1.1, o.z, '#ffd890', 1.3 - i * .25, .9 - i * .2);
      if (w) { const c = Math.cos(w.h), s = Math.sin(w.h), k = .2 + .8 * air.night.value; if (crowd(w.kind).m.visible) for (const [x, y, z, colour, size] of crowd(w.kind).lights) lively.add(w.x + x * c - z * s, y, w.z + x * s + z * c, colour, size, k); }
      for (let i = F.sparks.length - 1; i >= 0; i--) { const o = F.sparks[i]; o.t += dt; if (o.t >= o.life) { F.sparks.splice(i, 1); continue; } const q = 1 - .9 * dt; o.vx *= q; o.vz *= q; o.vy = o.vy * q - o.drop * dt; o.x += o.vx * dt; o.y = Math.max(.05, o.y + o.vy * dt); o.z += o.vz * dt; const k = 1 - o.t / o.life; lively.add(o.x, o.y, o.z, o.c, o.size * (.45 + .55 * k), Math.min(1, k * 1.6)); } lively.end();
      F.petals = F.petals.filter(o => (o.y -= o.v * dt) > .03); fill(petals, F.petals, o => { M.compose(W.set(o.x + Math.sin(F.time * 2 + o.a) * .3, o.y, o.z + Math.cos(F.time * 1.6 + o.a) * .3), Q.setFromAxisAngle(UP, F.time * 3 + o.a), S.set(o.s, o.s * .35, o.s * .8)); S.set(1, 1, 1); return o.c; });
    },
  });
}
