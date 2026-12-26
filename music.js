/* The band: tabla, tuba, harmonium, brass and a flute at night. Everything is made here, there are no sound files and no borrowed tune.
   Standing still it is a slow tabla with a soft drone. The faster you ride, the faster it plays and the more players join in.
   makeBand(ac, out) gives { update(state), fall() }. update() is called on every frame and plans the next fifth of a second.
   Notes are counted in half steps from Sa (C). '-' holds the note before, '.' is silence. One bar is 8 steps in a tune and 16 beats on the tabla. */
const SA = 261.63, TAU = Math.PI * 2, RATE = 22050;

/* ---------- The tune ---------- */
const DAY = [ // 16 bars. Change these lines to change the song
  '4 4 5 7 - 7 9 7', '5 4 2 4 - . 0 .', '4 4 5 7 - 9 10 9', '7 5 4 2 0 - . .',
  '4 4 5 7 - 7 9 7', '5 4 2 4 - . 0 .', '4 4 5 7 - 9 10 9', '7 5 4 2 0 - . .',
  '12 - 12 10 9 - 10 9', '7 - 9 7 5 4 5 7', '12 - 14 12 10 9 7 9', '7 5 4 2 0 . 0 .',
  '4 4 5 7 - 7 9 7', '5 4 2 4 - . 0 .', '7 7 9 10 - 9 7 9', '7 5 4 2 0 - . .',
];
const NIGHT = [
  '7 - - 9 10 - 9 7', '5 - 4 5 7 - - .', '4 - 5 7 9 - 7 5', '4 2 - 4 0 - - .',
  '7 - - 9 10 - 9 7', '5 - 4 5 7 - - .', '12 - 10 9 10 - 9 7', '5 4 - 2 0 - - .',
  '12 - - 10 9 - - 7', '9 - 7 5 4 - - .', '5 - 7 9 10 - 9 7', '4 - 2 - 0 - - .',
  '7 - - 9 10 - 9 7', '5 - 4 5 7 - - .', '4 - 5 7 9 - 7 5', '4 2 - 4 0 - - .',
];
const ROOTS = [[0, 0], [0, 0], [0, 0], [-5, 0], [0, 0], [0, 0], [0, 0], [-5, 0], [-7, -7], [0, -5], [-7, -2], [-5, 0], [0, 0], [0, 0], [0, 0], [-5, 0]]; // two bass notes a bar
const CHORD = { 0: [0, 4, 7], [-5]: [-5, -2, 2], [-7]: [-7, -3, 0], [-2]: [-2, 2, 5] };
// Tabla: D dha, G ge, N na, T tin, k ke. A capital is louder. The last bar of every four has a fill
const BEAT = ['D.k.N.k.G.k.D.N.', 'D.k.N.k.T.k.D.N.', 'D.k.N.kkG.D.N.k.'], FILL = 'D.kkN.kkDkNkDDDD';
// The drums of a procession, and of Holi. X: the big dhol, x: a light stroke, o: both hands
const PARADE = { ganpati: 'X.xxX.xxXxX.oxXx', wedding: 'X.xX.xX.X.xXxxoo', holi: 'X..x.xX.X..xoxX.' };
const tune = bars => bars.flatMap(b => b.split(' ')).map((s, i, all) => { if (s == '-' || s == '.') return null; let n = 1; while (all[i + n] == '-') n++; return [+s, n]; });
const SONG = { day: tune(DAY), night: tune(NIGHT) }, STEPS = DAY.length * 16;

const BELOW = { 14: 10, 12: 9, 10: 7, 9: 5, 7: 4, 5: 2, 4: 0, 2: -2, 0: -3 }; // the second trumpet, a third lower and always in key

