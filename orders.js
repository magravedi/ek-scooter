/* What can be ordered, who sells it and who wants it. Add new things here.
   A new item also needs a drawing with the same name in DRAW, see things.js.
   Garage prices, police posts, petrol pumps and chai stalls are at the end.
   Places sit on a side (n, e, s, w) of a city cell [column, row], at a fraction f along that side. See MAP in city.js. */

// steady: how strongly it stands up by itself. sway: how much turning throws it. jolt: how much bumps shake it.
// fragile: how fast its condition drops. bits: colours of the mess when it falls.
export const ITEMS = {
  biryani: { name: 'Biryani handi', steady: 6.4, sway: 0.165, jolt: 0.9, fragile: .7, pay: 60, half: [.3, .24, .3], bits: ['#f2b233', '#fff3d6', '#c8462a', '#4aa33a'], fell: 'Biryani on the road. The goats say thank you.' },
  pizza: { name: 'Pizza tower', steady: 5.9, sway: 0.17, jolt: 1, fragile: .8, pay: 70, half: [.28, .28, .28], bits: ['#e8b26a', '#d8342a', '#ffd35c', '#4aa33a'], fell: 'Extra topping: road dust.' },
  dabba: { name: 'Dabba tower', steady: 5.4, sway: 0.16, jolt: 1.1, fragile: .6, pay: 80, half: [.2, .4, .2], bits: ['#c9d2d8', '#f2b233', '#fff3d6', '#4aa33a'], fell: 'Forty lunches, one road.' },
  eggs: { name: 'Egg trays', steady: 5.8, sway: 0.16, jolt: 1.5, fragile: 1.7, pay: 90, half: [.28, .22, .28], bits: ['#fff6e6', '#ffc21c', '#f3dcc0', '#ffc21c'], fell: 'Omelette. Very large omelette.' },
  cake: { name: 'Birthday cake', steady: 5.3, sway: 0.16, jolt: 1.4, fragile: 1.4, pay: 110, half: [.27, .32, .27], bits: ['#ff8fc0', '#fff6e6', '#8a4a2a', '#e8257a'], fell: 'Happy birthday to the pothole.' },
  fish: { name: 'Goldfish bowl', steady: 5.1, sway: 0.165, jolt: 1.4, fragile: 1.2, pay: 130, half: [.28, .28, .28], bits: ['#8fdcff', '#8fdcff', '#ff8a1c', '#d8f6ff'], fell: 'The fish is fine. Chotu caught it in his cooking pot.' },
  // Special orders: long, well paid, offered by phone now and then. shop: who makes it. via: who has to see it on the way. to: who gets it. melt: how much is lost every second
  shaadi: { name: 'Wedding cake', steady: 5.5, sway: 0.15, jolt: 1.2, fragile: .9, pay: 330, half: [.29, .45, .29], bits: ['#fff6e6', '#ff8fc0', '#ffc21c', '#d11a3f'], fell: 'Three floors of cake, one floor of road.', shop: 'cake', via: ['Gupta ji'], to: 'The bride', call: ['The bride is calling', 'Three floors of cake, across the whole town. Gupta ji pays for it, so he must see it first.', '“If it falls, I marry the caterer.”'], seen: ['So big? Who is paying? Oh. Me.'] },
  tv: { name: 'TV for the final', steady: 6.6, sway: 0.14, jolt: 1.5, fragile: 1.7, pay: 290, half: [.3, .27, .23], bits: ['#8a5a2c', '#2b2b38', '#8fdcff', '#c9d2d8'], fell: 'The match is now on the radio.', shop: 'pizza', via: ['Hostel boys'], to: 'Cricket team', call: ['The cricket team is calling', "Sharma ji lends his own TV for the final, and the hostel boys must fix the antenna on the way. It does not lean much, but every pothole hurts it.", '“Last over in five minutes! Bhaago!”'], seen: ['Antenna done. Now nobody breathe.'] },
  kulfi: { name: 'Kulfi matka', steady: 5.7, sway: 0.16, jolt: .9, fragile: .5, pay: 270, half: [.28, .3, .28], bits: ['#fff0cf', '#ffd9a0', '#a8d86a', '#b9602c'], fell: 'Every ant in town is invited.', shop: 'biryani', via: ['Fatima Aapa'], to: 'Kapoor family', melt: .006, call: ['The Kapoor family is calling', 'Fifty kulfis for a birthday on the far side of town. Fatima Aapa made them and must taste one first. They melt from the first second, so no sightseeing.', '“We ordered kulfi, not milkshake. Come fast.”'], seen: ['Perfect. Why are you still standing here?'] },
  // Festival orders: the first one of each festival, see FEASTS
  thandai: { name: 'Thandai for thirty', steady: 5.7, sway: 0.16, jolt: 1.2, fragile: 1.1, pay: 150, half: [.28, .25, .28], bits: ['#fff6dc', '#a8d86a', '#ff8fc0', '#c9d2d8'], fell: 'The road is now the happiest road in town.', shop: 'dabba', via: [], to: 'Hostel boys', feast: 'holi' },
  modak: { name: 'Modak thali', steady: 5.8, sway: 0.16, jolt: 1.2, fragile: .9, pay: 170, half: [.29, .24, .29], bits: ['#fff6e6', '#ffe9c4', '#ffc21c', '#3f9142'], fell: 'Twenty-one modaks on the road. Aaji is already making more.', shop: 'cake', via: [], to: 'Pandit ji', feast: 'ganpati' },
  mithai: { name: 'Diwali mithai', steady: 5.6, sway: 0.165, jolt: 1.1, fragile: .8, pay: 190, half: [.27, .3, .27], bits: ['#ffb02e', '#ff8fc0', '#fff6e6', '#5cb84a'], fell: 'Laddoos roll further than you think.', shop: 'cake', via: [], to: 'Kapoor family', feast: 'diwali' },
  safa: { name: 'Turbans for the baraat', steady: 5.5, sway: 0.16, jolt: .9, fragile: .5, pay: 210, half: [.25, .33, .25], bits: ['#e8257a', '#ffc21c', '#ff7a14', '#1f8a4c'], fell: 'Forty uncles, no turbans. The band plays on.', shop: 'dabba', via: [], to: 'The bride', feast: 'wedding' },
};
export const SPECIALS = Object.keys(ITEMS).filter(k => ITEMS[k].to && !ITEMS[k].feast), CALLS = { from: 5, every: 4 }; // the first call comes after 5 deliveries, then after every 4
export const FIRST_ITEMS = ['biryani', 'pizza', 'dabba', 'eggs', 'cake', 'fish']; // the first six orders, then random

