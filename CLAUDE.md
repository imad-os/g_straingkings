# This repository is a My PC app or game

**Main instruction: before every task, fetch the latest My PC guide from GitHub and follow it.**

1. Guide (always fetch it fresh, never work from memory or a saved copy):
   https://raw.githubusercontent.com/imad-os/g/main/sdk/GUIDE.md
   (if that fails: https://imad-os.github.io/g/sdk/GUIDE.md)
2. SDK (load it with a `<script>` tag from this address; never copy it into this repo):
   https://imad-os.github.io/g/sdk/mypc-sdk.js
3. Working example: https://github.com/imad-os/g/tree/main/sdk/example

The guide says how the app must be built (files, `mypc-app.json`, lifecycle, TV remote input,
screen, performance, languages, publishing). Follow every MUST, finish each task with its
checklist, and when the guide has changed, update this app to match it. If anything in this file
disagrees with the guide, the guide wins.

Touch controls: My PC draws a customizable pad on phones by itself (guide, "Touch controls"); do not build one, or set `"touch": false` in `mypc-app.json`.

For multiplayer use `MyPC.multiplayer` (section "Multiplayer" of the guide): no own lobby, no backend, no Firebase keys.

For every release: bump `version` in `mypc-app.json` and the same `?v=<version>` on every own file
`index.html` loads (section 10 of the guide), so TVs never open old cached files.

When a task is done: commit, push, and tell the owner the address to paste into the My PC
App Store Manager (https://imad-os.github.io/g/installer/): `https://<owner>.github.io/<repo>/`
(GitHub Pages: Settings → Pages → Deploy from a branch → main / root), and to press **Update** next to
the app in the App Store Manager once GitHub Pages has published it.

## This game (Tanger City; named Strait Kings until 0.16.18)

A brutal open-world crime game on the real streets of Tangier, for My PC (third person, on foot and driving, shooting,
police, traffic, crowds, day / night, weather, ~10 hours of story). **The plan and every budget are in
`docs/DESIGN.md`: read it before every task and keep it current when a decision changes.**

- **Owner decisions (2026-11-27):** name Strait Kings, id `strait-kings` (never changes), repo `imad-os/g_straingkings`;
  real Tangier names (districts, streets), while every person, gang, police unit, business and brand is fictional (one
  exception, owner 2026-12-01, a private non-commercial game: the phone's delivery and ride apps are named Glovo and inDrive; 2026-12-09: the Tesla Model 3, besides his own Citroën C3; 2026-12-22 "Use real names": Tangier's famous cafés,
  hotels, cinemas and other well-known businesses, from step 8 of `docs/XBOX_TV_PLAN.md` on, with the limits written there);
  **brutal**, blood on by default (`app_config.blood`); scores = Reputation (`MyPC.submitScore`); no multiplayer in 1.0.
  Content limits that stay: no sexual content or sexual violence, no children in the world, places of worship are never
  battlegrounds, no real person or organisation depicted (exception 2026-12-10: the Moroccan police's real patch and livery, 0.44.0).
- **Owner rules (as in his other games):** push straight to `main` (no branches / PRs); never say something works
  without a real browser run and a screenshot; every string in en / fr / es / ar; every screen works with the TV remote
  alone; buttons are A B X Y in the Nintendo places + the **+** button, by letter: **A = OK, B = Back**; performance first:
  low-end Samsung TVs (Tizen 8+, Chromium 108 as the baseline).
- **Owner rule (2026-11-28): no generated audio.** Every sound is a professionally made recording (CC0 or licensed, credited in
  `assets/LICENSES/`); nothing synthesised from noise or oscillators, no MIDI. `src/audio/sound.js` lists the recordings in the
  game (`SFX`, `LOOPS`, `SHOTS`); a sound without its recording stays silent. **0.6.2:** rain, wind, the city's background, a
  police siren, a car horn, 3 pistol and 3 SMG shots are in (Freesound CC0 through the API, credited in
  `assets/LICENSES/freesound.txt`; the key is a network secret of the cloud environment). Still to get: the owner's ear on them
  (levels, which recording); the knife / shotgun / rifle / blast / fire came from the owner in 0.10.11. The car
  engine: **0.6.3** one recording per kind of vehicle (car, diesel van / pickup / SUV, bus, scooter, motorbike; `ENG` in
  `src/audio/sound.js`, looped, the speed follows the revs), the AudioWorklet is gone; traffic uses the car recording.
- **Priority order:** (1) the My PC guide's MUSTs, (2) steady frame pacing in the chosen mode, (3) gameplay and **very high
  visual quality** (both essential, owner 2026-11-27).
- **Standing rule (owner 2026-11-28): AAA tier in everything, for all future work without being reminded.** The game must
  feel premium and detailed: menus and screens designed like a 2026 AAA game (not plain lists), smart NPCs (people and
  drivers who notice, react and live their own routines), detailed world (trees, pavements and streets that make sense),
  graphics up to an **Ultra** preset for stronger devices the owner may buy later. Nothing may look or feel cheap.
- **Owner decisions (2026-11-27, after the TV test):** models = free CC0 / CC-BY models + photo textures, reworked, cars shaped
  in code (DESIGN.md 11b); download up to ~60 MB, playable after ~10 MB (section 9); **two modes: Quality = locked 30 FPS
  with full detail (default on TVs), Performance = 60 FPS** (section 10). First visible build: a **look test** street
  approved by the owner before the whole city.
- **Map source:** the roads of `imad-os/g_taxi` (OpenStreetMap, ODbL: credit it in the game) are only a starting point,
  copied once into this repo (Phase 1 `tools/import-taxi.mjs`); this repo owns its copy, nothing at run time depends on
  g_taxi. Buildings are NOT taken from g_taxi: they are generated here (blocks -> lots -> zoned, taller buildings).
- **Hard rules:** classic scripts only (esbuild IIFE, target chrome108), `?v=<version>` on every own file and asset
  URL, one rAF loop with a fixed 60 Hz update, **zero allocation per frame**, one AudioContext (made in `onStart`, closed
  in `onDestroy`), saves only through `MyPC.save` (64 KB), input only through `onInput` / `MyPC.gamepad`, download up to
  ~60 MB (first ~10 MB playable), textures as KTX2 / Basis. Shaders: `mediump` is 16-bit on TVs, so keep UVs / positions local and small, and never put an
  interpolated value into a hash (round it or use `flat`) (DESIGN.md section 19).
- **Docs for players:** `docs/guide/README.md` (how to play, controls, both careers, every system, places, FAQ; checked against the code). **Every future release updates the guide** for what it changes (and its version line in the README).

### Status

- Phase 0 (the plan) done: `docs/DESIGN.md`.
- Phase 1 started. **0.0.1 = the TV test** (the whole app for now: `index.html` + `probe/`): screen refresh, draw calls,
  triangles, pixel speed at 4 resolutions, uploads, a city street like the game's in 5 set-ups (960x540, 960x540
  upscaled, 1280x720, 1280x720 MSAA, 1920x1080), float textures in the vertex shader (crowd animation), shader build
  times, game-logic speed, sound formats, workers, gzip. Results on screen, `MyPC.report` at the end, and **"Send to
  developer" = `MyPC.bug`**. When the owner says the results are sent: **`node tools/results.mjs [n] [id]`** (saves
  `results/<id>/report.json` + `shot.jpg`, not committed), then set the budgets in DESIGN.md from them.
- **The owner's TV** (0.0.1 results, DESIGN.md section 18): Samsung Q7F 2025, Tizen 10, Mali-G31, 1 GB; inside My PC even an
  empty screen averages 50 FPS. **0.0.2** adds GPU timer queries (the chip's ms per frame), frame-pacing checks (rAF alone,
  clear, panel, low-latency canvas, locked 30) and Tizen's version (its UA has no `Chrome/`). `MOCKGPU=1` in the browser
  check fakes a 5 ms timer, since SwiftShader has none.
- **0.0.2 results** (DESIGN.md 18.1): a **low-latency canvas** (`desynchronized: true`) runs an empty screen at a steady 60
  where a normal one is 50; locked 30 is perfectly steady; GPU timers answer 0 on Mali; **pixel shading is the limit**
  (~2 full screens at 720p per frame at 60). **0.0.3** = two tests on the title: a 1-minute smoothness test (the city on
  the normal and the low-latency context, at 60, locked 30, upscaled, moving bars + "did it tear?" answer) and the full test.
  The probe keeps two WebGL contexts with the same scene (`makeCtx` / `useCtx`).
- **Owner 2026-11-27: very high visual quality is essential** (no boxy shapes: real modelled cars and people, textured buildings).
- **0.1.0 = the look test** (`index.html` -> `dist/game.js` from `src/`; the TV test moved to `probe/index.html`): Boulevard
  Pasteur and Place de France at final quality, built from the real streets. Pipeline: `data/taxi/` (our one-time copy of
  g_taxi's roads, ground, far hulls) -> `node tools/build-area.mjs pasteur` (Clipper + earcut: asphalt, sidewalks, curbs,
  blocks -> street-facing lots with heights, lamps, palms, parked cars, far city, terrain; ~2 min) -> `assets/area/pasteur.json`.
  Textures: `NODE_USE_ENV_PROXY=1 node tools/assets.mjs` (Poly Haven CC0 -> KTX2 ETC1S arrays `assets/tex/albedo.ktx2` 9 x 1024²,
  `normal.ktx2` 9 x 512², transcoded at load by `basis_transcoder` to ASTC / BC7 / ETC2). Runtime: `src/engine/` (low-latency
  context, one 32-byte vertex format `Builder`, KTX2 arrays, shadow map, shaders with material kinds), `src/world/` (facade
  generator LOD0 / LOD1, car loft generator with near / far detail, props, chunks of 64 m, detailed buildings built a few lots
  per frame near the camera). Graphics settings: `src/settings.js` (0.1.6). Dev URL params:
  `?dev&cam=0|1|2&tod=0|1|2&gfx=0|1|2`.
- Browser checks: `SDK=... node tests/look.mjs <out>` (screenshots: drive day / sunset / night, Place de France view,
  Performance, auto resolution, people up close by day and by night (they must be drawn), the menu + a short measurement;
  must print "all passed"), `node tests/stats.mjs` (triangles by category), `node tests/probe.mjs <out>` (TV test).
- **0.1.0 on the TV** (DESIGN.md 18.4): owner likes it; Performance 50+ FPS (playable), Quality 30 = 19 FPS. **0.1.1**: one small
  shader per material group (`TEX_FS` / `GLASS_FS` / `PLAIN_FS` / `SEA_FS` / `CUT_FS`, triangles sorted by group in `Builder`),
  cached sun shadows + blob shadows under cars, automatic resolution (`RES`, `adapt()`; `?res=N` locks it for checks), Capture
  = bug report with a picture (`tools/results.mjs` reads any `bugs` of this app). The owner was given the Quaternius links
  (Universal Base Characters glTF, Universal Animation Library 1 + 2 GLB, optional Ultimate Modular Men / Women glTF) to upload
  into `source-assets/quaternius/`.
- **Character assets (owner upload 2026-11-27):** GitHub Release tag `Cld` ("Quaternius assets", pre-release) of this repo, CC0:
  `Universal.Base.Characters.Standard.zip` (123 MB: the free edition has only `Superhero_Male_FullBody.gltf` /
  `Superhero_Female_FullBody.gltf` + textures, 8 hairstyles + beard + eyebrows "Rigged to Head Bone" glTF) and
  `Universal.Animation.Library.Standard.zip` (15 MB: `Unreal-Godot/UAL1_Standard.glb` 120+ animations, `_RM` = root motion).
  Download: `curl -L -O https://github.com/imad-os/g_straingkings/releases/download/Cld/<file>` (works from the cloud).
  Plan: a tool converts them (fewer triangles, regular adult proportions by scaling bones, clothes painted per vertex group,
  quantised clips) into `assets/people/`; Universal Animation Library 2 was not uploaded (optional).
- **0.1.2** (DESIGN.md 18.5): a menu (OK on the remote / **+** on the controller): camera, time, graphics, **Measure and send to
  developer** (6 runs of 10 s: Quality 30 / 60 / Performance x day / night, sent with `MyPC.bug`, the code shown 60 s; read it with
  `node tools/results.mjs 1 <code>`), Report a bug, Hide the text. `?dev&bench=N` = N-second runs (the browser check uses 2).
- **0.1.3 = people** (DESIGN.md 18.6): `node tools/people.mjs` (downloads release `Cld` into `raw/quaternius/`, ~5 s) ->
  `assets/people/` (people.json, people.bin: 2 bodies x 3 levels of detail, 32-byte vertices with region + clothes offset +
  clothes normal, 18 clips baked into an RGBA16I texture; people.ktx2: skin, hair, eye). Runtime `src/world/people.js`
  (pool, sidewalk walkers, talking pairs, one instanced draw per body and level) + `PEOPLE_VS` / `PEOPLE_FS` (GPU skinning,
  outfits drawn per pixel: sleeves, trousers / shorts, shoes, collar, waist, headscarf, robe). `?dev&lineup=idle|walk|talk`.
- **0.1.3 on the TV** (DESIGN.md 18.7): Quality 30 steady (29.4 FPS / 4 % late by day at 960×540, 29.9 / 0 % at night at
  1280×720); Quality 60 ~50 FPS at 768×432; Performance 56 FPS / 7 % late at 768×432. **0.1.4**: "Measure and send" adds 7
  cost tests (`BENCH_RUNS` with `cut`: no people / cars / detailed buildings / sun shadows, fixed resolutions) and the
  JavaScript ms per frame; far night windows dimmer and warmer.
- **0.1.4 on the TV** (DESIGN.md 18.8): JavaScript 1.2–2 ms a frame; Performance is held back by triangles (60 FPS / 0 % late
  at 73k), Quality 30 at 1280×720 by the sun-shadow redraws. **0.1.5**: per-mode distances in `GFX` (`lod`, `pplL`, `carL`,
  `far`, `cut`, `base`), a third car level, far city in 250 m groups + terrain at 80 m, shadows drawn over 3 frames into a
  second map (`SJOB`), no ground in the shadow map; measurements count triangles by kind (`stats.tc`, `TC_NAMES`).
- **Owner decision 2026-11-28: "Measure and send to developer" and "Report a bug" stay in the game permanently** (pause menu in
  the final game): when the owner sends a code, read it with `node tools/results.mjs 1 <code>`.
- **0.1.5 on the TV** (report `assjwwlpcjzwqszlh5kt`, DESIGN.md 18.9): Performance 59 FPS / 2 % late at 768×432 (55.8 at 960×540,
  59.3 without people: people carry every hairstyle); Quality 30 steady but 960×540 by day (26 FPS at 1280×720 with shadows +
  surface detail, 30 without); Quality 60 never reaches 60.
- **0.1.6 = graphics settings** (owner request 2026-11-28, DESIGN.md 10): `src/settings.js` (presets Detailed / Light, the frame
  rate separately, resolution, sun shadows, surface detail, detailed buildings, view distance, people, car detail, numbers on
  screen; `S` saved with `MyPC.save('gfx')`, `derive(S, G)` -> what the renderer reads). Menu > Graphics settings (Back returns).
  `?gfx=0|1|2` (dev) = Detailed 30 / Detailed 60 / Light 60, not saved. Measure: 14 runs (`BENCH_RUNS` with preset `p`).
- **0.2.0 = the whole city, streamed** (Phase 1, DESIGN.md 18.10): **`node tools/build-city.mjs`** (~5 min, 4 worker threads)
  -> `assets/city/` (`index.json`, `t/<i>_<j>.bin` 717 tiles of 256 m, `far.bin` skyline, `terrain.bin`, `roads.bin`); city
  blocks from all streets at once, lots per block by district (`DIST`, `districtAt`). Runtime `src/world/world.js`
  (`loadCity`, `preload`, `updateStreaming` time-sliced tile building, `drawFar` in main, `heightAt`, `nearestRoad`,
  `roadsNear`); load radius `G.load` by view distance. Menu: Go to (24 places) + Height. `?dev&at=x,z,height,headingDeg`
  = free camera there (street level snaps onto a street). The look-test area (`tools/build-area.mjs`, `assets/area/`) is
  retired. `tools/people.mjs` and the crowd now use the whole city's streets (grids).
- **0.2.1** (DESIGN.md 18.11): the **game menu** `src/ui/menu.js` (main / Go to with the city map / Graphics with preset cards,
  bars, explanations, the load meter; fonts in `assets/fonts/`; closed = `display: none`), **Ultra** preset (`src/settings.js`:
  presets Light 0 / Detailed 1 / Ultra 2, Custom 3; `S.res` is a width; `load()` = the meter), street trees + placement checks
  in `tools/build-city.mjs` (tiles carry a trees section), traffic on real routes (junction graph in `world.js cars()`).
  Menu lists scroll by transform (`follow()`: whole rows only, a scrollbar, no CSS masks); the city is held still behind the
  menu except a moment after a change (`liveFor` in main.js). HUD + menu show the street and area (`streetAt`, `placeLabel`,
  Arabic `placesAr`). `tools/stamp.mjs` also stamps the stylesheet's `url()`s (fonts).
  `?gfx=3` = Ultra 60 (dev); `?opt=shadows:2,build:3,fps:30` = single options on top (dev, not saved). Browser checks wait with
  timer polling (`waitForFunction`, `polling`): very slow frames (no GPU, Ultra) stall Playwright's rAF polling, and heavy
  settings at 60 FPS starve the page's timers on SwiftShader (Detailed 60 too, not Light 60), so the Ultra shot is taken at 30
  and 1280×720 (1080p Ultra is ~2 FPS there and its screenshot times out now and then).
- **0.3.0 = Phase 1 complete** (owner 2026-11-28 "complete phase 1", DESIGN.md 18.12): our own street network
  (`node tools/import-roads.mjs`: g_taxi's streets + OSM's unnamed residential / living streets + the medina's lanes, with
  `data/road-edits.json`) -> `node tools/build-city.mjs` (~4 min; land / sea from the coastline, sea walls, parks with trees,
  beaches, squares, cobbled lanes; files gzipped) -> `node tools/build-pvs.mjs` (44 s, the visibility table `pvs.bin`).
  OpenStreetMap layers the cloud cannot fetch: the GitHub Action `.github/workflows/osm.yml` (`tools/osm-extra.mjs` ->
  `data/osm/extra.json`; runs when that tool changes). The test car (`src/sim/drive.js`, the owner's `vehicle.js`), the debug
  overlay (`src/ui/debug.js`, both sticks), the benchmark (menu; `src/sim/follow.js`), `tests/gc.mjs`, `tests/pvs.mjs`.
  Dev: `?car`, `?debug`, `?route=N`, `?nopvs`, `at=x,z,h,999` (along the street).
- **0.4.0 = Phase 2** (built on the branch `phase2` while Phase 1 was tested; merged into `main` on the owner's word,
  2026-11-28: "first merge all to default repo so I can test"; work goes straight to `main` again; DESIGN.md 18.13): on foot (`src/sim/player.js`), getting into / taking
  cars (`src/sim/enter.js`), traffic lights + people who react + café terraces, sound (`src/audio/sound.js`), combat
  (`src/sim/combat.js`, weapons in hands `src/world/weapons.js`), fighters (`src/sim/agents.js`), heat 1-3 and police cars
  (`src/sim/police.js`), the play HUD + minimap (`src/ui/play.js`), the city map (`src/ui/bigmap.js`), the story's first
  three missions (`src/sim/missions.js`, data `assets/missions/act1*.json`, GPS `src/sim/route.js`), the autosave
  (`src/sim/save.js`), rain (`src/world/rain.js`), brighter nights (lamp pools + halos). Dev: `?arms`, `?fresh`,
  `?story=N`, `?rain`. Phase 1 on the TV (benchmark `ov60qfvwqe2jfvmjddyp`, measurement `zmsmocblisy6fvhl5uw2`): Light holds
  30 and 60, the route has no hitch, memory flat; Detailed 30 is held back by the sun shadows (todo.md).
- **Phase 3** (owner 2026-11-28: "if phase 2 is done then let's go to phase 3"; DESIGN.md 18.14): 0.4.4 a short pause menu with
  submenus (Settings ›, Developer tools ›; owner: "too long"), 0.4.5 safehouses / gun dealer / respray (`src/sim/shops.js`), 0.4.6
  side jobs (`src/sim/jobs.js`: export list, courier, races), **0.4.7** the fight club (Le Hangar behind the port's gate, from
  sunset; `tests/ring.mjs`) and **frames in flight**: a low-latency canvas has no back-pressure, so where the chip falls behind
  the frames piled up in memory (15 MB/s, the look test crashed); `src/engine/gl.js` `gpuBehind` / `gpuMark` (an empty occlusion
  query per frame, at most 4 frames in flight; off for a driver that never answers) and the minimap drawn inside the WebGL frame; `tests/play.mjs`
  (on foot, memory must stay flat). "Measure and send" reports `gpuWaits` per run. **0.4.8** two-wheelers: a scooter and a
  motorbike (`src/world/bike.js` shapes, `src/sim/bike.js` physics with the car's surface; parked in a fifth of the parking places,
  a quarter of traffic with riders; ridden in sight, leaning; off at a stop on its stand, thrown off by a hard hit;
  `tests/bike.mjs`) and far less garbage while driving (the check now also stands on the scooter and in the car, reported:
  ~200 bytes a step left in the car's physics, todo.md; `roadsNearN` fills without emptying, `heightAt` / `onStreet` / the
  ground query pass numbers through typed arrays). Dev: `SK.ride('scooter'|'moto')`.
  **0.4.9** a pickup, an SUV (parked, traffic, drivable, on the export list) and city buses (traffic only); per-style sizes in
  `world.js` (`HALF_L`, `COLL_R`, `COLL_S`, `BOX_W`, `isBike`). Styles: hatch 0, sedan 1, van 2, police 3, scooter 4, moto 5,
  pickup 6, suv 7, bus 8. `SK.ride(style)` for any of them.
  **0.5.0** the weather set (`src/world/rain.js`): clear, cloudy, rain, sea fog, wind, fading into each other every few minutes;
  Developer tools > Weather; `?weather=clear|cloudy|rain|fog|wind` holds one; `tests/weather.mjs`. Weapons parked on the owner's
  word (2026-11-29: "skip weapons and do the rest"): the half-built knife / shotgun / rifle / petrol bombs are in `docs/wip/weapons.patch`.
  **0.6.0** Act 1 complete: sixteen missions (`assets/missions/act1*.json`, the steps listed at the top of `src/sim/missions.js`):
  cutscenes in the engine (`shot` / `cutend`: camera shots from where the people stand, black bars, OK skips), the story's people
  (`actor`, dressed by `looks`), passengers (`pickup` / `drop`), `timer`, `hold` (a robbery), cars driven by the story (`npccar`,
  `tail`, `chase`), `cargo`, title cards (`card`, can set the time). Dev: `SK.drv(x, z, h, paint)` in a car there, `SK.walkTo(x, z, h)`;
  `?story=N` starts at mission N + 1. `tests/story.mjs`.
  **0.6.1** the city bot (`SDK=... node tools/citybot.mjs <run> [--tiles N] [--shots N]`, ~25 min: `bot_log/<run>/report.md`,
  `report.json`, `map.png`, `shots/`; kept: `bot_log/before`, `bot_log/after`) and its fixes: one street surface for the builder
  and the game (`src/world/surface.js`; roads.bin carries every junction's height), the car drives on the ground as drawn
  (`world.js groundAt`), crossings kerb to kerb on the drawn asphalt, props on the ground drawn under them. City data rebuilt
  (`node tools/build-city.mjs && node tools/build-pvs.mjs`). Dev: `world.noTraffic`, `SK.bot*`.
- **0.6.4** (owner 2026-11-29): **the left stick fixed** (a controller's stick / D-pad / A / B also come as the remote's actions:
  the game took them as the remote's walk controls and B as Back = the menu; now a pad's actions are ignored in play except
  `menu`, its buttons go through `MyPC.gamepad`), **the player's own buttons** (`src/controls.js`: sets FOOT / DRIVE, `ctl.b`,
  `bindTo` swaps, `MyPC.save('pad')`; Settings > Controls + the button panel in `src/ui/menu.js`; the HUD hints and prompt follow
  them; the horn on L3 in a car), **Pause menu > Missions** (states, briefings `mN.brief`, where, reward, objectives, map with the
  GPS route; OK = the next mission on / off the GPS, `story.track`), the GPS to the next marker fixed (DESIGN.md 6 and 18.14).
  New strings: `src/i18n-more.js`. Dev: `SK.ctl`, `SK.mission`, `SK.menuState`. Check: `SDK=... node tests/controls.mjs <out>`
  (a fake standard pad through `navigator.getGamepads`).
- **0.6.5** (owner 2026-11-29): sprint on **L3** as a switch (click: sprint until the stick lets go; `isClick`, `sprintOn` in
  main.js), the stick alone runs (jog 3.6 m/s, sprint 6.6); the run animation's rate follows his speed against the clip's stride
  speed (`syncPerson`, DESIGN.md 6 "Running").
- **0.6.6**: the GPS route in a deep emerald on a dark casing (owner: "green, not bright, premium"), one look for the minimap, the
  city map and the Missions screen (`src/ui/gps.js` `strokeRoute`).
- **0.6.7** (Phase 3 items): **sun-shadow redraws budgeted** (`SHADOW_BUDGET` 9k caster triangles a frame instead of a third of
  ~60-75k, a redraw every 16 m instead of 12, road paint and lamp bulbs dropped in `DEPTH_VS`; measured: 90 % of the casters are
  lamps / trees / palms / terrace furniture), **less garbage** (`Math.hypot` -> `Math.sqrt` in the per-frame paths: `poseIn`,
  the crowd, the car camera, the bike step; gc check: ride 6 -> 0 collections, car 6 -> 3, drive 18 -> 12; `updateCars` still
  allocates, todo.md), **shop fronts** (`src/world/shopfront.js`: a door in a stone frame / a ribbed shutter for the
  respray garages, a sign lit at night in French and Arabic from a canvas atlas, `SIGN_FS`; found on the lot outline behind the
  marker once its tiles are built, `updateShopFronts` each second). Mourad's and Atlas's garages have no building within 24 m: no
  front there yet.
- **0.7.0 = Phase 4 starts** (owner 2026-11-29: "start next phase"): **the weapons** (`docs/wip/weapons.patch` applied and
  finished): knife (4), pump shotgun (5, 8 pellets), assault rifle (6), petrol bombs (7, `src/sim/fire.js`: thrown with fire,
  pools of fire, people burning); Hakim's rows (`GOODS`: knife, shotgun + shells, rifle + rounds, bottles ×3 up to 10), HUD icons
  (`ICON` in play.js; bottles shown as a count), names / texts in 4 languages (`src/i18n-more.js` overrides `weapons`), CH + / CH -
  on the remote, saves keep all 8 (`arms.have.length`); the long guns use the pistol / SMG recordings played lower (`pitch`) until
  their own recordings are found (owner rule: recordings only). Check: `SDK=... node tests/weapons.mjs <out>`. Act 2's story:
  outline drafted for the owner's approval before any mission is built (DESIGN.md 14).
- **0.7.1** (owner 2026-11-29): **vehicle condition** (`src/sim/drive.js` `drive.hp`, `damageCar`, `setCondition`; `src/sim/wreck.js`
  smoke / fire / the tank going up, shells in `world.cars.left` with `hp`, `dk` (soot), `wreck`): knocks, gunfire; less pull and
  top speed below 70, a pull to one side below 50, haze at 60, smoke + coughing + wandering at 30, fire at 0 and 9 s later the
  explosion (fire pool via `blaze` in `src/sim/fire.js`); HUD bar under the speed; respray also repairs. Dev: `SK.damageCar(n)`,
  `SK.setCondition(hp)`, `SK.wreck`, `SK.resetPolice`. Check: `SDK=... node tests/wreck.mjs <out>` (`TOD=2` at night).
  **The police siren:** 0.9.0 the owner's own recordings of a Moroccan police car: `loop/siren.ogg` (the wail, chases) and
  `sfx/siren_yelp.ogg` (a short yelp when a unit first closes in, then the wail; `updateSound` in sound.js). The explosion: the owner's blast recording (0.10.11).
- **0.7.2**: **businesses** (`src/sim/shops.js`: kind `biz`, `BIZ`, `bizStep` / `bizIncome` / `bizSave` / `bizLoad`; Le Phare on the
  Corniche after Act 1 (`setShopEnv` `act`), Café Zarqa, Café Nejma; safes filling with play time, takings, two improvements
  each, signs + doors, $ on the maps, save `bz`); the vehicle smoke reworked (owner: small at first, growing, grey, max ~80 %).
  Shop screen rows rebuild after a purchase (`src/ui/menu.js`). Check: `SDK=... node tests/business.mjs <out>`.
- **0.7.3**: **how weapons are held** (owner: knife ≠ gun, big guns two-handed): hammer grip for knife / bat / bottle
  (`weaponPose(P, out, w)`), two-handed long guns by arm IK into live animation rows (`holdPose`, `twoHanded`, `LIVE` rows after
  the baked clips, `P.live`, `uploadLive`; main.js `livePoses()` before drawing). Check: `SDK=... node tests/grip.mjs <out>`
  (`W=6,5` only some weapons).
- **0.8.0** (owner 2026-11-29): wheels whole in their arches at every level + a better wheel; **Vehicle models** setting
  (`S.carq` 0-2, `buildCar(style, lod, noWheels, q)`, `carQuality(q)` rebuilds in place; details at q ≥ 1); the asphalt's cracks
  lifted (`TEX_FS`); **getting in / out through the driver's door** (door leaf + doorway meshes `KEY_DOOR` / `KEY_WAY`,
  `carDoor`, `seatLocal`, `seq.own` = his body placed by enter.js; he is seen seated while driving); **Settings > Audio**
  (`mix`, buses, `loadMix`, `MyPC.save('audio')`). Dev: `SK.stopWhen(fn)` holds the world the moment fn() is true (checks'
  pictures), `SK.isHeld()`. Checks: `tests/door.mjs`, `tests/audio.mjs`.
- **0.8.1**: **Le Phare's interior** (`src/world/interior.js` `club`, `buildRoom`, `roomCollide`, `roomCamera`, `DEPTH` 40 m under
  the street; `src/sim/club.js` `enterClub` / `leaveClub` / `clubStep` / `inside.fade`; main.js `renderRoom`, `swapLight`,
  `shopOrClub`, `roomInteract`; `crowd.only` + `P.inRoom` draw only the room's people). Dev: `SK.room`, `SK.club`,
  `SK.enterClub(S, night)`. Check: `SDK=... node tests/club.mjs <out>`.
- **0.8.2** (owner 2026-11-30): **free aim** with a controller (ZL: over the shoulder, crosshair, the right stick aims, he faces
  the aim and strafes, no sprint; `aimRay` in `src/sim/combat.js`), Settings > Controls > Aiming (**aim assist 0-10**, crosshair
  colour / size; `ctl.assist / xcol / xsize`), **the clock** (`src/sim/clock.js`, 1 game minute a second, HUD clock), camera
  collision (`playerCamera`, `insideBuildingQ` + `IBQ` in world.js), **jump** (X), people's tempers (`brave`, fight back via
  `hooks.fightBack`, `flee`), **crashes by mass** (`MASS`, `pushDyn`, `knockStep`), **petit taxi** style 9, button hints off by
  default. Fixed: weapons in hands invisible since 0.8.0 (`carCount` was 64 long). Checks: `tests/aim.mjs` (`ONLY=aim,jump,
  camera,clock,npc,crash,menu`), `tests/taxi.mjs`. **Browser checks in the cloud: run them with `CHROMIUM_WEBGL_RENDERER=
  CHROMIUM_KEEP_GL_SWITCHES=1`** (the image's default lavapipe renderer stalls on this game after a few frames; these two put
  SwiftShader back). `tests/gc.mjs` fails here in this environment even on 0.8.1 (car records of many shapes: reading their numbers
  boxes them); the new code adds little (the camera reads the cars into a typed array every sixth step).
