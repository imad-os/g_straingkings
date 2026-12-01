# To do

The one list of what is left (owner 2026-12-01: "save the to-do list in todo.md, nothing duplicated"). It replaces
`docs/TODO.md`. The phone's own plan, with the status of each app, stays in `docs/phone_funcs.md`; the whole game's plan in
`docs/DESIGN.md`. Done items leave this list (their story is in the release notes of DESIGN.md / CLAUDE.md).

## Waiting for the owner

1. **The Missions app's name:** "Agenda" for now. Options: Agenda, Hustle, Deals, Plans, Jobs, Notes, The Book.
2. **Act 2's story:** the outline in `docs/DESIGN.md` (section 14) waits for his approval before any mission is built.

## The owner's list (2026-12-01)

3. **The camera goes inside walls in a car.** The car camera has no collision with buildings (`carCamera` in
   `src/sim/drive.js`); the foot camera has `insideBuildingQ`.
4. **The camera goes inside the character.** When its collision pulls it in, keep a minimum distance, and fade him out when
   it must come that close.
5. **The GPS: routes that fail, and walking paths.**
   - Today `findRoute` starts and ends on `driveRoadAt`'s street, and walking uses the drivable streets only.
   - Lanes, squares, steps and streets cut off in the map data (22 in `bot_log/after`) leave no way.
   - To do:
     - a walking network (lanes, squares, steps, parks);
     - start / end snapped to the nearest connected street;
     - a fallback to the nearest point it can reach;
     - lane guidance while driving;
     - the city bot to list the unreachable spots.
6. **Strength, stamina and Focus x2:**
   - What doubles: the base, the maximum and the steps between levels (`ABIL` in `src/sim/focus.js`: hp, melee, sprint,
     swim, recov, focus), and the texts that print them.
   - Also fix the check "a new level heals the HP it adds" in `tests/character.mjs`, which fails now and then.

## The phone, Step 2 (details and status in `docs/phone_funcs.md`; vehicle theft removed by the owner: too complex)

7. **Camera and gallery.**
   - Selfie and back camera, zoom, the HUD hidden.
   - Photos on the USB drive with `MyPC.files` (`/photos/`), with their place and time.
   - Photos in WhatUp messages and Snapmatic posts.
8. **RydeMe:** a petit taxi comes, he rides as a passenger to the GPS destination (skippable), and pays the fare.
9. **His own vehicles and Scooter Bros.**
   - His cars: registration, condition, kept in the safehouses' garages.
   - A courier brings one to where he is.
10. **BuckMe extras.**
    - A bank account apart from cash, and savings.
    - ATMs in the streets; deposits and withdrawals.
    - Cash lost when busted or killed; the bank's money is not.

## Sounds (owner rule: recordings only, CC0 or licensed, credited in `assets/LICENSES/`)

11. **Recordings wanted:**
    - the phone's ringtone and notification sounds;
    - the police radio's voices;
    - a GPS voice;
    - a car alarm;
    - an explosion;
    - a fire's crackle;
    - the knife, the shotgun, the rifle and the petrol bomb (the long guns now play the pistol / SMG lower).
    - Also: the owner's ear on the levels of the ones already in.

## Frame rate and memory (the owner's TV first)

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

## The city bot (`tools/citybot.mjs`, reports in `bot_log/`)

14. **Its drive mode** (`?dev&bot` + `tools/citybot-drive.mjs`):
    - the car drives itself street after street;
    - it logs a wheel leaving the ground, jumps of pitch / roll, stops against nothing and stuck spots, each with a picture.
15. **Its remaining counts** (from `bot_log/after`): bumps and steps on the steep streets (finer asphalt where a street bends
    up or down), cross-slopes, crossings on a bend, lamps near a kerb, one-way dead ends, people walking on the asphalt,
    traffic stuck in the same place. Each one fixed or explained in the report; done when the owner drives the old problem
    spots on the TV and finds them fixed.

## The world

16. **Vehicle condition for traffic and police.** Today, rammed or shot, they drive on. To do:
    - the same `hp` as his car;
    - smoke and fire (`src/sim/wreck.js`) for the nearest few;
    - a burnt-out police car ends its chase;
    - a car going up sets the next one alight;
    - dents and broken glass in the car shader.
17. **People:** a proper shirt / jacket / trouser shape (folds, a looser cut), a hood for the djellaba, more body types.
