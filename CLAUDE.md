# Ek Scooter, Chaar Log

Physics-comedy delivery game. Four friends on one scooter deliver wobbly food around a small open Indian town. Ride anywhere, follow the map.
Current stage: single-player prototype. The only question it has to answer is "do people hit Try again without being asked?"

## Where things stand (25 Dec 2026)
- 25 Dec 2026, asked for by the owner: the straight street with the fridge became an open city with a map, customers and six small deliveries. The list of things to deliver will grow later.
- The old straight-street game is kept, playable, in `old-street/` (open `/old-street/`). Do not edit it.
- The city version has not been playtested by a person yet, so its feel, timing and difficulty are only tuned with the automatic riders. Ask what the owner thinks first.
- From the first playtest, keep: short rounds, a load that clearly leans when steering, one-tap retry, Bunty catching the first fall early on.
- Raju is a Blender model in the game (faces, look-back at the load, gamcha), version 3, not yet confirmed as final. Chotu, Pinky and Bunty are still the code-made `rider()`.
- Not tested on a real phone yet.

## Working with the owner
Explain in plain words, not code. Run commands yourself, and show results as something to play or look at. Challenge weak ideas directly. Do one task at a time and let the owner play before the next.

## Files
- `ART-PLAN.md`: agreed look and the order of art work. Read before touching any model.
- `START-HERE.md`: how to play, and how to change the game from a phone.
- `tests/drive.py`: automatic riders and checks, see Testing.
- `index.html`: page, HUD, start, end, pause and map screens, styles. Loads three.js 0.160.0 from jsDelivr through an import map.
- `blender/surfkit.py`: shared tools for finished characters (shapes, cloth folds, stitching, texture painting). `blender/raju.py` is the quality reference, copy its approach. `blender/viewer.html?who=raju` shows a character alone, through the local server.
- `friends.js`: how the characters move and pull faces. Shared by the game and the viewer.
- `models/`: exported `.glb` files, made by the scripts. Do not edit by hand.
- `game.js`: riding, street life, orders, crash, camera, sound, input, screens. ES modules, no build step. Sections are marked with `/* ---------- */` headers.
- `orders.js`: the deliveries, shops and customers. This is the file to grow.
- `city.js`: the map, buildings, landmarks, what is solid, `route()` and the map picture.
- `things.js`: models made in code: the six deliveries (`DRAW`), people, vehicles, animals. `kit.js`: small shared tools and `Build`.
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
- A new customer: one line in `CUSTOMERS`. Places are a side and fraction of a city cell, run the `map` test afterwards.
- The city: `MAP` in `city.js` is a 5 by 5 grid of block types, 58 m per block. Everything is laid out flat, then `warp()` bends it so streets curve. "Flat" positions are for the layout and solid things, world positions for riding. Use `warp()` and `unwarp()` between them.
- Cows, carts, potholes, breakers and goats: the block under "Street life" in `game.js`. Same places every time. More of them wake up as `save.done` grows (`busy()`).
- People in open places always jump clear and can never be hit. Keep it so.
- Models: each `...Mesh` faces -z and has a `half` size used for crash physics. Swap for Blender `.glb` files one at a time.
- Characters: `friends.js`. `friend()` wraps a `.glb` with parts `body` (seat and legs), `chest`, `arm_l/r`, `fore_l/r`, `head`, `face_calm/worried/scream/dazed`, `scarf_1/2`, and shape keys `wind_a/b` for the shirt. `pose()` leans the chest, keeps the hands on the handlebar, turns the head and moves cloth. Arm lengths there must match `blender/raju.py`. `act()` in `game.js` picks the mood and must never change `G`.
- Physics: `ride()`, `solid()` and `others()` for riding, `tumble()` for crashes, at a fixed 1/60 s step. Drawing code (`place`, `shoot`, `act`) must not change the ride.
- `keepSmooth()` lowers sharpness on slow devices, and undoes it when it does not help (battery savers cap at 30 fps).

## Testing
Run `python3 tests/drive.py` after changing tuning, the city or orders (needs `pip install playwright` and `playwright install chromium`). Parts can run side by side: `map screens`, `shift`, `wander`, `biryani pizza`, `dabba eggs`, `cake fish`. All of them together take about two minutes.
- `map`: every shop and door is on the street, free, and reachable. `screens`: every button and the full pick up, drop, retry, deliver, pay cycle. `shift`: 8 minutes of work. `wander`: random riding, nobody may get stuck, leave town or touch a person. All must show no problems.
- Baseline, on time out of careful 12, novice 9, racer 6: biryani 9/8/5, pizza 12/9/6, dabba 10/7/4, eggs 9/7/4, cake 8/4/5, fish 10/6/2. Shift: 9 to 11 deliveries. Results move a little with every change. Careless riders should sometimes drop the harder items (`tip`), careful ones rarely.
- `window.EK` exposes `G` (state), `input`, `start()`, `step()`, `newJob(kind)`, `reset(place, job)`. Set `EK.manual = true` to stop the draw loop, then call `EK.step()` in a loop to simulate fast. These are simulated riders, not proof that it is fun or fair for people.

## Roadmap gates
1. 10 groups of friends try it. At least 6 ask for another go unprompted. If not, change the core loop or stop.
2. Four-player by link: one device runs the simulation, others send only their input (steer, gas and brake, lean, hold cargo).
3. Public link: 30%+ next-day return and at least one new player per existing player.
4. Only then: Steam or mobile.

Agreed exceptions: the open city with a growing list of deliveries (25 Dec 2026), and the stylised art pass in `ART-PLAN.md` one step at a time. Realistic art is not agreed.
