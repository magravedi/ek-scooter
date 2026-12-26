/* The scooter: an old Indian family scooter, round and shiny, painted by hand like a truck.
   Made in code, so paint, upgrades and extras from the garage show at once. Only for show, the ride is in game.js.
   Sizes: -z is forward, wheels stand on y = 0. Seats, grips and the carrier must stay where they are, the friends in friends.js sit and hold on there. */
import * as THREE from 'three';
import { air, clamp, ease, noise, NOISE, POWDER } from './kit.js';

const TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z), pw = (v, e) => Math.sign(v) * Math.abs(v) ** e;
const DARK = '#22202b', CHROME = '#dfe5ea', CREAM = '#fff0cf', RUBBER = '#1d1b23', GOLD = '#ffc21c', RED = '#e8251a';
const MATT = 0, PAINT = .5, METAL = 1; // how much of the sky each surface mirrors

/* ---------- Painted art, one picture for everything: x, y, width, height in a 1024 x 1024 picture. Empty parts let the paint show ---------- */
const ART = { right: [0, 0, 512, 256], left: [512, 0, 512, 256], shield: [0, 256, 384, 384], plate: [384, 256, 256, 112], flap: [384, 368, 256, 192], dial: [640, 256, 128, 128], lamp: [768, 256, 128, 128], horn: [896, 256, 128, 128], seat: [0, 640, 1024, 224], tail: [640, 512, 256, 128], tank: [896, 512, 128, 128], auto0: [0, 864, 256, 160], auto1: [256, 864, 256, 160], auto2: [512, 864, 256, 160], auto3: [768, 864, 256, 160] }; // auto: the backs of the autos, see traffic.js
function drawArt(g) {
  g.clearRect(0, 0, 1024, 1024); const inside = (k, f) => { const [x, y, w, h] = ART[k]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(w, h); g.restore(); };
  const dot = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }, line = (c, w, f) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); f(); g.stroke(); };
  const petals = (x, y, r, n, c, wide = .32, from = 0, to = TAU) => { g.fillStyle = c; for (let i = 0; i < n; i++) { g.save(); g.translate(x, y); g.rotate(from + (to - from) * i / (to - from > 6 ? n : n - 1)); g.beginPath(); g.ellipse(r * .55, 0, r * .5, r * wide, 0, 0, TAU); g.fill(); g.restore(); } };
  const flower = (x, y, r) => { petals(x, y, r, 10, '#e8257a'); petals(x, y, r * .74, 10, '#ff8fc0', .26); petals(x, y, r * .5, 8, '#fff0cf', .24); dot(x, y, r * .2, GOLD); };
  const word = (t, x, y, size, c, edge, font = 'Modak') => { g.font = `${size}px ${font}, "Baloo 2", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = edge; g.lineWidth = size * .2; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y); };
  const leaf = (x, y, a, l, c = '#2f9e4a') => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * .5, -l * .36, l, 0); g.quadraticCurveTo(l * .5, l * .36, 0, 0); g.fill(); g.restore(); };
  for (const [k, t] of [['right', 'चार लोग'], ['left', 'एक स्कूटर']]) inside(k, (w, h) => { // the name of the game, one half on each side
    g.fillStyle = CREAM; g.beginPath(); g.ellipse(w / 2, h * .5, w * .4, h * .3, 0, 0, TAU); g.fill(); line('#e8257a', 6, () => g.ellipse(w / 2, h * .5, w * .4, h * .3, 0, 0, TAU)); line(GOLD, 5, () => g.ellipse(w / 2, h * .5, w * .425, h * .345, 0, 0, TAU));
    for (const s of [-1, 1]) { for (const q of [-.55, 0, .55]) leaf(w / 2 + s * w * .36, h * .5, (s > 0 ? 0 : Math.PI) + q * s, 58); flower(w / 2 + s * w * .37, h * .5, 36); } word(t, w / 2, h * .515, 92, '#e8257a', '#2b1230');
  });
  inside('shield', (w, h) => { // front: two eyes to keep bad luck away, a lotus and stripes
    for (const s of [-1, 1]) { const x = w / 2 + s * w * .285, y = h * .3; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x - 50, y); g.quadraticCurveTo(x, y - 46, x + 50, y); g.quadraticCurveTo(x, y + 36, x - 50, y); g.fill(); line('#2b1230', 8, () => { g.moveTo(x - 50, y); g.quadraticCurveTo(x, y - 46, x + 50, y); g.quadraticCurveTo(x, y + 36, x - 50, y); }); dot(x, y - 2, 20, '#1d62b8'); dot(x, y - 2, 11, '#12101a'); dot(x + 6, y - 9, 5, '#fff'); line('#2b1230', 9, () => { g.moveTo(x - 46, y - 40); g.quadraticCurveTo(x, y - 74, x + 46, y - 40); }); }
    for (const s of [-1, 1]) { petals(w / 2 + s * w * .285, h * .68, 46, 5, '#e8257a', .3, Math.PI * 1.08, Math.PI * 1.92); petals(w / 2 + s * w * .285, h * .68, 32, 5, '#ffb3d3', .26, Math.PI * 1.15, Math.PI * 1.85); leaf(w / 2 + s * w * .285, h * .69, .25, 46); leaf(w / 2 + s * w * .285, h * .69, Math.PI - .25, 46); }
    line(CREAM, 9, () => { g.moveTo(26, 40); g.lineTo(18, h - 40); g.moveTo(w - 26, 40); g.lineTo(w - 18, h - 40); });
  });
  inside('plate', (w, h) => { g.fillStyle = '#ffd21c'; g.fillRect(0, 0, w, h); line('#12101a', 8, () => g.rect(6, 6, w - 12, h - 12)); g.fillStyle = '#12101a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 46px "Baloo 2", sans-serif'; g.fillText('EK 04', w / 2, 36); g.font = '800 48px "Baloo 2", sans-serif'; g.fillText('4 LOG', w / 2, 80); });
  inside('flap', (w, h) => { g.fillStyle = '#1b1922'; g.fillRect(0, 0, w, h); line(GOLD, 7, () => g.rect(9, 9, w - 18, h - 18)); word('फिर', w / 2, h * .3, 66, GOLD, '#e8251a'); word('मिलेंगे', w / 2, h * .7, 66, '#fff', '#e8257a'); });
  inside('dial', (w, h) => { dot(w / 2, h / 2, 64, '#fbf7ea'); for (let i = 0; i < 9; i++) { const a = Math.PI * (.8 + i * .175); line(i > 6 ? RED : '#22202b', 5, () => { g.moveTo(w / 2 + Math.cos(a) * 44, h / 2 + Math.sin(a) * 44); g.lineTo(w / 2 + Math.cos(a) * 56, h / 2 + Math.sin(a) * 56); }); } line(RED, 6, () => { g.moveTo(w / 2, h / 2); g.lineTo(w / 2 + 26, h / 2 - 32); }); dot(w / 2, h / 2, 9, '#22202b'); });
  inside('lamp', (w, h) => { const q = g.createRadialGradient(64, 64, 4, 64, 64, 64); q.addColorStop(0, '#fffdf0'); q.addColorStop(.6, '#fff0b8'); q.addColorStop(1, '#d9c27a'); g.fillStyle = q; g.fillRect(0, 0, w, h); for (let i = 1; i < 8; i++) line('rgba(140,110,40,.28)', 2, () => { g.moveTo(i * 16, 0); g.lineTo(i * 16, h); }); });
  inside('horn', (w, h) => { g.fillStyle = '#17151d'; g.fillRect(0, 0, w, h); for (let i = 0; i < 6; i++) { g.fillStyle = '#e8edf1'; g.fillRect(0, 8 + i * 21, w, 10); } });
  inside('seat', (w, h) => { // stitched diamonds, white piping, a patch of tape
    g.fillStyle = '#5b1230'; g.fillRect(0, 0, w, h); for (let i = -4; i < 24; i++) { line('rgba(30,2,14,.75)', 6, () => { g.moveTo(i * 56, 0); g.lineTo(i * 56 + h, h); g.moveTo(i * 56 + h, 0); g.lineTo(i * 56, h); }); line('rgba(255,170,200,.3)', 2, () => { g.moveTo(i * 56 + 5, 0); g.lineTo(i * 56 + h + 5, h); g.moveTo(i * 56 + h + 5, 0); g.lineTo(i * 56 + 5, h); }); }
    for (const y of [26, h - 26]) line(CREAM, 9, () => { g.moveTo(0, y); g.lineTo(w, y); }); g.save(); g.translate(690, 118); g.rotate(.16); g.fillStyle = '#a7adb8'; g.fillRect(-62, -22, 124, 44); g.rotate(-.9); g.fillStyle = '#bcc2cc'; g.fillRect(-58, -20, 116, 40); g.restore();
  });
  [['बुरी नज़र वाले', 'चाय पी ले', '#fff0cf', '#e8257a'], ['सब्र करो', 'सब पहुँचेंगे', '#ffc21c', '#22202b'], ['मैं भी', 'लेट हूँ', '#22202b', '#ffc21c'], ['माँ का', 'आशीर्वाद', '#fff0cf', '#00837f']].forEach(([a, c, paper, ink], i) => inside('auto' + i, (w, h) => { // what autos tell the traffic behind them
    g.fillStyle = paper; g.fillRect(0, 0, w, h); line(ink, 7, () => g.rect(9, 9, w - 18, h - 18)); line('#e8251a', 3, () => g.rect(17, 17, w - 34, h - 34)); const edge = paper == '#22202b' ? '#7a1f3a' : '#fff'; word(a, w / 2, h * .34, a.length > 9 ? 44 : 56, ink, edge); word(c, w / 2, h * .7, c.length > 9 ? 46 : 56, i % 2 ? '#e8251a' : ink, edge);
    for (const s of [-1, 1]) flower(w / 2 + s * (w / 2 - 24), 24, 17);
  }));
  inside('tail', (w, h) => { g.fillStyle = '#d3121c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 12; i++) for (let j = 0; j < 6; j++) dot(11 + i * 22, 11 + j * 22, 7, '#ff5a4a'); });
  inside('tank', (w, h) => { line('#fff6dc', 9, () => { g.moveTo(18, 18); g.lineTo(w - 18, h - 18); g.moveTo(w - 18, 18); g.lineTo(18, h - 18); }); });
}
let art; function picture() {
  if (art) return art; const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); drawArt(g); art = new THREE.CanvasTexture(c); art.colorSpace = THREE.SRGBColorSpace; art.anisotropy = 4;
  Promise.all([document.fonts?.load('40px Modak', 'एकचारबुरीनज़'), document.fonts?.load('800 40px "Baloo 2"', 'EK 4')]).then(() => { drawArt(g); art.needsUpdate = true; }).catch(() => {}); return art;
}

/* ---------- Surface: glossy paint and chrome that mirror a simple sky, lamps that glow ---------- */
const brake = { value: 0 };
let skin; export function surface() {
  if (skin) return skin; skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 });
  skin.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uArt: { value: picture() }, uNight: air.night, uBrake: brake, uNoise: noise, uDye: air.dye });
    s.vertexShader = 'attribute vec2 art;attribute vec2 look;varying vec2 vArt;varying vec2 vLook;varying vec3 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvArt=art;vLook=look;vP=position;');
    s.fragmentShader = 'uniform sampler2D uArt;uniform float uNight,uBrake,uDye;varying vec2 vArt;varying vec2 vLook;varying vec3 vP;\n' + NOISE + POWDER + '\n' + s.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\nvec4 pic=texture2D(uArt,vArt);diffuseColor.rgb=mix(diffuseColor.rgb,pic.rgb,pic.a*step(.0001,vArt.x));if(uDye>.01)diffuseColor.rgb=gulal(diffuseColor.rgb,vec2(vP.x+vP.z*.7+40.,vP.y-vP.z*.4+40.)*4.,uDye*.8);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.85,.26,clamp(vLook.x*1.6,0.,1.));')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {vec3 e=normalize(vViewPosition),r=(vec4(reflect(-e,normal),0.)*viewMatrix).xyz;float f=pow(1.-clamp(dot(normal,e),0.,1.),4.),az=atan(r.x,r.z);
        vec3 env=mix(vec3(.16,.13,.13),vec3(1.,.9,.74),smoothstep(-.3,.04,r.y));env=mix(env,vec3(.3,.56,.9),smoothstep(.1,.6,r.y));env*=1.-.5*smoothstep(-.03,0.,r.y)*(1.-smoothstep(.1,.16+.07*sin(az*7.),r.y));
        float metal=smoothstep(.75,.95,vLook.x),k=mix(vLook.x*(.1+.9*f),.62,metal);diffuseColor.rgb*=1.-.62*metal;totalEmissiveRadiance+=env*k*(1.-.8*uNight)*.8;
        totalEmissiveRadiance+=diffuseColor.rgb*(step(.5,vLook.y)*step(vLook.y,1.5)*(.35+1.6*uNight)+step(1.5,vLook.y)*(.12+.5*uNight+2.2*uBrake));}`);
  };
  skin.customProgramCacheKey = () => 'scooter'; return skin;
}

