# Ek Scooter, Chaar Log

Physics-comedy delivery game. Four friends on one scooter deliver wobbly food around a small open Indian town. Ride anywhere, follow the map.
Current stage: single-player prototype. The only question it has to answer is "do people hit Try again without being asked?"

## Where things stand (26 Dec 2026)
- 26 Dec 2026, asked for by the owner: batches 1 (music), 2 (friends' skills), 3 (special orders, today's challenge), 4 (railway gates, rival riders), 5 (new autos, cows and goats that move) and 6 (festivals) of `BATCHES.md`, which holds the agreed order of all coming work. One batch at a time, the owner plays before the next. None is confirmed by the owner yet, ask how the music sounds on a phone first.
- 26 Dec 2026, asked for by the owner: softer riding (the stick never starts the scooter unless pushed up, letting go rolls on instead of braking), a new crash (step 2 of `ART-PLAN.md`) and a new scooter. None of it confirmed by the owner yet. Ask how the riding feels first.
- 26 Dec 2026, asked for by the owner: Chotu, Pinky and Bunty are now Blender models in Raju's quality. This finishes the models of step 1 of `ART-PLAN.md`. Not yet confirmed by the owner as final.
- 26 Dec 2026, asked for by the owner: better light, a more Indian city, petrol, police and licence, garage, stunts, a smaller HUD and an analog stick. `BRIEF.md` is the plan for this and holds the list of ideas for later. Ask the owner which idea comes next.
- 25 Dec 2026, asked for by the owner: the straight street with the fridge became an open city with a map, customers and six small deliveries. The list of things to deliver will grow later.
- The old straight-street game is kept, playable, in `old-street/` (open `/old-street/`). Do not edit it.
- The city version has not been playtested by a person yet, so its feel, timing and difficulty are only tuned with the automatic riders. Ask what the owner thinks first.
- From the first playtest, keep: short rounds, a load that clearly leans when steering, one-tap retry, Bunty catching the first fall early on.
- Raju is version 3, not yet confirmed as final. The code-made `rider()` of all four stays as a fallback for a file that does not load.
- Not tested on a real phone yet.

## Working with the owner
Explain in plain words, not code. Run commands yourself, and show results as something to play or look at. Challenge weak ideas directly. Do one task at a time and let the owner play before the next.

## Files
- `ART-PLAN.md`: agreed look and the order of art work. Read before touching any model.
- `BRIEF.md`: what the game is aiming for (Crazy Taxi energy, our own look), the rules for new systems, and ideas for later. Take the feel only, never names, music or art from other games.
- `BATCHES.md`: the agreed list of coming work, in order, with what is on hold and why.
- `START-HERE.md`: how to play, and how to change the game from a phone.
- `tests/drive.py`: automatic riders and checks, see Testing.
- `index.html`: page, HUD, start, end, pause and map screens, styles. Loads three.js 0.160.0 from jsDelivr through an import map.
- `blender/surfkit.py`: shared tools for finished characters (shapes, cloth folds, stitching, texture painting). `blender/raju.py` is the quality reference, copy its approach. `blender/viewer.html?who=raju` (or `chotu`, `pinky`, `bunty`, `scooter`, `all`) shows characters alone, through the local server.
- `blender/friendkit.py`: parts shared by `chotu.py`, `pinky.py` and `bunty.py` (faces, arms, hands, feet, hair, collars, flying cloth). A change here needs all three built again.
- `friends.js`: loads the characters, and how they move and pull faces. Shared by the game and the viewer.
- `models/`: exported `.glb` files, made by the scripts. Do not edit by hand.
- `scooter.js`: the scooter, its painted art, turning wheels and handlebar, garage upgrades and extras. The most important thing on screen, the game is named after it.
- `crash.js`: how each delivery breaks, crumbs, splats, dust, dizzy stars, and what lands on whose head (`SPILL`).
- `music.js`: the band. The tune, the drum beat and every instrument are made in code, no sound files. Follows speed, has its own switch (`save.music`).
- `rail.js`: the train, its timetable and the moving gates. The track, tunnels and signs that stand still are in `city.js` (`RAIL`, `track()`, `cutting()`, `hill()`, `crossingSigns()`).
- `festival.js`: Holi, Ganpati, Diwali and weddings: when (`feastFor()`), decorations, processions, balloons, fireworks, and how nobody in a procession is ever touched (`push()`, `gap()`).
- `daily.js`: today's challenge. The date is the seed for three orders and one rule (`RULES`), points, the text and link to share.
- `game.js`: riding, street life, orders, crash, camera, sound, input, screens. ES modules, no build step. Sections are marked with `/* ---------- */` headers.
- `orders.js`: the deliveries, shops, customers, places (petrol pumps, chai, garage, licence office), police posts, ramps, prices, upgrades, paints and extras. This is the file to grow.
- `city.js`: the map, buildings, landmarks, what is solid, `route()` and the map picture.
- `sky.js`: time of day, sun, clouds, stars, lamps, birds and kites. One day lasts 800 seconds.
- `traffic.js`: autos, cows and goats, how they look and move. Only for show. Each is one mesh with bones, with a fine version up to 34 m away (`FINE`) and a rough one for further away and for shadows. Uses the shapes, surface and picture (`auto0` to `auto3` are the backs of the autos) of `scooter.js`.
- `things.js`: models made in code: the six deliveries (`DRAW`), people, motorbikes and things on the road. `kit.js`: small shared tools, `Build`, and the surface of walls and roads.
- `old-street/`: the first version with the fridge.

