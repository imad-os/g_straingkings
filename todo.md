# To do

The one list of what is left (owner 2026-12-02: "make them a to-do list and let's do them: the bugs first, then smarter people,
then Step 4; one by one, after each one update this file and push"). Done work leaves this list at once; its story is in the
release notes of `docs/DESIGN.md` / `CLAUDE.md`. The phone's plan stays in `docs/phone_funcs.md`, the whole game's plan in
`docs/DESIGN.md` (section 14: Act 2 and Act 3 after this list).

## Waiting for the owner

- **Act 2's story:** the outline in `docs/DESIGN.md` (section 13.1) waits for his approval before any mission is built.
- **Recordings still wanted** (owner rule: recordings only): the police radio's voices (several short lines), a GPS voice, a
  helicopter. (0.16.4: his ringtones, notification sounds and car alarm are in.)

## 1. Bugs

1. **Traffic turns like it has no physics** (owner 2026-12-02: "NPCs driving vehicles go in and do a U-turn in a hurry, like no
   physics; they need basic physics so they never do what is not possible, and no U-turn unless the route is a dead end"):
   traffic cars' turns limited by their speed (a turning circle, slowing for corners), no U-turn but at a dead end (then a real
   three-point turn or a wide turn), checked from the sky.
2. **Cars thrown 20-50 m off bad road shapes** (owner 2026-12-02: "some roads cause the car to jump very far, unrealistic; it needs
   to bounce on badly shaped road, never fly that far"): find the spots (the drive bot's "in the air" list), cap the launch a
   bump can give (the suspension absorbs it, a bounce at most), fix the worst road shapes.

## 2. Smarter people (`docs/npc_ai_request.md`; 0.16.0 gave everyone a mind, a short memory, talks with him)

4. **Routines by the hour**: morning work crowds, cafés full in the afternoon, evening walks on the Corniche, few at night;
   shopkeepers opening / closing; people heading somewhere, not only walking the pavements.
5. **Drivers who honk, queue and give way**: a horn when he blocks them, queues at lights and behind a stopped car, yielding
   at junctions and to people crossing.
6. **Witnesses for the police**: people who saw a crime describe him and his car; the police come to where they saw him; a
   witness can be scared off or bribed.
7. **Story characters who remember him between sessions** (persistent memory in the save, within 64 KB).

## 3. Step 4: the TV's frame rate, the city's quality

8. **Detailed 30 FPS steady on the TV.** The sun shadows are the main cost left (fewer trees since 0.16.3 help): cheaper
   redraws, or off on this TV's tier; then the Phase 3 test on the TV.
9. **Garbage while driving** (about one small collection a minute or two): ~200 bytes per car physics step in
   `src/sim/vehicle.js` `step`; `updateCars` / `poseIn` (traffic records in many shapes: give every moving car one shape);
   `groundQ`; the two-wheeler's step. Then `tests/gc.mjs` passes for 'car' and 'ride'.
10. **The city bot's remaining counts** (`tools/citybot.mjs`, `tools/citybot-drive.mjs`, `bot_log/`): the steepest crests (72
    wheels off per 100 km), streets that end into a kerb or a building corner (47), cross-slopes, crossings on a bend, lamps
    near a kerb, one-way dead ends, people on the asphalt, traffic stuck. Each fixed or explained in the report.
