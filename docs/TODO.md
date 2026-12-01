# To do (kept for later)

The owner's notes and plans that wait while the game is made playable first (owner 2026-11-28: "now focus to make the game
playable"). Each item says what it is for, how it should work and how we know it is done.

## 0. The owner's list of 2026-12-01 (kept for later)

1. **The camera goes inside walls** when riding a car (the car camera has no collision with buildings: `carCamera` in
   src/sim/drive.js; the foot camera has `insideBuildingQ`).
2. **The camera goes inside the character** he plays (the foot camera pulled in by its collision ends up inside his body:
   keep a minimum distance, fade him out when it must come that close).
3. **The GPS route fails in many places** ("pathfinding is really bad, it doesn't work many times"): `findRoute` starts and
   ends on `driveRoadAt`'s street; lanes, plazas and streets cut off in the map data (22 in bot_log/after) leave no way;
   walking uses the drivable graph only. To do: a walking graph (lanes, squares, steps), snapping start / end to the nearest
   connected street, a fallback to the nearest reachable point, the city bot to list the unreachable spots.
4. **Focus, stamina and strength x2:** the base, the maximum and the steps between levels (`ABIL` in src/sim/focus.js:
   hp, melee, sprint, swim, recov, focus), the texts that print them.

## 1. The city bot: scan the whole city, write a report, fix, scan again

**Status (0.6.1):** the static scan is built (`tools/citybot.mjs`, `src/sim/citybot.js`) and its first findings fixed (the street
surface, the car on the drawn ground, crossings, props): `bot_log/before` and `bot_log/after`. Still to do from the list below:
the drive mode (`?dev&bot`: the car driving itself, wheels leaving the ground, stuck spots), people walking on the asphalt,
traffic stuck, crossings without a pavement, and the remaining counts in `bot_log/after` (each fixed or explained).

**Why (owner 2026-11-28, after Phase 1 on the TV):** "some places are uneven and the car jumps around in those spots",
trees and street lights must never stand on the asphalt, the pedestrian crossings' white bars must cross the street from
one kerb to the other (not half of it or a part), "and there are many issues". One tool should find them all over the city,
so they are fixed from a list instead of being found one by one while playing.