- **0.8.3** (owner 2026-11-30): **the car radio** through `MyPC.music` (API 27, GUIDE.md 25): `src/audio/radio.js` (state, lists,
  errors, save `radio`), `src/ui/radio.js` (panel, now-playing card, the GTA-style **radio wheel**: hold L + right stick, or Pause
  menu > Radio with the remote), DRIVE actions `radio rnext rprev rsrc rwheel` (X, R, D-down, D-up, L; `RADIO_ACTS` hidden without
  the bridge), Settings > Audio > Car radio (Auto-play radio, Stop the music when I quit). Dev: `SK.radio`, `SK.wheel`. Check:
  `tests/radio.mjs` (fake `MyPC.music` appended to the SDK).
- **0.8.4** (owner 2026-11-30): the radio as one slim line at the top (`src/ui/radio.js`); **wanted 1-5 stars** (DESIGN.md 5 "Heat"):
  crimes queued (`crime(x, z, type)` 1-12, `arms.cq`), `CRIMES` / `STAR_AT` / `SEARCH` / `CARS_AT` in `src/sim/police.js`, units
  (`c.unit` 0 police / 1 intervention van / 2 army; `unitAgent`, `ACC_U`, `DMG_U`, `HP_U` in agents.js), car roles (follow / cut off
  / flank), A* street choice (`nextRoad` in route.js), PIT ramming, team tactics on foot (`spot()` in agents.js), the helicopter
  (`src/sim/heli.js`, `src/world/heli.js`, keys `KEY_HELI` in main.js), five stars on the HUD. Dev: `SK.setWanted(l)`, `SK.heli`,
  `SK.policeCars()`, `SK.crime(x, z, type)`. Check: `tests/wanted.mjs`.
- **0.8.5** (owner 2026-11-30): **the HUD after his picture** (minimap alone bottom left in an accent ring; top right clock, money,
  heart + health, shield + armour, five stars dim until wanted, a square weapon box), **Settings > HUD** (`src/ui/theme.js`: size,
  **accent colour for the HUD and all menus** = CSS `--acc` / `--gold` on `<html>`, never a hard-coded gold in new CSS; parts on / off;
  street name off by default; `MyPC.save('hud')`), **the title screen** (Continue / New game / Settings over the city from the air,
  `openTitle` in menu.js, `titleCamera` / `TITLE_CAM` in main.js; skipped with `?dev` unless `?title`). Strings: `src/i18n-hud.js`.
  Dev: `SK.openMenu(on)`, `SK.TITLE_CAM`. Check: `SDK=... node tests/hud.mjs <out>`.
- **0.8.6**: HUD corners 10 px from the edges (owner), a bigger weapon icon; getting out no longer cuts to the tour's viewpoint
  (`updateCamera` holds the car's camera while he stands up; `camFrom` hands it to the foot camera, which glides). Check: `tests/door.mjs`.
- **0.8.7 Focus** (owner 2026-11-30, DESIGN.md 7): `src/sim/focus.js` = XP per character (events only: `focusCollision`, `focusDrive`,
  `focusJobEnd`, `focusMissionPass/Fail`, `encHostile/encDeath/encGone/encPlayerHurt`, `focusShot`), levels 0/500/1250/2500 =
  3/5/7/10 s of slow motion (R3 / Play-Pause; `focus.scale` on the fixed step), dedupe + `MyPC.save('focus')`, never lost; HUD block
  under the stars, Pause menu > Focus, Settings > HUD > Focus. Dev: `SK.F` (the module), `SK.focus`, `SK.focusDebug()`,
  `SK.setCharacter(id)`. (Its check is now tests/character.mjs.)
- **0.8.8 Character level** (owner 2026-11-30, DESIGN.md 7): one level 1-20 per character in `src/sim/focus.js` (`MAX_LEVEL`, `NEXT_XP`,
  `CURVE` / `setCurve` + app_config `xpBase/xpGrow/xpPow`, `ABIL` / `abilityAt` / `stats`: HP, melee, sprint, swim, recovery, Focus);
  stamina (`sprintStep`, `stamina`; `swimStep` ready), +10 full sprint; death / arrest = progress to 0 once per fate (`focusFate(n)`);
  save v2 (`MyPC.save('focus')`, v1 converted); Pause menu > Character (`paintChar` in menu.js); HUD: Focus energy + stamina only.
  New XP sources: call `award(kind, n)` there (+ a `fx_<kind>` string). Dev: `SK.F.debugAward(n)`, `SK.F.debugLevel(l)`.
  Check: `SDK=... node tests/character.mjs <out>`.
- **0.8.9**: the Focus and stamina bars only while used / refilling (fade out 1.5 s after full; `barShow` in play.js).
- **0.9.0 the districts' looks + the south-west** (owner 2026-11-30, DESIGN.md 2.1b): street photos (Mapillary, through the cloud
  environment `g_straingkings`: its network secret for graph.mapillary.com + the photo host) and OSM buildings (`tools/osm-south.mjs`,
  GitHub Action -> `data/osm/south.json`, `data/osm/ground-sw.bin`) -> looks per area (`LOOKS` / zones / `lookAt` in
  `tools/lib/city-common.mjs`, district ids 7-13; colours, sheds, hedges in `src/world/facade.js`). The city now also covers
  Boukhalef, the Free Zone, Gzenaya and Résidence Al Manzel 2 (`LAND_RECTS`, `CITY_BOX` 22 tiles further west). **Keeping the
  old layout:** `data/city/edges-ref.json` (street order + ids) and `data/city/blocks-ref.json` (block ids = seeds) must stay;
  tile seeds use the old tile numbers (`BOX_WEST`). Check: `SDK=... node tests/districts.mjs <out>` (ROOT=<old checkout> for
  the numbers before). Résidence Al Manzel 2: its block is filled with rows of its buildings (`manzelFill`, `MANZEL`), white with
  red / ochre bays (`manzelBay`) after the owner's picture.
- **0.9.1** (owner 2026-11-30): **the D-pad is shortcuts, not walking** (`MOVE_ACTS` in src/controls.js: the foot set's walk and the car's
  steer actions are never bound nor listed; the left stick walks / steers, the TV remote's arrows still do); new actions **Focus** and
  **GPS** (the next mission on / off; `gpsButton` in main.js): defaults on foot ▲ Focus, ▼ GPS, ◀ ▶ free; at the wheel ▲ ▼ the
  radio, ◀ Focus, ▶ GPS; older saves converted. Check: `tests/controls.mjs` ("D-pad: shortcuts, no walking").
- **0.9.2 people hit by vehicles** (owner 2026-11-30, DESIGN.md 5.x): `src/sim/ragdoll.js` = a 17-point Verlet ragdoll started from
  the drawn pose (no snap), vehicles as their real profiles (`STYLES`), the ground, walls, a second person hit by a body, sleeping,
  thrown again when touched, quaternion get-up into the fall clip backwards / a crouch, limping (`limpStep`), stumbles below ~2.4 m/s;
  bones into live rows (`ragdollPoses` first, then the guns: 8 + 4 rows). Hooks: `people.js avoid` (vehicleHits), `agents.js runOver`,
  main.js `ragdollStep` / `RAGCAR`. Person fields `rag`, `limp`, `stag`, `dodge`. Dev: `SK.cruise`, `SK.placePed`, `SK.ragClear`,
  `?nostory`. Check: `SDK=... node tests/ragdoll.mjs <out>`.
- **0.9.3 vehicles' lights** (owner 2026-11-30, DESIGN.md 5.y): his headlights Auto / Dipped / High beam / Off (DRIVE action `lights`, R3;
  CH + / CH − in a car; `HL`, `cycleLights`, `MyPC.save('lights')`, tell-tale `.speed .hl`), brake lights (`lightsStep`), reversing
  lights, traffic brake lights (`trafficBrakes`, records `pv` / `bk`), `CAR_FS` flags 16 / 32 / 64 / 128 (his LED tail lights, `u_myT`),
  glows / beams / light trails in `src/world/carlights.js` (one draw). Check: `SDK=... node tests/lights.mjs <out>`.
- **0.9.4** (owner 2026-11-30, from 0.9.0 on the TV): the lamp pools' hard shapes fixed (drawn without depth writes, on the drawn
  ground), fights with many gunmen cheaper (only the hero forced to full detail, `P.hero`; `collideBody` lot boxes + per-tile parked
  cars), people hit by him stagger then run / cower / fight back (`hitStagger`, `P.hurtT`). Dev: `SK.cpu()` = [ms a frame, update ms].
- **0.9.5** (owner: performance first): the TV draws ~4.4 M triangles / s (budget ~140k a frame at 30, ~70k at 60; DESIGN.md 18.14);
  frames in flight 6 of 8 queries (`src/engine/gl.js`, `gpu.lag*` in reports); props (lamps, poles, terraces, trunks) in `mProp`
  per chunk, drawn within `G.cut` (Corniche Detailed 172k -> 102k). Bug reports carry `tc`, `cpu`, `gpuLag`.
- **0.9.6**: his lamps' glows through the car's drawn origin and rotation (`MYL.ox/oy/oz/R`, `lp()` in carlights.js), thin trail
  ribbons (`seg`, mode 2), brighter / longer head light pools. Check: `tests/lights.mjs`.
- **0.9.7** (owner 2026-12-01): the law gentler at 1-2 stars (`ACC_S` / `DMG_S` / `PAUSE_S` / `WARN_S` in agents.js; ramming from 3
  stars), a strike plants him (`player.strike` / `strikeV`, turns to the one in front), Focus aims in real time (`lookFrame`,
  `focusLook`: camera + right stick per drawn frame in Focus). Check: `SDK=... node tests/fair.mjs <out>`.
- **0.9.8**: his shadow stays on the ground when he jumps (people's instance + `gy`, `P.pblob` / `BLOB_VS` `GROUND`).
- **0.10.0 the phone, stage A** (owner 2026-12-01, plan + status in **`docs/phone_funcs.md`**: Step 1 = on existing systems, Step 2 =
  new systems): `src/ui/phone.js` (`phone`, `openPhone`, `phoneInput`, `phoneButton`, `phoneTick`, `notify`, `setWaypoint`, apps Maps /
  Weather / Settings), `src/sim/nav.js` (`nav`, `navSet`, `navStep`, `navAlong`; mode auto / walking / driving), `src/i18n-phone.js`,
  FOOT / DRIVE action `phone` (◀ / ▶), Pause menu > Phone, the city map's waypoint (A / ▶❚❚), `fx.navb`, `weather.q` / `qd` (the forecast),
  `MyPC.save('phone')`. Dev: `SK.phone`, `SK.nav`, `SK.openPhone`, `SK.phoneInput`. Check: `SDK=... node tests/phone.mjs <out>`.
- **0.10.1 phone stage B**: WAiNK (`src/sim/vehdata.js` `MODELS` / `ratings` / `valueOf`, `specOf` in drive.js, `exportPrice` / `paintName`
  in jobs.js, `scanCar` in main.js, `phone.live`) and the Cop Scanner (`src/sim/scanner.js` `scan` / `copLog`, written by police.js `log()`).
  Dev: `SK.scan`. Check: `SDK=... node tests/phone2.mjs <out>`.
- **0.10.2 phone stage C (Step 1 complete)**: WhatUp (`src/sim/msgs.js` `wu` / `wuAdd` / `wuCall`), BuckMe (`src/sim/bank.js` `bank`, `why(kind,
  where)` before any change of `game.money`, `bankStep`), Snapmatic (`src/sim/social.js` `ACC`, `sn`, `snQueue`), all fed by main.js
  `phoneEvents()` (story progress, export list, safes, ring, the police radio, weather, the hour, payments). Check: `SDK=... node
  tests/phone3.mjs <out>`. **Next: Step 2** of `docs/phone_funcs.md` (the camera / gallery, RydeMe, Scooter Bros, the bank account; vehicle theft removed by the owner). **The to-do list: `todo.md`.**
- **0.10.3** (owner): parked vehicles 25 % (`PARK_KEEP`), bigger arrows (minimap, city map), the city map's land built in the background
  (`bigmapPrepare`) + streets culled by box + panning at 15 Hz, the phone in an iOS style (CSS `.ph*`, `.ph-dock`, switches `r.sw`, grouped
  rows `gs` / `ge`). **Photos (Step 2): on the USB drive with `MyPC.files` (API 28, guide section 26)**, plan in `docs/phone_funcs.md` 2.6.
- **0.10.4**: his phone held in his hand on foot while it is open (`phonePose` in weapons.js: live row, arm IK + head bowed; `KEY_PHONE`
  mesh, CAR_FS part 11 = a lit screen; `phoneHold` eases it; no fighting / aiming with it out).
- **0.10.5** (owner): pause menu = Resume, Phone (no controller only), Radio, Settings, Report a bug, Developer tools; Missions -> phone
  **Missions** app (id `agenda`), Character -> phone **Fitness** (`src/sim/fit.js` steps / km), City map -> Maps' first row; the city map: A zooms again
  (X = waypoint); the minimap's route twice as wide, bigger arrows; weather odds clear 50 / cloudy 20 / rain 13 / fog 5 (x1.3 at
  night) / wind 12 %. Owner's issues for later: `todo.md` section 0 (camera in walls / in him, GPS failures, abilities x2).
  Dev: `SK.openAppId(id)`.
- **0.10.8** (owner): parked vehicles 2-4 in the drawn distance by its buildings, none without (`parkStep` / `parkInfo` in world.js,
  slots per tile, `PARK_KEEP` gone); a carjacked driver resists 30 % / attacks 20 % / runs 50 % and never vanishes in sight
  (`carjacked` + `JACK` in main.js, `enterHooks.jacked`, `P.vic`, `A.resist` / `A.lostT`). Dev: `SK.parkInfo`, `SK.JACK`,
  `SK.jackNear(x, z)`. Check: `SDK=... node tests/jack.mjs <out>`.
- **0.10.9 the city bot's drive mode** (Phase 3 item 1): `src/sim/botdrive.js` (`botDrive`, `botDriveStart`, `botControls`, `botWatch`;
  `follow.js` `visits` / `plan`: the street driven least), `SDK=... node tools/citybot-drive.mjs <run> [--minutes 24] [--starts 6]`
  (~40 min; kept: `bot_log/drive`). Dev: `SK.botDriveStart(x, z, h)`, `SK.botDrive` (`turbo`, `draw`, `why`), `SK.botCoverage()`.
- **0.10.10** (Phase 3 item 2 started): street height profiles smoothed in `tools/import-roads.mjs` (terrain noise: slope jumps
  2,714 -> 423), junction discs tilted to their streets' plane in `src/world/surface.js` (6 numbers per junction in the grid),
  city rebuilt; the drive bot drives narrow streets better and reports its own misses as `botOff`. Reports: `bot_log/drive-before`,
  `bot_log/drive` (wheels off 124 -> 72, in the air 14 -> 8, stuck 32 -> 4 per ~100 km).
- **0.10.11** (owner's recordings): knife, rifle, shotgun, blast (petrol bomb + a car's tank, deeper) and a fire loop
  (`assets/LICENSES/owner-audio.txt`), every gunshot levelled on one scale by **`node tools/audio-level.mjs`** (sources in
  `raw/owner-audio/`, not committed; the old pistol / SMG copies kept in `raw/audio-orig/`); `gunshot(size, smg, pitch, id)`,
  `knifeSound`, `blastSound`, SND `fire` (the nearest fire's crackle). **Camera shake** `src/sim/shake.js` (trauma + recoil kick,
  applied only to the drawn camera: `shakeApply` / `shakeRestore` around `render`): shotgun hard, rifle per shot, pistol / SMG
  slight, explosions by distance (`shakeAt`: a car's tank 1.1 within 75 m, a petrol bomb 0.55 within 40 m). Dev: `SK.shake`,
  `SK.snd.log = []` (what played). Check: `SDK=... node tests/impact.mjs <out>`.
- **0.11.0 places and interiors** (owner): `src/sim/places.js` (`setupPlaces`: 20 night clubs, 10 cafés, 2 gun dealers, 3 couriers,
  6 races; palettes, names, offers as a chain differing by one, crowd, hours `isOpen`, music), `src/world/interior.js` (`TPL`: club,
  cafe, guns, office, flat, garage; `buildRoom(S)` one room at a time), `src/sim/club.js` (`CASTS`, spots `uses`, `garageView`, music),
  per-place sign textures (`signTexture`), strings `src/i18n-places.js`, music `assets/audio/music` (+ `tools/audio-level.mjs`).
  Dev: `SK.enterPlace(id)`, `SK.isOpen`, `SK.roomInteract()`. Check: `SDK=... node tests/places.mjs <out>`. Screenshots in the cloud
  can show a stale 256-px strip of an older frame (the page compositor and the low-latency canvas): not the game.
- **0.11.1 zip install** (guide section 27): `"zip": true` in `mypc-app.json`; `.github/workflows/mypc-zip.yml` (copied unchanged
  from the SDK, never edited) zips the repository's root on every push to `main` into release `v<version>` as `mypc-app.zip`.
  After each release check that the Actions run *My PC zip* is green.
- **0.12.0** (owner): gig apps **Glovo** (named Yummo until 0.13.0; food / grocery delivery: the client comes down to take it), **inDrive** (YallaGo until 0.13.0; rides, fares
  asked up, the passenger seated beside him), **Ghost** (hits, cars to bring, packages) in `src/sim/gigs.js`; **Arcade** mini-games
  Dood Arena + Kasbah Stack (`src/ui/minigames.js`); the phone opened on foot = **first person**, the phone big and still in his
  hand (`phoneFpv`, `.ph.fpv`); a **loading screen** on the start, every spawn / far camera jump, a place's door and a respawn
  (`LOAD` in main.js, `detailBusy`). Strings `src/i18n-gigs.js`. Dev: `SK.gig`, `SK.gigOffer(app, kind)`, `SK.gigAccept(O, ask)`,
  `SK.mg`, `SK.mgState()`, `SK.LOAD`, `SK.loadShow()`, `SK.setPaxY`. Checks: `tests/gigs.mjs`, `tests/loading.mjs`. **0.13.0, owner: the gig apps carry the real names Glovo and inDrive** (a private, non-commercial game; ids `yummo` / `yalla` inside;
  icons our own drawings); every other brand stays fictional.
- **0.13.0** (owner, Step 1 of his four in `todo.md`): **20 indoor fight halls** (template `fight` in interior.js, `CASTS.fight`,
  fights in rooms: agents `P.inRoom`; per-hall rosters `S.roster` + `t.nicks`, progress `jobs.rings`, `S.mult`, `foeOf`,
  `fighterName`, `ringLeave`) and **the age question** (`src/sim/age.js`: `age.kid`, `ageHidden(S)`; the first-start dialog
  `ageAsk` in main.js, Settings > Age; under 18: night clubs closed and off the maps, no blood, no Ghost app). Dev: `SK.age`,
  `SK.ageAsk()`, `SK.ageToggle()`, `?age` (asks even with ?dev). Checks: `tests/ring.mjs` (rewritten for the halls), `tests/age.mjs`.
- **0.13.1** (owner, Step 2): the car camera pulled in before walls; the foot camera over his shoulder / to his side against a
  wall, never in him (`P.hideCam`); the GPS on every street, lane and flight of steps (`walkRoute`, `carRoute`, snapping to the
  main part, `routeInfo.reach`, lane hints `nav.lane`; `SK.gpsCheck()`, city bot `unreachable`); abilities ×2 (`ABIL`); the
  missions' enemies fewer early and aiming by the mission (`storyFoe`, `A.accK`); steering proportional to the stick (bike.js
  turn = the stick's share of the sharpest turn now). Checks: `tests/camera.mjs`, `tests/gps.mjs`, `tests/foes.mjs`, `tests/steer.mjs`.
- **0.14.0** (owner, Step 3): **the phone's camera** (main.js `CAM`, `camOpen` / `camInput` / `camCapture`: back / selfie
  `PH_SELFIE`, zoom, HUD hidden by `body.camMode`) and **photos on the USB drive** (`src/sim/photos.js`: `MyPC.files` API 28,
  `/photos/`, the session without a drive; Photos app, in WhatUp `wu_photo`, on Snapmatic `snPost`, `ME`); **a ride as a
  passenger** in inDrive (`src/sim/ryde.js`, the story's driven cars exported from missions.js: `npcMake` / `npcRoute` /
  `npcDrive` / `npcFree`); **his own vehicles** (`src/sim/garage.js`: `storeCar` at an owned safehouse's door, `deliver` =
  Scooter Bros, records carry `own`, `drive.own`, save `gv`; WAiNK > My vehicles); **everyone's vehicles' condition**
  (`src/sim/wreck.js` `carDamage` / `carOnLine` / `addBurn` / `dentOf`, `wreckHooks.copDown` = police.js `policeCarDown`; CAR_FS
  flags + 256 x damage level: dents in CAR_VS, shattered glass); **people's builds and clothes** (PEOPLE_VS: shoe byte 4 = build,
  hair byte 4 = cut, flags 32 / 64 = djellaba hood up / a djellaba; PEOPLE_FS `folds`). Strings: `src/i18n-step3.js`. Dev:
  `SK.CAM`, `SK.camOpen`, `SK.photos`, `SK.ryde`, `SK.rydeOrder`, `SK.garage`, `SK.storeCar`, `SK.deliver`, `SK.carDamage`,
  `SK.addBurn`, `SK.carOnLine`. Checks: `tests/photos.mjs`, `tests/ryde.mjs`, `tests/garage.mjs`, `tests/vehdamage.mjs`,
  `tests/clothes.mjs`.
- **0.14.1** (owner): the phone's text a third bigger, accept / OK rows green buttons and cancel / decline red (`isBtn` in
  phone.js: action + class `good` / `warn`; new rows follow the same rule), coloured A / B keys in its hint; **Pause menu >
  Missions** back (`MAIN` in menu.js) beside the phone's Missions app. Check: `tests/phoneui.mjs`.
- **0.14.2-0.14.4**: the story's driven cars / the taxi / the courier keep their own damage rules (`c.npc` in `carDamage`);
  police cars take 0.3 of a knock; **the phone's Music app** (`musicMain` in phone.js on `MyPC.music` through radio.js
  `musicPlay` / `musicAct`, `radio.phone`: plays on foot, goes on out of a vehicle) and the phone connecting to every vehicle
  (`btLink` in main.js, sfx `bt_on` / `bt_off`, Kenney CC0). Check: `tests/music.mjs`.
- **0.14.5**: the helicopter's searchlight laid on the ground (`fx.spot`, `spotGrid` in heli.js, `drawSpot` in fx.js: a grid
  on the ground, multiplied, soft rim; a cone at night); `fx.night` really set now (a local `fx` in `render()` hid it). Check:
  `tests/heli.mjs`. Never name a local `fx` in main.js.
- **0.14.6** (owner): **clothes as in Tangier today** (women 50 % Western: `TOPS_W`, tight `JEANS`, no scarf; traditional under
  10 %; men's T-shirts and shorts by season; `dress` in people.js) and **Settings > Season** (`season` / `setSeason` /
  `loadSeason` / `SEASON_ODDS` in rain.js; saved `season`; the Weather app shows it; people dress for it). Check: `tests/season.mjs`.
- **0.14.7** (owner): the Western style's fitted cut only for a player 18 or older (`westFit`, `refitCrowd` in people.js, called
  by `applyAge`; `P.west`); a regular cut under 18 / not asked. Check: `tests/season.mjs`.
- **0.14.8** (owner): 18+ fashion looks for half the Western-style women (`P.fstyle` 1-4 in the scarf's 4th byte: crop top,
  mini skirt from the robe mesh, short dress, shorts; `applyFashion`) and the **runway walk** clip `strut` (derived in
  `tools/people.mjs` from the walk; `walkClipOf`); under 18 / not asked: ordinary clothes and walk. Re-running `tools/people.mjs`
  here: the people.ktx2 step needs basisu (textures unchanged, people.bin / json written first). Check: `tests/fashion.mjs`.
- **0.15.0** (owner 2026-12-02: club nights, a girlfriend, vice-crime jobs; **nudity and sexual content declined**, the content
  limit stays): club nights (`partyDress`, sequin styles 5-7 in PEOPLE_VS / FS, CAST roles index 8 `door` / `vip` / `pod` in
  club.js, podiums + VIP rope in `buildClub`, `vipGap` / `club.vipOpen`, `vipOpen()`, spot `vip` 500 DH). Strings
  `src/i18n-vice.js`. Check: `tests/clubnight.mjs`.
- **0.15.1** the girlfriend Salma (`src/sim/romance.js`: `rel`, `askOut`, `sendSweet`, `sendGift`, `askHeal`, `askAlibi`, `relNear` /
  `relTalk`, `romanceStep`, `dangerNow`; her WhatUp thread `gfRows` / `gfCard` in phone.js; jobs.kind `date`; save `gf`; banner kind
  `note`). Check: `tests/romance.mjs`.
- **0.15.2** Ghost vice jobs (`vice()` in gigs.js: kinds `protect`, `vip`, `photo`, `debt`; `gigPhoto` from main.js `camCapture`;
  `gigEnv.shopName` / `room`). Check: `tests/vicejobs.mjs`.
- **0.15.3** Nadia's arc against the ring (`src/sim/vice.js`: `vc`, `viceInit` / `viceStep` / `viceTake` / `vicePhoto`, three jobs:
  the lieutenant's photo, the van, the house; save `vc`; her WhatUp thread in phone.js); a toast moves below a banner (`#hud.banOn`).
  Dev: `SK.vc`, `SK.viceTake()`, `SK.roadAt(x, z)`. Check: `tests/vicearc.mjs`.
- **0.16.0** (owner 2026-12-02; nudity asked again and **declined again**): his name from the My PC profile (`src/hero.js`),
  **Settings > Mature content** behind a code (`age.m` / `age.x`, `matureToggle`, code `free`), the minimap inside a place = its plan
  (`roomMap` in play.js), **place markers** on the building fronts (`src/world/markers.js`, `shopfront.js nearestFace` moves a place
  to a real wall), **Salma as his partner** (`askPartner`, `rel.pt`, agents.js `ally`), **talking with people** (`src/sim/talk.js`:
  minds, memory, utility answers, people speaking first; strings `src/i18n-life.js`). Dev: `SK.hero`, `SK.setMature`, `SK.MK`,
  `SK.askPartner`, `SK.sendHome`, `SK.talk`, `SK.talkOpen`, `SK.talkNear`. Checks: `tests/life.mjs`, `tests/markers.mjs`,
  `tests/partner.mjs`, `tests/talk.mjs`.
- **0.16.1**: someone speaks first only within 4 m (a talk holds to 4.5 m); people watching a fight neither speak nor answer.
- **0.16.2** (owner: "sprinting and turning, sometimes not smooth"): the walk / jog / run clips plant the left foot at different
  points (`foot` in people.json from `tools/people.mjs`: jog 18 %, run 5 %); blended out of step they wobbled: now read from their
  own plant (`footFrame` in player.js and agents.js); his body and the camera drawn between the last two 60 Hz steps (`lerpApply`
  in main.js; `SK.LERP`); the zip workflow re-copied for the guide's section 28 (update patches). Check: `tests/smooth.mjs`.
- **0.16.3** (owner: "too many trees, crowded"): trees thinned on loading to 20 m apart (`TREE_GAP` in world.js, in the file's order;
  dev `?trees=all` = as before): within 150 m 418 -> 81, the same view 167k -> 89k triangles. Check: `tests/trees.mjs`.
- **0.16.4** (the owner's recordings): ringtones 1 / 2 (looped while a call rings: `ringStep`), notification sounds 1 / 2 (each phone
  banner: `noteSound`, phone.js `notify(..., silent)`), Settings in the phone: Ringtone, Message sound (`phone.ring` / `phone.tone`,
  saved), a car alarm on three parked cars in five when hit or broken into (`carAlarm` / `alarmStep`, by the distance;
  `wreckHooks.alarm`, `enterHooks.alarm`); levelled by `tools/audio-level.mjs` (`ONLY=` for some). Check: `tests/sounds.mjs`.