export const SHOPS = {
  biryani: { name: 'Nawab Biryani', cell: [1, 2], side: 'e', f: .5, colors: ['#1f7a46', '#ffe27a'], goods: ['#b06a3a', '#e8251a', '#f2b233'] },
  pizza: { name: 'Sharma Pizza', cell: [2, 1], side: 's', f: .5, colors: ['#d8342a', '#fff6dc'], goods: ['#e8b26a', '#fff6dc', '#d8342a'] },
  dabba: { name: 'Dabba House', cell: [2, 3], side: 'e', f: .2, colors: ['#2d56b3', '#ffffff'], goods: ['#c9d2d8', '#dfe6ea', '#a9b4bc'] },
  eggs: { name: 'Anda Point', cell: [1, 3], side: 'n', f: .8, colors: ['#ffc21c', '#2b1230'], goods: ['#fff6e6', '#f3dcc0', '#fff6e6'] },
  cake: { name: 'Meethi Bakery', cell: [3, 2], side: 'w', f: .5, colors: ['#e8257a', '#fff6dc'], goods: ['#ff8fc0', '#fff6e6', '#8a4a2a'] },
  fish: { name: 'Rangeen Machhli', cell: [3, 1], side: 's', f: .7, colors: ['#00837f', '#ffe27a'], goods: ['#8fdcff', '#ff8a1c', '#5cc4f5'] },
};

