# Art plan

Agreed direction: **rich cartoon, not realistic.** Bright small-town India, chunky shapes, big expressions. Crashes must stay funny, so nobody looks hurt: no blood, no injuries, animals always walk away.

## Order of work
Finish one step, let the owner play it, then go on.

1. **Friends** (Chotu, Raju, Pinky, Bunty). Models done on 26 Dec 2026, waiting for the owner's verdict.
   - Four distinct silhouettes: small, helmeted, long plait, big.
   - Faces for calm, worried, screaming, dazed. Switch on load lean, jumps and crash.
   - Loose clothes, hair and dupatta that move with speed.
2. **Crash**. Done in code on 26 Dec 2026, waiting for the owner's verdict.
   - Floppier bodies with separate arms and legs.
   - Each delivery breaks in its own way: rice everywhere, rolling eggs, cake on faces, a hopping goldfish.
   - Better slow motion. Keep retry to one tap.
   - **Scooter**, asked for by the owner on 26 Dec 2026: made in code (`scooter.js`), old Indian family scooter with painted art, chrome, turning wheels and handlebar. Waiting for the owner's verdict.
3. **City** (the open town exists since 25 Dec 2026, code-made shapes)
   - Done in code on 26 Dec 2026: time of day with lamps, stains on walls and road, film posters, Hindi signs, wires, flags, rangolis, dust. Still open: textures on shutters, deeper potholes, monsoon, Blender buildings.
4. **Autos and animals**. Done in code on 26 Dec 2026 (`traffic.js`), waiting for the owner's verdict.
   - Turning wheels, walking legs, tails and ears. Made in code and not in Blender, so there is nothing more to download.

## Budgets, so it still opens fast from a link
- Whole game under 8 MB download, first play under 5 MB.
- Friends up to 6,000 triangles each (raised from 4,000 on 25 Dec 2026, agreed for Raju's rounder shapes, check on a real phone. Now 5,100 to 6,000 each, four files, 2.5 MB together), autos 4,200, cows 3,000, goats 1,500 (all three only nearby, 300 to 500 from further away), deliveries 3,000 each. The scooter has about 8,300, up to 12,000 with every upgrade, because the game is about it.
- Under 150 draw calls and 240,000 triangles on screen, shadows included (now up to about 95 and 232,000 on a phone screen, so new models must replace old ones, not add to them).
- Textures 1024 px or smaller, shared between objects. The sheet with all signs is 1024 x 2048.
- These are starting targets. Check frame rate on a real mid-range Android phone, aim for 50+ fps.

## Blender to game
- Write each model as a Blender Python script in `blender/`, run with `blender --background --python blender/<name>.py`, export `.glb` to `models/`. Keep the scripts so models can be regenerated.
- Units in metres, origin where the current code model has it, front facing -z in the game.
- The game uses ES modules with an import map (`three` 0.160.0 and `three/addons/`), so it needs a local server and does not open by double-click.
- Keep the code-made models as a fallback until each replacement works.
- Keep `half` sizes and the `SHAPE` circles in `game.js` matched to the new models, then run `tests/drive.py`.
- Only use downloaded assets whose licence allows commercial use. List each one in `CREDITS.md`.

## If realism comes up again
Make the same crash in both styles, show both clips to 10 people, and let the result decide.
