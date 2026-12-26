/* The four friends: loading a Blender character and acting (faces, posture, hands, cloth).
   Only for show. Nothing here may change the driving. Used by game.js and blender/viewer.html. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { air, noise, NOISE, POWDER } from './kit.js';

export const MOODS = ['calm', 'worried', 'scream', 'dazed'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
const v = () => new THREE.Vector3();

/* at: seat on the scooter. half: size used by the crash. arm: shoulder to elbow and elbow to hand, the same as in blender/<name>.py.
   lean: how far the back leans forward. turn: how far the head turns to look at the load. hands: where the hands go, see below. elbow: lower number, lower elbows.
   hip, knee: joints of the right leg, the same as in blender/<name>.py. The legs only move in a crash. sit: how high the middle is when sitting on the road. top: top of the head above the neck.
   dazed: where the hands go when sitting on the road after a crash, right and left, from the middle of the body. fold: how far thigh and shin turn to sit flat. */
export const FRIENDS = {
  chotu: { at: [0, 1.03, -.62], half: [.173, .36, .158], arm: [.2, .255], lean: .06, turn: 1.6, hands: 'bar', grip: [.125, 1.17, -.93], elbow: -1.5, hip: [.07, -.3, 0], knee: [.094, -.447, -.02], sit: .36, top: .3, fold: [1.45, .1], dazed: [[.2, .62, -.12], [-.3, -.3, .05]] },
  raju: { at: [0, 1.25, -.08], half: [.24, .5, .22], arm: [.385, .475], lean: .2, turn: 1.75, hands: 'bar', grip: [.3, 1.17, -.93], hip: [.11, -.25, -.03], knee: [.25, -.29, -.385], sit: .37, top: .36, fold: [.06, 1.3], dazed: [[.27, .72, -.16], [-.27, .72, -.16]] },
  pinky: { at: [0, 1.28, .4], half: [.24, .5, .22], arm: [.3, .36], lean: .07, turn: 1.9, hands: 'phone', hip: [.1, -.28, 0], knee: [.318, -.3, -.39], sit: .385, top: .4, fold: [.05, 1.3], dazed: [[.4, .62, -.34], [-.36, -.3, .12]] },
  bunty: { at: [0, 1.32, .88], half: [.269, .56, .246], arm: [.32, .39], lean: -.03, turn: 2.05, hands: 'load', hip: [.16, -.31, -.03], knee: [.425, -.35, -.4], sit: .45, top: .5, fold: [.05, 1.3], dazed: [[.46, -.36, -.02], [-.46, -.36, -.02]] },
};

/* ---------- Loading ----------
   A file has many small parts. They are joined into one skinned mesh, so a friend costs one draw call and one for the shadow.
   The index lists which triangles show: the body, one of the faces, one pair of legs. A rough copy of the body after them casts the shadow. */
