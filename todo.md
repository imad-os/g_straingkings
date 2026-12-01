# To do

The one list of what is left to do (owner 2026-12-01: "save the to-do list in todo.md, nothing duplicated"; "remove the done
ones, keep only what will be done"). Done work leaves this list at once; its story is in the release notes of
`docs/DESIGN.md` / `CLAUDE.md`. The phone's own plan stays in `docs/phone_funcs.md`, the whole game's plan in `docs/DESIGN.md`.
Owner 2026-12-01: "split this into 4 steps" (Step 1, the fight clubs and the age question, done in 0.13.0); the bank account
dropped ("ignore"); an item found already done when its step starts is checked and skipped.

## Waiting for the owner

1. **Act 2's story:** the outline in `docs/DESIGN.md` (section 14) waits for his approval before any mission is built.

## Step 2: the camera, the GPS, the abilities

2. **The camera goes inside walls in a car.** The car camera has no collision with buildings (`carCamera` in
   `src/sim/drive.js`; checked 2026-12-01: still none); the foot camera has `insideBuildingQ`.
3. **The camera goes inside the character.** When its collision pulls it in (down to 0.35 m today), keep a minimum distance,
   and fade him out when it must come that close.
4. **The GPS: routes that fail, and walking paths.**
   - Today `findRoute` starts and ends on `driveRoadAt`'s street, and walking uses the drivable streets only.
   - Lanes, squares, steps and streets cut off in the map data (22 in `bot_log/after`) leave no way.
   - To do: a walking network (lanes, squares, steps, parks); start / end snapped to the nearest connected street; a fallback
     to the nearest point it can reach; lane guidance while driving; the city bot to list the unreachable spots.
5. **Strength, stamina and Focus x2:**
   - What doubles: the base, the maximum and the steps between levels (`ABIL` in `src/sim/focus.js`: hp, melee, sprint,
     swim, recov, focus), and the texts that print them.
   - Also fix the check "a new level heals the HP it adds" in `tests/character.mjs`, which fails now and then.
6. **The story check's m10 pickup** (`tests/story.mjs`): Ilyas is picked up later than the check waits (0.10.9 too); his walk
   to the car should be checked in play.

## Step 3: the phone and the world

7. **Phone camera and gallery** (`docs/phone_funcs.md` Step 2).
   - Selfie and back camera, zoom, the HUD hidden.
   - Photos on the USB drive with `MyPC.files` (`/photos/`), with their place and time.
   - Photos in WhatUp messages and Snapmatic posts.
8. **RydeMe:** a petit taxi comes, he rides as a passenger to the GPS destination (skippable), and pays the fare.
9. **His own vehicles and Scooter Bros.**
   - His cars: registration, condition, kept in the safehouses' garages.
   - A courier brings one to where he is.
10. **Vehicle condition for traffic and police.** Today, rammed or shot, they drive on. To do:
    - the same `hp` as his car;
    - smoke and fire (`src/sim/wreck.js`) for the nearest few;
    - a burnt-out police car ends its chase;
    - a car going up sets the next one alight;
    - dents and broken glass in the car shader.
11. **People:** a proper shirt / jacket / trouser shape (folds, a looser cut), a hood for the djellaba, more body types.

## Step 4: the TV's frame rate, the city's quality, the sounds

12. **Detailed 30 FPS steady on the TV.**
    - The sun shadows are the main cost left: cheaper redraws, or off on this TV's tier.
    - Then the Phase 3 test on the TV.
13. **Garbage while driving:** about one small collection a minute or two.
    - ~200 bytes per car physics step: three float-to-tagged conversions in `src/sim/vehicle.js` `step`, likely in the
      four-wheel loop.
    - `updateCars` / `poseIn`: the traffic cars' records come in many shapes, so their x / z are boxed. Give every moving car
      one shape from birth.
    - `groundQ`; the two-wheeler's step.
    - Then make `tests/gc.mjs` fail again for 'car' and 'ride'.
14. **The city bot's remaining counts** (`tools/citybot.mjs`, `tools/citybot-drive.mjs`, reports in `bot_log/`):
    - the steepest crests, where the drawn ground's 16 m cells still lift the car (`bot_log/drive`: 72 wheels off per 100 km);
    - dead ends: street ends into a kerb or a building corner (47 met);
    - from the static scan (`bot_log/after`): cross-slopes, crossings on a bend, lamps near a kerb, one-way dead ends, people
      walking on the asphalt, traffic stuck in the same place.
    - Each one fixed or explained in the report; done when the owner drives the old problem spots on the TV and finds them fixed.
15. **Recordings wanted** (owner rule: recordings only, CC0 or licensed, credited in `assets/LICENSES/`): the phone's ringtone
    and notification sounds; the police radio's voices; a GPS voice; a car alarm; a helicopter. Also the owner's ear on the
    levels (0.10.11 set them all on one scale: `tools/audio-level.mjs`).
