"""Automatic riders for the open city. Run: python3 tests/drive.py [part ...]
Parts: map, wander, screens, shift, town (petrol, chai, police, licence, garage, jumps), and the items biryani pizza dabba eggs cake fish. No part means all of them.
The parts do not depend on each other, so they can run side by side."""
import functools, http.server, os, pathlib, sys, threading
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding='utf-8')  # Windows cannot print the rupee sign otherwise
ITEMS = ['biryani', 'pizza', 'dabba', 'eggs', 'cake', 'fish']
ONLY = sys.argv[1:] or ['map', 'wander', 'screens', 'shift', 'town', *ITEMS]
ROOT = pathlib.Path(__file__).resolve().parent.parent

HELP = r'''(() => { const E = EK, C = E.city;
window.seed = s => { let a = s | 0; Math.random = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
// One rider. gas: speed it likes. lag: steps between decisions (slow reactions). care: looks after the load and brakes for corners.
window.rider = ({ gas, lag, care }, until, limit = 60 * 150) => { let k = 0, way, u = 0, back = 0, slow = 0, lane = 2.2;
  while (k++ < limit && E.G.mode == 'ride' && !until()) { const G = E.G, goal = E.goal();
    if (goal && k % lag == 1 || k == 1) { const f = C.unwarp(G.x, G.z), dir = [Math.sin(G.h), -Math.cos(G.h)]; if (goal) way = C.route(f, goal.flat, dir).points; else { E.step(); continue; }
      let near = Math.hypot(goal.x - G.x, goal.z - G.z), see = near < 13 ? near : 5.5 + G.v * .6, pts = way, i = 1, d = see, corner = 99, run = 0, p = pts[pts.length - 1], seg = [0, 0];
      for (; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d <= l) { p = [a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l]; seg = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; break; } d -= l; }
      for (let q = 1; q < pts.length - 1; q++) { const a = pts[q - 1], b = pts[q], c = pts[q + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); run += l; const t = Math.abs(turn(Math.atan2(b[0] - a[0], a[1] - b[1]), Math.atan2(c[0] - b[0], b[1] - c[1]))); if (t > .7 && l > 3) { corner = run; break; } }
      let best = 1e9, aim = p; if (near > 13) for (let o = -4; o <= 4; o += .5) { // choose where to ride across the street
        const t = C.warp(p[0] + seg[1] * o, p[1] - seg[0] * o); let c = Math.abs(o - 2.2) * .35 + Math.abs(o - lane) * .25; const dx = t[0] - G.x, dz = t[1] - G.z, L = Math.hypot(dx, dz) || 1;
        for (const list of [E.still, E.goats, E.autos]) for (const q of list) { if (list == E.still ? !E.awake(q) || q.k == 'breaker' : list == E.goats ? !q.live : !q.a) continue; const T = Math.min(1.2, Math.hypot(q.x - G.x, q.z - G.z) / Math.max(4, G.v)), ex = q.x + (q.vx || 0) * T - G.x, ez = q.z + (q.vz || 0) * T - G.z, a = (ex * dx + ez * dz) / L; if (a < -.5 || a > L + 9) continue; const w = Math.abs(ex * dz - ez * dx) / L, need = q.k == 'pothole' ? 1.1 : q.k == 'goat' ? 1.1 : 1.75; if (w < need) c += (q.k == 'pothole' ? 3 : 14) * (1.4 - a / (L + 9)); }
        if (c < best) { best = c; aim = null; lane = o; aim = [t[0], t[1]]; } } else aim = [goal.x, goal.z];
      const err = turn(G.h, Math.atan2(aim[0] - G.x, G.z - aim[1])); u = cl(err * 2.1, -1, 1);
      if (care && Math.abs(G.tilt) > .22) u = cl(u * .45 + G.tilt * 2.6 + G.tv * .9, -1, 1);
      const bump = E.still.some(q => q.k == 'breaker' && E.awake(q) && Math.hypot(q.x - G.x, q.z - G.z) < 11), want = Math.min(gas, corner < 5 + G.v ? (care ? 6.2 : 9) : 99, near < 22 ? (care ? 7 : 8.5) : 99, best > 9 ? (care ? 5 : 8) : 99, bump && care ? 8 : 99, Math.abs(err) > 1 ? 4.5 : 99, care && Math.abs(G.tilt) > .4 ? 7 : 99);
      E.input.steer = u; E.input.gas = G.v < want; E.input.brake = G.v > want + 1; if (best > 9 || k % 90 < lag) E.honk(); }
    slow = E.G.hold > 0 || E.G.wait > 0 || E.G.v > .7 ? 0 : slow + 1; if (slow > 100) back = 70; if (back > 0) { back--; slow = 0; E.input.gas = false; E.input.brake = true; E.input.steer = -u; }
    E.step(); }
  E.input.steer = 0; E.input.gas = E.input.brake = false; return k; };
window.trip = (item, skill, s) => { seed(s); E.T.police = false; // these trips measure the ride only
  E.save = { cash: 0, done: skill.done ?? 6, best: 0 }; E.turn = 9; E.start(); E.newJob(item); const j = E.G.job;
  const k0 = rider(skill, () => E.carry()), fetched = E.carry(); if (!fetched) return { end: 'fetch-' + (E.G.cause || 'timeout'), k0 };
  const k = rider(skill, () => j.phase == 'done'); return { end: j.phase == 'done' ? (j.t > 0 ? 'done' : 'late') : E.G.cause || 'timeout', time: k / 60, limit: j.limit, cond: j.cond, len: j.len, sum: E.G.last?.sum }; };
E.carry = () => E.G.job?.phase == 'carry'; })(); 0'''

