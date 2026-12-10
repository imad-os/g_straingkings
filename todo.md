# To do

The one list of what is left (owner 2026-12-02: "make them a to-do list and let's do them: the bugs first, then smarter people,
then Step 4; one by one, after each one update this file and push"). Done work leaves this list at once; its story is in the
release notes of `docs/DESIGN.md` / `CLAUDE.md`. The phone's plan stays in `docs/phone_funcs.md`, the whole game's plan in
`docs/DESIGN.md` (section 14: Act 2 and Act 3 after this list).

## Police career (owner 2026-12-10; step 1 done in 0.40.0: careers, saves, station, shift, gating, `tests/career.mjs`)

- **Stage 1 assets:** the officer's own 3D model (CC0 candidate: Poly Pizza "SWAT" Btfn3G5Xv4, Quaternius-style rig, 24 clips:
  a new body in `tools/people.mjs`) and a real patrol car model (CC0 Poly Pizza "Police Car" BwwnUrWGmV / "SUV" xsMtZhBkxL,
  converted like the C3, in a white / blue Moroccan livery); credits in `assets/LICENSES/`. Today he wears the clothes system's
  navy uniform and the patrol car is the code-built style 3.
- **Stage 2:** dispatch calls during a shift (accept / decline, GPS, radio, backup) in the Dispatch app; station duties;
  incidents: robbery, street fight, stolen vehicle.
- **Stage 3:** stop / hands up / get down commands (talk `order` / `frisk` exist), suspects cooperative / aggressive / criminal,
  handcuff, search, contraband, arrest; traffic stops (ID, licence, stolen, wanted -> warning / ticket / arrest).
- **Stage 4:** pursuits (minimap mark, backup, AI that drives / crashes / escapes / surrenders), suspicious person, traffic
  violation, armed criminal; the SUV / unmarked car unlocks by rank (rows exist; their own models).
- **Stage 5:** performance on the TV (police assets loaded only in the police career), tests.
- **Still career-blind:** his own police radio (the scanner's voice lines play the eavesdropped dispatch in both careers: in the
  police career they should be his dispatch), police officers' reactions to him on foot (colleagues neither greet nor salute him),
  misconduct has no consequence yet (counted in `career.misconduct`: reprimand / suspension / demotion to come), the shared
  settings of the phone (wallpaper, ringtone) are now kept per career, Tesla / Salma / Glovo / inDrive stay in both careers.
## Waiting for the owner

- **Act 2's story:** the outline in `docs/DESIGN.md` (section 13.1) waits for his approval before any mission is built.

## 1. Bugs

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
10. **The city bot's remaining counts** (`tools/citybot.mjs`, `tools/citybot-drive.mjs`, `bot_log/`): the steepest crests (72
    wheels off per 100 km), streets that end into a kerb or a building corner (47), cross-slopes, crossings on a bend, lamps
    near a kerb, one-way dead ends, people on the asphalt, traffic stuck. Each fixed or explained in the report.


## 0.39.0 left (owner 2026-12-09)
- The 10 real Tangier car parks: placed in 0.39.2 (`tests/carparks.mjs`). His own garages (`addOwnBay` in bays.js): still no places; ask the owner for his description before placing them.
- Drone circuits: on both maps since 0.39.3.
