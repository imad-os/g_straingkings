# Open-world crime game for My PC: plan and technical design (Phase 0)

**Strait Kings** (id `strait-kings`, repo `imad-os/g_straingkings`): a brutal open-world crime game set in **Tangier**,
on its real streets, with real district and street names. Every person, gang, police unit, business and brand in the
story is fictional (a "work of fiction" line on the title screen). Owner decisions of 2026-11-27 are in section 17.

Priority order whenever two things conflict:
1. the My PC guide's MUST rules
2. a steady 60 FPS on low-end Tizen 8 TVs
3. gameplay quality
4. visual quality

A higher priority is never broken to serve a lower one.

---

## 1. What we build, in one paragraph

A third-person open-world crime game in Tangier. You can walk, drive, steal cars, fight,
shoot with aim assist, get chased by police and play through about 10 hours of story missions. Traffic, crowds, café
terraces, nightlife, day and night and weather make the city feel alive. The roads come from OpenStreetMap through the
**g_taxi** repo, used **only as a starting point**. Everything else is new and owned by this repo: city blocks, taller
buildings placed with real zoning logic, alleys, props, interiors, characters, missions and the engine. The whole game
downloads in about 10 MB, because the city is generated on the TV at run time instead of shipped as meshes.

## 2. Where the map comes from, and what we change

**Source data:** g_taxi (OpenStreetMap, ODbL 1.0, credited in the game), copied **once** into this repo by
`tools/import-taxi.mjs`. After that, this repo owns and edits its own copy. Nothing at run time depends on g_taxi.
(g_worldsim was checked too. It is a small generated survival world with no city road network, and the owner confirmed
g_taxi was meant.)

| What g_taxi has | Measured | What we do with it |
|---|---|---|
| Main roads + named streets | 5,575 segments, 3,985 junctions, ~455 km, 9.4 × 5.8 km box | Keep as the base network, after the taxi's road-bot fixes |
| Raw OSM extract (`osm/roads.json`) | ~1,550 km residential (1,215 km unnamed), 58 km living streets | Add the unnamed streets and old-town lanes that the taxi dropped, in the play area only: denser blocks, real alleys |
| Buildings | 16,557, of which only 867 are real OSM footprints; the rest are random 8–15 m boxes along streets with empty block interiors. **76 % are 3 floors or fewer** (12 m), only ~450 are over 20 m | **Replaced entirely** by the block / lot / zoning generator below |
| Terrain | 12 m height grid (AWS Terrain Tiles) | Keep (hills matter: cliffs, the old town on its hill, the bay) |
| Coast | OSM coastline | Keep: sea, beach, port quays |
| Area names, fuel stations, traffic lights | 23 areas, 18 stations, 82 light sets | Areas become the **districts** (real names); lights are kept and extended; stations become gameplay spots (respray, fuel, shops) |

**Road edits are data, not hand-edited binaries:** `data/road-edits.json` (add, remove, re-class or reconnect a segment)
is applied by the build, so every change can be reviewed and repeated. A road-check bot (the same idea that worked in
g_taxi, rewritten here) drives every route and reports holes, height jumps and dead ends with a picture each.

### 2.1 Districts (real names, owner decision 2026-11-27)

| District | Real areas | Look and building logic | Story role |
|---|---|---|---|
| **Medina & Kasbah** | The old town and its citadel | Whitewashed cubes, 2–4 floors, flat roof terraces, lanes for walking only, rooftops connected for chases | Start; home turf; markets at night |
| **Centre-ville** | Boulevard Pasteur, Place de France, Iberia | Continuous street walls, 6–12 floors, arcades on the ground floor, shop signs; **towers up to 25 floors** around the main boulevard | Business, banks, first heists |
| **Corniche & Malabata** | The bay avenue to the eastern headland | Hotels 8–16 floors facing the beach, palm promenade, clubs | Nightlife, Act 2 |
| **Port** | The port, the station area | Warehouses 8–14 m, containers, cranes, ferries | Smuggling, car export |
| **Marshan & La Montagne** | Marshan, the western hills, Sidi Amar | Villas 1–3 floors behind garden walls, pools, cliff roads | Rich families, Act 2–3 |
| **Bni Makada & the south** | Bni Makada, Casabarata, Moulay Ismail, Charf | Dense 3–5 floor concrete houses, rooftop rebar, satellite dishes, markets | Street crews |
| **The west** | Moujahidine, Val Fleuri, Dradeb, Mesnana | Newer 5–12 floor apartment blocks, wide avenues, a stadium | Mid-game |
| **Mghogha** | The industrial zone, El Balia | Factories, yards, chop shops, long straights | Races, Act 3 |