// look: how the person is dressed, see rider() in things.js. gate: the building behind them, [style, width, sign].
export const CUSTOMERS = [
  { name: 'Iyer Aunty', look: ['#c2185b', '#7a1f6b', { skirt: '#ffc21c', bun: true }], gate: ['house', 10, 'Iyer Niwas'], where: 'Lake Road', cell: [4, 0], side: 'w', f: .5, thanks: ['Good boys. Now go home and study.', 'Four of you? For this?'] },
  { name: 'Gupta ji', look: ['#fff6dc', '#fff6dc', { mo: true }], gate: ['house', 10, 'Gupta Bhavan'], where: 'Purani Colony', cell: [1, 0], side: 's', f: .25, thanks: ['Discount milega?', 'I will tell your fathers. Good work.'] },
  { name: 'Pandit ji', look: ['#ff8a1c', '#fff6dc', {}], where: 'the temple', cell: [0, 2], side: 'e', f: .5, thanks: ['Bhagwan bhala kare.', 'Blessings for all four. And the scooter.'] },
  { name: 'Cricket team', look: ['#3fb1cf', '#fff', { cap: '#2d56b3' }], where: 'the maidan', cell: [3, 3], side: 'n', f: .3, thanks: ['Drinks break! Drinks break!', 'Can one of you bowl?'] },
  { name: 'Hostel boys', look: ['#4aa33a', '#4a4456', { cap: '#e8257a' }], gate: ['block', 20, 'Boys Hostel'], where: 'Boys Hostel', cell: [0, 4], side: 'n', f: .6, thanks: ['We ordered this last week.', 'Bhai, pay you next month?'] },
  { name: 'Fatima Aapa', look: ['#00837f', '#00837f', { skirt: '#bfe6ea', bun: true }], gate: ['house', 10, 'Fatima Manzil'], where: 'Phool Gali', cell: [0, 1], side: 'e', f: .5, thanks: ['Sit, sit, have some chai.', 'You all look thin. Eat something.'] },
  { name: 'The bride', look: ['#d11a3f', '#d11a3f', { skirt: '#ffc21c', bun: true }], where: 'the wedding tent', cell: [4, 3], side: 's', f: .75, thanks: ['You saved the wedding!', 'Now quickly, dance!'] },
  { name: "D'Souza Uncle", look: ['#fff6dc', '#8a5a2c', { mo: true, cap: '#8a5a2c' }], gate: ['house', 10, "D'Souza Villa"], where: 'Station Road', cell: [2, 4], side: 'n', f: .5, thanks: ['In my time we carried two fridges.', 'Very good, very good, men.'] },
  { name: 'Dr Mehta', look: ['#ffffff', '#4a4456', {}], gate: ['office', 13, 'City Clinic'], where: 'the clinic', cell: [4, 2], side: 'w', f: .5, thanks: ['Anyone hurt? No? Pity.', 'Helmets, boys. All four next time.'] },
  { name: 'Kapoor family', look: ['#7a3fb0', '#4a4456', {}], gate: ['house', 10, 'Kapoor House'], where: 'New Colony', cell: [4, 4], side: 'w', f: .5, thanks: ['Beta, take off your shoes.', 'Put it there. No, there. No.'] },
  { name: 'Boat club', look: ['#2d56b3', '#fff6dc', { cap: '#fff' }], where: 'the lake', cell: [2, 0], side: 's', f: .35, thanks: ['Free boat ride next time!', 'It floats? Very good.'] },
  { name: 'Inspector Rathore', look: ['#c49a5a', '#a87c40', { mo: true, cap: '#8a5a2c' }], gate: ['office', 13, 'Police Thana'], where: 'the thana', cell: [4, 1], side: 'w', f: .5, thanks: ['Four on one scooter? I saw nothing.', 'Licence? Leave it. I am hungry.'] },
  { name: 'Principal madam', look: ['#7a1f6b', '#2d56b3', { skirt: '#ffd35c', bun: true }], gate: ['block', 17, 'Sarkari School'], where: 'the school', cell: [1, 4], side: 'n', f: .82, thanks: ['You four! I remember you four.', 'Late again. But I will allow it.'] },
];

