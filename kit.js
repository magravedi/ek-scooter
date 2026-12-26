/* Small tools shared by the city and the game: maths, random numbers, and the block-shape builder. */
import * as THREE from 'three';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
export const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)); // shortest turn from a to b
export const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const pick = (R, a) => a[R() * a.length | 0];

const unit = (g, keep) => {
  const n = g.index ? g.toNonIndexed() : g, p = [], k = [], a = n.attributes.position.array, b = n.attributes.normal.array;
  for (let i = 0; i < a.length; i += 9) if (!keep || keep(b[i], b[i + 1], b[i + 2])) for (let j = i; j < i + 9; j++) { p.push(a[j]); k.push(b[j]); }
  return { p, n: k };
};
const SHAPES = {
  box: unit(new THREE.BoxGeometry(1, 1, 1)),
  slab: unit(new THREE.BoxGeometry(1, 1, 1), (x, y, z) => z > -.5 && y > -.5), // no back or underside, for things stuck on walls
  cyl: unit(new THREE.CylinderGeometry(.5, .5, 1, 9)),
  cone: unit(new THREE.ConeGeometry(.5, 1, 7)),
  ball: unit(new THREE.IcosahedronGeometry(.5, 1)),
  bead: unit(new THREE.SphereGeometry(.5, 8, 5)),
  disc: unit(new THREE.CylinderGeometry(.5, .5, 1, 14)),
  dome: unit(new THREE.SphereGeometry(.5, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2)),
  gem: unit(new THREE.OctahedronGeometry(.5)), // 8 triangles: flowers, far away balls
};
export const mat = new THREE.MeshLambertMaterial({ vertexColors: true });

/* The surface of the town: soft dark at the foot of walls, stains and grain so nothing looks like plastic,
   windows and bulbs that light up at night, and the scooter's headlight. sky.js moves the values in "air".
   Three colours are signals: anything painted WINDOW or BULB glows at night, anything painted KERB gets yellow and black stripes. */