Districts open up through the story: police checkpoints with barriers at district borders, lifted by missions. This is
also how streaming and difficulty are controlled.

### 2.2 Taller, logical buildings (the generator)

Built offline in Node **and** again at run time from the same code, so both always agree:

1. **Blocks:** the faces of the street network (polygonise the road centre lines, then shrink each block by the street's
   half width + pavement). About 4–6k blocks.
2. **Lots:** each block is split recursively along its longest side into lots that face a street (12–30 m frontage,
   12–20 m deep). Old-town blocks are also split by 2–3 m lanes. Parks, squares, beach and yards come from OSM land use,
   which the GitHub Action can fetch (the cloud container cannot reach Overpass).
3. **Archetype per lot** from the district's mix: perimeter apartment block with a courtyard, tower on a podium, hotel
   slab, old-town house, villa with a garden wall, warehouse, café or shop row, landmark.
4. **Floors** = district base × distance to the district's centre (1.0 at the core, 0.6 at the edge) × street class it
   faces (main roads ×1.3, back streets ×0.8) + 1 floor on corner lots + 2 on squares and roundabouts, then **smoothed
   inside each block** (neighbours differ by 2 floors at most, so street walls look planned, not random). Hand-placed
   landmarks override this: the tallest tower, a lighthouse, minarets on the skyline, the stadium, port cranes.
5. **Mesh:** a footprint extruded per floor band, with setbacks, a parapet, balcony slabs, ground-floor shop fronts or
   arcades, and roof props (water tanks, dishes, laundry lines, terraces). 60–300 triangles per building. Windows are
   drawn by the shader, not modelled (section 4.3).

Result: block interiors are filled, streets are lined end to end, and the skyline rises toward the centre and the
corniche, as in a real city.

## 3. Technology choices (and why)

| Decision | Choice | Why |
|---|---|---|
| Renderer | **Own lean WebGL 2 renderer** (~40 KB) | Zero allocation per frame is guaranteed by design, not hoped for. Very low CPU cost per draw call (flat sorted draw lists, VAOs, uniform buffers, no scene graph), which matters most on weak TV CPUs. Only the features we use: instancing, texture arrays, GPU skinning, fog. three.js is ~170 KB gzipped, walks a scene graph every frame, and its allocation behaviour is hard to prove |
| Language / build | Plain JavaScript (ES2022) modules, bundled by **esbuild** to one classic script (`--format=iife --target=chrome108`) | Guide rules: classic scripts, Chromium 108, works in the USB offline copy |
| Physics | **Own 2.5D physics** | Streets are a 2D problem with heights: walls are 2D segments from building footprints, height comes from the road surface or terrain, bridges keep a layer. Far cheaper than a 3D engine, deterministic, no allocation |
| Driving | Vehicle model ported from g_taxi's `core/vehicle.js` (the owner's own code, pure maths, already tuned for feel), rewritten into our structures | Proven arcade-realistic feel; automatic gearbox only here |
| Data | Typed arrays, structure of arrays, fixed-capacity pools, generation-tagged ids | No `new` in the loop; cache friendly |
| City | Generated on the TV from compact roads + blocks + districts (section 2.2) | The only way a whole city fits in ~10 MB |
| Compression | Our binary files are stored gzipped and unpacked with `DecompressionStream` (Chromium 80+) | GitHub Pages does not compress `.bin`; also works in the USB copy |
| Audio | Mostly synthesised (engines in an AudioWorklet as in g_taxi, guns, impacts, footsteps, ambience); music for the radio as small compressed files streamed through `<audio>` | Download size, no big decode spikes on the TV |
| Text | DOM for HUD text, menus and subtitles (the browser shapes Arabic correctly); WebGL for the world, minimap and big map | Arabic shaping for free; DOM written only when a value changes |

## 4. Rendering design

### 4.1 Streaming and level of detail

| Ring | Tile size | Distance (Performance / Balanced / Quality) | What is drawn |
|---|---|---|---|
| LOD0 | 128 m | 0–160 / 0–240 / 0–320 m | Full buildings with facade shader, roads with markings, props, parked cars |
| LOD1 | 512 m | to 450 / 700 / 1000 m | Simplified building boxes (same shader, cheaper path), roads as flat strips, no props |
| LOD2 | 1024 m | to fog end 600 / 1000 / 1600 m | "Skyline": one hull per block at its average height, terrain, sea |