/* ---------- Places you can stop at ---------- */
// kind decides what happens there, see door() in game.js, and how it looks, see townFront() in city.js
export const PLACES = {
  garage: { kind: 'garage', name: 'Raju Garage', label: 'Garage', w: 14, cell: [2, 3], side: 'w', f: .2 },
  pump1: { kind: 'pump', name: 'Bharosa Petrol', label: 'Petrol', w: 15, cell: [1, 3], side: 'e', f: .85 },
  pump2: { kind: 'pump', name: 'Bharosa Petrol', label: 'Petrol', w: 15, cell: [3, 1], side: 'n', f: .4 },
  pump3: { kind: 'pump', name: 'Bharosa Petrol', label: 'Petrol', w: 15, cell: [4, 4], side: 'n', f: .5 },
  rto: { kind: 'rto', name: 'RTO Office', label: 'Licence', w: 14, cell: [3, 4], side: 'n', f: .5 },
  chai1: { kind: 'chai', name: 'Kaka ki Chai', label: 'Chai', w: 8, cell: [1, 1], side: 's', f: .25 },
  chai2: { kind: 'chai', name: 'Kaka ki Chai', label: 'Chai', w: 8, cell: [0, 3], side: 'e', f: .5 },
  chai3: { kind: 'chai', name: 'Kaka ki Chai', label: 'Chai', w: 8, cell: [2, 4], side: 'n', f: .1 },
};
// Things on a street: from crossing [i, j], direction d (1 east, 2 south), t metres along. side: which edge of the street
export const NAKAS = [ // police posts
  { i: 2, j: 1, d: 2, t: 20, side: 1 }, { i: 1, j: 2, d: 1, t: 40, side: -1 }, { i: 4, j: 1, d: 2, t: 45, side: 1 }, { i: 4, j: 3, d: 2, t: 30, side: -1 },
  { i: 1, j: 4, d: 1, t: 11, side: -1 }, { i: 2, j: 1, d: 1, t: 45, side: 1 }, { i: 1, j: 1, d: 2, t: 45, side: 1 }, { i: 3, j: 3, d: 1, t: 44, side: -1 },
];
export const RAMPS = [{ i: 1, j: 0, d: 2, t: 30 }, { i: 3, j: 1, d: 2, t: 22 }, { i: 2, j: 3, d: 1, t: 33 }, { i: 5, j: 2, d: 2, t: 30 }, { i: 0, j: 2, d: 2, t: 30 }, { i: 3, j: 4, d: 2, t: 30 }, { i: 2, j: 5, d: 1, t: 30 }];

/* ---------- Money ---------- */
export const FINES = { speed: 80, papers: 100 }, FUEL_PRICE = 45, CHAI_PRICE = 10, TEST_PRICE = 50; // rupees, petrol is for a full tank
export const UPGRADES = { // three steps each. What they do is in tune() in game.js
  engine: { name: 'Engine', why: 'Faster', cost: [150, 350, 700] },
  brakes: { name: 'Brakes', why: 'Stops sooner', cost: [100, 250, 500] },
  tyres: { name: 'Tyres', why: 'Turns tighter', cost: [100, 250, 500] },
  carrier: { name: 'Carrier springs', why: 'Food leans less', cost: [150, 350, 700] },
  tank: { name: 'Petrol tank', why: 'Goes further', cost: [80, 200, 400] },
};
export const PAINTS = [['Teal', '#00a39b'], ['Rani pink', '#e8257a'], ['Haldi yellow', '#ffc21c'], ['Auto green', '#1f8a4c'], ['Royal blue', '#2d56b3'], ['Kesari orange', '#ff7a14'], ['Maroon', '#8a1538'], ['Night black', '#332d3d'], ['Pearl white', '#fff6e6']], PAINT_PRICE = 40;
export const EXTRAS = { // only looks and sounds
  truck: { name: 'Truck horn', cost: 120, horn: true }, music: { name: 'Musical horn', cost: 200, horn: true },
  garland: { name: 'Marigold garland', cost: 60 }, tassels: { name: 'Handle tassels', cost: 40 }, glow: { name: 'Blue under-light', cost: 250 },
};
// What the friends can do, from the third order on. warn: Chotu sees trouble this many seconds ahead. hold: Bunty keeps the food still for so many seconds, once per delivery.
// luck: how often a customer gives in to Pinky, with 1, 2 or 3 stars. more, less: what she wins or loses, as a part of the pay
export const SKILLS = { from: 2, warn: 2.3, rest: 3, hold: 3, luck: [0, .2, .4, .7], more: .4, less: .3 };
export const SHOUTS = { cow: 'Gaay!', goat: 'Bakri!', auto: 'Auto!', cart: 'Thela!', pothole: 'Gaddha!', breaker: 'Breaker!', naka: 'Naka!', police: 'Police!', phatak: 'Phatak!' }; // what Chotu shouts
/* Festivals. They come by turns: the first after 6 deliveries, for 3 orders, then again after 3 quiet ones. On the real days (days: first and last) the town celebrates all day.
   The dates move every year, add new ones here. splat, bang: how much a balloon or a firework shakes the food. time: extra seconds for joining the dance, wait: extra seconds because of the procession */
