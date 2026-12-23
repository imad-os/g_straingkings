# To do

The one list of what is left (owner 2026-12-02: "make them a to-do list and let's do them: the bugs first, then smarter people,
then Step 4; one by one, after each one update this file and push"). Done work leaves this list at once; its story is in the
release notes of `docs/DESIGN.md` / `CLAUDE.md`. The phone's plan stays in `docs/phone_funcs.md`, the whole game's plan in
`docs/DESIGN.md` (section 14: Act 2 and Act 3 after this list).

## Two-player co-op (planned 2026-12-15)

- Plan: `docs/MULTIPLAYER_PLAN.md` (6 phases, seats first). Phase 1 (seats) shipped in 0.65.0, phase 2 (Play together: the link, the friend drawn) in 0.66.0, phase 3 (riding in one
  car, the host's clock and weather) in 0.67.0 and phase 4 (fighting together, one wanted level, helping up / freeing) in 0.68.0, phase 5 (careers together: shared police
  calls and missions, give money / weapon, quick lines, mark my spot) in 0.69.0 and phase 6 (coach together, rejoin within a minute, pauses, summary, friend arrow,
  far hint) in 0.70.0, all to try on the TV (phases 2 to 6 need two devices on the same Wi-Fi, or two tabs of one browser). Open from phase 6: the two-tab
  browser test `tests/coop.mjs` and the frame-time check with the friend on screen. Open from phase 4: cars go through the friend's enemies;
  passers-by are not shared. Open from phase 5: mission drones / boats / plane / helicopter not drawn on the guest; the mate's
  cuffing has no hands; assists not a saved stat.

## Arrests and crimes (0.53.0)

- Done: handcuffs and the arrest scene, the prisoner's police car in the cases, seven kinds of crime with their own behaviour, the car chase.
  Open: a handcuff click recording (a light metal sound stands in); how it runs on the TV.

## Horn (0.51.1)
Done: the horn sounds as long as the button is held (its recording is mostly silence: only its steady part loops).

## Controller defaults (0.51.0)

- Done: the owner's mapping is the default. Open: at the wheel the owner left radio previous / source, GPS and look behind unbound (as asked, not changed); on foot look behind is unbound because ▶ is the next weapon.

## Radio (0.50.0)

- Done: remembers the last ride. Open: on foot, music the car started still pauses on getting out (kept as before); say if it should go on.

## The Tesla model (0.49.0)

- No opening doors on it (like the police models); the first-person cabin (src/world/cockpit.js) is the game's generic one scaled to `STYLES.tesla`: look at it in play on the TV.

## Police career (owner 2026-12-10; 0.40.0 step 1: careers, saves, station; 0.41.0: calls, wheel, HUD, colleagues)

- **Done in 0.41.0:** dispatch calls (robbery, street fight, stolen car, suspicious person, armed suspects; on shift every 45-110 s,
  off duty a crime nearby every 150-260 s), the L command wheel (stop, hands up, get down, cuff, search, arrest, take the call,
  backup), suspects calm / fleeing / fighting, tackles, arrests with pay + XP, backup officers, colleagues greeting him, the
  rogue officer (they hunt him; XP lost), the police HUD and call card, three stations with a shield marker. `tests/cop.mjs`.
- **Done in 0.46.4:** shots and rams at suspects no longer count as misconduct in a case or on a call's scene (the cases broke
  when he went rogue); a fallen anti-gang officer no longer fails c4; a two-suspect call counts the first arrest; tap ▶ takes a
  call; Dispatch shows the call (take / decline / GPS); the call card's case title, seconds left, arrests, larger TV text.
  Left: a play run of c1-c5 and the calls on the TV (no browser where it was done).
- **Done in 0.44.1:** the arm patch one whole badge on the outside of each sleeve; the helicopters white with green and yellow
  stripes for the police; the police models' far levels simplified (~200-300 triangles).
