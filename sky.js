/* Sky, sun, night and lamps. One full day takes DAY_LENGTH seconds. Looks only, it never changes the ride. */
import * as THREE from 'three';
import { air, clamp, lerp, noise, NOISE, rng } from './kit.js';

export const DAY_LENGTH = 800, DAY_START = 85; // starts on a golden afternoon
/* The day as a list of moments. In between, everything blends.
   second, sky top, sky middle, horizon, clouds, sun colour, sun power, light from above, light from below, soft light power, night 0-1, sun direction, sun height (degrees) */
const DAY = [
  [0, '#1f86e0', '#74c3f2', '#ffe6bd', '#ffffff', '#fff0cc', 3.5, '#cfe6ff', '#d49a68', 1.95, 0, 212, 52],
  [120, '#2f7fd4', '#93bdf0', '#ffc885', '#fff0dc', '#ffc677', 4, '#bccdff', '#d98f5e', 1.8, 0, 232, 37],
  [195, '#3d4ba6', '#c573a4', '#ff9450', '#ffab8c', '#ff8f4c', 3.2, '#b0a6e6', '#b5704f', 1.6, .4, 243, 30],
  [235, '#232a68', '#6d4a8c', '#e0697a', '#a5618f', '#ff8f6a', .3, '#8f8fd8', '#8a6272', 1.6, .85, 246, 30],
  [236, '#232a68', '#6d4a8c', '#e0697a', '#a5618f', '#9fb4ff', .3, '#8f8fd8', '#8a6272', 1.6, .85, 150, 48],
  [275, '#0f1640', '#27306e', '#5a4a86', '#39407a', '#9fb4ff', 1.35, '#7787d2', '#655a80', 1.65, 1, 152, 48],
  [410, '#0f1640', '#27306e', '#54508c', '#39407a', '#9fb4ff', 1.35, '#7787d2', '#655a80', 1.65, 1, 160, 48],
  [445, '#2a3a86', '#8a6aa6', '#f0a08c', '#c08aa8', '#ffb68c', .3, '#9a9fdc', '#8f7078', 1.6, .8, 162, 48],
  [446, '#2a3a86', '#8a6aa6', '#f0a08c', '#c08aa8', '#ffb68c', .3, '#9a9fdc', '#8f7078', 1.6, .8, 96, 30],
  [495, '#3f86d8', '#e8b8b0', '#ffd596', '#ffe2cf', '#ffc48e', 3, '#c5cdf5', '#c88f68', 1.75, .15, 102, 31],
  [560, '#2b92e6', '#8fd2f4', '#fff0cc', '#ffffff', '#ffeec6', 3.5, '#d2e9ff', '#cf9a6a', 1.95, 0, 118, 42],
  [690, '#1b84e2', '#6cc2f4', '#fdeed0', '#ffffff', '#fff6dc', 3.5, '#d5ecff', '#cf9a6a', 2, 0, 176, 60],
];
const KEYS = DAY.map(k => k.map(v => typeof v == 'string' ? new THREE.Color(v) : v)); KEYS.push([DAY_LENGTH, ...KEYS[0].slice(1)]);

const SKY = `uniform vec3 uTop,uMid,uLow,uCloud,uSun,uDir;uniform float uNight,uTime;varying vec3 vD;
float h(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
${NOISE}
void main(){vec3 d=normalize(vD);float y=d.y,s=max(dot(d,uDir),0.),day=1.-uNight;
vec3 c=mix(uLow,uMid,smoothstep(-.02,.2,y));c=mix(c,uTop,smoothstep(.14,.7,y));
c+=uSun*(pow(s,7.)*.2+pow(s,70.)*.45)*(.25+.75*day);
if(y>.0){vec2 p=d.xz/(y+.16);float w=vn(p*1.5+uTime*.012)*.55+vn(p*3.4-uTime*.01)*.3+vn(p*7.5)*.15,k=smoothstep(.5,.66,w)*smoothstep(.015,.16,y);
c=mix(c,mix(uCloud,uCloud*.82+uMid*.12,smoothstep(.6,.8,w)),k*.85);
if(uNight>.03){vec2 g=d.xz/(y+.35)*52.;float t=step(.988,h(floor(g)))*(1.-smoothstep(.05,.36,length(fract(g)-.5)));c+=t*uNight*(1.-k)*.9;}}
c=mix(c,uSun*1.15+.15,smoothstep(.9982,.9988,s));
gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`;