export const FEAST = { from: 6, every: 6, last: 3, splat: .34, bang: .42, time: 10, gift: 25, wait: 6, slow: 6.5 };
export const FEASTS = {
  holi: { name: 'Holi', hello: 'Holi hai!', item: 'thandai', text: 'Children throw water balloons from the roofs. A ring on the road shows where the next one lands. Every one that misses you pays.', say: '“Bura na mano, Holi hai!”', days: [['2027-03-22', '2027-03-24'], ['2028-03-10', '2028-03-12'], ['2029-02-28', '2029-03-02'], ['2030-03-19', '2030-03-21']] },
  ganpati: { name: 'Ganeshotsav', hello: 'Ganpati Bappa Morya!', item: 'modak', text: 'A procession with dhol is on your way. Pass it slowly on the free side, or take another street. Stop next to it for a moment and you get 10 more seconds.', say: '“Nobody overtakes Bappa in a hurry.”', walk: 'Procession', join: 'Morya!', days: [['2027-09-04', '2027-09-14'], ['2028-08-23', '2028-09-02'], ['2029-09-11', '2029-09-21'], ['2030-08-31', '2030-09-10']] },
  diwali: { name: 'Diwali', hello: 'Happy Diwali!', item: 'mithai', text: 'Lamps in every street, and fireworks on the road. Ride around the spinning chakris and the fountains: they make the scooter jump.', say: '“Mithai first, rockets later.”', days: [['2027-10-27', '2027-10-31'], ['2028-10-15', '2028-10-19'], ['2029-11-03', '2029-11-07'], ['2030-10-24', '2030-10-28']] },
  wedding: { name: 'Wedding season', hello: 'Shaadi season!', item: 'safa', text: 'The baraat is on your way, with a horse, a band and dancing uncles. Pass it slowly on the free side, or take another street. Stop next to it for a dance and you get 10 more seconds.', say: '“The groom is late. The band is not.”', walk: 'Baraat', join: 'Nacho!', days: [] },
};
export const DEALS = { yes: ['Okay, okay! Take it and go.', 'You will be a lawyer one day.', 'Fine! But tell nobody.'], no: ['For that, less tip!', 'I also know haggling, beta.', 'Do I look like an ATM?'] }; // how customers answer Pinky
export const RANKS = [[0, 'Naya Rider'], [4, 'Mohalla Star'], [10, 'Bazaar Raja'], [20, 'Sheher ka Hero'], [40, 'Scooter Legend']]; // deliveries needed
/* Rival riders: from the fifth order on, every third normal order is a race. Whoever stands at the door first gets the prize. Losing costs nothing else.
   pace: their speed in m/s. They ride a little faster when you lead and slower when they do. wait: seconds they need at the door */
export const RACES = { from: 4, every: 3, prize: 60, pace: 8.6, wait: 1.6 };
export const RIVALS = [
  { name: 'Rocket Rinku', look: ['#ff7a14', '#2b1230', '#1f1722', { helmet: '#ffc21c', mo: true }], bike: '#e8251a', box: '#ffc21c', win: 'Too slow, uncle!', lose: 'My chain came off!' },
  { name: 'Bijli Simran', look: ['#00a39b', '#4a4456', '#1f1722', { helmet: '#e8257a', plait: true }], bike: '#7a3fb0', box: '#e8257a', win: 'Eat my dust, boys!', lose: 'Four against one!' },
  { name: 'Turbo Munna', look: ['#fff6dc', '#2d56b3', '#1f1722', { helmet: '#2d56b3' }], bike: '#1f8a4c', box: '#fff6dc', win: 'Tata, bye bye!', lose: 'I stopped for samosa!' },
];