MAPTEST = r'''() => { const E = EK, C = E.city, bad = [], len = [], places = { ...Object.fromEntries(Object.keys(E.SHOPS).map(k => [k, C.shopSpot(k)])), ...Object.fromEntries(E.CUSTOMERS.map(c => [c.name, C.homeSpot(c)])), ...Object.fromEntries(E.places.map(p => [p.id, p])) };
const fronts = [...Object.entries(E.SHOPS).map(([n, s]) => [n, s, 10]), ...E.CUSTOMERS.filter(c => c.gate).map(c => [c.name, c, c.gate[1]]), ...E.places.map(p => [p.id, p, p.w])]; for (const [i, a] of fronts.entries()) for (const b of fronts.slice(i + 1)) if (a[1].cell + a[1].side == b[1].cell + b[1].side) { const p = C.spot(a[1], a[2]).flat, q = C.spot(b[1], b[2]).flat; if (Math.hypot(p[0] - q[0], p[1] - q[1]) < (a[2] + b[2]) / 2 - .01) bad.push(`${a[0]} and ${b[0]} overlap`); }
for (const [n, s] of Object.entries(places)) { if (C.touch(...s.flat, 1.3, .6)) bad.push(n + ': stop circle is inside something solid'); if (C.wet(...s.flat)) bad.push(n + ': in the lake'); if (!C.onRoad(...s.flat)) bad.push(n + ': stop circle is not on the street'); const b = C.unwarp(s.x, s.z); if (Math.hypot(b[0] - s.flat[0], b[1] - s.flat[1]) > .02) bad.push(n + ': map bend does not undo itself'); for (const o of E.still) if (Math.hypot(o.x - s.x, o.z - s.z) < 5 && !['breaker'].includes(o.k)) bad.push(n + ': blocked by a ' + o.k); }
for (const a in E.SHOPS) for (const c of E.CUSTOMERS) { const r = C.route(places[a].flat, places[c.name].flat); len.push(Math.round(r.length)); for (const p of r.points) if (C.touch(...p, 1.2, .5)) bad.push(`way ${a} to ${c.name} goes through a wall`); }
return { places: Object.keys(places).length, ways: len.length, shortest: Math.min(...len), longest: Math.max(...len), problems: bad }; }'''