const PART = /^(body|chest|head|walk|walk_[lr]|arm_[lr]|fore_[lr]|face_[a-z]+|(scarf|plait)_\d)$/;
const loader = new GLTFLoader();
export const loadFriend = async (name, base = '') => {
  const r = await fetch(`${base}models/${name}.glb`, { cache: 'no-cache' }); // asks for a newer file, so a saved copy never mixes with newer code
  if (!r.ok) throw new Error(`${name}.glb: ${r.status}`);
  return prepare((await loader.parseAsync(await r.arrayBuffer(), '')).scene, name);
};
function prepare(root, name) {
  const nodes = [], meshes = []; root.traverse(o => { if (PART.test(o.name)) nodes.push(o); if (o.isMesh) meshes.push(o); });
  const total = meshes.reduce((n, m) => n + m.geometry.attributes.position.count, 0), waves = {}, parts = nodes.map(() => []), shade = nodes.map(() => []);
  const home = nodes.map(o => { const p = v(); for (let q = o; q && nodes.includes(q); q = q.parent) p.add(q.position); return p; }), above = nodes.map(o => nodes.indexOf(o.parent)), soft = nodes.map(o => /_[2-9]$/.test(o.name)); // where each joint is, its parent, and cloth that bends softly
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2), bone = new Uint8Array(total * 4), weight = new Uint8Array(total * 4), shine = new Uint8Array(total); let at = 0;
  for (const m of meshes) {
    let o = m; while (!nodes.includes(o)) o = o.parent;
    const k = nodes.indexOf(o), g = m.geometry, a = g.attributes, n = a.position.count, ix = g.index.array;
    for (let i = 0; i < n; i++) {
      const q = at + i, x = a.position.getX(i), y = a.position.getY(i), z = a.position.getZ(i); pos.set([x + home[k].x, y + home[k].y, z + home[k].z], q * 3); nor.set([a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)], q * 3); uv.set([a.uv.getX(i), a.uv.getY(i)], q * 2);
      const own = soft[k] ? Math.round(255 * THREE.MathUtils.smoothstep(Math.hypot(x, z, o.name.startsWith('plait') ? y : 0), 0, .1)) : 255; bone[q * 4] = k; bone[q * 4 + 1] = Math.max(0, above[k]); weight[q * 4] = own; weight[q * 4 + 1] = 255 - own; shine[q] = m.material.roughness < .5 ? 255 : 0;
    }
    for (const w in m.morphTargetDictionary || {}) { const t = waves[w] ||= new Float32Array(total * 3), d = g.morphAttributes.position[m.morphTargetDictionary[w]]; for (let i = 0; i < n; i++) t.set([d.getX(i), d.getY(i), d.getZ(i)], (at + i) * 3); }
    for (const i of ix) parts[k].push(at + i);
    if (!o.name.startsWith('face_')) shade[k].push(...rough(pos, ix, at)); at += n;
  }
  const legs = bendLegs(FRIENDS[name], nodes.findIndex(o => o.name == 'body'), nodes.length, total, pos, bone, weight);
  const g = { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(nor, 3), uv: new THREE.BufferAttribute(uv, 2), skinIndex: new THREE.BufferAttribute(bone, 4), skinWeight: new THREE.BufferAttribute(weight, 4, true), shine: new THREE.BufferAttribute(shine, 1, true) };
  const mat = meshes.find(m => m.material.roughness > .5).material; if (mat.map) mat.map.anisotropy = 4;
  mat.onBeforeCompile = s => { // one material, shiny where the model is glossy
    s.uniforms.uNoise = noise; s.uniforms.uDye = air.dye; s.vertexShader = 'attribute float shine; varying float vShine; varying vec3 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vShine = shine; vP = position;');
    s.fragmentShader = 'varying float vShine; varying vec3 vP; uniform float uDye;\n' + NOISE + POWDER + '\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif (uDye > .01) diffuseColor.rgb = gulal(diffuseColor.rgb, vec2(vP.x + vP.z * .7 + 40., vP.y - vP.z * .4 + 40.) * 5.5, uDye);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .28, vShine);');
  };
  return { name, attributes: g, waves, parts, shade, mat, nodes: nodes.map((o, i) => ({ name: o.name, at: o.position.clone(), up: above[i], undo: new THREE.Matrix4().makeTranslation(home[i].negate()) })).concat(legs) };
}
/* The models sit with fixed legs. This adds hips and knees: four joints, and every point of the legs follows the nearest one softly.
   At rest nothing moves, so the friends look the same on the scooter. */
function bendLegs(f, body, first, total, pos, bone, weight) {
  if (!f?.hip || body < 0) return [];
  const smooth = THREE.MathUtils.smoothstep, hip = v().fromArray(f.hip), knee = v().fromArray(f.knee), thigh = knee.clone().sub(hip), len = thigh.length(), fold = thigh.clone().normalize().add(DOWN).normalize(), p = v();
  for (let i = 0; i < total; i++) if (bone[i * 4] == body) {
    const x = pos[i * 3], left = x < 0 ? 0 : 1; p.set(Math.abs(x), pos[i * 3 + 1], pos[i * 3 + 2]);
    const t = smooth(p.clone().sub(hip).dot(thigh) / len / len, .05, .45) * smooth(p.x, .015, .07), s = smooth(p.sub(knee).dot(fold), -.045, .045), low = Math.round(255 * t * s), high = Math.round(255 * t) - low;
    bone[i * 4 + 1] = first + left * 2; bone[i * 4 + 2] = first + left * 2 + 1; weight[i * 4] = 255 - low - high; weight[i * 4 + 1] = high; weight[i * 4 + 2] = low;
  }
  return [-1, 1].flatMap((side, i) => { const a = hip.clone(), b = knee.clone(); a.x *= side; b.x *= side; return [{ name: 'hip_' + 'lr'[i], at: a, up: body, undo: new THREE.Matrix4().makeTranslation(-a.x, -a.y, -a.z) }, { name: 'knee_' + 'lr'[i], at: b.clone().sub(a), up: first + i * 2, undo: new THREE.Matrix4().makeTranslation(-b.x, -b.y, -b.z) }]; });
}
function rough(pos, ix, at) { // the same shape with far fewer triangles: points closer than 5 cm become one
  const seen = new Map(), out = [], S = 20, same = i => { const p = (at + i) * 3, k = `${Math.round(pos[p] * S)},${Math.round(pos[p + 1] * S)},${Math.round(pos[p + 2] * S)}`; if (!seen.has(k)) seen.set(k, at + i); return seen.get(k); };
  for (let i = 0; i < ix.length; i += 3) { const a = same(ix[i]), b = same(ix[i + 1]), c = same(ix[i + 2]); if (a != b && b != c && a != c) out.push(a, b, c); }
  return out;
}