/* ---------- The instruments, each one drawn once into a short recording. In small pieces, so the game never stops for it ---------- */
function* instruments(ac, box) {
  let a = 5; const rnd = () => (a = a * 16807 % 2147483647) / 1073741823.5 - 1;
  const make = function* (k, secs, f) { const n = RATE * secs | 0, b = ac.createBuffer(1, n, RATE), d = b.getChannelData(0); let top = 0; for (let i = 0; i < n; i++) { if (i % 1024 == 1023) yield; d[i] = f(i / RATE) * Math.min(1, (n - i) / (RATE * .02)); top = Math.max(top, Math.abs(d[i])); } for (let i = 0; i < n; i++) d[i] /= top; box[k] = b; };
  const skin = (partials, hiss) => t => { let s = rnd() * hiss * Math.exp(-t * 130); for (const [k, v, q] of partials) s += v * Math.sin(TAU * SA * k * t) * Math.exp(-t * q); return s * Math.min(1, t * 900); };
  const low = t => { const p = 78 * t + 34 * (t - (1 - Math.exp(-t * 9)) / 9); return (Math.sin(TAU * p) + .45 * Math.sin(2 * TAU * p) + .2 * Math.sin(3 * TAU * p)) * Math.exp(-t * 7) * Math.min(1, t * 500); }; // the bass drum bends upwards
  const na = skin([[1, .35, 16], [2, .9, 11], [3, .7, 13], [4, .3, 18], [5, .16, 25]], .5), tin = skin([[1, .9, 7], [2, .5, 9], [3, .25, 14]], .25);
  const horn = (f, bright, slow, wave) => t => { let s = 0; const p = TAU * f * t + wave * Math.sin(TAU * 5.4 * t) * Math.min(1, t * 2.5); for (let k = 1; k < 13; k++) s += Math.sin(p * k) / k ** bright * (1 - Math.exp(-t * slow / k)); return s; };
  const reed = t => { let s = 0; for (const f of [SA * .9975, SA * 1.0025]) for (const [k, v] of [[1, .8], [2, 1], [3, .55], [4, .5], [5, .25], [6, .2], [8, .1]]) s += v * Math.sin(TAU * f * k * t + k); return s * (1 - Math.exp(-t * 45)); };
  let air = 0; const flute = t => { air += (rnd() - air) * .35; const p = TAU * SA * 2 * t + 1.1 * Math.sin(TAU * 5 * t) * Math.min(1, t * 1.6); return (Math.sin(p) + .22 * Math.sin(2 * p) + .07 * Math.sin(3 * p) + air * .16) * (1 - Math.exp(-t * 22)); };
  const all = {
    dha: [.5, t => low(t) * 1.1 + na(t) * .8], ge: [.5, low], na: [.35, na], tin: [.5, tin], ke: [.06, t => rnd() * Math.exp(-t * 90)],
    dhol: [.4, t => Math.sin(TAU * (92 * t + 3.4 * (1 - Math.exp(-t * 28)))) * Math.exp(-t * 11) + rnd() * .3 * Math.exp(-t * 60)],
    bell: [.35, t => [[2093, 1], [3301, .8], [4470, .6], [5907, .4]].reduce((s, [f, v]) => s + v * Math.sin(TAU * f * t), 0) * Math.exp(-t * 17)],
    brass: [1.7, horn(SA * 1.5, .75, 60, .5)], tuba: [.7, (h => t => h(t) * Math.exp(-t * 3.2))(horn(SA / 2, 1.15, 90, 0))], reed: [1.9, reed], flute: [2.4, flute],
    drone: [3.2, t => { let s = 0; for (const [f, at] of [[SA * .75, 0], [SA, .8], [SA * 1.002, 1.6], [SA / 2, 2.4]]) if (t > at) for (let k = 1; k < 9; k++) s += Math.sin(TAU * f * k * (t - at)) / k ** .8 * Math.exp(-(t - at) * (1 + k * .35)) * Math.min(1, (t - at) * 60); return s; }],
  };
  for (const k in all) yield* make(k, ...all[k]);
}
const HOME = { brass: 7, tuba: -12, reed: 0, flute: 12 }; // the note each recording was made at