export const air = { night: { value: 0 }, lamp: { value: new THREE.Vector3() }, aim: { value: new THREE.Vector3(0, 0, -1) }, holi: { value: 0 }, dye: { value: 0 } }; // holi: colour powder on walls and road, dye: on the four friends
export const WINDOW = '#355468', BULB = '#fff3a8', KERB = '#ffcf34';
// Soft random blotches. The random numbers come from a small picture, which is much cheaper for a phone than working them out for every dot
export const noise = (() => { const n = 128, d = new Uint8Array(n * n); let a = 7; for (let i = 0; i < d.length; i++) { a = a * 16807 % 2147483647; d[i] = a >> 8 & 255; } const t = new THREE.DataTexture(d, n, n, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return { value: t }; })();
export const NOISE = 'uniform sampler2D uNoise;float vn(vec2 p){vec2 i=floor(p),f=p-i;return texture2D(uNoise,(i+f*f*(3.-2.*f)+.5)/128.).r;}';
// Holi powder: big soft patches in five colours. p: a place on the surface, k: how much
export const POWDER = 'vec3 gulal(vec3 c,vec2 p,float k){float a=vn(p)+(vn(p*6.3+3.)-.5)*.24+(vn(p*17.)-.5)*.12,h=vn(p*.31+9.)*3.1;vec3 q=h<1.05?vec3(1.,.03,.27):h<1.4?vec3(1.,.55,.02):h<1.75?vec3(.05,.6,.12):h<2.1?vec3(.04,.27,1.):vec3(1.,.2,.02);return mix(c,q*(.75+.35*vn(p*5.)),smoothstep(.5,.6,a)*k);}';
const BEAM = 'if(uNight>.03){vec3 q=vW-uLamp;float far=length(q);totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.86,.6)*smoothstep(.8,.97,dot(q/far,uAim))*uNight*40./(30.+far*far*.5);}';
function town(kind) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true }), c = v => ({ value: new THREE.Color(v) });
  m.customProgramCacheKey = () => 'town-' + kind;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uNoise: noise, uNight: air.night, uLamp: air.lamp, uAim: air.aim, uHoli: air.holi, uWin: c(WINDOW), uBulb: c(BULB), uKerb: c(KERB) });
    s.vertexShader = 'uniform vec3 uWin,uBulb,uKerb;varying vec3 vW;varying vec2 vG;float same(vec3 a,vec3 b){vec3 d=abs(a-b);return step(d.x+d.y+d.z,.01);}\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 wp=vec4(position,1.);
      #ifdef USE_INSTANCING
      wp=instanceMatrix*wp;
      #endif
      vW=(modelMatrix*wp).xyz;
      vG=vec2(same(color,uWin)*step(.42,fract(sin(dot(floor(position.xz*.3)+floor(position.y*.3),vec2(12.9,78.2)))*437.5))+same(color,uBulb)*1.8,same(color,uKerb));`);
    s.fragmentShader = 'uniform float uNight,uHoli;uniform vec3 uLamp,uAim;varying vec3 vW;varying vec2 vG;\n' + NOISE + POWDER + '\n' + s.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + (kind == 'ground'
        ? 'diffuseColor.rgb*=.8+.27*(vn(vW.xz*2.3)*.6+vn(vW.xz*.21)*.8);if(vG.y>.5)diffuseColor.rgb=mix(vec3(.035,.03,.04),vec3(1.,.62,.05),step(.5,fract((vW.x+vW.z)*.3)));if(uHoli>.01)diffuseColor.rgb=gulal(diffuseColor.rgb,vW.xz*.42,uHoli*.72);'
        : 'diffuseColor.rgb*=mix(.62,1.,smoothstep(-.2,2.4,vW.y))*(.9+.17*vn(vec2(vW.x+vW.z,vW.y*.45)*.9));if(uHoli>.01)diffuseColor.rgb=gulal(diffuseColor.rgb,vec2(vW.x+vW.z,vW.y)*.75,uHoli*.7*(1.-smoothstep(1.2,3.6,vW.y)));'))
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vG.x*uNight*vec3(1.,.66,.28);' + BEAM);
  };
  return m;
}
export const WALL = town('wall'), GROUND = town('ground');
const M = new THREE.Matrix4(), NM = new THREE.Matrix3(), P = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), W = new THREE.Vector3(), COL = new Map();
const rgb = c => { let k = COL.get(c); if (!k) COL.set(c, k = new THREE.Color(c)); return k; };

// Joins many coloured shapes into one mesh, so each object costs one draw call.
// bend: moves every point (x, z), see warp() in city.js. smooth: rounded shading, for food and other small things.
export class Build {
  constructor({ bend, smooth, tiers } = {}) { this.s = tiers ? [] : null; // tiers: remembers how big every shape is, see tiers()
    this.p = []; this.c = []; this.n = smooth ? [] : null; this.base = new THREE.Matrix4(); this.bend = bend; }
  at(x, y, z, ry = 0, scale = 1) { this.base.makeRotationY(ry).scale(S.set(scale, scale, scale)).setPosition(x, y, z); return this; }
  point(x, y, z, c, n) { if (this.bend) [x, z] = this.bend(x, z); this.p.push(x, y, z); this.c.push(c.r, c.g, c.b); if (this.n) this.n.push(n.x, n.y, n.z); }
  put(shape, color, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
    M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)).premultiply(this.base);
    const s = SHAPES[shape], a = s.p, c = rgb(color); if (this.n) NM.getNormalMatrix(M);
    for (let i = 0; i < a.length; i += 3) {
      V.set(a[i], a[i + 1], a[i + 2]).applyMatrix4(M); if (this.n) W.set(s.n[i], s.n[i + 1], s.n[i + 2]).applyMatrix3(NM).normalize();
      this.point(V.x, V.y, V.z, c, W);
    }
    return this.size(Math.max(sx, sy, sz));
  }
  size(v) { if (this.s) { const e = this.base.elements, k = Math.hypot(e[0], e[1], e[2]); while (this.s.length < this.p.length / 9) this.s.push(v * k); } return this; }
  // On bent streets a long wall is built from short pieces, so it curves with everything stuck on it
  long(shape, c, x, y, z, sx, sy, sz, ...turn) {
    const n = this.bend && !turn.some(Boolean) ? Math.ceil(Math.max(sx, sz) / 7) : 1, wide = sx >= sz;
    for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) / n; this.put(shape, c, x + (wide ? o * sx : 0), y, z + (wide ? 0 : o * sz), wide ? sx / n : sx, sy, wide ? sz : sz / n, ...turn); }
    return this;
  }
  box(...a) { return this.long('box', ...a); }
  slab(...a) { return this.long('slab', ...a); }
  quad(color, a, b, c, d) { const k = rgb(color); W.set(0, 1, 0); for (const q of [a, b, c, a, c, d]) { V.set(q[0], q[1], q[2]).applyMatrix4(this.base); this.point(V.x, V.y, V.z, k, W); } return this.size(99); }
  // Flat rectangle on the ground, cut into pieces so it can follow the bend
  floor(color, x0, x1, z0, z1, y, step = 8, other = color) {
    const nx = Math.max(1, Math.ceil((x1 - x0) / step - 1e-6)), nz = Math.max(1, Math.ceil((z1 - z0) / step - 1e-6));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const a = lerp(x0, x1, i / nx), b = lerp(x0, x1, (i + 1) / nx), c = lerp(z0, z1, j / nz), d = lerp(z0, z1, (j + 1) / nz);
      this.quad((i + j) % 2 ? other : color, [a, y, d], [b, y, d], [b, y, c], [a, y, c]);
    }
    return this;
  }
  // Pottery wheel: spins a side outline [[radius, height, colour?], ...] listed from bottom to top
  lathe(color, line, sides = 20, x = 0, y = 0, z = 0, wave = 0, waves = 8) {
    const nor = line.slice(1).map((q, i) => { const dr = q[0] - line[i][0], dy = q[1] - line[i][1], l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l]; });
    const mix = (i, j) => { const a = nor[i], b = nor[j]; if (!b || a[0] * b[0] + a[1] * b[1] < .6) return a; const l = Math.hypot(a[0] + b[0], a[1] + b[1]); return [(a[0] + b[0]) / l, (a[1] + b[1]) / l]; };
    if (this.n) NM.getNormalMatrix(this.base);
    for (let i = 0; i < nor.length; i++) {
      const c = rgb(line[i][2] || color), lo = mix(i, i - 1), hi = mix(i, i + 1);
      const dot = (q, m, k) => { const a = k / sides * Math.PI * 2, r = q[0] * (1 + wave * Math.cos(a * waves)); V.set(x + Math.cos(a) * r, y + q[1], z + Math.sin(a) * r).applyMatrix4(this.base); if (this.n) W.set(Math.cos(a) * m[0], m[1], Math.sin(a) * m[0]).applyMatrix3(NM).normalize(); this.point(V.x, V.y, V.z, c, W); };
      for (let k = 0; k < sides; k++) {
        const a = line[i], b = line[i + 1];
        if (b[0] > 1e-5) { dot(a, lo, k); dot(b, hi, k); dot(b, hi, k + 1); }
        if (a[0] > 1e-5) { dot(a, lo, k); dot(b, hi, k + 1); dot(a, lo, k + 1); }
      }
    }
    return this.size(99);
  }
  // Puts big shapes first and the smallest last. Then a far away mesh can leave out what nobody could see: draw() in city.js.
  // limits: sizes in metres, small to big. The mesh remembers how many points to draw for each
  tiers(limits) {
    const n = this.s.length, order = [...Array(n).keys()], tier = this.s.map(v => limits.filter(l => v >= l).length), p = [], c = []; order.sort((a, b) => tier[b] - tier[a] || a - b);
    for (const t of order) for (let i = t * 9; i < t * 9 + 9; i++) { p.push(this.p[i]); c.push(this.c[i]); } this.p = p; this.c = c;
    const m = this.mesh(...[...arguments].slice(1)); m.userData.show = [Infinity, ...limits.map((_, k) => tier.filter(v => v > k).length * 3)]; return m;
  }
  get triangles() { return this.p.length / 9; }
  mesh(cast = true, material = mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.n) g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); else g.computeVertexNormals();
    const m = new THREE.Mesh(g, material); m.castShadow = cast; m.receiveShadow = true; return m;
  }
}