WANDER = r'''s => { const E = EK, C = E.city; seed(s); E.save = { cash: 0, done: 20, best: 0 }; E.start(); let talks = 0, bad = [], crashes = {}, far = 0, stuck = 0, worst = 0, seen = new Set(), was = 'ride';
for (let k = 0; k < 60 * 240; k++) { const G = E.G; if (k % 25 == 0) { const r = Math.random(); E.input.steer = r < .45 ? 0 : (Math.random() * 2 - 1); E.input.gas = Math.random() < .6; E.input.brake = Math.random() < .12; if (Math.random() < .1) E.honk(); }
  E.step(); const N = E.G; if (N.mode == 'crash' && was == 'ride') { crashes[N.cause] = (crashes[N.cause] || 0) + 1; } was = N.mode; if (N.shown) { E.again(); was = 'ride'; } if (N.mode == 'talk') { talks++; E.answer(0); }
  if (![N.x, N.z, N.h, N.v, N.y, N.tilt].every(Number.isFinite)) { bad.push('broken number at step ' + k); break; }
  if (N.mode == 'ride') { const f = C.unwarp(N.x, N.z), t = C.touch(...f, .9, .2); if (t && t[2] > .4) bad.push(`inside a wall at ${f.map(Math.round)}`); if (Math.max(...f.map(Math.abs)) > C.HALF + 8) bad.push('left the town'); seen.add(f.map(v => Math.floor((v + C.HALF) / C.P)).join()); stuck = N.v < .3 && E.input.gas && !(N.hold > 0) ? stuck + 1 : 0; worst = Math.max(worst, stuck); }
  for (const p of E.folk) if (N.mode == 'ride' && Math.hypot(p.x - N.x, p.z - N.z) < 1.2) bad.push('touched a person'); if (bad.length > 5) break; }
E.input.steer = 0; E.input.gas = E.input.brake = false; return { blocks: seen.size, crashes, 'longest stuck': (worst / 60).toFixed(1) + ' s', 'police stops': talks, deliveries: E.today.done, problems: bad }; }'''

SCREENS = r'''async () => { const E = EK, $ = i => document.getElementById(i), out = [], ok = (n, v) => { if (!v) out.push(n); }, shown = i => !$(i).hidden; let t = performance.now(); const draw = E.renderer.render, run = (n, f) => { for (let i = 0; i < n; i++) { E.renderer.render = i < n - 1 ? () => {} : draw; f && f(); t += 17; E.frame(t); } }; // draws only the last frame, to be quick
localStorage.removeItem('ek-city'); seed(5); E.T.police = false; E.save = { cash: 0, done: 0, best: 0 }; E.turn = 0; $('seemap').click(); ok('map opens from the start screen', shown('atlas') && !shown('start')); $('mapback').click(); ok('and goes back', !shown('atlas') && shown('start') && !shown('hud')); $('play').click(); run(5); ok('start shows the ride', shown('hud') && !shown('start') && E.G.mode == 'ride'); ok('first order is biryani', E.G.job.item == 'biryani'); ok('stands still until told', E.G.v == 0);
$('skip').click(); ok('Other order changes it', E.G.job.item == 'pizza'); $('mini').click(); ok('map opens', shown('atlas') && !shown('hud')); const x = E.G.clock; run(10); ok('map stops the clock', E.G.clock == x); $('mapback').click(); run(2); ok('map closes', !shown('atlas') && shown('hud'));
$('pause').click(); ok('pause', shown('paused')); $('mute').click(); ok('sound off', $('mute').textContent.includes('off')); $('mute').click(); $('resume').click(); ok('resume', !shown('paused') && shown('hud'));
const s = E.G.job.shop; E.G.x = s.x; E.G.z = s.z; run(110); ok('picked up', E.G.job.phase == 'carry' && shown('bal') && shown('time')); ok('food is on the scooter', E.items.pizza.parent && E.items.pizza.parent != E.scene); const t0 = E.G.job.t; run(60); ok('clock waits for you', E.G.job.t == t0);
E.G.parked = false; E.G.tilt = 1.2; E.G.saved = true; E.save.done = 9; run(260); ok('dropping it shows the end screen', shown('end') && $('ewhy').textContent.length > 9); $('again').click(); run(3); ok('try again starts at the shop with the food', !shown('end') && E.G.job.phase == 'carry' && Math.hypot(E.G.x - s.x, E.G.z - s.z) < 1 && E.G.job.t == E.G.job.limit);
const h = E.G.job.home, cash = E.save.cash; E.G.x = h.x; E.G.z = h.z; run(110); ok('delivered and paid', E.save.cash > cash && shown('note') && E.today.done == 1); ok('saved for next time', JSON.parse(localStorage.getItem('ek-city')).cash == E.save.cash); E.G.parked = false; E.G.wait = 1.5; const w = E.city.warp(E.city.LAKE.x, E.city.LAKE.z); E.G.x = w[0]; E.G.z = w[1]; run(330); ok('a new order comes, even after a crash while waiting', E.G.mode == 'ride' && E.G.job.phase == 'fetch' && shown('card'));
E.G.parked = false; const c = E.city.warp(...[E.city.LAKE.x, E.city.LAKE.z]); E.G.x = c[0]; E.G.z = c[1]; run(40); ok('lake makes a splash', E.G.mode == 'crash' && E.G.cause == 'lake'); run(240); ok('back on the road by itself', E.G.mode == 'ride' && !E.city.wet(...E.city.unwarp(E.G.x, E.G.z)));
let calls = 0, tris = 0; for (const [i, l] of [...E.CUSTOMERS.map(q => E.city.homeSpot(q)), ...Object.keys(E.SHOPS).map(E.city.shopSpot)].entries()) for (const d of [0, Math.PI]) { E.reset({ x: l.x, z: l.z, h: l.h + d }, E.G.job); run(2); calls = Math.max(calls, E.renderer.info.render.calls); tris = Math.max(tris, E.renderer.info.render.triangles); }
return { failed: out, 'most draw calls': calls, 'most triangles': tris }; }'''