/* ---------- Shapes ---------- */
const rgb = new Map(), tone = c => { if (!rgb.has(c)) rgb.set(c, new THREE.Color(c)); return rgb.get(c); };
export class Body {
  constructor() { this.p = []; this.n = []; this.c = []; this.a = []; this.l = []; this.i = []; this.rough = []; }
  // A smooth sheet: f(u, v) gives a point, u and v go from 0 to 1. art: part of the picture and how u, v lie on it
  sheet(nu, nv, f, color, look = PAINT, { art, flip, glow = 0, both } = {}) {
    const P = [], N = [], at = this.p.length / 3, w = nu + 1, same = new Map(), A = V(), B = V(), C = V();
    for (let j = 0; j <= nv; j++) for (let i = 0; i < w; i++) { P.push(V(...f(i / nu, j / nv))); N.push(V()); }
    const tri = []; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i, q = [[a, a + 1, a + w + 1], [a, a + w + 1, a + w]]; for (const t of q) tri.push(flip ? [t[0], t[2], t[1]] : t); }
    const good = tri.filter(([a, b, c]) => { A.subVectors(P[b], P[a]); B.subVectors(P[c], P[a]); C.crossVectors(A, B); if (C.lengthSq() < 1e-12) return false; for (const k of [a, b, c]) N[k].add(C); return true; });
    P.forEach((q, k) => { const h = `${Math.round(q.x * 2e3)},${Math.round(q.y * 2e3)},${Math.round(q.z * 2e3)}`; if (same.has(h)) { const o = same.get(h); o.add(N[k]); N[k] = o; } else same.set(h, N[k]); });
    P.forEach((q, k) => { const u = k % w / nu, v = (k / w | 0) / nv, n = N[k].clone().normalize(), t = art && art[1](u, v, q); this.vert(q, n, typeof color == 'function' ? color(u, v, q) : color, look, glow, t && art[0], t); });
    for (const t of good) this.i.push(at + t[0], at + t[1], at + t[2]);
    if (both) this.sheet(nu, nv, f, both === true ? color : both, look, { flip: !flip }); return this;
  }
  vert(p, n, color, look, glow = 0, art, uv) { const c = tone(color); this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.c.push(c.r, c.g, c.b); this.l.push(look, glow); if (art) { const [x, y, w, h] = ART[art]; this.a.push((x + 2 + (w - 4) * clamp(uv[0], 0, 1)) / 1024, 1 - (y + 2 + (h - 4) * clamp(uv[1], 0, 1)) / 1024); } else this.a.push(0, 0); }
  // Ready shapes from three.js. place: [x, y, z, turn x, turn y, turn z]
  add(g, color, look = PAINT, [x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0] = [], { glow = 0, art, size } = {}) {
    if (size) g.scale(...size); g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z)); const at = this.p.length / 3, a = g.attributes, ix = g.index?.array || [...Array(a.position.count).keys()];
    for (let i = 0; i < a.position.count; i++) this.vert(V().fromBufferAttribute(a.position, i), V().fromBufferAttribute(a.normal, i), color, look, glow, art, art && [a.uv.getX(i), 1 - a.uv.getY(i)]); for (const i of ix) this.i.push(at + i); return this;
  }
  tube(points, r, color, look = METAL, sides = 6, steps = (points.length - 1) * 4, closed = false) { return this.add(new THREE.TubeGeometry(points.length > 2 ? new THREE.CatmullRomCurve3(points.map(p => V(...p)), closed, 'catmullrom', .35) : new THREE.LineCurve3(V(...points[0]), V(...points[1])), points.length > 2 ? steps : 1, r, sides, closed), color, look); }
  box(color, x, y, z, w, h, d, look = MATT, rx = 0, ry = 0, rz = 0) { return this.add(new THREE.BoxGeometry(w, h, d), color, look, [x, y, z, rx, ry, rz]); }
  ball(color, x, y, z, w, h, d, look = PAINT, more = {}, n = 10) { return this.add(new THREE.SphereGeometry(.5, n, Math.ceil(n * .6)), color, look, [x, y, z], { ...more, size: [w, h, d] }); }
  disc(color, x, y, z, r, look, turn = [0, 0, 0], more = {}, n = 18) { return this.add(new THREE.CircleGeometry(r, n), color, look, [x, y, z, ...turn], more); }
  lathe(line, color, look, place, n = 16) { return this.add(new THREE.LatheGeometry(line.map(q => new THREE.Vector2(...q)), n), color, look, place); }
  shade(x, y, z, w, h, d) { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed().attributes.position.array; for (let i = 0; i < g.length; i += 3) this.rough.push(g[i] + x, g[i + 1] + y, g[i + 2] + z); return this; } // plain boxes that throw the shadow
  fill(mesh) {
    const g = new THREE.BufferGeometry(), n = this.i.length, first = this.p.length / 3, m = this.rough.length / 3; if (m) { this.p.push(...this.rough); for (let i = 0; i < m; i++) { this.n.push(0, 1, 0); this.c.push(0, 0, 0); this.a.push(0, 0); this.l.push(0, 0); this.i.push(first + i); } }
    for (const [k, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['art', this.a, 2], ['look', this.l, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(this.i); g.setDrawRange(0, n);
    mesh.geometry?.dispose(); mesh.geometry = g; mesh.material = surface(); mesh.castShadow = mesh.receiveShadow = true; if (m) { mesh.onBeforeShadow = () => g.setDrawRange(n, m); mesh.onAfterShadow = () => g.setDrawRange(0, n); } return mesh;
  }
}

/* ---------- Parts ---------- */
const PIVOT = -.97, AXLE = -1.05, BACK = .95, R = .29; // the front turns about PIVOT, wheels sit at AXLE and BACK
const RIMS = [CHROME, GOLD, '#ff7a14', '#e8257a'], width = up => .15 + (up.tyres || 0) * .03;
function wheel(b, up) { // about its own middle
  const w = width(up), t = up.tyres || 0, q = Math.PI / 2;
  b.lathe([[.195, -w * .45], [.24, -w * .5], [R, -w * .22], [R, w * .22], [.24, w * .5], [.195, w * .45]], RUBBER, .12, [0, 0, 0, 0, 0, q], 20);
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; b.box('#0f0e13', 0, Math.cos(a) * R, Math.sin(a) * R, w * .62, .012, .022, MATT, a, 0, 0); } // tread
  for (const s of [-1, 1]) { b.add(new THREE.RingGeometry(.198, .228, 18), '#fff6dc', .2, [s * w * .5, 0, 0, 0, s * q, 0]); b.lathe([[0, .012], [.05, .012], [.065, -.012], [.16, -.014], [.2, .008]].reverse(), RIMS[t], METAL, [s * (w * .5 - .012), 0, 0, 0, 0, s > 0 ? -q : q], 14); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; b.disc(DARK, s * (w * .5 - .018), Math.cos(a) * .115, Math.sin(a) * .115, .026, MATT, [0, s * q, 0], {}, 6); } if (up.brakes) b.lathe([[0, .02], [.04 + up.brakes * .022, .02], [.05 + up.brakes * .022, 0]].reverse(), RED, PAINT, [s * w * .5, 0, 0, 0, 0, s > 0 ? -q : q], 12); }
}
function front(b, paint, up, extras) { // everything that turns with the handlebar. Measured from PIVOT
  const z0 = -PIVOT, A = AXLE + z0;
  b.sheet(12, 8, (u, v) => { const a = -.62 + u * 3.0, s = v * 2 - 1, r = R + .075 - .075 * Math.abs(s) ** 2.4, w = .13 * Math.min(1, .55 + Math.sin(u * Math.PI) * .7); return [s * w, R + Math.sin(a) * r, A - Math.cos(a) * r]; }, (u, v) => Math.abs(v - .5) < .07 ? CREAM : paint, PAINT, { both: DARK }); // mudguard
  b.tube([[0, R * 2 + .1, A - .1], [0, R * 2 + .125, A], [0, R * 2 + .09, A + .13]], .014, CHROME, METAL, 4, 5); b.ball(CHROME, 0, R * 2 + .13, A - .1, .04, .06, .1, METAL, {}, 7);
  b.tube([[0, 1.0, .02], [0, .7, -.03], [-.12, .6, A + .06], [-.13, R, A]], .028, CHROME, METAL, 6, 8).tube([[.13, R, A], [-.13, R, A]], .022, CHROME); b.ball(CHROME, -.13, R, A, .06, .09, .09, METAL, {}, 8);
  // Handlebar housing with the headlight, dial, grips, levers and mirrors
  b.sheet(14, 8, (u, v) => { const a = u * TAU, t = (v - .5) * Math.PI, k = pw(Math.cos(t), .8); return [pw(Math.cos(a), .8) * k * .2, 1.11 + pw(Math.sin(t), .85) * .095, -.02 + pw(Math.sin(a), .85) * k * .125]; }, (u, v) => v > .42 ? paint : CREAM, PAINT, { flip: true });
  b.lathe([[.1, .1], [.128, .06], [.13, 0], [.118, -.03], [.106, -.034]].reverse(), CHROME, METAL, [0, 1.1, -.15, Math.PI / 2, 0, 0], 18); b.add(new THREE.SphereGeometry(.112, 14, 4, 0, TAU, 0, 1.2), '#fff3b8', .3, [0, 1.1, -.12, -Math.PI / 2, 0, 0], { glow: 1, size: [1, .55, 1] });
  b.lathe([[.066, 0], [.074, .012], [.062, .018]].reverse(), CHROME, METAL, [0, 1.19, .025, .55, 0, 0], 16).disc('#ffffff', 0, 1.206, .035, .064, .2, [.55 - Math.PI / 2, 0, 0], { art: 'dial' });
  for (const s of [-1, 1]) {
    b.tube([[s * .15, 1.12, .02], [s * .22, 1.125, .035], [s * .4, 1.12, .04]], .02, CHROME); b.lathe([[0, 0], [.03, 0], [.034, .015], [.029, .03], [.029, .13], [.035, .15], [0, .162]], RUBBER, .1, [s * .245, 1.12, .04, 0, 0, -s * Math.PI / 2], 8);
    b.tube([[s * .22, 1.12, -.03], [s * .3, 1.115, -.055], [s * .41, 1.105, -.04]], .009, CHROME, METAL, 5, 5).ball(CHROME, s * .415, 1.105, -.038, .026, .026, .026, METAL, {}, 5);
    b.tube([[s * .19, 1.17, .0], [s * .31, 1.32, .01], [s * .43, 1.4, .03]], .009, CHROME, METAL, 5, 6); // mirrors
    b.lathe([[0, -.03], [.05, -.024], [.078, 0], [.08, .012], [.072, .014]], CHROME, METAL, [s * .46, 1.45, .03, Math.PI / 2, 0, 0], 12); b.disc('#b8dcf2', s * .46, 1.45, .043, .072, METAL, [0, 0, 0], {}, 14);
    b.ball('#ff8a1c', s * .235, 1.075, -.075, .06, .05, .05, .4, { glow: 1 }, 7);
  }
  if (extras.includes('garland')) for (let i = 0; i < 15; i++) { const q = i / 14 * Math.PI; b.ball(i % 2 ? '#ff8a1c' : GOLD, Math.cos(q) * .3, 1.02 - Math.sin(q) * .42, -.13 - Math.sin(q) * .16, .085, .085, .085, MATT, {}, 6); }
  if (extras.includes('tassels')) for (const s of [-1, 1]) for (let i = 0; i < 6; i++) b.box(['#e8257a', GOLD, '#00a39b', '#ff7a14', '#e8257a', '#fff6dc'][i], s * (.44 + (i % 3) * .02), 1.0, .04 + (i - 2.5) * .022, .016, .24, .016, MATT, (i - 2.5) * .12, 0, s * .22);
  if (extras.includes('glow')) b.box('#7fd0ff', 0, .69, A, .03, .012, .2, .3);
  b.shade(0, .38, A, .16, .56, .56).shade(0, 1.1, 0, .8, .06, .06).shade(0, 1.1, -.06, .3, .2, .24); for (const s of [-1, 1]) b.shade(s * .46, 1.45, .03, .15, .15, .03);
}
function frame(b, paint, up, extras) {
  const shieldZ = (u, y) => -.8 - .15 * (y - .36) / .66 + .13 * Math.abs(u) ** 2.2, wide = v => .29 + .075 * Math.sin(Math.min(1, v * 1.25) * Math.PI * .62) - .2 * Math.max(0, v - .72) ** 1.4 * 3.4;
  const shield = back => (u, v) => { const s = u * 2 - 1, y = .36 + .66 * v; return [s * wide(v), y - .05 * Math.abs(s) ** 4 * v, shieldZ(s, y) + back]; };
  b.sheet(12, 9, shield(0), paint, PAINT, { flip: true, art: ['shield', (u, v) => [1 - u, 1 - v]] }); b.sheet(8, 5, shield(.03), paint);
  const edge = [], S = shield(.015); for (let i = 0; i <= 5; i++) edge.push(S(0, i / 5)); for (let i = 1; i < 5; i++) edge.push(S(i / 5, 1)); for (let i = 5; i >= 0; i--) edge.push(S(1, i / 5)); b.tube(edge, .017, CHROME, METAL, 5, 24); // chrome lip
  // Nose with the horn, in cream
  b.sheet(8, 7, (u, v) => { const a = (u - .5) * Math.PI, y = .42 + .6 * v, r = .115 - .035 * v; return [Math.sin(a) * r, y, shieldZ(0, y) + .015 - Math.cos(a) * (.1 - .02 * v)]; }, CREAM, PAINT, { flip: true }); b.lathe([[0, .012], [.05, .012], [.058, 0]].reverse(), CHROME, METAL, [0, .84, -1.0, -Math.PI / 2 - .2, 0, 0], 12).disc('#ffffff', 0, .84, -1.014, .047, .4, [.2, Math.PI, 0], { art: 'horn' });
  // Floor with rubber strips
  b.sheet(6, 8, (u, v) => { const s = u * 2 - 1; return [s * (.29 + .02 * Math.sin(v * Math.PI)), .405 - .045 * Math.abs(s) ** 5, -.82 + v * 1.02]; }, paint, PAINT, { flip: true }); b.sheet(4, 4, (u, v) => { const s = u * 2 - 1; return [s * .29, .33 + .03 * Math.abs(s), -.8 + v * 1.9]; }, paint, .2);
  for (const s of [-1, 1]) b.tube([[s * .16, .36, -.78], [s * .17, .315, .1], [s * .12, .3, 1.05]], .022, CHROME, METAL, 5, 6); for (const z of [-.6, -.2, .2]) b.box(DARK, 0, .325, z, .5, .03, .05); // the frame below, seen when it lies on its side
  for (const x of [-.2, -.1, 0, .1, .2]) b.box(RUBBER, x, .41, -.33, .045, .014, .78); for (const s of [-1, 1]) b.tube([[s * .3, .37, -.78], [s * .325, .37, -.3], [s * .31, .37, .16]], .016, CHROME, METAL, 5, 6);
  // Middle body under the seat
  b.sheet(18, 8, (u, v) => { const a = u * TAU, y = .37 + .47 * v, back = .02 * Math.sin(v * Math.PI); return [pw(Math.cos(a), .55) * (.205 + back), y, .66 + pw(Math.sin(a), .55) * (.54 + .05 * v + back)]; }, paint, PAINT, { flip: true });
  // Round cowls on both sides, with the name of the game
  for (const s of [-1, 1]) {
    const cowl = (u, v) => { const t = (u - .5) * Math.PI, q = v * Math.PI, z = pw(Math.sin(t), .82), k = pw(Math.cos(t), .7), y = -pw(Math.cos(q), .82); return [s * (.17 + .185 * k * pw(Math.sin(q), .6)), .575 + y * k * (.225 - .03 * z) + .02 * z, .78 + z * .47]; };
    b.sheet(16, 10, cowl, paint, PAINT, { flip: s > 0, art: [s > 0 ? 'right' : 'left', (u, v, p) => [clamp(.5 - s * (p.z - .78) / .9, 0, 1), clamp((.81 - p.y) / .46, 0, 1)]] });
    const strip = []; for (let i = 0; i <= 8; i++) { const p = cowl(.08 + i / 8 * .84, .19); strip.push([p[0] + s * .006, p[1], p[2]]); } b.tube(strip, .011, CHROME, METAL, 4, 12);
    b.ball('#ff8a1c', s * .235, .69, 1.225, .075, .075, .06, .4, { glow: 1 }, 8).lathe([[0, 0], [.045, 0], [.045, .02]], CHROME, METAL, [s * .235, .69, 1.19, Math.PI / 2, 0, 0], 10);
  }
  // Tail: mudguard, lamp, number plate, mudflap with "see you again". Low enough to see under the carrier when riding
  b.sheet(8, 7, (u, v) => { const a = .1 + v * 1.2, x = u * 2 - 1, r = R + .11 - .05 * Math.abs(x) ** 3; return [x * .15, R + Math.sin(a) * r, BACK + Math.cos(a) * r]; }, paint, PAINT, { both: DARK });
  const lamp = (x, y, z, w, h) => b.add(new THREE.SphereGeometry(.5, 10, 6), '#d3121c', .4, [x, y, z], { glow: 2, art: 'tail', size: [w, h, .07] }); lamp(0, .64, 1.29, .2, .085); b.tube([[-.11, .64, 1.275], [0, .695, 1.275], [.11, .64, 1.275], [0, .585, 1.275]], .012, CHROME, METAL, 4, 12, true);
  b.add(new THREE.PlaneGeometry(.31, .136), '#ffffff', .2, [0, .485, 1.375, -.12, 0, 0], { art: 'plate' }).box(DARK, 0, .485, 1.365, .325, .15, .012, MATT, -.12).add(new THREE.PlaneGeometry(.3, .225), '#ffffff', MATT, [0, .235, 1.388, .1, 0, 0], { art: 'flap' }).box('#1b1922', 0, .235, 1.378, .3, .225, .01, MATT, .1);
  for (const s of [-1, 1]) { lamp(s * .2, .8, 1.835, .11, .085); b.box(CHROME, s * .2, .8, 1.81, .13, .1, .03, METAL); } // brake lamps on the carrier
  // One long seat for three
  const seat = (u, v) => { const a = v * TAU, z = -.225 + 1.37 * u, end = Math.min(1, Math.sin(Math.PI * clamp(u, .0, 1)) * 5) ** .5, w = (.155 + .055 * Math.min(1, u * 2.2)) * (.72 + .28 * end), dip = .012 * Math.sin(u * TAU * 2.5 + .6), up = pw(Math.sin(a), .6); return [-pw(Math.cos(a), .6) * w * end, .853 + up * (up > 0 ? .062 + dip : .055) * end, z]; };
  b.sheet(18, 12, seat, '#5b1230', .22, { art: ['seat', (u, v) => v < .52 ? [u, clamp(.02 + v * 1.9, 0, 1)] : null] });
  // Carrier: chrome rack behind the seat
  const y = .845, rail = h => [[-.31, h, 1.14], [-.32, h, 1.4], [-.32, h, 1.72], [-.27, h, 1.8], [0, h, 1.815], [.27, h, 1.8], [.32, h, 1.72], [.32, h, 1.4], [.31, h, 1.14]]; b.tube(rail(y), .018, CHROME, METAL, 5, 16).tube(rail(y + .085), .012, CHROME, METAL, 4, 16);
  for (let i = 0; i < 5; i++) b.box(CHROME, 0, y + .008, 1.2 + i * .135, .62, .014, .05, METAL); for (const [x, z] of [[-.32, 1.42], [.32, 1.42], [-.29, 1.78], [.29, 1.78], [0, 1.815]]) b.tube([[x, y, z], [x, y + .085, z]], .011, CHROME, METAL, 5);
  for (const s of [-1, 1]) { b.tube([[s * .27, y, 1.62], [s * .2, .7, 1.3], [s * .16, .52, 1.16]], .015, CHROME, METAL, 5, 6); for (let i = 0; i < (up.carrier || 0); i++) { const c = i % 2 ? GOLD : '#ff7a14'; for (let k = 0; k < 4; k++) b.add(new THREE.TorusGeometry(.042, .011, 5, 9), c, .5, [s * .25, .69 + k * .036, 1.24 + i * .17, Math.PI / 2 + .15, 0, 0]); } }
  // Engine side: exhaust, kick lever, stand
  b.lathe([[0, 0], [.028, 0], [.034, .12], [.058, .2], [.062, .55], [.05, .64], [.026, .66], [.022, .74], [.014, .74]], CHROME, METAL, [.215, .2, .68, Math.PI / 2 - .04, 0, 0], 11).tube([[.1, .3, .5], [.18, .2, .55], [.215, .2, .7]], .024, CHROME, METAL, 6, 6);
  for (let i = 0; i < (up.engine || 0); i++) b.lathe([[0, 0], [.03, 0], [.05, .15], [.05, .75], [.075, .95], [.05, .95], [.03, .7]], CHROME, METAL, [.41, .33 + i * .125, .66, Math.PI / 2 - .13, 0, 0], 10);
  b.tube([[-.2, .3, .78], [-.3, .28, .8], [-.31, .4, 1.0], [-.37, .42, 1.02]], .014, CHROME, METAL, 5, 8).box(DARK, 0, .3, .62, .26, .16, .5).ball('#6d6a75', .1, .29, .9, .16, .24, .24, .3, {}, 8).tube([[-.14, .3, .5], [-.17, .14, .62], [-.17, .12, .72]], .014, '#8e9aa4', .4, 5, 5);
  if (up.tank) { const h = .2 + up.tank * .06, d = .26 + up.tank * .06; b.sheet(12, 6, (u, v) => { const a = u * TAU, t = (v - .5) * Math.PI, k = pw(Math.cos(t), .3); return [-.445 + pw(Math.cos(a), .4) * k * .075, .58 + pw(Math.sin(t), .3) * h / 2, .78 + pw(Math.sin(a), .4) * k * d / 2]; }, '#d8342a', PAINT, { flip: true }); b.add(new THREE.PlaneGeometry(d * .7, h * .7), '#d8342a', .3, [-.523, .58, .78, 0, -Math.PI / 2, 0], { art: 'tank' }).tube([[-.445, .58 + h / 2, .7], [-.445, .64 + h / 2, .74], [-.445, .64 + h / 2, .84], [-.445, .58 + h / 2, .88]], .013, DARK, .2, 5, 8).lathe([[0, .04], [.03, .04], [.03, 0]].reverse(), GOLD, .3, [-.445, .58 + h / 2, .67 - up.tank * .015], 8); }
  b.shade(0, .69, -.84, .62, .64, .06).shade(0, .36, -.33, .58, .08, 1).shade(0, .62, .7, .62, .46, 1.05).shade(0, .85, .46, .4, .11, 1.34).shade(0, .86, 1.47, .64, .03, .7).shade(0, .26, .95, .14, .5, .5);
}
function lemon(b) { // lemon and chillies on a string, against bad luck. Hangs from the carrier and swings
  b.tube([[0, 0, 0], [0, -.31, 0]], .005, '#fff6dc', MATT, 4).ball('#ffd21c', 0, -.13, 0, .085, .1, .085, .4, {}, 9).ball('#e8b800', 0, -.185, 0, .025, .03, .025, .2, {}, 5);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, c = i == 5 ? RED : '#2f9e4a', y = -.05 - i % 3 * .012 - (i > 2 ? .17 : 0); b.add(new THREE.ConeGeometry(.015, .13, 6), c, .5, [Math.cos(a) * .035, y - .03, Math.sin(a) * .035, Math.PI + Math.sin(a) * .55, 0, Math.cos(a) * .55]); }
}