- The city box is 74 × 46 LOD0 tiles (~1,600 not empty). Each visible tile is **2–3 draw calls** (buildings, ground and
  roads, alpha props), merged at generation time.
- **Generation is time-sliced:** at most 2 ms per frame, into a pooled GPU buffer allocator (fixed-size slabs, reused,
  never freed during play). The start district is built during loading. At 100 km/h a 128 m tile is crossed in 4.6 s,
  and a tile takes about 5–8 frames to build, so there is plenty of margin.
- **Occlusion: a precomputed visibility table (PVS).** Offline, for each LOD0 tile, rays are cast at eye height across
  the generated buildings and terrain to list which tiles can be seen from it (about 25 bytes per tile, ~85 KB for the
  city). In a street canyon this removes most tiles. When the camera is above the roofline (a hill, a jump, a rooftop) the
  table is skipped and only frustum and distance culling apply. A test compares it against brute-force rendering, so it
  can never hide something that should show.

### 4.2 Draw call, triangle and memory budgets

| Budget | Performance | Balanced | Quality |
|---|---|---|---|
| Draw calls per frame | ≤ 120 | ≤ 180 | ≤ 250 |
| Triangles per frame | ≤ 150k | ≤ 250k | ≤ 400k |
| Texture memory | ≤ 40 MB | ≤ 64 MB | ≤ 96 MB |
| Geometry buffer pool | 40 MB | 56 MB | 72 MB |
| JS heap (steady, flat over 2 h) | ≤ 120 MB | ≤ 140 MB | ≤ 160 MB |

Typical Performance frame: city tiles ~40 draws, LOD1/LOD2 ~15, terrain/sea/sky 3, instanced props ~10, vehicles
(instanced per model, bodies + wheels) ~16, crowd 2–4, hero characters 1–6, particles/decals/light pools 4,
minimap 2. About 100 in total.

### 4.3 Shaders and lighting

- **8 programs in total,** all compiled and linked at load (`KHR_parallel_shader_compile` where available) so there is
  never a compile hitch in play: facade, ground/road, lit generic, instanced props, skinned, crowd (baked animation),
  unlit/additive (sky, particles, light pools), sea.
- **Facade shader:** windows come from the building's UV in metres (floor height × bay width), a per-window hash picks
  the curtain colour and whether it is lit at night (more lit in the evening, fewer after 2 am, per district). 8 facade
  styles in a small texture array. Shop signs use original names drawn once into an atlas with Canvas 2D at load.
- **Time of day:** one 24-entry table (sun direction and colour, sky gradient, ambient, fog colour), interpolated once per
  frame into a uniform buffer. Default: one game day = 48 real minutes (`app_config.dayMinutes`).
- **Light without real lights:** sun + hemisphere ambient; ambient occlusion baked into vertex colours at generation
  (darker at street level in narrow canyons, at the base of walls); night = emissive windows, neon signs, and instanced
  **light pools** (additive decals) under street lamps and in front of headlights.
- **Shadows:** blob shadows for cars and people on every preset. Quality only: one **cached** 1024² sun shadow map of
  static buildings around the player, refreshed in slices when the sun or the player has moved enough. Never re-rendered
  every frame.
- **Fog** (distance + height) hides the end of the view and gives the sea haze of the Strait. The Spanish coast is a far
  silhouette on the horizon.
- **Rain:** darker wet roads, streaks of headlight and neon reflections (stretched additive quads, not real
  reflections), drop particles from a fixed pool, puddle splashes on Quality.
- **No post-processing on Performance:** the canvas is rendered at 960×540 and the browser scales it up (free).
  Balanced and Quality render into a framebuffer at a dynamic size and upscale in one pass.

### 4.4 Characters and crowds

- **Hero characters** (the player, mission people, at most 6 at once): GPU skinning with bone matrices in a uniform
  buffer, CPU blending between clips (walk / run / aim / shoot / melee / enter car...). Smooth and responsive.
- **Crowds** (pedestrians, police on foot far away): **baked animation textures.** Every clip's bone matrices are stored
  in a float texture; each person is an instance with (clip, time, colour variation), and the shader blends two clips.
  The whole crowd of one body type is **one draw call**.
- 2–3 base bodies (CC0 sources such as Quaternius and Kenney, each with its licence file) with variation from colour
  palettes, scale, hair and hats. About 40 animation clips, quantised.