SHIFT = r'''s => { const E = EK; seed(s); E.save = { cash: 0, done: 0, best: 0 }; E.turn = 0; E.today.cash = E.today.done = 0; E.start(); let lost = {}, items = new Set(), who = new Set(), idle = 0, worst = 0, last = -1, police = 0, fills = 0, empty = 0;
for (let k = 0; k < 60 * 60 * 8;) { const G = E.G; if (G.shown) { lost[G.cause] = (lost[G.cause] || 0) + 1; Math.random() < .5 ? E.again() : E.other(); } if (E.G.mode == 'talk') { police++; E.answer(0); continue; } if (E.save.fuel < .3 && !E.G.detour && !E.carry()) { fills++; E.headTo(E.nearest('pump')); } if (E.save.fuel <= 0) empty++; if (E.G.mode == 'crash') { E.step(); k++; continue; } const n = E.today.done; items.add(E.G.job.item); who.add(E.G.job.who.name); k += rider({ gas: police % 2 ? 11 : 13, lag: 8, care: true }, () => E.today.done > n || (E.save.fuel < .3 && !E.G.detour && !E.carry()), 60 * 100); if (E.today.done == last) { if (++idle > 14) return { problems: 'no delivery for a long time', at: [E.G.x, E.G.z], job: E.G.job.phase }; } else idle = 0; last = E.today.done; }
return { deliveries: E.today.done, earned: E.today.cash, 'different items': items.size, 'different customers': who.size, 'orders lost': lost, 'petrol stops': fills, 'police stops': police, 'money left': E.save.cash, problems: [] }; }'''

