/* The four friends: loading a Blender character and acting (faces, posture, hands, cloth).
   Only for show. Nothing here may change the driving. Used by game.js and blender/viewer.html. */
import * as THREE from 'three';

export const MOODS = ['calm', 'worried', 'scream', 'dazed'];
const UPPER = .385, FORE = .475; // arm lengths, the same as in blender/raju.py
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
const v = () => new THREE.Vector3();

// grip: where the right hand holds on, measured on the scooter. The left hand mirrors it.
export function friend(model, { grip, lean = .2 }) {
  const g = new THREE.Group(), part = n => model.getObjectByName(n); g.add(model);
  g.cloth = [];
  model.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true; if (o.material.map) o.material.map.anisotropy = 4;
    if (o.morphTargetDictionary) g.cloth.push(o);
  });
  g.chest = part('chest'); g.head = part('head');
  g.arms = ['l', 'r'].map(n => { const a = part('arm_' + n); a.rest = 1.1; a.fore = part('fore_' + n); return a; });
  g.faces = MOODS.map(n => part('face_' + n)); g.scarf = [part('scarf_1'), part('scarf_2')].filter(Boolean);
  g.grip = grip; g.lean = lean; g.nod = 0; g.mood = ''; g.held = 0;
  g.half = new THREE.Vector3(.24, .5, .22); g.person = true; return g; // same crash size as rider()
}

function setMood(m, mood, dt) { // hold each face a moment so it never flickers
  m.held -= dt; if (m.mood == mood || (m.held > 0 && MOODS.indexOf(mood) < MOODS.indexOf(m.mood))) return;
  m.mood = mood; m.held = .5; m.faces.forEach((f, i) => f.visible = MOODS[i] == mood);
}

// Turn a limb so its length (-y) points along dir, palm side (+z) facing down.
const X = v(), Y = v(), Z = v(), M = new THREE.Matrix4(), DOWN = new THREE.Vector3(0, -1, 0);
function aim(dir, out) {
  Y.copy(dir).negate().normalize(); Z.copy(DOWN).addScaledVector(Y, -DOWN.dot(Y));
  if (Z.lengthSq() < 1e-4) Z.set(0, 0, 1); Z.normalize(); X.crossVectors(Y, Z);
  return out.setFromRotationMatrix(M.makeBasis(X, Y, Z));
}
const T = v(), D = v(), pole = v(), up = v(), lo = v(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion();
function hold(m) { // bend shoulders and elbows so both hands stay on the handlebar
  m.arms.forEach((a, i) => {
    const side = i ? 1 : -1;
    T.set(side * m.grip[0], m.grip[1], m.grip[2]).sub(m.position).applyQuaternion(q.copy(m.quaternion).invert());
    T.sub(m.chest.position).applyQuaternion(q.copy(m.chest.quaternion).invert());
    D.copy(T).sub(a.position); const d = clamp(D.length(), .2, UPPER + FORE - .004); D.normalize();
    pole.set(side * .85, -.6, .1).addScaledVector(D, -pole.dot(D)).normalize();
    const c = (UPPER * UPPER + d * d - FORE * FORE) / (2 * UPPER * d), s = Math.sqrt(Math.max(0, 1 - c * c));
    up.copy(D).multiplyScalar(c).addScaledVector(pole, s); lo.copy(D).multiplyScalar(d).addScaledVector(up, -UPPER);
    aim(up, a.quaternion); aim(lo, q2); a.fore.quaternion.copy(a.quaternion).invert().multiply(q2);
  });
}

/* s: dt, time, mood, steer (-1 to 1), speed (m/s), air (metres up), crash, look (true = look back at the fridge) */
export function pose(m, s) {
  const { dt, time } = s, c = m.chest.rotation, h = m.head.rotation;
  setMood(m, s.mood, dt);
  const breath = Math.sin(time * 2.4) * .012, fast = clamp((s.speed - 6) / 11, 0, 1);
  c.x = ease(c.x, s.crash ? Math.sin(time * 9) * .25 : -(m.lean + fast * .07) + Math.min(s.air, .8) * .22 + breath, 7, dt);
  c.z = ease(c.z, s.crash ? Math.sin(time * 7 + 1) * .2 : -s.steer * .2, 8, dt);
  c.y = ease(c.y, s.crash ? 0 : s.look ? -.22 : -s.steer * .1, 8, dt);
  h.x = ease(h.x, s.crash ? 0 : s.look ? 0 : m.lean * .8 + fast * .05, 8, dt);
  h.y = ease(h.y, s.look ? -1.75 : s.crash ? 0 : -s.steer * .35, s.look ? 11 : 7, dt);
  h.z = ease(h.z, s.crash ? Math.sin(time * 5) * .25 : s.steer * .1, 8, dt);
  m.head.scale.setScalar(ease(m.head.scale.x, s.mood == 'scream' ? 1.1 : s.mood == 'worried' ? 1.04 : 1, 14, dt)); // a small cartoon pop
  if (s.crash) m.arms.forEach((a, i) => { a.rotation.y = 0; a.rotation.z = ease(a.rotation.z, (i ? 1 : -1) * .35, 6, dt); a.fore.rotation.set(.35 + (s.speed > 1.5 ? Math.sin(time * 19 + i * 2) * .5 : 0), 0, 0); });
  else hold(m);
  const wind = clamp(s.speed / 11, 0, 1), droop = (1 - wind) * .7, flap = .06 + wind * .2;
  m.scarf.forEach((f, j) => f.rotation.set(droop * (j ? .5 : .7) + Math.sin(time * 11 - j * 1.4) * flap * .5, Math.sin(time * 8.3 - j * 1.6) * flap * (j ? 1.4 : .8), droop * .45 + Math.sin(time * 6.1 - j) * flap * .3));
  for (const o of m.cloth) {
    const w = Math.sin(time * 13) * .5, k = o.morphTargetDictionary;
    o.morphTargetInfluences[k.wind_a] = wind * (.5 + w); o.morphTargetInfluences[k.wind_b] = wind * (.5 - w);
  }
}