// One friend, ready to sit on the scooter. walking: legs that walk instead of legs that sit.
export function friend(file, { walking = false, ...more } = {}) {
  const g = new THREE.Group(), geo = new THREE.BufferGeometry(), size = file.parts.concat(file.shade).reduce((n, l) => n + l.length, 0);
  for (const k in file.attributes) geo.setAttribute(k, file.attributes[k]);
  const names = Object.keys(file.waves); if (names.length) { geo.morphAttributes.position = names.map(n => Object.assign(new THREE.BufferAttribute(file.waves[n], 3), { name: n })); geo.morphTargetsRelative = true; }
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array(size), 1)); geo.boundingSphere = new THREE.Sphere(v(), 1.2);
  const bones = file.nodes.map(n => { const b = new THREE.Bone(); b.name = n.name; b.position.copy(n.at); return b; }); file.nodes.forEach((n, i) => (n.up < 0 ? g : bones[n.up]).add(bones[i]));
  const mesh = new THREE.SkinnedMesh(geo, file.mat); mesh.bind(new THREE.Skeleton(bones, file.nodes.map(n => n.undo)), new THREE.Matrix4()); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; g.add(mesh);
  const part = n => bones.find(b => b.name == n), list = n => bones.filter(b => b.name.startsWith(n)); let main = 0, all = 0;
  mesh.onBeforeShadow = () => geo.setDrawRange(main, all - main); mesh.onAfterShadow = () => geo.setDrawRange(0, main);
  g.wear = face => { // choose what shows
    const on = file.parts.map((_, i) => file.nodes[i]).map(n => n.name.startsWith('face_') ? n.name == 'face_' + face : n.name == 'body' ? !walking : n.name.startsWith('walk') ? walking : true), a = geo.index.array;
    main = 0; for (const l of file.parts.filter((_, i) => on[i])) { a.set(l, main); main += l.length; } all = main; for (const l of file.shade.filter((_, i) => on[i])) { a.set(l, all); all += l.length; }
    geo.index.needsUpdate = true; geo.setDrawRange(0, main);
  };
  Object.assign(g, FRIENDS[file.name], more); g.name = file.name; g.half = new THREE.Vector3(...g.half); g.person = true; g.mesh = mesh;
  g.chest = part('chest'); g.head = part('head'); g.scarf = list('scarf_'); g.plait = list('plait_'); g.legs = [part('walk_l'), part('walk_r')].filter(Boolean); g.limbs = part('hip_l') ? ['l', 'r'].map(n => [part('hip_' + n), part('knee_' + n)]) : [];
  g.arms = ['l', 'r'].map(n => { const a = part('arm_' + n); a.rest = 1.1; a.fore = part('fore_' + n); a.goal = null; return a; });
  g.waves = names.map((n, i) => i); g.mood = ''; g.held = 0; g.wear('calm'); return g;
}

function setMood(m, mood, dt) { // hold each face a moment so it never flickers
  m.held -= dt; if (m.mood == mood || (m.held > 0 && MOODS.indexOf(mood) < MOODS.indexOf(m.mood))) return;
  m.mood = mood; m.held = .5; m.wear(mood);
}

/* ---------- Hands ----------
   goal() says where a hand should be, in scooter space. hold() bends shoulder and elbow so it gets there. */
