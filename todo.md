# To do

The one list of what is left to do (owner 2026-12-01: "save the to-do list in todo.md, nothing duplicated"; "remove the done
ones, keep only what will be done"). Done work leaves this list at once; its story is in the release notes of
`docs/DESIGN.md` / `CLAUDE.md`. The phone's own plan stays in `docs/phone_funcs.md`, the whole game's plan in `docs/DESIGN.md`.
Owner 2026-12-01: "split this into 4 steps" (Step 1, the fight clubs and the age question, done in 0.13.0; Step 2, the cameras, the GPS, the abilities, in 0.13.1; Step 3, the phone's camera, rides, his vehicles, everyone's vehicles' condition, people's builds and clothes, in 0.14.0); the bank account
dropped ("ignore"); an item found already done when its step starts is checked and skipped.

## Waiting for the owner

1. **Act 2's story:** the outline in `docs/DESIGN.md` (section 14) waits for his approval before any mission is built.

## Bugs the owner found (to fix later)

- **After an arrest the police still follow him** (owner 2026-12-01: "when I get arrested the cops still follow me even after
  I got free after jail; it should be reset"). After the bail and the respawn (`respawn` in `src/main.js`), everything about
  the chase must be cleared: the wanted level and its points, every police car, crew and roadblock, the helicopter, the
  queued crimes, the search; the same after a death at the hospital. Check it with a test (arrested at 2-3 stars, then no unit
  near him and 0 stars a minute later).

## Older failing checks (found 2026-12-01; they fail on 0.11.1 too, so not from Steps 1-2)

2. **`tests/aim.mjs`:** "aim: right stick moves it", "people: others back off", "crash: scooter < car < wall";
   **`tests/bike.mjs`:** "crash" (thrown off, the motorbike not on its side); **`tests/weapons.mjs`:** "rifle" (the fighter not
   hurt), "shop rows", now and then "petrol bomb" (all three fail on 0.13.1 too); **`tests/wanted.mjs`:** "lost after the
   search" (2 stars stay) and "3 stars: they reach him" (the nearest car 122 m away after 45 s; both fail before 0.14.0's
   vehicle damage too). To look into: the game or the checks.

## Step 4: the TV's frame rate, the city's quality, the sounds

3. **Detailed 30 FPS steady on the TV.**
    - The sun shadows are the main cost left: cheaper redraws, or off on this TV's tier.
    - Then the Phase 3 test on the TV.
4. **Garbage while driving:** about one small collection a minute or two.
    - ~200 bytes per car physics step: three float-to-tagged conversions in `src/sim/vehicle.js` `step`, likely in the
      four-wheel loop.
    - `updateCars` / `poseIn`: the traffic cars' records come in many shapes, so their x / z are boxed. Give every moving car
      one shape from birth.
    - `groundQ`; the two-wheeler's step.
    - Then make `tests/gc.mjs` fail again for 'car' and 'ride'.
5. **The city bot's remaining counts** (`tools/citybot.mjs`, `tools/citybot-drive.mjs`, reports in `bot_log/`):
    - the steepest crests, where the drawn ground's 16 m cells still lift the car (`bot_log/drive`: 72 wheels off per 100 km);
    - dead ends: street ends into a kerb or a building corner (47 met);
    - from the static scan (`bot_log/after`): cross-slopes, crossings on a bend, lamps near a kerb, one-way dead ends, people
      walking on the asphalt, traffic stuck in the same place.
    - Each one fixed or explained in the report; done when the owner drives the old problem spots on the TV and finds them fixed.
6. **Recordings wanted** (owner rule: recordings only, CC0 or licensed, credited in `assets/LICENSES/`): the phone's ringtone
    and notification sounds; the police radio's voices; a GPS voice; a car alarm; a helicopter. Also the owner's ear on the
    levels (0.10.11 set them all on one scale: `tools/audio-level.mjs`).

## After the four steps (owner 2026-12-01: "save this prompt to do after you finish; make sure it will not hurt the performance")

7. **Advanced NPC intelligence** (0.16.0 started it: minds, short memory, talking with him, people speaking first; still to do:
    people talking and arguing with each other, routines, persistent memories of the story's people, witnesses for the police): the owner's whole brief is in `docs/npc_ai_request.md` (ambient and persistent NPCs on one
    engine, personalities, perception, goals, conversations, social life, memories, witnesses for the police). First an audit
    of today's people / agents / police code and a recommended architecture for the TV (CPU, memory, no garbage per frame),
    shown to the owner; then built step by step, measured on the TV.