## Run
`npx serve .` and open the address it prints. Double-clicking `index.html` no longer works. On a phone, open the same address over Wi-Fi.

## Repo and web link
- Repo: `magravedi/ek-scooter` on GitHub, public, main branch `main`. Everyone can read it, so never commit names, email addresses, passwords or keys.
- Web link: https://magravedi.github.io/ek-scooter/ (GitHub Pages, from `main`). It updates by itself a few minutes after a push to `main`. The first version is at `/old-street/`.
- The owner usually works from a phone and shares this link, so keep `main` playable: run the tests first, then push. After a push, check that the link loads the new version.
- Browsers keep saved copies for about 10 minutes. The script at the end of `index.html` asks for newer files each time the game opens. A new `.js` file must be added to its list.
- `.nojekyll` must stay, it makes GitHub serve the files as they are.

## Where to change things
- Feel: the `T` object at the top of `game.js` (speed, steering, fall angle, crash limits, time allowed).
- A new delivery: add it to `ITEMS` and `SHOPS` in `orders.js` and draw it in `DRAW` in `things.js`, same name. `steady`, `sway`, `jolt` and `fragile` make it easy or hard. `half` must match the drawing.
- Special orders: items in `ITEMS` with `to`, `via` and `call`. They come only by phone (`askSpecial()`), after 5 deliveries and then every 4. `seen()` handles the stops on the way, Try again starts from the last stop. `melt` loses condition every second.
- Today's challenge: `run` in `game.js` is set while it is played. Then no police, petrol, places, upgrades, haggling or money, so scores can be compared: `up()`, `level()` and `law()` take care of it, use them instead of `save` in riding code. Opens after 2 deliveries, from the start and pause screens. After two falls on one order Bunty catches the next. Changing `plan()` or `RULES` changes today's orders for people with an older copy.
- Railway: runs north to south through the second column of blocks and crosses all six east-west streets, so about one trip in three meets it. Timing is `TRAIN` in `rail.js`. A gate is closed about 9 seconds, and at any moment it is closed one time in six. Starts after 2 deliveries, and starts afresh with every challenge. Riding fast into a closed gate is a crash, slowly is a bump. The train never touches anybody: it brakes and waits for whoever is on the track (`taken`), and `railway()` in `game.js` keeps the scooter off a passing train. Keep it so. Whoever is between the gates can always ride out. No shop or door may stand on the line, the `map` test checks it.
- Festivals: words, dates and orders are in `FEASTS`, numbers in `FEAST` (`orders.js`), code under "Festivals" in `game.js`. Three orders long, from the sixth delivery on, then three quiet ones, in turn. On the real dates (`days`, checked until 2030) the whole day, from the third order. Dates are missing after 2030. Never in the challenge. To look at one at once: open the game with `?festival=holi` (or `ganpati`, `diwali`, `wedding`), or set `T.feasts`.
- Processions walk on the way from shop to door, on about two of three orders. The street is swept first (`o.gone`), autos stay out (`fest.shuts()`). Nobody in them, and never the Ganpati murti, can be touched, hit or joked about: you slow down and slide around. Stopping next to it pays 10 seconds and money, once. A balloon or firework shakes the food but alone never drops it. Keep all of this so.
- Holi colour on walls, road, friends and scooter is `POWDER` in `kit.js`, how much is `air.holi` and `air.dye`.
- Rival riders: `RACES` and `RIVALS` in `orders.js`, code under "Rival riders" in `game.js`. Every third normal order from the fifth on is a race for a small prize. Losing costs nothing else, elbows are never a crash, no police during a race, no races in the challenge.
- The one line in the middle of the screen is `news()`: police, then a closed gate, then the race. Never add a second line.
- A new customer: one line in `CUSTOMERS`. Places are a side and fraction of a city cell, run the `map` test afterwards.
- The city: `MAP` in `city.js` is a 5 by 5 grid of block types, 58 m per block. Everything is laid out flat, then `warp()` bends it so streets curve. "Flat" positions are for the layout and solid things, world positions for riding. Use `warp()` and `unwarp()` between them.
- Colours that mean something (in `kit.js`): shapes painted `WINDOW` or `BULB` glow at night, `KERB` becomes yellow and black stripes.
- Signs, posters and rangolis are drawn into one shared picture (`ART` in `city.js`, 1024 x 2048). Hindi text needs its letters loaded first, see `document.fonts.load`.
- Places: `PLACES` in `orders.js`, what each one does is `DOOR` and `enter()` in `game.js`. Police: `police()` and `caught()`. They stop only riders over 40 km/h or without a licence, never before the second delivery, and a fine never takes money below zero. No bribes. Garage: `UPGRADES` in `orders.js`, `up()` reads the level.
- The game can never get stuck: with no petrol the friends push, and a pump gives some petrol even without money. Keep it so.
- Friends' skills: numbers in `SKILLS`, words in `SHOUTS` and `DEALS` in `orders.js`, code under "What the friends can do" in `game.js`. All start at the third order. Chotu (`lookout()`) shouts what is ahead and which side is free. Bunty (`holdOn()`) steadies the food once per delivery. Pinky (`haggle()`) asks for more money and can lose some. The one big button shows what `action()` returns, never add a second button.
- Saved game: new fields go into `FRESH()`, `tidy()` repairs old saves.
- Controls: the stick gives `input.steer` (-1 to 1) and `input.gas` (0 to 1), pulling it down brakes. It moves to where the thumb lands, and follows the thumb sideways only, so easing back never brakes by accident. Only gas or brake may move a standing scooter, steering never. Letting go is not a brake: it glides down to `cruise` and keeps rolling until the brake. Keep it so, the owner asked for it. Gas, brake and horn buttons and the keys still work.
- Cows, carts, potholes, breakers and goats: the block under "Street life" in `game.js`. Same places every time. More of them wake up as `save.done` grows (`busy()`).
- How autos and animals move is `LIVE` in `traffic.js`. It must never change where they are, the `screens` test checks it. Cows and goats face -x, autos -z, as `SHAPE` in `game.js` expects.
- Far away town blocks leave out small shapes, and small shapes throw no shadow: `tiers()` in `kit.js`, `draw()` and `cull()` in `city.js`.
- People in open places always jump clear and can never be hit. Keep it so.
- Models: each `...Mesh` faces -z and has a `half` size used for crash physics. Swap for Blender `.glb` files one at a time.
- Characters: `friends.js`. The `FRIENDS` table holds each seat, crash size, arm lengths and what the hands do. Arm lengths must match the Blender scripts, seats and sizes must not change or the ride changes.
- A character `.glb` has parts `body` (seat and legs), `chest`, `arm_l/r`, `fore_l/r`, `head`, `face_calm/worried/scream/dazed`, and where needed `scarf_1..3`, `plait_1..3`, `walk`, `walk_l/r` (Bunty's legs for pushing), and shape keys `wind_a/b` for the shirt. `loadFriend()` joins the parts into one moving mesh, so a friend is one draw call. `wear(face)` picks what shows. Shadows use a rougher copy.
- `pose()` leans the chest, places the hands (handlebar, Raju's shoulder, phone, the load), turns the head and moves cloth. `push()` is Bunty walking behind the scooter. `act()` in `game.js` picks the mood and must never change `G`.
- Scooter: `makeScooter()` in `scooter.js`. `dress(paint, up, extras)` builds it, `live()` moves wheels, handlebar, brake lamps and the lemon, `loose()` and `whole()` take the front wheel off in a crash and put it back. Painted pictures are in `ART` / `drawArt()`. Shadows use plain boxes (`shade`). Seats, grips and carrier must stay in place.
- Crash: `crash()`, `tumble()`, `sitUp()` in `game.js`. The friends fly, land near each other, then sit up dizzy. The end card comes after `SHOW` seconds, a tap skips to it. `EK.crashNow('cow')` starts one for testing. Nobody is ever hurt.
- Leg joints are added when a friend loads (`bendLegs()` in `friends.js`), the `.glb` files have none.
- Physics: `ride()`, `solid()` and `others()` for riding, `tumble()` for crashes, at a fixed 1/60 s step. Drawing code (`place`, `shoot`, `act`) must not change the ride.
- `keepSmooth()` lowers sharpness on slow devices, and undoes it when it does not help (battery savers cap at 30 fps).

## Testing
Run `python3 tests/drive.py` after changing tuning, the city or orders (needs `pip install playwright` and `playwright install chromium`). Parts can run side by side: `map screens`, `town`, `shift`, `wander`, `friends`, `again`, `trouble`, `fest`, `light`, `sideways`, `holi diwali`, `ganpati wedding`, `biryani pizza`, `dabba eggs`, `cake fish`, `shaadi tv kulfi`. All of them together take about two minutes.
- `map`: every shop and door is on the street, free, and reachable. `screens`: every button, the full pick up, drop, retry, deliver, pay cycle, a crash with every delivery, and that the end card fits on upright and sideways phones. `town`: petrol, chai, police and chases, licence test, garage, jumps, old saves. `friends`: haggling pays right, Bunty steadies the food, Chotu never points off the road. `again`: today's challenge from start to share, special orders, and that these screens fit. `trouble`: gates close in time and stop you, the train never touches the scooter, a crash or an auto, rivals find every door, races pay right. `fest`: dates and turns, nobody in a procession touched at any speed or in a crash, rewards, drawing never changes the ride. `light` and `sideways`: the heaviest picture at every stop, with every festival and without, phone upright and on its side. `holi`, `ganpati`, `diwali`, `wedding`: the order of each. All other tests switch festivals off, so numbers do not depend on the date. `shift`: 8 minutes of work, with petrol and police. `wander`: random riding, nobody may get stuck, leave town or touch a person. All must show no problems.
- Baseline, on time out of careful 12, novice 9, racer 6 (26 Dec 2026, with trains, without the skills): biryani 12/8/6, pizza 10/8/5, dabba 12/9/4, eggs 11/9/4, cake 12/4/2, fish 10/7/3, wedding cake 7/7/3, TV 12/7/5, kulfi 11/8/4. One run moves by 2 or 3 either way, the wedding cake, thandai and kulfi by up to 5: compare over 48 rides before blaming a change. With their festival on: thandai 12/8/6, modak 12/9/4, mithai 11/6/4, turbans 11/8/5. Races: careful riders win about two of three they finish, fast ones nearly all. Shift: 7 to 11 deliveries, about 2 petrol stops and 1 police stop. Most on screen: about 105 draw calls and 231,000 triangles upright, 141 and 230,000 on its side, shadows included. The limits are 150 and 240,000, the `screens`, `light` and `sideways` tests check them. A phone on its side and a festival both ask for more, so `crowded()` in `game.js` lets simple houses, autos and animals start nearer then. Numbers before batch 5 (196,000) left out the shadows, the real number was about 260,000. Only one spot is that heavy, near the biryani shop, most views have about 167,000. Results move a little with every change. Careless riders should sometimes drop the harder items (`tip`), careful ones rarely.
- `window.EK` exposes `G` (state), `input`, `start()`, `step()`, `newJob(kind)`, `reset(place, job)`. Set `EK.manual = true` to stop the draw loop, then call `EK.step()` in a loop to simulate fast. These are simulated riders, not proof that it is fun or fair for people.

## Roadmap gates
1. 10 groups of friends try it. At least 6 ask for another go unprompted. If not, change the core loop or stop.
2. Four-player by link: one device runs the simulation, others send only their input (steer, gas and brake, lean, hold cargo).
3. Public link: 30%+ next-day return and at least one new player per existing player.
4. Only then: Steam or mobile.

Agreed exceptions: the open city with a growing list of deliveries (25 Dec 2026), and the stylised art pass in `ART-PLAN.md` one step at a time. Realistic art is not agreed.