- **Done in 0.44.0:** the real Moroccan police arm patch and the Sûreté Nationale livery (owner's photos, drawn by the shaders), the
  owner's four police car models (saloon, SUV, muscle car, coupé) for traffic police and his patrol cars. Left: the pack's licence
  from the owner.
- **Done in 0.43.0:** the police story: a case a game day from the commissioner, each the other side of a crime mission (the AI
  plays the criminals), with the drone, the helicopter, chases, raids with the anti-gang brigade. Left: more cases (Act 2's
  heists from the police side: the port, the bank, the boat chase), the crime story telling of the police cases back (a news
  post, Benali's lines), a boat for the police.
- **Done in 0.42.0:** eight units' uniforms (urban, summer, traffic, motorcycle, tourist, judicial, anti-gang, intervention) for him
  and every officer, by the stars and the call; the police HUD's own design (square map, status panel). Left: white gloves are drawn
  only with long sleeves; no traffic officers posted at junctions yet; motorcycle squads have no motorbikes in pursuits yet.
- **Stage 1 assets:** the officer's own 3D model (CC0 candidate: Poly Pizza "SWAT" Btfn3G5Xv4) and a real patrol car model (CC0
  Poly Pizza "Police Car" BwwnUrWGmV / "SUV" xsMtZhBkxL, in a Moroccan white / blue livery). The owner's zip (2026-12-10, 22
  low-poly GLBs, US livery, no licence file) was judged too toy-like next to the game's cars: not used.
