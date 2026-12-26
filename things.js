/* Models made in code: the six deliveries, block people, motorbikes and things on the road. The scooter is in scooter.js, autos and animals in traffic.js.
   Any of these can be replaced by a Blender .glb later. Keep the same size and facing (-z is forward). */
import * as THREE from 'three';
import { Build, rng } from './kit.js';
import { ITEMS } from './orders.js';

/* ---------- Deliveries. Each one stands on y = 0 and fits the "half" size in orders.js ---------- */
const TAU = Math.PI * 2;
const ring = (n, f) => { for (let i = 0; i < n; i++) f(Math.cos(i / n * TAU), Math.sin(i / n * TAU), i / n * TAU, i); };
export const DRAW = {
  biryani(b, big) { // clay handi, dough seal, red cloth on the lid, marigolds
    const clay = '#b9602c', dark = '#96481f';
    b.lathe(clay, [[0, 0], [.13, 0], [.22, .04], [.285, .12], [.3, .19], [.27, .265, dark], [.215, .3], [.205, .32], [.235, .345], [.235, .36], [0, .36]], 24);
    for (const y of [.13, .22]) ring(20, (x, z, a, i) => b.put(big ? 'gem' : 'bead', i % 2 ? '#fff0cf' : '#ffc21c', x * (y < .2 ? .291 : .296), y, z * (y < .2 ? .291 : .296), .03, .03, .03));
    b.lathe('#f0d9a4', [[.215, .335], [.25, .35], [.245, .375], [.2, .385]], 24);
    b.lathe('#d3202f', [[.262, .345], [.255, .375], [.2, .41], [.12, .44], [.05, .455], [.035, .47], [.06, .5], [.03, .515], [0, .515]], 32, 0, 0, 0, .05, 8);
    b.lathe('#ffc21c', [[.05, .462], [.058, .47], [.05, .478]], 14);
    ring(18, (x, z, a, i) => b.put('bead', i % 2 ? '#ff8a1c' : '#ffc21c', x * .272, .3 + Math.sin(a * 3) * .012, z * .272, .056, .05, .056));
  },
  pizza(b) { // six boxes, never quite straight
    const R = rng(4);
    for (let i = 0; i < 6; i++) {
      const y = .044 + i * .088, a = (R() - .5) * .3, x = (R() - .5) * .04, z = (R() - .5) * .04, red = i % 2 ? '#d8342a' : '#1f7a46';
      b.box('#e9c793', x, y, z, .52, .082, .52, 0, a).box(red, x, y, z, .524, .026, .524, 0, a).box('#fff6dc', x, y + .042, z, .5, .004, .5, 0, a);
      if (i == 5) {
        const t = y + .046; b.put('disc', '#c98139', x, t, z, .4, .01, .4).put('disc', '#ffd35c', x, t + .004, z, .35, .01, .35);
        ring(6, (u, w, q) => b.put('disc', '#d8342a', x + u * .11, t + .009, z + w * .11, .07, .008, .07)); b.put('disc', '#d8342a', x, t + .009, z, .07, .008, .07);
        ring(5, (u, w) => b.put('bead', '#3f9142', x + u * .055 + .02, t + .012, z + w * .055 - .02, .03, .012, .02));
      }
    }
    for (const s of [-1, 1]) b.box('#8a5a2c', s * .1, .268, .266, .02, .53, .01).box('#8a5a2c', s * .1, .268, -.266, .02, .53, .01);
  },
  dabba(b) { // steel tiffin tower
    const steel = '#c3ccd3', hi = '#eef3f6', lo = '#8e9aa4';
    for (let i = 0; i < 4; i++) {
      const y = i * .165;
      b.lathe(steel, [[.15, y], [.176, y + .015, lo], [.18, y + .03], [.18, y + .06, hi], [.18, y + .085], [.18, y + .135, lo], [.188, y + .142, hi], [.188, y + .158, lo], [.176, y + .165], [0, y + .165]], 24);
      b.lathe(['#e8257a', '#ffc21c', '#00a39b', '#ff8a1c'][i], [[.1812, y + .088], [.1812, y + .104]], 24);
    }
    b.lathe(hi, [[.186, .66], [.18, .69], [.12, .715, steel], [.03, .722], [.03, .74], [0, .742]], 24);
    for (const s of [-1, 1]) { b.box(lo, s * .195, .37, 0, .016, .74, .045).box(hi, s * .2, .12, 0, .022, .05, .06); b.box(lo, s * .1, .765, 0, .2, .016, .04, 0, 0, -s * .3); }
    b.box('#7a1f6b', 0, .79, 0, .13, .035, .05);
  },
  eggs(b, big) { // five trays, eggs all the way up
    for (let i = 0; i < 5; i++) {
      const y = i * .078, c = i % 2 ? '#8f86a8' : '#a49bbb', top = i == 4;
      b.box(c, 0, y + .022, 0, .54, .044, .54); for (const s of [-1, 1]) b.box(c, s * .262, y + .045, 0, .02, .03, .54).box(c, 0, y + .045, s * .262, .54, .03, .02);
      for (let u = 0; u < 5; u++) for (let v = 0; v < 5; v++) if (top || u % 4 == 0 || v % 4 == 0) b.put(big && !top ? 'gem' : 'bead', (u * 3 + v * 5 + i) % 4 ? '#fff3e0' : '#e9c4a0', (u - 2) * .098, y + .072 + (top ? .008 : 0), (v - 2) * .098, .08, top ? .11 : .075, .08);
    }
    for (const s of [-1, 1]) b.box('#e8257a', s * .13, .2, .273, .022, .4, .008).box('#e8257a', s * .13, .2, -.273, .022, .4, .008);
  },
  cake(b) { // two tiers, drips, cherries and candles
    b.lathe('#ffc21c', [[.26, 0], [.27, .008], [.265, .022], [0, .022]], 28);
    b.lathe('#ff9cc6', [[.225, .022], [.232, .05], [.232, .2], [.215, .222, '#fff6e6'], [0, .225]], 28);
    b.lathe('#fff6e6', [[.14, .22], [.146, .24], [.146, .37], [.132, .388, '#ff9cc6'], [0, .39]], 24);
    ring(14, (x, z, a, i) => { const l = [.09, .05, .075, .04][i % 4]; b.put('bead', '#fff6e6', x * .226, .212 - l / 2, z * .226, .062, l + .05, .03, 0, -a + Math.PI / 2); });
    ring(9, (x, z, a, i) => { const l = [.07, .04, .055][i % 3]; b.put('bead', '#ff9cc6', x * .141, .38 - l / 2, z * .141, .054, l + .04, .03, 0, -a + Math.PI / 2); });
    ring(8, (x, z) => b.put('bead', '#fff', x * .186, .238, z * .186, .066, .045, .066).put('bead', '#d8142f', x * .186, .268, z * .186, .046, .046, .046));
    ring(18, (x, z) => b.put('bead', '#e8257a', x * .236, .038, z * .236, .045, .04, .045));
    ring(5, (x, z, a, i) => { x *= .078; z *= .078; b.put('cyl', ['#3fb1cf', '#ffc21c', '#4aa33a', '#e8257a', '#7a3fb0'][i], x, .45, z, .02, .13, .02).put('bead', '#ff8a1c', x, .537, z, .032, .062, .032).put('bead', '#fff3a8', x, .53, z, .02, .034, .02); });
    b.put('bead', '#d8142f', 0, .415, 0, .055, .055, .055);
  },
  shaadi(b) { // wedding cake: three floors, marigolds, and the couple on top
    b.lathe('#ffc21c', [[.28, 0], [.29, .008], [.285, .024], [0, .024]], 24);
    for (const [r, y, h, c, d] of [[.25, .024, .24, '#fff6e6', '#ff9cc6'], [.18, .264, .2, '#ff9cc6', '#fff6e6'], [.115, .464, .17, '#fff6e6', '#ff9cc6']]) {
      b.lathe(c, [[r - .006, y], [r, y + .03], [r, y + h - .025], [r - .014, y + h, d], [0, y + h + .003]], 22); const n = Math.round(r * 44);
      ring(n, (x, z, a, i) => b.put('gem', i % 2 ? '#ff8a1c' : '#ffc21c', x * (r + .008), y + .02, z * (r + .008), .056, .05, .056)); ring(n, (x, z, a, i) => { const l = [.07, .04, .055][i % 3]; b.put('gem', d, x * r, y + h - .015 - l / 2, z * r, .055, l + .05, .035, 0, -a + Math.PI / 2); });
    }
    for (const [x, body, hat] of [[-.042, '#d11a3f', '#ffc21c'], [.042, '#fff0cf', '#d3202f']]) b.put('cone', body, x, .69, 0, .085, .12, .085).put('bead', '#9a5f3c', x, .765, 0, .055, .055, .055).put('bead', hat, x, .79, .006, .062, .034, .062);
    ring(7, (x, z, a, i) => { if (i % 7 != 5) b.put('gem', i % 2 ? '#d11a3f' : '#ffc21c', x * .075, .69 + z * .0, z * .075 + .02, .03, .03, .03); });
  },
  tv(b) { // the old family television, with a lace cloth and an antenna
    const wood = '#8a5a2c', dark = '#5f3b1c'; for (const x of [-.2, .2]) for (const z of [-.13, .13]) b.put('cyl', '#2b2b38', x, .02, z, .04, .04, .04);
    b.box(wood, 0, .225, 0, .58, .37, .4).box(dark, 0, .225, .203, .54, .33, .01).box(dark, 0, .225, -.21, .4, .28, .03);
    for (const s of [-1, 1]) { const z = s * .21; b.box('#e9e0cb', s > 0 ? -.07 : 0, .23, z, .36, .28, .02).box('#17324a', s > 0 ? -.07 : 0, .23, z + s * .012, .31, .23, .012).box('#3fae5a', s > 0 ? -.07 : 0, .18, z + s * .02, .3, .12, .004).box('#e8c98a', s > 0 ? -.07 : 0, .2, z + s * .023, .06, .15, .003).put('bead', '#ffffff', s > 0 ? -.03 : .04, .27, z + s * .022, .03, .03, .008); }
    for (const [y, r] of [[.33, .05], [.26, .05]]) b.put('cyl', '#c9d2d8', .2, y, .215, r, .03, r, Math.PI / 2); for (let i = 0; i < 4; i++) b.box('#2b1a0c', .2, .19 - i * .025, .21, .09, .01, .006);
    b.box('#fff6e6', 0, .414, 0, .4, .008, .42).box('#e8257a', 0, .419, 0, .3, .004, .3).box('#fff6e6', 0, .38, .207, .4, .07, .008).box('#fff6e6', 0, .38, -.229, .4, .07, .008);
    b.put('bead', '#2b2b38', 0, .43, 0, .12, .05, .12); for (const s of [-1, 1]) b.box('#c9d2d8', s * .09, .53, 0, .012, .24, .012, 0, 0, -s * .85).put('bead', '#e8251a', s * .18, .61, 0, .028, .028, .028);
  },
  kulfi(b) { // red clay matka full of ice, kulfis on sticks, a wet cloth around it
    b.lathe('#c0502a', [[0, 0], [.12, 0], [.22, .05], [.275, .14], [.28, .2], [.25, .29, '#a03e1e'], [.205, .335], [.2, .37], [.225, .395], [.2, .4], [.17, .37]], 24);
    b.lathe('#e8257a', [[.279, .15], [.291, .165], [.292, .235], [.275, .25]], 24); ring(16, (x, z, a, i) => b.put('gem', i % 2 ? '#fff6dc' : '#ffc21c', x * .291, .2, z * .291, .04, .05, .04));
    b.put('bead', '#e6f7ff', 0, .36, 0, .38, .1, .38); ring(7, (x, z) => b.box('#cdeefb', x * .13, .41, z * .13, .07, .06, .07, x, z * 2, .4));
    ring(6, (x, z, a, i) => { const c = ['#fff0cf', '#ffd9a0', '#a8d86a'][i % 3]; b.put('cone', c, x * .085, .47, z * .085, .1, .2, .1, z * .25, 0, -x * .25).put('cyl', '#d9a860', x * .125, .595, z * .125, .016, .09, .016, z * .25, 0, -x * .25); });
  },
  thandai(b) { // a steel tray: a big jug in the middle, glasses with froth, pistachio and rose petals
    const steel = '#c3ccd3', hi = '#eef3f6'; b.lathe(steel, [[.27, 0], [.285, .012, hi], [.29, .04], [.27, .03], [0, .024]], 26);
    ring(9, (x, z, a, i) => { x *= .205; z *= .205; b.lathe(hi, [[.034, .025], [.047, .175]], 10, x, 0, z).lathe('#fff3cf', [[.0471, .16], [.044, .186], [0, .192]], 10, x, 0, z).put('gem', i % 2 ? '#5cb84a' : '#ff5c9a', x + .01, .196, z, .03, .018, .03); });
    b.lathe(steel, [[.07, .024], [.105, .07, hi], [.115, .16], [.09, .27, hi], [.07, .33], [.095, .39, hi], [.08, .385], [0, .36, '#fff3cf']], 20); b.lathe('#e8257a', [[.1165, .14], [.1165, .19]], 20); ring(8, (x, z, a, i) => b.put('gem', i % 2 ? '#ff8a1c' : '#ffc21c', x * .088, .3, z * .088, .045, .045, .045));
  },
  modak(b) { // a brass thali with banana leaf and a hill of modaks
    b.lathe('#ffc21c', [[.26, 0], [.285, .01], [.292, .045], [.275, .035], [0, .028]], 26); ring(7, (x, z, a) => b.put('gem', '#3f9142', x * .19, .045, z * .19, .26, .03, .13, 0, -a, 0));
    const one = (x, y, z, k = 1) => b.lathe('#fff6e6', [[.02 * k, y], [.066 * k, y + .022 * k], [.07 * k, y + .05 * k, '#fff0d4'], [.044 * k, y + .086 * k], [.014 * k, y + .118 * k, '#ffe2b0'], [0, y + .136 * k, '#ffd08a']], 12, x, 0, z, .07, 6);
    ring(9, (x, z) => one(x * .195, .045, z * .195)); ring(4, (x, z) => one(x * .08, .045, z * .08)); ring(6, (x, z) => one(x * .125, .128, z * .125)); ring(3, (x, z) => one(x * .062, .205, z * .062)); one(0, .275, 0, 1.15);
    ring(22, (x, z, a, i) => b.put('gem', i % 2 ? '#ff8a1c' : '#ffc21c', x * .272, .055, z * .272, .06, .05, .06)); ring(5, (x, z, a, i) => b.put('gem', '#d11a3f', x * .235, .1, z * .235 + .01, .035, .03, .035));
  },
  mithai(b) { // boxes with gold ribbon, and an open one full of laddoos on top
    for (const [i, [c, d, w, a]] of [['#d11a3f', '#ffc21c', .52, 0], ['#7a3fb0', '#ff8fc0', .48, .16], ['#00837f', '#ffc21c', .44, -.1]].entries()) { const y = .065 + i * .132; b.box(c, 0, y, 0, w, .12, w, 0, a).box(d, 0, y + .054, 0, w + .014, .026, w + .014, 0, a).box('#ffc21c', 0, y, 0, .05, .124, w + .012, 0, a).box('#ffc21c', 0, y, 0, w + .012, .124, .05, 0, a); }
    const y = .396; b.box('#fff6dc', 0, y + .02, 0, .42, .04, .42).box('#e8257a', 0, y + .05, .2, .42, .06, .02).box('#e8257a', 0, y + .05, -.2, .42, .06, .02).box('#e8257a', .2, y + .05, 0, .02, .06, .42).box('#e8257a', -.2, y + .05, 0, .02, .06, .42);
    for (let u = 0; u < 3; u++) for (let v = 0; v < 3; v++) { const x = (u - 1) * .122, z = (v - 1) * .122; (u + v) % 2 ? b.box(u % 2 ? '#8fd06a' : '#ff9cc6', x, y + .075, z, .1, .07, .1, 0, .2).box('#eef3f6', x, y + .112, z, .07, .004, .07, 0, .2) : b.put('ball', '#ffab2e', x, y + .092, z, .118, .118, .118).put('gem', '#5cb84a', x, y + .152, z, .03, .014, .03); } b.put('ball', '#ffab2e', .02, y + .185, .01, .118, .118, .118);
  },
  safa(b) { // five turbans, wrapped and ready, the best one on top
    ['#e8257a', '#ffc21c', '#1f8a4c', '#ff7a14', '#d11a3f'].forEach((c, i) => { const y = i * .108, x = (i % 2 - .5) * .02, k = 1 - i * .03, two = ['#ffc21c', '#e8257a', '#ffd84a', '#fff6e6', '#ffc21c'][i]; b.lathe(c, [[.15 * k, y], [.225 * k, y + .03], [.24 * k, y + .07, two], [.215 * k, y + .112], [.12 * k, y + .135], [0, y + .14]], 22, x, 0, 0, .035, 7); });
    b.put('gem', '#ffc21c', 0, .56, -.17, .09, .13, .05).put('gem', '#fff6e6', 0, .64, -.13, .07, .2, .04, .2).put('bead', '#d11a3f', 0, .555, -.195, .04, .04, .03); b.box('#d11a3f', .14, .42, .17, .09, .3, .015, .2, .7, 0).box('#ffc21c', .14, .29, .2, .092, .03, .017, .2, .7, 0);
  },
  fish(b, solid) { // goldfish bowl. solid: no glass, for the big one on the shop roof
    b.lathe('#e9d3a0', [[.1, .012], [.17, .04], [.215, .085], [0, .1]], 22);
    ring(9, (x, z, a, i) => b.put('bead', ['#e8257a', '#3fb1cf', '#fff6dc'][i % 3], x * .12, .1, z * .12, .06, .045, .06));
    for (const [x, z, h] of [[-.1, .05, .2], [-.13, .02, .15], [-.08, .09, .13]]) b.put('bead', '#3f9142', x, .09 + h / 2, z, .035, h, .05, 0, x * 9, .15);
    const y = solid ? .3 : .27, out = solid ? 1.9 : 1.45;
    b.put('bead', '#ff7a14', .03, y, 0, .2 * out, .13 * out, .1 * out).put('bead', '#fff0cf', .06 * out, y - .03 * out, 0, .1 * out, .06 * out, .085 * out);
    for (const s of [-1, 1]) b.put('bead', '#ff9a2e', (-.1 - .02) * out + .03, y + s * .035 * out, 0, .12 * out, .055 * out, .02 * out, 0, 0, -s * .7).put('bead', '#fff', .03 + .07 * out, y + .02 * out, s * .038 * out, .034 * out, .034 * out, .02 * out).put('bead', '#1b1020', .035 + .072 * out, y + .02 * out, s * .046 * out, .018 * out, .02 * out, .014 * out);
    b.put('bead', '#ff9a2e', .03, y + .07 * out, 0, .09 * out, .06 * out, .015 * out);
    if (solid) b.lathe('#5cc4f5', [[.12, 0], [.2, .03], [.262, .11], [.28, .2], [.27, .28]], 24).lathe('#eafaff', [[.2, .43], [.23, .45], [.22, .47], [.19, .45]], 24);
  },
};
const glass = new THREE.MeshPhongMaterial({ color: '#d5f4ff', transparent: true, opacity: .16, shininess: 120, specular: '#ffffff', depthWrite: false });
const water = new THREE.MeshLambertMaterial({ color: '#6fd0f5', transparent: true, opacity: .3, depthWrite: false });
export const CARGO = 1.22; // drawn a little bigger than life so it reads on a phone
export function itemMesh(k) {
  const b = new Build({ smooth: true }), g = new THREE.Group(), r = new THREE.Group(); DRAW[k](b); r.add(b.mesh());
  if (k == 'fish') {
    const shell = (line, m) => { const s = new Build({ smooth: true }).lathe('#ffffff', line, 26).mesh(false, m); s.receiveShadow = false; r.add(s); };
    shell([[.12, .02], [.2, .05], [.255, .13], [.268, .21], [.262, .3], [.235, .36], [0, .362]], water);
    shell([[.12, 0], [.21, .03], [.268, .12], [.28, .21], [.272, .31], [.235, .4], [.195, .455], [.21, .5]], glass);
    r.add(new Build({ smooth: true }).lathe('#eafaff', [[.2, .49], [.222, .5], [.214, .515], [.196, .505]], 24).mesh(false));
  }
  // Two groups: the outer one turns about the middle (for crashes), the inner one stands on its base.
  r.scale.setScalar(CARGO); g.half = new THREE.Vector3(...ITEMS[k].half).multiplyScalar(CARGO); r.position.y = -g.half.y; g.add(r); g.kind = k; return g;
}