export const spotTexture = () => { // a soft round light
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.42)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
};

export function makeSky(scene, sun, soft, hills) {
  const u = { uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uCloud: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uDir: { value: new THREE.Vector3() }, uNight: air.night, uNoise: noise, uTime: { value: 0 } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 12), new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: SKY }));
  dome.frustumCulled = false; dome.renderOrder = 33; scene.add(dome); // drawn last, so only the visible part of the sky costs anything
  const mix = (a, b, t, i, out) => out.copy(a[i]).lerp(b[i], t), dir = new THREE.Vector3(), R = new THREE.Vector3(), U = new THREE.Vector3(), at = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), TEXEL = 62 / 1024;

  /* Lamps: glowing points for bulbs and headlights, and pools of light on the road */
  const tex = spotTexture(), add = { map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false };
  let glow = null, pools = null, fixed = 0; const LIVE = 16; // the last points belong to things that move
  const beam = (() => { const g = new THREE.PlaneGeometry(7, 15).rotateX(-Math.PI / 2).translate(0, 0, -8.6); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ ...add, color: '#ffd38a' })); m.renderOrder = 40; m.visible = false; scene.add(m); return m; })();
  function lamps(list) { // list: [x, y, z, colour, pool size]
    fixed = list.length; const p = [], c = [], q = [], uv = [], pc = [], k = new THREE.Color();
    for (const [x, y, z, colour, size] of list) { k.set(colour); p.push(x, y, z); c.push(k.r, k.g, k.b); if (size) { for (const [a, b] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) { q.push(x + (a - .5) * size, .07, z + (b - .5) * size); uv.push(a, b); pc.push(k.r, k.g, k.b); } } }
    for (let i = 0; i < LIVE; i++) { p.push(0, -50, 0); c.push(1, .85, .55); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    glow = new THREE.Points(g, new THREE.PointsMaterial({ ...add, vertexColors: true, size: 3.4, sizeAttenuation: true })); glow.frustumCulled = false; glow.renderOrder = 41; scene.add(glow);
    const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); f.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); f.setAttribute('color', new THREE.Float32BufferAttribute(pc, 3));
    pools = new THREE.Mesh(f, new THREE.MeshBasicMaterial({ ...add, vertexColors: true })); pools.frustumCulled = false; pools.renderOrder = 39; scene.add(pools);
  }
  let warm = 0;
  function update(time, camera, G, live = []) { // time in seconds, G: the scooter, live: other headlights [x, y, z]
    const t = ((time % DAY_LENGTH) + DAY_LENGTH) % DAY_LENGTH; let i = 1; while (KEYS[i][0] <= t && i < KEYS.length - 1) i++;
    const a = KEYS[i - 1], b = KEYS[i], k = clamp((t - a[0]) / (b[0] - a[0]), 0, 1);
    mix(a, b, k, 1, u.uTop.value); mix(a, b, k, 2, u.uMid.value); mix(a, b, k, 3, u.uLow.value); mix(a, b, k, 4, u.uCloud.value); mix(a, b, k, 5, u.uSun.value);
    sun.color.copy(u.uSun.value); sun.intensity = lerp(a[6], b[6], k); mix(a, b, k, 7, soft.color); mix(a, b, k, 8, soft.groundColor); soft.intensity = lerp(a[9], b[9], k);
    const night = air.night.value = lerp(a[10], b[10], k), az = lerp(a[11], b[11], k) * Math.PI / 180, el = lerp(a[12], b[12], k) * Math.PI / 180;
    dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); u.uDir.value.copy(dir); u.uTime.value = time;
    scene.fog.color.copy(u.uLow.value).lerp(u.uMid.value, .25); hills.material.color.copy(u.uLow.value).lerp(u.uMid.value, .45);
    dome.position.copy(camera.position);
    // Shadows move in whole dots of the shadow picture, so their edges do not crawl while you ride
    at.copy(sun.target.position); R.crossVectors(up, dir).normalize(); U.crossVectors(dir, R); const r = at.dot(R), v = at.dot(U); at.addScaledVector(R, Math.round(r / TEXEL) * TEXEL - r).addScaledVector(U, Math.round(v / TEXEL) * TEXEL - v);
    sun.target.position.copy(at); sun.position.copy(at).addScaledVector(dir, 56);
    const fx = Math.sin(G.h), fz = -Math.cos(G.h); air.lamp.value.set(G.x + fx, 1.1 + G.y, G.z + fz); air.aim.value.set(fx, -.12, fz).normalize();
    const on = night > .04; if (glow) {
      glow.visible = pools.visible = on; warm = night; glow.material.opacity = night * .95; pools.material.opacity = night * .5;
      if (on) { const p = glow.geometry.attributes.position; for (let q = 0; q < LIVE; q++) { const l = live[q]; l ? p.setXYZ(fixed + q, ...l) : p.setXYZ(fixed + q, 0, -50, 0); } p.needsUpdate = true; }
    }
    beam.visible = on && G.mode != 'crash'; beam.material.opacity = night * .3; beam.position.set(G.x, .08, G.z); beam.rotation.y = -G.h;
  }
  return { update, lamps, dome };
}