## 5. Simulation

- **One `requestAnimationFrame` loop, fixed 60 Hz update,** cancelled in `onPause` and `onDestroy`. No `setInterval`.
- **Fixed pools:** traffic cars 48, pedestrians 80, police 12, projectiles 64, particles 512, decals 128, sounds 24.
  When a pool is full, the farthest item is recycled.
- **Simulation detail by distance:**

| Tier | Distance | Update | What runs |
|---|---|---|---|
| A | < 60 m or on screen | 60 Hz | Full physics, collisions, reactions |
| B | 60–150 m | 20 Hz | Lane following, car-following, simple avoidance |
| C | 150–300 m | 5 Hz | Moving along lanes with no physics |
| — | > 300 m and out of view | — | Despawned; new ones spawn out of view ahead on the network, density by district and hour |

- **Traffic:** lanes from the road class (2+2 on main roads), steering that follows the lane, a standard car-following
  model for speed, traffic lights (as in g_taxi), roundabouts, honking, swerving, fleeing from gunfire. Parked cars stay
  static and cheap until touched.
- **Pedestrians:** walk on a pavement and lane graph (pavements, crossings, old-town lanes, squares), with idle spots
  (café terraces, benches, bus stops, club queues at night). They react: flee, cower, fight back, or call the police
  (only a witness who saw the crime raises your heat).
- **Collisions:** car vs car = oriented boxes; car vs wall = segments; people = circles. People hit by cars play a
  knock-down animation with a slide, with no ragdoll physics.
- **Combat:** hitscan with spread and recoil; head / body zones from the capsule height. **Aim assist:** ZL locks onto the
  best target in a cone (angle, distance, threat), and a flick of the right stick switches target. Free aim has
  slow-down and magnetism near targets. Melee: light / heavy attack, dodge.
- **Heat (wanted level, 1–5):**

| Level | Response |
|---|---|
| 1 | One patrol checks it out |
| 2 | More cars, ramming |
| 3 | Roadblocks on the routes ahead (predicted on the road graph) |
| 4 | Armed unit, helicopter with a searchlight (Phase 4) |
| 5 | Special forces |

  To lose heat: break line of sight and leave the search circle on the minimap, hide, or use a respray shop.

## 6. Controls

Controller first, Nintendo button places, **by letter** (owner rule: A = OK, B = Back in menus). Every control is shown
on screen with `MyPC.gamepad.label()` names.

**On foot**

| Control | Job |
|---|---|
| Left stick | Move (push fully to run) |
| Right stick | Camera |
| ZL | Aim / lock on |
| ZR | Fire / attack |
| A | Action: enter a vehicle, talk, pick up, start a mission |
| B | Sprint (hold), dodge (tap) |
| X | Jump / climb |
| Y | Melee (hold for a heavy hit) |
| L / R | Previous / next weapon |
| L3 | Crouch (stealth) |
| R3 | Centre the camera |
| D-pad up / down | Phone (jobs, contacts) / skip a dialogue line |
| D-pad left / right | Holster the weapon / use a first-aid kit |
| − | City map |
| + | Pause menu (`ownMenu: true`) |
| Capture (17+) | Bug report (`MyPC.bug`) |

**In a vehicle**

| Control | Job |
|---|---|
| Left stick | Steer |
| Right stick | Camera, or aim while shooting from the car |
| ZR / ZL | Gas / brake and reverse (analog) |
| A | Exit the vehicle |
| B | Handbrake |
| X | Horn (siren in a police car) |
| Y | Change camera |
| R | Shoot from the car (auto-aim assist) |
| L | Look behind |
| L3 | Headlights |
| R3 | Centre the camera |
| D-pad left / right | Radio station |
| D-pad up / down | Phone / skip a dialogue line |

**TV remote alone (arrows + OK), also used for My PC's touch pad:** the "Easy controls" setting, switched on by itself
when a player uses the remote.
- **On foot:** the arrows move and the camera turns behind you by itself. OK runs the action the screen shows (enter,
  talk, start). With an enemy within 25 m, OK attacks with full auto-aim. Holding OK opens an action wheel, picked with
  the arrows: weapon, jump, crouch, map, phone, camera.
