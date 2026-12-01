# To do

The one list of what is left (owner 2026-12-01: "save the to-do list in todo.md, nothing duplicated"). It replaces
`docs/TODO.md`. The phone's own plan, with the status of each app, stays in `docs/phone_funcs.md`; the whole game's plan in
`docs/DESIGN.md`. Done items leave this list (their story is in the release notes of DESIGN.md / CLAUDE.md).

## Waiting for the owner

1. **Act 2's story:** the outline in `docs/DESIGN.md` (section 14) waits for his approval before any mission is built.

## The owner's list (2026-12-01)

2. **The camera goes inside walls in a car.** The car camera has no collision with buildings (`carCamera` in
   `src/sim/drive.js`); the foot camera has `insideBuildingQ`.
3. **The camera goes inside the character.** When its collision pulls it in, keep a minimum distance, and fade him out when
   it must come that close.
4. **The GPS: routes that fail, and walking paths.**
   - Today `findRoute` starts and ends on `driveRoadAt`'s street, and walking uses the drivable streets only.
   - Lanes, squares, steps and streets cut off in the map data (22 in `bot_log/after`) leave no way.
   - To do:
     - a walking network (lanes, squares, steps, parks);
     - start / end snapped to the nearest connected street;
     - a fallback to the nearest point it can reach;
     - lane guidance while driving;
     - the city bot to list the unreachable spots.
5. **Strength, stamina and Focus x2:**
   - What doubles: the base, the maximum and the steps between levels (`ABIL` in `src/sim/focus.js`: hp, melee, sprint,
     swim, recov, focus), and the texts that print them.
   - Also fix the check "a new level heals the HP it adds" in `tests/character.mjs`, which fails now and then.

## Done, waiting for the owner's check on the TV (owner 2026-12-01; they leave this list once he is happy)

16. **Parked vehicles even across the city:** at most 4 in the drawn distance, 2 where there are few buildings, none where
    there are none (0.10.8, `parkStep` in `src/world/world.js`).
17. **The driver he pulls out of a car never vanishes:** 30 % follow him and try to stop him, 20 % attack him, the rest run off;
    gone only far away and out of sight (0.10.8, `carjacked` in `src/main.js`).

## The phone, Step 2 (details and status in `docs/phone_funcs.md`; vehicle theft removed by the owner: too complex)

6. **Camera and gallery.**
   - Selfie and back camera, zoom, the HUD hidden.
   - Photos on the USB drive with `MyPC.files` (`/photos/`), with their place and time.
   - Photos in WhatUp messages and Snapmatic posts.
7. **RydeMe:** a petit taxi comes, he rides as a passenger to the GPS destination (skippable), and pays the fare.
8. **His own vehicles and Scooter Bros.**
   - His cars: registration, condition, kept in the safehouses' garages.
   - A courier brings one to where he is.
9. **BuckMe extras.**
    - A bank account apart from cash, and savings.
    - ATMs in the streets; deposits and withdrawals.
    - Cash lost when busted or killed; the bank's money is not.

## Sounds (owner rule: recordings only, CC0 or licensed, credited in `assets/LICENSES/`)

10. **Recordings wanted:**
    - the phone's ringtone and notification sounds;
    - the police radio's voices;
    - a GPS voice;
    - a car alarm;
    - an explosion;
    - a fire's crackle;
    - the knife, the shotgun, the rifle and the petrol bomb (the long guns now play the pistol / SMG lower).
    - Also: the owner's ear on the levels of the ones already in.

## Frame rate and memory (the owner's TV first)

11. **Detailed 30 FPS steady on the TV.**
    - The sun shadows are the main cost left: cheaper redraws, or off on this TV's tier.
    - Then the Phase 3 test on the TV.
12. **Garbage while driving:** about one small collection a minute or two.
    - ~200 bytes per car physics step: three float-to-tagged conversions in `src/sim/vehicle.js` `step`, likely in the
      four-wheel loop.
    - `updateCars` / `poseIn`: the traffic cars' records come in many shapes, so their x / z are boxed. Give every moving car
      one shape from birth.
    - `groundQ`; the two-wheeler's step.
    - Then make `tests/gc.mjs` fail again for 'car' and 'ride'.

## The city bot (`tools/citybot.mjs`, reports in `bot_log/`)

13. **Its counts** (static scan `bot_log/after`; the drive mode, 0.10.9, `bot_log/drive`: the car in the air on the steep
    streets' crests, street ends into a building corner or a kerb): bumps and steps on the steep streets (finer asphalt where a street bends
    up or down), cross-slopes, crossings on a bend, lamps near a kerb, one-way dead ends, people walking on the asphalt,
    traffic stuck in the same place. Each one fixed or explained in the report; done when the owner drives the old problem
    spots on the TV and finds them fixed.

## The world

18. **The story check's m10 pickup** (`tests/story.mjs`): Ilyas is picked up later than the check waits, on 0.10.9 too
    (seen 2026-12-01); his walk to the car should be checked in play.

14. **Vehicle condition for traffic and police.** Today, rammed or shot, they drive on. To do:
    - the same `hp` as his car;
    - smoke and fire (`src/sim/wreck.js`) for the nearest few;
    - a burnt-out police car ends its chase;
    - a car going up sets the next one alight;
    - dents and broken glass in the car shader.
15. **People:** a proper shirt / jacket / trouser shape (folds, a looser cut), a hood for the djellaba, more body types.