/* ---------- The whole scooter ---------- */
// paint: colour. up: garage upgrades { engine, brakes, tyres, carrier, tank } 0 to 3. extras: list of looks. Every one of them shows.
export function makeScooter() {
  const g = new THREE.Group(), inner = new THREE.Group(), body = new THREE.Mesh(), turn = new THREE.Group(), fork = new THREE.Mesh(), a = new THREE.Mesh(), z = new THREE.Mesh(), charm = new THREE.Mesh(); let was = '', roll = 0, swing = 0, sv = 0, tilt = 0, tw = 0;
  g.add(inner); inner.add(body, turn, z, charm); turn.add(fork, a); turn.position.z = PIVOT; a.position.set(0, R, AXLE - PIVOT); z.position.set(0, R, BACK); charm.position.set(.3, .84, 1.81); g.half = V(.35, .55, 1.2); g.name = 'scooter'; g.front = a; g.bar = 0;
  const make = (m, f) => { const b = new Body(); f(b); b.fill(m); }; make(charm, lemon);
  g.dress = (paint = '#00a39b', up = {}, extras = []) => { const now = JSON.stringify([paint, up, extras]); if (now == was) return; was = now; make(body, b => frame(b, paint, up, extras)); make(fork, b => front(b, paint, up, extras)); make(a, b => wheel(b, up)); z.geometry = a.geometry; z.material = a.material; z.castShadow = z.receiveShadow = true; a.half = V(width(up) / 2 + .02, R, R); };
  g.whole = () => { g.position.set(0, 0, 0); g.quaternion.identity(); inner.position.y = 0; turn.add(a); a.position.set(0, R, AXLE - PIVOT); a.quaternion.identity(); a.scale.setScalar(1); }; // after a crash
  g.loose = () => { inner.position.y = -g.half.y; g.position.y += g.half.y; return a; }; // turns about its middle from now on, and the front wheel comes off
  g.live = (dt, { speed, steer, brakes, pull, side = 0 }) => { // wheels turn, the handlebar follows the stick, the brake lamp lights up, the lemon swings
    roll = (roll - speed * dt / R) % TAU; a.rotation.x = z.rotation.x = roll; g.bar = ease(g.bar, -steer * .3, 14, dt); turn.rotation.y = g.bar; brake.value = ease(brake.value, brakes ? 1 : 0, 18, dt);
    const h = Math.min(dt, .033); sv += (-swing * 70 - sv * 2.2 + pull * 1.6) * h; swing = clamp(swing + sv * h, -1.1, 1.1); tw += (-tilt * 70 - tw * 2.2 + side * 1.6) * h; tilt = clamp(tilt + tw * h, -1.1, 1.1); charm.rotation.set(swing, 0, tilt);
  };
  g.dress(); return g;
}