**What it finds (every finding: type, severity, x / z, the street's name, a picture, the dev URL to stand there):**
- **Uneven driving:** along every street, both lanes, every 0.5 m: the surface the car drives on (`heightAt` + kerbs) and
  the surface that is drawn (a ray on the ground meshes). Flags: a step over 6 cm, a bump (second difference over 8 cm in
  1 m), a cross-slope over 8 %, drawn vs driven over 5 cm, junction plazas that tilt or sit above / below their streets.
- **The car jumping (driving):** the test car driven by itself along the streets (a `?dev&bot` mode, as g_taxi's road bot):
  a wheel leaving the ground, the body's vertical speed or pitch / roll jumping, the car stopping against nothing, turns
  that leave the asphalt, stuck spots. Each with a picture.
- **Things on the asphalt:** every street lamp, tree, palm, traffic-light pole, café table and chair, parked car (and later
  benches, bins, signs) checked against every street's asphalt (with a margin): none may stand on it. Also: inside a
  building, on another prop, floating or sunk (base not at the ground's height).
- **Pedestrian crossings:** each crossing's bars must reach both edges of the asphalt at that point (± 0.3 m), lie across
  the street (not along it), and not run into a building or a junction plaza's edge.
- **Streets and routes:** streets cut off from the network, one-way streets that lead nowhere, U-turn traps, detours much
  longer than the straight distance (junction to junction), traffic that gets stuck in the same place, crossings without a
  pavement on one side.
- **Everything else the walk / drive meets:** gaps where the sea or the sky shows through the ground (the kerb slits of
  0.3.0), buildings on a street, pavements narrower than a person, people walking on the asphalt, lanes with no way out.

**How:**
- `tools/citybot.mjs` (Node, minutes): the static checks straight from `assets/city/` (tiles, roads, index). The surface code
  the game uses (`heightAt`, `onStreet`, junction planes) moves into one module both the game and the tool import, so the
  tool measures exactly what the game drives on.
- `?dev&bot` + `tools/citybot-drive.mjs` (browser, long): the car drives itself street after street (or a sample that covers
  every district), logs the physics problems, takes a picture of each.
- The report: `bot_log/<run>/report.md` (counts by type and district, then each finding), `report.json`, `map.png` (the city
  with numbered markers by type), `shots/`. Two runs kept in the repository: `bot_log/before` and `bot_log/after`.
- The fixing loop: fix the cause in the generator (`tools/build-city.mjs`: placement rules, crossings, kerbs, plazas) or the
  runtime surface, rebuild (`build-city`, `build-pvs`), run the bot again; done when every count is zero (or each remaining
  one is explained in the report).

**Done when:** the whole city scans with zero findings in every category, the drive bot covers every district without a
jump, and the owner drives the old problem spots on the TV and finds them fixed.

## 2. Other notes for later
- **Weapons (parked, owner 2026-11-29):** a knife, a pump shotgun, an assault rifle and petrol bombs that start fires. Half built
  in `docs/wip/weapons.patch` (apply with `git apply -3`): smooth models (`src/world/weapons.js`, gun-metal and tinted-glass parts
  in `CAR_FS`), the combat rules (8 pellets with fall-off and a push, the knife quiet, the throw at the top of the sword-swing clip),
  `src/sim/fire.js` (the bottle's arc, the burst, pools of fire with flames / embers / smoke / a ground glow, people catching fire),
  enemies with knives / shotguns / rifles (police at heat 2-3). Left: the shop rows, the HUD icons, the strings in 4 languages, the
  remote's CH + / CH - for the weapon (`keys: ['channel']`), saves of 8 weapons, a browser check. The patch also holds the two
  small fixes already in 0.5.0 (the gangs' outfit colours, `uses: []`), so `-3` is needed.
- Detailed 30 FPS on the owner's TV (Phase 1 measurement `zmsmocblisy6fvhl5uw2`): 28.9 FPS with 7 % late frames by day at
  the automatic resolution (854 x 480), 24.5 FPS at 1280 x 720 with sun shadows, 29.4 FPS without them: the sun shadows are
  the cost to cut next (cheaper redraws, or off on this TV's tier in the Detailed preset).
- Weapons: a hand grip pose per weapon (the hand now holds them from the animation's own pose); people knocked down by a car
  get up again.

## Zero garbage while driving: the car's step (found 0.4.8)

The garbage check (`tests/gc.mjs`) now also stands on the scooter and in the test car with the engine running (reported, not
failed yet). 0.4.8 removed the big sources (the street and height queries: 1 MB a second; `Math.hypot`). What remains: ~200
bytes per physics step of the car (`src/sim/vehicle.js` step), measured alone in Node (`node --trace-gc`: ~130 scavenges in
300,000 steps driving; the sampling profiler with collected objects: 59 MB in `step`). Its optimised code (TurboFan, inlining
everything) holds three float-to-tagged conversions that allocate a HeapNumber (`--print-opt-code`, the inline allocations
after `heap_number_map`), likely inside the four-wheel loop (3 x 4 ~ 12 numbers a step). Not Maglev, not the fields' types
(all doubles from 0.4.8, `--trace-generalization`), not the wheel objects' shapes (one map). Next: a debug look at those three
conversions (`--trace-turbo` on `step`); the same look at the two-wheeler's step (`src/sim/bike.js`: also ~3 small
collections in 30 s standing), then make the check fail again for 'car' and 'ride'. Cost meanwhile: one small
collection a minute or two while driving (~1 ms), not a frame problem.
- **0.6.1:** the car's ground query now reads the drawn triangles (`world.js groundQ`, 20 a step): the sampled allocations in the
  car's step went from ~0.8 to ~2.7 MB per 30 s (no collection in the 30 s check: 'still', 'ride' and 'car' 0, 'drive' 3 small
  ones while streaming, as in 0.6.0). The traffic path (`updateCars` / `poseIn`, ~3 MB per 30 s) was already there in 0.6.0.
  The surface function itself allocates nothing once optimised (Node: 1 collection in 2 million calls). Next: the same debug
  look (`--trace-turbo`) at `groundQ` and `poseIn`.
- **0.6.7:** `Math.hypot` removed from the per-frame paths (it made an arguments list each call): the sampled allocations in
  `poseIn` (840 KB / 20 s) are gone, the 30 s check now finds 0 collections riding, 3 in the car (from 6), 12 driving (from 18).
  Left: `updateCars` (~500 KB / 20 s with `poseIn` inlined; V8's `--trace-generalization` shows the traffic cars' x / z
  fields generalised over 14-16 maps: likely megamorphic stores boxing doubles; next: give every moving car one shape from
  birth, `--trace-deopt` showed no deopt) and `updateCrowd`.


## Vehicle condition, what is left (0.7.1)

- **Traffic and police cars** have no condition yet: rammed or shot they drive on. Next: the same `hp` on their records (a
  fixed field), smoke / fire from `src/sim/wreck.js` for the few nearest, a burnt-out police car ends the chase from it.
- **Chain reactions:** a car going up next to another does not set it alight.
- **Recordings wanted** (owner rule: no generated audio): an explosion (the tank plays three recorded impacts lowered until
  then), a fire's crackle loop; the police siren the owner wants (he says the current one sounds like an ambulance).
- **The body's look:** soot only darkens the paint; dents and broken glass would need per-vertex damage in the car shader.