- **Left:** traffic stops (ID, licence, ticket), pursuits by car (the suspect driving off in the stolen car), the misconduct
  ladder (reprimand / suspension / demotion; today only the rogue hunt), his own dispatch radio voice lines (the call lines use
  the scanner's takes), handcuff / radio recordings (silent now), performance on the TV of the call scenes.
- Tesla / Salma / Glovo / inDrive stay in both careers.

## Waiting for the owner

- **Act 2's story:** the outline in `docs/DESIGN.md` (section 13.1) waits for his approval before any mission is built.

## 1. Bugs

- **Old checks failing before 0.48.0 too** (found while updating the menu tests, 2026-12-11; same failures on the 0.47.0 build):
  `tests/droneshop.mjs` and `tests/spy.mjs` expect the prices / pay from before the 0.39.0 economy (quadcopter 3 000 now 8 500,
  spy jobs 900-1 400 now 7 500-11 000); `tests/business.mjs` no longer finds Le Phare at its door (0.47.0 throws in `goTo`,
  0.48.0 opens an empty screen); `tests/weather.mjs` "fog" compares saturation with a clear day that is already grey since the
  neutral daylight of 0.16.19.
  `tests/garage.mjs` still stores a car without registering it (needed since 0.39.0) and fails the same on 0.53.3.
  `tests/devspawn.mjs`: Spawn a vehicle's kind 19 lands ~967 m away and index 16 is no longer the black C3 (the list grew).
- `tests/talk.mjs` fails 2-3 of its checks at random (the gun's scared count, the robbery, someone speaking first): the crowd it
  picks from differs run to run (seen on 0.16.11 as on 0.16.12); the check needs fixed people, not the game a change.

## 2. Smarter people (`docs/npc_ai_request.md`; 0.16.0 gave everyone a mind, a short memory, talks with him)

Done (0.16.7-0.16.13).

## 3. Step 4: the TV's frame rate, the city's quality

8. **Detailed 30 FPS steady on the TV:** 0.16.14 switches the sun shadows off for the moment when Detailed 30 runs late at
   960x540 or below (back after 15 s on time; ☀✕ in the numbers line). Waiting for the owner: "Measure and send" on the TV
   (Detailed 30 by day) to see how often it happens and the frame rate with it.
9. **Garbage while driving** (0.16.15: the streets one shape, the traffic's rare paths in helpers: the traffic's garbage standing
   7.3 -> 1.8 MB / 30 s, in the car 12.4 -> 7.4, on the scooter 14.5 -> 6.0; V8 still drops the optimised `updateCars` /
   `updateCrowd` ~10 times a minute the first time a rare path runs (`--js-flags=--trace-deopt`, see CLAUDE.md 0.16.15); 0.16.16: the
   traffic's step rebuilt so (CLAUDE.md), `updateCars` no longer allocates; next the same for `updateCrowd` / `socialStep`). Still: ~200 bytes per car physics step in
   `src/sim/vehicle.js` `step`; `updateCars` / `poseIn` (traffic records in many shapes: give every moving car one shape);
   `groundQ`; the two-wheeler's step. Then `tests/gc.mjs` passes for 'car' and 'ride'.
   0.47.0 (code review): the car physics step's root cause fixed (fields added after the constructor, the spinAngle wrap
   branch: ~170 bytes a step when deoptimised); agents' fields declared. Left: run `tests/gc.mjs` on 'car' and 'ride'.
10. **The city bot's remaining counts** (`tools/citybot.mjs`, `tools/citybot-drive.mjs`, `bot_log/`): the steepest crests (72
    wheels off per 100 km), streets that end into a kerb or a building corner (47), cross-slopes, crossings on a bend, lamps
    near a kerb, one-way dead ends, people on the asphalt, traffic stuck. Each fixed or explained in the report.
11. **Chases on the TV** (0.44.3 `tests/perfchase.mjs`: the chase's JavaScript ~halved on the PC): waiting for the owner's TV
   (a chase at 4-5 stars on Light, Detailed and Ultra, "Measure and send" / the numbers line). Left: major GCs now and then
   (10-25 ms on the PC, not from the chase), the car physics step's garbage (`step` in vehicle.js, the bits counted in item 9).
12. **A rare 85-110 ms frame of the chip at the wheel** (seen in 0.44.3 and 0.45.0 measurements, `docs/ULTRA60.md` section 0; p95 normal):
   most likely a newly streamed tile's first draw (shader / buffer first use). Find with `SK.prof(1, true)` which pass.
   0.47.0 (code review): the helicopter searchlight's and the markers' shaders now built at load (the searchlight compiled
   mid-chase), near buildings' big uploads wait for half the frame budget, streaming and detail share one budget.
   **0.75.0: done** (`warmUp` in gl.js behind the loading screen, stepTile's step 0 in three parts); to be measured on the TV.
13. **Tangier like the real one** (owner 2026-12-22: "if I just drive in a place I should recognise it"; the Tangier map only):
   `docs/XBOX_TV_PLAN.md` step 8 (the popular places) and step 9 (the rest). **0.79.0: the Grand Socco (approved by the owner 2026-12-23);
   0.80.0: the centre; 0.81.0: the medina and the Kasbah; 0.82.0: the seafront, the Marchan, Iberia, Malabata, Casabarata, Bni Makada, the Rabat road.**
   0.83.0: step 9 (real outlines everywhere, every mosque, the real shop names, the avenues' middle strips).
   0.84.0: the new land (Cap Spartel, the Caves of Hercules, Achakar, Parc Perdicaris, the Grand Stade). **Every place of the list is in.** Left: the owner's own 20-street test (Developer tools > "Do I know this place?").
14. **The Console level** (0.78.0): on the Xbox One X, Measure & send, then an hour of play; with its numbers decide on what waits (reflections on shop
   windows and car paint, real windows on the far city, more people, finer textures: `docs/XBOX_TV_PLAN.md` step 6).
15. **Mission 16's GPS** ended 1334 m short at its step 33: **done in 0.82.0** (a route held 512 points; 2048 now; it ends at the street nearest the airfield, 122 m from the plane).
16. **A car that turned round on the spot**: seen once in `tests/traffic.mjs` while 0.82.0 was tested (one car in one run; three runs since: none). Cause not found. Look at it when it shows again.


## 0.39.0 left (owner 2026-12-09)
- The 10 real Tangier car parks: placed in 0.39.2 (`tests/carparks.mjs`). His own garages (`addOwnBay` in bays.js): still no places; ask the owner for his description before placing them.
- Drone circuits: on both maps since 0.39.3.