const X = v(), Y = v(), Z = v(), M = new THREE.Matrix4(), DOWN = new THREE.Vector3(0, -1, 0), UP = new THREE.Vector3(0, 1, 0);
function aim(dir, out, palm = DOWN) { // turn a limb so its length (-y) points along dir, palm side (+z) facing down
  Y.copy(dir).negate().normalize(); Z.copy(palm).addScaledVector(Y, -palm.dot(Y));
  if (Z.lengthSq() < 1e-4) Z.set(0, 0, 1); Z.normalize(); X.crossVectors(Y, Z);
  return out.setFromRotationMatrix(M.makeBasis(X, Y, Z));
}
const T = v(), D = v(), pole = v(), up = v(), lo = v(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion();
function goal(m, side, s, out) {
  if (m.hands == 'phone') { // Pinky: one hand on Raju, the other films, and waves the phone about when it gets wild
    const f = m.front;
    if (side > 0) return (s.mood == 'scream' || s.air > .2 ? out.set(.36 + Math.sin(s.time * 15) * .07, .72, -.02 + Math.sin(s.time * 11) * .06) : s.mood == 'calm' ? out.set(.33, .5 + Math.sin(s.time * 1.7) * .012, -.37) : out.set(.27, .36, -.24)).add(m.position);
    if (!f?.chest) return out.set(side * .2, 1.51, -.05);
    return out.set(side * .19, .5, .0).applyQuaternion(f.chest.quaternion).add(f.chest.position).applyQuaternion(f.quaternion).add(f.position);
  }
  if (m.hands == 'load') { // Bunty: hugs the load behind him, or holds the carrier
    const l = s.load; if (!l) return out.set(side * .3, .95, 1.2);
    return out.set(side * (l.half.x + .02), Math.min(l.half.y * 1.25, .5), -l.half.z * .45).applyAxisAngle(Z.set(0, 0, 1), l.lean).add(l.at);
  }
  const [x, y, z] = m.grip, a = s.bar || 0; return out.set(side * x * Math.cos(a) + (z + .97) * Math.sin(a), y, z - side * x * Math.sin(a)); // hands follow the handlebar when it turns
}
function hold(m, s) {
  m.arms.forEach((a, i) => {
    const side = i ? 1 : -1; goal(m, side, s, T);
    if (m.hands != 'bar') { a.goal ? a.goal.lerp(T, 1 - Math.exp(-11 * s.dt)) : a.goal = T.clone(); T.copy(a.goal); } // hands that move do it softly
    reach(m, a, i, T.sub(m.position).applyQuaternion(q.copy(m.quaternion).invert()));
  });
}
function reach(m, a, i, T) { // bends one arm so the hand gets to T, measured from the middle of the body
  const [U, F] = m.arm, side = i ? 1 : -1;
  T.sub(m.chest.position).applyQuaternion(q.copy(m.chest.quaternion).invert());
  D.copy(T).sub(a.position); const d = clamp(D.length(), .16, U + F - .004); D.normalize();
  pole.set(side * .85, m.elbow || -.6, .1).addScaledVector(D, -pole.dot(D)).normalize();
  const c = clamp((U * U + d * d - F * F) / (2 * U * d), -1, 1), k = Math.sqrt(1 - c * c);
  up.copy(D).multiplyScalar(c).addScaledVector(pole, k); lo.copy(D).multiplyScalar(d).addScaledVector(up, -U);
  aim(up, a.quaternion); aim(lo, q2, i && m.hands == 'phone' ? UP : DOWN); a.fore.quaternion.copy(a.quaternion).invert().multiply(q2);
}
/* In a crash. In the air arms and legs go everywhere. sit (0 to 1): sitting on the road, seeing stars. */
function flail(m, s) {
  const { dt, time, sit = 0 } = s, wild = clamp(s.speed / 4, 0, 1) * (1 - sit), n = m.at[2] * 5, soft = (o, k, to, rate = 13) => o[k] = ease(o[k], to, rate, dt);
  m.arms.forEach((a, i) => {
    const side = i ? 1 : -1;
    if (sit > .35) { T.fromArray(m.dazed[i ? 0 : 1]); if (T.y > 0) T.y += Math.sin(time * 5 + n) * .02; a.near ? a.near.lerp(T, 1 - Math.exp(-7 * dt)) : a.near = v().set(side * .4, .1, -.2); reach(m, a, i, T.copy(a.near)); return; }
    a.near = a.goal = null; a.rotation.y = 0; soft(a.rotation, 'z', side * (.3 + .5 * wild + Math.sin(time * 13 + i * 2 + n) * .4 * wild)); soft(a.rotation, 'x', wild > .3 ? Math.PI * .8 + Math.sin(time * 17 + i * 2.4 + n) * 1.1 : 1.2 + i * .7, 16);
    a.fore.rotation.set(.35 + Math.abs(Math.sin(time * 15 + i * 2 + n)) * .8 * wild, 0, 0);
  });
  m.limbs.forEach(([hip, knee], i) => {
    const side = i ? 1 : -1, kick = Math.sin(time * 14 + i * Math.PI + n);
    soft(hip.rotation, 'x', sit ? m.fold[0] + Math.sin(time * 3 + i * 2) * .03 : kick * .75 * wild - .15); soft(hip.rotation, 'z', side * (sit ? -.05 : .15 * wild)); soft(knee.rotation, 'x', sit ? m.fold[1] : .15 + (.5 + .5 * Math.sin(time * 14 + i * Math.PI + 1.3 + n)) * wild);
  });
}

/* s: dt, time, mood, steer (-1 to 1), bar (how far the handlebar is turned), speed (m/s), air (metres up), crash, sit (after a crash, 0 to 1), look (true = look back at the load), load ({ half, lean, at } or nothing) */
export function pose(m, s) {
  const { dt, time } = s, c = m.chest.rotation, h = m.head.rotation;
  setMood(m, s.mood, dt);
  const breath = Math.sin(time * 2.4 + m.at[2] * 3) * .012, fast = clamp((s.speed - 6) / 11, 0, 1);
  c.x = ease(c.x, s.crash ? s.sit ? -.1 + Math.sin(time * 2.6 + m.at[2] * 3) * .07 : Math.sin(time * 9) * .3 : -(m.lean + fast * .07) + Math.min(s.air, .8) * .22 + breath, 7, dt);
  c.z = ease(c.z, s.crash ? s.sit ? Math.cos(time * 2.6 + m.at[2] * 3) * .09 : Math.sin(time * 7 + 1) * .25 : -s.steer * .2, 8, dt);
  c.y = ease(c.y, s.crash ? 0 : s.look ? -.22 : -s.steer * .1, 8, dt);
  h.x = ease(h.x, s.crash ? 0 : s.look ? 0 : m.lean * .8 + fast * .05, 8, dt);
  h.y = ease(h.y, s.look ? -m.turn : s.crash ? 0 : -s.steer * .35, s.look ? 11 : 7, dt);
  h.z = ease(h.z, s.crash ? Math.sin(time * (s.sit ? 2.6 : 5) + m.at[2] * 3) * .22 : s.steer * .1, 8, dt);
  m.head.scale.setScalar(ease(m.head.scale.x, s.mood == 'scream' ? 1.1 : s.mood == 'worried' ? 1.04 : 1, 14, dt)); // a small cartoon pop
  if (s.crash) flail(m, s); else for (const [hip, knee] of m.limbs) { hip.rotation.set(0, 0, 0); knee.rotation.set(0, 0, 0); }
  if (!s.crash) hold(m, s);
  const wind = clamp(s.speed / 11, 0, 1), droop = (1 - wind) * .7, flap = .06 + wind * .2;
  m.scarf.forEach((f, j) => f.rotation.set(droop * (j ? .5 : .7) + Math.sin(time * 11 - j * 1.4) * flap * .5, Math.sin(time * 8.3 - j * 1.6) * flap * (j ? 1.4 : .8), droop * .45 + Math.sin(time * 6.1 - j) * flap * .3));
  if (m.plait.length) { // the plait hangs from the head, so it swings the other way when the head turns
    const e = -h.y, out = Math.abs(e) > .6 ? 1 : 0;
    m.plait.forEach((f, j) => j ? f.rotation.set(-wind * .16 + Math.sin(time * 9 - j * 1.1) * flap * .5, 0, Math.sin(time * 7.3 - j * 1.2) * flap * 1.1 + s.steer * .15) : (f.rotation.y = ease(f.rotation.y, e, 9, dt), f.rotation.x = ease(f.rotation.x, -(.06 + wind * .3 + out * .35) - h.x, 9, dt), f.rotation.z = ease(f.rotation.z, s.steer * .35 + Math.sin(time * 5.7) * flap * .7, 9, dt)));
  }
  if (m.waves.length) { const w = Math.sin(time * 13) * .5, i = m.mesh.morphTargetInfluences; i[0] = wind * (.5 + w); i[1] = wind * (.5 - w); }
}
// Bunty behind an empty scooter: leans in and walks. pace: 0 to 1.
export function push(m, time, pace) {
  setMood(m, 'worried', .016); m.arms.forEach((a, i) => { a.rotation.set(1.45, 0, (i ? 1 : -1) * .2); a.fore.rotation.set(.25, 0, (i ? -1 : 1) * .15); });
  m.chest.rotation.set(-.38, Math.sin(time * 11) * .06 * pace, 0); m.head.rotation.set(.3, 0, Math.sin(time * 2.7) * .06);
  m.legs.forEach((l, i) => l.rotation.x = -.08 + Math.sin(time * 11 + i * Math.PI) * .5 * pace);
}