/* ---------- People ---------- */
export function rider(shirt, trousers, hair, opt = {}) {
  const g = new THREE.Group(), k = opt.size || 1, skin = opt.skin || '#9a5f3c', b = new Build();
  b.box(shirt, 0, 0, 0, .44, .56, .28);
  b.put('ball', skin, 0, .47, 0, .34, .38, .34).put('ball', hair, 0, .56, .04, .38, .28, .38);
  b.box('#fff', -.08, .5, -.155, .07, .07, .03).box('#fff', .08, .5, -.155, .07, .07, .03).box('#1b1020', -.08, .5, -.172, .03, .04, .02).box('#1b1020', .08, .5, -.172, .03, .04, .02);
  b.box('#5b1f1f', 0, .37, -.16, .11, .035, .03);
  if (opt.plait) b.box(hair, 0, .28, .2, .1, .5, .1).put('ball', '#e8257a', 0, .02, .2, .14, .1, .14);
  if (opt.helmet) b.put('ball', opt.helmet, 0, .56, .03, .46, .4, .46).box('#fff', 0, .57, .03, .09, .43, .47);
  if (opt.bun) b.put('ball', hair, 0, .62, .22, .2, .2, .2);
  if (opt.cap) b.put('ball', opt.cap, 0, .6, .02, .4, .26, .4).box(opt.cap, 0, .57, -.2, .26, .03, .16);
  if (opt.mo) b.box(hair, 0, .41, -.17, .17, .045, .03);
  if (opt.skirt) b.put('cone', trousers, 0, -.36, 0, .72, 1, .62).box(opt.skirt, 0, 0, -.01, .12, .58, .3, 0, 0, .5);
  else if (opt.stand) b.box(trousers, -.1, -.52, 0, .16, .56, .18).box(trousers, .1, -.52, 0, .16, .56, .18);
  else for (const x of [-.19, .19]) b.box(trousers, x * 1.25, -.26, -.17, .17, .18, .46, .15).box(trousers, x * 1.35, -.5, -.36, .14, .42, .15).box('#2b1230', x * 1.35, -.72, -.4, .14, .08, .26);
  g.add(b.mesh());
  g.arms = [-1, 1].map(side => {
    const a = new Build().box(shirt, 0, -.12, 0, .13, .26, .15).box(skin, 0, -.36, 0, .1, .28, .11).mesh();
    a.position.set(side * .28, .22, 0); a.rest = opt.arms || 1.25; a.rotation.x = a.rest; g.add(a); return a;
  });
  g.scale.setScalar(k); g.half = new THREE.Vector3(.24 * k, .5 * k, .22 * k); g.person = true; return g;
}
export function onlooker(b, R, x, z, colors = ['#e8257a', '#ff8a1c', '#fff6dc', '#2d56b3', '#4aa33a']) {
  const c = colors[R() * colors.length | 0], saree = R() < .35;
  if (saree) b.put('cone', c, x, .7, z, .66, 1.4, .6); else b.box(R() < .5 ? c : '#4a4456', x, .5, z, .34, .8, .26);
  b.box(c, x, 1.12, z, .44, .55, .28).put('ball', ['#9a5f3c', '#7d4a2c', '#b97a50'][R() * 3 | 0], x, 1.59, z, .32, .36, .32).put('ball', '#1f1722', x, 1.67, z - .04, .35, .27, .35);
  if (saree) b.put('ball', '#1f1722', x, 1.66, z - .2, .17, .17, .17);
}