TOWN = r'''() => { const E = EK, C = E.city, out = [], notes = {}, ok = (n, v) => { if (!v) out.push(n); }, run = (n, f) => { for (let i = 0; i < n; i++) { if (f && f()) return i; E.step(); } return n; }, id = n => E.places.find(p => p.id == n), at = (p, more = {}) => { E.reset(p, E.G.job); Object.assign(E.G, { parked: false }, more); };
const fresh = (more, item = 'pizza') => { seed(3); E.T.police = true; E.save = { cash: 500, done: 9, best: 0, licence: true, ...more }; E.start(); E.newJob(item); }, still = () => { E.input.steer = 0; E.input.gas = E.input.brake = false; };
// old saves
E.save = { cash: 7, done: 3, best: 1 }; ok('an old save gets a full tank', E.save.fuel == 1 && E.save.cash == 7 && E.save.paints.length == 1); E.save = { cash: 7, done: 3, best: 1, fuel: null, up: 5 }; ok('a broken save is repaired', E.save.fuel == 1 && typeof E.save.up == 'object');
// petrol
fresh({ fuel: .5 }); at(E.SHOPS && C.shopSpot('biryani')); E.G.v = 8; const f0 = E.save.fuel; E.input.gas = true; run(120); ok('riding uses petrol', E.save.fuel < f0); fresh({ fuel: .5, done: 0 }); at(C.shopSpot('biryani')); E.input.gas = true; run(120); ok('no petrol used on the very first order', E.save.fuel == .5);
fresh({ fuel: .2 }); at(id('pump1')); still(); run(5); ok('the pump offers petrol', E.G.door?.id == 'pump1'); E.enter(); run(120); ok('the tank is full and paid', E.save.fuel > .99 && E.save.cash < 500 && E.save.cash > 400); run(5); ok('a full tank is not offered petrol', !E.G.door);
fresh({ fuel: 0, cash: 0 }); at(id('pump2')); still(); run(5); E.enter(); run(120); ok('no money: still gets some petrol, never below zero', E.save.fuel > .3 && E.save.cash == 0);
for (const s of Object.keys(E.SHOPS)) { fresh({ fuel: 0, cash: 0 }); at(C.shopSpot(s)); E.headTo(E.nearest('pump')); let top = 0; const n = (() => { let t = 0; while (t < 60 * 90 && E.save.fuel == 0) { if (E.G.mode == 'talk') E.answer(0); if (E.G.mode != 'ride') { E.step(); t++; continue; } t += rider({ gas: 9, lag: 8, care: true }, () => (top = Math.max(top, E.G.y > 0 ? 0 : E.G.v), E.save.fuel > 0), 600); } return t; })(); ok(`empty tank at ${s}: the friends push it to a pump`, E.save.fuel > 0); ok('pushing is slow', top < 6.5); (notes['longest push'] ||= []).push(Math.round(n / 60)); } notes['longest push'] = Math.max(...notes['longest push']) + ' s';
// chai
fresh({}); at(id('chai1')); still(); run(5); E.enter(); run(100); ok('chai costs 10 and lasts', E.save.cash == 490 && E.G.chai > 40); const sway = chai => { fresh({}, 'eggs'); const j = E.G.job; j.phase = 'carry'; E.reset(j.shop, j); E.G.parked = false; E.G.chai = chai ? 40 : 0; E.G.v = 7; let m = 0; run(50, () => { E.input.steer = .5; m = Math.max(m, Math.abs(E.G.tilt)); }); still(); return m; }; const a = sway(0), b = sway(1); ok('chai makes the food lean less', b < a * .85); notes.lean = [a, b].map(v => v.toFixed(2)).join(' without, with chai ');
// garage
fresh({ cash: 5000 }); const speed = () => { at(C.shopSpot('biryani')); E.input.gas = true; let m = 0; run(360, () => { m = Math.max(m, E.G.v); return E.G.mode != 'ride'; }); still(); return m; }; const v0 = speed(); fresh({ cash: 5000 }); E.reset(id('garage'), E.G.job); run(5); E.enter(id('garage')); ok('the garage opens', !document.getElementById('garage').hidden && E.G.mode == 'talk'); const press = q => document.querySelector(q).click();
press('[data-tab=up]'); for (let i = 0; i < 3; i++) press('.row button'); ok('three engine upgrades cost 1200', E.save.up.engine == 3 && E.save.cash == 3800); press('[data-tab=paint]'); document.querySelectorAll('.paints button')[1].click(); ok('paint is bought and used', E.save.paint == 1 && E.save.cash == 3760); document.querySelectorAll('.paints button')[0].click(); document.querySelectorAll('.paints button')[1].click(); ok('paint you own is free', E.save.cash == 3760); press('[data-tab=extra]'); press('.row button'); ok('truck horn', E.save.horn == 'truck'); E.closeGarage(); ok('back to riding', E.G.mode == 'ride' && document.getElementById('garage').hidden); ok('saved', JSON.parse(localStorage.getItem('ek-city')).up.engine == 3); const v1 = speed(); ok('a better engine is faster', v1 > v0 + 1); notes['top speed'] = [v0, v1].map(v => Math.round(v * 3.6)).join(' to ') + ' km/h'; fresh({ cash: 10 }); E.openGarage('start'); press('[data-tab=up]'); press('.row button'); ok('cannot buy without money', !E.save.up.engine && E.save.cash == 10); E.closeGarage();
// police
const post = (more, v) => { fresh({ met: true, ...more }); const c = E.cops.find(c => c.post); ok('somebody is on duty', c); if (!c) return; const m = C.nearRoad(...c.post.f), h = c.post.h, w = C.warp(m.x, m.z); at({ x: w[0] - Math.sin(h) * 13, z: w[1] + Math.cos(h) * 13, h }, { v }); c.seen = false; return c; };
post({}, 15); E.input.gas = true; run(60, () => E.G.cop || E.G.mode != 'ride'); ok('too fast: the whistle blows', E.G.cop?.why == 'speed'); E.input.gas = false; E.input.brake = true; run(240, () => E.G.mode != 'ride'); ok('stopping starts a talk', E.G.mode == 'talk' && E.chat.title == 'Too fast!'); still(); const c0 = E.save.cash; E.answer(0); ok('with a licence the fine is half, 40', E.save.cash == c0 - 40 && E.G.mode == 'ride');
post({ licence: false }, 15); E.input.gas = true; run(60, () => E.G.cop); E.input.brake = true; run(240, () => E.G.mode != 'ride'); still(); ok('without a licence it is 80', E.chat?.opts[0][0] == 'Pay ₹80'); let sorry = 0; for (let i = 0; i < 40 && E.chat; i++) { if (E.chat.opts.length < 2) { sorry = 1; break; } E.answer(1); if (!E.chat) sorry = 2; } ok('saying sorry works or gives one more line', sorry > 0); if (E.chat) E.answer(0); ok('after the talk you ride', E.G.mode == 'ride');
post({ cash: 5 }, 15); E.input.gas = true; run(60, () => E.G.cop); E.input.brake = true; run(240, () => E.G.mode != 'ride'); still(); E.answer(0); ok('a fine never takes you below zero', E.save.cash == 0); post({}, 9); run(200); ok('slow riders with a licence are left alone', !E.G.cop && E.G.mode == 'ride'); fresh({ done: 1 }); ok('no police in the first orders', !E.cops.some(c => c.post));
let away = 0, got = 0; for (let s = 0; s < 12; s++) { post({}, 15); seed(s * 11 + 1); E.input.gas = true; run(60, () => E.G.cop); if (!E.G.cop) continue; const slow = s % 2; let n = 0, ran = false; const ahead = () => { const f = C.unwarp(E.G.x, E.G.z), dir = [Math.sin(E.G.h), -Math.cos(E.G.h)]; E.headTo(E.places.map(p => [C.route(f, p.flat, dir), p]).filter(([r]) => { const a = C.warp(...f), b = C.warp(...r.points[1]); return r.length > 60 && (b[0] - a[0]) * dir[0] + (b[1] - a[1]) * dir[1] > 0; }).sort((a, b) => b[0].length - a[0].length)[0]?.[1] || E.places[0]); };
while (E.G.mode == 'ride' && E.G.cop && n < 60 * 40) { ran ||= !!E.G.cop.run; ahead(); n += rider({ gas: slow ? 9 : 16, lag: 6, care: false }, () => !E.G.cop, 120); } // a new far place every two seconds, never behind
if (E.G.mode == 'talk') { got++; ok('caught after running costs more', !ran || /ran away|Pakda/.test(E.chat.text + E.chat.title)); E.answer(0); } else if (E.G.mode == 'ride') away++; still(); if (E.G.mode == 'crash') run(400); } notes['twelve chases'] = `${away} got away, ${got} caught`; ok('some get away and some are caught', away > 0 && got > 0);
// licence
fresh({ licence: false, cash: 80 }); at(id('rto')); still(); run(5); E.enter(); ok('the licence office explains the test', E.G.mode == 'talk'); E.answer(0); ok('the test costs 50 and starts', E.save.cash == 30 && E.G.test); const cl = (v, a, b) => Math.max(a, Math.min(b, v)), turn = (p, q) => Math.atan2(Math.sin(q - p), Math.cos(q - p)); E.G.parked = false; const t = run(60 * 60, () => { if (E.G.mode != 'ride') return true; const g = E.goal(), e = turn(E.G.h, Math.atan2(g.x - E.G.x, E.G.z - g.z)); E.input.steer = cl(e * 2, -1, 1); E.input.gas = Math.abs(e) < .5 && E.G.v < 8; E.input.brake = E.G.v > (Math.abs(e) > .8 ? 5 : 9); }); still(); ok('riding through six gates gives the licence', E.save.licence && E.chat?.card); notes['driving test'] = Math.round(t / 60) + ' s of 32'; if (E.chat) E.answer(0);
fresh({ licence: false }); at(id('rto')); run(5); E.enter(); E.answer(0); E.G.parked = false; still(); E.input.brake = true; run(60 * 40, () => E.G.mode != 'ride'); still(); ok('too slow: try again for free', E.chat?.title == 'Time up!'); const c1 = E.save.cash; E.answer(0); ok('the second try is free', E.save.cash == c1 && E.G.test); E.G.test = null;
// jumps
const jump = v => { fresh({}); const r = E.still.find(o => o.k == 'ramp' && ![...E.autos, ...E.goats, ...E.still].some(q => q != o && Math.hypot(q.x - o.x, q.z - o.z) < 26)) || E.still.find(o => o.k == 'ramp'); at({ x: r.x - Math.sin(r.h) * 10, z: r.z + Math.cos(r.h) * 10, h: r.h }, { v }); E.T.police = false; const c = E.save.cash; let top = 0; E.input.gas = v > 8; run(200, () => { top = Math.max(top, E.G.y); return E.G.mode != 'ride' || (top > .3 && E.G.y <= 0); }); still(); return [top, E.save.cash - c, E.G.mode]; }; const j1 = jump(15), j2 = jump(5); ok('a fast ramp is a big paid jump', j1[0] > 1.2 && j1[1] >= 15); ok('a slow ramp is a small hop', j2[0] < 1.3 && j2[2] == 'ride'); notes.jump = [j1, j2].map(j => `${j[0].toFixed(1)} m high, ₹${j[1]}, ${j[2]}`); E.T.police = false;
// map
fresh({}); run(3); E.bigMap(true); const big = document.getElementById('big'), r = big.getBoundingClientRect(); let picked = 0; for (let y = 4; y < r.height && !picked; y += 6) for (let x = 4; x < r.width; x += 6) { big.dispatchEvent(new MouseEvent('click', { clientX: r.left + x, clientY: r.top + y, bubbles: true })); if (E.G.detour) { picked = 1; break; } } ok('tapping a sign on the map sets the way', picked); E.bigMap(false); E.skip(); ok('cancel stop', !E.G.detour); return { failed: out, notes }; }'''