- **In a vehicle:** up = gas, down = brake / reverse, left / right = steer, with **Auto-gas** (the car holds the street's
  speed; up = faster) and **lane assist** (it follows the lane when you don't steer). OK = handbrake when fast and exit
  when stopped; holding OK opens the wheel (horn, radio, shoot, exit, camera).
- **Back** opens the game's own pause menu during play (Back twice quickly is My PC's menu). On the title screen,
  `onInput` returns `false` for `cancel`, so My PC's menu opens.
- **Touch pad:** sends the same actions, so the Easy scheme works on a phone. A phone in the Game controller's Buttons
  mode is a real gamepad and gets the full scheme.

## 7. Screens, HUD, languages

- Fixed internal resolution, scaled to any 16:9 window; portrait phones get `"orientation": "landscape"`.
- 10-foot UI: text at least 3.5 % of the screen height, nothing important within 5 % of the edges, focus shown as a
  thick yellow outline + scale-up. HUD size setting (as in g_taxi).
- HUD: health / armour, weapon + ammo, money, heat, minimap (WebGL: a city map texture made at load, rotated, with blips
  and the GPS route), mission text, subtitles. The big city map is WebGL with zoom, pan and waypoints.
- All text in `en`, `fr`, `es`, `ar` (fallback `en`). Arabic mirrors menus only; the world, numbers and minimap stay
  left to right. Story text is loaded per act and only in the player's language.
- `MyPC.announce` reads mission titles, pass / fail and menu titles aloud for the Voice Guide.

## 8. Saves (64 KB total)

| Key | Content | Size |
|---|---|---|
| `cfg` | Settings | < 0.3 KB |
| `auto`, `s1`, `s2` | Autosave + 2 manual slots (saved at safehouses) | ~2–3 KB each |
| `stats` | Lifetime stats | < 1 KB |

One slot is a versioned compact array:
- story progress: a mission index + a 512-bit flag field as base64
- money (integer), weapons and ammo (small integer arrays)
- garages: up to 12 vehicles × (model, colour, upgrades), 4 bytes each
- safehouses, districts and businesses as bit fields; collectibles as a 256-bit field
- position (decimetres, integers) + heading, game time, weather seed

No world state is dumped. Old versions are migrated forward on load.

## 9. Download budget (~10 MB)

| Category | Budget |
|---|---|
| Code (engine + game, minified, served gzipped) | 0.5 MB |
| City data: roads, blocks, districts, terrain, coast, visibility table | 1.4 MB |
| Characters: 2–3 bodies + ~40 clips, quantised | 1.2 MB |
| Vehicles: ~16 models, 2 LODs each, colour palettes instead of textures | 1.4 MB |
| Weapons + prop kit | 0.4 MB |
| Textures: facade detail array, ground, UI icons | 1.0 MB |
| Radio music (3 stations, short loops), streamed | 2.4 MB |
| Sound samples that synthesis can't do well | 0.3 MB |
| Text, 4 languages | 0.25 MB |
| Fonts (Latin + Arabic subsets) | 0.25 MB |
| Reserve | 0.9 MB |
| **Total** | **10.0 MB** |

The first load is ~5 MB (code, city, bodies, 6 vehicles, core sounds). The rest streams in after `MyPC.ready()`. The
build script fails if a category goes over its budget.

## 10. Graphics presets

The default comes from `info.quality.tier` (low → Performance, mid → Balanced, high → Quality); the player can change it
in Settings.

| Setting | Performance | Balanced | Quality |
|---|---|---|---|
| Target | 60 FPS guaranteed | 60 FPS target | Best the device holds smoothly |
| Internal resolution | 960×540 fixed | 960×540 → 1280×720, dynamic (aims for 14 ms on the GPU) | 1280×720 → 1600×900, dynamic |
| View distance (fog end) | 600 m | 1000 m | 1600 m |
| Full-detail radius | 160 m | 240 m | 320 m |
| Shadows | Blobs | Blobs | Blobs + cached sun shadows for buildings |
| Traffic cars / people | 20 / 24 | 32 / 40 | 44 / 64 |
| Particles | 128 | 256 | 512 |
| Rain drops | 300 | 800 | 1500 |
| Wet-road reflections | Darkening only | + light streaks | + streaks + sky tint |
| Screen shake | Off | On | On |
| Post-processing | None | Upscale only | Upscale + colour grade + vignette |
| Anti-aliasing | None | None | 2× MSAA if the probe shows it is cheap |

## 11. Frame budget (Performance, 16.7 ms)