/* ---------- Vehicles, animals and things on the road ---------- */
function motorbike(c, c2, who) { // body and stripe colours, then the rider as in rider()
  const g = new THREE.Group(), b = new Build(), d = '#22202b'; for (const z of [-.8, .75]) b.put('disc', d, 0, .34, z, .68, .16, .68, 0, 0, Math.PI / 2).put('disc', '#c9c9c9', 0, .34, z, .36, .18, .36, 0, 0, Math.PI / 2);
  b.box(c, 0, .72, -.05, .34, .4, 1.1).box(c2, 0, .72, -.05, .36, .12, 1.12).box(d, 0, .96, .35, .32, .1, .8).box(c, 0, 1, -.72, .5, .5, .1, -.25).box(d, 0, 1.2, -.62, .74, .06, .06).put('gem', '#fff3b8', 0, .98, -.8, .26, .26, .18);
  const [shirt, trousers, hair, opt] = who, m = rider(shirt, trousers, hair, { ...opt, arms: 1.3 }); m.position.set(0, 1.28, .2); g.add(m); g.who = m; g.b = b; return g;
}
export function policeBike() { // rides after you when you do not stop. Two lamps on top take turns, see place() in game.js
  const g = motorbike('#f7f7f2', '#2d56b3', ['#c9a25a', '#a07c3c', '#1f1722', { mo: true, helmet: '#fff' }]); for (const s of [-1, 1]) g.b.box('#f7f7f2', s * .3, .62, .72, .2, .36, .5); g.add(g.b.mesh());
  g.lamps = ['#ff2a2a', '#2a6bff'].map((c, i) => { const l = new Build().box('#ffffff', 0, 0, 0, .16, .16, .16).mesh(false, new THREE.MeshBasicMaterial({ color: c })); l.position.set(i ? .22 : -.22, 1.12, .98); g.add(l); return l; }); return g;
}
export function rivalBike(r) { // a delivery rider with a box, see RIVALS in orders.js
  const g = motorbike(r.bike, '#fff6dc', r.look); g.b.box(r.box, 0, 1.36, .92, .66, .62, .58).box('#2b1230', 0, 1.69, .92, .7, .06, .62).box('#2b1230', .05, 1.45, 1.22, .1, .26, .02, 0, 0, -.5).box('#2b1230', -.05, 1.27, 1.22, .1, .26, .02, 0, 0, -.5); g.add(g.b.mesh()); return g;
}
export function flagGate() { const b = new Build(); for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) b.put('cyl', i % 2 ? '#fff6dc' : '#e8251a', s * 2.3, .3 + i * .6, 0, .16, .6, .16); b.box('#ffc21c', s * 2.3 - s * .5, 2.6, 0, .9, .55, .05); } return b.mesh(); }
function rampMesh() { // a wooden jump, painted like a warning board. Works from both sides
  const b = new Build(), n = 5; for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const z = q => s * (2 - 1.8 * q / n), y = q => .78 * q / n, a = [[-1.25, y(i), z(i)], [1.25, y(i), z(i)], [1.25, y(i + 1), z(i + 1)], [-1.25, y(i + 1), z(i + 1)]]; b.quad(i % 2 ? '#2b1230' : '#ffc21c', ...(s > 0 ? a : a.reverse())); }
  b.box('#e8251a', 0, .77, 0, 2.5, .06, .42); for (const x of [-1.22, 1.22]) { b.box('#8a5a2c', x, .3, 0, .08, .6, 2.3).box('#8a5a2c', x, .2, 0, .08, .3, 3.2).box('#6b6470', x, 1.2, 0, .06, 1.1, .06).box('#e8257a', x, 1.62, .22, .04, .3, .4); } return b.mesh();
}
function nakaMesh() { // police barricade, stands along the kerb
  const b = new Build(); for (const z of [-.95, .95]) b.box('#8e9aa4', 0, .5, z, .5, .07, .1).box('#8e9aa4', -.2, .3, z, .06, .6, .06).box('#8e9aa4', .2, .3, z, .06, .6, .06).box('#8e9aa4', 0, .7, z, .07, 1.3, .07);
  for (let i = 0; i < 6; i++) b.box(i % 2 ? '#fff' : '#e8251a', 0, .45, (i - 2.5) * .33, .06, .22, .33).box(i % 2 ? '#ffc21c' : '#2d56b3', 0, 1.15, (i - 2.5) * .33, .06, .42, .33); return b.mesh();
}
function cartMesh() {
  const b = new Build(), w = '#8d5a2f', R = rng(5);
  b.box(w, 0, .82, 0, 1.3, .1, 2.1).box(w, 0, .95, -1.02, 1.3, .2, .06).box(w, 0, .95, 1.02, 1.3, .2, .06);
  for (const x of [-.6, .6]) for (const z of [-.6, .6]) b.put('disc', '#22202b', x, .34, z, .68, .07, .68, 0, 0, 1.571).put('disc', '#c9b58f', x, .34, z, .5, .09, .5, 0, 0, 1.571);
  for (let i = 0; i < 26; i++) b.put('bead', ['#ff8a1c', '#e8251a', '#ffc21c', '#4aa33a'][i >> 3] || '#ff8a1c', (R() - .5) * 1, .98 + R() * .14, -.85 + (i >> 3) * .5 + R() * .4, .24, .24, .24);
  for (const x of [-.58, .58]) b.box(w, x, 1.5, 0, .05, 1.3, .05);
  b.box('#e8257a', 0, 2.18, 0, 1.6, .06, 1.2, 0, 0, .06).box('#fff6dc', 0, 2.2, 0, .5, .06, 1.22, 0, 0, .06);
  return b.mesh();
}
const potholeMesh = () => new Build().put('disc', '#6f5a4a', 0, .012, 0, 1.75, .02, 1.45).put('disc', '#3a2c28', .04, .022, 0, 1.4, .02, 1.1).put('disc', '#7fa3a5', .12, .03, .05, .8, .02, .6).mesh(false);
function breakerMesh() {
  const b = new Build();
  for (let i = 0; i < 12; i++) b.put('cyl', i % 2 ? '#fff6dc' : '#ffb400', -4.95 + i * .9, -.02, 0, .32, .9, .9, 0, 0, 1.571);
  return b.mesh();
}
function folkMesh(i) { const b = new Build(); onlooker(b, rng(i * 31 + 7), 0, 0); return b.mesh(); }
const PROTO = {}, make = { cart: cartMesh, pothole: potholeMesh, breaker: breakerMesh, ramp: rampMesh, naka: nakaMesh, folk0: () => folkMesh(1), folk1: () => folkMesh(2), folk2: () => folkMesh(3), folk3: () => folkMesh(5) };
export const spawn = k => (PROTO[k] ||= make[k]()).clone(); // built once, then copied