/* Pigeons that circle and kites that dance over the roofs. One mesh for all of them. */
export function makeBirds(scene, homes, kites) { // homes, kites: [x, y, z]
  const N = 9, R = rng(4), n = homes.length * N, list = [], total = n * 2 + kites.length * 4, pos = new Float32Array(total * 9), col = new Float32Array(total * 9), c = new THREE.Color();
  for (let i = 0; i < n; i++) list.push({ h: homes[i / N | 0], r: 7 + R() * 9, y: R() * 6, a: R() * 7, s: .5 + R() * .25, f: R() * 7 });
  const paint = (t, hex) => { c.set(hex); for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], t * 9 + k * 3); };
  for (let i = 0; i < n * 2; i++) paint(i, i % 3 ? '#5f6675' : '#e9ecef'); const K = ['#e8257a', '#ffc21c', '#00a39b', '#ff7a14', '#7a3fb0', '#fff6dc']; kites.forEach((k, i) => { for (let q = 0; q < 4; q++) paint(n * 2 + i * 4 + q, K[(i + (q > 1 ? 1 : 0)) % 6]); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = 20; scene.add(m);
  return (t, night) => {
    m.visible = night < .6; if (!m.visible) return; // birds sleep, kites come down
    m.material.color.setScalar(1 - night * .7);
    list.forEach((b, i) => {
      const a = b.a + t * b.s, x = b.h[0] + Math.cos(a) * b.r, z = b.h[2] + Math.sin(a) * b.r, y = b.h[1] + b.y + Math.sin(t * .7 + b.f) * 1.2, fx = -Math.sin(a), fz = Math.cos(a), w = Math.sin(t * 11 + b.f) * .38, o = i * 18;
      for (const s of [0, 1]) { const q = s ? 1 : -1, e = o + s * 9; pos.set([x + fx * .22, y, z + fz * .22, x - fx * .22, y, z - fz * .22, x + fz * q * .5, y + w * .7, z - fx * q * .5], e); }
    });
    kites.forEach((k, i) => {
      const x = k[0] + Math.sin(t * .5 + i) * 4, y = k[1] + Math.sin(t * .8 + i * 2) * 1.6, z = k[2] + Math.cos(t * .43 + i) * 3, r = Math.sin(t * 1.3 + i) * .4, u = Math.cos(r) * 1.1, v = Math.sin(r) * 1.1, o = (n * 2 + i * 4) * 9;
      const T = [x - v * 1.15, y + u * 1.15, z], B = [x + v * 1.15, y - u * 1.15, z], L = [x - u, y - v, z], Q = [x + u, y + v, z], E = [x + v * 2.4, y - u * 2.4, z];
      pos.set([...T, ...L, ...Q, ...B, ...Q, ...L, ...B, E[0] - .3, E[1], z, E[0] + .3, E[1], z, ...B, ...B, ...B], o);
    });
    g.attributes.position.needsUpdate = true;
  };
}