| Main-thread work | ms |
|---|---|
| Input, game logic, missions | 0.5 |
| Player + vehicle physics | 1.5 |
| AI (traffic, people, police) | 1.5 |
| Animation (hero skeletons; the crowd runs on the GPU) | 0.5 |
| Streaming / city generation (only while needed) | ≤ 2.0 |
| Culling + draw submission | 2.5 |
| Audio parameters, HUD writes on change | 0.5 |
| **Total** | **≤ 9.0** (the rest is left to the browser and My PC's compositor) |

GPU: ≤ 12 ms at 960×540. **Garbage collections during play: zero.** A test runs the game for 60 s with GC tracing and
fails on any minor collection in steady state.

## 12. Profiling tools (so the owner can report back from the TV)

- **TV probe (first thing built in Phase 1, published on its own):** a 60-second page that measures, on the real TV,
  draw calls per frame at 60 FPS, triangle throughput, fill rate at three resolutions, float textures, baked-animation
  support, shader compile times and which music format the TV plays best (AAC or Opus). The owner pastes the result
  back. Every budget in this document is then confirmed or adjusted. If the owner already has TV numbers from an earlier
  benchmark (the `g_poly_becnhmark` repo?), those help too.
- **Debug overlay** (Settings > Debug, then L3 + R3 together): FPS, frame-time graph, 1 % low, hitches over 33 ms, draw
  calls, triangles, active tiles, generation queue, AI counts, heap MB. Drawn in WebGL with no allocation.
- **Benchmark route** (Title > Extras > Benchmark): a fixed camera path through the densest streets (Centre-ville, the Medina,
  Corniche) at driving speed with traffic and people, run three times: day, night, night with rain (40 s each, fixed
  seed). It produces a short text summary: device tier, preset, resolution; per pass the average FPS, 1 % low, worst
  frame, hitches, draws, triangles; heap at start and end. The summary is shown on screen, sent with `MyPC.report`, and,
  when the player presses "Send to developer", also with `MyPC.bug`, so it can be read back here with a small script
  (as `tools/bugs.mjs` does in g_taxi).
- **Between TV rounds:** Playwright runs in the cloud measure CPU-side numbers (JS ms per frame, GC count, draw count,
  memory over a long soak), plus desktop Chrome with CPU throttling as a stand-in. The cloud has no GPU, so GPU numbers
  always come from the TV.

## 13. The game

### 13.1 Story (original, mature, about 10 hours, ~47 missions)

Rayan comes back to Tangier after five years in prison in Spain and finds his younger brother's debt waiting for him.
Four powers fight over the city (all fictional):
- the **Harbour Union** (dock smugglers)
- the **Saha crew** (street crew of the south quarters)
- **the Consortium** (developers buying up the old town)
- **Brigade Nine** (a crooked police unit)

| Act | Districts | Missions | Summary |
|---|---|---|---|
| 1. Back in town | Medina & Kasbah, Centre-ville, Port | ~16 (the first 3 are the vertical slice) | Driving jobs, the first car export, the first robbery, a deal that goes wrong and Brigade Nine taking the cut |
| 2. Nights on the Corniche | + Corniche & Malabata, Mghogha, Marshan & La Montagne | ~17 | A club as a front, heists with prep jobs, playing the factions against each other, the mentor's betrayal |
| 3. The Strait | Whole city | ~14 | Open war, chases, the final heist on a cargo ship; two endings (leave by sea with the money, or stay and run the city) |

**Mission types:** chase, escape (lose heat), tail without being seen, shootout, stealth (vision cones), heist (prep +
execution), race, escort / defend, timed delivery, boat runs across the bay (Act 2+). Missions are **data**
(`data/missions/*.json`): steps, triggers, spawns and text in 4 languages, run by a small script interpreter. Content can
grow without engine changes. Cutscenes run in the engine with camera paths and subtitles; voices are short synthesised
"voice blips" per character, not recorded speech.

**Content (owner decision 2026-11-27: "brutal", the player is an adult):** brutal combat. Blood and gore **on by
default** (`app_config.blood: true`, also a setting): blood spray and pools, bodies that stay (pooled, the oldest
removed), hit reactions by body part, finishers on downed enemies, fire. The hashish trade across the Strait is part of
the story. Limits that stay: no sexual content or sexual violence, no children in the world, places of worship are
never battlegrounds, no real person or real organisation is depicted, and the title screen says it is a work of fiction.

### 13.2 Side activities and progression

- **Side activities:** street races, the car export list (steal the listed cars, deliver to the port), courier jobs,
  a fight club, a shooting range, stunt jumps, 100 hidden collectibles, businesses to buy (cafés, a club, a garage) that
  pay income.
- **Progression:** money buys weapons (8 in total: fists, bat, knife, pistol, SMG, shotgun, rifle, molotov), vehicles
  stored in garages, safehouses (save points), upgrades and respray. Skills (driving, shooting, stamina) improve with use.
- **Vehicles (~20 by the end):** hatchback, small city car, saloon, van, pickup, truck, scooter, motorbike, SUV,
  sports car, police car and van, bus (traffic only), speedboat (Act 2). All original designs, no real brands. The CC0
  Kenney Car Kit (already used by g_taxi) is a possible base; the final models are reduced to ≤ 2k triangles near and
  ≤ 300 far.
- **Interiors only where missions need them,** each a small separate scene behind a fade: safehouse (one template, used
  4 times), club, warehouse, villa, jeweller / bank, chop shop.
- **Scores:** `MyPC.submitScore` with a "Reputation" score after each mission (top-10 on the TV).
- **Multiplayer:** not in 1.0 (performance first). It could come later with `MyPC.multiplayer`.

## 14. Phases

Phase 0 is this document. Then **5 build phases**. Each phase ends with a version published on GitHub Pages for the owner
to test on the TV, and does not start the next until its **gate** passes.

**Phase 1: Engine and the city on the TV (technical foundation)**
- TV probe (published first): 0.0.1 run on the owner's TV (section 18); **0.0.2** adds the chip's own time per frame (timer
  queries), a frame-pacing check (why an empty screen is 50 FPS) and a locked-30 test.
- New repo with the My PC template (`CLAUDE.md`, `.nojekyll`); lifecycle, input layer, i18n, settings, saves, presets.
- WebGL 2 renderer; time of day, sky, sea, fog.
- City pipeline: import the roads, road edits, blocks, lots, districts, the building generator, roads and junctions,
  props. Streaming, levels of detail, the visibility table.
- Free camera and a test car to drive around. Debug overlay and benchmark.
- **Gate:** benchmark on the TV, Performance preset ≥ 60 FPS average, 1 % low ≥ 55; zero GC in play; the owner likes how
  the city looks.

**Phase 2: Vertical slice (Medina & Kasbah + Centre-ville at final quality)**
- On foot, camera, animations, crowd.
- Enter / exit / steal cars, driving feel, traffic, pedestrians.
- Melee + shooting with aim assist (fists, bat, pistol, SMG); heat 1–3 with police on foot and in cars.
- Day and night, rain. HUD, minimap, big map, pause, save / load, presets.
- **3 story missions;** a remote-only pass and a phone pass.
- **Gate:** it is fun (the owner decides) and passes the TV performance gate.

**Phase 3: The whole city + Act 1 (~3.5 h)**
- Seamless streaming of every district, all building types, district checkpoints.
- Economy: shops, garages, safehouses. More vehicles (scooters, motorbikes) and weapons.
- Weather set: clear, cloudy, rain, sea fog, wind.
- Side activities set 1: races, car export, courier, fight club. Act 1 complete.

**Phase 4: Act 2 (~3.5 h)**
- Heists with prep jobs, stealth, interiors.
- Boats on the bay; heat 4–5 with the helicopter; businesses.
- Side activities set 2: range, stunt jumps, collectibles. Storm weather. Act 2 complete.

**Phase 5: Act 3 and finishing (~3 h)**
- Final act and both endings; balance of the economy and difficulty.
- Polish of animation, sound mix and radio. Translation review (fr / es / ar).
- A 2-hour soak test (memory flat, no crash). A performance pass on all presets.
- Guide checklist (section 11) ticked; **publish 1.0.**

## 15. Risks and how we handle them

| Risk | Answer |
|---|---|
| The TV is weaker than assumed | The probe comes first; Performance can drop to 854×480, a shorter view and fewer people without touching gameplay |
| 10 hours of story is a lot of content | Missions are data on a small set of reusable objectives; phases end with playable, published acts |
| Shader compile or upload hitches | All programs built at load; GPU uploads capped per frame; city generation time-sliced |
| Memory growing over a long session | Fixed pools, slab buffer allocator, the 2-hour soak test as a gate |
| Download over 10 MB | Generated city, quantised data, per-category budgets checked by the build |
| Road data quality (g_taxi needed many fixes) | The road-edit file + our own road-check bot |
| Playable with the remote alone | Easy controls with auto-aim, auto-gas and lane assist, tested in every phase |
| Mature content on a family TV | A blood setting + an owner switch in `app_config` |
| USB offline copy | Classic bundled script, `fetch()` with relative paths, saves only in `MyPC.save` |

## 16. Repository layout

```
index.html  mypc-app.json  icon.svg  .nojekyll  CLAUDE.md  README.md
src/platform/   My PC lifecycle, input (gamepad, remote, touch), saves, i18n
src/engine/     maths, GL wrapper, buffer pool, shaders, renderer, culling, visibility table
src/world/      roads, blocks, lots, building generator (also used by tools/), streaming, props
src/sim/        physics 2.5D, vehicles, characters, traffic, people, police, combat
src/game/       missions interpreter, story, economy, heat, saves format
src/ui/         HUD, menus, big map, minimap, debug overlay, benchmark
src/audio/      synth voices, engine worklet, radio
data/           districts.json, landmarks.json, road-edits.json, missions/, text/
tools/          import-taxi, build-city, build-pvs, pack-models, pack-anims, budget check, read-bugs
assets/         packed binaries (.bin.gz), music, licences
dist/game.js    built by esbuild, committed (Pages serves it as is)
tests/          Playwright: boot + lifecycle, zero-GC run, remote-only run, benchmark smoke, road bot
docs/           DESIGN.md (this), MISSIONS.md, PERF.md (TV results per version)
```

`app_config` keys (owner-changeable, defaults in code): `dayMinutes` (48), `blood` (true), `trafficScale` (1),
`preset` (auto), `debug` (true: the overlay may be turned on).

## 17. Owner decisions (2026-11-27)

| Question | Decision |
|---|---|
| Name and id | **Strait Kings**, id `strait-kings` (never changes) |
| City names | **Real Tangier names** (districts, streets); people, gangs, police units and brands stay fictional |
| Content | **Brutal**, blood on by default ("I am a 37 year old man") |
| Repo | `imad-os/g_straingkings`, push straight to `main` |
| Extras | Scores = Reputation, no multiplayer in 1.0, the `app_config` keys above |
| TV numbers | The owner runs the TV test (0.0.1) at home and sends the results |

## 18. The owner's TV (TV test 0.0.1, 2026-11-27, report `117tbqbk23iul01focau`)

| | |
|---|---|
| TV | Samsung QA50Q7F (2025 Q7F), **Tizen 10.0**, browser Chromium 130, tier `mid`, 4 cores, **1 GB** device memory, JS heap limit 347 MB |
| Graphics | **Mali-G31** (entry level), WebGL 2, ASTC + ETC2 textures, float render targets, timer queries, multi-draw, anisotropic filtering, MSAA 4×, **no parallel shader compile** |
| Pacing inside My PC | **Even an empty screen averages 50 FPS** (median 16.7 ms, average 20 ms, worst 33 ms): a platform limit, not the game's drawing |
| City street (105 draws, 130k triangles) | 960×540 and 1280×720: 50 FPS = the same as an empty screen; 1280×720 MSAA 4×: 40; 1920×1080: 42 |
| Other | 8 shader programs take 484 ms to build (one up to 126 ms): few programs, all built during loading. Game-logic step 0.2 ms. Worker round trip 4 ms per MB. gzip 48 MB/s. AAC / Opus / MP3 all decode |

What it means (until 0.0.2 measures the chip's own time per frame and finds the cause of the 50 FPS):
- Drawing at **1280×720** costs no more than 960×540 on this TV for a city scene, so the presets move up one step.
- 1080p and MSAA cost about 20 %: upscale from 720p instead; anti-aliasing only if cheap.
- A **steady locked 30 FPS** mode is likely smoother than an unsteady 50–60 on such TVs (0.0.2 measures it).
- **Owner 2026-11-27: very high visual quality is essential** ("the cars are boxy, I don't want this quality"). No boxy
  stand-ins in the game: real modelled cars (curved bodies, glass, lights, reflective paint), real characters, textured
  buildings. The source of the models and the download size are being decided with the owner.

## 19. Shader rules learned from the TV test

- **TVs run `mediump` as 16-bit floats.** Anything a fragment shader computes with must stay small: UVs in metres from
  the building's own corner (not world coordinates), distances under a few hundred metres, local positions per tile.
- **Never feed an interpolated value into a hash** (`fract(sin(x) * 43758.5)`): tiny rounding differences between
  pixels become noise. Round it first, or pass ids as `flat` varyings.
