/* Today's challenge: three orders and one rule, the same for everybody on that date. There is no server: the date is the seed.
   Playing it is in game.js, see "Today's challenge" there. A shared link carries the day and the score to beat. */
import { rng } from './kit.js';

export const COUNT = 3, POINTS = { food: 500, second: 20, stunt: 3, drop: 150 }; // food: for a perfect delivery. second: for each second left. drop: lost for each fall
export const RULES = [ // one a day. day: time of day, see sky.js. limit: more or less time. hurt: how easily food is damaged. stunt: points for jumps and close calls
  { name: 'Night shift', why: 'Same streets, no sun.', day: 560 },
  { name: 'Show-off day', why: 'Jumps and close calls count three times.', stunt: 3 },
  { name: 'Hungry city', why: 'Everybody wants it faster.', limit: .85 },
  { name: 'Handle with care', why: 'Food gets damaged twice as fast.', hurt: 2 },
  { name: 'Tall orders', why: 'Only the wobbliest food today.', only: ['dabba', 'cake', 'fish'] },
];
export const FACE = { biryani: '🍛', pizza: '🍕', dabba: '🍱', eggs: '🥚', cake: '🎂', fish: '🐠' };
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const pretty = key => { const [, m, d] = key.split('-'); return `${+d} ${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[m - 1]}`; };
export const nextDay = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5) == 1; // is b the day after a?
/* items: names of the food. far(item): [[customer number, metres], ...] */
export function plan(key, items, far) {
  let seed = 7; for (const c of key) seed = Math.imul(seed, 31) + c.charCodeAt(0) | 0; const R = rng(seed), take = list => list.splice(R() * list.length | 0, 1)[0]; R();
  const rule = RULES[R() * RULES.length | 0], left = [...(rule.only || items)], used = [], jobs = [];
  while (jobs.length < COUNT) { const item = take(left), fit = far(item).filter(([i, m]) => m > 120 && m < 260 && !used.includes(i)), [who] = take(fit.length ? fit : far(item)); used.push(who); jobs.push({ item, who }); }
  return { key, rule, jobs };
}
export const points = (cond, seconds, fell, bonus) => Math.max(0, Math.round(POINTS.food * cond * (seconds > 0 ? 1 : .5)) + Math.max(0, Math.ceil(seconds)) * POINTS.second - fell * POINTS.drop) + bonus;
export const link = (key, score) => `${location.origin}${location.pathname}?day=${key}&beat=${score}`;
export const shareText = (key, score, list) => `Ek Scooter, Chaar Log\n${pretty(key)} challenge: ${score} points\n${list.map(q => FACE[q.item] + '💥'.repeat(Math.min(3, q.fell)) + '⭐'.repeat(q.stars)).join('  ')}\nBeat me:`;
export function dare(search = location.search) { // the score a friend sent, if it is for today
  const q = new URLSearchParams(search), n = Number(q.get('beat')); return q.get('day') == today() && Number.isInteger(n) && n > 0 && n < 100000 ? n : 0;
}