- **0.16.5** (todo: after an arrest the police kept following): after the bail / the hospital `heat.grace` 12 s in police.js (no crime
  from before counts: queued, pending, late counters of his car), hostile passers-by and crews freed, the counters synced in
  `respawn`. Check: `tests/arrest.mjs` (an officer's real arrest, busted at 3 stars, death at 3 stars; a late crime; 60 s after).
- **0.16.6** (todo: the older failing checks): `tests/wanted.mjs` (real distances: officers out of their cars reach him),
  `tests/aim.mjs` (nobody else in the line of fire, a stagger before backing off since 0.9.4, a scooter made when none is parked,
  a wall met head-on, the assist tried 3 times), `tests/bike.mjs` (after the loading screen; the car record with its fields;
  hurt = below his own health), `tests/weapons.mjs` (the target on the crosshair's line, longer presses at the cloud's frame
  rate, the counter's screen since the dealer has a room): all pass. The game: no car alarm for two-wheelers, none from a
  position that is not a number (an AudioParam error). Checks are slow in the cloud: wait for results, never fixed sleeps.
- **0.16.7** (todo: people with each other): friends walking together (`companion`, `joinFriend`, `P.lead`: the friend keeps beside
  the leader, stops when the leader talks), greetings between people who know each other and arguments between short tempers
  (a shove, raised voices, people near stop to watch) in `socialStep` (talk.js, one person a step), `crowd.social` counts.
  Check: `tests/social.mjs`.
- **0.16.8** (owner: traffic U-turning "as if without physics"): world.js `chooseNext` 30 m before a junction (never back on itself,
  never a turn over ~125°, nor two quick turns adding up to a U-turn: `turnAcc`), slowing for the turn ahead (`nAng`), the
  heading turned no faster than a ~4.5 m circle at its speed, a dead end = it stops there while he is near and turns round only
  out of sight (`dead`, `park`). Check: `tests/traffic.mjs` (game time: the cloud's frames catch up in bursts).
- **0.16.9** (owner: cars thrown 20-50 m off bad road shapes): vehicle.js: three times gravity with no wheel down, the upward speed
  the road can give capped (~12° slope at its speed), the bump stop's force capped (2.2 g), the body's push-out with hardly any
  rebound. The drive bot's worst spots at ~110 km/h: longest flight 27 m -> under 9 m (a hop and a bounce). Check: `tests/jumps.mjs`.
- **0.16.10** (todo: routines by the hour): `routines()` in main.js each second: café terraces' share (`HOUR_SEAT`), the walking pace
  (`HOUR_PACE`: the morning rush), how busy the streets are (`HOUR_BUSY` x night), the open places' doors near him (`crowd.doors`);
  people.js `wantsIn`: one in five passing an open door goes in (`P.goIn`). Check: `tests/routine.mjs`.
- **0.16.11** (todo: drivers who honk, queue and give way): people cross the streets (people.js `startCross`: 10 m before a junction,
  or anywhere along a side street; at the kerb until a light is red for the cars or nothing would reach them in ~6 s, a short temper
  in ~2 s: `crossClear`; drivers see them in `world.peds`); world.js `updateCars`: a reason per car (`m.why` 1 car, 2 light, 3 him,
  4 someone crossing, 5 giving way, 6 a queue at a light), queues round a corner and zipper merges, a short look ahead for any vehicle
  in its path, giving way at junctions without lights (the bigger street, then the right; a standoff goes after a few s), never into
  a junction another car is crossing, horns when he blocks them / cuts in / a car ahead will not move (never at a red light or for
  someone crossing); cars never placed on top of another; a street shorter than 12 m entered only from its nearer end (a U-turn at
  Place de France). Dev: `SK.crowd.crossP`, `SK.crowd.rush`. Check: `tests/drivers.mjs` (+ `tests/traffic.mjs`).
- **0.16.12** (todo: witnesses): a crime with no officer near is seen by a passer-by (police.js `report`: the nearest with nothing in
  between, `WIT` 4 slots): they stop, turn away and call (people.js `witStart` / `witEnd`, `P.wit` 1 calling, -1 silenced; a red ring
  on the minimap; toast `wt_call`); the call takes 5-9 s (`witStep`) and sends the police to where they saw him with a description
  (`heat.dsc` 1 on foot / 2 a vehicle, `dSi`, `dPaint`): out of it, or another one / a new paint, the search runs out sooner. Stopped by
  a gun aimed at them (free aim or the remote's lock `arms.target`), hurting them, or a talk: `hush` (fear) / `bribe` (200 DH)
  (talk.js; a witness opens with `tk.wit`). Toasts hidden while a talk is open (`body.talkOn`). Dev: `SK.WIT`, `SK.aimHold(on)`.
  Check: `tests/witness.mjs` (+ `tests/wanted.mjs`: calls waited 10 s).
- **0.16.13** (todo: story characters remember him between sessions): `src/sim/memory.js` (`mem.ch[id]` trust, missions with them,
  failures, hurt, the last thing and when; `memPass` / `memFail` from missions.js `pass` / `fail`; save `mm`, ~40 bytes a person);
  a new session after an hour or more: the one with the strongest memory writes on WhatUp (`memGreeting`, keys `wu_mem_*`); a
  mission's start: its giver's line from memory under the title (`memLine`, main.js `memStart`, strings `mem_*`). Dev: `SK.mem`,
  `SK.missionFail(why)`, `SK.storyBegin(i)`. Check: `tests/memory.mjs`. WhatUp banners now carry the WhatUp icon and a badge (were "Maps").
- **0.16.14** (Step 4 item 8): main.js `shadowGuard` in `adapt()`: Detailed 30 late at 960x540 or below = the sun shadows off for the
  moment (`shAuto`, not saved; before the resolution drops further), back after 15 s on time and a minute at least; ☀✕ in the numbers
  line; `stats.shAuto` counts. In dev only with `?shauto` (the cloud is always late). Dev: `SK.shadowAuto()`, `SK.fakeLate(v)`.
  Check: `tests/shadowauto.mjs`.
- **0.16.15** (Step 4 item 9, garbage): every street object one shape from the start (`light`, `len`, `conn`, `di` -1, `comp` in
  world.js; route.js tests `di < 0`), the traffic's rare paths in helpers with numbers through `UC` (`pedGap`, `junctionGap`): the
  traffic's allocations in 30 s standing 7.3 -> 1.8 MB, car 12.4 -> 7.4, scooter 14.5 -> 6.0 (tests/gc.mjs still fails). How to see
  why: run a page with Chromium args `--js-flags=--trace-deopt --trace-opt` and `DEBUG=pw:browser` (the renderer's stdout), on
  `node tools/build.mjs --dev` (names kept); each "Insufficient type feedback" = a path met for the first time.
- **0.16.16** (item 9): the traffic's step = small functions run for every car every step (`junctionsOf`, `farCheck`, `followGap`
  branch-free over all pairs, `lightGap`, `playerGap`, `pedGap`, `junctionGap`, `carMove`, `nextAhead`, `streetEnd`; numbers through
  `CU` / `UC`, `placeCar(m)` reads CU): `updateCars` gone from the garbage (car 21 -> 12 minor collections in 30 s). Left: the
  crowd (`updateCrowd`, `socialStep`), `junctionGap`, `parkStep`, the car's `step`, `groundQ`.
- **0.16.17**: the owner's icon (`icon.png` 512x512; `icon.svg` gone). **0.16.18 (owner 2026-12-02): the game is named "Tanger City"**
  (`mypc-app.json` name, title / loading screens, page titles, announcements, bug report titles); the id `strait-kings` and the repo
  stay (saves, installs).
- **0.16.19** (owner 2026-12-02, DESIGN.md 18.14 end): **weapons held in the hand** (the fingers curled in the people's mesh:
  `tools/people.mjs curlHands`, `people.json grip`; every weapon and the phone fixed to the hand's grip point: weapons.js
  `gripPose`, `gripWrist`, `slideIn`, `twist`, `RAKE` / `GPT` / `SUP`; `weaponPose(P, out, 0)` = the phone), **palms on 30 %**
  (whole avenues, `PALM_ST` / `PALM_SHARE` in `tools/build-city.mjs`, the rest ordinary trees; parks trees only), **a neutral
  daylight** (`TOD` colours in main.js). Dev: `SK.gripAt()`, `SK.supportGap()`. Check: `tests/gripclose.mjs`. Rebuilding the
  city on another Node version changes ground triangles in ~43 tiles by float noise: this release changed only the tiles'
  palm and tree sections.
- **0.16.20** (owner 2026-12-02: "some missions are not doable; the GPS stops on the way, the place far from where it ends, and
  only two minutes"): the story's GPS on the same ways as the phone's Maps (`carRoute` driving, `walkRoute` on foot; it used the
  traffic network only, so a place in the lanes was never reached); a car's places (drop, deliver, goto "stop") moved to the
  nearest point a car reaches (`carPlace`, route.js `snapTo`); the clocks from the real route (`timerFor`: ~31 km/h + 25 s, never
  under the mission's own: Wheelman 150 -> ~260 s, Fragile 260 -> ~385 s); the story's people walk along the streets and lanes
  (`followStart` / `follow`: walk, pickup); Wheelman and Forty Thousand meet at the Kasbah's edge (-289, -803: the lanes beyond
  are on foot). Check: `tests/missions.mjs` (all 16 played by a bot, the GPS and the clock checked at every place; ONLY=4,9).
- **0.16.21** (owner: "I order an inDrive ride and no one comes; show the taxi on the GPS"): the taxi started 220 m away as the crow
  flies on the traffic network's one-way streets (1-3 km detours, the order died at 150 s); now ryde.js picks the start with the
  shortest real way of >= ~180 m (16 tried, `carRoute`), drives the GPS's car network (`taxiRoute`), slips past traffic held up
  4 s (`unstick`, `N.ghost` in npcDrive), re-routes when he walks off, a limit from its ETA; the driver's name + ETA in the
  notice, the HUD line and the inDrive screen (`ry_assigned`, `ry_eta`); the taxi on the minimap and the city map (`taxiTag`,
  `taxiLine` in play.js); off the car streets it waits at the nearest one and the GPS walks him there (`ryde.walk`, `ry_walk`).
  Dev: `SK.rydeCancel`. Check: `tests/ryde.mjs`.
- **0.16.22** (owner: "the city map is laggy, zooming is not easy, icons not clear, I can't choose what the maps show; Glovo:
  pick the order up in the shop on foot, then hand it to the client; the A prompt at the bottom"): **the city map** rewritten
  (`src/ui/bigmap.js`: streets as Path2D per 512 m cell drawn into a cached picture `build()`, moved / scaled per frame over the
  land, rebuilt when the view settles; the view glides `tx/tz/tzl`, zoom x1-x12 in x1.41 steps; remote ▲▼◀▶ move, OK / CH + in,
  CH − out; pad left stick move, right stick / A / R / L zoom, Y the icons panel, L3 / R3 back on him; a legend), **map icons**
  (`src/ui/mapicons.js`: `MAP_CATS` colours + glyphs, `catOf`, `mapIcon`, `foodIcon`; which kind on which map = `hudOpt.mapi`,
  2 bits a kind, Settings > HUD > Map icons rows `mi0..8`, the panel on the city map), the minimap's places as upright badges +
  the next mission's star; **Glovo** (gigs.js yummo: the shop's door, on foot into the doorway, the order brought there; the
  client waits on the pavement, handed over on foot; `gg_park` / `gg_walkIn` / `gg_collect` / `gg_handTo` / `gg_giveTo`); the A
  prompt 20 px from the bottom (`#hud .prompt`); the phone's home screen compact (the dock fits). Checks: `tests/gigs.mjs`.
- **0.16.23** (owner bug report at Place de France: cars blocking each other, some the wrong way round): **roundabouts** found from
  the map (world.js `roundabouts`: OSM `ra` pieces + small round closed loops, joined by their ends; `RINGS` = centre, radius) and
  made one-way **anticlockwise** (the island on the driver's left); a car coming in gives way to the ones on the ring (`junctionGap`,
  a standoff goes after a few s); joining / leaving a ring allows the sharper angle and its turns never count as a U-turn
  (`chooseNext`); no car enters a street with no way out at its far end, nor starts on one facing it (`exits`). Dev: `SK.RINGS`.
  Check: `tests/roundabout.mjs` (+ `tests/traffic.mjs`, `tests/drivers.mjs`).
- **0.16.24** (owner): the mission's objective line top left under the numbers, narrower (`#hud .ply .obj`, `#hud.nums` when the
  numbers show); **people and he walk on the ground as drawn** (world.js `footAt` = `groundQ`: the tile's drawn ground triangle nearest
  the street surface; was the street surface + 0.15 m, up to 2.8 m under raised pavements / squares in ~15 % of places): player.js
  / agents.js `surfY`, people.js `roadAt` / `ground` / crossings, standing people re-grounded every 32 steps (`crowd.gTick`).
- **0.16.25** (owner: "the phone is laggy"): with the phone up the city was still drawn whole each frame (first person ~210k
  triangles, over the TV's budget), so each press showed late; now after the raise (0.45 s) the city is drawn every other frame at
  30 (every third at 60) while the world runs behind it, and not at all while the world waits (Keep the game running off, a
  mini-game); not for a live camera (WAiNK, the photo camera); skipped frames not counted as late (main.js `phoneSlow`, `PHS`).
- **0.16.26** (owner: "Salma is so hard"; "indoors my body is not drawn"): dating at love 15 (after the first date), his girlfriend
  at love 25 + trust 40 (after the second; was 70 + 50), gifts without a daily limit, every loss halved, she minds after two game
  days without an answer (romance.js `stageNow`, `add`, `sendGift`); a pink heart at her café on the minimap / city map until they
  meet (`heartTag` in play.js). In a room only its people were drawn and he was not one of them: the hero always drawn
  (people.js draw loop `P.hero`). Check: `tests/romance.mjs`.
- **0.16.27 clothes shops** (owner 2026-12-03: "~30 clothes shops, buy and try clothes; jeans, shirts, shorts, sleeved tops, all types
  and colours; glasses, hats; watches and phone cases"): `src/sim/clothes.js` (`CUTS` 33 kinds x their colours `COL`, categories `CATS`:
  tops, bottoms, shoes, traditional, hats, glasses, watches, phone cases; `clo.own` / `clo.wear`, `applyOutfit(P, w)`, `tryOn`, `wearItem`,
  save `cl`), the garments' kinds drawn by the people's shaders (scarf byte 4 = 16 + top + 8 x bottom, the scarf's colour = the second
  colour: `topOf` / `botOf` in PEOPLE_FS: shirt collar + buttons, polo, stripes, hoodie pocket + cords + hood down, open jacket, track
  stripes; jeans seams, track pants, cargo pockets; `v_g` from PEOPLE_VS), hats / glasses / watches as meshes on the head / left wrist
  (`buildAcc`, `accPose` in weapons.js, `KEY_ACC` in main.js, CAR_FS part 12 = cloth in the instance's colour), the phone's case =
  its frame's colour (part 0, `--phcase` for the first-person phone); 30 shops (places.js kind `clothes`, chains `BOUT_NAMES`, `S.mult`
  prices, 9:00-23:00), room `boutique` (interior.js: rails, shelves, tables, fitting rooms, the mirror, the till; mannequins = people
  standing still, `mannequin` in club.js), the fitting room's screen `src/ui/wardrobe.js` (`wd`, `wdOpen` / `wdInput` / `wdButton`;
  main.js `openWardrobe`, `wardrobeView`: the camera at the mirror), map icon kind 9 (`hudOpt.mapv` 2), marker icon 8. Strings
  `src/i18n-clothes.js`. Dev: `SK.clo`, `SK.wd`, `SK.openWardrobe()`, `SK.wdInput(a)`. Check: `tests/clothes-shop.mjs`.
- **0.16.28 his own Citroën C3** (owner 2026-12-03, his real car; the scan he supplied, CC BY, `assets/LICENSES/c3-scan.txt`:
  the author's name still to fill in): `node tools/c3.mjs` (`raw/c3/`, not committed) -> `assets/cars/c3.bin` + `c3_*.jpg`;
  `src/world/c3.js` (`loadC3` before the city, `buildC3`; `buildCar('c3')` delegates), CAR_FS parts 13 (the scan's photo, `u_photo`
  on unit 7), 14 (gloss in a colour), 15 (his cabin per pixel); style `c3` index 10 in every style list (`MASS`, `HALF_L`, `CAR_SPECS`
  1.2 PureTech, `MODELS`); `giveC3` / `parkC3` in garage.js (by Ilyas's door on a new game). Dev: `SK.C3`, `SK.parkC3`. Check:
  `tests/c3.mjs` (`TOD=2` at night); `tests/garage.mjs` sets the C3 aside.
- **0.16.29** (owner: "the whole white body one colour, fix holes, polish"): CAR_FS part 13 uses the scan's photo only to tell what each
  place is: paint (pale, grey) = one even colour (`C3_PAINT`, the same as the door leaf) lit by the sun with a clear coat, black trim
  = one black, the lamps / grille / tail lights as photographed; normals smoothed in `tools/c3.mjs` (no lumpy reflections).
- **0.16.30** (owner): **C3s in the city** in six colourways (`C3_VARS` in car.js: body + accent white/red, white/black, white/cyan,
  grey/black, all black, black/white): one parked hatch in six, 4 of the 26 moving cars; another's C3 near = its middle level (15k).
  **The accent** (roof, mirror shells, fog lamps' rings) = the paint's 4th number, packed in the instance flags `+ 1024 x accent`
  (CAR_FS `ai`, 8 colours: red, black, cyan, white, orange, yellow, blue, grey; the damage level now `mod 4`); respray garages offer
  **Accent colour (C3)** in a C3 (`accent` row in shops.js, the next colour each time; a respray keeps the accent). Check:
  `tests/c3colors.mjs`.
- **0.16.31** (owner): the C3's fog lamps' surround (a rounded box round each lamp) in the accent; **the run saved when My PC pauses or
  closes the game** (`quitSave` in main.js from `onPause` / `onDestroy`: not on the title or dead; in a room `saveGame(tod, true)` keeps
  the last place outside) and the autosave every 30 s (was 90; still not in a mission, wanted or in a room); **Developer tools > Spawn a
  vehicle** (`SPAWN`, `spawnVehicle`: ◀ ▶ the kind, every C3 colourway, OK = parked 4.5 m in front). Check: `tests/devspawn.mjs`.
- **0.16.32 the sprung body** (owner: suspension on top of the physics, the driving kept): `src/sim/suspension.js` = pitch / roll /
  heave spring-dampers (~1.4 Hz, ζ 0.42) on the drawn body only, fed in the fixed step by the chassis' accelerations (his car: the
  physics' velocities along its axes, whose four ray-cast wheel springs in vehicle.js are untouched; traffic / police within `G.carL[1]`:
  their kinematic speed, heading and street heights, accelerations clamped at 6 m/s²); typed-array state, no ground queries, no
  allocation; the wheels stay where the physics / the street puts them. Measured: squat ~1.1°, dive ~2°, roll ~2.5-3°, settles
  level when stopped. Dev: `SK.SUS.on`, `SK.susNow()`. Check: `tests/suspension.mjs`.
- **0.16.33 the driver's view** (owner): the camera's 4th car view (`drive.view` 3; cars only) from his eyes in the seat (`seatLocal` +
  `EYE_UP`, the body's sprung pose: `bodyPose`, `cockpitCamera`; near plane 0.06), the right stick turns the head (`COCK`, `cockpitLook`,
  ±100° / ±25°, back ahead when let go); `src/world/cockpit.js`: a dashboard per style (`KEY_DASH`: binnacle with two dials = CAR_FS
  part 16 drawn per pixel, a lit display, centre screen, vents, column), the steering wheel (`KEY_SWHEEL`, turned with the steer x4.2),
  his hands (skin) + cuffs (top) at ten to two, two needles (speed / revs); his car's body drawn with `u_fpv` (only its key): glass,
  the cabin shape (part 6) and the C3 scan's smeared inside discarded, every face seen from behind = trim / headliner. **His body is
  not drawn in a car** (`hideCam` while driving; owner: his head showed through roofs). The C3's model name is just "C3" (vehdata).
  Dev: `SK.driveIn(x, z, h, style, paint)`, `SK.COCK` (`dev`: hold yaw / pitch), `SK.cockpitOn()`. Check: `tests/cockpit.mjs`.
- **`bot_log/` is not in the repository any more** (owner 2026-12-03: it went into every install zip, 20 MB): ignored in `.gitignore`;
  the city bots still write their reports there locally; the kept reports (before, after, drive, drive-before) are in the git
  history up to 0.16.32 (`git checkout 23081c6 -- bot_log` brings them back to look at).
- **0.16.34** (owner): the music cut to **2 tracks for the clubs (`club_1`, `club_6`), 2 for the cafés and clothes shops (`cafe_1`,
  `cafe_2`), 1 for the fight halls** (places.js, `tools/audio-level.mjs` MUSIC, `assets/LICENSES/music.txt`; 9.7 -> 3.8 MB);
  **Look behind (hold)**: FOOT / DRIVE action `behind` (on foot ▶ by default; at the wheel no free button: none by default, and the
  right stick pulled down does it outside the seat view): `lookBack()` in main.js (the foot camera turned by π, snapped on and
  off), `drive.behind` (drive.js `carCamera`: from in front of the car back over it; the seat view: the head turned back).
  Check: `tests/behind.mjs` (a fake pad).
- **0.16.35** (owner's photos of the C3's back): the rear window drawn per pixel as a wide rounded shape (broader at the top, the
  bottom corners rounded 12 cm, a black seal, the tailgate's paint round it; CAR_FS part 15 `gd`), a **spoiler lip** in the accent
  over it with the **third brake light** in its trailing edge (lit when braking: `chm`), the rear wiper (c3.js `spoiler`; vertex
  colour g / b = 255 mark the lip / the light for part 15). Check: `tests/c3rear.mjs`.
- **0.16.36 voices + the helicopter** (owner 2026-12-03: "recordings: generate them, multiple versions to avoid repetitions" —
  the no-generated-audio rule lifted for these): **`tools/voices.py`** runs in the GitHub Action `.github/workflows/voices.yml`
  (Piper neural voices; the cloud session has no network for it; runs when the tool changes) -> `assets/audio/voice/` (radio:
  15 dispatch lines x 3-4 takes per language, a handset's band and static; gps: 13 lines; `index.json`), credits
  `assets/LICENSES/voices.txt` + `voices/` (some voices non-commercial only). `src/audio/voice.js`: `radioLine` (police.js `log`
  -> `RADIO_OF`, one every 5 s, never the same take twice running), `gpsVoiceStep` (nav.js turns at 300 / 100 m / now, keep
  left / right, start, arrived); the helicopter `heli_0..2` loops (`tools/heli-sound.py`, one take a session, `SND.heli`);
  Settings > Audio: Police radio, GPS voice (`mix.radio` / `mix.gps`, labels `a_vradio` / `a_vgps`). Dev: `SK.voice`,
  `SK.radioLine`, `SK.gpsLine`. Check: `tests/voices.mjs` (+ `tests/audio.mjs`).
- **0.17.0 Act 2** (owner 2026-12-03: "do Act 2's story and Phase 4's systems"): **17 missions m17-m33** (`assets/missions/act2.json`
  + `act2.<lang>.json`; `loadStory` loads `ACTS` one after the other, missions in one list, looks / texts merged; DESIGN.md 13.1),
  **heists as mission steps** (missions.js: `own` a business, `photo` = the phone's camera on a place (`storyPhoto` from main.js
  `camCapture`), `guards` on their rounds (`patrol`) + `sneak` (sight cones, a Seen meter on `mission.foe`, then `fail` or `alarm`:
  the guards hostile + stars), `disguise` (the guards' uniform `UNIFORM` in main.js: seen only close), `safe` = **the dial**
  (`src/ui/safe.js`: ◀ ▶ / stick turn, the notch glows and clicks near the number, A sets, 3 wrong = the alarm, B steps away),
  `split` (the take: the crew's shares shown, his paid), `fire`, `wanted`), **boats** (`src/sim/boat.js`: `SLIPS` port / Corniche
  beach / east cove, `moor` = the nearest quay (`quay`: above the sea by a street) + the boat out on open water (`water`), planing,
  heeling, the swell, the shore bumps; `src/world/boat.js` the speedboat shaped in code, `KEY_BOAT`, `fillBoats`; camMode 6 =
  at the wheel: `boatInput`, `boatCamera`, OK by the quay boards / at a stop near it steps off; mission steps `boat`, `sail`,
  `coastguard` (`chaseBoat`)). `storyHooks` = what the steps ask of main.js. `?story=N` takes two digits. Strings
  `src/i18n-act2.js`. Dev: `SK.boats`, `SK.boardBoat`, `SK.leaveBoat`, `SK.safe`, `SK.safeInput`, `SK.storyPhoto`, `SK.storyHooks`.
  Checks: `tests/missions.mjs` (both acts; `ONLY=17,...,33`), `tests/boat.mjs`.
  **Shader fallback** (owner's TV, 0.16.36: "shader SHADOW: 0:332: Type mismatch, cannot convert from 'float' to 'vec4'", the
  game gave up; the line is in the driver's translated source, the browser here accepts it): `program()` in gl.js compiles again
  with `#define LITE` when a driver rejects a shader (CAR_FS: the C3's per-pixel parts 13 / 15, the dials 16, the driver's view
  and the accent table under `#ifndef LITE`); bug reports carry `lite` (how many, the first error). Still to find: which line.
- **0.17.1** (owner: 0.17.0 still would not start on the TV, the same error; fine on the phone): the fallback had not caught it, so
  the failing shader is not the car's LITE parts. gl.js `program(vs, fs, defines, name)` now tries the full version, then `LITE`,
  then without the sun's shadow, then both, and names the shader in the error / `lite.why` (bug reports `lite`); PEOPLE_FS's
  clothes patterns (`topOf` / `botOf`, 0.16.27) are under `#ifndef LITE` too. Dev: `?reject=car|people|sign` (the full version
  refused), `SK.lite`. Check: `tests/shaderfall.mjs`. Next: his bug report's `lite` line says which shader and the driver's error.
- **0.17.3** (his bug report `fjw4is1vzgwg3g1h88z5` on 0.17.1: `lite` = "people -> SHADOW,LITE: 0:332 Type mismatch, cannot convert
  from 'float' to 'vec4'"): PEOPLE_FS `botOf` had a local `float o`, the same name as the fragment output `out vec4 o`; legal GLSL,
  but the TV's Mali compiler took it for the output. Renamed `ox`. **Never name a shader local `o`** (every FS's output). Bug
  reports can be read here without the proxy through WebFetch on the Firestore REST URL in `tools/results.mjs`.
- **0.17.4** (owner's photo of the TV on Ultra: a car's body flat white, no shading / lamps / trim, the glass a flat blue panel; the
  phone fine): CAR_FS in `highp` (mediump = 16-bit on the TV's Mali) and its `nv` / `nl` / `nh` clamped to 0..1 (`pow(1 - nv, k)` of a
  value rounded past 1 is NaN on Mali); GLASS's `nv` too. **Rule: clamp every dot product that goes into `pow(1 - x, k)`.**
- **0.17.6** (owner: 0.17.4 changed nothing, the TV still draws cars as a plain white shape with one blue window up close; asked for
  diagnosis first): bug reports carry `cars` (main.js `carDiag`: the GPU's name, index / vertex limits, the fragment shader's
  highp / mediump precision, GL errors after the car uploads `err` / `qerr`, Vehicle models `carq`, the level distances `carL`,
  the nearest car drawn `near` = [m, style, level, key], every style's three levels as vertices / triangles, `c3`) and **Developer
  tools > Car level** (`CARDIAG.force`: Auto / Near / Middle / Far, `cl_lv`). Check: `tests/cardiag.mjs`.
- **0.17.7** (owner: "the animation you made is very bad", use the library): his fists play the library's `Punch_Jab` /
  `Punch_Cross` clips through the Stage 1 system (`TUNE.clips` and each move's `anim` in `src/sim/fight/moves.js`; jab → cross →
  jab, no hook in the library); the hit one plays `Hit_Chest` / `Hit_Head`. COMBAT.md STATUS.
- **0.17.8** (owner: "Salma never shows up for a date"): a story mission or a job at the date's hour held her back silently and then
  counted as his no-show; now she moves it 2 h later and says so (`rl_later`), the date's place is on the pavement before the
  door (was inside the wall), a pink heart on the minimap where she will be, early at the place = A **Wait for Salma** (skips to her
  arrival, `relNear` 'wait'), she counts as met within 5 m. Check: `tests/romance.mjs` (+ `tests/partner.mjs`).
- **0.17.9** (his 0.17.6 report `1bwivmt3ig4h6y9amfb5`: Mali-G31, highp 23 bits, the meshes whole at every level, `err` 1281 =
  INVALID_VALUE from something before the car uploads, `c3` false = the C3 scan never loaded on the TV): every level looks the same,
  so the shader. CAR_FS `u_dbg` 1-9 shows one ingredient as a colour (normals, N·V / N·L / N·H, the sky reflected, paint, parts,
  view direction, raw colour, NaN / Inf, lengths): **Developer tools > Car shader view** (`CARDIAG.view`, `cv_md`) and the bug
  report's `cars.self` (main.js `carSelfTest`: a red hatch drawn alone into a 48² picture in each view, read back: average r g b,
  pixels, darkest / brightest). Check: `tests/cardiag.mjs`.
- **0.22.2 long loading screens and missing place signs** (owner 2026-12-05): one cause. `updateStreaming` waits while the sun's
  shadow map is being redrawn (`SJOB.on`), and a redraw left half done never ended when nothing drew it: under a loading screen
  (then 12 s, its limit, with nothing built), at night, with the automatic shadow guard, inside a room. Now dropped in all
  those cases. Also a tile dropped half built stayed counted (`world.building`: "busy" for good), and shop fronts waited for
  all streaming to stop (hardly ever at the wheel). **Rule: whatever holds the streaming must end when it is not advancing.**
  Places: a sign over every door (safehouses too), the ring and badge on the pavement as drawn (`footAt`), larger, seen to
  ~130 m. Check: `tests/loadfix.mjs`.
- **0.39.3 drone circuits on the maps** (owner 2026-12-10): map icon kind 13 `circuit` (orange, a gate ring; `MAP_CATS`, glyph,
  `hudOpt.mapi` bits 26-27, `mapv` 5), on the minimap (play.js) and the city map (bigmap.js: a park's outline / an avenue course
  dashed, the name when zoomed in), the medal won as a coin on the badge (`medalTag`, `jobs.best[id + '_m']`); `C.mx / C.mz` in
  circuits.js = where each shows (a park's middle, a course's start). Dev: `SK.openBigmap(on)`, `SK.bigmapInput(a)`.
- **0.39.2 the ten car parks placed** (owner 2026-12-10, his request of 2026-12-09 given again): `PARKS = PARK_PLAN` in
  `src/world/parkings.js`, the ones operated in Tangier today (Tanger Stationnement / Somagec, news reports): underground Place des
  Nations, Grand Socco - 9 Avril, Cervantes, Ligue Arabe, Corniche, Iberia - Place du Koweït; open Kasbah, Bab El Marsa, Casabarata,
  Grand Stade (Marina Bay, Malabata, Gare dropped: no free ground / not confirmed). Spots from `tests/spots.mjs` (WANT=...); signs'
  letters were mirrored (`word`: +lx is the viewer's left), a LIBRE board under the P. Check: `SDK=... node tests/carparks.mjs <out>`.
  0.39.1: repair / rebuild / paint cheaper (`econ.js`, `RESPRAY`), the export list ~2.5x (`BASE` in jobs.js). His own garages
  (`addOwnBay`): still no places (no description from the owner).
- **0.39.4 Developer tools for the owner only** (owner 2026-12-10: "Dev tools must be for me only; my username in My PC is imad"): the pause
  menu's Developer tools row shows only when the My PC profile's name or id is `imad` (`hero.dev`, `devAllowed()` in src/hero.js; menu.js
  skips row `dev` unless `E.devOk()`), or on a local test page (`?dev` on localhost / 127.0.0.1). `?dev` on any other host no longer unlocks it.
- **0.40.0 the police career, step 1: the whole game knows the career** (owner 2026-12-10, "1b" + "Police Career Mode"): one source of
  truth `src/sim/career.js` (`career.id` 'underworld' | 'badge', `isCriminal()` / `isPolice()`, `careerHidden(S)`, `appHidden(id)`,
  ranks Cadet..Lieutenant `RANKS` / `RANK_XP`, salary per game hour `SALARY`, `startShift` / `endShift` / `careerStep`, `UNIFORMS`,
  `PATROL` cars by rank, `misconduct`). **Each career its own save slot** (`slotKey`: 'auto' / 'auto_b', the slot stores `cr` + `pc`;
  a save without `cr` = the crime story; the last career in key 'career'; the phone's messages / bank log / posts in 'phone' / 'phone_b').
  Title: Continue / New game / **Police career** (or Street life from the police career) / Settings (`switchCareer` in main.js saves
  this slot, ends a running mission, loads the other or starts it). Per career: **crime()** in combat.js -> `misconduct` for an officer
  (no wanted, no witnesses; `setWanted` / `setLevel` refuse; the Tesla tracker off); places through `ageHidden` (= + `careerHidden`: an
  officer has no gun dealers, drone shops, resprays, fight halls, races, businesses, clubs; the station only for him); phone (Ghost +
  Cop Scanner only in the crime story, **Dispatch** app only for the officer, Missions = duties line); the story off (`setStory(99)`,
  `missionList` empty, story / export-list WhatUp messages, Nadia's arc and Ghost offers only in the crime story); talk (`order`,
  `papers`, `frisk`, greetings `ohi`; people stop for 15 s: `P.obey`); HUD (`.duty` block: rank, XP, on / off duty, in place of the
  stars); colleagues' police cars cannot be entered (`carNear`), only his `patrol` car. **The police station** (SHOPS kind `station`,
  Marchan -690,-600, map icon 14 bits 28-29 `mapv` 6): start / end the shift (pay + XP by game hours), 3 uniforms, patrol car by rank,
  service record. A new police game starts there in uniform. Strings `src/i18n-career.js`. Dev: `?career=badge|underworld`,
  `SK.switchCareer`, `SK.stationUse(id)`, `SK.career`. Check: `SDK=... node tests/career.mjs <out>` (26 checks, pictures per career).
  **Not done yet** (todo.md "Police career"): the officer's own 3D model and patrol car model (CC0 candidates found on Poly Pizza),
  dispatch calls, incidents, arrests, traffic stops, pursuits, his own radio, animations and sounds (Stages 2-5).
- **0.44.3 a chase holds its frame rate** (owner 2026-12-10: "even on low graphics it drops to 20 fps when the police chase me or
  shoot at me"; locked 30 on a 60 Hz screen falls to 20 as soon as a frame misses 33 ms). Measured first: **`tests/perfchase.mjs`**
  (3-5 stars on foot with officers shooting and the helicopter, then at the wheel at 5 stars, by day and night, Light / Detailed /
  Ultra at 30; per phase the dev profiler `SK.prof(1)` / `SK.prof(0)` = main.js `PF` / `PF_NAMES`: µs per system in the 60 Hz step
  and the drawing, steps per frame, late frames; draw calls, `stats.tc`; GCs and allocation sites over CDP; `CPUPROF=n` the top
  functions, inclusive times and `CALLERS`; `SURV=1` only what outlives a scavenge; `GAMEJS=` another build, e.g. the one before).
  Causes found and fixed, nothing removed: (1) the helicopter's searchlight pool asked the ground 450 times a step (a quarter of a
  chase's JavaScript): now a 1 m lattice cache (`latS` in heli.js, integers in / slot out); (2) officers' wall push walked every
  loaded chunk (`collideBody` = `pushLots`, the 3 x 3 chunks) and ran deoptimised on agents of many shapes, boxing every number
  (~8 MB/s of garbage): their collisions go through one scratch object (`AQ` in agents.js); (3) ground heights for people running
  off, officers and the car's wheels through `groundV()` (world.js: the height left in `GQ[2]`, nothing passed or returned: a number
  across a call not inlined is boxed); (4) the arm IK of officers' long guns only on screen, and beyond 18 m every other frame
  (`holdSave` / `holdLoad` in weapons.js, main.js `HC_*`); (5) the street's people at 30 Hz when the rate is locked at 30
  (`crowdAcc` in main.js: one move per drawn frame, the same picture; 60 FPS unchanged); (6) the car's `walls()` skips lots whose
  box misses its footprint; (7) a late frame runs at most `CATCH` = 4 steps (no spiral). On the owner's PC (ANGLE d3d11), JavaScript
  per frame in a chase on foot: Detailed by day 2.74 -> 1.82 ms (update 3.51 -> 1.46), by night 3.16 -> 1.41; Ultra by day 2.72 ->
  1.71; Light by night 3.09 -> 1.57 (worst frame 37.7 -> 5.9); police step 450-710 -> 55-170 µs, officers 150-380 -> 60-135, the
  crowd 2-3 x cheaper, garbage in a foot chase 68-170 -> 24-28 MB per 15 s. Left (todo.md): major GCs now and then (10-25 ms
  here, not from the chase: what outlives a scavenge is ~0.5 MB per 15 s), the car's physics step's own garbage.
- **0.45.0 Ultra at 60 FPS in 1080p** (owner 2026-12-10: "more optimization for Ultra on 60 fps, without giving up shadows, sun, far
  rendering, far detail"; two plans written in **`docs/ULTRA60.md`**, he chose Plan A, the known techniques; section 0 = the result).
  Measured first per pass: **GPU timers per pass** (gl.js `gt(k, draws)` / `gtPoll`, `GT_NAMES`, `gpuT`; `SK.prof(1, true)` -> `r.gpu`
  ms + `n_<pass>` draws per frame; timers only when asked); **`tests/gpusplit.mjs`** (Ultra at 1920, uncapped, calm | car, the chip's
  ms with each part switched off); `tests/perfchase.mjs` `GFXQ=`, `RES=1920`, `UNCAP=1`, `GPUT=1`. Uncapped flags
  (`--disable-gpu-vsync --disable-frame-rate-limit`) for real ms: the Intel iGPU slows its clock at a 60 FPS cap. Found and fixed:
  (1) overdraw of the layered ground in the near walls pass (~9.5 of 15.75 ms): a **depth pre-pass** of the near city within 60 m
  (`DIAG.zpre`, `P.zpre` = DEPTH_VS with `ZPRE`, polygon offset 1 / 2), walls 9.6 -> 5.6 ms for 0.9; (2) people's triangles
  smaller than pixels: levels by size on screen (`pplDist()` in main.js: distances x picture height / 1080; Ultra `PPL_L` 12 / 30 /
  140, was 18 / 55); their indices in the vertex cache's order at load (`src/engine/vcache.js`, Forsyth). Tried and dropped: a
  bone palette (no gain). Calm street at Ultra 1080p 15.5 -> 12.0 ms of the chip, chase on foot 14.0 -> 11.8; pictures A / B
  identical (people: 130 pixels round one far person). Dev: `SK.DIAG`. tests/look.mjs finds Measure & send by its name.
- **0.45.1 / 0.45.2** (owner 2026-12-10: "the last update promised better performance, the opposite happened", his TV's measure
  of 0.45.0; then "remove it completely"): the **depth pre-pass of 0.45.0 is gone** (`P.zpre`, `DIAG.zpre`, the ZPRE shader
  define). On the TV (Mali-G31, tile-based: it already shades only what shows) it cost 17-36 k triangles a frame and Light 60's
  worst frame went 16.8 -> 33 ms. 0.45.1 had kept it for desktop chips with 4 on / off runs in Measure & send; 0.45.2 removed it
  and those runs (back to 14). People's levels by size on screen, the vertex cache order and the GPU timers of 0.45.0 stay.
  docs/ULTRA60.md section 0. **Rule from this: a performance change is measured on the TV (Measure & send) before it is called
  faster.**
- **0.45.3 drones** (owner 2026-12-10: "on a drone the interaction with people, doors or cars must be disabled completely so I
  can use A to return"; "how to change the fly mode, manual and auto? Needs an indication, changed with the D-pad up"):
  `padInteract()` flying (camMode 7: drones, Cessna, helicopter) = only `leaveAir()`; before, the checks of where he stands ran
  first (a door took him into the place with the drone still up). The mode (Stabilized / Manual, quadcopter, RC plane, Cessna):
  **controller ▲ (button 12) before its own binding** in `onButton`'s flying branch (B / `D.hand` no longer); the remote's ▲
  still flies. The drone's screen (`src/ui/rchud.js`) shows `▲ STABILIZED` (green) / `▲ MANUAL` (orange) under its name; the
  hints say ▲. Player guide (controls, drones, air-and-sea) updated. Checked with a controller through `MyPC.gamepad._message`
  at a door: old build A entered the place, new build A packs it up.
- **0.45.4 traffic smooth, cheaper** (owner 2026-12-10: "why are the NPC cars not driving smoothly?", his TV's measure of 0.45.2 and
  a bug report in play: 25 ms of JavaScript a frame as an officer on a street). (1) The traffic and police cars are drawn between
  their last two steps like him and the camera (0.16.2): `carsPrev` (before the frame's last step) / `carsLerp` / `carsRestore` in
  main.js, only when the camera is lerped (on foot; at the wheel or flying all stay on the newest step). The TV steps 1-3 times
  between frames, so a car moved 1, 2 or 3 steps' worth per frame against a gliding camera. Browser check, 30 FPS, CPU x4: the
  frame-to-frame speed change of a car 0.2-3 % (was 5-11 %). Dev: `SK.LERP.cars = []` logs `LERP.carI`'s drawn path. (2) The
  traffic's surface lookup (`surfaceAt` in `poseIn`, half of `updateCars`) only within the car draw distance + 40 m
  (`world.carSurfR`); beyond, the street's own height. Officer on a street, CPU x6: traffic 2.9 -> 2.0 ms a frame. Left: the
  crowd (~2.3 ms: `roadAt` / `solidPerson`), the camera's `blocked` (insideBuildingQ), the HUD (~1.5 ms); at 1280x720 Detailed
  the TV's chip itself is the limit (21.7 FPS), auto resolution holds 30 at 960x540-1152x648.
- **0.45.5 TV auto resolution, measure report on screen** (owner 2026-12-10, measure of 0.45.4 `9h89pu391ntrqn6c6bmq`: "even
  Light at 30 struggles; I used to play Balanced 30 medium distance"). Automatic resolution at 30 FPS started at 1280x720 and,
  after 8 good seconds, climbed back to a size that was too slow a minute before: a few late seconds every minute. His measure:
  1280x720 Detailed 20.6 FPS, 1024x576 his own settings 30.0. Now with My PC's tier below 'high' (TV, phone) automatic starts at
  960x540 and stops at 1024x576 (`applySettings`), and a too-slow size is not retried for 5 min (was 1). After Measure & send
  the report card `.mres` (`showMeasure`, `MR`) shows all 14 runs: resolution, average / lowest second / highest second FPS
  (`benchSpread`), 1 % low, worst frame, late %, CPU, triangles; his own settings highlighted; the send code at the bottom
  (`measureStatus`). New run fields sent: `low`, `high`, `low1`.
- **0.45.6 play recorder, traffic eases over road steps** (owner 2026-12-10, measure of 0.45.5 `z6c0b8n2fnd612xpt34j`: "still not
  good, it was better with the same graphics"; "some vehicles jump on the road"). The measure's runs equal 0.22's on his TV, and
  in the browser (CPU x6, same scene, his settings) the game's JavaScript per 14 s is the same in 0.39.0, 0.40.0, 0.44.2, 0.45.3
  and now (crime and police careers): no regression found in the code. He was on Custom 60 FPS in that report. So: Developer
  tools > **Record my play** (`startPlayRec`, `PR`): 60 s of his real play in 10 s rows + the whole (FPS avg / lowest / highest
  second, 1 % low, worst, late, CPU, resolution, triangles, what he did), the `.mres` card, sent as kind 'play'. The cards
  now claim Back (`MyPC.back(true)`) while shown: Back went to My PC. Traffic: `carMove` eases the height over road-surface
  steps (up to 0.8 m where the nearest street changes, old since 0.10.10) and toward its lane no faster than it drives (entering
  a street it leapt metres sideways). Browser: 10 height jumps + 4 lurches in 15 s -> 0; lane lag unchanged (median 1.54 m).
  The 0.45.4 car smoothing keeps its data in typed arrays (`CP`/`CC`/`CREF`), no more fields on the car objects.
- **0.46.0 the officer's patrol car, case status, siren** (owner 2026-12-11: "in police mode I don't have a car, the police should
  provide one, marked on the map"; "how do I check the assignment status, an app?"; "siren and lights"; "does the drone mission
  respect the drone range?"). main.js `patrolStep` (2 s): on shift with no patrol car (or a wreck) -> `spawnPatrol` outside the
  nearest station (`nearStation`) + toast; `callPatrol` (Dispatch > Patrol car > Bring it to me) parks it on the nearest street
  (`spawnPatrol({exact})`); `patrolTag` (mapicons.js) on the minimap and the city map. Phone (`caseRows` in phone.js, `caseInfo`
  in main.js): Dispatch and Agenda show the case of the day (n / 5, title, the running objective or why it waits; A -> GPS to the
  station when open); Agenda lists the five cases. `E.toStation` never existed (the station rows did nothing): now `toStation()`
  in phone.js. Siren: in a police car (`copCar`: patrol or style 3) a tap (< 0.3 s) of the horn button toggles `drive.siren`
  (light bar d[7] bit 2 only with it, `SND.siren` 0), held = the horn (`sirenStep`, `hornT`). The owner asked for ZL, but ZL is
  the brake at the wheel. Police drone range `RANGE[0]` 900 m in the police career (500 otherwise): c1's watch drives ~640 m from
  the meeting point. Check: scratch `pmode.cjs` (shift -> car 5 m away, case info, Dispatch rows, call it, get in, tap / hold L3).
  `tests/career.mjs` now looks for the case line in Agenda. `tests/cases.mjs` "Case 5 closed" fails at `landnear` in 0.45.3,
  0.45.6 and 0.46.0 alike (old, not looked into yet).
- **0.46.1 the station's menu in sections, a role's car and kit** (owner 2026-12-11: "the station menu is broken, it does not
  scroll; it needs sub menus: job types, vehicles, more; it should pick the vehicle for my role; I have no equipment or weapons").
  Two bugs: menu.js `paint()` returned before `follow()` for shops (no shop list ever scrolled), and main.js `goodValue` read
  `PATROL[+id[2]]` for every rankLow row (a uniform above his rank threw: the menu stopped). shops.js `station.sec` ('' / role /
  car / gear), `stationRank(id)`, `GEAR` (armoury: weapon + rank); top rows shift / sec_role / sec_car / sec_gear / stats; Back in
  a section goes up (`E.shopBack`, footer "Back" via `E.shopSec`), `E.shopReset` on opening. main.js `ROLE_CAR`, `KITS`,
  `roleCar` (best the rank allows), `giveGear` (full mags + 3 spare), `issueKit` (with the shift and on choosing a role),
  `kitText`; choosing a role on shift respawns the patrol car if its model differs. Dev: `SK.stationMenu()`. Check: scratch
  `stmenu.cjs` (sections, scrolled rows, Back, kit at shift, anti-gang -> SUV + shotgun + SMG).
- **0.46.2 the patrol car's light bar** (owner: "L3 started the siren but no lights; not flashy, a basic animation on the roof").
  0.46.0 had put the siren on flag 2 (the livery: the car lost its livery with the siren off, and the lenses never lit). The
  driven car's d[7]: livery 2 always for a police car, + 4 (CAR_FS part 8: the lenses in turn, u_flash) while `drive.siren`.
  No halos on purpose. Check: scratch `bar.cjs` (off / on screenshots).
- **0.46.3 the police cars' glass; the officer's buttons** (owner: "why are the glasses white"; "I can't take a job from the
  radio with hold L, L is the radio: make it D-pad right, and add it, the siren and the police commands to the controls").
  tools/police-cars.mjs: the windows' colour (0.01, 0.01, 0.03) is within near()'s 0.04 of black, tested first: every window
  was white paint; windows now tested first (part 1). It needs meshoptimizer >= 0.23 (simplifySloppy; `npm i --no-save
  meshoptimizer@0.25`, which drops the other --no-save packages: reinstall playwright@1.65.0 / esbuild), the source GLBs from
  the owner's Downloads/3dmodels.zip into raw/police; the far level keeps the smaller of simplify / sloppy. controls.js
  POLICE = 2: ACTS[2] ['cmd', 'siren'], DEF [15, 10], saved as `p`, Settings > Controls > Police (police career only).
  main.js onButton: in the police career (on foot or camMode 3) the POLICE set's button comes first; cmd opens the wheel held
  (`cwBtn`), let go without pointing replays the button's own action (`copSkip`); siren on the horn's button = tap (sirenStep),
  else a press toggles. The old held-L wheel is gone (L: weapons on foot, the radio wheel at the wheel). Dev: `SK.menuGo`,
  `SK.CMDS`. Check: scratch `pbtn.cjs`.
- **0.46.4 the police career's cases and calls** (owner: "check the police career missions, they are broken, and refine
  them; also the dispatches: the UI and the player experience"; done from Claude Duet, no browser there: logic checked by a
  node harness importing src/sim/cop.js with stubs, not a play run). src/sim/cop.js copCrime: a shot fired (2) and a car rammed
  (8) are reported at HIS position, so shooting at suspects from more than 7 m counted as misconduct: ~4 shots and he went
  rogue, the colleagues and the anti-gang team turned on him (c2, c4, c5 and armed calls broke). Now `armedScene`: no
  misconduct for 2 / 8 in a police case (env `onCase`: story.cur with story.which 'police') or within 80 m of a suspect still
  free on a call's scene. `outOf`: a suspect booked, down or escaped is counted on the call (`C.out[tag]`) and taken off
  `C.sus`, so a reused body slot neither drops nor doubles him (a two-suspect call with the first booked and the second gone
  used to fail; both booked paid half); `C.all` is the scene's count for the pay. An offered call ends when a case begins.
  Arrest on a suspect with hands up / down cuffs and books in one order (`c_handsFirst` otherwise); every order bumps cop.ver.
  missions.js: a 'backup' officer down (the anti-gang team, the backup) no longer fails a case (`friendDown`). main.js: a tap
  of the wheel's button (no pointing) with a call offered takes it; the toast names the bound button (cl_take `%b`).
  play.js call card: a case's own title (it read "undefined": no ck_case), the distance and the seconds left while offered,
  "1 / 2 arrested" on a two-suspect scene; larger text for the TV (.pcall 34vh wide, 1.7 / 2.6 / 1.9vh; wheel labels 1.6vh).
  phone.js Dispatch: a "Dispatch call" section (Take the call / Decline while offered, else the way on the GPS), repainted on
  cop.ver. Strings cl_take, cl_bk, cr_callHead, cr_decline in 4 languages.
- **0.47.0 the code review's fixes** (owner 2026-12-11: "go full to check my game code for bugs and improvement
  opportunities", then "Fix everything"; done from Claude Duet with no browser: checked by esbuild, eslint no-undef, node
  harnesses importing src/ with stubs, not a play run). The review: Claude Doc "Tanger City 0.46.4 code review".
  **Code hidden after a `//`** (5 lines, the worst bug class): main.js respawn (the hospital / bail fee was never taken),
  soundFrame (rain and wind silent since 0.46.0), police.js stepCar (police never rammed at 3 stars and up), ryde.js
  rydeOrder (the pick-up spot), fight.js knockDown (fell the wrong way and slid). **Rule: never write code after a
  trailing `//` comment on the same line.** cop.js: `me()` (his car's place while driving, everywhere player.x was used),
  a call ends after 60 s more than 400 m from the scene and every suspect, `letgo` order (CMDS[8], from 6 m, a clean or
  cooperative suspect; `C.out[tag][4]`; half XP, no pay with nobody booked), `copRespawn()` (respawn: rogue hunt over with
  no XP taken, the call ends next step), copCrime takes the victim: `crime(x, z, type, victim)` (combat.js, fight.js pass
  it); force is excused only on a suspect still free. New Game / career switch: save.js clearSave calls gigsReset,
  romanceReset, viceReset, jobsReset, ringReset; main.js `endActivities()` (gig, job, ride, date, vice, fight) in newGame
  and switchCareer, `clkPrev` reset (no extra day). Respawn ends the gig, job, date and fight (`fightReset` also on getting
  in and in cutscenes). Phone: Agenda `runRows` (Cancel this job / gig / the date / Nadia's job), Salma's and Nadia's
  threads too; objectives as text (was [object Object]); D-pad mirrored in Arabic; Dispatch / gigs repaint only what
  changed. Exploits: jobs.js sellCar and the steal gig refuse drive.own; shops.js `trySleep()` once per 20 game hours.
  main.js onInput: camMode 6 / 7 arrows only steer (no preset / time change), the boat's Back opens the menu; screens
  (talk, wardrobe, safe, lock, map) take their buttons first; bigmap's B handled once; held arrows cleared on pause;
  quitSave saves the phone; autosave only on foot or in a car; `webglcontextlost` / restored (save, stop, reload);
  update and render in try/catch (reported once). Physics: drive.js recover() keeps own, patrol, model, tracker,
  upgrades, paint (was enterCar); auto-right after 2 s on the roof / side (drive.stuckT); vehicle.js no air gravity / air
  control while the body lies on the ground, corners averaged (it rocked without end); constructor declares
  bodyHit / bodyGap / trackQ_*, spinAngle wraps at 4 pi branchless (bike.js too); agents.js the literal declares every
  later field; Tesla autopilot brakes to a stop at arrival and for left / police cars; wreck.js HGT[13] Tesla; nav.js
  retries a missing route every 2 s; ragdoll rag.n, secondary() step; boat.js one swell clock; player.js NaN guard.
  Render: shaders.js hashes and u_time highp (16-bit mediump TV), rain.js clouds wrap at 10; world.js fetchTile checks
  r.ok, startTileSafe with back-off, half-built tile meshes freed, updateDetail's upload budgeted; gl.js one index
  scratch; fx.js initSpot and markers init at load; people.js crowd capped at MAXP, a reused seated person reset.
  Audio: decoded music freed (the new and the fading track only), failed loads retried after 30 s, context resumed on
  input. CSS: --ui defined, TV safe margins, couch sizes (police HUD, phone 2.2vh, mini-games by canvas height), opacity
  / transform animations. Arabic: copEnv.street reads nameAr, gigs' streets and MARKS2 (`fx_marks2`), the wheel's hint.
  Smaller: setWanted never lowers the stars, missions fail only on their own friends, the arrest step with a full pool,
  wuAdd unread count, the tow (driving it, not saved), radio page selection, police wheel D-pad, Controls labels, boats
  lit at night (`L` shadowed), heli leaving, photos / talk.log / USB freed, ambience retry, safe's 3rd miss, retries
  backed off (romance, depots), focus saves batched, stamp.mjs stamps every own file (and not `url(#id)`),
  assets/LICENSES/earcut.txt. New texts in src/i18n-fix.js (FIXTXT, `fx_` keys, 4 languages). Left for later: back-face
  culling, 16-bit indices, a lighting UBO, 4-byte normals, splitting stepTile's step 0, a full shader warm-up, music by
  `<audio>`, splitting fight.js into the COMBAT.md files. Needs a run on the TV.
- **0.48.0 the menus on one layout** (owner 2026-12-11, proposal approved: DESIGN.md "The menus"): every menu (pause, Settings and
  its pages, Developer tools, shops / workshops / garages / the station, the title) = the list left, the big panel right; under a
  row's name only its current value; a row's choices in the panel (OK into it, OK sets, B leaves; ◀ ▶ change at once, never buy in
  shops); resets ask a second OK in 4 s. Rows are data (`build(screen)` in src/ui/menu.js, kinds opt / lvl / cyc / sub / act / bind
  / grp); Settings > **Game & content** (Season, hints, blood, age, mature); Developer tools in sections; workshops / garages / dealers
  in categories (`shopMenu` in shops.js, the C3's roof colour picked `ac0..ac7`); the station's five rows (`station.sec` gone);
  clashing names renamed (`src/i18n-menu.js`). Tests on the PC's chip by default now (`PWCHROME`, `ANGLE`, default d3d11):
  **`tests/menus.mjs`** (41 checks, remote keys only, en + ar), look / controls / audio / hud / season / life / weather / garagebay updated.
- **0.50.0 the radio remembers the last ride** (owner 2026-12-11: "every time I go inside a car it starts music, it must remember my
  last ride ... keep the same one stopped, and when I press the button it should continue"). The phone's Music app and the car radio were
  already one player (`MyPC.music`, `src/audio/radio.js`); the bug was the `radio.resume` flag: it stayed set when music was started on
  foot / from the phone after a car had paused it, so a later ride started music, and re-entry tuned the station again (new track). Now
  `radioCarIn` clears the flag every time and, if it was set (or Auto-play), continues with `MyPC.music.play()` (same track; `playLast`
  only when the player has nothing); `radioCarOut` pauses only music the car started (phone music goes on on foot, as before) and sets
  the flag only then; any stop clears it; `follow()` keeps `src / lastList / lastStation` on what the player has, stopped or not (the
  offer line names it); saved as `rs` in `MyPC.save('radio')` (v 1, additive: old saves read as 0; `closeRadio` sets it if playing so a
  quit mid-music continues on the next ride). Every vehicle with the radio goes through the one `inCar` edge in main.js (stolen /
  police / patrol cars too; boats and aircraft have no radio). Dev: `SK.openAppId`. Check: `tests/radio.mjs` section 4 (needs the newer SDK
  `_ref/g/sdk`: the old one lacks `MyPC.back`).
- **0.88.0 Act 3, part three: "The ship"** (missions m42-m47, two endings; the story is complete). **The new steps live in `src/sim/steps3.js`** (list at its top), later steps of an ending in the mission's `alt[id]`
  (`choice` sets `story.alt`), `ending` -> `game.ending` ('leave' / 'stay', saved as `end`), the last mission can be started again without pay. **Places that exist only while a mission needs them**: `putSet(name, on)` in
  `src/world/sets.js`, the ship by `shipStep` in main.js. `src/sim/men.js` = his two men after "Stay" (WhatUp > Your men). **`terrain()` in world.js lays one stretch of the bay flat**: the height data had an island there that nobody could see
  (since 0.2.0), boats stopped before it. `chaseBoat` (boat.js; the coast guard too) goes round land instead of against it. **New boat places: `tests/sea-ways.mjs`** (each has a way by water from the ship). Tests: `tests/missions.mjs` (`ONLY=42,43,44,45,46,47`, `CHOICE=stay`),
  `tests/men.mjs`, `tests/yard.mjs`, `tests/ship.mjs`. **Skipping a scene (OK) sets `story.skip`: a timed step inside a scene that is not in `SKIP` (a `card`) runs on by itself**: it was started again every step and the ending hung.
  The bot always presses OK in scenes: let a probe watch each scene to its end as well. `actor` [6th] 'here' = exactly there (a quay), not the nearest pavement; one who is still on a boat is taken off it first (two of the same name: the camera followed the wrong one). **Stepping off a boat** (`leaveBoat`) first asks the moorings (`alongside` in boat.js): `landNear` only knows quays by a street, and he landed in the water at the end of m44,
  m46 and m47; a mission's last `sail` stops within 14 m. In a scene at sea the boat lies still, or sails on by itself (`look` [6th] = its speed). He sits at the wheel now (the clip `drive`; `HELM` = his feet, the wheel in world/boat.js is where that clip's hands are: move both together). A set with `gf` has its lights drawn from any distance (they end at 240 m). **Guards**: they see 16 m, 11 in the sea fog; as he comes up the ladder one whose round brought him near begins it again at the far end (`roundsBack`);
  a guard at a door needs a round long enough to get past behind his back. `PART=sneak tests/ship.mjs` walks it with the stick: a bot that puts him on each place cannot see that a sneak is impossible.
- **0.87.1 the Xbox's first real run: known at last, and the controls direct** (owner 2026-12-25: "it doesn't recognise the xbox ... 60 fps on ultra, but I feel like it is delayed"; DESIGN.md 10c). **Edge on his Xbox does not say so** (no "Xbox" in its name, no
  `gamepadInputEmulation`): My PC build 222 asks him and sends `device.kind` 'xbox'; the Console level is offered on every 'pc' (`conAllowed`); an Xbox without settings of its own takes the ones it had as a PC. **Delay**: on a 60 Hz screen (not on a TV) a frame runs whole steps and draws the newest one (`src/engine/pace.js`, `PACE.snap`: `lerpApply` then
  has nothing to do; going into it must be gradual: dropping the leftover at once moved him two steps in one frame, `tests/moves.mjs PART=hero` caught it; rules: `PART=rules tests/device.mjs`); `src/engine/gputune.js` = frames that may wait on the chip (PC / Xbox from 3, one more only where it gives more frames a second; 6 elsewhere; reports carry `gpuLim`, `even`); start / stop / turn on foot twice as quick; `p.camO`: the camera's eye goes round him with the stick at once, only his moving is eased. **Whoever changes the frame loop, the foot camera or his acceleration runs
  `tests/latency.mjs`** (`PART=queue|feel|limits|trace`, `GFX=`, `RES=` index in `RES_W` or a Console width, `GAMEJS=` another build): it has limits. A quicker start changes how far he gets in the first second: tests that walk him by time.
- **0.87.0 Act 3, part two: "Friends"** (missions m38-m41 in `act3.json`; the ship for part three). **New steps and options** (list at the top of missions.js): `crew` (his people ride along: `broRide`, `rideUp` in seats.js), `burn` (petrol bombs on marked vehicles), `rounds` (several places
  in any order, drawn on the map; nobody takes anything while an officer looks on), `flee` for a car, 'here' for `guards` / `sneak` (exactly there: a yard, a deck, not the nearest pavement), a health floor for `chase` (then it goes on when he is within 45 m of the point), `ally` with weapon -1 (keeps by him, does not fight), `hush [1,1]`.
  **A story car's record carries its speed now** (`c.v` in `npcMove`): ramming one from behind cost him as much as a wall at his whole speed, in every chase since Act 1. A car nearly burnt out is given 35 % when the chase ends. `afoot`: he stops and gets out by himself, so that whoever talks to him in the scene sees him. A prisoner (`meek` and `hold`) is nobody's target. In a cut scene nothing hurts him (`game.scene`: a car burning beside him killed him in the middle of one) and the phone's banners wait (`noteQuiet`). **A seated person is 1.36 m x size from the seat to the crown: a car's roof is lower** (`ROOF` in seats.js: riders are drawn at 0.9 and sunk to
  7 cm under it). **The western roads are one network with the city now**: `inLand` in city-common.mjs dropped every point between two land rectangles, so the mountain and the airport were islands no route reached; whole city rebuilt (445 files). `src/world/ship.js` = the *Amal*, one own chunk with lots (`putShip(on)`, `SPOT`, `toWorld`): a model for any temporary set.
  Tests: `tests/ship.mjs` (`PART=sea|walk|fight|load`), `tests/missions.mjs` (`ONLY=38,39,40,41`).
- **0.86.0 Act 3, part one: "Hunted"** (owner 2026-12-25: "Build Act 3"; `docs/ACT3_OUTLINE.md`: three releases, one a part). Missions m34-m37 in `assets/missions/act3.json` + `act3.<lang>.json`; Act 2's helper is **Anouar** now (he was a second Hamza; saves:
  `memLoad`, `wuLoad` move the id). **New steps** (list at the top of missions.js): `ally` (`makeBro` in agents.js: his own weapon, follows or holds a place, faints for `DOWN_T` and gets up unless vital), `waves` (`waves` / `waveMan`: crews against a place or a person, by `walkRoute`,
  pressing on to the door between their shots: `A.adv`), `block` (`BLOCKS` in world.js: the traffic waits; a car is always seen), `calm`, `hush` (`heat.hush`: no police, no crimes counted), `arms` (`arms.tied`), `drone` (`rcShop.lend`: the drone in the boot of the mission's car), `watch` [7th] how near he may come himself,
  `kill` [3rd] whose health the bar shows, `flee` 'in' (by the small streets too), `card` tod 3 = dawn. **Drivers stop for people who fight in the street** (`world.men`, `pedGap`): a car pushed an officer or a crew along in front of it, everywhere, for as long as the game exists. The marker's beam is off in cut scenes
  (`fx.cine`). **A story car's end point must lie on its own side of an avenue**: on the other one it drove kilometres on (`tail`). A subtitle in a cut scene fits two lines: about 95 letters. Tests: `tests/missions.mjs` (`ONLY=34,35,36,37`, knows `waves` and `watch` with the drone), `tests/mission-spots.mjs`.
- **0.85.0 the city's gaps closed, old tests looked into** (owner 2026-12-24: "Start the list"). **Tests**: `phone`, `career`, `weather`, `club`, `c3colors`, `devspawn`, `droneshop`, `spy`, `aim`, `moves`, `traffic`, `missions` were out
  of date, not the game (`suspension` passes as it was; `clothes-shop` could not start on Windows). **Four real bugs came out of it**: `gigs`: 139 of 1,200 pick-ups and drop-offs stood on the asphalt (`streetPoint`, `sideOf` in gigs.js: never on a road, on his
  side of it when he is on foot); `wanted`: the police went to a chance point of the search circle, not to where the call came from (`c.told` in police.js: the following car drives to the reported place first), and half of the city's streets lie over 75 m from one they drive on, where no crew ever got out (now up to 150 m: `c.end`, `c.gd`, then on foot along the streets, `c.way`, `onWay` in agents.js; `walkReady()` makes the walking map behind the loading screen: made at the first route asked for, it stopped play for a third of a second on a PC); `social`: greetings in
  the street needed two people to look round in the same instant (`socialStep` in talk.js: the partner may be up to 5 s from its next look, and everybody looks every 1 to 2.5 s); `talk`: only its own set-up (a witness called the police in the middle of it).
  **Traffic**: `src/world/streets.js` (`cutAtJoins`, `connect`, `leadOn`) makes the traffic's network at load: a street that a busy small one meets in its middle is cut there, and an end that leads nowhere is shut (`road.on`), so
  `lively()` may name any street; Rue Portugal and Rue de la Kasbah have cars now. **Islands**: the builder lays every roundabout's middle as one lawn inside its kerb (`ISLES` in build-city.mjs -> `isles` in index.json), `places/isles.js`
  plants the beds and draws the fountains (the third number of an island is the room there really is round its middle, read from the finished tiles: `tools/lib/isle-room.mjs`); a fountain needs level ground: `BASINS` in `isles-line.js`, read by both. A `post` (`pushPosts`) stops the street's people, not him: what he must not walk through is a lot (`isleLots`). **The caves' second hall**: `cave-line.js` (`HALL`), `caves.js` `bore()`; the solid walls (`real-cape.mjs`) and the drawn rock both stand
  a little inside the floor's edge: move one and move the other. From the terrace the second hall shows as a low outcrop (`mound()`; `lift` for the first); **the ground casts no shadow, so a room under it needs its own closed shell of stones, or the sun shines in**. The map's coastline cut through the first hall (no floor, no solid wall there, also in 0.84.0): a place's `shore` in real-places adds land (`SHORE` in build-city.mjs). **Low streets**: `lifted()` raises the two stretches the height data puts at sea level (La Corniche's west, the avenue past Malabata). `HILL` = the green hillside under the Marchan.
  **A trial build of some tiles**: `CITY=<copy of assets/city> node tools/build-city.mjs --box "x0,z0,x1,z1;..."`. After every whole build, besides the others: `tests/lead-on.mjs`, `tests/isles.mjs`, `tests/cave-floor.mjs` (node, 3 s each; the last: both halls' floor whole, solid rock on every side. He has no step limit: where a solid wall is missing beside a pit he is lifted to the ground over it). Browser: `GROUP=isles|caves tests/real-places.mjs`. Pictures with `?nodesync` (`look`, `real-places`): one photo in twelve of the low-latency canvas is a half-drawn frame.
- **0.84.0 the Atlantic side and the Grand Stade** (step 8, group 6 of `docs/XBOX_TV_PLAN.md`): Cap Spartel, the Caves of Hercules, Achakar, Parc Perdicaris, the stadium. The land: `WEST_RECTS` / `WILD_RECTS` in
  `tools/lib/city-common.mjs` (`wildAt` = the open country: only known houses, the ground at its true height, no made-up blocks), `BOX_WEST` 30 and `BOX_NORTH` 2 (tile seeds keep the old numbers), `I.wild` in index.json
  -> `rural()` in world.js (few people, `WILD_N` cars, no taxis). Places: `tools/lib/real-cape.mjs`, `src/world/places/{cape,caves,achakar,perdicaris,stade}.js`, `camel.js`; `cave-line.js` / `stade-line.js` = shapes the
  builder and the game both read. **A tree's radius says what it is** (`tree()` in props.js): under 1.4 m scrub (no trunk, no collision, never thinned), over 4 m a tree of the woods. In the open country world.js draws the ground
  in patches (`wildTri`), the sea walls as cliffs (`cliff`), and the builder lays banks above the beaches (`bankY`). **A long building's near shape** is chosen by the edge of its box, not its chunk's middle (`chunkFar`, `VISN` in main.js).
  **In the open country everything that is land is drawn, so what is not drawn is the sea** (`fieldAt` / `fieldIn` in world.js): elsewhere the coarse terrain (points 80 m apart) decides, and at a steep coast it laid squares of earth over
  the water and left the waterline open. Its chunks (`out`) are drawn as far as their tiles are loaded, not only to `G.base`: a loaded tile hides its far hills, and on a mountainside the rest was an open strip. Console: only the
  sea's own height mirrors (`SSR_FS` in post.js: a flat beach lies 8 cm over it).
  **`heightAt` is the nearest street's height, `footAt` / `groundV` the ground as drawn**: in the cave's hall the street lies 6 m overhead, on Achakar beach 14 m. The cameras, cars, thrown bodies and fires took the street's: the
  camera flew up to the road and a car on the sand was put back on it. **Whatever stands, lies or looks somewhere takes `footAt`; `heightAt` only for something on a street.** A car from the save has `lay: 1` until its tile is there
  (`settleCars`). Test: `tests/low-ground.mjs`.
  A solid wall that another file draws has look `v: 86` (draws nothing). Tests: `GROUP=spartel|caves|achakar|perdicaris|stade`; `tests/things.mjs` (node, 3 s: nothing that stands on a place stands in a house) after every city build.
- **0.83.0 the rest of Tangier on its real outlines** (step 9 of `docs/XBOX_TV_PLAN.md`): `tools/lib/real-rest.mjs` (`FILLS` = a district's colours, windows, floors; every mosque: landmarks 75, 76; an
  outline drawn round a group of mapped houses is left out; one that holds a whole row of houses is cut into them: `parcels.mjs`, `MOST` = a quarter's biggest house), `restBlock` in build-city.mjs (a grid + windows of 96 m: the countryside is one block of thousands of houses). It is the default;
  `REST=0` builds as before. `tools/lib/median.mjs` = the planted middle strips (ground kind `verge`). **After every whole build: `node tools/city-names.mjs`** (names.json: each name on a real
  street front in a free spot; `--list` prints those left out), then `node tests/city-houses.mjs`, then `node tools/build-pvs.mjs`. Roofs: `ROOFS` in facade.js; a simple house's roof carries `extra` 9 and `DEPTH_VS` lowers it, or the real one inside the parapet lies in its shadow. A chunk is drawn by the real reach of its buildings (`vr`, `wide`). Far shapes: `CLOSE` in build-city.mjs. Test: `GROUP=avenues` of real-places. A house with a known shop: `hasShop` / `signOver` in sheets.js.
  `BLOCKS=<file>` must be a fresh file when the streets change. **Never edit build-city.mjs or tools/lib/* while a build runs** (its workers read them again for the tiles).
- **0.82.0 the seafront, the Marchan, Iberia, Malabata, Casabarata and Bni Makada as in real life** (step 8, item 3, groups 3-5 of `docs/XBOX_TV_PLAN.md`): `tools/lib/real-seafront.mjs`,
  `real-marchan.mjs`, `real-east.mjs`; `places/gare.js`, `port.js`, `marina.js`, `corniche.js`, `marchan.js`, `iberia.js`, `malabata.js`, `suburbs.js`, `mosques.js` (a mosque and a minaret for any
  place); landmark numbers 50-58, 60-66, 70, 74-76. The market's stalls: `souk-rows.js`. **`slopes` / `ramps` lay the ground where the old height data is wrong** (quays, steps,
  terraces: the first match wins; `steps: n`; `open: true` = the open ground too, not only the streets). `aprons` = ground kind 14 (worn asphalt; a new kind also needs its entry in `GROUND` of world.js, `GK` of
  build-city.mjs and `risersOf` of shore.js, or a gap shows the sea). `hills: true` (everywhere since step 9): `hillY` = the ground between streets of different heights is a slope, not a cliff; `groundV` then takes the ground
  as drawn. `more` in facade.js / realfront.js = the floors seen from below. A shape both the builder and the game need is a small file of its own (`hafa-line.js`, `ramparts-line.js`). Boats: `src/world/moored.js` draws them,
  `tools/marina-boats.mjs` lays them along the map's pontoons (`marina-boats.js`; run it again after the pontoons change). **Curtain glass**: winwall code 255 in `TEX_FS`, `v_mat.w > 1.5` in `GLASS_FS`.
  A route holds 2048 points (512 stopped 1.3 km short). A fuel pump inside a house moves out to its street when its tile is built (`updateShopFronts`, `S.moved`). Triangles there: Detailed 94k on average, Light 47k.
  **Buildings are found by their real reach**: a lot belongs to the chunk of its middle, so half of every house on a chunk's border was "open" to `insideLot`, the line of sight saw through it, and the ends of six long
  buildings (Marjane, the port) could be walked and driven through. A chunk has the box of its buildings (`lx0..lz1`, `setReach`), `WIDE` = chunks with one reaching past their neighbours: **new code that looks for
  buildings tests that box, never the distance to `ch.cx / cz`**. `sightBlocked` crosses the walls exactly (`tests/sight.mjs`). A petrol bomb breaks on a wall (it flew through: its step was too short for `sightBlocked`).
  **Missing pieces of street**: where the map leaves 4 to 20 m between two junctions of one crossing with nothing in between (a roundabout's gap, the port's gate: 80 places) a car stood for ever and the queue behind it:
  `tools/lib/links.mjs` closes them as streets of their own (ids from 200000000, after all the others: no street changes its number); `tests/dead-ends.mjs` (node, 1 s) counts what is left.
  **The clubs, cafés, fight halls, shops ... stand on fixed spots** (`src/sim/spots.js`): they were spread at every start by the bytes of each tile, so a change of the map moved them (28 of 115 in this one, 62 in step 9: a café
  he owns by kilometres). `tests/spots-fixed.mjs` (node, 3 s): each has a wall for its door; run it after every city build.
  **"Do I know this place?"** (Developer tools; `src/ui/know.js`, `src/i18n-know.js`): 20 streets by chance, every name off the screen; he answers, sees the name and says if that was it; the score at the end = the step's "done when" (16 of 20), sent as `know`. Tests: `tests/know.mjs`,
  `GROUP=gare|port|marina|marchan|iberia|malabata|casabarata|makada|rabat node tests/real-places.mjs`, `tests/city-houses.mjs` (node, every tile: houses in streets, doubled, on roundabouts).
  **`tests/mission-spots.mjs`** (node, 4 s): every mission place on the map as built (a marker reachable on foot, nobody in a house or the sea, boats afloat). `tests/missions.mjs` puts him on each place, so it cannot see it: six
  missions (m21-m24, m26, m27) could not be started since 0.17.0. **After every city build: `city-names`, `city-houses`, `build-pvs`, `spots-fixed`, `mission-spots`.**
- **0.81.0 the medina and the Kasbah as in real life** (step 8, item 3, group 2 of `docs/XBOX_TV_PLAN.md`): the ramparts with their gates, the Kasbah square (palace, museum, octagonal minaret, Chateau York), Place du
  Tabor, the Petit Socco, Rue Siaghine, Rue de la Marine with the Grand Mosque, the Spanish church's tower, the Hotel Continental. `places/ramparts.js`, `kasbah.js`, `medina.js`; landmark numbers 30-38, 40-46.
  **The walls are lines**: `src/world/places/ramparts-line.js` (stretches + gates), read by the builder and by the game: their lots are made while a tile loads (`LAID` / `laidAt` in world.js, `laid` in index.json).
  `tools/lib/real-places.mjs`: `keep: true` (the made-up houses stay, cut to the room the real ones leave: the open data has hardly an outline in the old town), `walks` (lanes kept open), `ramps` + `open`,
  `slopes` with `steps`, `pontoons`. **The builder is deterministic now** (a block's houses in the blocks' order): two builds give the same files byte for byte. A second build with `LOTS=<file>` ~17 s.
  Test: `GROUP=medina node tests/real-places.mjs` (+ no wall or gate pier stands in a lane).
- **0.80.0 the centre as in real life** (step 8, item 3, group 1 of `docs/XBOX_TV_PLAN.md`; owner 2026-12-23: "Ok go for the rest do all steps needed": one release a group, then step 9, without asking):
  Place de France, the terrace with the cannons, Boulevard Pasteur, Gran Teatro Cervantes, Boulevard Mohammed V, Place des Nations, the French church. **One file per place** `src/world/places/<id>.js`
  (landmarks `draw: { number: fn }`, signs, `things`, `lamp(x, z)`, `lively`, a `chunk` hook), registered in `PLACES` of `landmarks.js`; shared pieces in **`src/world/placekit.js`**; `sheets.js` = one sheet a place.
  Landmark numbers in use: 1-14, 20-22. `tools/lib/real-places.mjs`: `auto: true` (every other known outline: OpenStreetMap's, then Microsoft's), `fill` (what a house nobody has a photo of looks like:
  `fillLook`; looks read off photos have `v` >= 1024), `clear` (open ground, cut out of every house nobody chose: a fuel station's forecourt too), `paved`, `lawns`, `level`, `bare` (no street trees), `walls()`,
  `round()`. Builder: `BLOCKS=<file> LOTS=<file> node tools/build-city.mjs --places --workers 3` (first ~70 s, then ~11 s), then `node tools/build-pvs.mjs --workers 3`. A painted shutter is ribbed metal, not brown
  planks (`shutLayer`: the plank texture is brown whatever the colour). `L.stone` is dark brown: pale stone = `L.plaster` / `L.curb`. Four kinds of shop window in `GLASS_FS`. A picture taken from inside a
  building shows beams in the air: move the camera. Triangles there: Detailed 135k on average (0.79.0: 149k), Light 54k. Test: `tests/real-places.mjs` (`GROUP=`, `PART=solid|traffic|tris|pics`): it names a free
  spot for everything that stands wrong; add a group there for each new one.
- **0.79.0 the Grand Socco as in real life** (step 8 of `docs/XBOX_TV_PLAN.md`, item 2: the trial; owner: "make the tangier city similar to real life, that I just drive in a place I
  should recognise it", "Use real names"; **the other places start when he says this one is right**). A place = `tools/lib/real-places.mjs` (region, cobbles, landmarks by points, real
  houses by their number in the open outlines with floors / colours / windows read off photos) -> `node tools/build-city.mjs --places --workers 3` (only its tiles, ~30 s; `BLOCKS=<file>`
  keeps the cut blocks) -> `node tools/build-pvs.mjs` (~4 min). Lots of district 15 (`REAL`): the 32-bit seed is the look (`src/world/real.js`); drawn by `realfront.js` (houses) and `landmarks.js`
  (mosque, Cinema Rif, fountain, Bab Al Fahs, Mendoubia, church; `THINGS` = palms, lanterns, flags ... with the chunk; the gate's piers are lots pushed at run time: no block holds them).
  `sheets.js` = its painted panels and signs: one 1024² canvas, one draw, red of the vertex colour = how much it shines at night (`SIGN_FS`); painted behind the loading screen (`sheetBusy`),
  given back beyond 620 m. Ground kinds 11 (cobbled street, no paint) and 12 (pale paving; its small steps are closed too, `risersOf`). **Traffic**: OSM calls these streets small (cls 5),
  so no car ever drove there: `lively()` names the busy ones -> `road.busy` (in `C.drive`, `placeCar`, `chooseNext`). **A street added there must lead on at both ends** (two unnamed stubs
  at Place de France held a car, and the ring behind it, 45 s). `tube()` has open ends: `cap`. `outOfWall()` (main.js): an old save now inside a new building starts on the nearest street. Real names only from photos or OpenStreetMap; such a place is scenery, never part of the crime story. Triangles there: as
  before (Detailed 118k on average, was 125k). Test: `tests/grand-socco.mjs`.
- **0.78.1**: Console at night: lamps burnt car paint, trees and the wet road out to white (seen only once Ultra and Console were put side by side at the wheel in the rain). `FINAL_FS`
  in post.js: the lamps' sum has a knee, bright colours take less (`al / (1 + max * 2.6)`, one factor for the three colours: cut each alone and blue turns aqua). **After a change of the light:
  Ultra and Console side by side, on foot and at the wheel, dry and in the rain, day, sunset and night.**
- **0.78.0 the Console graphics level** (step 6 of `docs/XBOX_TV_PLAN.md`; owner: "one more graphics preset, console, for my Xbox One X"; **not seen on a real Xbox yet**). Preset 3
  (`fx: 1`; **Custom is 4 now**), offered by `conAllowed(tier, kind)`: an Xbox, or a PC of tier 'high'. `derive` -> `G.con`; what is drawn follows **`DIAG.hdr`** (the level's
  programs in use), not `G.con`: a change in the menu sets `CONP.want` and `conSwitch()` runs behind the loading screen once the menu is closed. **Two sets of
  programs**, `PH` (compiled with `HDR`) and `PO`, each made when first needed, side by side (`programsTogether` in gl.js); on a TV or phone `programs()` runs as before and
  nothing of the level is made (`tests/console.mjs` checks it). `renderCon(G)` = `render(G)` into `post.fb`, then the passes: exact faces from depth, contact shadows, reflections (wet ground,
  sea), lamps (`conLamps`, `LAMPS`, `CONP.lamp`), glow, light shafts, depth of field (`cine.on`) or motion blur, the last pass. Things that shine by themselves take no lamp light.
  Texture units 8-13 = its passes, 14 = the far sun shadow (`farShadow`), 15 = the movers' (`moverShadow`). Its daylight = `LUP` / `conLight(on)`, put back after the frame. Trees: `leaves.k`
  (`reloadTiles` on a change). **Its size**: `src/engine/conlevel.js` `LADDER` (size, samples, without the dear effects), `conAdapt` each second, the held step saved in `conr`, the start
  taken from the bench (`conb`) of the same chip. A chip that refuses: `CONP.off`, reported, the ordinary picture. **`picSize()`** = the picture's size everywhere (never `RES[resIdx]`).
  Dev: `gfx=4` / `5` (Console 30 / 60), `SK.con(on)`, `SK.CONL`, `SK.conMade()`. Reports carry the kind of device as `dev` (`kind` = measure / play / bug hid it). Test: `tests/console.mjs` (`PART=rules|xbox|night|refused|tv`).
  **Tests:** `look` and `shaderfall` draw on the graphics chip by default now (84 older ones still ask for the processor: give them the chip); a `PART` a test does not know runs nothing and still says
  "all passed": count the `ok` lines. Timing two builds: also time one against itself (it differs by up to 30 % on his PC).
- **0.77.0 the console bench** (step 6 of `docs/XBOX_TV_PLAN.md`, first part; **the owner is to run Measure & send on the Xbox One X**). `src/engine/post.js` = the
  Console level's picture (the city into a 16-bit picture of its own, contact shadows, reflections, glow, light shafts, edges, the film curve last), `src/engine/conbench.js` = its bench:
  1080p, 1440p, 4K, each pass alone, timed by drawing many times and reading one pixel back. It runs at the end of Measure & send on `devKind` 'xbox' (after 6 runs of its own, `BENCH_XB`) and on
  a PC of tier 'high' (`conWanted`); the report has it as `con`. Before each step it is saved (`MyPC.save('conb')`, `at` = the step): a run the console killed comes with the next report
  (`conLeft`) and that step is not tried again. **None of it exists on a TV or phone**: no shader compiled, no picture made before `postOpen`. `defs.extra` in gl.js = what programs made from
  now on are defined with; `HDR` in `tonemap()` keeps the light whole (`hdrSet`, `renderCon` in main.js: dev only until the level is there, `SK.con(true)`). **Never name a file `con.*`** (a
  device name on Windows: it is written to nowhere). Test: `tests/conbench.mjs` (as an Xbox, after a run cut short, as a TV).
- **0.76.0 graphics for every device** (step 5 of `docs/XBOX_TV_PLAN.md`). (1) **Side and back walls' windows are drawn per pixel** (`wallWindows` in
  `TEX_FS`, material `K.winwall`; `winwall()` in facade.js gives the wall its bays, floors and a code: shutter and frame colours + a seed). `TEX_FS` is
  two programs now: **`WALL`** (windows) and **`GND`** (asphalt, the shore), so neither pays for the other's code; `V74` still draws the old look for Measure & send. (2) Doors, roller
  shutters and shop goods: `frontDoor`, `rolling` in facade.js, `GLASS_FS`. (3) **Walls end exactly at their corner** (`cornerStrip`): a piece run past its corner is a
  fin on the neighbour's wall = the dotted light lines. (4) **`src/world/shore.js`**, run while a tile loads: `shoreOf` = the sand's slope into the water (ground kind 9),
  rocks at lawns (kind 10), foam strips (`CUT_FS` type 4), a fan of sand round a quay's corner; `risersOf` = the missing upright faces between two pieces of ground of different height.
  The wet sand's film is coloured by the same sum as the sea (`seaDepth` in `TONE`, `shoreSand`): **change the sea's colour in both**, and the film is mixed in after `finish` as the screen blends the sea. The sand has a 5 cm step at the
  still-water line: the sea is one quad 18 km wide, a chip's few mm of depth error moved its edge 20 cm on a flat slope (a blue band). The clear colour is the sea's depth
  (`clearSea`), because the sky is drawn after the sea. **`openSea` = deeper than `WADE` (1.05 m)**: he wades, then swims; boats need deep water: a new mooring is checked by
  `tests/shore.mjs`. `groundV` off the shore = the sea's floor (a car used to drive on the water at the street's height): it sinks, `recover` puts it back. The slopes reach over their
  tile's border: `shoreAdd` / `shoreAt` keep them for the whole map. Tests: `tests/shore.mjs` (node, every tile), `tests/beach.mjs` (wade, swim, a car in the sea).
- **0.75.0 speed** (step 4 of `docs/XBOX_TV_PLAN.md`; **not yet measured on the TV**: the owner runs Measure & send, which now has the same street drawn as 0.74
  right after the new way: runs `v74`, `drawAs74(on)` in main.js, `P74` compiled only then). On his PC at 1920 wide 16.3 -> 13.4 ms of the chip; at 960 wide
  the same within noise. (1) **Faces turned away are not drawn** (`cullSet(bit)`, `DIAG.cull`: 1 walls, 2 plain, 4 glass, 16 people; **not cars**: their smooth
  normals do not always say which side is out: torn edges at Ultra; **not the ground and quays** (`mBase`, after the buildings): their back shows on hillsides
  and across the water): `Builder.tri`
  turns every triangle to face its vertex normal, so **a new shape needs right normals; a thin sheet seen from both sides needs `b.two = true`** round
  its faces (an awning). Cars, weapons, aircraft and boats are drawn both sides. (2) The sun's shadow and the
  relief are read only where the sun reaches (`sunShadow()`, `shadeRead()`, `V74` = the old way). (3) **Every shader is used once behind the loading screen**
  (`warmUp` in gl.js, `warmShaders` in main.js): the first person on screen had cost 266 ms. **A new program is warmed by itself if it is made
  with `program()` before the start.** (4) **Every car record that stands still is made through `standing({...})`** (world.js: one shape in memory; numbers read
  from records of many shapes make garbage). (5) `boxesNear` / `boxStep` (player.js): the cars' places in a table once a step. (6) The city map's land,
  streets' paint, shop signs in small pieces (`landRows`, `cells`, `stepTile`, `updateShopFronts`). (7) People's full shape a little less far (`PPL_L`). Also fixed: a
  slot round every simple tyre, the neighbour's windows showing through walls. Clothes are not baked: measured, only 0.4 ms of 3.2.
  **After a change of what is drawn, compare whole frames both ways in many places and look at every difference** (a percentage alone hid a missing
  breakwater); a browser screenshot can catch a frame half drawn. (The tests that failed in 0.74.0 just the same were looked into in 0.85.0.) `gc` prints NaN seconds here (use `perfchase`). Brought up to date:
  `garage`, `places`, `markers`, and `coop-fight`, `towns`, `view-exit` on Windows.
- **0.74.0 the animations** (step 3 of `docs/XBOX_TV_PLAN.md`; owner: "fix bugs or bad animations"). **Nobody changes pose in one frame any more**:
  `src/world/ease.js` `easeStep` once per drawn frame, after the steps, for the crowd and `crowd.extra`: it finds a clip that does not follow from the
  one before (the clip that showed most is gone, or a one-shot restarted) and fades (0.2 s; blows, shots, jumps 0.06-0.13: `QUICK`). **Set `P.clip` as
  before, never fade by hand.** The street: the clip left is the instance's second clip (`P.ec / ef / e`, `fillCrowd`), on the chip; the hero and mission
  people within 30 m: a snapshot of the whole pose (`SNAPS`, 5) mixed on the CPU, drawn as a live row. Every reader of a pose goes through
  `boneNow(P, bone, out, oo)` in weapons.js. A new person: `dress` clears it (`P.pc = null`); moved over 1.5 m in a frame: no fade.
  **One stride for every speed** (`gaitOf(v, body, scale)` -> `GAIT` [run share, steps a second], people.js): walk + run mixed so that the step is as long
  as the speed needs (true to 2 %), for the hero, the officers and people running off (`stride`: speeding up, slower while turning). The jog clip is no longer
  used to move. `flee` / `alarm` set `P.h` only: `turnTo` turns `P.rh` (7 rad/s). **Guns raised and lowered** (`P.aimK`; the hero's arms to a long gun and
  back: `P.holdK`, `HELD`, `easeFrom`). Getting out: no frame standing outside first; at the door the last step and turn are eased. Test:
  `tests/moves.mjs` (`PART=street|hero|acts|film`, `ONLY=`; dev `SK.EASE.on = false` = without fades). Old tests brought up to date: `fight` (the lab plays at
  most `CATCH` steps a frame: ask for 3 at a time), `cop` and `arrest-scene` (a suspect who gives up needs `sus.act = ''` and `cop.blind`). Failing
  before 0.74.0 too: by their set-up, checked: `wanted` (2 stars on foot, right after the chase), `talk` (the insult after the robbery), `aim` (the jump: X is Kick
  since 0.21.1). Not looked into yet: `talk` (cafe, club), `social` (no greetings in the street), `aim` (the crash speeds, the crosshair colour row). The owner also asked for a "Console" graphics
  level for the Xbox One X: step 6 of the plan, not started.
- **0.73.0 the Xbox** (owner 2026-12-22: "add support of xbox, I'll be running this from the browser of xbox"; step 2 of `docs/XBOX_TV_PLAN.md`; needs My PC
  build 220, vibration 221). `devKind` 'xbox' also from `gamepadInputEmulation` in navigator (Edge on an Xbox only); `PADS.xbox`, `html.xbox` (HUD 5 % inside
  the edges). **View (button 8) acts at the let-go there, only under 0.6 s** (`onButton` -> `button`): held, it is My PC's menu. Never ask the player to hold View or
  Menu. A click of Edge's pointer in play (`H.cursor`, `xboxCursor`) never locks the mouse, it says "hold Menu, Use game controls". `glyph()` = the
  names printed on the pad for every button (LT RT LB RB View Menu, PlayStation too; `btnText()` for texts that name buttons; the Controls picture follows
  `layout()`): write button names in texts the Nintendo way, `btnText` turns them. **Vibration** `src/rumble.js` (`buzz(strong, weak, ms)`, on events only):
  through `MyPC.gamepad.vibrate` (a game cannot read the pads inside My PC), alone in a browser by itself; `feel.fn` in `shake.js`, `feelFrame()`; `ctl.vib`,
  saved as `vb` in 'pad'. **Graphics there**: Detailed at 30 from 1280x720 up to 1920x1080, `src/auto60.js` tries 60 once (`S.a60`). **Every device**: a late
  second within 10 s after a loading no longer locks a picture size out for 5 min (`resLoadT`). Not proven on a real Xbox. Tests: `tests/xbox.mjs`
  (`PART=rules|play|drive`); `controls`, `padmap`, `device` brought up to date. **Run browser tests on the graphics chip, one at a time** (owner: CPU heat, loud fan).
- **0.72.0 the TV's start, settings per device, the lost graphics chip** (owner 2026-12-22: "do a review on its code and fix any bugs ...
  improve its performance for my TV, also add support of xbox"; plan `docs/XBOX_TV_PLAN.md`, step 1). (1) The TV's cap on automatic
  resolution (start 960x540, top 1024x576, 0.45.5) sat only in `applySettings`, so every start ran at 1280x720 until a setting was
  changed: now in `derive(S, G, tier)`, used by both. (2) `MyPC.save` follows the account to every device, so the TV's graphics landed on
  the PC and back: one save per kind of device, `gfxKey(kindOf(ua, inf.device.kind))` in `src/device.js` ('tv' keeps the old `gfx`,
  else `gfx_pc` / `gfx_xbox` / `gfx_phone`, starting from that device's defaults). (3) A lost WebGL context froze the picture with no
  word (`webglcontextrestored` may never come): `src/ui/lost.js` says so and restarts (a page reload, from the save) with lighter
  graphics (`lighter(S)`, one step; first choice in play) or the same; `MyPC.report` tells the owner's Errors page; a loss while loading
  = `MyPC.fail`. Texts: `src/i18n-device.js`. Tests: `tests/device.mjs`; `controls.mjs` / `menus.mjs` brought up to six pages, 27 actions
  and the 0.51.0 mapping (they had failed since 0.59.0); `PART=1|en|ar` / `PART=story|station` runs one part, to run them side by side.
- **0.71.0 under My PC's 4000 files** (owner 2026-12-16: "Every time i open the game it start to update from 0.55.2 to latest
  version"). The TV's USB copy was 0.55.2; v0.70.2 has patches from the last 10 versions only, 0.55.2 -> 0.70.2 changed 2800 files
  (over 300: no file-by-file update), so My PC took the whole zip, 7675 entries, and refused it (`MAX_FILES` 4000, GUIDE section 27):
  the same at every launch. (The game passed 4000 files at 0.48; it only kept updating through patches.) Now **packs** ('SKP1',
  `tools/lib/pack.mjs`, read by `src/engine/pack.js` `packCache`, last few packs kept): the people's and Salma's lines
  (`assets/audio/voice/talk/p/<lang>_<who>_<n>.bin`, 32 lines each in index.json's order, `tpack`; `voice.js talkGet`;
  `.github/workflows/voices.yml` runs `node tools/pack.mjs voices` after voices.py) and the towns' tiles (`assets/towns/<id>/p/<I>_<J>.bin`,
  4 x 4 tiles, index.json `pack`; `world.js tileBytes`; `tools/build-town.mjs` packs at the end, `--index` keeps them). Tangier's own
  tiles (`assets/city/t`) stay loose. 7608 -> 2331 files; every packed file byte-identical to the loose one. **Rule: keep the app under
  3800 files** (`node tests/mypc-files.mjs`); pack new many-file assets. Checks: `tests/mypc-files.mjs`, `tests/towns.mjs`,
  `tests/town-travel.mjs` (towns stream from packs).
- **0.70.2 the radio keeps his pause from car to car** (owner 2026-12-15: "when I enter a car and stop music and go out and ride
  another car it starts music ... if paused it must stay paused"). The 0.50.0 logic only stopped a car from starting music when
  Auto-play radio was off; with it on, every car started the radio even after he paused it. `radio.held` (src/audio/radio.js,
  saved as `hd` in `MyPC.save('radio')`, additive): set by his own pause (car X through `toggle`, the wheel's Off, the phone's
  Pause), cleared by his own play / tune or by any state that plays (My PC's menu, a media key). While held, `radioCarIn` starts
  nothing (Auto-play included) and `radioCarOut` never marks it to resume. Each device keeps its own (nothing in src/net carries
  the radio). Checks: `tests/radio-held.mjs` (node, 21 checks).
- **0.70.1 Play together: fixes from the code review** (owner 2026-12-15: "Fix all 8"). `PROTO` 6. Coach: the host's fare is
  taken at the ask (back on no answer to go, a poor guest, the link closing), `T` gains a 5th field step (0 ask, 1 go, 2 he can not go
  after all); the guest answers `t` and pays and rides only on the go (`tripRide`); `tripGo` checks `travelWhy` again before the host
  sets off; the invite opens the menu only on foot and out of trouble (else `co_tMenu` in the toast); a guest's `COOP.tripTo` is given
  up after 90 s. A swapped guest's `career` key is put back to his own right after the swap; `saveOpt.keepPos` saves keep the old
  `clk` / `tod` (src/sim/save.js). Weapon gift: ammo counted when given (src/net/career.js onAnswer). Rejoin: nobody when the dropped
  friend had no name (src/net/link.js). `co_lost` says "if they are still playing". `O` gains where the guest saw the suspect; the host
  drops the order if its agent is over 4 m from there. Checks: tests/coop-link.mjs.
- **0.70.0 Play together, phase 6: coach together, rejoin, pauses, summary, friend arrow** (owner 2026-12-15: "Start phase 6"; plan
  `docs/MULTIPLAYER_PLAN.md` phase 6, guide `docs/guide/play-together.md`). `PROTO` 5. New messages: `T` (host -> guest: town id or ''
  for "went without you", ride minutes, fare), `t` (guest -> host: 0 stay, 1 come, 2 cannot pay), `p` (0 / 1 My PC pause, re-sent every
  second while paused; the guest's world freezes while the host's `p` is fresh, 3.5 s), `X` (every 10 s: money, police XP, arrests,
  kills since the start; `sumShow` banner on leaving). Coach: `travelTo` as the linked host sends `T` and waits (`COOP.trip`); the guest's
  answer runs `travelGo` (the old ticket code); 30 s with no answer: he goes alone and the guest leaves; the guest's own station says
  `coHost`. Rejoin: link.js `end('closed')` on the host keeps the session, `st 'wait'`, `waitName`; `onPeer` refuses another name;
  `linkStep` ends it with `gone` after 60 s; the guest keeps `COOP.last` and is placed there on a Join within 60 s (same name, same
  map). Menus and the map no longer stop `update()` while linked: `controls.gate.off` zeroes input instead (phone games still stop).
  Friend arrow `#hud .mateArrow` (off screen or behind), far hint over 2 km (`tether` GPS pin, cleared under 150 m). Checks:
  tests/coop-link.mjs section 6. Open: the two-tab browser test (`tests/coop.mjs`) and the frame-time check on the TV were not done
  here; not tried on two devices.
- **0.69.0 Play together, phase 5: careers together** (owner 2026-12-15: "Start phase 5"; plan `docs/MULTIPLAYER_PLAN.md` phase 5,
  guide `docs/guide/play-together.md`). `PROTO` 4. src/net/career.js holds the team state (`team`, `teamInit(env)` from main.js). Police:
  the host sends `C` (his call copy: kind, x z, state, time, suspects booked, case index; kind -1 ends it); the guest builds a mirror
  `cop.call` with `mate: true` (copStep only updates its distance) and runs no calls of his own (`cop.team`). Guest -> host: `A`
  (accept), `O` (order index in `CK`-style list, ghost id, his x z; 300 ms apart); host runs `mateOrder(id, A, mx, mz)` in cop.js (the
  mate's cuffs instant, his arrest / send books by police car, `MR` = [key, xp, arrested, found]) and answers `R`. `P` pay (1 call, only
  on the guest's shift; 2 mission assist with rep and XP; 3 failed), `Q` the host's mission start / end (guest: `story.lock`, his own
  story and cases paused). Suspects ride `E` as a 13th field (index in foes.js `SUS`), `e[8]` bit 4 = not fighting (no target);
  `foesDraw(gun, hat, cuffs)` cuffs states 7 / 11 / 13. Gifts: `G` offer (1 money, 2 weapon), `g` answer, `J` the gift; 5 m, 25 s;
  taken from the giver only on a yes, added only for the offer taken; bank line `bk_k2` "Between friends". Quick lines `Y` (6, menu
  screen `coopsay`), spot `Z` (green diamond on the minimap, 60 s, GPS pin past 40 m). Checks: tests/coop-link.mjs (new messages),
  tests/coop-fight.mjs (a suspect sent and drawn), tests/custody-chain.mjs section 6 (`mateOrder`). Open: mission drones / boats /
  plane / helicopter not drawn on the guest; the mate's cuffing has no hands, the cuffed suspect follows the host; assists not saved.
- **0.68.0 Play together, phase 4: fighting together, one wanted level, helping each other** (owner 2026-12-15: "Start phase 4";
  plan `docs/MULTIPLAYER_PLAN.md` phase 4, guide `docs/guide/play-together.md`). `PROTO` 3: `m` gains `[15]` stars and `[16]` fate (0 /
  1 down / 2 arrested); `w` gains `[8]` friendly fire; new `S` (a shot: gun xyz, target xyz, weapon; from combat `hooks.shot`, 40 ms
  apart), `E` (the enemies near the friend, 10 a second, up to 8 entries `[id = agent index + 1, x y z h, clip, frame, role, state 1 dead
  2 fired, weapon, unit, body]`, an empty list once when none are left), `K` (a hit on one of his: id, damage, from x z, shot), `H`
  (damage to him), `U` (1 helped up, 2 freed). src/net/foes.js: `foesOut` (mine), `foesMsg` / `foesStep` (his drawn as 8 ghost persons
  in `crowd.extra`, `P.ghost` = id, dressed by `ghostOutfit` in agents.js, hidden after 600 ms or in another town), `foesDraw` (guns,
  caps). combat.js `hurt`: a `P.ghost` goes to `hooks.ghostHit` (main.js: `K`, or with friendly fire on the friend `mateT.dmg` -> `H`)
  and nothing else; `arms.byMate` while his `K` is applied (no kill counted for me); the friend (`ghost -1`) is never a lock-on or
  assist target; fight.js `knockDown` skips ghosts. agents.js `mateT` (main.js sets it: the friend on foot, in play, here): a hostile
  agent (not arresting, not a passer-by) nearer him than me within 30 m goes for him (`A.onMate`), fire / fists / melee add to
  `mateT.dmg`; `A.fired` set in `fire()` for `E`. Stars: police.js `teamLevel`; `coopStars` (host takes the guest's on a rise; guest
  takes the host's and `loseHeat` when the host's drop to 0). Fate: `game.wait` / `game.cardT` (state.js; the card and the respawn
  follow `cardT`, which stops while waiting); `coopWait` (friend here and in play, 30 s, `COOP.giveUp` by Back / B); `coopHelpKind`
  / `coopHelp` (prompt `T`, A in `padInteract`, OK on the remote); `link.hooks.help` puts him back where he lies (hp at least 35 %,
  no cost; busted: arresting officers `arrestT = -4`). Menu: Play together > Friendly fire (the host's choice, `COOP.ffMine`; the
  guest sees it read-only). Strings: 11 new keys in src/i18n-coop.js (4 languages). Check: `tests/coop-link.mjs` (32),
  `tests/coop-fight.mjs` (20: the `E` round trip). Not tried on devices yet.
- **0.67.0 Play together, phase 3: riding in one car, the host's clock and weather** (owner 2026-12-15: "Start phase 3"; plan
  `docs/MULTIPLAYER_PLAN.md` phase 3, guide `docs/guide/play-together.md`). `PROTO` 2: the `m` message's car is now 18 numbers
  (`[id, style + 100 x model, origin xyz, quaternion, velocity, rgb, seat, flags 1 patrol 2 siren, forward speed]`); new `w` (host only:
  minute, weather kind, rain / cloud / fog / wind targets, wind direction, every 2 s) and `L` (a car left in the street: id, style, x y z,
  heading, rgb, flags). Every car a player is in gets `drive.net` (coopTick: host odd, guest even; kept by `leftCar` and `stepEnter`
  through `c.net`). Shared car (`sharedCar()`: same id, friend live < 3 s, not a two-wheeler): the device at the wheel runs it
  (`coopAuth`: my seat 0, else the friend's, else the host); the other copies it each step (`coopPuppet`: quaternion nlerp, origin
  + velocity x age up to 0.3 s, snap past 8 m; replaces stepCar in carInput and every hold via `carHold`). The friend's body sits in his
  seat of my car (`coopRide`), MCAR is not drawn then; `seatOthers` counts his seat; `takeWheel` refuses while he drives
  (`co_wheel`); `enterHooks.canExit` refuses a passenger's exit above 2 m/s; both at the wheel: the guest moves over. His car to get
  into: `coopCars` in src/sim/enter.js (MCAR when stopped, `seatsT` his seat for `pickSeat`). My street copy of a car he now drives is
  kept in `COOP.held` and put back from his `L`, or at his car on close (`coopApart`); cars made from his `L` are `coop: true` (not
  mine: myPatrol, the map, the patrol pool skip them) and removed on close. Guest: `weather.held` and the clock set when 2 minutes off,
  both restored on close (`COOP.pre.clk`). Focus slow motion refused and stopped while `mate.on` (`co_noFocus`). src/net/remote.js eases
  MCAR ahead by its velocity. Check: `tests/coop-link.mjs` (24: the 18-number car, `w` taken only by the guest, `L`). Not tried on
  devices yet.
- **0.66.0 Play together (co-op plan, phase 2: the link and the friend's body)** (owner 2026-12-15: "multiplayer update, so i
  can play with my friend, using MyPC sdk ... every player have its own menu and its own stats and its own bag ... they must stay
  separated"; "when you finish phase 1 go for next phase"). New `src/net/link.js`: `MyPC.multiplayer` (API 3, `max: 1`),
  `hostGame` / `joinGame` / `leave`, one peer; messages are small arrays (`h` hello with proto / version / career / street16 /
  height / colours / region, `m` the body 15 a second via `sendMe`, `o` outfit, `r` region, `b` bye with a reason), each one
  checked on arrival (finite numbers in range, short plain strings, nothing ever into innerHTML); a hello is sent again on
  receipt so one sent before the other side listened is not lost. `coopSupported()` hides it offline and before API 3. New
  `src/net/remote.js`: `mate` (a crowd.extra person dressed from his colours, eased toward each message, his clip / frame by
  name via `clipName`) and `MCAR` (his car as a car record, drawn by `fillCars`: no physics yet). main.js block "Play
  together": `coopTick` in `frame()` (also behind the menu / loading), `coopStep` in update (the guest switches to the host's
  career with `switchCareer`, then `switchRegion` to the host's town, then `placePlayer` beside him; follows him when he takes
  the coach), the hello checks ('ver' on a version or proto mismatch; 'u16' when the host is on street life and the guest is
  under 16), `mateTag` (his My PC name over his head, a `#hud .mateTag` div, textContent only), his gun via `weaponAt`, a
  green minimap dot (src/ui/play.js). The guest's own place: `saveOpt.keepPos` (src/sim/save.js) keeps the save's p / rg
  while joined; on Leave or a drop he goes back (switchCareer back, or switchRegion + placePlayer). Menu: Pause > Play
  together (Open a room / Join a friend, or Leave); Join is refused while `travelWhy()` says busy. Texts in
  `src/i18n-coop.js`; guide page `docs/guide/play-together.md`. Not shared yet (phase 3+): traffic, people, police, missions,
  clock, weather; no getting into his car; shots do not reach the other game. Check: `tests/coop-link.mjs` (two module copies
  over a fake `MyPC.multiplayer`: hello, the version and under-16 refusals, bad messages dropped, the 15-a-second throttle,
  leave and drop); the two-tab browser try needs Chromium, not run here.
- **0.65.0 every seat by its own door (co-op plan, phase 1)** (owner 2026-12-15: "riding car is now will use the nearest seat,
  if i m at top right door it should go the that seat so i can let my friend go to driving place and i take next one";
  docs/MULTIPLAYER_PLAN.md section 5). New `src/sim/seats.js`: per style (same order as enter.js STYLES) the seats in the car's
  frame (x toward the driver's side) with the door each is reached by, the door dims (front ones mirrored; the four-door styles
  get back doors from just behind the front ones), `doorStand`, `pickSeat` (nearest door, bit mask of taken seats),
  `nextSeat`, `toLocal` / `toWorld`; `SEAT_Y` moved there. enter.js: `seq.seat`, `carDoor.door`; startEnter picks the seat of the
  nearest door (always 0 for a carjack, a bike, a police car in use); out by his own seat's door; `seq.kind` 2 = moving seats
  (`startSwitch` / `stepSwitch`, 0.7 s, the car held). drive.js `drive.seat` (enterCar resets it to 0). main.js: four door
  leaves / doorways per style (`KEY_DOOR + si * 4 + d`, built from `doorOf`); `mySeat` / `paxIn` (the rider in any seat, the
  `sit` clip + PAX_Y as a passenger, interpolated while moving over); in a passenger seat carInput holds the car and the gas
  (remote ▲) calls `takeWheel`; the new drive action `seat` (D.seat 19, default D-pad ◀ 14, key F) = `seatButton` (stopped
  only, `t.sd_stopFirst`); no fuel burnt as a passenger; the cockpit view from his seat, hands only in seat 0; `seatOthers`
  puts gig.pax / Salma in seat 1 or the next free one and held suspects (cop.js 'held') in the back, drawn by `backSeats`
  as people of their own. Texts in `src/i18n-seats.js`. Check: `tests/seats.mjs` (every style's seats and doors, nearest-door
  pick, next free seat, the frame); the browser tests (door, cockpit) need Chromium, not run here.
- **0.64.0 douar houses on the ground, Souk El Arbaa's real buildings, coach-station doors, police fuel** (owner 2026-12-15: "in
  Ouled Yahya there are buildings high up and others under ground, they must be at ground level / in Sidi Kacem's bus
  station the icon and door are not visible / make sure there are stations and police require to fill up the gas too / add
  buildings for Souk Larba3 and make it similar to the real world"). build-town: `countryY` (the 16 m DEM `groundAbs`,
  eased into the street surface within 5-19 m of a street) is the yard's and green's height beyond `urban` (16 m cells); a
  footprint house's y0 / front fy from the min / max of countryY and its 16 m cell's bilinear at each corner, every house
  a front. world.js groundV: beyond `world.rur` the nearest drawn triangle whatever its distance from the street's surface
  (it fell back to the street surface's height, metres off in the hills). `TOWN.fpTown` (tools/lib/towns.mjs: soukelarbaa)
  drops the made-up lots and hulls inside data/osm/towns/<id>-buildings.json's box and adds each outline (cut clear of the
  streets) as a town lot: district by districtAt, `industrial` over 900 m2, floors D.base +1 on cls <= 2, 1-2 under 70 m2,
  fronts = sides within 3.5 m of a kerb (else the nearest / longest side), y0 / fy from the yard's 32 m mesh at the
  corners, hulls of the merged outlines; the Actions `buildings` job fetches soukelarbaa too (9,260 outlines, 9,041 lots).
  shopfront.js: a `bus` stop gets a door (DOORS.bus) and sign; `frontFor()` (exported) skips a wall whose spot 1.3 m out is
  inside a lot (`inLot`: Sidi Kacem's stop faced another building). main.js switchRegion clears a town's stop fronts on
  leaving it. shops.js useRegion leaves out a fuel station > 100 m from every street (Tangier 24 -> 22). drive.js fuelFree:
  only the bus and the Tesla (police, pmoto, patrol burn fuel). Check: tests/town-travel.mjs (every douar house on the
  ground; each bus station's door on a building, its marker outside any; fuel stations by a street).
- **0.63.0 A arrests: the police order on the interact button** (owner 2026-12-15: "arresting a criminal when I'm near him must
  appear in the fast action, A; make sure not to make a miss when there is a car and a criminal together near me, make it
  convenient"): src/sim/cop.js `quickOrder()` picks, on foot in the police career with a call on scene, the suspect within
  reach and the order: **Arrest** within 3.4 m to one under control (hands up, on the ground, out cold, come round, cuffed, or
  stopped and cooperative: cuffs on, then taken / booked as the wheel's Arrest), **Hands up** within 6 m to one still standing
  there (calm, or stopped and not cooperative); never to one running, fighting, in a car or being cuffed. Score = distance - 0.8
  x facing - 3 for Arrest (the one in front, and one ready to arrest, first). `cop.qA` is that suspect and `command(id, T)` gives
  the order to him, so a nearer one fighting no longer takes it (before, Arrest went to the nearest within 2.6 m). src/main.js
  `copQuick()` runs first in `padInteract` (A / E) and on the remote's OK, before Salma, taxis, doors, talking and cars; the
  prompt shows it first (`k = 'Q'`, the wheel's own label `cw_arrest` / `cw_hands`, blue key, `.prompt.cop`). The wheel (L)
  keeps every order. Check: tests/quick-arrest.mjs (17 checks; the two-suspect case failed on the old pick).
- **0.62.0 the douar's one asphalt road, dirt lanes, light countryside traffic** (owner 2026-12-14: "the village has only one
  asphalt road, the one going through the whole village; the other routes are not asphalt and rarely a vehicle goes in them;
  vehicles should be very few, not crowded; no bus and no taxi can go to that village, taxis are city only"): import-town:
  a spot's kept tracks on ONPATH (the way in from the paved roads to the pin) are its asphalt road (hw 2.9, pv 0.6, lim 40),
  the rest dirt (net fl 16, hw 2.0, pv 0.8 as an earth edge, lim 20). build-town: dirt -> ground kind 8 (earth, world.js
  GROUND[8]) at the street surface, its edge rising to the ground's 15 cm, no kerb, no pavement; roads.bin flag 16 -> road
  `dirt`; index.json town.urban. world.js: roads beyond `urban` are `rur`; with the camera there only cars ix < RURAL_N (4)
  drive, never a bus (si 8) or taxi (si 9); buses and taxis never place on or turn into a `rur` road; a dirt lane weighs 0.06
  in chooseNext; a parked taxi out there is a plain hatch. Check: tests/town-travel.mjs (22 dirt lanes; at most 3 vehicles
  in 2 minutes, none a bus or taxi).
- **0.61.0 the whole of Douar Ouled Yahya, real houses** (owner 2026-12-14: "I wanted to make the whole village, not just the
  mosque ... the buildings are all one floor and very traditional homes ... check Google Maps to see their routes ... now there
  is nothing in there"): OpenStreetMap has no buildings there (161 in the whole map); 0.60.0 made up ~300 houses along the few
  tracks. Now tools/footprints.mjs (workflow job `buildings`) gets Microsoft's Global ML Building Footprints (ODbL; Google Open
  Buildings has no coverage north of ~29 N) -> data/osm/towns/sidikacem-buildings.json (13,437 outlines, 5,600 beyond
  `urban`). build-town: beyond `urban` the made-up lots and hulls are dropped and every outline is a lot (cut clear of the
  streets, front = the side nearest a street), district 14 `douar` (city-common LOOKS), one floor; houses within 5 m of each
  other round a yard get its wall (lots of 0 floors, 2.2 m, gate on the street side); hulls per group. facade.js `douar()`:
  painted front over a foot band, metal door, barred windows, parapet, rods, dishes; `buildingHeight` 3.45 m (walls 2.2).
  import-town: the kept tracks (the way to a spot and its lanes) are cls 4, so the GPS and traffic go into the douar (track
  width, no pavement). Sidi Kacem 1627 tiles, 5.8 MB. tests/town-travel.mjs: GPS ends < 60 m from the pin; > 200 one-floor
  houses in the douar (217, 118 yard walls).
- **0.60.0 Douar Ouled Yahya inside Sidi Kacem's map** (owner 2026-12-14: "in Sidi Kacem it must have the town Ouled Yahya, in
  the main Sidi Kacem map, so I can go there by car only ... add the locations between Sidi Kacem main city and its rural
  region ... use Google Street or equivalent to refine the buildings"): towns.mjs `box` / `urban` / `spots`, `boxOf`;
  sidikacem box 8 x 19.8 km (1374 tiles, 5.3 MB, 298 km of streets); import-town keeps the tracks inside a spot and on the
  shortest way from the centre to it (Dijkstra), villages as places; build-town: the mosque at the spot's pin, houses past
  3.2 km rural. The douar's own map is gone (a save there moves to Sidi Kacem: save.js, +4548 m, -16385 m). Street photos
  (tools/street-photos.mjs, workflow job `photos`): Panoramax 0, Commons 7 geotagged files, none street pictures; Mapillary
  needs a token. tests/town-travel.mjs checks the douar by GPS and by the streets. osm-towns.mjs `--fresh <id>`: the workflow
  fetches a town again when its box changed.
- **0.59.2 arriving in a town by coach** (owner 2026-12-14: "I travelled to Sidi Kacem, the world is not rendered, I opened the map
  and nothing is shown and it stopped responding"): `switchRegion` called `loadCity` and `preload` (src/world/world.js) with no
  progress function, so the first `progress(0.2)` threw after `unloadCity()`: an empty world. Both now default to a no-op. A load
  that throws takes him back to the map he left (or Tangier) at its bus station, fare refunded (`tv_fail`, src/i18n-towns.js);
  a save in a town that fails to load leaves him at Tangier's bus station. **tests/town-travel.mjs** (node, WebGL stub) loads
  Tangier, every town and Tangier again as the coach does: run it after any change to the loading path.
- **0.59.0 keyboard and mouse** (owner 2026-12-14: "when a mouse and keyboard are connected and pressed it should switch to
  them, be able to map them, and not affect the controller mappings"). Done from Claude Duet, no browser: `tests/keys-logic.mjs`
  (src/controls.js with a stand-in My PC and window) and the node tests pass; not played with a real keyboard or mouse on the TV.
  **How:** each key (`KeyboardEvent.code`, so WASD stays under the hand on AZERTY as ZQSD; the printed letter learnt from
  `e.key` / `navigator.keyboard.getLayoutMap`) or mouse button (`M0`..`M4`, the wheel `WU` / `WD`) gets an id from `KB0` (100);
  `kb.b[set][action]` (own three sets, every action incl. walking / steering) saved as `MyPC.save('keys')` (codes, labels, mouse
  speed `ms`, invert `mi`), the controller's `ctl` / `'pad'` untouched. `actAt` / `btnOf` / `glyph` / `val` / `down` read both;
  `btnOf` gives the key while `km.on` (prompts name the key); `isClick` false on a keyboard (Shift held sprints); `pads.n` is a getter
  that counts the keyboard as one controller (free aim, camera rules). **Switching:** `km.on` on any key a TV remote can't send
  (not arrows / OK / Back / >= 400) or a mouse use; off on a controller button or stick, or a key through My PC while the page has
  no focus. **Events** (`kmInit`, window capture, before the SDK's own `forwardKey`): in play a bound key is taken (preventDefault +
  stopPropagation, so My PC gets no Space-as-OK etc.) and comes to `onButton(id)`; over a screen (map, phone, lock, wheels, talk)
  the SDK's keys (arrows, Enter, Space, Z, Shift, X, Esc, Backspace, P) still go to My PC for the screens' remote controls; Esc,
  Tab, F6 never taken. The mouse: first click locks it to the canvas (pointer lock, sandbox allows it), on foot it turns the camera
  (`lookBy`, `km.sens`, x0.6 aiming), elsewhere it pushes a decaying virtual right stick (`axis(2/3)`: radio / police wheels,
  cockpit, aircraft; not the city map). Unlocked by the browser (Esc): the menu opens (`kmLost`). The page hears the keyboard only
  after a click (My PC keeps the focus): a toast says so when W A S D F G arrive as `keys2`. **Menu:** Settings > Keyboard and
  mouse (`keys` screen, rows `kbind`, capture overlay on the pick box: Esc cancels, Backspace clears), mouse speed and invert, reset.
  Strings in src/i18n-keys.js.
- **0.59.1 the coach on shift for the owner** (owner 2026-12-14: "it says I must end my shift as police ... use the same condition
  used to show dev tools in my menu to allow me to travel without ending the shift"): main.js `travelWhy` skips 'shift' when
  `devAllowed()` (src/hero.js, the menu's Developer tools row).
- **0.58.0 towns beyond Tangier, the coach, fuel** (owner 2026-12-14: "add all cities between Tangier and Sidi Kacem and their
  roads, real road maps ... Sidi Kacem with roads and buildings like real life ... Douar Ouled Yahya [the mosque at 34.3683507,
  -5.658533] ... cars should have a fuel indicator, gas stations, highway rest areas with restaurants and gas stations, the real bus
  station for travelling outside the city ... at first skip the real highways, render each city when travelled by bus, make it
  expandable, the full map showing the roads between them"; Tangier's streaming must never be affected). Done from Claude Duet, no
  browser: `tests/towns.mjs` (data and src/sim/region.js) and the node tests pass; the towns, the coach and the pumps not seen on
  screen. Google Maps / Street View not used (their terms). **Data:** `.github/workflows/osm-towns.yml` (one job per town, three at
  a time; Overpass is blocked from the container) runs `tools/osm-towns.mjs` -> `data/osm/towns/` (ODbL; terrain: AWS Terrain
  Tiles). **Maps:** `tools/import-town.mjs <id>` + `tools/build-town.mjs <id>` -> `assets/towns/<id>/` in Tangier's format (own
  frame, index.json `town`, no pvs.bin). Built land = OSM residential/commercial/industrial land, mapped buildings, and (new) 350 m+
  of streets within 75 m (OSM maps the streets of Ksar El Kebir / Souk El Arbaa but few buildings). Sizes: Sidi Kacem 2740 streets,
  168 km, ~12k lots; the douar 48 ways, rural (1-2 floors) with a hand-placed mosque + square minaret at the owner's pin (not in
  OSM). `tools/build-regions.mjs` -> `assets/towns/regions.json` (frames, fuel + bus stations per map, ~2000 corridor roads, 148
  rest areas / road-side fuel). Only Tangier and Asilah have a bus station in OSM; elsewhere the stop is at the centre's nearest
  street. **Game:** src/sim/region.js (frames, km, fare ~0.38 DH/km min 20, ride time); main.js `travelTo` / `switchRegion`
  (unloadCity + loadCity, Tangier's SHOPS kept in shops.js HOMEL, vehicles left out in garage.js `awayOut`; most Tangier systems
  skipped while `world.town`); fuel in drive.js (`TANK_L`, ~45 km a tank, `fuelCut`; police / bus / Tesla free), shops kinds
  'fuel' (14.5 DH/l, drive up to the pumps) and 'bus'; full map region view (bigmap.js, zoom out past the city); save `rg`.
  Strings in src/i18n-towns.js. Guide page docs/guide/towns-and-travel.md; DESIGN.md 4.9.
- **0.57.0 send to station, the police motorbike, street life locked under 16** (owner 2026-12-14: "a new police action 'send to
  station': when I caught a criminal in handcuffs I don't have to ride him to the station, a police car shows up to deliver him instead
  of me, fast; a motorcycle for the police role that already exists, with siren and lights, bigger like real ones, an open-source model
  not too high or low poly; players under 16 must not have access to street life mode, police career only"; done from Claude Duet, no
  browser: logic checked by `tests/send-station.mjs` (node harness of src/sim/cop.js, crimes.js and arrest.js with stubs), not a play
  run; the look and the animation not seen). **Send** (src/sim/cop.js `sendOff`, 10th command, src/ui/cmdwheel.js icon, offered only
  with a cuffed / custody / held suspect): the nearest one in cuffs within 8 m (or in his car, once it is stopped: taken out by the door)
  is booked there, so the call is paid and a case counts as for a drop-off; `custody(A, roadAt, fast)` (src/sim/arrest.js) starts the
  car 40-70 m away (not 75-120) already at speed, drives at 19, and an officer (`escort`, tag 'escort') gets out, walks over (he waits
  turned to him), takes him to the back door, walks back in (st 4), then the car leaves. Strings in src/i18n-send.js (4 languages).
  **Motorbike:** Sketchfab and Hugging Face are blocked from where it was made, so it is built in code: style 14 `pmoto` (Kazan Patrol
  1250, src/world/bike.js `polBody` / `polFront`: white tourer, fairing, windscreen, red / green stripes, boxer cylinders, panniers,
  top box, mast and fairing flashers on the light-bar lens part, crash bars; LOD0 ~3150 tris, LOD1 ~2090, LOD2 ~830; 2.24 m long);
  specs in src/sim/bike.js, and every per-style table (world, drive, wreck, enter, sound, econ, vehdata, carlights, ragdoll, garage)
  gained it. career.js `PATROL[4]` and main.js `ROLE_CAR[3]` (the motorcycle unit) now give it; keys 42-44, `KEY_BODY` 45. **Under 16:**
  src/sim/age.js `streetOk()` (false while the profile age is under 16, which old saves read as); main.js forces `career.id = 'badge'`
  at start and in `switchCareer`, and switches away (with a toast) when the age is set under 16 in a street life game; the title's
  street life row is locked with a line pointing to Settings > Game & content > Player age.
- **0.56.0 every police case finishable, four new cases at sea and in the air** (owner 2026-12-13: "go through the police career
  missions and fix all bugs, all of them must be started and finished without dead ends; boss missions with drones, the helicopter,
  the plane and boats"; done from Claude Duet, no browser: checked by `tests/police-cases.mjs`, a node harness that runs every case
  c1-c9 from its first step to its end with src/sim/missions.js and src/sim/boat.js for real (their boats on the far grid of
  terrain.bin: the quays' fine ground is not loaded there) and the fail paths of the new cases; not a play run). **Bugs:**
  **src/main.js** `onCase` compared `story.which` with 'police' (the police story's id is 'badge'), so it never matched: in a case,
  ramming the getaway car (c2) or shooting counted as misconduct (rogue after a few rams) and an offered dispatch call was not
  withdrawn. **src/sim/crimes.js** `ram()`: its `impact()` sound sat inside the comment (no knock in stolen-car chases).
  **src/sim/military.js** `militaryStep(..., auth)`: an officer on a case is no intruder (airport guards, the take-off alarm; shooting
  a guard still raises it), for c7's plane. **src/sim/missions.js** 'chase' after a 'flee' drove the car twice a step (`N.bg = 0`).
  **police.*.json** `getaway.name` missing (c2's chase bar had no name). **New steps** (missions.js): `skiff` (their boat, `story.sk`,
  driven by `skiffStep`: 2 waits, 1 runs its points, 0 stopped, 3 follows his boat; slows off the shore), `bflee` (its points; 'wait'),
  `intercept` (at a boat's wheel within r for s s: they stop; it reaches its last point or he is 1300 m off for 20 s: escaped),
  `escort` (it follows his boat 16 m behind to x, z), `pland` (the plane down whole, he out); `watch` / `arrive` / `halt` take their
  boat, `watch` the 'plane' source (`gen.needPlane`). **New cases** (police.json, 4 languages): c6 Night at the Port (drone over the
  skiff, the police launch, alongside, back to the quay, arrest), c7 Over the Strait (helicopter to the airport, the Cessna, watch the
  go-fast from the plane, land), c8 The Courier (drone on the van, follow, ram it), c9 Sea Chase (helicopter over the speedboat to the
  beach, land, arrest). `tests/cases.mjs` expects 9 cases. Not seen: the boats near the quays on the real ground, flight times on a TV.
- **0.55.2 the police career stuck: the boss stopped calling** (owner 2026-12-13: "police career missions by my boss is stuck, he doesn't
  call me anymore; the missions app shows 5 or 6 missions and the last one is named 'police station', when I go nothing happens"; done from
  Claude Duet, no browser: logic checked by `tests/custody-chain.mjs`, a node harness of src/sim/cop.js with stubs, not a play run). The
  commissioner's case only opens (and he only rings) with no dispatch call under way (main.js `caseOpen`). **src/sim/cop.js**: a call's
  custody run (`C.tr`, 0.52.0) booked them only within 32 m of the station's own spot `S.x / S.z`, which lies 23-26 m back from the street
  at Marchan and the second station (measured on assets/city/roads.bin), so at its door or stopped a little along the street nothing
  happened, and with `farT` off while `C.tr` the call stayed under way for good: no more cases, no ring. Now booked within 40 m of the door
  (`px / pz`) or the spot; one left behind in cuffs more than 150 m from him (he drove off in another car) is taken in by a colleague's car
  (`custody`), so the call ends. main.js `toStation` (copEnv) routes to the door. **Wrong station:** the case's marker is at the first
  station's door (`stationDoor`), but the phone's case row sent him to the nearest station: `caseInfo` now gives the case's door (`x, z`),
  phone.js `caseRows` routes there (off duty: the nearest, for the shift); `missionList` gives a case not opened today its door for the GPS
  row. **The end:** after the five cases `caseInfo` says so (`cr_caseEnd`, 4 languages: no new case for now, dispatch calls go on); the
  Agenda's extra "The police station" row (a GPS shortcut that read as a mission) is gone from it (still in Dispatch). career.js
  `careerLoad`: a case day ahead of the day is reset. A stuck save: `cop.call` is not saved, so loading it clears the stuck call.
- **0.55.1 the first-person and aiming 'white fog', getting out while reversing** (owner 2026-12-13: "the game can't show fpv mode, it
  shows a white foggy screen instead; fpv in vehicles and aiming on foot with the pistol, same issue"; "driving back even slowly and pressing
  A, it doesn't get out of the car till after seconds"). The fog is a camera with a NaN in it (only the sky and the fog colour drawn, as
  0.53.3). Aiming: `src/sim/combat.js` `assistTarget` / `pickTarget` tested `t < 1 || t > range + 4`, `a >= bs`, `d > range`, which a person
  with a NaN (or unset) place passes, so he became the assisted target and the aim's pull wrote NaN into `camYaw` / `camPitch` every step
  while aiming (main.js `safety()` reset it, the pull broke it again before the camera). Now `!(t >= 1 && t <= range + 4)`, `!(a < bs)`,
  `!(d <= range)`, and the pull only writes finite numbers. First person in a car (`cockpitCamera`) reads the springs (`src/sim/suspension.js`
  DRV, whose `clamp` let a NaN through and kept it for the whole ride: now a NaN reads 0) and the head's turn `COCK` from `pad()` (a missing
  axis was NaN: now 0). Under all of it `camGuard()` at the end of `updateCamera`: a NaN eye / look (or eye = look) resets the head's turn,
  the springs and the aim's zoom, makes the cockpit view again, else keeps the last good camera; the bug report's BAD says `cam m3/fpv` or
  `cam m5/aim` (and `cock`) so a next report names the view. The exit: in reverse the brake pedal is the reverse pedal (`vehicle.js` `thr =
  this.reverse ? inp.brake : ...`), and getting out held the brake (`stepCar(dt, 0, 0, 1, 0)`), so the car sped up backwards until
  `stepExit`'s 3 s limit. main.js now takes it out of reverse (and clears `stopT`) on each step of the exit: it brakes and he is out in
  0.1-0.4 s. Check: `node tests/view-exit.mjs` (the car's physics backing up at 7 and 14 km/h: 3.02 s before, 0.12 / 0.37 s now; the clamp;
  the aim tests). Not seen in a browser (none could be installed in that cloud session): the cockpit cause is guarded, not caught in the act.
- **0.55.0 the chased car's tag and the takedown bar** (owner 2026-12-13: "I need an indicator on the escaping car so I know where it is;
  when chased by car it should show a bar where I should hit it till the progress bar is full, then he will crash"). `src/ui/play.js`
  `chaseFrame` (from `playFrame`, which now gets main.js `VP`): while a call's suspect drives (`cop.call.N`), a red arrow with a pulsing
  ring over the car and its distance, projected with VP; off the screen or behind the camera it sits on the screen's edge turned towards
  the car (class `edge`). The minimap: a red and white blip on the car, on the rim with an arrow when far. Once the chase is on
  (`N.flee`) the takedown bar (top middle, `.pchase`, under the money row, above the toasts at 22vh) = 100 - `N.hp`: a ram now takes
  10 + 3 x the closing speed (at most 34; 4 to 6 rams), a shot as before (`wreck.js` carDamage), boxed in drains 45 a second after 0.6 s;
  each hit sets `N.hitF` (white flash and a shake). Full: `crimes.js` `wreckCar` (sparks, smoke, a knock, `cs_crash` "He crashed! Get
  him", the car skids on its way while it spins) and he gets out 0.8 s later at the earliest (runs or fights); the bar stays 2.2 s,
  white. Strings `cs_td`, `cs_tdHint`, `cs_crash` in `src/i18n-crimes.js`. Check: `node tests/chase-logic.mjs` (now 20 checks: a ram's
  step, rams to fill, the crash, out after it). Not seen in a browser (none could be installed in that cloud session): the tag's place
  over the car and on the edge, and the bar, need a look on the TV.
- **0.54.0 the stolen car driven, criminals never stand still** (owner 2026-12-13: "for police career when I go to someone stole a car I either
  find him standing by the car or running by foot; it must be driving it, and I can chase it by car and try to stop him"; "the criminals must
  never stay standing still, they either run or drive to escape or fight"). Why he stood or ran: 0.53.0 kept the thief at the door until the
  officer was within 40 m (24 in a car), and the boxed-in test (his car < 8 m, the thief's < 2.2 m/s for 1.6 s) stopped the car the moment he
  pulled up beside it. Now `src/sim/crimes.js` `takeWheel` puts him at the wheel when the scene is made: cruising at 9.5 m/s (`N.flee` false,
  GPS on the car, card `cs_stolen` = "the stolen car is on the GPS"); `carFlee` starts the chase (radio, `cs_drives`, card `cs_drive`) when
  cop.js sees him within 45 m in a car / 28 m on foot or his siren within 110 m, on a ram or a shot (`N.hp` < 100), or on Stop / Hands up /
  Get down within 45 m. Boxed in, the 80 s wear (`N.ft`) and the escape (260 m for 12 s) count only once it flees. Every call's reaction
  (`crimeReact`) is flee / fight / drive, never 'stop'; out of a stopped car he runs or fights; Hands up / Get down at one caught in the act
  = his reaction; a fleeing call criminal no longer gives up at "Stop", a fighting one only once hurt; one hit while calm, or coming round,
  runs. Story cases (no `S.act`) unchanged. Check: `node tests/chase-logic.mjs` (logic, no browser: cop.js + crimes.js bundled with stubs,
  15 checks); `tests/arrest-scene.mjs` stolen + new `chase` section (not run: no browser could be installed in that cloud session).
- **0.53.4 the patrol car is one of his vehicles** (owner 2026-12-13): saved with the game (garage.js `pt`: place, heading, condition, kind; taken from
  the wheel too) and put back by `restoreOut` (which also clears it on a career switch); only the latest one; never trimmed with the left cars
  (enter.js); WAiNK > My vehicles lists it (`patrolCar`), with Bring it to me (`callPatrol` now MOVES the car he has, its kind and condition; a new
  one only when he has none, on shift) and GPS. The vehicles' GPS row had the photos' label (`ph_go`): now `ph_gps`. Check: `tests/police-car.mjs`.
- **0.53.3 "the game is very foggy, I can't see anything"** (his report `9dt6v6daa7lzsaeag5uc` on 0.53.1: `eye` / `look` null = NaN): not fog, the player's and the
  camera's positions were NaN, so only the sky was drawn (minimap empty). A driven car with no route (`npcMove` read R[-2]) got NaN, and `boxes()`'s
  "too far, skip" test (`>`) let a NaN car through and pushed NaN into him from any distance. Which car it was on the TV is not known (the prisoner's
  police car had no route fallback: the likeliest). Fixed: npcMove stands without a route, custody has the fallback, the distance tests are `!(<=)`,
  main.js `safety()` removes broken cars / puts his last good position back, a broken position is never saved or loaded; bug reports carry `bad`
  and `pos`. **Rule: reject by `!(d <= r)`, never `d > r`, where a NaN must not get in.** Check: `tests/fog.mjs`.
- **0.53.2 the patrol car on the road** (owner 2026-12-13: "when I take a car from the station's menu it is spawned inside the wall"): `spawnPatrol`
  took `S.h` for the door's outward direction; it is the heading ALONG the street (outward = (-cos h, sin h)), so the car stood on the pavement, half in
  the wall, at all three stations. Now main.js `roadSpot(x, z)` / `spotClear`: the nearest free place at a street's side (whole footprint on the asphalt, in
  no building, clear of vehicles and of him, not in a junction); the same for the car called by phone. Check: `tests/station-car.mjs`.
- **0.53.1 Case 5 no longer stops at "Land near the car"** (owner 2026-12-13: "do 2"): the car drove on at full speed through Benali's 5 s line
  and pulled up only after it (`say` before `halt`), up to ~93 m from where he had landed at once as told; the limit is 70 m and nothing said so.
  police.json: `halt` first. missions.js `landnear`: waits for the car to stand, says when he is down too far off or on a roof (`gen.landClose`),
  and is done on foot within 40 m of the car too. `tests/cases.mjs` checks the three and passes whole. **Rule: in a mission's steps, what a line
  announces happens before the line, not after it.**
- **0.53.0 the arrest played, criminals doing their crimes** (owner 2026-12-12: "when arresting criminals it should show the handcuffs and
  the arresting animation"; "the criminals are just standing: criminal behaviour, the one who stole a car can run away and I chase them,
  each case different"). **`src/sim/arrest.js`** (`AR`, `arrestStart(A, 'cuff' | 'search', done)`, `arrestPlayer` instead of the foot input,
  `arrestPoses` live rows): the officer steps behind him, right then left wrist behind his back by arm IK (`buildCuffed` / `buildReach` /
  `WRISTS` in fight/pose.js), cuffs and chain as meshes (`buildAcc` 12-15, `chainPose`), the camera on the clearest side (`camRoom` in
  player.js); on foot only; one out cold (0.52.0) is lifted up first. Arrested on a call = 0.52.0's custody run; at the station they walk in at
  its door (`intoStation`). In a story case a police car comes by road for him, he walks to its door, it drives off (`custody`,
  `CUST`); before, he vanished. Busted himself: the same cuffs on him (`AR.me`). **`src/sim/crimes.js`**: a
  script per kind while a suspect is 'calm' (`S.act`), `crimeReact` how he takes the officer: rob (a victim at gun / knife point), fight
  (agents' mode 8, `A.duel`), snatch and vandal (new kinds), stolen (gets in, `C.N` drives; rams, bullets, boxing in or ~80 s of chase stop
  it; then runs / gives up / fights), sus (tries a car's doors), armed (shooting in the air). Runners follow streets (`walkRoute`), agents'
  mode 6 = held at `fh`; car crimes only on car streets (`carStreet`). The call card says what to do by phase (`cs_*`, `src/i18n-crimes.js`).
  **Rule: a driven car re-routed mid-street uses `carRoute`, never `npcRoute`/`findRoute` (starts at a far junction: the car leaps).**
  Dev: `SK.AR`, `SK.CUST`, `cop.want` (the next call's kind), `cop.blind` (suspects do not react). Check: `tests/arrest-scene.mjs <out>
  [cuff,rob,fight,snatch,vandal,sus,armed,stolen]`. tests/cases.mjs: cases 1-4 pass; Case 5 fixed in 0.53.1. Not measured on the TV.
- **0.52.0 suspects never killed, custody to the station, the police drones** (owner 2026-12-11: "in the police career the police can spare
  the criminal's life by shooting his legs or arms, then I go and arrest him; when there are many I can beat them all, then arrest them all
  and get them to the police station ... like fainting; aim assist can be a pain, so make them faint always and never kill; they must stay
  alive and moving legs or arms when lying down"; then "the drones need to be added to the police vehicles, there are missions requiring it").
  combat.js `hurt()` hands a suspect's hit to cop.js **`copHit`** (0 not his, 1 taken, 2 already out cold); `shoot()` records each hit's zone
  (`HITZ` / `HZ`: legs below 0.92 m, an arm wide of the chest at 1.0-1.5 m). Legs = down at once, an arm = the weapon falls (fighting: hands
  up), worn to `FAINT_HP` 30 = out cold (`faint()`); suspects `P.noDie`. agents.js `faintStart` / `faintUp` / `faintPose` (fields `faint`
  `fup` `fbase` `fseed` `fdx` `fdz`; knockback fall sliding ~0.9 m, then the first ~15 % of getUp played back and forth with an uneven
  amplitude = stirring; the update loop leaves him lying); fight.js knockDown refuses one out cold. Sus states **faint**, **wake** (came round
  alone after 90 s), **custody** (arrested on a call: follows him), **held** (in his car: loaded within 14 m of the car he drives, out with
  him); `C.tr` + GPS to the nearest station (copEnv `station` / `toStation`); booked within 32 m of a station on foot or stopped (< 3 m/s)
  -> the old booked path pays; `C.dist` = the station's distance then (call card `sb_toStation`, phone Dispatch row); no `farT` while
  `C.tr`. Cases still book on the spot. `loose(A)`: force excused only on a suspect still free (out cold: only the first 1.5 s). Strings
  `src/i18n-subdue.js` (`sb_*`). **Drones:** the officer's kit puts the pistol in hand, so ZR fired and never opened the patrol car's trunk:
  main.js `trunkWithGun()` (gun out, not aiming, no hostile within 35 m, beside his own / patrol car: ZR = the trunk); `rcOwned` gives the
  officer the quadcopter and the RC plane. Built here with esbuild 0.28.2 (/opt/npm-tools; the registry is not reachable) and earcut 3.0.1
  from its git tag. Check: `SDK=... node tests/subdue.mjs <out>` (the trunk with a gun out, a leg shot, blows, stirring, no kill, cuff, comes
  round, custody, into the car, booked, paid; in the cloud: `ANGLE=swiftshader CHROMIUM_WEBGL_RENDERER= CHROMIUM_KEEP_GL_SWITCHES=1`).
- **0.51.3** (owner: "make it look better, especially on the My PC desktop where it is small"): the icon cropped tight on the car's front (light bar, the green and red stripes, the headlight), colour and contrast lifted, sharpened, a larger corner radius; checked readable at 48 px.
- **0.51.2** (owner 2026-12-11): the icon is the owner's picture of the Sûreté Nationale police car at sunset (`icon.png` 512x512, the picture's rounded corners made transparent); the README rewritten (name Tanger City, what the game is, both careers, the guide, credits, the icon); the app description in `mypc-app.json` updated.
- **0.51.1** (owner: "the horn only sounds when I hold L3 for a specific time, shorter or longer it doesn't horn, I need it to horn as long as I press"): `assets/audio/loop/horn.ogg` is 0.3 s of honk and 0.7 s of silence and the loop used to start at a random place, so it only sounded when the press met the honk. Now only its steady part loops (`HORN_A` / `HORN_B` in src/audio/sound.js, a seamless loop pair found on the samples), started at once: the horn sounds as long as the button is down. `tests/horn.mjs` renders 3 s of the loop and checks it is loud throughout with no click. (In a police car a tap of the horn button is still the siren, a hold the horn: 0.46.0.)
- **0.51.0 the owner's controller mapping is the default** (owner 2026-12-11: "make my current buttons mapping the default for the game"; his profile's
  `pad` block). `DEF` in `src/controls.js` (the old arrays kept in a comment): foot `0,10,3,6,7,14,15,8,-1,-1,-1,-1,1,11,13,12,-1,2`, wheel
  `7,6,1,0,-1,-1,3,10,8,2,5,-1,-1,4,11,-1,13,12,-1` (his block was an older, shorter one: the missing slots, foot look behind / wheel look behind,
  stay free; the officer's set unchanged); `DEF_XCOL = 1` (green crosshair; invert / camera / aim-assist / size already equal his). No conflicts in a set;
  gas / brake, fire / aim, get in / out, handbrake, A / B in menus and + stay bound. Only fresh profiles and Settings > Controls > Reset controls get
  it: a saved `pad` block loads untouched (`loadControls` unchanged; its padding of short old saves now uses the new defaults where a button is free).
  Decoded table: `docs/guide/controls.md`. Check: `tests/padmap.mjs` (fresh, old save kept, reset; screenshots). Older tests that assume the old foot
  defaults (`tests/controls.mjs`, `tests/behind.mjs`) were not rerun.
- **0.49.0 the Tesla's new model** (owner 2026-12-11: "replace the existing tesla model with this uploaded one, but you need to optimize it
  ... max 10k triangles, and the interiors should not be seen from outside"): the style `tesla` (13) is drawn from the owner's
  `roadster.glb` (43 k triangles, 14 MB, 4096 px interior texture; kept in `raw/tesla/`, never committed) made by
  **`node tools/tesla-car.mjs [--preview folder]`** -> `assets/cars/tesla.bin` (221 KB gzip, same layout as police.bin): the seats,
  steering wheel and wheels dropped, then a **visibility pass** (the model drawn from 420 directions into a 1400² depth buffer, the
  game's wheels as occluders, back faces and the opaque glass as the game draws them) keeps only triangles some outside view
  sees: cabin, battery, suspension, underbody go (22.8 k -> 19.4 k seen -> welded 17 k); parts from the model's base-colour
  texture sampled per triangle (white = paint CAR_FS 0 in the instance's colour, black = trim 3) and materials (glass 1, lamps 4 /
  5); scaled evenly to the game's wheelbase 2.875 m (body 4.40 x 1.93 x 1.17 m: `STYLES.tesla` L 4.40, W 1.98, H 1.17,
  `HALF_L[13]` 2.2); three levels **9 186 / 4 597 / 2 021** triangles (body only; with the standard quality's four wheels
  9 986 / 4 837 / 2 181), welded by place and part, smooth normals with a 38° crease. The glass is opaque dark in CAR_FS, so nothing
  inside can show. `src/world/polcars.js` `loadTesla` / `TCAR` / `buildTesla` (shared reader with the police cars), `buildCar('tesla')`
  uses it once loaded (the old procedural shape stays as the fallback); no opening doors for it (as the police models); the
  driver's seat lowered (`SEAT_Y.tesla` -0.4). Model: "NEW TESLA ROADSTER 2027" by yarifmx, CC BY 4.0 (https://skfb.ly/pPQHs), credited on the title screen (`osm` string in src/i18n.js) and in `assets/LICENSES/tesla-model.txt`.
  `tools/lib/glb.mjs` also returns UVs and the base-colour image. Check: `tests/tesla.mjs` (side / front / back / three-quarter at the
  three levels, close to the glass, two paints, night, driven; counts the drawn triangles).
- **0.44.1** (owner: "the arm badge is not ok, it must look as one badge, not cut"; "the helicopter: keep it, just the colours:
  white with green and yellow stripes like the police car"; "fix low detail at distance"): the patch placed by its angle round the
  arm's own axis (`PATCH_AT`, `PATCH_X` in PEOPLE_FS: the rest pose is a T-pose, the old `y > 0` window put it on the sleeve's
  front edge, cut), only on the sleeve's outer surface and never on the stretched shoulder seam (`str` = fwidth of the rest pose),
  25 % larger, a solid star (`starIn`); both helicopters in the police's colours (CAR_FS `heliLivery`, uniform `u_heli` set per
  draw in main.js: 1 the police's own, KEY_HELI, white instead of navy; 2 the light one, KEY_CHOP part 14, when he is an officer);
  the police models' middle / far levels really simplified (~50 % / ~22 %: `reduce` in tools/police-cars.mjs welds corners by
  place and part, then flat-shades again; each level its own vertices in police.bin). Checks: `tests/patch.mjs` (close-ups of
  both arms), `tests/livery.mjs` (+ the forced middle / far levels, the helicopters).
- **0.44.2 in-game texts brought up to date** (owner, from the player guide's list): the Focus help names the Focus button (▲ on
  foot / ◀ driving) and says death / arrest loses the XP towards the next level; the foot pad hint L3 sprint / B jump; My vehicles'
  help (register at a workshop first) and `veh_full` without the old "(6)"; the story's sums x8 = what the missions pay (the debt
  320 000, m16's title "320 000 Dirhams"); the eight extra cafés priced like Zarqa / Nejma (places.js: the first draw of a small
  seed is always ~0, so every one had been 2 500 DH; now 289 000-537 000). The guide's FAQ updated.
- **0.44.0 the Moroccan police's look** (owner 2026-12-10, his photos: the arm patch, a black SUV and a white Dacia Logan of the
  Sûreté Nationale; then "use the new 3D models we added, they have multiple police car models"). **Owner exception to the
  fictional rule (2026-12-10): the real Moroccan police's arm patch and the Sûreté Nationale's livery** (drawn by the game's
  shaders after his photos, no photo copied). The patch: PEOPLE_FS `uniTop` (a red shield, green edge, the Arabic word in white,
  the star's five green lines `star5`, POLICE). The livery: CAR_FS `copLivery` on flag 2 (red band + green line over both
  bumpers, a red and a green stripe slanting down each side twice, the shield on the front doors, the Arabic name over SURETE
  NATIONALE on the rear doors `lvText` / `lvArabic`, POLICE on the bonnet; white saloons dark Arabic, black SUVs white).
  **The owner's police models** (`raw/police/*.glb` from his 3dmodels.zip, not committed; licence to confirm:
  `assets/LICENSES/police-cars.txt`): `node tools/police-cars.mjs` (GLB reader `tools/lib/glb.mjs`: meshopt + quantization)
  -> `assets/cars/police.bin`; `src/world/polcars.js` (`PCARS`, `loadPolice`, `buildPolice(m, lod, noWheels, q)`, `mdlOf`):
  a car record's `mdl` 1 saloon (style 3's own mesh), 2 SUV (black), 3 muscle car, 4 coupé, drawn by extra keys `KEY_PM` /
  `KEY_PMB` (main.js) on the physics of their style; traffic police pick one (police.js), patrol cars by rank (`PATROL[k][3]`,
  a fourth for Lieutenant), `drive.mdl` / `drive.patrol` carried through enter.js (the patrol car keeps its livery when he
  drives it). Check: `SDK=... node tests/livery.mjs <out>` (the four from the side / front / back, the patch close).
- **0.43.0 the police story: a case a game day** (owner 2026-12-10: "higher missions that use the drones, helicopter and other
  vehicles; once a game day a big mission from my boss, with scenes; the villain like the criminal mode: the same missions done by
  the AI so the police me plays the other side; both sides the same story"). `assets/missions/police.json` + `police.<lang>.json`:
  five cases (c1-c5), each the other side of a crime-story mission (`mirror`: m2, m12, m6, m13, m14; the same places and people:
  Mourad's garage, the exchange office, Saha's collector, the deal, Hamza), with the commissioner (Haddou, fictional) and Inspector
  Benali. Same engine (`src/sim/missions.js`): `loadStory` loads both stories, `useStory(career)` swaps them (`story.which`);
  the police one's progress = `career.caseIdx` (saved in the career, the slot's `m` ignored). New steps: `flee` (the other side's
  car drives by itself, `BG`; 'wait' = once a watch starts), `watch` (keep it in sight from the drone or the helicopter for s
  seconds: `mission.foe` = footage), `arrive`, `halt` (a roadblock), `suspects` / `arrest` (cop.js `caseScene` / `caseAdd` /
  `caseCount` / `caseEnd`: the L wheel's orders work on them), `team` (colleagues of a unit as backup), `chopper` (a helicopter at
  the station), `landnear`, `free`, `xp`. 'station' in a case = the station's door (`storyHooks.gate` / `station`). The gate:
  on duty, not rogue, no call under way, `career.caseDay !== career.day` (`career.day` counts midnights); the commissioner rings
  (WhatUp `boss`) when it opens. The police drone comes with the patrol car (`rcOwned(0)`, trunk of a `patrol` car). Check:
  `SDK=... node tests/cases.mjs <out>`.
- **0.42.0 police units' uniforms + the police HUD's own design** (owner 2026-12-10: "search Moroccan police suits ... the police who
  specialise in criminals, many types, realistic"; "the whole HUD's styles, the minimap square, not the accent colour"). `src/sim/uniforms.js`
  `UNITS` (after the 2017 uniform reform, press photos): 0 urban (navy jacket), 1 summer (white shirt, navy tie), 2 traffic (white, white
  gloves / belt, white-topped cap), 3 motorcycle (white helmet, white strap), 4 tourist (orange reflective vest), 5 judicial (plain clothes,
  black POLICE vest), 6 anti-gang (helmet, balaclava, plate carrier), 7 intervention (black, cap, vest); generic names, our own red patch.
  Drawn per pixel: PEOPLE_FS `uniTop` / `uniBot` (bottoms kind 8 + unit: `c[23] = 16 + 7 + 8 * (8 + u)`; "POLICE" from 3x5 bitmaps in
  `word()`), PEOPLE_VS gloves / balaclava / vest bulk / knee pads; hats are meshes `buildAcc` 9 peaked cap, 10 ballistic helmet, 11
  motorcycle helmet (`ACC_N` 12; agents' `A.hat` / `A.hatC` drawn in main.js `fillWeapons`). Officers' unit: `unitFor(stars, kind, summer)`
  (`agents.uni` forces the next one); the hero: `clo.uni` over his clothes (`applyOutfit`), station rows uni0..uni7 by rank + `civ`.
  **The police HUD** (play.js `mmSq`, `#hud.copHud`, css "0.42.0"): a square map with cut corners, grid and brackets (MM_FS `u_sq`),
  one status panel (digital clock, money, health / armour bars `--p`), an angular weapon box, dispatch-style toasts. Colleagues in sight
  of a rogue officer's crime set 2 stars at once (`copEnv.rogue`). Check: `SDK=... node tests/uniforms.mjs <out>` (line-up front / back,
  vest close-ups, the hero), `tests/cop.mjs`, `tests/career.mjs`.
- **0.41.0 the officer's work** (owner 2026-12-10: "the HUD very different, the stage 3 commands on a wheel with L, officers react
  as colleagues or attack me, the stations on the map, crimes from time to time"): `src/sim/cop.js` (`cop.call` st 0 offered / 1 taken /
  2 on scene, `KINDS`, `CMDS`, `command(id)`, suspects `A.sus` calm / stopped / hands / down / cuffed / flee / fight, `callBackup`,
  `greet`, `copCrime` from combat.js `crime()`: force on a suspect is the job, else misconduct weight -> `career.rogue` = police.js
  hunts him; ends when they lose him, -300 XP), main.js `copEnv` / `copOrder` / `copCan`; **the L wheel** `src/ui/cmdwheel.js` (held L
  on foot + right stick, a tap = the old L; Pause menu > Police commands for the remote), **the police HUD** (play.js `.ply.cop`: blue,
  light bar, chevrons, XP bar, shift clock, call card `.pcall`, minimap beacon `callOn`), **three stations** (police, police2,
  police3; marker icon 11 shield). Agents' `A.pose` holds a clip while standing. Strings in `src/i18n-career.js`. Dev: `SK.cop`,
  `SK.copOrder(id)`, `SK.openCmdWheel`. Check: `SDK=... node tests/cop.mjs <out>` (15 checks, pictures).
- **0.39.0 money, cars kept, Tesla, rivals, drone circuits** (owner 2026-12-09): **money rebalanced** (`src/sim/econ.js`: repair 100 DH - 50 000
  by hp and class, tow 500 - 1 000, rebuild, registration; missions x8, Ghost hits 10-15k, businesses, shops). **Cars:** stolen cars are temporary
  (`strayStep` in garage.js removes left ones far and old); **register a car** at a workshop / garage (`regCar`, row `reg`), registered cars kept
  with place, hp, paint, upgrades (`garageSave`); wrecks recovered for a fee and **tow truck** (phone WAiNK > My vehicles: `towReq` / `towStep`:
  to the nearest workshop or his space); spaces = 2 + safehouses + garages + car-park spots (`capacity`). **His own garages** (`addOwnBay` in
  bays.js: a building with the door, storeys, side block) and **10 real car parks** (`src/world/parkings.js` `PARK_PLAN`: underground / open,
  drawn after the real ones) are coded; the car parks were placed in 0.39.2, his own garages still have no places.
  **The Tesla** (style 13 in every style table; `src/sim/tesla.js`): one at a time at upmarket kerbs, after Act 1 and level 8; lock tier 3;
  tracker: a stolen one calls the police 12 s after moving off, and while wanted in it they always see him (`heat.trk`); Mourad removes it
  (25 000 DH, row `untrack`); **autopilot** from the phone's Maps (along `nav.route`, steering / brake takes over). **Race rivals**
  (`src/sim/racers.js`): three cars wait at each race start, race the same way, position on the HUD, prize by place 18 000 / 7 000 / 3 000.
  **Drone circuits** (`src/sim/circuits.js`, gates `src/world/gates.js` with the glow shader): quadcopter in four real parks (OSM outlines),
  RC plane over three avenues; the gold start gate shows within 300 m; medals pay once; bests in `jobs.best`. **The sea see-through near
  the eye** (SEA_FS alpha, drawn after the people), **the swim stroke forwards** (`buildSwim`), **traffic knocked out of the traffic** by his
  vehicle by mass (`detach` in drive.js; a bike's rider thrown: `throwRider`). Strings `src/i18n-cars.js`. Check: `tests/v039.mjs`.
- **0.38.0 phone touch + locks** (owner 2026-12-09): the phone's touch pad on foot, PUBG-style (`src/touch.js`, `touchPlay` / `TCH` in main.js,
  `lookBy` / `player.touch` in player.js): the stick only runs (camera-relative, no turn on the spot, no camera drift), a finger dragged
  on the picture (right 65 %) turns the camera. **Locks:** old models have a key lock (tier 1, picked, 2-4 pins), modern ones an
  electronic lock (tier 2 / 3, hacked from WAiNK, the doors open when the code is through, no pick); the pick screen has a tube + LED
  per pin, picks-left icons and a tick when the pick is on the pin's place (`lock.ticks`; `src/sim/locks.js` `pinsOf`). Strings in
  `src/i18n-act2.js` (`lk_*`, `wk_lock`). Test `tests/touchlock.mjs` (replaces the pre-0.38 `tests/locks.mjs`).
- **0.37.0 spy contracts** (owner: missions that use the drones): src/sim/spy.js, taken at a drone shop's counter (rows sp0..sp3; `jobs.kind 'spy'`, one at a time, the taken row cancels): meet 900 DH (quad, film two men 15 s from 15-60 m), tail 1400 (quad, follow the man in red; 20 s out of view loses him), survey 1100 (plane, three sites), ear 1200 (RC car beside two men, outside the lookout's cone). The quad's camera tilts and zooms on the target while it has it (spyCamera). Test tests/spy.mjs.

**0.36.0 drone shops** (owner: "they need to be bought from shops"): kind 'drones' (Aéro Détroit, Pixel RC; their own room 'hobby' with the real models on tables; spread last in src/sim/places.js so older places keep their spots); quadcopter 3000, plane 4500, RC car 1200 DH; kept as 'rc0'..'rc2' in shops.owned (saved with `own`); the trunk offers only what he owns. In `?dev` all are his unless `&rcshop`. Test tests/droneshop.mjs.

**0.35.0 drone screen** (`ui/rchud.js`): battery (240/300/360 s, recharges in the car), signal, range, speed, height,
  warnings at 80 / 92 % range and 25 / 10 % battery; drone, him and the range ring on both maps. Test `tests/dronehud.mjs`.
- **0.34.0 locked cars** (`sim/locks.js` tiers by model/paint/place, `ui/lock.js`): pick (left stick angle, right stick down /
  ZR / ▲ turns), immobiliser hacked from WAiNK (arrow codes, stick flicks), traffic drivers lock up unless a gun is out.
  Own / left / mission / depot / police cars open. Off in `?dev` unless `&locks`. Test `tests/locks.mjs`.
- **0.33.0 harder police**: search 30/45/75/115/170 s, slower inside the search circle (`ZONE`, `IN_ZONE`), cars and helicopter
  search the way he went, `SIGHT` up to 140 m, up to 7 cars, faster, roadblocks every 13-28 s.
- **0.32.0 drive-in repair garages** (`world/bays.js` 7 spots + walls, `sim/bay.js` roller door): repair, 7 paints, engine /
  brakes / tyres / armour (3 levels, `drive.up`, saved with his cars). Unseen when the door starts down: a new colour loses
  the police. New bay spots must be checked against `ch.lots` polygons. Test `tests/garagebay.mjs`.
- **0.31.0 three age groups** (owner 2026-12-07): `sim/age.js` v 2 under 16 (default; also for answers saved before, `g: 2`
  marks new ones), 3 16-17, 1 18+. `age.love` (16+): romance (Salma); `age.kid` (not 18+ or unknown): clubs, blood, Ghost.
  New romance entry points must check `age.love` (`romanceOff`). Dev without `?age` and nothing saved: 18+. `tests/age.mjs`.
- **0.30.0 RC vehicles + his car kept where he left it** (owner 2026-12-07): `sim/rc.js` (quadcopter, RC plane, RC car;
  camMode 7, `airK` 2), taken from the trunk of any own vehicle (ZR / remote CH +; not with a gun out). `sim/garage.js`
  saves where each own vehicle stands and its condition (`out`, `restoreOut`); burnt out = towed home at 15 %. Tag on both
  maps (`ownTag`). Check: `tests/rc.mjs`.
- **0.29.0 Act 1 finale** (m16): the airport, the Cessna, over the Kasbah, ditch off the beach, swim (steps `plane`, `pfly`,
  `ditch`).
- **0.28.0 the airplane** (owner 2026-12-07): a Cessna at Ibn Battouta airport (`world/bases.js` BASES[2]: compound,
  runway; guards in `sim/military.js`), flown by `sim/flight.js` (stabilised / manual; radio-transmitter sticks). camMode 7 is
  any aircraft, `airK` in main.js says which. Models `tools/air-models.mjs` -> `assets/air/` (also quad, RC plane, RC car for
  next step), loops `tools/audio-air.mjs`. Check: `tests/plane.mjs`. Far west of the airport only the tile row z 6332..6588 exists.
- **0.27.0 Act 2 rework** (owner 2026-12-07: boat and helicopter introduced in Act 2, multi-step, doable): m19 boat + swim,
  m29 and m33 helicopter, m30 boat + swim + base infiltration; m21, m26, m27 longer. Ids and order unchanged (saves keep place).
  New steps in `sim/missions.js`: `swim`, `near`, `board`, `fly`, `land`, `out`, goto mode `ashore`, `disguise 2` (army).
  Boat steering had been reversed: `boatInput` passes `-steer`. Tests: `tests/act2play.mjs` plays m19/29/30/33 by controller
  (ONLY=..), `tests/missions.mjs` teleport bot. A teleported helicopter needs `ground = false` in tests.
- **0.26.0 two military bases** (owner 2026-12-07: "military guards in military bases; the helicopter only there"):
  `src/world/bases.js` (navy at the port, air base at Oum Banin; our own design, no photographs found; walls and buildings are
  collision-only lots, `mil: 1`; move a base by its x / z), `src/sim/military.js` (soldiers, "Seen" meter, alarm = fire + 3
  stars, uniform passes, taking off raises it; the helicopter waits on the pad and is gone when left elsewhere; `mil.hold` for
  a mission). Open fields inside a tile now get dry ground (`fillHoles`): the water showing under the city there is gone.
  Fixed: `storyHooks.wanted` threw in the helicopter / a boat. Test: `SDK=... node tests/bases.mjs <out>`.
- **0.25.1 inland "sea"**: a built tile can have no drawn ground inland (open fields); `openSea` called that sea, so he dropped
  under the city and swam (0.25.0). Now high terrain (> sea + 8 m) is land. (Those holes still SHOW the water far below: an
  older rendering gap, not fixed.)
- **0.25.0 getting off boats, swimming** (owner 2026-12-07: "in the boat I could not get out"). Cause: `playCtx()` had no case
  for the boat (camMode 6), so no controller button did anything there (the old boat test used only the remote's OK). A: onto a
  quay within 14 m, else over the side. Swimming (`player.swim`): where `openSea` is true; stroke pose `buildSwim`
  (fight/pose.js); climbs out up to `CLIMB` m; boats are solid to a swimmer; no fighting or jumping; agents stop at the shore.
  Test: `SDK=... node tests/swim.mjs <out>`.
- **0.24.0 orders, one thing to a button, solid people** (owner 2026-12-05). Salma: "wait here" is always offered and holds a
  spot (`rel.pt.wait`, saved) through his driving, rooms and long distances; "see you" sends her home; "let's go" only closes
  the talk. Her double in the car after getting out: `paxSeat()` ran only while driving, so it runs every step now. Controller:
  ZR (the fire button) talks without a gun and fires with one, never punches; Y strikes; ZL aims only; A is places and vehicles
  (it talks only with a gun out, or the fire button unset). The prompt shows the button that works. People within `SOLID` (45 m)
  are pushed out of buildings and cars (`world.solid`, set by player.js); agents out of moving cars too. 0.24.1: and out of lamp posts, signal poles, trunks and
  café tables (`chunk.posts`, `pushPosts`; people only, not the player). Suspension 30 % firmer
  (owner: "too soft"): `FIRM` in vehicle.js (same ride height, same damping ratio), the drawn body's leans / 1.3 and `SUS.w` 10.
  Already failing on 0.23.0 too (not looked into): aim.mjs jump, impact.mjs rifle, suspension.mjs traffic (0 samples);
  jumps.mjs needs bot_log/drive/report.json. Test:
  `SDK=... node tests/salmaorders.mjs <out>` (a fake pad; must print "all passed").
- **0.23.0 shorter loading, a detail guard, the boats made real** (owner 2026-12-05). Loading lifts when the tiles within
  `NEAR_TILES` (120 m) and the detail within `NEAR_DETAIL` (60 m) are built; the rest comes while he plays. 30 lock off and
  a 22 ms building budget under the cover. `detailGuard`: on 30 fps with the resolution already at its smallest and >10%
  late, the near-detail, car and people detail distances go to 0.7 (stats show ◇). Bug reports carry `times` (boot steps,
  loading covers) and `detailCut`. Ambience: a street recording without music (freesound 451118).
  Boats: the 0.17.0 slips had two boats under drawn ground and one in open sea, and `tests/boat.mjs` passed anyway (it
  never looked). Now four moorings on real quay edges (`MOORS`, found from the tile walls), water = what is drawn as sea
  (`openSea`), boats on both maps, the map shown at the wheel. **Rule: a test of something visible looks at the picture and
  checks it against what is drawn.** Checks: `tests/boat.mjs`, `tests/perfload.mjs`.
- **0.22.1 music from some buildings** (owner 2026-12-05: "the ambience alone, without music; music added sometimes near a
  building, not all the time nor all buildings"): `src/audio/streetmusic.js` = half the cafes, a third of the clothes shops
  (open) and a house window here and there (09:00-23:30), in spells of 150 s, four in ten with music; the places' own tracks,
  quiet and muffled, within 24 / 18 m; not in a car, flying, on a boat or with his own music playing. Open night clubs are as
  before. **Still to do:** `loop/amb_city` is a recording with a radio all through it (451117): a music-free one needs a new
  download (asked). Check: `tests/streetmusic.mjs`.
- **0.22.0 Salma behaves like a person** (owner 2026-12-04: "she never spawns from nowhere and never disappears, comes and
  goes walking and says what she is doing; she can't leave me mid walk / drive / mission: only mission done, arrested or
  killed; she can't follow a runner far; reacts to what I do only sometimes; reminds the mission, on arriving, reacts at the
  end"). `src/sim/salmawalk.js`: appears only out of sight, walks the streets (`goTo`), leaves with `walkOff` (taken once
  unseen). Partner: no time / police / wound exits; mortal (P.hp 160); goes only sent home, after a mission once PT_LONG (480
  game min) out, arrested, or killed; left behind she catches up from round a corner; waits during boat / helicopter; state
  saved ('p'). `agents.js` LEASH 11 / ROAM 9. `src/sim/salmatalk.js`: reactions (chance + cooldown), mission start / objective /
  arrival / end; story objectives recorded as `obj_<mission>_<objective>` (tools/voice-lines.mjs reads assets/missions).
  Also fixed: the story's "mission passed" banner (two statements sat inside a comment). Checks: partner, salma, romance.
- **0.21.1 the kick its own button** (owner 2026-12-04: "the kick button is not on the list"; he chose X): `kick` is a foot
  action (index 17, X by default), listed under Strike in Settings > Controls and in the foot pad hint; the jump moved to B.
  Saved pads are migrated (jump on X with B free -> jump B, kick X; else kick X or R3 if free). Unbound, the jump button
  kicks as before. Still only with the fists and someone in reach (kickTry).
- **0.21.0 a helicopter he flies** (owner 2026-12-04: "add a small helicopter that can be driven by the player and add it to
  dev mode to spawn for tests, get a 3d model and audio for it"): Developer tools > Spawn a vehicle > Light helicopter
  (`spawnChopper`). A downloaded model (Omkar_suryavanshi, CC BY 4.0, credited on the title screen and in
  `assets/LICENSES/heli-model.txt`; `tools/heli-model.mjs` -> `assets/heli/light.bin`, 12k / 4k triangles + rotors),
  flight in `src/sim/chopper.js` (camMode 7: rotor spool, climb / sink / forward / turn, hovers when let go, stopped by
  buildings, lands on streets and roofs, out only on the ground; remote: arrows, CH + / - steps, Play view), two CC0
  Robinson R44 recordings (`tools/audio-heli.mjs`). It is not solid to cars or people and not saved. The police
  helicopter is still its own (`src/sim/heli.js`). Check: `tests/chopper.mjs`.
- **0.20.0 real crash sounds and backgrounds** (owner 2026-12-04: sounds for crashes on different surfaces, "the ambient
  sound is just noises, get some real made sound"; **never add a sound over 2 MB**): `impact(strength, kind)` in
  `src/audio/sound.js` plays by what was hit (`drive.hitKind`: wall, car, two-wheeler, bus / truck, person; hard above
  ~19 km/h into it, glass above ~23), metal scraping and sliding tyres (`drive.scrape` / `drive.slide`). The city's single
  noise loop is gone: street / medina / harbour recordings by where he stands (`place()` in main.js, loaded when first near,
  two kept decoded). All CC0 Freesound, made by `tools/audio-street.mjs`. Lamps, trees and bins are not solid: no sound of
  their own. Check: `tests/crashes.mjs`.
- **0.19.0 inside the car, and the cars' glass** (owner 2026-12-04: "visibility nice and well made, not the current cuts ...
  fix the cars 3d models so they look better both from inside and outside, the glasses appear nice shapes"): from the driver's
  seat the body is drawn only ahead of the windscreen's foot (`cabinCut`; CAR_FS discards the rest, `u_fpv` = 10 + the cut) and
  the cabin is its own model per style (`buildDash` in `src/world/cockpit.js`, part 17: soft cabin light): moulded dashboard,
  slim pillars, rounded windows with seals, headliner, door panels, seats, mirrors in and out, rear window, wipers; his own
  wheels not drawn inside. Outside (not the C3, bus, trucks): windows are smooth outlines found per pixel (parts 18 / 19,
  `roofLine` / `glassTop` / `glassBot` in car.js carry the edge distances), the open door's glass follows them; shaped lamps and
  grille (they had stood hidden behind the end caps), rounded mirrors, deep red tail lamps, the van's rear windows.
- **0.18.0 buses and big trucks** (owner 2026-12-04: "add buses and big trucks and make them ridable like cars"): the city bus
  drivable (style 8; its door on the right front, the driver's seat on the left), a box truck (11) and a tipper (12) shaped in
  `src/world/truck.js`; heavy rear-driven diesels (0-50 in ~10 s, 83-94 km/h, turning circles 13-19 m); `isBig(si)`, per-style
  door side / seat in `doorDims` (car.js), he walks round the nose when on the wrong side (`around` in enter.js), longer
  collision shape, chase camera further and higher, driver's view with a dashboard; no resprays or inDrive rides in them.
  Ten parked round the city (`src/sim/depots.js`: bus at Iberia, trucks near the start, Casabarata, ...), two lorries in
  traffic, Developer tools > Spawn a vehicle. wreck.js's engine tables sized to the styles (were 10: the C3 had none).
  Check: `tests/trucks.mjs`. His 0.17.17 report: the C3 scan loads on the TV (`c3` 2048).
- **0.17.17 spoken people** (`tools/voice-lines.mjs` -> `tools/voice-lines.json`, `tools/voices.py`, `src/audio/voice.js`
  `talkVoice` / `bark`): strangers in four voices per language (m0 m1 f0 f1), Salma in her own; emotions by pace / pitch /
  loudness / a slight tremble (no distortion: the owner found effects unclear); Arabic has only a man's Piper voice (women =
  pitched up). Police radio: clear voice, key click, faint static, end beep. After changing spoken texts run
  `node tools/voice-lines.mjs` and push: the Action `voices.yml` regenerates (~18 min) and commits as voice-bot; `git pull`.
- **0.17.16 talking, immersive; Salma face to face, and beside him** (`src/sim/talk.js`, `romance.js`, `src/i18n-salma.js`):
  cinema bars, subtitle, up to four lines on the four directions = the pad's face buttons (A best, X risky, Y next, B leave) and
  the remote's arrows (OK = the best). Lines are picked by the moment: witness; gun out (threaten / rob); heated (calm down /
  provoke); frightened; else the two best + a taunt. LT with empty hands also opens a talk. Salma: at her cafe's terrace
  17-23 h, "Talk to Salma", walk with me / job / wait / tea / patch me up...; as partner she attacks whom he attacks (`mark` in
  combat.js; fists, her pistol if he or the target has a gun), shouts, and catches up when left behind. Fixed: tea / sleep set
  health to NaN (main.js used the renderer's `stats`; the character's is `CS`). Tests: `talk.mjs`, `salma.mjs`.
- Tests on the owner's PC: use its graphics chip (`--use-angle=d3d11`), not SwiftShader (it loads the processor), one at a time.
- **0.17.15 three more Mixamo kicks + kick combos:** clips `round` (the long one, from ~2 m), `mma` (high round, finisher),
  `snap` (quick body kick); `CLIPS` in `tools/people.mjs` may give `[from, to]` frames. `kickMove` in fight.js picks the kick
  button's move (far: round; else snap -> kick -> mma by place in the chain); `kicked: true` moves don't count for `shortMax`.
  Only `mma` and the lunge have `knock` (others knock only as a third blow). COMBAT.md STATUS.
- **0.17.14 Mixamo clips** (owner's files): `tools/lib/fbx.mjs` + `mx:` clips in `tools/people.mjs` (files in `raw/mixamo/`, not
  committed: re-running needs them) -> clips `power` / `kick`; `MOVES.power` (the combo's third blow), `MOVES.kick` (X with the
  fists and someone in reach: `kickTry` in fight.js, else jump), NPCs `reachMove` in agents.js. COMBAT.md STATUS.
- **0.17.13 his C3 on the TV** (owner's PC screenshots of the scanned C3 vs the TV's plain white car): the TV never loaded the scan
  (`c3` false in every report since 0.17.6; `loadC3` swallowed the error and `car.js` then builds the plain stand-in). `loadC3` now
  loads the mesh and the photo apart, the photo at 2048 then 1024 (onload, not only `decode()`; a GL error on upload = next size),
  and keeps the error: bug reports `cars.c3` = the size used (+ what failed first) or the errors, `cars.c3pre` = a GL error left
  before it (the old 1281). Next: his report's `c3` line.
- **0.17.12 fist auto aim** (owner: punches missed, jabs thrown out of reach): `targetNow` / `choose` / the tracking in `fightTick`
  / the lenient gate in `tryHit` (`src/sim/fight/fight.js`; `TUNE.faceRange`, `hitSlack`, `hitCone`, `turnRate`, `slide`). Also
  `SK.carQuality(q)` (dev): the car models' detail switched live. The owner's 0.17.11 car report: the TV's car self-test matches
  SwiftShader at the same car detail and hour (66,27,34 vs 67,27,34): the TV draws cars right; the "flat white" car is white
  paint blown out (fix offered: white / silver toned down, trim stronger; not started).
- **0.17.11 knockdowns made rare** (owner: a fist fight is long): `staggers()` in `src/sim/fight/fight.js` gates every fist
  knockdown (player's and NPCs') by a balance meter (`bal`, `TUNE.knockBal` / `balDecay` in `moves.js`): about two combos first.
- **0.17.10 street fighting, Stage 2 part 1** (owner's scope in COMBAT.md): a 2 m reach punch (`MOVES.lunge`, UAL2 `Melee_Hook`),
  knockdowns with `Hit_Knockback` + `LayToIdle` (`knockDown` / `stepKnocks` in `src/sim/fight/fight.js`, `P.knock`), smarter target
  choice, and every fist NPC uses the same moves (`fistStep` in `src/sim/agents.js`). `tools/people.mjs` reads UAL2 (`2:` names;
  its zip goes in the `Cld` release). Kick pending (owner's Mixamo files). Check: `tests/fight.mjs`. COMBAT.md STATUS.
- **0.17.5** (owner: the fighting arms too close to the body from the game's camera): wider guard and rear hands, elbows out,
  less blading, the fist's centre on the forearm's line (a straight wrist, `fistRest` in `src/sim/fight/pose.js`); lab camera
  "above". COMBAT.md STATUS.
- **0.17.2 street fighting, Stage 1** (owner 2026-12-03; the plan and its STATUS: **`COMBAT.md`**, read it before any fight work;
  one stage at a time, only on the owner's word): his fists on one button (attack, Y) with combo memory: a planted jab, cross and
  lead hook built per frame into live rows (`src/sim/fight/`: `moves.js` the data and every tuning number, `pose.js` hips-first
  pose with the feet locked by IK, `fight.js` buffer / chain windows / step in / contact-time hit / hitstop / reactions); the
  fight lab (`src/ui/fightlab.js`, Developer tools > Fight lab or `?dev&fightlab`: dummy, slow motion, pause, step, overlay,
  numbers, keys C camera / R dummy); `LIVE` 20; fixed `uploadLive` binding the pose texture on whatever unit was active. Owner:
  X = kicks in Stage 3 (clashes with jump today). Dev: `SK.fighter`, `SK.fistInput`, `SK.fightDev.force`, `SK.lab`,
  `SK.labDummy(d)`, `?nodesync` (whole-frame screenshots). Check: `tests/fight.mjs`.
- Next (the plan of every phase: DESIGN.md section 14; the list: `todo.md`): the owner's Step 4 (Detailed 30 steady on the TV,
  garbage while driving, the city bot's counts, recordings), then the advanced NPC intelligence (`docs/npc_ai_request.md`);
  Phase 4: Act 2 built (0.17.0); next its systems left in DESIGN.md 14 (a garage to buy, side activities set 2, the phone's extras).

### Build and checks

- Release: bump `version` in `mypc-app.json`, then `npm run build` (esbuild -> `dist/game.js`, commit it; `tools/stamp.mjs`:
  `?v=` in `index.html` / `probe/index.html` and `VERSION` in `probe/probe.js`; `--check` only checks). `npm install` first.
- City data (only when the map changes): `node tools/import-roads.mjs && node tools/build-city.mjs && node tools/build-pvs.mjs`.
- Performance in the heaviest moments: `PWCHROME=... SDK=... node tests/perfchase.mjs <out> [light,detailed,ultra] [day,night] [s]` on the
  owner's PC GPU (one test at a time); compare runs with each other (before / after a change: `GAMEJS=` the old build).
- Browser check (Playwright, SDK from a local copy of `https://imad-os.github.io/g/sdk/mypc-sdk.js`, e.g. fetched from
  `raw.githubusercontent.com/imad-os/g/main/sdk/mypc-sdk.js`): `SDK=... node tests/look.mjs <out>` (must print "all passed"),
  `SDK=... node tests/gc.mjs` (no garbage collection in steady state), `SDK=... node tests/play.mjs <out>` (on foot by day and
  night: minimap, walking, the browser's memory flat), `SDK=... node tests/ring.mjs <out>` (the fight club: crowd, screen, a win,
  a knockout, a forfeit, closed by day), `SDK=... node tests/bike.mjs <out>` (two-wheelers: on, ride, lean, off, a crash, night; `?dev&inputlog` keeps every input in `SK_INPUT`),
  `SDK=... node tests/weather.mjs <out>` (each kind of weather: sky, fog, the Weather row),
  `SDK=... node tests/club.mjs <out>` (Le Phare inside: in at the door, the hall by night, the walls, the safe, out again),
  `SDK=... node tests/door.mjs <out>` (getting in and out through the door, seen in the seat), `SDK=... node tests/audio.mjs <out>` (Settings > Audio, en / ar),
  `SDK=... node tests/grip.mjs <out>` (each weapon held, standing and aiming, from the side; long guns get a live pose),
  `SDK=... node tests/business.mjs <out>` (the club and the cafés: locked, bought, takings, improvement, fronts, save),
  `SDK=... node tests/wreck.mjs <out>` (vehicle condition: a crash, haze, smoke, fire, getting out, the tank, death inside, shells),
  `SDK=... node tests/controls.mjs <out>` (a fake controller: the stick on foot and in the car, B, the right stick, Settings > Controls and its button panel, Missions + the GPS, en / ar),
  `SDK=... node tests/story.mjs <out>` (Act 1: texts in 4 languages, places on the streets, m4 / m6 / m10 / m12 played: cutscene, pickup, tail, chase, robbery),
  `SDK=... node tests/pvs.mjs <out>` (the visibility
  table hides nothing that shows), `SDK=/path/mypc-sdk.js node tests/probe.mjs <out folder>`
  (a short `?quick` run: title, start, pause / resume, results, send, Back, Arabic; must print "all passed";
  `FULL=1` = the real length). The cloud has no GPU (SwiftShader): frame rates only mean something on the TV.
- Address for the App Store Manager: `https://imad-os.github.io/g_straingkings/` (GitHub Pages: main / root).