/* ---------- Playing ---------- */
export function makeBand(ac, out) {
  const box = {}, build = instruments(ac, box), mix = ac.createGain(), room = ac.createGain(), press = ac.createDynamicsCompressor(), seats = {}; let ready = false; mix.gain.value = .55; room.gain.value = 0; press.threshold.value = -16; press.ratio.value = 5; mix.connect(press).connect(room).connect(out);
  for (const k of ['drum', 'bass', 'chord', 'reed', 'brass', 'dhol', 'bell', 'flute', 'drone', 'parade']) { seats[k] = ac.createGain(); seats[k].gain.value = 0; seats[k].connect(mix); }
  let on = false, next = 0, i = 0, pace = 0, quiet = 0; const live = {};
  const hit = (sound, seat, t, vol) => { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = box[sound]; g.gain.value = vol; s.connect(g).connect(seats[seat]); s.start(t); };
  const blow = (sound, seat, t, note, len, vol, slide = 0) => {
    const s = ac.createBufferSource(), g = ac.createGain(), r = 2 ** ((note - HOME[sound]) / 12); s.buffer = box[sound]; s.playbackRate.setValueAtTime(r * 2 ** (-slide / 12), t); if (slide) s.playbackRate.exponentialRampToValueAtTime(r, t + .06);
    g.gain.setValueAtTime(vol, t); g.gain.setValueAtTime(vol, t + Math.max(.02, len - .05)); g.gain.linearRampToValueAtTime(0, t + len); s.connect(g).connect(seats[seat]); s.start(t); s.stop(t + len + .02);
  };
  const level = (k, v, t) => { if (live[k] === v) return; live[k] = v; seats[k].gain.setTargetAtTime(v, t, .35); };
  function step(t, one, night, feast) { // one sixteenth of a bar
    const bar = i >> 4, s = i & 15, last = bar % 4 == 3, c = (last ? FILL : BEAT[bar % 3])[s], loud = s % 4 ? .75 : 1;
    if (c != '.') { const [sound, vol] = { D: ['dha', .95], G: ['ge', .9], N: ['na', .55], T: ['tin', .6], k: ['ke', .16] }[c]; hit(sound, 'drum', t, vol * loud); }
    if (feast && live.parade) { const q = PARADE[feast.kind][last && s > 7 ? 15 - s % 4 : s]; if (q == 'X' || q == 'o') hit('dhol', 'parade', t, s % 4 ? .8 : 1); if (q == 'x' || q == 'o') { hit('ke', 'parade', t, .5); hit('na', 'parade', t, .34); } if (feast.kind == 'ganpati' && s % 2 == 0) hit('bell', 'parade', t, .16); }
    if (s % 8 == 0 || (s == 6 && bar % 2) || (last && s > 11)) hit('dhol', 'dhol', t, s % 8 ? .55 : .9); if (s % 4 == 2) hit('bell', 'bell', t, s == 14 ? .5 : .32);
    const root = ROOTS[bar][s >> 3]; if (s % 8 == 0) blow('tuba', 'bass', t, root - 12, one * 3.2, .9); if (s % 8 == 4) blow('tuba', 'bass', t, root - (root < -4 ? 0 : 5) - 12, one * 2.4, .65);
    if (s % 4 == 2) for (const n of CHORD[root]) blow('reed', 'chord', t, n, one * 1.4, .3);
    if (bar % 2 == 0 && s == 0) hit('drone', 'drone', t, .5);
    if (s % 2 == 0) { const n = (night ? SONG.night : SONG.day)[i >> 1]; if (n) { const len = n[1] * one * 2 * .94, slide = n[1] > 1 ? 1 : 0; if (night) blow('flute', 'flute', t, n[0] + 12, Math.min(len, 2.3), .8, slide); blow('reed', 'reed', t, n[0], Math.min(len, 1.8), .6); if (live.brass) { blow('brass', 'brass', t, n[0], Math.min(len, 1.6), .7, slide); if (bar > 7 && bar < 12) blow('brass', 'brass', t, BELOW[n[0]], Math.min(len, 1.6), .35); } } }
    i = (i + 1) % STEPS;
  }
  return {
    get beats() { return Math.round(96 + 42 * pace); }, get step() { return i; }, get playing() { return on; }, get ready() { return ready; },
    /* speed: 0 to 1. night: 0 to 1. feast: { kind, near }, the drums of a festival and how close they are, 0 to 1. hurry: the clock is nearly out. soft: a screen is open */
    update({ play, speed = 0, night = 0, hurry = false, soft = false, feast = null }, now = ac.currentTime) {
      if (!ready) { const t = performance.now(); while (performance.now() - t < 5) if (build.next().done) { ready = true; break; } if (!ready) return; } // 5 ms on every frame until the instruments are made
      if (!play || now < quiet) { if (on) { on = false; room.gain.cancelScheduledValues(now); room.gain.setTargetAtTime(0, now, .06); } return; }
      if (!on) { on = true; i = 0; next = now + .08; pace = 0; } const v = soft ? .16 : .32; if (live.room !== v || room.gain.value < .02) { live.room = v; room.gain.cancelScheduledValues(now); room.gain.setTargetAtTime(v, now, .25); }
      const want = Math.min(1, Math.max(speed, feast ? .55 * feast.near : 0) + (hurry ? .25 : 0)), dark = night > .5; pace += (want - pace) * .012;
      const up = (from, to) => Math.round(Math.max(0, Math.min(1, (pace - from) / (to - from))) * 10) / 10;
      level('drum', .8, now); level('drone', Math.round((.34 - .22 * up(.1, .5)) * 100) / 100, now); level('bass', .5 * up(.08, .3), now); level('chord', .34 * up(.15, .4), now); level('bell', .3 * up(.2, .5), now); level('reed', dark ? .12 : .4 * up(.03, .12), now); level('flute', dark ? .42 : 0, now); level('brass', (dark ? .22 : .52) * up(.35, .6), now); level('dhol', (dark ? .35 : .6) * up(.45, .75), now); level('parade', feast ? Math.round(feast.near * 9) / 10 : 0, now); if (feast?.kind == 'wedding' && feast.near > .4) level('brass', .5, now);
      if (next < now) next = now + .03; // the page was busy
      while (next < now + .2) { const one = 60 / (96 + 42 * pace) / 4; step(next, one, dark, feast); next += one * (i % 2 ? 1.1 : .9); } // a little swing
    },
    fall() { // a crash: the band drops its instruments, then waits
      const t = ac.currentTime; if (!on) return; this.update({ play: false }); quiet = t + 1.9; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = box.brass; s.playbackRate.setValueAtTime(1, t + .25); s.playbackRate.setValueAtTime(.84, t + .5); s.playbackRate.setValueAtTime(.75, t + .75); s.playbackRate.exponentialRampToValueAtTime(.36, t + 1.7); g.gain.setValueAtTime(.12, t + .25); g.gain.linearRampToValueAtTime(0, t + 1.75); s.connect(g).connect(out); s.start(t + .25); s.stop(t + 1.8);
    },
  };
}
