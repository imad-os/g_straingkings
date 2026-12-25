# To do

The one list of what is left. Done work leaves this list at once; its story is in `CLAUDE.md` (one entry a version) and in `docs/`.
The phone's plan is in `docs/phone_funcs.md`, the whole game's in `docs/DESIGN.md` (section 14), the TV and Xbox work in `docs/XBOX_TV_PLAN.md`.
(Cleaned up 2026-12-24: finished and outdated entries taken out; the old text is in the git history up to 0.84.0.)

## Waiting for the owner

1. **Update** My PC and the game, answer **Yes** to "Is this an Xbox?" (Full screen on My PC's home screen), and say whether the controls feel direct now (0.87.1; the TV's Game Mode on). Then **Measure & send** (Developer tools) on the TV and on the Xbox One X (Console level). None of the speed work
   since 0.75.0 has been measured on the TV, and the Console level has not been seen on a real Xbox. After that: more speed work on the TV, and what waits for the
   Console level (reflections on shop windows and car paint, real windows on the far city, more people, finer textures: `docs/XBOX_TV_PLAN.md` step 6).
2. **"Do I know this place?"** (Developer tools): 20 streets by chance; 16 known is the goal of the real Tangier.
3. **Act 3, parts one and two** (missions 34 to 41, 0.86.0 and 0.87.0): play them and say what is too hard, too easy or unclear.
4. **Play together** on two devices (phases 2 to 6 were never tried on devices; no browser test `tests/coop.mjs` yet).
5. **Detailed 30 on the TV**: how often the automatic shadow guard steps in (☀✕ in the numbers line).
6. The police car models' licence (the pack the owner supplied), the name of the C3 scan's author (`assets/LICENSES/c3-scan.txt`), his own garages' places (`addOwnBay`).

## Bugs and weak points

- `tests/talk.mjs` fails 2 or 3 checks by chance (the crowd it picks from differs from run to run): the check needs fixed people.
- `tests/jumps.mjs` cannot run; `tests/gc.mjs` prints no numbers on Windows (use `tests/perfchase.mjs`); `tests/ragdoll.mjs` fails about one run in three.
- **A car that turned round on the spot**: seen once in `tests/traffic.mjs` (0.82.0), not since. Look at it when it shows again.
- **Garbage while driving**: the crowd (`updateCrowd`, `socialStep`), `parkStep`, `groundQ`, the two-wheeler's step (how to look: CLAUDE.md 0.16.15).
- **The city bots' remaining counts** (`tools/citybot.mjs`, `tools/citybot-drive.mjs`): steep crests, streets that end at a kerb or a corner, lamps near a kerb. The city has
  changed entirely since the last run: run them again first.

## Play together (`docs/MULTIPLAYER_PLAN.md`)

- Cars go through the friend's enemies; passers-by are not shared; mission drones, boats, plane and helicopter are not drawn on the guest; the mate's cuffing has no hands;
  assists are not a saved number.

## Police career

- Traffic stops (papers, ticket), a pursuit of a suspect in the stolen car, a ladder for misconduct (reprimand, suspension), traffic officers at junctions,
  motorbikes in pursuits, a boat for the police, more cases (Act 2's heists seen from the police side), the officer's own radio lines.
- Recordings still missing: handcuffs (a light metal sound stands in), the radio's click.

## The game as a whole (`docs/DESIGN.md` section 14, phase 5)

- **Act 3** (`docs/ACT3_OUTLINE.md`): parts one and two are in (0.86.0, 0.87.0), the ship is built and tested. Next: part three (42 to 47, two endings). Then: balance of money and difficulty over the whole story, a look over the French, Spanish and Arabic texts by a speaker,
  a two-hour soak test, version 1.0.
- Not started: a shooting range, stunt jumps, 100 hidden things to find, a storm.