class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}  # Windows can get this wrong
    def log_message(self, *a): pass

http.server.ThreadingHTTPServer.request_queue_size = 64  # many parts at once must not be turned away
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': 390, 'height': 800}); errors = []
    page.on('pageerror', lambda e: errors.append(str(e))); page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    if os.environ.get('THREE_LOCAL'):  # optional offline copy of three.module.min.js
        page.route('**/three.module.min.js', lambda r: r.fulfill(path=os.environ['THREE_LOCAL'], content_type='text/javascript'))
        page.route('**/fonts.googleapis.com/**', lambda r: r.abort())
    page.goto(f'http://127.0.0.1:{server.server_port}/index.html')
    page.wait_for_function('window.EK && !document.getElementById("play").disabled', timeout=60000)
    page.evaluate('EK.manual = true'); page.evaluate(HELP)
    for part in ONLY:
        if part == 'map': print('Map:', page.evaluate(MAPTEST))
        elif part == 'wander':
            for s in (1, 2, 3): print(f'Random riding {s}, 4 minutes:', page.evaluate(WANDER, s))
        elif part == 'shift': print('An 8 minute shift:', page.evaluate(SHIFT, 3))
        elif part == 'screens': print('Screens:', page.evaluate(SCREENS))
        elif part == 'town': print('Town:', page.evaluate(TOWN))
        else:
            trip = lambda skill, s: page.evaluate('([i, k, s]) => trip(i, k, s)', [part, skill, s])
            careful = [trip({'gas': g, 'lag': l, 'care': True}, i * 10 + n) for i, g in enumerate((8, 10, 12, 14)) for n, l in enumerate((4, 8, 12))]
            novice = [trip({'gas': g, 'lag': l, 'care': False}, 100 + i * 10 + n) for i, g in enumerate((8, 10, 12)) for n, l in enumerate((14, 18, 24))]  # slow reactions, ignores the load
            racer = [trip({'gas': 16, 'lag': 6, 'care': False}, 200 + n) for n in range(6)]  # flat out, never brakes for the load
            won = lambda rs: sum(r['end'] == 'done' for r in rs); done = [r for r in careful + novice + racer if r['end'] == 'done']; fails = [r['end'] for r in careful + novice + racer if r['end'] != 'done']; mean = lambda k: sum(r[k] for r in done) / max(1, len(done))
            print(f"{part}: careful {won(careful)}/12, novice {won(novice)}/9, racer {won(racer)}/6, trip {mean('len'):.0f} m in {mean('time'):.0f} s of {mean('limit'):.0f}, condition {mean('cond') * 100:.0f}%, pay {mean('sum'):.0f}, fails", {k: fails.count(k) for k in sorted(set(fails))})
    print('Page errors:', errors or 'none'); b.close()
