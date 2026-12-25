# Strait Kings: plan and technical design

**Where we are (2026-11-29, version 0.6.1):** Phases 0, 1 and 2 built and tried on the owner's TV; Phase 3 nearly done
(the whole city, economy, side jobs, two-wheelers and more cars, the weather, Act 1's sixteen missions, the city bot). Left in
Phase 3: the city bot's drive mode, the hills' finer asphalt, then the Phase 3 TV gate. Weapons beyond fists / bat / pistol /
SMG are parked (owner 2026-11-29). The status and plan of every phase: **section 14**; what each version did: **section 18**.

**Strait Kings** (id `strait-kings`, repo `imad-os/g_straingkings`): a brutal open-world crime game set in **Tangier**,
on its real streets, with real district and street names. Every person, gang, police unit, business and brand in the
story is fictional (a "work of fiction" line on the title screen). Owner decisions of 2026-11-27 are in section 17.

Priority order whenever two things conflict:
1. the My PC guide's MUST rules
2. steady frame pacing in the chosen mode (Quality = locked 30 FPS, Performance = 60 FPS; owner 2026-11-27)
3. gameplay and **very high visual quality** (both essential, owner 2026-11-27), at the AAA bar of section 16b

A higher priority is never broken to serve a lower one.

---

## 1. What we build, in one paragraph

A third-person open-world crime game in Tangier. You can walk, drive, steal cars, fight,
shoot with aim assist, get chased by police and play through about 10 hours of story missions. Traffic, crowds, café
terraces, nightlife, day and night and weather make the city feel alive. The roads come from OpenStreetMap through the
**g_taxi** repo, used **only as a starting point**. Everything else is new and owned by this repo: city blocks, taller
buildings placed with real zoning logic, alleys, props, interiors, characters, missions and the engine. The whole game
is playable after about 10 MB (up to ~60 MB in all, streamed): the city's layout is generated on the TV at run time
instead of shipped as meshes, which leaves the download for high-quality models, photo materials and sound.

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

### 2.1b The studied areas and the south-west (0.9.0, owner 2026-11-30)

Owner: update the buildings' look and the neighbourhoods' character from real street imagery, keep the layout, roads and
performance; add Boukhalef, the Tangier Free Zone, the industrial zone and Résidence Al Manzel 2. Sources: Mapillary street
photos (3 per area, 5 for Mesnana Golf and Al Manzel 2; the newest are from 2017-2023, so building sites in them are taken
as finished, lived-in buildings, owner) and OpenStreetMap's buildings (kinds, levels, footprint sizes; `data/osm/south.json`
from `tools/osm-south.mjs`, a GitHub Action). Each studied area is a **look** (`LOOKS` / zones in `tools/lib/city-common.mjs`,
district ids 7-13 after the original seven, which keep theirs; colours and forms in `src/world/facade.js` `LOOK`):

| Area | Seen | Look in the game |
|---|---|---|
| **Mesnana Golf** (bus stop "Mesnana Golf", by the Royal golf) | New 4-7 floor residences, cream / white / pale yellow, a few maroon; ornate steel garage doors on tiled bases; wide new avenues with young trees | `golf`: 4-7 floors, those colours, few shops |
| **Route de Rabat** (Boulevard Moulay Rachid, Mesnana to Boukhalef) | 5-8 floor residence blocks set back along a wide boulevard with a planted median | `residence` along it (170 m) |
| **Malabata** | Villas behind walls and clipped hedges (ochre, peach, white), terracotta; towers and hotels on the seafront (OSM 8-14 floors) | the hills `villa` (2-3 floors, hedge, terracotta caps); the seafront stays `corniche` |
| **Iberia** | White 1950s apartment buildings 5-8 floors, cafés with glass terraces, the church | `iberia`: 3-8 floors, white |
| **Corniche** | Hotel and apartment towers (OSM: 8-9 floors most), the promenade; cafés, bars, clubs | `corniche` kept; more shop fronts (0.75), lit glass fronts open late, fewer awnings and shutters (nightlife) |
| **Dradeb** | Dense hillside houses 3-5 floors on small plots (OSM footprints < 30 m), sky blue / yellow / pink / cream, tiled bases, garage doors | `dradeb`: 2-5 floors, 7.5 m lots, pastels, tiled base |
| **Boukhalef** | Uniform residence blocks 5 floors (white, cream, beige, salmon), shops below, walls round the residences | `residence`: one colour per block |
| **Résidence Al Manzel 2** (35.7205 N, 5.8948 W, owner's map link; on the N1 / Route de Rabat, the Free Zone across it) | The owner's satellite view and picture: rows of 6-floor blocks (ground + 5), white with deep-red and ochre panels up the bays, a grey glazed ground floor with shops | `manzel`: 6 floors, white + red / ochre bays (`manzelBay`), shops on the streets; its inner paths are not on OpenStreetMap, so its block is filled with rows of 40 x 14 m blocks (`manzelFill`) |
| **Tangier Free Zone, Zone Industrielle Gzenaya** | Large sheds and factories (OSM footprints 60-120 m+), white / grey cladding, blank walls, palms and poplars on wide roads | `industrial` inside OSM's industrial areas: 2-3 floor-high sheds, metal cladding on a plaster base, roller doors, high windows |

**The south-west** (Boukhalef, the Free Zone, Gzenaya, Al Manzel 2): the streets were already in our OpenStreetMap extract
(`data/osm/roads.json`), only outside g_taxi's box. The city is built on `LAND_RECTS` (g_taxi's box + a corridor down Route
de Rabat + the airport area), the box grown west by 22 tiles (`CITY_BOX`, every old tile keeps its place; tile seeds use the
old numbers), the ground from AWS Terrain Tiles for the new part (`data/osm/ground-sw.bin`, met to g_taxi's at its edge).
**The old city's layout is kept**: the streets keep their order and ids (`data/city/edges-ref.json`), the blocks their ids
and seeds (`data/city/blocks-ref.json`), the terrain grid its 40 m points; only the studied areas' looks change. The terrain
is drawn only within 800 m of the built land (`index.json land`), as around the old box before; the maps darken the
countryside outside it. New places in the Go to menu: Mesnana Golf, Route de Rabat, Malabata, Boukhalef, Tanger Free Zone,
Zone Industrielle Gzenaya, Résidence Al Manzel 2.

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
| City | Generated on the TV from compact roads + blocks + districts (section 2.2) | A whole city as meshes would not fit; generating its layout leaves the download for models, materials and sound |
| Compression | Our binary files are stored gzipped and unpacked with `DecompressionStream` (Chromium 80+) | GitHub Pages does not compress `.bin`; also works in the USB copy |
| Audio | **Recordings only** (owner rule 2026-11-28: no generated audio): professionally made CC0 / licensed recordings, credited in `assets/LICENSES/`, listed in `src/audio/sound.js` (`SFX`, `LOOPS`, `SHOTS`; a sound without its recording stays silent); one AudioContext. Engines (0.6.3): a looped recording per kind of vehicle, its playback speed following the revs. Radio music as small compressed files streamed through `<audio>` | The owner's quality bar; download size, no big decode spikes on the TV |
| Text | DOM for HUD text, menus and subtitles (the browser shapes Arabic correctly); WebGL for the world, minimap and big map | Arabic shaping for free; DOM written only when a value changes |

## 4. Rendering design

### 4.1 Streaming and level of detail

| Ring | Tile size | Distance (Quality / Performance) | What is drawn |
|---|---|---|---|
| LOD0 | 128 m | 0–300 / 0–160 m | Full buildings with photo materials, window / door kits, roads with markings, props, parked cars |
| LOD1 | 512 m | to 800 / 450 m | Simplified buildings (baked facade texture), roads as flat strips, no props |
| LOD2 | 1024 m | to fog end 1200 / 600 m | "Skyline": one hull per block at its average height, terrain, sea |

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

| Budget (first estimate; set from TV test 0.0.2's chip times) | Quality (locked 30) | Performance (60) |
|---|---|---|
| Draw calls per frame | ≤ 250 | ≤ 120 |
| Triangles per frame | ≤ 350k | ≤ 150k |
| Texture memory (compressed, resident) | ≤ 96 MB | ≤ 64 MB |
| Geometry buffer pool | 64 MB | 40 MB |
| JS heap (steady, flat over 2 h) | ≤ 150 MB | ≤ 130 MB |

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
- **Final pass:** both modes render into a framebuffer (Quality 1280×720, Performance 960×540) and one full-screen pass
  upscales it with tone mapping and colour grading (Quality adds light bloom and edge smoothing). TV test 0.0.1: an
  upscale pass from 960×540 costs no visible frame rate on the owner's TV.

### 4.4 Characters and crowds

- **Hero characters** (the player, mission people, at most 6 at once): GPU skinning with bone matrices in a uniform
  buffer, CPU blending between clips (walk / run / aim / shoot / melee / enter car...). Smooth and responsive.
- **Crowds** (pedestrians, police on foot far away): **baked animation textures.** Every clip's bone matrices are stored
  in a float texture; each person is an instance with (clip, time, colour variation), and the shader blends two clips.
  The whole crowd of one body type is **one draw call**.
- 2–3 base bodies (CC0 sources such as Quaternius and Kenney, each with its licence file) with variation from colour
  palettes, scale, hair and hats. About 40 animation clips, quantised.

### 4.9 The towns beyond Tangier (0.58.0, owner 2026-12-14)

The owner: "add the cities between Tangier and Sidi Kacem ... keep the same optimization of loading map areas, it must not
be affected by the new maps, never ... at first skip making the real highway roads, render each city when travelled with the
bus, but make it expandable, with the full map showing the existing map with the roads between them".

- **One map at a time.** Each town (tools/lib/towns.mjs: Asilah, Larache, Ksar El Kebir, Souk El Arbaa, Mechra Bel Ksiri,
  Sidi Kacem) is a dataset of its own in `assets/towns/<id>/` in exactly Tangier's format (index.json,
  `t/<i>_<j>.bin` 'SKT2', far.bin, terrain.bin, roads.bin 'SKR2'), so the streaming code is the same and Tangier's
  `assets/city` is untouched. Each town has its own frame (x east, z south, metres from its centre). The coach swaps maps
  (src/main.js `switchRegion`: `unloadCity` frees every tile, the far groups, the terrain and the sea, then `loadCity` of
  the other base); Tangier's places, shop fronts and the vehicles left out wait meanwhile (shops.js `useRegion`,
  garage.js `awayOut`). No PVS table for the towns (low-rise; `pvs.bin` is optional).
- **Data.** OpenStreetMap via Overpass and AWS terrain tiles, fetched by GitHub Actions (`.github/workflows/osm-towns.yml`,
  `tools/osm-towns.mjs`; the build container cannot reach them) into `data/osm/towns/`. Then per town
  `tools/import-town.mjs <id>` (the network, as tools/import-roads.mjs) and `tools/build-town.mjs <id>` (as build-city:
  buildings only on the built-up land: residential / commercial / industrial landuse and the mapped buildings; beyond
  `urban` from the centre, rural, one or two floors). Google Maps and Street View are not used: their terms forbid copying them.
- **The countryside in a town's map (0.60.0).** Owner: "in Sidi Kacem it must have the town Ouled Yahya, in the main Sidi
  Kacem map, so I can go there by car only ... add the locations between". A town may have a `box` (its land, off-centre)
  and `spots` (towns.mjs): Sidi Kacem's box [-2500, -17300, 5500, 2500] reaches the douar. import-town keeps the tracks inside
  a spot and those on the shortest way by road and track from the centre to it (the other field tracks are left out);
  build-town puts the mosque at a spot's pin; villages (OSM place=village / hamlet / locality) and the spots are places.
  Tiles exist only where streets or houses are, so the fields cost only terrain (40 m). Street photos: Panoramax has none
  there, Wikimedia Commons no street pictures, Mapillary needs an access token (tools/street-photos.mjs, data/photos/).
- **The countryside's real houses (0.61.0).** Owner: "make the whole village, not just the mosque ... all one floor and very
  traditional homes". OpenStreetMap has almost no buildings round Sidi Kacem, so the outlines come from Microsoft's Global ML
  Building Footprints (traced from satellite pictures, ODbL; tools/footprints.mjs in GitHub Actions). Beyond `urban` they
  replace the made-up houses: one lot each, district 14 `douar` (src/world/facade.js: one floor, a painted front over a darker
  foot band, sheet-metal door, barred windows, flat roof in a low parapet), and the walls of the yards that a few houses stand
  round (lots of no floor). The tracks to a spot and inside it are cls 4, on the GPS's and the traffic's network.
- **Real towns, grounded houses, coach-station doors, police fuel (0.64.0).** Owner: "the douar's buildings are high up and
  others underground ... they must be at ground level", "Sidi Kacem's bus station's icon and door are not visible", "police
  need to fill up the gas too", "add buildings for Souk Larba3 like the real world". The countryside's yards and fields are
  drawn from the 16 m terrain the streets were laid on (16 m cells), each house's floor under the lowest ground drawn at
  its corners and its door over the highest; out there the game's ground height is the ground drawn. A town marked
  `fpTown` (Souk El Arbaa) takes every building outline inside its footprints' box in place of the made-up blocks: town
  houses of its district (fewer floors when small, sheds over 900 m2), fronts on the streets they stand along. A coach
  station gets a door and sign like a shop's, on a wall whose front is not inside another building. Police and patrol
  vehicles burn fuel.
- **A arrests (0.63.0).** On foot in the police career, near a suspect the interact button (A, E, the remote's OK) gives the
  police order that fits, ahead of any car, door or person beside him: Arrest to the suspect under control within a few steps,
  Hands up to one still standing there; the prompt names it. The one he faces and one ready to arrest come first; running or
  fighting suspects get nothing on A (chase them, fight them). The L wheel keeps every order.
- **A douar's roads and the countryside's traffic (0.62.0).** Owner: "the village has only one asphalt road ... the other
  routes are not asphalt and rarely a vehicle goes in them ... vehicles very few ... no bus and no taxi, taxis are city only".
  The way in from the paved roads, on through the douar to the pin, is its one asphalt road; its other lanes are dirt (earth
  ground, no kerb or pavement, flag 16), still on the GPS's network but rarely chosen by the traffic. Beyond the town
  (`urban`, 3.2 km in Sidi Kacem) only four of the traffic's vehicles drive, none a bus or a taxi; buses and taxis keep to the
  town's roads wherever the camera is.
- **Between the maps.** `tools/build-regions.mjs` -> `assets/towns/regions.json`: each map's centre and frame (kx, kz, its
  offset: Tangier keeps its old origin), its fuel stations and bus station, the corridor's main roads (simplified to ~80 m)
  and the highway's rest areas and fuel stations. src/sim/region.js reads it: `llOf` / `xzOf` convert any map's metres to
  latitude / longitude and back, which the full map's region view uses (src/ui/bigmap.js, zoom out past the city), and which
  the highways will use to join the maps later: a highway map would be one more dataset placed by its frame, entered at a
  town's edge instead of by coach.
- **Fuel.** drive.fuel (0-1) per vehicle, TANK_L litres by style, a tank for ~45 km of driving; `fuelCut` stops the engine.
  Fuel stations are shops of kind 'fuel' (14.5 DH a litre), bus stations kind 'bus' (the ticket ~0.38 DH a km).
- **The switch (0.59.2).** `switchRegion` (src/main.js): `unloadCity()` then `loadCity` / `preload` of the other map behind the
  loading screen. A load that throws never leaves an empty map: the coach goes back to the map left, fare refunded.
  tests/town-travel.mjs runs that path in node (WebGL stubbed) for Tangier, every town and Tangier again.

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
- **Collisions:** car vs car = oriented boxes; car vs wall = segments; people = circles. People hit by cars: since
  0.9.2 a light ragdoll near the camera (section 5.x below), the old knock-down clip with a slide far away.
- **Combat:** hitscan with spread and recoil; head / body zones from the capsule height. **Aim assist:** ZL locks onto the
  best target in a cone (angle, distance, threat), and a flick of the right stick switches target. Free aim has
  slow-down and magnetism near targets. Melee: light / heavy attack, dodge.
- **Heat (wanted level, 1–5)** — as built in 0.8.4 (owner 2026-11-30, `src/sim/police.js`, `src/sim/heli.js`, `src/sim/agents.js`):

| Stars | Response | Search time |
|---|---|---|
| 1 | One patrol car, two officers with pistols who try to arrest him | 30 s |
| 2 | More patrol cars (2), a persistent chase; they shoot (a shotgun among them) | 45 s |
| 3 | Three cars working together (one follows, one cuts him off ahead, one from the side), roadblocks of two ahead of his car, SMGs / shotguns / rifles | 60 s |
| 4 | Four cars with the intervention unit's van (three in black with rifles), roadblocks of three, the helicopter with its searchlight | 75 s |
| 5 | The army: six vehicles (olive SUVs and pickups of three soldiers each: rifles, armour, accurate, deadly), army roadblocks every 20 s, the helicopter with a marksman | 90 s |

  Crimes (`crime(x, z, type)` in `src/sim/combat.js`, queued; `CRIMES` in police.js: points, the stars at least, how near a
  passer-by must be): a punch 1 pt (1★), a gunshot heard 1 (1★; 2★ in front of an officer), someone killed 2.5 (2★), an attack on
  an officer (a punch, a shot, his police car rammed) 3 (2★), an officer killed 7 (3★), a car taken from its driver 1 (1★),
  someone knocked down by his car 1 (1★), killed by it (over 11 m/s) 2.5 (1★), cars rammed on purpose (a second hard knock into
  traffic within 20 s; the first is an accident) 0.8 (1★), a police car taken 2 (1★; 2★ in front of an officer), someone shot
  1.5 (1★), a parked car stolen 1 (1★, only seen from within 10 m). Speeding and an accidental crash: nothing. The points add up
  while wanted: 1★ 1, 2★ 4, 3★ 9, 4★ 18, 5★ 32 (four punches = 2★; four pedestrians killed with the car = 3★; at 3★ two more
  officers killed = 4★). A crime counts when an officer, a unit or the helicopter's light is near it, at once; else a passer-by
  within reach calls and the stars come 2.5-5 s later (at once while already wanted).
  Losing them: out of sight of every unit and of the helicopter's light for the search time (the stars flash); the units
  search the circle round where he was last seen (cars drive to random points in it at a patrol's pace); the respray garage.
  The cars: the shortest way on the street graph to their goal (A*, `nextRoad` in `src/sim/route.js`, two searches a step for all
  the cars; one-way streets both ways), slowing for each corner by its angle, overtaking traffic or slowing behind it; within
  35-45 m of his car and in sight they leave the lanes: the follower aims at his rear quarter (the PIT), the interceptor ahead
  of him; his car stopped near them: they get out round it. On foot (2★ and up) the crew moves as a team: behind their car
  (its far side from him) or spread round him at their weapon's distance, each at its own angle, running between spots and
  firing from a spot. The helicopter (`src/world/heli.js` shape, `src/sim/heli.js`): comes from ~280 m, circles 36-44 m up over
  him (known) or the search point, its light on him or sweeping (he is seen inside it, nothing between); at 5★ a marksman
  fires bursts from it; it leaves below 4★. No sound yet (owner rule: recordings only; a helicopter recording is wanted).

### 5.x People hit by vehicles (0.9.2, owner 2026-11-30: "GTA 6 / BeamNG-like, physical, never one canned animation")

`src/sim/ragdoll.js`, a hybrid of animation and physics, reusing the existing skeleton, clips and live animation rows:

- **Contact:** the crowd (`people.js avoid`, now also for people cowering / watching / running off) and the fighters / police on
  foot (`agents.js runOver`) test his vehicle's real footprint in its own frame (front, rear, sides: a car reversing or sliding
  hits too); `vehicleHits` decides from the closing speed: under ~2.4 m/s a **stumble** (pushed along, the hit clip, a step back,
  no ragdoll); above, a **ragdoll** from the pose as drawn at that instant (clips blended or a live pose: no snap); far from
  the camera (> 60 m) or with no place free, the old fall clip.
- **The ragdoll:** 17 points (pelvis, chest, head, shoulders, elbows, hands, hips, knees, ankles, toes) with masses, 28 kept
  lengths (bones + a braced torso, a soft neck), knees / elbows bending one way only, the head kept off the chest; Verlet at
  120 Hz (two steps a game step near the camera, one beyond 60 m), 10 passes. The ground (the street surface: friction, a small
  bounce: slides, rolls, stops), the walls (stops against them), and every **vehicle** near it as its **profile** from
  `src/world/car.js STYLES` (nose, bonnet, windscreen slope, roof, rear window, deck; sides and ends as walls), moving with its
  velocity and turn: legs taken by the bumper, the body folding onto the bonnet, the head finding the windscreen, a fast car
  throwing it over the roof. The upward launch is limited by the closing speed (the bonnet / glass / body give: pelvis ~2-3 m up
  at 70 km/h, as in pedestrian crash data); his car feels the person's mass (an impulse: a little speed lost, a turn).
  Measured (tests/ragdoll.mjs): 16 km/h onto the bonnet, ~5-7 m; 32 km/h a bonnet ride, 9-16 m, up again limping; 68 km/h
  airborne, 2-3 m up, 12-40 m, dead.
- **Bones:** each bone turned by the rotation of its segment since the start (`frameOf` / `bonesNow`: the mesh never stretches),
  written into a live row of the animation texture (`ragdollPoses`, before the guns' poses; `crowd.live`, `uploadLive`).
- **Persistent:** at rest the body sleeps (no physics); a vehicle touching it (lying or getting up) throws it again from where
  it is; dead above ~45 km/h (or a fighter killed by `hurt`): it lies, gone once out of sight as before; else it gets up after a
  time growing with the hit: the bones turned by quaternions (`slerp`, joints lerped) from the body as it lies into the first
  pose of the way up (on his back: the fall clip backwards; face down: a crouch, then standing), the clip's pelvis where his is
  (no slide); then away, **limping** after a harder hit (`limpStep`: slower, uneven steps, the body dipping: rate, speed and
  the whole-body lean, no extra pose).
- **Secondary:** a body flying (> 3 m/s) into someone standing knocks him down too (a second ragdoll with half its momentum).
  Bystanders still jump aside from a car coming at them and run from a hit (`alarm`).
- **Budget:** at most 8 ragdolls (a resting one out of sight, else the farthest beyond 15 m, gives its place), physics only
  for those near, nothing allocated per frame; six at once measured at ~0.4 ms per game step on the cloud machine (no GPU work).
  Dev: `SK.rag`, `SK.cruise(v)`, `SK.placePed(x, z, h, speed)`, `SK.ragClear()`, `?nostory`. Check: `tests/ragdoll.mjs`.

### 5.y Vehicles' lights (0.9.3, owner 2026-11-30: "front and back lights, night lights and high beam on a button, brake lights,
reversing lights; my car's tail lights cool, with special effects")

- **His headlights:** Auto (dipped at dusk / night) → Dipped → High beam → Off, on the DRIVE action **Headlights** (R3 by default,
  rebindable; the remote's CH + / CH − in a car), a toast in 4 languages, saved (`MyPC.save('lights')`), and a dashboard
  **tell-tale** over the speed (green dipped, blue high beam, dim in Auto by day).
- **Brake lights:** his foot on the brake while rolling, or slowing harder than 3.5 m/s² (held 0.3 s: no flicker), and held
  standing still with the brake; by day too. **Reversing lights:** the inner third of each tail cluster white while rolling back.
  **Traffic and police:** brake lights while slowing (> 1.5 m/s²) or queued / at a red light (`trafficBrakes`, `c.bk`).
- **Shading** (`CAR_FS` flags: + 16 braking, + 32 reversing, + 64 high beam, + 128 his car): his tail lights are LED segments with
  a slow sweep across them, a start-up fill from the middle out when he gets in (`u_myT`), white-hot cores braking.
- **Light** (`src/world/carlights.js`, one instanced additive draw, at dusk / night or while his brake / reversing lights are on):
  halos on every lit lamp near the camera (strongest seen head-on), his headlights' pool on the road ahead (dipped ~16 m, high
  beam ~34 m, warm) and short pools for the four nearest traffic cars, his tail lights' bigger breathing glow, and at speed
  **light trails** (where his tail lamps were over the last half second, filled between frames). At most 320 small quads.
  Dev: `SK.HL`, `SK.cycleLights(d)`, `SK.myLights()`, `SK.CARL.n`. Check: `tests/lights.mjs`.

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

(0.51.0) **The default controller mapping is the owner's own** (`DEF` in `src/controls.js`, decoded in `docs/guide/controls.md`: foot A get in, L3 sprint, Y strike, ZL aim, ZR fire, ◀ ▶ weapons, − map, B jump, R3 focus, ▼ GPS, ▲ phone, X kick; wheel ZR gas, ZL brake, B handbrake, A out, Y view, L3 horn, X / R / L radio, R3 focus, ▼ lights, ▲ phone; crosshair green). Only fresh profiles and Reset controls get it; saved mappings load untouched.

(0.50.0) The car radio and the phone's Music app are one player; the chosen station / track and its playing flag persist across cars and a quit; getting in never starts music unless it was playing when he left the last car.

| D-pad up / down | Phone / skip a dialogue line |

**0.9.1 (owner 2026-11-30): the D-pad is for shortcuts, not walking.** The walk (▲ ▼ ◀ ▶) and steer (◀ ▶) actions below are no
longer bound or listed (`MOVE_ACTS`): the left stick walks and steers, the TV remote's arrows still do. New actions Focus and
GPS (next mission on / off); D-pad defaults on foot ▲ Focus, ▼ GPS, ◀ ▶ free for the player; at the wheel ▲ ▼ the radio, ◀ Focus,
▶ GPS. Any action can still go on any D-pad direction.

**As built (0.6.4) and the player's own buttons (owner request 2026-11-29: "an advanced button mapping: each action on any
button, the D-pad too").** The tables above are the plan; what the game does now is `src/controls.js`: two sets of actions,
on foot (get in · talk · shop A, sprint L3 (0.6.5; B in 0.6.4), strike Y, aim ZL, fire ZR, previous / next weapon L / R, city map −, walk
▲ ▼ ◀ ▶) and at the wheel (gas ZR, brake / reverse ZL, handbrake B, get out A, steer ◀ ▶, change view Y, horn L3, city map
−); X, R3 are free. Pause menu > Settings > **Controls** lists them with their buttons; OK opens a panel with every button of
the standard layout (A B X Y, L R ZL ZR, −, L3 R3, the D-pad, or none) and a button already in use **swaps** with the old
one, so no action is lost. Also: invert the camera's up / down, camera speed (5 steps), the default buttons. Saved with
`MyPC.save('pad')` (`{ v: 1, f: [12], d: [9], iy, cs }`). Fixed: the sticks (left moves / steers, right turns the camera),
+ (the menu), Home (My PC's), Capture (bug report), both sticks (the debug overlay). The HUD's controls line and the "A Get
in" prompt follow the player's buttons. In menus A / B stay OK / Back (owner rule).
- **The left stick (0.6.4 fix, owner: "the left stick is not correct, make it as games do"):** My PC (and the SDK when
  standalone) also turns a pushed stick and the D-pad into the remote's arrows; the game took those as the remote's walk
  controls (turn on the spot, ▲ ahead), so past half a push he stopped following the stick, and in a car the steering
  jumped to full lock. Now a controller's arrows / A / B are ignored in play (only `menu` passes): its buttons come through
  `MyPC.gamepad` and the mapping. The stick: a round dead zone (0.17) rescaled to the rim, camera-relative direction,
  speed from the push (walk up to half, then jog; sprint on its button); the camera drifts behind him only while he walks
  away from it (never while walking across or toward it, so a sideways push is a straight line, not a circle). The right
  stick: up = look up (was inverted). The car: analog steering with a 0.12 dead zone, the stick always wins over arrows.
  B no longer opens the pause menu (it came as Back too). Sticks are read from the pad last moved (`pads.dev`).
- **Running (0.6.5, owner: "the stick alone runs slow, with L3 it runs fast"; "fix the running animation"):** the stick alone
  walks then runs (jog 3.6 m/s); a click of L3 sprints (6.6 m/s) until the stick is let go of (under a third of a push for a
  quarter of a second), he aims, or L3 is clicked again. Sprint on any other button is held instead. Saved 0.6.4 defaults (sprint
  on B) become the new ones. The animation: the locomotion clips were played at their own rate whatever his speed, and the jog
  and run clips have long strides (their planted foot moves at ~6.1 and ~9.3 m/s, people.json `speed`), so at a jog his legs
  pumped like a sprint and his feet slid; the rate now follows sqrt(speed / clip speed), between 0.85 and 1.25 (`syncPerson`).
  To judge on the TV; a fully matched stride needs shorter-stride clips (the next step if it still slides).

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
  mode is a real gamepad and gets the full scheme. **0.38.0, on foot with the touch pad (device `'touch'`), PUBG-style
  (`src/touch.js`):** the pad's one stick is only the run (its four directions as a camera-relative direction, a diagonal =
  two; never the remote's turn on the spot, no drift of the camera in behind him: `player.touch`), and a finger dragged on the
  picture turns the camera (`lookBy`: the whole width = 3.4 rad, the whole height = 1.9 rad; only the right 65 % of the screen
  starts it; not under a menu, the phone, a talk...). In a car, in menus and in the phone the pad is the arrows as before.
  The touches of a phone used as a controller for the TV never reach the game (the game runs on the TV): there the stick
  reaches it as a gamepad's left stick, and the camera needs a right stick (My PC's pad has none).

## 7. Screens, HUD, languages

- Fixed internal resolution, scaled to any 16:9 window; portrait phones get `"orientation": "landscape"`.
- 10-foot UI: text at least 3.5 % of the screen height, nothing important within 5 % of the edges, focus shown as a
  thick yellow outline + scale-up. HUD size setting (as in g_taxi).
- HUD: health / armour, weapon + ammo, money, heat, minimap (WebGL: a city map texture made at load, rotated, with blips
  and the GPS route), mission text, subtitles. The big city map is WebGL with zoom, pan and waypoints.
- **0.8.5 HUD (owner 2026-11-30, from a picture he gave):** bottom left only the minimap in a ring of the accent colour (the
  street's name above it only if Settings > HUD > Street name is on: **off by default**); top right a column (the clock, the
  money, a heart + health and a shield + armour as numbers, five wanted stars dim until wanted) beside a square weapon box
  (icon, ammo; the name under it). `src/ui/play.js` (`applyOpts`), `css/game.css` (`.ply-l`, `.ply-r`, `.hcol`, `.wcol`).
- **Settings > HUD** (`src/ui/theme.js`, saved `MyPC.save('hud')`): Show the HUD, **Size** (5 steps, `--hs`: one transform on
  each corner), **Accent colour** (9: gold, emerald, teal, azure, violet, rose, crimson, amber, ice), then each part on / off
  (minimap, street name, clock, money, health, armour, wanted, weapon, speed), defaults. A live picture of the HUD on the card.
  **One accent for everything:** the stylesheet uses `rgba(var(--acc), a)` / `var(--gold)` wherever it used the gold (menus'
  highlights, rules, bars and gradients, the HUD); `applyTheme()` writes two custom properties on `<html>` when it changes:
  nothing per frame, no new layers, no blur. Semantic colours stay (money green, mission markers yellow, health low red).
- **Title screen (0.8.5):** after loading, **Continue** (only with a save: the mission and the money) / **New game** (with a save:
  OK twice) / **Settings**, over the city drawn live from the air (`titleCamera` in main.js: 60 m over Place de France looking
  over the bay, a slow sweep; traffic and people go on, the story and the police wait). Back on it goes to My PC
  (`MyPC.back(false)`, `onInput` returns false). Dev: skipped with `?dev` unless `?title`. Check: `tests/hud.mjs`.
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

## 9. Download budget (up to ~60 MB, owner decision 2026-11-27)

Playable after the **first ~10 MB**; everything else streams in the background (by district, by need) and stays in the
browser cache and the USB offline copy. Textures are **KTX2 / Basis Universal**: one file per texture, turned at load
into ASTC or ETC2 on TVs (both on the owner's TV) and BC on PCs, so the video memory stays small (the TV has 1 GB in all).

| Category | First load | Total |
|---|---|---|
| Code (engine + game, minified, served gzipped) + Basis transcoder (wasm) | 0.8 MB | 0.8 MB |
| City data: roads, blocks, districts, terrain, coast, visibility table | 2.0 MB | 2.0 MB |
| Building and street materials (photo textures, Tangier palette: whitewash, ochre, shutters, ironwork, tiles, asphalt) | 3.0 MB | 12 MB |
| Vehicles: ~20 models with 3 LODs, paint / glass / chrome / lights | 1.5 MB | 9 MB |
| Characters: 4 bodies, heads / hair / clothes variants, ~60 animation clips | 1.5 MB | 8 MB |
| Weapons, props (street furniture, market stalls, trees, palms) | 0.5 MB | 4 MB |
| Interiors (only for missions) | – | 4 MB |
| Sky, clouds, environment maps, effects (blood, smoke, fire, sparks, rain) | 0.4 MB | 2.5 MB |
| Radio music and recorded sounds (streamed) | 0.2 MB | 12 MB |
| Text (4 languages), fonts (Latin + Arabic) | 0.3 MB | 0.8 MB |
| Reserve | – | ~5 MB |
| **Total** | **~10 MB** | **~60 MB** |

Memory on a 1 GB TV: JS heap ≤ 150 MB, GPU textures ≤ 96 MB resident (compressed), geometry ≤ 64 MB. Districts far away
are dropped from video memory and reloaded from the cache when needed. The build script fails if a category goes over.

## 10. Graphics modes (owner decision 2026-11-27: two modes; 2026-11-28: flexible settings)

**Graphics settings (owner request 2026-11-28, 0.1.6, `src/settings.js`):** two presets, **Detailed** (was Quality) and
**Light** (was Performance), that set every option; the **frame rate on its own** (30 steady or 60); and each option
changeable on the Graphics settings screen (the preset then reads "Custom"): resolution (automatic or one of 6 fixed sizes),
sun shadows, surface detail (normal maps), detailed buildings (near / medium / far = 55 / 75 / 100 m), view distance
(short / medium / far: far city 1100 / 2000 / 3000 m), people (none / few / some / many = 0 / 16 / 32 / 56), car detail
(low / medium / high), numbers on screen. Saved per My PC profile (`MyPC.save('gfx')`). First settings: Detailed at 30
(Light on `low` TVs). In play, ◀▶ on the remote or Y on a controller switches Detailed / Light. The automatic resolution
never goes back up to a size that was too slow in the last minute. "Measure and send" runs Detailed 30, Light 60 and the
player's own settings by day and night, then the cost tests (now also sun shadows and surface detail apart).
The table below is the original plan for the two modes (still the targets of the two presets).

| Setting | **Quality** (default on TVs) | **Performance** |
|---|---|---|
| Frame rate | **Locked 30 FPS, perfectly steady** (every frame 33.3 ms) | 60 FPS target |
| Internal resolution | 1280×720 (upscaled to the screen in the final pass) | 960×540 |
| Chip time per frame | ≤ 26 ms | ≤ 10 ms |
| View distance (fog end) | 1200 m | 600 m |
| Full-detail radius | 300 m | 160 m |
| Models | Full detail (cars ~6k triangles, the hero ~10k) | One level down (cars ~2k, people ~3k) |
| Materials | Photo textures + normal maps on near buildings and cars, reflective car paint | Photo textures, no normal maps |
| Shadows | Cached sun shadow map for buildings + soft shadows under cars and people | Soft blobs only |
| Traffic cars / people | 36 / 56 | 20 / 28 |
| Particles | 512 | 160 |
| Rain | 1500 drops, wet reflections (light streaks + sky) | 400 drops, darkening |
| Post-processing | Tone mapping, colour grade, light bloom on lamps and neon, vignette | Tone mapping + colour grade |
| Anti-aliasing | Cheap edge smoothing in the final pass (MSAA 4× only if the chip time allows) | None |
| Screen shake | On | Off |

### 10b. The Console level (0.78.0, owner 2026-12-22: "one more graphics preset, console, tweaked for my Xbox One X")

A fourth preset over Ultra, offered on an Xbox and on every PC (0.87.1; before only on one My PC rates 'high'), never on a TV or phone (nothing of it is compiled or made there).
The city is drawn into a 16-bit picture of its own (the square root of the light), then worked on at full or half size: exact faces from the
depth, contact shadows, reflections (wet ground, the sea), lamps, glow, light shafts, depth of field in cutscenes or motion blur at speed, and
the last pass with the film curve and the hour's colour. Sun shadows from three maps: 4096 points near him, 2048 over 480 m, 2048 over 76 m for what
moves. Its size by itself (`src/engine/conlevel.js`): 1080p at first, 720p without the dear effects at the least, 1440p with four samples a pixel,
4K where the bench (`src/engine/conbench.js`) held it. Budget of a whole frame: 25 ms of the chip at 30, 12 at 60. What the Xbox One X really gives
to a page is not known yet: `docs/XBOX_TV_PLAN.md` step 6.

### 10c. From the button to the picture (0.87.1, owner 2026-12-25: "it is reaching 60 fps on Ultra, but it feels delayed and not responsive as normal games")

Measured with `tests/latency.mjs` on his PC (Ultra 60, a made-up controller), before -> after:

| | 0.87.0 | 0.87.1 |
|---|---|---|
| The picture drawn is behind the newest step | 10.7 ms | 0 |
| From the controller to the game, through My PC | 16.8 ms | 7.1 ms (My PC build 222) |
| Chip too slow (Console 60 on his PC): a frame is ready after | 114 ms, 35 frames a second | 55 ms, 46 frames a second |
| From rest to his full run | 647 ms | 248 ms |
| From the run to standing | 367 ms | 217 ms |
| Turning round | 316 ms | 249 ms |
| The camera trails the right stick | 101 ms | 0 |

1. **Whole steps, the newest one drawn** (`src/engine/pace.js`): on a 60 Hz screen (not the TV, whose frames are uneven) each frame runs whole steps, nothing is left over to draw between two steps. It is entered over a quarter of a second, so nothing jumps; other screens as before.
2. **How many frames may wait on the chip** (`src/engine/gputune.js`): three on a PC and an Xbox, one more only where that really gives more frames a second (tried for two seconds); 6 on the TV and phones as measured there.
3. **On foot** (`player.js`): start, stop and turn about twice as quick; the camera turns with the stick at once, only his way from place to place is eased.
4. What stays: a browser shows a page's picture one or two screen refreshes later than a game that owns the screen, and My PC hands the controller on by message. The TV adds its own unless Game Mode is on.

## 11. Frame budget

| Main-thread work | Quality (33.3 ms) | Performance (16.7 ms) |
|---|---|---|
| Input, game logic, missions | 1.0 | 0.5 |
| Player + vehicle physics | 2.0 | 1.5 |
| AI (traffic, people, police) | 2.5 | 1.5 |
| Animation (hero skeletons; the crowd runs on the GPU) | 1.0 | 0.5 |
| Streaming / city generation (only while needed) | ≤ 3.0 | ≤ 2.0 |
| Culling + draw submission | 3.5 | 2.5 |
| Audio parameters, HUD writes on change | 0.5 | 0.5 |
| **Total** | **≤ 13.5** | **≤ 9.0** |

**The heaviest moments (0.44.3, `tests/perfchase.mjs`):** a chase at 3-5 stars (police cars, officers on foot shooting, the
helicopter, traffic and crowd) may cost no more than ~1.3 x a calm street in JavaScript, measured on the owner's PC by system
(dev profiler `SK.prof`). Rules that came out of it: per-step work that grows with officers or cars goes through grids (3 x 3
chunks, never every loaded chunk), caches (the searchlight's ground lattice) or half rates (the crowd at locked 30, a far
gunman's arm IK every other frame); hot calls pass and return numbers through typed arrays (`GQ` / `groundV`), never as
arguments to a function that may not be inlined; objects of many shapes (agents, people) are copied into one scratch object
before a hot loop; a late frame runs at most 4 steps. On the PC, a foot chase went from 2.7-3.2 to 1.4-1.9 ms a frame (calm
1.3-1.8), the police step from ~0.6 ms to ~0.06-0.17 ms.

**Ultra at 60 FPS in 1080p (0.45.0, `docs/ULTRA60.md`):** measure the chip per pass before changing anything (`SK.prof(1, true)`,
`tests/gpusplit.mjs`, uncapped). Rules from it: the near city's depth is laid first (within 60 m: the ground's layers made the
photo shader run 2-3 times a pixel); people's detail levels go by their size on screen (picture height / 1080), never triangles
smaller than a few pixels; meshes loaded in the vertex cache's order (`vcache.js`). Ultra 1080p on the owner's Intel HD 530:
~12 ms of the chip in a calm street, ~11.8 in a foot chase.

The rest is left to the browser and My PC. Chip time is measured with timer queries (TV test 0.0.2 and the debug
overlay). **Garbage collections during play: zero.** A test runs the game for 60 s with GC tracing and fails on any minor
collection in steady state.

## 11b. Art direction and asset sources (owner: "very high quality is essential")

- **Look:** sunlit Mediterranean Tangier by day (whitewash, ochre, faded pastels, blue and green shutters, wrought-iron
  balconies, zellige tiles, satellite dishes, laundry, palms) and neon, wet streets and harbour lights by night.
- **Sources (owner decision 2026-11-27: free models + photo textures):** CC0 / CC-BY only, each with its licence file in
  `assets/LICENSES/` and a credits screen: photo materials from Poly Haven (CC0), characters and animations from
  Quaternius (CC0), props and vehicle parts from Kenney (CC0) and other CC0 / CC-BY sources. Everything is reworked:
  repainted for Tangier, re-topologised to the triangle budgets, baked lighting / ambient occlusion, LODs made by tools.
- **Cars** are shaped in code from curves (side profile, plan, cross-sections) for smooth, original bodies (no real
  brands), with wheel arches, glass, lights, chrome, interiors seen through the glass, and a reflective paint shader
  (environment map + clear coat). No boxy shapes anywhere.
- **His own car (0.16.28, owner 2026-12-03): a Citroën C3**, the owner's exception to the fictional brands (like Glovo / inDrive).
  The body is a photogrammetry scan he supplied (Sketchfab, CC BY: `assets/LICENSES/c3-scan.txt`), cleaned by `tools/c3.mjs`
  (`raw/c3/` -> `assets/cars/c3.bin` 27k / 15k / 6k triangles + `c3_2048.jpg` / `c3_1024.jpg`: the ground, loose bits, the
  bumpers' ragged undersides and the wheels cut away, set level, everything above the waist removed). `src/world/c3.js` loads it
  (CAR_FS part 13: the photo, a clear coat on its pale paint, tail lights from its red pixels; the arch liners darkened by vertex
  colour) and builds the cabin (part 15: glass, black seals, the body's white round the windows and the rear window in the
  tailgate, the red roof, decided per pixel after the owner's picture) and the game's wheels. Style `c3` = index 10 (never in
  traffic or parked); parked by Ilyas's door on a new game, in WAiNK > My vehicles (`giveC3`, `parkC3` in garage.js; save `gv.c3`).
  The texture is a JPEG (basisu is not in this environment): KTX2 when it is.
  0.16.30: C3s also in traffic and parked (one hatch in six) in six colourways with an accent colour (roof, mirrors, fog
  lamps' rings; 8 accents, chosen at a respray garage).
- **The sprung body (0.16.32):** every car's body moves on its springs above its wheels (src/sim/suspension.js): nose dive when
  braking, squat when pulling away, roll in bends, heave over bumps, at ~1.4 Hz with one soft overshoot. Drawn only: the driving
  physics (vehicle.js, its own four-wheel springs) is untouched. Traffic only within the middle level of detail.
- **The driver's view (0.16.33):** a fourth car camera from his eyes: dashboard, dials with needles, the steering wheel turning with
  his hands on it, the body and roof around, the glass clear; the right stick turns his head. His body is not drawn while driving.
- **Buildings** keep the generator of section 2.2 but are dressed with photo materials, window and door kits (frames,
  shutters, balconies, arches, shop fronts with original signs), roof props, and normal maps up close.
- **Quality gate before scale:** the first visible Phase 1 build is a **look test**: one real street (Boulevard Pasteur
  to Place de France) at final quality, with a few cars and people, by day and by night, in Quality mode on the owner's
  TV. The whole city is built only after the owner approves that look.

## 12. Profiling tools (so the owner can report back from the TV)

- **TV probe (first thing built in Phase 1, published on its own):** a 60-second page that measures, on the real TV,
  draw calls per frame at 60 FPS, triangle throughput, fill rate at three resolutions, float textures, baked-animation
  support, shader compile times and which music format the TV plays best (AAC or Opus). The owner pastes the result
  back. Every budget in this document is then confirmed or adjusted. If the owner already has TV numbers from an earlier
  benchmark (the `g_poly_becnhmark` repo?), those help too.
- **Always in the game (owner decision 2026-11-28):** "Measure and send to developer" (the same drive in every mode by day and
  night, then the cost tests; a code to send) and "Report a bug" (a picture + where the camera is; also the Capture button),
  both through `MyPC.bug`, read here with `node tools/results.mjs 1 <code>`. In the final game they live in the pause menu.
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
| 1. Back in town | Medina & Kasbah, Centre-ville, Port | **16, built (0.6.0)** | Driving jobs, the first car export, the first robbery, a deal that goes wrong and Brigade Nine taking the cut (section 18.14) |
| 2. Nights on the Corniche | + Corniche & Malabata, Mghogha, Marshan & La Montagne | ~17 | A club as a front, heists with prep jobs, playing the factions against each other, the mentor's betrayal |
| 3. The Strait | Whole city | 14 (34-47, 0.86.0 to 0.88.0) | Open war, chases, the final heist on a cargo ship; two endings (leave by sea with the money, or stay and run the city) |

**Mission types:** chase, escape (lose heat), tail without being seen, shootout, stealth (vision cones), heist (prep +
execution), race, escort / defend, timed delivery, boat runs across the bay (Act 2+). Missions are **data**
(`assets/missions/act<N>.json` + `act<N>.<lang>.json`): steps, triggers, spawns and text in 4 languages, run by the step
interpreter in `src/sim/missions.js`. Content can grow without engine changes. Cutscenes run in the engine (camera shots worked
out from where the people stand, black bars, subtitles). No generated voices (owner rule 2026-11-28): subtitles only, until
recorded voices exist.

**Act 2 outline (draft for the owner, Phase 4; ~17 missions, ~3.5 h):** Rayan, still owing Brigade Nine, runs a club on the
Corniche as the Harbour Union's front (the first business). Prep jobs and three heists (a jeweller's in the Centre-ville, a
Consortium site office's safe, a night cargo off the trucks at Mghogha), each with its own prep (a getaway car, a uniform, a
layout photographed, a guard bought). Boat runs across the bay at night. Rayan plays the Consortium and Saha against each other;
the mentor (Mourad) is revealed to have sold him to Brigade Nine; the act ends with Mourad's garage burning and Rayan on the
run at heat 5, the helicopter overhead. To be written mission by mission when Phase 4 starts, then confirmed by the owner.
**Built (0.17.0, owner 2026-12-03: "do Act 2's story"):** `assets/missions/act2.json` + `act2.<lang>.json`, 17 missions m17-m33:
17 Le Phare (Tarik gives him the club as the Harbour Union's front: `own`), 18 Opening Night (the Saha crew thrown off the terrace,
Tarik's first envelope), 19 Night Crossing (Samir's speedboat across the bay to the cove past Malabata, holding while they load,
the coast guard), 20 The Weekly (Benali's ten thousand, then tailing him to Brigade Nine's garage), 21-23 the jeweller's preps
(photos of the front and the alley, a black saloon hidden behind it, Karim the night guard bought), 24 Al Yaqout (past two
guards unseen, the safe's dial, the getaway, the take split), 25 Two Fires (Lahlou of the Consortium; his phone planted in
Driss's car), 26-27 the site office's preps (the guards' uniform off their laundry van, photos of the yard and the gate),
28 Building Permits (in uniform past three guards, the safe, Lahlou's ledger), 29-30 the trucks' preps (tailing one from the
Free Zone, a van across the brickworks' bend), 31 The Night Cargo (the escort, the truck to the Corniche beach, the boat across
the bay, the coast guard), 32 Mourad's Price (the ledger names him: he sold Rayan to Brigade Nine for his son; Brigade Nine
arrives), 33 Heat Five (Mourad chased down, his garage burning, five stars, End of Act 2). New characters: Leila (Le Phare's
manager), Rais Samir (the boat), Anouar's inside man Karim, Monsieur Lahlou (the Consortium).

**Reworked (0.27.0, owner 2026-12-07: "boat in a mission to introduce it, the helicopter too, only at military bases; Act 2
more advanced, multi-step, doable").** Same ids and order (saves keep their place). **Two military bases** (`src/world/bases.js`,
`src/sim/military.js`): the navy's on the port mole, an air base at Oum Banin; sentries and rounds, a "Seen" meter, the alarm
opens fire; a soldier's uniform passes at arm's length; the helicopter exists only on their pads.
19 Night Crossing teaches the boat and swimming (marks in the harbour, stop by a floating bale, dive and swim, climb back, the
cove, the coast guard, tie up and step ashore). 21 adds tailing the jeweller's runner; 26 the guards from the van, the police,
the shirts to Anouar; 27 the night round counted unseen and the way out. 29 **Eyes in the Sky**: the uniform, the drive to Oum
Banin, past the sentries to the helicopter, the truck followed from the air, landing. 30 **Blind the Coast Guard**: the boat
round the mole, swimming ashore, in uniform to the naval base's radio mast, out the same way. 33 ends with the escape in the
navy's helicopter past Malabata. The old "Route" and "Roadblock" preps are replaced by 29 and 30.

**Act 3, part one, built (0.86.0):** `assets/missions/act3.json` + `act3.<lang>.json`, missions m34-m37: 34 No Way Home (two
roadblocks on foot, the scooter, the flat), 35 The Ledger (Nadia; Lahlou tailed to the Corniche lookout, he and Benali filmed with
the drone from Leila's boot), 36 Last Orders (Le Phare held against three crews), 37 The Truce (Driss's yard without a weapon,
Brigade Nine side by side, the way out of Dradeb). New steps (`src/sim/missions.js`): `ally` (someone who fights beside him, follows
or holds a place; faints and gets up unless vital), `waves` (crews one after the other against a place or a person), `block`
(a roadblock: the traffic waits, a car is always seen), `calm`, `hush` (no police comes), `arms` (his weapons put away),
`drone` (the drone in the boot of the mission's car). New characters: Brahim the doorman, two of Driss's men.

**Act 3, part two, built (0.87.0):** missions m38-m41: 38 Three Fires (two of Driss's men in his car, six trucks in three yards, a clock), 39 The Abattoir (Sami out of
Brigade Nine's yard, two crews by car, then to his father), 40 Front Page (three envelopes in any order on a motorbike, three stars all the way), 41 Inspector Benali
(the chase over the mountain road to the airfield, the helicopter above). New steps: `crew` (those who keep by him into his car), `burn` (the mission's parked cars set on
fire), `rounds` (people in several places, in any order), `ally` with weapon -1 (one who only follows), `car` with a heading and `guards` / `sneak` with "here" (exactly
there, off the streets), `chase` [6th] (his car's health does not fall below it: he always gets that far), `hush` [2nd] (those after him are called off). New characters: Sami
(24), an editor, a judge, a commissioner (nobody real). **The ship** (`src/world/ship.js`, the *Amal*): decks, containers, a bridge, the captain's cabin with the safe, a
rope ladder he can climb out of the water; 45k-60k triangles a frame with ten guards on her (Detailed), 25k-34k (Light).

**Act 3, part three, built (0.88.0):** missions m42-m47 and the two endings: 42 Tarik's Offer, 43 Eyes on the *Amal*, 44 Two Engines, 45 The Dock Pass, 46 Sunday Night (the heist), 47 The Strait
(the fight at sea, the choice). **Their steps are in `src/sim/steps3.js`** (list at its top): `hunt` (cars that follow his own line), `eyes` (each held in the middle of the drone's picture),
`landed`, `boatat`, `deck` (people who stand on a boat's deck), `power`, `look`, `aboard`, `overboard`, `seafight`, `pick` (the car lock's screen), `place`, `choice` (`src/ui/choice.js`; sets `story.alt`,
later steps are read from `alt[id]`), `ending`, `set`, `sky` (the weather held). `guards` can take their round as points; `safe`, `guards`, `sneak` can stand "here" (on a deck, in a yard).
**Places that are only there while a mission needs them**: `src/world/sets.js` (`putSet(name, on)`: the container yard on the port's quay, its door shut or open, the lights of the other coast),
the ship from m42 to m47, the yard from m45 to m47 (`shipStep` in main.js). **Endings**: `game.ending` 'leave' or 'stay', saved as `end`; leave = the police forget, `boats.list[2]` 25 % faster; stay = businesses
x 1.25 (`shops.js`), his men (`src/sim/men.js`, WhatUp thread `men`). The last mission can be started again (`story.again`, no second pay).

**Content (owner decision 2026-11-27: "brutal", the player is an adult):** brutal combat. Blood and gore **on by
default** (`app_config.blood: true`, also a setting): blood spray and pools, bodies that stay (pooled, the oldest
removed), hit reactions by body part, finishers on downed enemies, fire. The hashish trade across the Strait is part of
the story. Limits that stay: no sexual content or sexual violence, no children in the world, places of worship are
never battlegrounds, no real person or real organisation is depicted, and the title screen says it is a work of fiction.

### 13.2 Side activities and progression

- **Side activities:** street races, the car export list (steal the listed cars, deliver to the port), courier jobs,
  a fight club, a shooting range, stunt jumps, 100 hidden collectibles, businesses to buy (cafés, a club, a garage) that
  pay income.
- **Progression:** money buys weapons (8 in total: fists, bat, knife, pistol, SMG, shotgun, rifle, molotov; in the game now:
  fists, bat, pistol, SMG; the other four parked in `docs/wip/weapons.patch`, owner 2026-11-29), vehicles
  stored in garages, safehouses (save points), upgrades and respray. Skills (driving, shooting, stamina) improve with use.
- **Clothes (0.16.27):** 30 clothes shops (fictional chains) sell what he wears: tops (T-shirts, striped, polos, shirts, hoodies,
  jackets, track tops), trousers and shorts (jeans, chinos, joggers, cargo, shorts), shoes, the djellaba, hats, glasses, watches and
  phone cases, each in its colours; tried on at the mirror before buying (src/sim/clothes.js, src/ui/wardrobe.js). Every vehicle he
  drives into an owned safehouse's garage becomes his, stolen or not (src/sim/garage.js).
- **Vehicles (~20 by the end):** hatchback, small city car, saloon, van, pickup, truck, scooter, motorbike, SUV,
  sports car, police car and van, bus (traffic only), speedboat (Act 2). Built so far (0.4.9): hatch, sedan, van, police car,
  scooter, motorbike, pickup, SUV, bus (9 body styles, shaped in code). All original designs, no real brands. The CC0
  Kenney Car Kit (already used by g_taxi) is a possible base; the final models are reduced to ≤ 2k triangles near and
  ≤ 300 far.
- **Interiors only where missions need them,** each a small separate scene behind a fade: safehouse (one template, used
  4 times), club, warehouse, villa, jeweller / bank, chop shop.
- **Scores:** `MyPC.submitScore` with a "Reputation" score after each mission (top-10 on the TV).
- **Multiplayer:** not in 1.0 (performance first). It could come later with `MyPC.multiplayer`.

## 14. Phases

Phase 0 is this document. Then **5 build phases**. Each phase ends with a version published on GitHub Pages for the owner
to test on the TV, and does not start the next until its **gate** passes (or the owner says to go on).

| Phase | Status (2026-12-01) | Versions | Details |
|---|---|---|---|
| 0. The plan and the TV tests | done | 0.0.1-0.0.3 | sections 17-18.2 |
| 1. Engine, look test, the city | **done**, tried on the TV (Light holds 30 and 60; Detailed 30 held back by the sun shadows) | 0.1.0-0.3.0 | 18.3-18.12 |
| 2. Vertical slice | **done**, tried on the TV; the owner moved on to Phase 3 | 0.4.0 | 18.13 |
| 3. Whole city + Act 1 | **nearly done**: the drive bot, the bot's counts on the hills, Detailed 30 steady, the TV gate left | 0.4.4-0.6.7 | 18.14 |
| 4. Act 2 | **started**, the systems first: weapons, vehicle condition, businesses (club + 2 cafés), Le Phare's interior, heat 1-5 with the helicopter and the army, Focus / character level, the radio, the phone (Step 1), parked cars and carjacked drivers done; **the Act 2 story built (0.17.0: 17 missions, heists, boats)** | 0.7.0–0.17.0 | below |
| 5. Act 3 and 1.0 | **Act 3 built** (0.86.0, 0.87.0, 0.88.0) | | below |

**Phase 4, what is left (2026-12-01), in the order planned:**
1. The Act 2 story: **done in 0.17.0** (17 missions, `assets/missions/act2*.json`, section 13.1).
2. Heists with prep jobs: **done in 0.17.0** as mission steps (`photo`, `guards` / `sneak` with sight and a seen meter, `alarm`, `disguise`, `safe` = the dial `src/ui/safe.js`, `split`).
3. The other interiors: done in 0.11.0 for every kind of place (the fight clubs next: 20 indoor halls); still to come: the jeweller's and the warehouse for the heists.
4. Boats on the bay: **done in 0.17.0** (`src/sim/boat.js`, `src/world/boat.js`: a speedboat at three slips, planing, heeling, the swell, quays; mission steps `boat`, `sail`, `coastguard`).
5. Businesses: a garage to buy; the money's sinks balanced.
6. Side activities set 2: shooting range, stunt jumps, 100 hidden collectibles; the storm weather.
7. Smart NPCs, the next step: routines by the hour (0.16.10), drivers who honk / queue / give way and people crossing the streets
   (0.16.11: `updateCars` in world.js reads a reason per car `m.why`; people.js `startCross` / `crossClear` / `crossStep`, the drivers
   see them in `world.peds`), witnesses who call the police and describe his car (0.16.12: police.js `WIT` / `witStep`, stopped
   by a gun aimed at them or a talk: hush / bribe). The story's people remember him between sessions (0.16.13: `src/sim/memory.js`, WhatUp
   after a break, a line from memory when a mission starts).
8. The phone's Step 2 (`docs/phone_funcs.md`): camera and gallery, RydeMe, his own vehicles and Scooter Bros, the bank account.
9. The owner's list in `todo.md` (camera in walls / in him, the GPS's walking paths and failures, abilities x2, vehicle condition
   for traffic and police, people's clothes, recordings).
- Gate: Act 2 played through on the TV; heists and boats hold the frame rate; saves load from Act 1 into Act 2.

**Phase 1: Engine, the look test, and the city on the TV (technical foundation)** — **done** (0.3.0, section 18.12).
- TV probe, the repo and its lifecycle, input, i18n, settings, saves; the WebGL 2 renderer (time of day, sky, sea, fog, KTX2
  textures, presets Light / Detailed / Ultra and the frame rate apart); the look test; the city pipeline (our own street
  network, blocks, lots, districts, buildings, props, streaming, levels of detail, the visibility table); free camera, test
  car, debug overlay, benchmark, "Measure and send to developer".
- **Gate result** (benchmark `ov60qfvwqe2jfvmjddyp`, measurement `zmsmocblisy6fvhl5uw2`): Light 30 and Light 60 hold, no hitch,
  memory flat; **Detailed 30 not yet steady** (24.5 FPS at 1280 x 720 with sun shadows, 29.4 without): carried into Phase 3's
  gate below. Zero GC standing still; a small residual while driving (todo.md).

**Phase 2: Vertical slice (Medina & Kasbah + Centre-ville at final quality)** — **done** (0.4.0, section 18.13).
- On foot, camera, animations, crowd; enter / exit / steal cars, traffic and people who react; fists, bat, pistol, SMG with aim
  assist; heat 1-3 with police on foot and in cars; day / night, rain; HUD, minimap, city map, pause, autosave; the first three
  story missions.

**Phase 3: The whole city + Act 1 (~3.5 h)** — **nearly done** (0.4.4-0.6.1, section 18.14).
- Done: the whole city streamed; the short pause menu; economy (safehouses, gun dealer, respray garages); side activities set 1
  (export list, courier, two street races, the fight club); scooters, motorbikes, pickup, SUV, buses; the weather set (clear,
  cloudy, rain, sea fog, wind); **Act 1: sixteen missions with cutscenes in the engine**; frames in flight held in memory; the
  city bot (static scan) and its fixes (one street surface, the car on the drawn ground, crossings kerb to kerb, props on the
  ground drawn).
- **Left, in this order:**
  1. **The city bot's drive mode** — **done in 0.10.9** (`src/sim/botdrive.js`, `SDK=... node tools/citybot-drive.mjs <run>
     [--minutes 24] [--starts 6] [--shots 4] [--turbo 10]`, ~40 min; report kept in `bot_log/drive`). The test car drives itself
     with the real physics from 6 places spread over the city (the farthest from each other), taking at each street's end the
     street driven least (`follow.js` `visits` / `plan`), in the right lane, slowing for the corners ahead; it waits where the
     ground is not built yet and runs 10 steps a frame, drawing 1 frame in 10 (~2.5 km of street a minute in the cloud). It notes
     wheels off the ground (wheel nearly straight), the car in the air, jolts (pitch / roll over 1.4 rad/s), knocks from below,
     walls on the street's line, stops against nothing, off the drawn asphalt, stuck (put back further on: 25, 75, 225 m ...
     for the same spot), dead ends and losing the line, once per 30 m each, with a picture of the worst from behind and above
     and a map of the streets driven. **First run** (99 km, 748 of 15,815 drivable streets, 1,035 km in all): wheels off 124,
     in the air 14, jolts 25, a knock 1, walls 5, off the asphalt 1, stuck 32, dead ends 30, lost 2: the steep districts
     (Dradeb, Charf-Mghogha, Tanger el Balia, Marstarkhouch, Beni Ouriaghel, Boulevard Mohamed V) where the car crests and
     flies, and street ends that run into a building corner or a kerb. Traffic and people were off: "people on the asphalt"
     and "traffic stuck" stay with item 2. Coverage: ~10 % of the network a run; later runs can start elsewhere.
  2. **The bot's remaining counts** — **started in 0.10.10** (owner 2026-12-01 "start"). The drive mode showed why cars flew on
     the hills: (a) every street sample took the terrain's height, which is noisy at 4 m (2,714 places where the slope jumped by
     over 10 % between samples, up to -57 % then +52 %): `tools/import-roads.mjs` now smooths each street's height profile (a
     weighted mean within 14 m, three rounds with the junctions set to the mean of their streets' ends, each end eased onto its
     junction over 16 m; the ends attached mid-street take that street's new height): 423 left, heights moved 6 cm typically,
     0.7 m at the 99th percentile; (b) every junction was a flat disc, so on a hill its 6 m rim climbed the whole difference
     (11 % street, 10 m disc: 1.8 m in 6 m): `src/world/surface.js` now tilts each disc to the plane its own streets lie in
     (least squares, at most 30 %), the same for the builder and the game. City rebuilt. The drive bot also drives better
     (narrow streets: the middle, a shorter look-ahead, slower corners) and counts its own misses apart (`botOff`). Over ~100 km
     each (`bot_log/drive-before` -> `bot_log/drive`): wheels off 124 -> 72, in the air 14 -> 8, jolts 25 -> 17, stuck on the
     street 32 -> 4, walls 5 -> 4. Left: the drawn ground's 16 m cells on the steepest crests, the dead ends (47 met, many
     street ends into a kerb), the static counts below.
     The static counts (`bot_log/after`): finer asphalt where steep streets bend up or down (16,638 bumps, 1,590
     steps: cut the 16 m cells only where the slope changes, within a triangle budget measured on the TV), crossings on bends
     (554), cross-slopes (719), the 22 streets cut off and 9 one-way dead ends (`data/road-edits.json`), lamps kept 0.5 m from
     kerbs. Done when every count is zero or explained in the report.
  3. **Detailed 30 steady on the TV:** shadow redraws budgeted and less garbage in 0.6.7; to confirm with "Measure and send" on
     the TV; `updateCars` still allocates (todo.md).
  4. Smaller items: shop fronts done in 0.6.7 (Mourad's and Atlas's garages have none yet); Act 1 balance after the owner plays it.
- **Sound (0.6.2, done):** rain, wind, city, police siren, car horn (loops) and pistol / SMG shots, Freesound CC0 (credits in
  `assets/LICENSES/freesound.txt`). **Owner inputs that wait:** listen on the TV (levels, replace any recording he dislikes);
  how the engines sound (a recording per vehicle, pitched by revs; better recordings of an engine revving through its range would sound more real).
- **Gate:** the owner plays Act 1 and the side jobs on the TV; "Measure and send" shows Quality 30 steady by day and night
  and Performance near 60; the old problem junctions fixed; memory flat over a 30-minute play.

**Phase 4: Act 2 (~3.5 h)** — **started** 2026-11-29 (0.7.0)
- **Weapons first** — **done in 0.7.0** (owner: "start next phase"; `tests/weapons.mjs`): apply `docs/wip/weapons.patch` (knife, pump shotgun, assault rifle, petrol bombs and
  fire), then the shop rows, HUD icons, strings in 4 languages, CH + / CH - on the remote, saves for 8 weapons, a browser check.
- **Vehicle condition** — **done in 0.7.1** (owner 2026-11-29: "health points: it loses speed and control as it gets worse, smoke
  at 30 %, it catches fire at 0 %, side effects in between"; `src/sim/drive.js` `damageCar` / `setCondition`, `src/sim/wreck.js`,
  `tests/wreck.mjs`): 100 → 0, lost in knocks harder than ~15 km/h ((m/s into it − 4) × 3.2, one crash counted once within
  0.4 s, heavier vehicles tougher: bus ×2.2, pickup ×1.35, SUV ×1.3, van ×1.25, police ×1.15, scooter ×0.85), in gunfire at him
  in it (0.9 × the hit) and while it burns. Below 70 less pull and a lower top speed (151 km/h at 70, ~80 at 30, ~50 at 10);
  below 50 the steering pulls to one side; at 60 a light grey haze from the bonnet; at 30 thick grey smoke, the engine coughs
  (the pedal cuts out for a moment, more often the worse it is) and the car wanders; at 0 the engine dies, flames and black smoke
  ("The car is on fire: get out!"), and 9 s later the tank goes: a fireball, burning debris, a pool of fire ~14 s, people
  within 7 m hurt or thrown, him killed if inside, a crime; the burnt-out shell stays (soot black, no lights) and smoulders a
  minute, it cannot be taken; a car he left keeps its condition, one he left burning burns on and goes up. HUD: a condition bar
  under the speed (green / amber / red pulsing / burning). Respray garages also mend the body ("Respray and repair").
  **Owner inputs:** a recording of an explosion (the tank plays the recorded heavy metal impacts and glass, lowered, until then);
  traffic and police cars have no condition yet.
- **Businesses** — **started in 0.7.2** (`src/sim/shops.js` `BIZ`, kind `biz`; `tests/business.mjs`): Le Phare, a club on the
  Corniche (Avenue Mohammed VI, the side away from the sea; 12,000 DH, 900 DH a day; for sale once Act 1 is done, until
  mission 17 gives it), Café Zarqa in Marchan (3,500 DH, 220 a day) and Café Nejma in the Centre-ville (2,800 DH, 180 a day).
  Each pays into its safe with play time (a day = 20 minutes of play, a sleep = half a day), the safe holds three days (a
  toast when it is full), he takes the takings at the door (A / OK: the place's screen: buy / take the takings / two
  improvements each, +25-50 % a day: sound system, VIP lounge; terrace, espresso machine, pastry counter). A door and a lit
  bilingual sign on each building (`src/world/shopfront.js`, atlas 8 rows), a teal $ on the minimap and the city map, saved
  (`bz`: id, cash, improvements). Next: the club's interior behind a fade (the office with the safe, the bar, the dance floor).
- **Vehicle smoke** (owner 2026-11-29 after 0.7.1): from 60 % a few thin grey wisps that grow with the damage (size, rate,
  greyer), the largest ~80 % of 0.7.1's; real car smoke, never pitch black (each darkening puff has a faint light twin).
- **How weapons are held** — **done in 0.7.3** (owner 2026-11-29: "they can't hold the weapons correctly; a knife is not held
  like a gun, the bigger guns with two hands"; `src/world/weapons.js`, `tests/grip.mjs`): the knife, the bat and the bottle in
  the fist (a hammer grip out of the thumb's side: the knife's edge forward, the bottle's neck up); the pistol as the clips hold
  it (down at the side, both hands when raised); the SMG, the shotgun and the rifle in both hands: the animation library has
  pistol clips only, so their pose is built each frame (`holdPose`): the clip, then both arms put on the gun by two-bone IK
  (shoulder, elbow, wrist; the elbow toward a pole), the right hand on the grip, the left on the pump / handguard / under the
  receiver turned as the aim clip's left hand is on the pistol; aiming: the stock in the right shoulder's pocket, the barrel
  ahead (pitched with the camera); carried: across the body, the muzzle low and to the left. Written as one-frame clips into
  LIVE (12) extra rows of the animation texture (`src/world/people.js uploadLive`), him and the nearest armed fighters. Limit:
  the hands have no finger bones, so the fingers stay open.
- **0.8.0 (owner 2026-11-29 after playing):** "the car models are very bad, some have half wheels" — the body's sill is cut round
  each wheel only where a station falls, and the far levels had too few: every level now has stations on the arches; a new
  wheel (rounded tyre, bulging sidewall, recessed five-spoke alloy, cap; faces wound from their normals so both sides show).
  **Settings > Graphics > Vehicle models** (Standard / High / Ultra, `S.carq`; Ultra preset = Ultra): more body stations, each
  cross-section smoothed (Catmull-Rom), rounder wheels, and at High / Ultra door shut lines, chrome handles, window trims, black
  arch lips; the meshes are rebuilt into the same buffers when it changes (`carQuality`). "The road has cuts every 2-4 m" —
  the asphalt photo's cracks are lifted toward its blurred mean in `TEX_FS` (a quarter left), its normal map at 35 %. "He sits
  outside the car" — getting in: the driver's door opens on its hinge (a door leaf + the dark doorway, `buildDoor` /
  `buildDoorway`), he steps in through it turning and sits (`sitEnter`), the door shuts after him; he stays in sight in the
  seat, hands on the wheel (`drive` clip, `rider()` in main.js); getting out the reverse (`src/sim/enter.js` phases 2-3 and
  4-5, `carDoor`, `seatLocal`; `tests/door.mjs`). "An audio settings menu, a volume for each type": **Settings > Audio**
  (master, effects, vehicles, ambience, music and radio, menu sounds; 0-10, 8 = as made; every sound on its kind's bus in
  `src/audio/sound.js`, saved as `MyPC.save('audio')`; `tests/audio.mjs`).
- **Interiors** — **started in 0.8.1 with Le Phare** (`src/world/interior.js` the room, `src/sim/club.js` in / out / people /
  lights, `tests/club.mjs`): his club once bought, A / OK at its door fades to black and puts him inside. The room is built
  under the city (its floor 40 m below the street, the same x / z: the streets stay loaded, coming out is instant), drawn on
  its own (`renderRoom` in main.js: the room, its people, the effects, the room's light: warm from above, a purple fill,
  neon), walked with its own walls (`room` in `src/sim/player.js`: floor, `roomCollide`, `roomCamera`). The hall (18 × 18 m):
  the bar with its lit back bar and stools, a dance floor of lit tiles under moving coloured lights, the DJ's booth, speakers
  and the club's neon sign, velvet booths with candles, columns, neon along the ceiling; the office (a desk and lamp, the
  safe: A / OK opens the club's screen, the takings). By night 24 people (DJ, barmen, a bouncer, dancers, guests at the bar and
  in the booths, Ilyas in the office); by day the barman and Ilyas. No fighting inside; the street is muffled; no autosave
  inside. Still to come: music (a recording, owner rule), the other interiors (the jeweller's, the site office, the garage).
- **0.8.2 (owner 2026-11-30 after playing):** the free aim, time, the camera, the jump, people, crashes, a taxi (`tests/aim.mjs`,
  `tests/taxi.mjs`). **Aiming with a controller** (ZL with a gun or a bottle): the camera goes over his right shoulder, a
  crosshair in the middle of the screen; the right stick moves the camera and the aim together, he always faces the aim and
  walks / runs lightly the way the stick points (strafing; backwards a little slower; never the sprint: 2.5 m/s at full push);
  the shot goes along the line through the crosshair (`aimRay`); a head shot where the line meets the head. The remote (Easy)
  and the melee weapons keep the lock-on. The pistol aimed: both arms out along the aim (IK like the long guns). **Settings >
  Controls > Aiming:** Aim assist 0-10 (0: nothing, the shot exactly along the line; 1-10: a cone of 0.009 × level rad: the aim
  slows over someone (0.62 - 0.02 × level), is drawn toward him (0.05 × level rad/s) and the shot bends onto him), the
  crosshair's colour (6) and size (4) with a preview; saved with the buttons (`as`, `xc`, `xs`). **Time passes**
  (`src/sim/clock.js`): a game minute each real second while he plays (a day = 24 minutes, the night 21:00-5:00 ~8), the light
  follows it (day 7:30-17:30, sunset to 19:00, night by 20:15, dawn 5:15-7:30), the clock on the HUD over the money, saved
  (`clk`); sleeping, the title cards and the Time setting move it. **The camera** is pulled in before anything between him and
  it (the buildings, a parked / moving car, tested along the line and to either side), in at once, out smoothly. **Jump** on X
  (the clips jumpStart / jumpLoop / jumpLand; saved button sets of 12 get it on X when free). **People** never appear or vanish
  in sight (spawned out of view or beyond 95 m; gone only out of sight); the fallen stay where they fell (sliding stops at
  walls) while he can see them; each has a temper (`brave`): hit with fists or a bat, about one in five hits back (becomes a
  fighter), others back off walking, the rest run; around a fight the bold stop and watch, after a shot most run, some cower;
  running people steer round buildings. **Crashes by weight** (`MASS`, `pushDyn` in `src/sim/drive.js`): the impulse at the
  touching point shared by the two masses (scooter 130 kg, motorbike 210, hatch 1,150, saloon 1,350, van 1,900, bus 11,500): a
  scooter is flung, spun and knocked over and his car hardly slows; a parked car is shoved and turned; what was hit slides on
  and stops with the tyres' grip (`knockStep`), never into a building; his damage is the knock as felt. Measured at 50 km/h:
  speed lost scooter 1.7 m/s, parked car 10.1, wall 10.3. **Tangier's petit taxi** (style 9 `taxi`): the hatch in the city's
  light blue with a yellow band and a roof sign lit at night (`CAR_FS` flag 8), 22 % of parked hatches and ~45 % of traffic
  hatches. **Button hints** at the bottom are off by default (Settings > Button hints). Fixed: since 0.8.0 the weapons in hands
  were not drawn (the instance counts held 64 keys, there are 79 now); the talking pairs at a street's end stood inside each
  other. Car models from free assets: the CC0 ones reachable from here (Kenney, Quaternius) are flat-shaded low-poly toys, below
  our coded cars; nicer ones (Sketchfab CC-BY etc.) need the owner to upload them to a release, as for the people.
- **0.8.3 the car radio (owner 2026-11-30; GUIDE.md section 25, `MyPC.music`, API 27):** the player's own MyMusic playlists and
  favourite stations, played by My PC (the TV's player, the TV's volume); the game only gets JSON and draws its own radio
  (`src/audio/radio.js`, `src/ui/radio.js`; never a MyMusic screen, a player or a station list of our own). Only when
  `MyPC.apiLevel >= 27 && MyPC.info().bridges.music`: otherwise no panel, no menu row, no radio buttons in Settings > Controls.
  In a car: a panel over the speed (logo or initials, source, station / song, artist, the song's progress from `pos + (now - ts)`
  four times a second or LIVE, play icon, its buttons), a "now playing" card at the top on a change, and the **radio wheel**
  (owner: "like GTA 6"): hold **L**, the right stick points at a station (Radio off at the top), letting go tunes it; one ring per
  source, the other with D-pad up, pages of 11 with D-pad up / down when there are more; the remote: Pause menu > Radio
  (arrows, OK, Back; the world waits). Buttons (Settings > Controls, driving): X play / pause, R next, D-pad down previous,
  D-pad up Radio / Playlists, L the wheel (saved sets of 9 get them where free). Errors by `e.code` on the display
  (`not-found` reads the lists again, `empty`, `signed-out` "Sign in to Google Drive in Control Panel > Google Drive",
  `gone` "USB drive unplugged", `unsupported` hides it) and `state.error` for 5 s; empty lists say where to make them.
  Remembered (`MyPC.save('radio')`): the last source, playlist, station. Getting in: the panel offers "X: play <the last>"
  (it starts by itself only with Settings > Audio > **Auto-play radio**); getting out stops what the game turned on and getting
  back in brings it back. **Stop the music when I quit** (on): `MyPC.music.pause()` in `onDestroy`; `onResume` reads the lists
  again. Check: `tests/radio.mjs` (a fake `MyPC.music` added to the SDK).
- **0.8.4 (owner 2026-11-30):** the radio made small (one slim line at the top with the title only; the buttons as before) and the
  **wanted level rebuilt to five stars** with the owner's crime table and search times (section 5 "Heat": the units, the
  helicopter, the army, the police driving and the team on foot). Check: `tests/wanted.mjs`.
- **0.8.5 (owner 2026-11-30):** the HUD redrawn after his picture, Settings > HUD (size, accent colour for the HUD and every menu,
  each part on / off, street name off by default) and a title screen (Continue / New game / Settings over the city): section 7.
- **0.8.9 (owner: "only when needed"):** the Focus and stamina bars are hidden while full; each fades in when used or refilling
  and out 1.5 s after it is full again (`barShow` in play.js, 10 Hz).
- **0.8.8 Character level (owner 2026-11-30, replaces 0.8.7's four Focus levels):** ONE level per playable character, 1-20,
  from ONE XP pool (`src/sim/focus.js`). XP to the next level = round10(150 + 60 × (level − 1)^1.45): 150 for 2, 1 600 for 11,
  4 120 for 20, ~34 000 in all (`CURVE`, `setCurve`; app_config `xpBase` / `xpGrow` / `xpPow`). Every 0.8.7 reward goes into it,
  plus **+10 a full sprint** (sprinting without a break from ≥ 90 % until out of breath, once per emptying) and +10 a full swim
  (`swimStep`, ready: no swimming yet). **Abilities follow the level, straight from level 1 to 20** (`ABIL`, `abilityAt`, `stats`):
  max HP 100 → 150 (≤ 3 a level; a new level heals what it adds), melee damage ×1.00 → ×1.30 (`melee` in combat.js), sprint
  20 → 55 s, swimming 25 → 60 s, stamina recovery 4 → 8 % a second, Focus 3 → 10 s. **Stamina is new** (sprint was unlimited):
  `sprintStep` in `footInput`; out of breath, he jogs until 25 %. **Death / arrest:** the XP toward the next level goes to 0
  (`focusFate(n)` once per fate, n = deaths × 4096 + arrests), the level and its gains stay, the old costs (money, guns) too; a
  toast says what was lost. A 0.8.7 save (one total) is turned into levels. **No progression on the HUD** (the Focus energy bar
  stays, a stamina bar shows only while it is not full); **Pause menu > Character**: the level (badge, XP bar, what is left,
  MAX LEVEL at 20, the three headline values) apart from the abilities (Strength, Stamina, Focus: each value, a bar from level 1
  to 20, what the next level adds). Check: `tests/character.mjs` (was tests/focus.mjs).
- **0.8.7 Focus (owner 2026-11-30):** a permanent progression per playable character (`src/sim/focus.js`; only Rayan so far,
  each character id has its own record) and the slow motion it buys. **Levels** (cumulative XP): 1 at 0 = 3 s, 2 at 500 = 5 s,
  3 at 1 250 = 7 s, 4 at 2 500 = 10 s. **XP, from events the systems already raise** (never per frame): clean driving +10 per
  60 s at the wheel moving over 5 m/s and 300 m without a collision (`focusCollision` from `push` / car-to-car / `damageCar` in
  drive.js and a person knocked down; any collision restarts the minute), +75 a driving challenge finished clean (a race with a
  medal, once per race; a courier delivery, the first 5); a mission passed +150 if he never died in it, +100 if he never failed
  it (once per mission, `focusMissionPass` / `focusMissionFail` in missions.js); an encounter won +50 (enemies from
  `setHostile` until all are down, agents.js), +30 a kill while unhurt in that encounter (`hurtPlayer`; at most 6); a headshot
  on an enemy +15 and +20 when a streak reaches 3 (`shoot` in combat.js: a body hit or a miss ends it); a ring win +75 once per
  fighter (`end` in jobs.js). Not enemies: civilians who hit back (`A.civ`), his people, the ring. **Never lost:** death,
  arrest, failure, another character or a new game keep XP (saved apart: `MyPC.save('focus')`, with the dedupe); only the
  energy resets (full after a death / arrest, `focusFate`). **Slow motion:** R3 (when no action is bound to it) or the
  remote's Play / Pause (`keys: ['media']`); the fixed step's clock × 0.35 (`acc` in `frame`), his aim's turn rate divided by
  it; the energy runs in real time and refills in 40 s; a vignette in the accent. **HUD:** FOCUS + level, the energy bar and an
  XP hairline under the stars, the rewards as they come, a level-up card; Settings > HUD > Focus; Pause menu > Focus (progress,
  how to earn). Check: `tests/focus.mjs`. `tests/ring.mjs` fails the same way on 0.8.6 (win / knockout), not from this.
- **0.8.6 (owner 2026-11-30):** the HUD's corners 10 px from the screen's edges (owner: "as close to the corners as possible, not
  to block the view"; closer than the guide's 5 % margin, on his word) and a bigger weapon icon in its box. **Bug fixed, getting
  out "re-rendered the whole world":** while he stood up (camMode 3, no car) `updateCamera` fell through to the tour's viewpoint
  at Place de France for ~0.8 s, so the city around it was drawn and then the street again; now the car's camera is held, and
  the foot camera starts from it (`camFrom` in player.js) and glides behind him.
- **Act 2 story** (section 13.1 outline): ~17 missions in `assets/missions/act2*.json`, written and agreed with the owner first.
- **Heists with prep jobs:** a heist = a board of prep steps (each a small mission) then the job; new step types: stealth
  (vision cones, guards on routes, an alarm with a timer), a disguise, a lock / safe minigame on the remote, splitting the take.
- **Interiors** behind a fade, each a small scene with its own budget: the club, a jeweller's, a warehouse, the safehouse
  template (section 13.2).
- **Boats on the bay:** a speedboat (shaped in code), water physics on the sea plane, the port's slips and the coves; night runs.
- **Heat 4-5** — **done in 0.8.4** (five stars, roadblocks, the intervention van, the helicopter with its searchlight, the army).
- **Businesses:** cafés and the club done (0.7.2); a garage to buy; the money's sinks balanced.
- **Side activities set 2:** a shooting range, stunt jumps, 100 hidden collectibles; **storm** weather (wind + rain + lightning).
- **Smart NPCs, the next step** (section 16b): people with routines (work, café, shop, home by the time of day), drivers that
  honk, queue and give way, witnesses that remember the player's car.
- **Gate:** Act 2 played through on the TV; heists and boats hold the frame rate; saves load from Act 1 into Act 2.

**Phase 5: Act 3 and finishing (~3 h)**
- Act 3 (~14 missions): open war, chases, the final heist on a cargo ship; two endings (leave by sea, or stay and run the city).
  Mission by mission in `ACT3_OUTLINE.md` (owner 2026-12-25: "Build Act 3"; three releases, one a part; **all built: 34 to 37 in 0.86.0, 38 to 41 in 0.87.0, 42 to 47 in 0.88.0**).
- Balance of the economy and difficulty over the whole story; Reputation scores (`MyPC.submitScore`).
- Polish: animation (hand grips per weapon, people knocked down getting up), the sound mix and the radio (recordings only),
  menus and screens at the AAA bar; the translation review (fr / es / ar) by a speaker.
- A 2-hour soak test (memory flat, no crash); a performance pass on every preset on the owner's TV; the remote-only and phone
  passes again.
- The guide's checklist ticked; **publish 1.0**. Later (not 1.0): `MyPC.multiplayer`, the garage upgrades.

## 15. Risks and how we handle them

| Risk | Answer |
|---|---|
| The TV is weaker than assumed (the owner's is a Mali-G31) | Quality is locked at 30 FPS with a 26 ms chip budget; Performance can drop to 854×480, a shorter view and fewer people without touching gameplay |
| 10 hours of story is a lot of content | Missions are data on a small set of reusable objectives; phases end with playable, published acts |
| Shader compile or upload hitches | All programs built at load; GPU uploads capped per frame; city generation time-sliced |
| Memory growing over a long session | Fixed pools, slab buffer allocator, the 2-hour soak test as a gate |
| Download over ~60 MB, or memory on 1 GB TVs | Generated city, KTX2 / Basis compressed textures, quantised data, per-category budgets checked by the build, far districts dropped from video memory |
| Road data quality (g_taxi needed many fixes) | The road-edit file + our own road-check bot |
| Playable with the remote alone | Easy controls with auto-aim, auto-gas and lane assist, tested in every phase |
| Mature content on a family TV | A blood setting + an owner switch in `app_config` |
| USB offline copy | Classic bundled script, `fetch()` with relative paths, saves only in `MyPC.save` |

## 16. Repository layout

```
index.html  mypc-app.json  icon.svg  .nojekyll  CLAUDE.md
src/main.js  src/settings.js  src/i18n.js   the My PC lifecycle and the loop, graphics settings, strings in 4 languages
src/engine/     GL wrapper (low-latency context, frames in flight), maths, shaders
src/world/      streaming tiles, the street surface, facades, cars and bikes shaped in code, people, props, weather, signals
src/sim/        player, cars and bikes, entering cars, traffic agents, combat, police, missions, jobs, shops, route, saves, bots
src/ui/         play HUD + minimap, game menu, city map, debug overlay
src/audio/      sound.js (the recordings), assets/audio/engine-worklet.js
assets/         city/ (tiles, roads, far city, visibility table), people/, tex/ (KTX2), fonts/, audio/, missions/, LICENSES/
data/           taxi/ (the one-time copy of g_taxi), city/ (our street network), osm/, road-edits.json
tools/          import-roads, build-city, build-pvs, people, assets, citybot, results, stamp, build
tests/          Playwright: look, gc, play, ring, bike, weather, story, pvs, probe, stats
bot_log/        the city bot's kept runs (before / after)
docs/           DESIGN.md (this), phone_funcs.md, wip/ (todo.md at the root) (parked work: weapons.patch)
dist/game.js    built by esbuild, committed (Pages serves it as is)
```

`app_config` keys (owner-changeable, defaults in code): `dayMinutes` (48), `blood` (true), `trafficScale` (1),
`preset` (auto), `debug` (true: the overlay may be turned on).

## 16b. The quality bar (owner rule 2026-11-28, applies to all work)

AAA tier everywhere, never cheap: menus and screens designed like a 2026 AAA game (full-screen, layered, animated,
bundled typefaces, button glyphs, descriptions, maps, previews); smart NPCs (they notice the player and each other, react
to danger and noise, keep routines: work, cafés, shopping, going home, and drivers who give way, honk, queue and flee);
a world that makes sense (every tree, lamp and parked car on a pavement or a parking lane, never on asphalt or in a
building; pavements continuous; streets connected); graphics presets **Light / Detailed / Ultra** (Ultra for stronger,
newer devices: 1080p, sharper shadows, the farthest view and the most people) and **Console** (section 10b).

## 17. Owner decisions (2026-11-27, later ones dated)

| Question | Decision |
|---|---|
| Name and id | **Strait Kings**, id `strait-kings` (never changes) |
| City names | **Real Tangier names** (districts, streets); people, gangs, police units and brands stay fictional; from step 8 of `docs/XBOX_TV_PLAN.md` Tangier's famous cafés, hotels and cinemas carry their real names (owner 2026-12-22) |
| Content | **Brutal**, blood on by default ("I am a 37 year old man") |
| Repo | `imad-os/g_straingkings`, push straight to `main` |
| Extras | Scores = Reputation, no multiplayer in 1.0, the `app_config` keys above |
| TV numbers | 0.0.1 results received (section 18); 0.0.2 measures the chip's time and pacing |
| 3D models | **Free models + photo textures** (CC0 / CC-BY, reworked), cars shaped in code (section 11b) |
| Download | **Up to ~60 MB in total**, playable after ~10 MB (section 9) |
| Frame rate | **Two modes:** Quality = locked 30 FPS with full detail (default on TVs), Performance = 60 FPS (section 10) |
| Quality | **Very high visual quality is essential**; no boxy shapes |
| Graphics (2026-11-28) | Flexible settings: presets Light / Detailed / Ultra, the frame rate apart (section 10) |
| Console level (2026-12-22) | A fourth preset for the Xbox One X, looking like console games (section 10b) |
| Quality bar (2026-11-28) | **AAA in everything**, without being reminded (section 16b) |
| Audio (2026-11-28) | **No generated audio**: professional recordings only (section 3) |
| Tools (2026-11-28) | "Measure and send to developer" and "Report a bug" stay in the game for good |
| Weapons (2026-11-29) | Skip the new weapons for now and do the rest; kept in `docs/wip/weapons.patch` |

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

### 18.1 TV test 0.0.2 (report `7w4idmkubmx6lr4dqmvy`)

| Check | Result on the owner's TV |
|---|---|
| rAF alone (nothing drawn) | 60 FPS, 0 % late |
| A normal canvas, empty | 51 FPS, 17–20 % of frames late (the 50 FPS cap of 0.0.1) |
| **A low-latency canvas** (`desynchronized`), empty | **60 FPS, 0 % late** |
| City street locked at 30 FPS, 1280×720 (normal canvas) | **30 FPS, 0 % late** |
| GPU timer queries | Exposed, but the Mali-G31 driver always answers 0: useless here; frame pacing is the measure |
| Draw calls (no slower than an empty screen) | ~1,200 per frame; 0.36 ms of CPU per 100 draws |
| Triangles | ~1.5 M per frame (instanced, mostly small) |
| **Pixel shading = the limit** | Blended full screens of a facade-like shader per frame: 854×480 ×4, 960×540 ×3, **1280×720 ×2**, 1920×1080 below 1 |
| Uploads | 2.5 MB buffer or a 768² texture per frame without a late frame, but 5–6 ms of CPU: stream at most ~1 MB per frame |
| MSAA 4× at 720p / native 1080p | 39 FPS / 41 FPS: no MSAA, no native 1080p |

What it means:
- The cap comes from the page compositor, not the chip. The game will draw through a **low-latency canvas** if TV test
  0.0.3 confirms it holds with the city scene and an HTML HUD on top, and does not tear.
- **Pixel shading is the budget** on this TV: at 1280×720, about 2 full screens of shading per frame at 60 FPS and about
  4 at 30 FPS. So: cheap per-pixel shaders, opaque front-to-back drawing (the chip skips hidden pixels), little
  transparency, post-processing at the internal resolution, then one cheap upscale to the screen.
- Shader programs are slow to build (about 60 ms each, no parallel build): few programs, all built while loading.

### 18.2 TV test 0.0.3 (report `qfx8ckih6geo3i5h23v4`): the low-latency canvas works

| Drawing path (the city street, the HUD panel on top) | Result |
|---|---|
| Normal canvas, 1280×720 | 47.8 FPS, 24 % late |
| **Low-latency canvas, 1280×720** | **59.8 FPS, 0.4 % late** |
| Low-latency, 960×540 | 60 FPS, 0 % late |
| Low-latency, 1280×720, locked 30 | 30 FPS, 0 % late |
| Low-latency, 1280×720 drawn into a 1920×1080 canvas (upscale pass) | 47 FPS, 22 % late |
| Moving bars (tearing) | **Clean**, no tearing (owner) |

**Decisions:** the game draws through a low-latency WebGL canvas (`desynchronized: true`) sized at the internal resolution
(Quality 1280×720, Performance 960×540) and lets the TV stretch it to the screen; never a 1080p canvas. On the owner's
TV, 60 FPS at 1280×720 is within reach in Quality mode for scenes like the test; locked 30 stays the fallback for heavy
scenes. Performance mode draws straight into the canvas (tone mapping in the material shaders, no extra full-screen pass);
Quality adds one post-processing pass at 1280×720 only if the frame time allows.

## 18.3 The look test (0.1.0)

One real area (Boulevard Pasteur, Place de France and the blocks around, 760 m square) at final quality, before scaling:
real streets with asphalt, curbs, sidewalks, zebra crossings and road paint; 1,117 generated buildings (5–11 floors,
smoothed per block) with window openings, frames, glass with rooms and curtains behind, blue / green / white shutters,
iron balconies, mouldings, shops with stone pilasters, signs, awnings and lit displays, roofs with parapets, stair
houses, tanks and satellite dishes; palms and cast-iron lamps; 514 parked and 26 moving cars shaped in code (petit taxis
included); the far city, hills and the sea; day, sunset and night; sun shadows. In SwiftShader (no GPU) the Quality view
draws ~350k triangles in ~250 draw calls; Performance ~145k in ~155. People come next (Quaternius CC0 characters).

## 18.4 The look test on the owner's TV (0.1.0) and the first speed-up (0.1.1)

Owner 2026-11-27: "I like it". Performance (960×540): 50+ FPS, under 18 % late frames, playable. Quality 30 (1280×720,
shadows, normal maps): 19 FPS, 84 % late. Quality 60: 22 FPS, 48 % late. The chip is limited by pixel shading.

0.1.1 changes, without changing the look (checked on screenshots):
- **One small shader per material group** instead of one shader for everything: photo materials, glass, plain paint,
  sea, cut-outs (`GROUP` in `src/engine/gl.js`; meshes keep [start, count] per group). Fog per vertex; glass reflections
  and paint highlights per window / object corner; no sun disc in reflections (the sky keeps it).
- **Cached sun shadows**: redrawn only when their 128 m window has moved 12 m, from the buildings' simple shapes, palms
  and lamps; cars get soft blob shadows instead.
- Chunks drawn strictly nearest first per group; detailed buildings within 100 m (Quality 30), 85 m (Quality 60),
  70 m (Performance). ~157k triangles in Quality instead of ~360k.
- **Automatic resolution**: one step smaller when more than 10 % of frames in a second are late (1280×720 → 1152×648 →
  1024×576 → 960×540 → 854×480 → 768×432), one step sharper after 8 good seconds; the TV stretches the picture.
- The Capture button sends a bug report with a picture (`MyPC.bug`), read with `node tools/results.mjs`.

## 18.5 The menu and "Measure and send to developer" (0.1.2)

Owner 2026-11-27 on 0.1.1: "way better"; Quality 30 "is locked on 40 in both day and night" (before: fine at night, drops
by day). Unclear whether 40 means FPS or % late frames, so 0.1.2 measures it on the TV instead of guessing:
- **Menu** (OK on the remote, **+** on the controller; Back closes): Camera, Time, Graphics (each changed with left / right),
  **Measure and send to developer**, Report a bug (with a picture), Hide the text, Close.
- **Measure and send**: drives the Pasteur tour 10 s (after 2 s to settle) in each of Quality 30 / Quality 60 / Performance,
  by day and by night (6 runs, ~1 minute); per run: FPS, share of late frames (> 40 ms in locked 30, > 22 ms at 60), worst
  frame, the resolution it ended on, draws, triangles, shadow redraws. Sent with `MyPC.bug` (+ a picture) and
  `MyPC.report`; the code stays on screen for 60 s. Read it here with `node tools/results.mjs 1 <code>`.

## 18.6 People on the look test (0.1.3)

The crowd's first version, from the owner's Quaternius CC0 packs (release `Cld`), built by `node tools/people.mjs` (~5 s):
- **Bodies:** the free edition's two "superhero" bodies, made regular (radial scale around arm, neck and chest bones), 22
  bones kept (fingers merged into the hand), two bones per vertex. Three levels of detail per body (~6k / 2k / 0.6–1.1k
  triangles with every hairstyle included; only one is drawn). Hair (rigged to the head bone), beard, eyebrows, eyes.
- **Clothes without new meshes:** each vertex has a region (head, neck, hand, arm, trunk, leg, robe) and an offset to a
  smoothed, larger body (shirt, trousers wider toward the ankle, shoes, headscarf) plus that surface's own normal (fabric
  instead of muscles). The shader draws the outfit per pixel from the rest pose: short / long sleeves, trousers / shorts,
  shoes, the collar, the waist, and a **headscarf** around the face oval; a **long robe** (djellaba, long skirt) is a flared
  tube that follows the legs while the legs thin inside it. Colours per person (skin tones, Tangier street clothes).
- **Animation:** 18 clips (idle, talk, walk ×2, jog, run, sit, sit and talk, cower, die, hit, jab, cross, pistol idle /
  shoot, interact, dance, drive) retargeted as world-rotation changes from the mannequin's rest pose to each body, baked
  at 30 FPS into one RGBA16I texture (22 bones × 3 texels per row); the vertex shader blends two frames. Walking speed
  is measured from the planted foot (0.95 m/s), so the feet do not slide.
- **Crowd:** a pool of 72, Quality 56 / 48 and Performance 28 in use, drawn within 110 / 100 / 75 m; one draw per body and
  level of detail (≤ 6) plus soft round shadows. They walk the sidewalks (Boulevard Pasteur and Place de France 12× busier),
  go on along the next street at an end, stand and talk in pairs facing each other, and come back out of view near the
  camera when far. `?dev&lineup=idle|walk|talk` puts 7 people in a row in front of the camera.
- Download: `people.bin` 1.45 MB (0.95 MB gzipped; the animation is 0.9 MB of it), `people.ktx2` 0.2 MB.
- Next for people: a proper shirt / jacket / trouser shape (folds, a looser cut), a hood for the djellaba, more bodies
  (Universal Animation Library 2 and the paid kit are not needed for that), hero characters with all 65 bones.

## 18.7 The first "Measure and send" from the TV (0.1.3, report `kfc6d2btdoq0cwva5qe4`)

Each run drives the same 10 s of the boulevard with people (Tizen 10, 1280×720 canvas, low-latency, automatic resolution):

| Mode | Day | Night |
|---|---|---|
| Quality 30 | **29.4 FPS, 4 % late**, settled at 960×540, 185k triangles, 23 people | **29.9 FPS, 0 % late at 1280×720**, 187k, 23 people |
| Quality 60 | 48.5 FPS, 19 % late, down to 768×432 | 50.7 FPS, 15 % late, 768×432 |
| Performance | 56 FPS, 7 % late, down to 768×432, 142k, 12 people | 55.8 FPS, 6 % late, 768×432 |

What it means:
- **Quality 30 is steady** (the default on TVs, the owner's priority 2): 30 FPS with almost no late frame. By day it needs
  960×540 (the sun's shadows; 13 shadow redraws in 10 s), at night it holds 1280×720.
- **Quality 60 cannot reach 60** on this TV, even at the smallest picture: not a useful mode here.
- **Performance is close** (56 FPS) but only at 768×432, where the picture is no longer the limit: drawing (triangles,
  draws) or JavaScript is. 0.1.4's cost tests measure which: Performance at 960×540 with everything, then without people,
  without cars, with simple buildings only, at 768×432; Quality 30 at 1280×720 with and without sun shadows; and the
  JavaScript time of each frame.
- Night windows on far buildings were too many and too bright on the TV (55 % lit, near white): now 32 %, warm, each its
  own brightness.

## 18.8 The cost tests on the TV (0.1.4, report `e94jvdc6qekovawift1b`) and the cuts (0.1.5)

| Run (by day) | FPS | Late | Triangles | JavaScript per frame |
|---|---|---|---|---|
| Performance 960×540, everything | 51.6 | 14 % | 132k | 1.48 ms |
| … without people | 53.9 | 11 % | 122k | 1.32 ms |
| … without people and cars | 56.6 | 6 % | 102k | 1.21 ms |
| … and simple buildings only | **60.0** | **0 %** | **73k** | 1.17 ms |
| Performance 768×432, everything | 53.2 | 12 % | 129k | 1.49 ms |
| Quality 30 1280×720, everything | 26.3 | 25 % | 171k | 1.69 ms |
| Quality 30 1280×720, no sun shadows | **30.0** | **0 %** | 176k | 1.52 ms |

What it means: **JavaScript is cheap** (1.2–2 ms a frame). **Performance is held back by the triangles** (a smaller
picture barely helps; at ~75k it holds 60 with no late frame). **Quality 30 at 1280×720 is held back by the sun's
shadows** (the redraws: 13 in 10 s, each a whole frame's work).

0.1.5 cuts (Performance ~119k -> ~76k triangles on the tour, Quality ~150k -> ~138k, measured in the browser):
- Per mode distances (`GFX` in `src/main.js`): detailed buildings 100 / 85 / **55 m**; cars in three levels of detail
  (new far level ~0.2k triangles) to 55 / 120 / 220 m (Performance 26 / 65 / 140 m); people 14 / 42 / 110 m (Performance
  9 / 26 / 70 m); palm fronds within 500 / 400 / 220 m; street pieces within 1300 / 1100 / 650 m; far city within
  3000 / 2400 / **1100 m**.
- The far city in 250 m groups (they were 600 m: too big to skip) and its terrain at 80 m (was 40 m: 11k -> 2.7k triangles).
- **Sun shadows drawn over 3 frames** into a second map while the old one is used, then swapped; the ground no longer casts
  (it never shows a shadow of its own).
- The measurement now also counts triangles by kind (ground, detailed, simple, far, cars, people, cut-outs, shadows).
- **Owner decision 2026-11-28: "Measure and send to developer" and "Report a bug" stay in the game for good** (in the final
  game: the pause menu), so the owner can always show what he means with a code.

## 18.9 After the cuts (0.1.5, report `assjwwlpcjzwqszlh5kt`)

| Run (by day) | FPS | Late | Resolution | Triangles |
|---|---|---|---|---|
| Quality 30 | 29.4 | 4 % | 960×540 (automatic) | 183k (people 49k) |
| Quality 60 | 44.3 | 27 % | 768×432 | 168k |
| Performance | **59.1** | **2 %** | 768×432 | 96k |
| Performance 960×540, everything | 55.8 | 8 % | 960×540 | 91k |
| … without people | 59.3 | 1 % | 960×540 | 78k |
| Performance 768×432 | 59.7 | 0 % | 768×432 | 88k |
| Quality 30 1280×720 | 26.1 | 29 % | 1280×720 | 165k |
| … without sun shadows (and surface detail) | 30.0 | 0 % | 1280×720 | 167k |

- Performance holds 60 at 768×432 (the photo of that picture looked blocky); at 960×540 people are the last cost: every
  person carries all hairstyles of its body (only one drawn), so 25 people = ~49k triangles.
- Quality 30's shadow redraws are now almost free (0.5k triangles a frame): what costs at 1280×720 by day is the shading per
  pixel (sun shadows and/or surface detail: 0.1.6 measures them apart).
- Quality 60 never reaches 60 on this TV. Owner 2026-11-28: instead of fixed modes, flexible settings (0.1.6, section 10).

## 18.10 Phase 1: the whole city, streamed (0.2.0)

- **`node tools/build-city.mjs`** (~5 min on 4 cores, worker threads) builds the whole map from `data/taxi` into
  `assets/city/`: the streets of the whole city are merged once (Clipper, 4 s) and the box minus the streets gives **1,310
  city blocks**; each block -> street-facing lots (deterministic per block, heights by **district**: the nearest named area
  of `city.json` + anchors for the centre and the corniche, rules of section 2.1), **36,679 lots**; then **717 tiles of
  256 m** (binary, positions in cm from the tile's centre): asphalt and sidewalks in 16 m cells, block floors in 32 m cells,
  curbs, lamps, palms on the avenues, parked cars, and the lots whose centre is in the tile. Plus `far.bin` (the skyline: one
  simplified hull per block, roof triangulated, 87 KB), `terrain.bin` (40 m, the box + 800 m), `roads.bin` (every street, for
  people, traffic, paint and heights), `index.json` (tiles, names, 24 places). 26 MB in all (18.5 MB gzipped); only the tiles
  near the camera are downloaded.
- **Runtime (`src/world/world.js`):** tiles within 260 / 330 / 400 m (view distance short / medium / far) are fetched (3 at a
  time) and built a small step at a time (2–4 ms a frame: one 64 m chunk's ground, curbs, paint, lamps, palms, then its simple
  buildings one by one), and freed 200 m further out. Beyond: the skyline and the hills of the tiles that are not loaded, in
  1 km groups (contiguous tiles = one draw); the hills around the box (80 m, no cells under the sea) and the sea. Streaming
  waits while a shadow map is being drawn from the chunk list. People and moving cars pick streets near the camera (grids).
- Measured in the browser on the Pasteur drive: Light ~88k triangles / 150 draws, Detailed ~190k / 250 (the TV held 60 at
  ~75k and a steady 30 at ~185k).
- Menu: **Go to** (24 named places of Tangier) and **Height** (street, rooftops, sky) put the free camera there.
- Known gaps (next): g_taxi kept only the main and named streets (455 km), so the medina and many neighbourhoods are giant
  blocks with empty middles. Next: add the unnamed residential streets and lanes from the raw OpenStreetMap extract
  (`osm/roads.json` in g_taxi: 1,556 km residential, 58 km living streets) and the coastline; ground without 16 m cells (UVs
  in `highp` from the chunk's corner) so the data stays small; then the test car, debug overlay and benchmark route.

## 18.11 The game menu, Ultra, a city that makes sense (0.2.1)

- **Owner 2026-11-28:** the settings screen looked poor; menus must look and feel like a 2026 AAA game; the quality bar
  (section 16b) applies to everything from now on; an **Ultra** preset for stronger devices.
- **The menu (`src/ui/menu.js`, `css/game.css` `.gm*` / `.gs*`):** a full-screen pause screen over the dimmed city (the
  world waits), bundled typefaces (Barlow Condensed, Inter, Cairo for Arabic; SIL OFL, `assets/fonts/`), the logo and where
  you are at the top, a large list with a gold accent on the left, a context panel on the right, button glyphs at the bottom
  (A / B / ◀▶ on a controller, OK / ↩ on the remote). Screens: **main** (Resume, Go to, Camera, Time of day, Graphics, Measure
  & send, Report a bug, Hide the HUD), **Go to** (Tangier's 24 places, the **city map** drawn once from the streets with the
  place and the camera marked, the height as chips), **Graphics** (preset cards Light / Detailed / Ultra, Custom as soon as an
  option is changed; Display: frame rate, resolution, numbers on screen; Detail: sun shadows off / on / high, surface
  detail, detailed buildings, view distance, people, car detail; Recommended settings). Each option: its value with ◀▶ and
  a bar of its choices; on the right its explanation, its cost (dots) and the **graphics load** meter for this device
  (smooth / some late frames / for stronger devices). Only class and text changes when moving; opacity and transform
  animations. Closed, the menu is out of the page (`display: none`): hidden text kept the page's fonts loading forever.
  Long lists (Graphics, Go to's 24 places) scroll inside their own box by transform to a row's top; rows that do not fit
  whole fade out (never half rows) and a thin gold scrollbar shows the position; no CSS masks (an extra pass over the whole
  screen on TVs, and they stalled the cloud browser). **The city holds still behind the menu:** it is drawn only for a moment
  after something behind it changes (opening 0.4 s, camera 1.5 s, time of day 2.5 s, a graphics option 3 s, so the change
  shows live); otherwise the last picture stays and the chip is free for the menu's animations.
- **Where you are:** the HUD and the menu show the street (the nearest named street within 30 m, `world.js streetAt`) and
  the area (the nearest of the 24 places), e.g. "Boulevard Pasteur · Bni Idder, Tangier", checked twice a second and
  written only when it changes. Arabic uses the Arabic names (OpenStreetMap's, or `placesAr` in `i18n.js` for places it
  names only in Latin letters; never guessed) and "كم".
- **Ultra:** up to 1920×1080 (automatic starts there), a 2048² shadow map, detailed buildings within 140 m, the longest
  view (tiles within 500 m, skyline to 4.2 km), 72 people, cars in full detail to 70 m. First settings by device: Ultra at 60
  on `high`, Detailed at 30 on `mid` (the owner's TV), Light on `low`. Resolutions are saved as widths (0.1.6's 1..6 migrate).
- **What makes sense (`tools/build-city.mjs`):** every lamp, palm, street tree and parked car is checked against every
  street's asphalt (and the junction plazas) and against the buildings around the tile: 7,071 lamps, 5,385 palms, 27,732
  parked cars (both ends clear of other streets), and **5,741 street trees** on the pavements of ordinary streets (none in
  the medina's lanes, fewer in the industrial zone, crowns no wider than the room before the facade). Trees
  (`props.js tree`): a forked trunk, a solid crown and leaf-cluster cards drawn by the cut-out shader (extra 3); beyond the
  cut-out distance only the solid crown is drawn.
- **Traffic routes (`world.js`):** a junction graph of every street end; at a street's end a car takes one of the streets
  that meet there (never into a one-way street the wrong way, mostly the bigger streets, U-turn only at a dead end), keeps
  right, slows behind the car ahead, and is smoothed through the junction.
  **Roundabouts (0.16.23):** found from the map (OSM roundabout pieces + small round closed loops), one-way anticlockwise
  (the island on the driver's left, as in Morocco), entering cars give way to the ring; no car drives into a street with no
  way out at its far end.

## 18.12 Phase 1 complete: the whole street network, the test car, the tools (0.3.0)

Owner 2026-11-28: "complete Phase 1". Everything Phase 1 lists (section 14) is now built; its gate is the TV benchmark and
the owner's look.
- **Our own road network (`tools/import-roads.mjs`, ~2 s -> `data/city/net.json` + `net.bin`):** g_taxi's main and named
  streets (433 km, already fixed by its road bot) + what it left out, from OpenStreetMap: **412 km of unnamed residential and
  living streets** (`data/osm/roads.json`, our copy of the raw extract) and **46 km of lanes** (`data/osm/extra.json`): every
  footway, path, pedestrian street and stairway of the medina, and pedestrian streets and stairways elsewhere (footways
  outside the medina are park paths and pavements). A street already in the network (within 3.5 m) is not added twice; a new
  one that meets a street ends on its centre line ("attached", its heights blended into the street's over 40 m); paths that
  run along a street (pavements mapped on their own), islands under 300 m and stubs under 10 m are left out. Classes: 0-5 as
  before, 6 living street, 7 lane (paved with cobbles, no kerb, no cars); each street has its own pavement width.
- **Road edits are data:** `data/road-edits.json` (drop an OpenStreetMap way, drop a g_taxi street, change a class / width /
  one-way), applied by the import, each with its reason.
- **OpenStreetMap's other layers** come from a GitHub Action (`.github/workflows/osm.yml`, `tools/osm-extra.mjs`; the cloud
  container cannot reach Overpass): lanes, parks, gardens, squares, cemeteries, beaches, woods, places of worship, the
  coastline, piers and breakwaters -> `data/osm/extra.json`.
- **The city build** (`tools/build-city.mjs`, ~4 min): 4,552 blocks (was 1,310) and **69,205 buildings** (was 36,679), lots
  only along sides that face a street (none along the sea or the map's edge); **land and sea from the coastline** (the coast
  chain closed far out at sea): nothing is built on the water, **sea walls and quays** (stone, down under the water) where
  the land ends above it, piers and breakwaters as quays; **parks, gardens and woods** are lawns with trees (density by kind),
  beaches are sand sloping to the water, squares are paving; no building stands in any of them. Ground kinds: asphalt,
  pavement, block floor, cobbles, lawn, sand, paving, quay (`GROUND` in `src/world/world.js`; 3 new photo materials:
  cobblestone_floor_08, leafy_grass, sand_01, Poly Haven CC0). Texture coordinates are made in the game from the position
  (from the 64 m chunk's corner, `highp` in the fragment shaders), so the tiles carry positions only; outlines lose their
  near-straight corners (10 cm); all city files are gzipped (`unpack` in world.js, DecompressionStream): the 745 tiles are
  13.2 MB (40 MB before both), 1.0 M ground triangles (2.5 M), the whole download ~22 MB. The skyline hulls
  follow the buildings (a park inside a block stays open). Smaller streets get lamps on one side; the medina's buildings are
  whitewash, pale blue, cream and ochre, plastered to the ground (no stone base).
- **roads.bin 'SKR2':** each street simplified (0.25 m across, 0.12 m in height: 72k points instead of 241k), steps of int16
  dm, its pavement width and flags (steps, lane), then the junction plazas; heights and the nearest street are found on
  segments (`nearestSeg`).
- **The test car (`src/sim/drive.js`):** a petit taxi with the owner's car physics (`src/sim/vehicle.js` = g_taxi / Asphalt's
  `core/src/vehicle.js`, copied as it is): four suspended wheels on the surface the city draws (the street's height, a 15 cm kerb
  off the asphalt and the plazas, the hills), against the buildings (the lots near it: pushed out through the nearest wall with
  an impulse) and the parked cars; Tangier TAXI's city steering; chase camera near / far / bonnet (Y); a speed readout. The body
  is drawn with its pitch and roll and the four wheels steer, spin and follow the springs (car instances now carry a
  quaternion). Menu > Drive the test car (or the Camera's 4th view); A or the menu gets out. Remote: ▲ gas, ▼ brake / reverse,
  ◀ ▶ steer.
- **Debug overlay (`src/ui/debug.js`):** menu > Debug overlay, or both sticks pressed: a graph of the last 240 frames (WebGL, one
  instanced draw, lines at 16.7 / 33.3 ms) and FPS, 1 % low, worst frame, hitches in the last 10 s, draws, triangles, chunks the
  visibility table hid, tiles (being built), people, cars, memory, JavaScript ms (text twice a second).
- **Benchmark (menu > Benchmark):** the same route every time (`src/sim/follow.js` follows the streets from a fixed start,
  taking the straightest street at each end): Centre-ville (Boulevard Pasteur from Place de France, 8 m/s), the Medina (its
  lanes, walking pace) and the Corniche (Avenue Mohammed VI, 11 m/s), 13 s each with the player's settings, by day and by night
  (rain does not exist yet); the city is built before each stretch (not measured). Results card: average FPS, 1 % low, worst
  frame, hitches (> 50 ms), draws, triangles, memory before / after; A sends them (`MyPC.bug`, read with
  `node tools/results.mjs`), also `MyPC.report`. "Measure and send" keeps its 14 runs on the boulevard (comparable with
  0.1.x).
- **Visibility table (`tools/build-pvs.mjs`, 44 s -> `assets/city/pvs.bin`, 98 KB):** chunks of 64 m (not 128 m tiles); per
  chunk the 13 x 13 chunks around it (to ~400 m) seen from points on a 16 m grid at 3.5 m over a 2 m height map of every
  building and the ground (540 rays each), plus a one-chunk margin. Used while the camera is no more than 3.4 m above the
  street (walking, the car's cameras); it also hides cars and people in hidden chunks. `node tests/pvs.mjs`: at 8 places the
  same still picture with and without the table differs by 0.000 % (4-17 chunks hidden at street level).
- **Zero garbage collection (`node tests/gc.mjs`):** 30 s in steady state (the city built, people and traffic moving): none.
  Driving into new streets builds buildings (generation) and still makes a few small collections: reported, not failed (much
  of it is V8 keeping numbers in boxes before a function is optimised).
- **The sea is blue again:** it is one 18 km quad, and its fog was worked out at the corners (9 km away: fully fogged), so
  the water was the fog's pale grey everywhere; now per pixel, with the Strait's own deep blue under a calmer reflection.
- The menu's city map carries the OpenStreetMap credit (ODbL) in the 4 languages.
- Dev URL params: `?car` (start in the test car), `?debug` (the overlay), `?route=N` (the benchmark, N s a stretch), `?nopvs`,
  `at=x,z,h,999` (999: face along the street; 1000: the other way).
- Next (Phase 2, after the owner's TV benchmark and look): on foot, entering and stealing cars, traffic and pedestrians that
  react, combat, the minimap; smart NPCs (16b); better car bodies and far facades.

## 18.13 Phase 2: the vertical slice (0.4.0; built on the branch `phase2` while Phase 1 was tested, merged into `main` on the owner's word 2026-11-28)

**Phase 1 on the TV** (0.3.0, benchmark `ov60qfvwqe2jfvmjddyp`, measurement `zmsmocblisy6fvhl5uw2`): the benchmark route on
Light 30 held 30 FPS by day and by night (worst frame 50 / 33 ms, no hitch, memory flat at 65 MB); Light 60 59.8 FPS with no
late frame; Detailed 30 28.9 FPS (7 % late) by day at the automatic resolution, 24.5 FPS at 1280 x 720 with sun shadows and
29.4 without them (the cost to cut next, todo.md); JavaScript 1.6-2.6 ms a frame. The owner found the nights too dark:
0.4.0 brightens them (lamp pools 11.5 m and stronger, a halo round each lantern, a lighter night sky).
- **On foot (`src/sim/player.js`):** Rayan in the third person, walk / jog / sprint blended in step (one shared phase), the
  camera over the right shoulder that never enters a building, walls and standing cars as obstacles (`collideBody`, shared
  with the fighters). The game starts on foot at Place de France (a saved run: where it was saved).
- **Cars (`src/sim/enter.js`, `src/sim/drive.js`):** A / OK next to a parked car, a car he left, stopped traffic (the driver
  is pulled out and runs) or a stopped / empty police car: he walks to the driver's door and gets in; out again at the door
  when it stops. Each body style has its own engine; the driven car collides with parked, left, traffic and police cars
  (moving ones push with their own speed).
- **Streets that live:** traffic lights at the 82 light sets (`src/world/signals.js`, 30 s cycle, traffic stops and queues,
  honks when kept waiting), people who make room, jump clear of his car or are knocked down, run from danger or cower,
  sit at café terraces (`src/world/terrace.js`), fewer at night and in the rain.
- **Sound (`src/audio/sound.js`, one AudioContext from `onStart`):** the driven car's engine (the AudioWorklet), tyres, wind,
  the nearest traffic, horns, footsteps, the city's hum, gunshots, the two-tone siren, rain; Kenney CC0 impacts and clicks.
- **Combat (`src/sim/combat.js`):** fists, bat, pistol, SMG; ZL locks on (angle, distance, threat, line of sight), ZR fires /
  strikes, Y strikes, L / R weapons, automatic reload; the remote's OK attacks a threat with full aim. Hitscan with spread,
  head shots, buildings stop shots, blood (app_config.blood) from a pooled effects system (`src/world/fx.js`). Weapons are
  drawn in the right hand of him and every fighter (`src/world/weapons.js`, the hand bone from the baked animation).
- **Fighters (`src/sim/agents.js`, pool of 14):** police officers and crew members with sight checks, chase to the last
  seen place, keep a distance, step aside, burst fire (worse when he runs, drives or is far; crews aim worse), strike,
  flinch, die; run over by his car.
- **Heat 1-3 (`src/sim/police.js`):** a crime counts when an officer or a police car sees it, or a passer-by calls (a few
  seconds later). 1: one car, arrest attempts; 2: two cars, shooting; 3: three cars and roadblocks on the streets ahead of
  his car. Police saloons (white, dark blue lower body, red / blue light bar) drive the street graph toward him, ram his car
  up close, stop near him (or his stopped car) and deploy two officers, who get back in when he drives off. Lost by staying
  out of sight and out of the search circle. Down = a hospital (money), arrested = outside a police station (money + guns).
- **HUD (`src/ui/play.js`):** a turning minimap (street tiles drawn once, police, enemies, the search circle, the route and
  the target), health + armour, money, heat, weapon + ammo, objective, subtitles, banners, the fate card. **City map**
  (`src/ui/bigmap.js`: − on a controller, Pause > City map): pan / zoom x1-x8, the route, the target, the police.
- **Story (`src/sim/missions.js`, `assets/missions/act1*.json`):** missions are data run by a small interpreter; Act 1's
  first three (Back in Town, The Export List, A Message for Saha; all sixteen from 0.6.0, section 18.14) in 4 languages; GPS routes on the street graph
  (`src/sim/route.js`, A*, one-way streets kept when driving).
- **Save (`src/sim/save.js`):** one autosave slot (`MyPC.save('auto')`): story, money, reputation, weapons, armour, place,
  time of day; reputation to `MyPC.submitScore` after a mission. Pause > Story: OK twice starts over.
- **Weather (`src/world/rain.js`):** rain about a fifth of the time, fading in and out: GPU-moved streaks around the camera
  (one draw), a grey sky and closer haze, wet darker streets (`u_wet` in `lightIt`), the sound, fewer people. (0.5.0: the whole set, section 18.14.)
- **Fixed on the way:** slits along the kerbs where the simplified outlines left gaps (the city and the visibility table
  rebuilt; the same bug is in 0.3.0 on `main`); the car meshes' instance counter was too small for the police style.
- **Pause menu (0.4.4, owner: "too long, it needs submenus"):** Resume, Story, City map, Settings ›, Report a bug, Developer
  tools ›. Settings: Graphics › (the presets and options), HUD, Blood (saved: `MyPC.save('opts')`, over `app_config.blood`).
  Developer tools: camera, time of day, Go to ›, the test car, Benchmark, Measure & send, the debug overlay. Back goes one
  level up and lands on the entry it came from.
- **Sound (0.4.3, owner rule):** recordings only (see CLAUDE.md); rain, the city's background, the siren, the horn and
  gunshots wait for their recordings.
- Dev URL params: `?arms` (every weapon), `?fresh` (ignore the save), `?story=N` (from mission N), `?rain`.
- **Not yet:** guns are simple shapes held from the hand's pose (no hand grip animation per weapon); people knocked down do
  not get up; police helicopters and heat 4-5 are Phase 4; the TV numbers for Phase 2 are still to be measured.

## 18.14 Phase 3 (started 2026-11-28, owner: "if phase 2 is done then let's go to phase 3")

- **Economy (0.4.5, `src/sim/shops.js`, the menu's `shop` screen):** safehouses (Ilyas's flat in Marchan, his from the start:
  save, sleep = the next part of the day and healed; a flat on Rue de Fès to buy, 30,000 DH), a gun dealer (Hakim's back room in
  Casabarata: bat 150, pistol 1,200 with 24 rounds, SMG 4,500 with 60, rounds 120 / 300, vest 600) and respray garages
  (Mourad's by the port, Garage Atlas in Bni Makada: 400 DH, a new colour; wanted and not seen going in = the police lose him).
  Fictional businesses at real streets, snapped at load onto the pavement (or the street for a drive-in); A / OK at the door;
  pins over the doors within 60 m, marks on the minimap and the city map (H / G / R); owned safehouses saved. No shopping while
  an officer watches. Next: the doors on the buildings' fronts with signs.
- **Side jobs (0.4.6, `src/sim/jobs.js`):** Mourad's export list (three wanted cars, body + colour, shown at his garage; drive one
  in and sell it, 1,000-2,400 DH, he keeps the car), courier runs (Colis Rapide at Place de France: a parcel to a named street
  0.9-2.2 km away against the clock, 150 DH + 0.3 DH a metre), two street races (the Corniche, the mountain road: checkpoints
  every ~160 m along the GPS route, gold / silver / bronze against a target time, best times saved). One at a time, never during
  a story mission; a timer on the HUD; cancelled by a fate. Places on the minimap / city map (C courier, F race).
- **Zero garbage, rechecked (0.4.6):** the game's thread allocates nothing standing still. `tests/gc.mjs` counts only the page's
  main thread now: the engine's AudioWorklet runs on its own thread, where the browser makes fresh arrays for every block of
  samples (~2 small collections a second there, never on a frame). Fixed on the way: numbers boxed in per-car / per-person calls
  (positions through `POSE` / `PIN`, the light state inline), every field of cars, police cars and people declared at creation
  (one shape), no iterator over the tiles, no closure in `frustum`.
- **Frames in flight (0.4.7):** a low-latency canvas (`desynchronized`) has no back-pressure of its own. Where the chip falls
  behind (the browser check's software GPU: on foot, the people close-up), every rAF still handed over a frame and Chromium kept
  each one as a full-screen image: ~15 MB a second until the page crashed (the look test's people close-up). Measured on a bare
  page too (a WebGL canvas and nothing else): any GPU-bound low-latency canvas grows; a normal canvas holds flat; `gl.finish()`
  does not help. Fix (`src/engine/gl.js`): every drawn frame ends with an empty occlusion query (4 reused query objects); a new
  frame is drawn only when the query from 4 frames back has answered, else the step runs and the frame waits (a slow chip that
  answers is waited for; a driver that answers nothing for 2 s turns the limit off for the session). Memory now flat (`tests/play.mjs`), the frame rate unchanged; "Measure and send" reports the frames
  held back per run (`gpuWaits`), to see whether the TV ever needs it (its earlier GPU-bound runs never crashed, so it likely has
  back-pressure of its own). Also: the minimap is drawn inside the WebGL frame (its 2D canvas uploaded to a texture after each
  redraw, a round quad with mipmaps) instead of a canvas over the game, one layer less for the compositor; the world holds still
  while the menu's city map is on the card.
- **The fight club (0.4.7, `src/sim/jobs.js`):** Le Hangar, an empty lot behind the port's gate (found by a scan: flat, clear of
  streets and buildings, 11-17 m from the street). From sunset the promoter and eight people stand round the ring (spawned within
  70 m, gone by day or past 110 m; gesturing or watching him) and three parked cars face the middle, their lamps on during a fight
  at night. OK at the promoter: the next fight; 3 s, then the bell. Fists only (the weapon is put away), no crime, nobody runs.
  Five fictional fighters, each harder: health 140-380, punch x1-2.3, pace x1-0.58, guard 0-42 % (a blocked punch does 20 %),
  purse 250-1,600 DH; between punches they circle him. Down = knocked out (he falls, lies there, gets up; 30 health; no
  hospital, no cost); out of the circle (9 m) = forfeit. After the fifth, the title is defended for the top purse. The opponent's
  name and health on the HUD; the next fighter saved. Marks: violet pin, B on the maps. `tests/ring.mjs`.
- **Two-wheelers (0.4.8):** a step-through scooter and a naked motorbike shaped in code (`src/world/bike.js`: lofted bodies,
  swept tubes, torus tyres, cast wheels; parked: one mesh x 3 levels; ridden: the body, the front turned about the raked steering
  axis, two spinning wheels). Their physics (`src/sim/bike.js`): where the front wheel points, a turn as tight as the tyres hold,
  the lean that balances it (up to ~33°), a scooter's variator (~80 km/h) and the motorbike's five gears (~130 km/h), brakes on
  both wheels, the rear on B, paddled back at a stop, the ground under both wheels (pitch, a hop off a kerb's edge at speed); it
  shows the car's surface (position, R, quaternion, impulse) so walls, cars, police, camera and sound treat it as any vehicle.
  A fifth of the parking places hold two or three bikes on their stands; about one vehicle in four in traffic is a scooter or a
  motorbike, leaning in its turns, its rider one of a pool of six people seated on the nearest. He rides in sight (the seated
  clip, leaning with the bike: people's shader rolls a rider, the lean packed in the animation's loop value). OK: on from its left
  side, off at a stop (it stays on its stand); a hit at more than ~23 km/h throws him off (the bike on its side, he falls and gets
  up, hurt by the speed); down or arrested on it: off first. `tests/bike.mjs`.
- **Zero garbage while driving (0.4.8):** the garbage check now also stands on the scooter and in the test car with the engine
  running (before, only the still camera was checked): the car made 6 collections in 30 s. Causes: `roadsNear` emptied its
  output array (`length = 0` drops the storage; every push then allocated: 1 MB a second from the wheels' street tests), numbers
  boxed into the street and height queries (now through small typed arrays: `heightAt`, `onStreet`, the physics' ground query)
  and `Math.hypot` with 3-4 arguments in the car's step (plain square roots). Left: ~200 bytes a step in the car's physics (one
  small collection a minute or two while driving), reported by the check, not failed yet (todo.md).
- **More vehicles (0.4.9):** a double-cab pickup (its bed under a dark cover, rails), an SUV and the city bus (11 m, a flat front
  with its route sign, windows between pillars every 1.32 m, a green fictional livery; traffic only: two in traffic, slower).
  Pickups and SUVs park and drive in traffic, can be taken (their own engines: a 2.4 and a 2.0 diesel) and are on Mourad's export
  list (1,900 / 2,400 DH). Per-style sizes (`world.js` `HALF_L`, `COLL_R` / `COLL_S`, `BOX_W`): collisions, the box people walk
  round, and traffic keeping its distance bumper to bumper (a car stops behind a bus, not inside it). 9 body styles now.
- **The weather set (0.5.0):** five kinds that fade into each other over about a minute, a new one every 3-7 minutes
  (`src/world/rain.js`): clear (40 %), cloudy (20 %), rain (16 %), the Strait's sea fog (10 %, twice as likely at night) and
  the wind (14 %, the Levante from the east or the west wind). Each sets four amounts the game reads: **cloud** (the sky
  closes up into a grey overcast with darker thick patches, the sun dimmed to ~40 %: soft light, weak shadows), **rain** (as
  before, under a full overcast), **fog** (a dense pale haze, by night a dark one the street lamps glow in: the far city, the
  sea and the sky fade into it, ~90 % gone at 200 m; no stars) and **wind** (palm fronds bend and flutter from base to tip and
  the trees' leaves move: `WORLD_VS` under `CUT`; the rain slants; the sea gets a chop and whitecaps; the clouds run). The
  light is blended in `blendLight`, the shaders read `u_wind` / `u_windDir` and the sky `u_cover`, `u_veil`, `u_cloudOff` (the
  clouds' and the rain's drift are summed on the CPU, so a change of wind never jumps). People: fewer out in rain, wind and
  fog; police and gangs see less far in fog (35 m) and rain. A recorded wind loop plays when there is one (none yet: owner
  rule, no generated audio). Developer tools > Weather (◀ ▶) shows each one at once, then it changes by itself again;
  `?weather=clear|cloudy|rain|fog|wind` holds one. `tests/weather.mjs`.
- **Weapons parked (owner 2026-11-29: "skip weapons and do the rest"):** the knife, pump shotgun, assault rifle and petrol
  bombs with fire were half built; the work is kept as `docs/wip/weapons.patch` (models, combat, `src/sim/fire.js`) for later.
- **Act 1 complete (0.6.0):** sixteen missions (`assets/missions/act1*.json`, 4 languages), the story of the act: Rayan drives
  Mourad's nephew Yassine against the clock (Wheelman), steals an SUV for Antwerp (Hot Wheels), tails the Saha collector to their
  stash (Follow the Money) and raids it at night (The Stash), meets El Haj Tarik of the Harbour Union on the quay (Harbour Talk)
  and drives his crates to Charf without breaking them (Fragile); Saha kidnaps Ilyas: a chase, rammed until it stops (Saha's
  Answer); Nadia the inside man (The Inside Man) and the bureau de change on Boulevard Pasteur (Cash Exchange); the marked money's
  buyer is Brigade Nine (Bad Deal); Hamza (Hamza); Inspector Benali takes a third (The Cut); Driss and the debt (Forty Thousand,
  "End of Act One"). Mission rewards ~23,500 DH; Brigade Nine and Driss take 15,000 back.
- **Cutscenes in the engine:** `shot` steps work the camera out from where the people stand (a two-shot from the street's side,
  over a shoulder, a close-up, a high wide view; a slow drift; pulled in front of any wall), black bars slide in, the HUD and the
  minimap fade, the subtitles sit on the lower bar, the speaker gestures (the talk clip) and Rayan turns to him; no control (the car
  brakes); OK / Back skips to the end of the scene (other steps still run). `card` steps: a title over the picture ("That night ·
  Dradeb"), which can move the time of day.
- **New step types** (`src/sim/missions.js`): `actor` (the story's people on the pavement, dressed as themselves: `looks` in
  act1.json; friends fail the mission if they fall, and never turn on him), `walk`, `pickup` / `drop` (a passenger: he walks to the
  passenger's door, or runs back from up to 70 m), `timer`, `hold` (a robbery: stay in the circle while the clock runs), `npccar`
  (a car driven by someone: drawn with the cars left in the street, not enterable), `tail` (it drives its route to a place: too close
  for 3 s and he sees you, too far for 7 s and he is gone; warnings in the subtitles), `chase` (it waits until he is near, then runs:
  his car's closing speed into it hurts it, 9 per m/s; the bar shows it; smoke when it is done), `cargo` (every knock of the
  mission's car breaks some of the load: the bar), `goto` snapped to the street (on foot: the pavement), `spawn` by a car.
  Cars driven along a route: slower before corners and behind traffic, in the right-hand lane. Fail reasons: one of your people
  down, the time, seen tailing, lost him, they got away, the cargo ruined. `tests/story.mjs`.
- **The city bot (0.6.1, todo.md 1):** `node tools/citybot.mjs <run>` flies the free camera over all 745 tiles and checks the
  city with the game's own code (`src/sim/citybot.js`, dev only): lamps / palms / trees on the asphalt, in a building's lot,
  floating or sunk against the ground actually drawn under them; along every street (both lanes, every 0.5 m, on the ground
  the car's wheels query) steps against the street's own slope, bumps, cross-slope; where the car drives off the asphalt drawn;
  zebra crossings (kerb to kerb, the bars on the asphalt); streets cut off, one-way dead ends. Report: `bot_log/<run>/report.md`
  (counts, by district, each finding with its street and dev address), `report.json`, `map.png`, `shots/*.jpg`. Kept:
  `bot_log/before` (0.6.0's city) and `bot_log/after`.
- **What it found and what was fixed (0.6.1):** the car drove on the nearest street's height alone (a step wherever the nearest
  street changed, and across every junction's drawn plaza it followed the street, not the plaza), while the builder drew the
  asphalt from street samples of its own: in 18 % of the asphalt the car was over 8 cm above or below the road on screen (53,472
  places), 22,016 bumps and 3,472 steps. Now one street surface (`src/world/surface.js`: flat junction circles easing into the
  streets over a 6 m rim, streets that meet blended) is used by the builder for everything on the ground and by the game for
  heights, and **the car drives on the ground as drawn** (`groundAt`: each loaded tile keeps its ~1,400 ground triangles in 8 m
  cells; the triangle under each wheel, the asphalt and kerbs on screen). Road paint and the zebra crossings lie on the drawn
  asphalt (each bar in two halves); crossings reach kerb to kerb (the asphalt measured across; past the junction's plaza; across
  both halves of an avenue; once). Lawns follow the terrain away from the streets; every lamp, palm, tree and parked car stands
  on the triangle drawn under it. Traffic and police cars ride the same surface.
- **After (`bot_log/after`):** the car off the asphalt drawn in 7 places (from 53,472); props floating or sunk 38 (from 11,632).
  Left (measured now on the ground the car drives, the drawn triangles): 16,638 bumps (median 10 cm in 1 m) and 1,590 steps
  (median 7 cm), mostly on the steep streets of Dradeb, Sidi Amar, Moujahidine (the asphalt is drawn in 16 m cells: kinks where
  the slope changes), 719 cross-slopes, 554 crossings on a bend, 136 lamps within 0.3 m of a kerb (none on the asphalt), 22
  streets cut off and 9 one-way dead ends from the map data. Next: finer asphalt where the street bends up or down (a triangle
  budget question on the TV), the drive mode.
- **0.6.4 (owner 2026-11-29): controls and the Missions screen.** The left stick fixed and the player's own buttons (section 6,
  "As built"; `src/controls.js`, Settings > Controls with the button panel; `tests/controls.mjs`). Pause menu > **Missions**:
  every mission of the act (done, available, running, locked: the title of a locked one stays hidden), a briefing in 4 languages
  (`mN.brief` in `act1.<lang>.json`), where it starts (street, area, distance), the reward, the objectives so far (the running
  one) or all of them (done ones), a map around him and the place with the GPS route; OK puts the next mission on the GPS or
  takes it off (`story.track`, saved as `trk`). Fixed on the way: the GPS route to the next mission's marker was cleared every
  frame (`markers()` set `mission.rn = 0`), so it showed for one frame every three seconds.
- **0.16.14:** Detailed 30 late at 960x540 or below: the sun shadows go off for the moment before the resolution drops further
  (main.js `shadowGuard`), back after 15 s on time.
- **0.6.7:** Detailed 30's spikes: a shadow redraw is now spread by a triangle budget (9k a frame, ~8 frames, a redraw every 16 m;
  road paint and lamp bulbs cast nothing) instead of 3 frames of 20-25k (to confirm with "Measure and send" on the TV). Garbage:
  `Math.hypot` gone from the per-frame paths (gc check ride 0 collections, car 3, drive 12; what is left: `updateCars`). Shop
  fronts with doors / shutters and lit bilingual signs (`src/world/shopfront.js`).
- **0.9.4 (owner 2026-11-30, seen on 0.9.0):** (1) **street lights in strange shapes** (the Corniche towards Merkala): the lamp
  pools on the ground were drawn with depth writing left on by the passes before them (traffic lights, car lights, effects), so
  each pool hid the parts of the pools behind it in hard straight-edged shapes wherever lamps stand close together. Pools are now
  drawn without writing depth, on a 6 x 6 grid laid on the ground as drawn (`groundAt`, up to 3 m off the street surface on the
  Corniche), pulled towards the eye by a polygon offset. (2) **Frame rate in fights with many gunmen:** every fighter was drawn
  at full detail within 30 m (12 of them: people 18k -> 48k triangles); now only he is, fighters by distance like everyone (35k).
  Body collisions test a lot's bounding box first and only the parked cars of his tile (and the next one near an edge), not the
  whole city's: the game's update with 12 hostile gunmen 6.2 -> 3.7 ms a frame on the cloud machine (1.65 with none).
  (3) **People hit by him** no longer walk on: a hit knocks them back a step (`hitStagger` in `src/sim/ragdoll.js`), then the
  timid run away or cower facing him, the bold (and not badly hurt) fight back (`hooks.fightBack`); shot or burning: they run.
  Bystanders near flee at a run once their fright ends.
- **0.9.5 (owner 2026-11-30: "my biggest issue now is performance"):** read from the TV's reports (0.7.0 and 0.9.1 measurements):
  the chip draws about **4.4 M triangles a second** whatever the scene (140k a frame at 30, ~70k at 60: Detailed's 175-200k gave
  19-20 FPS), and at 60 FPS the frames-in-flight limit (0.4.7) held back 10-15 frames a second even in light scenes (Light 60
  ~40 FPS, held 60 in 0.4.0). (1) **The limit:** 8 queries, a frame waits only with 6 in flight (was: the query from 4 frames
  ago); measurements and bug reports now carry `gpuLag` / `gpuLagMax` (frames in flight seen) to tell a chip that is behind from
  one that answers late. (2) **Props drawn as far as their leaves:** lamps, signal poles, café terraces, palm and tree trunks
  are a chunk mesh of their own (`mProp`), drawn within `G.cut` (140 / 190 / 240 / 330 m by view distance) instead of the
  streets' 400 m; the same picture: the Corniche on Detailed 172k -> 102k triangles, on Light 54k; Pasteur 230k -> 212k (there
  the detailed buildings, 80k, and the far city, 46k, are the rest). Bug reports also carry the triangles by kind and the CPU ms.
- **0.9.6 (owner 2026-11-30, lights):** his lamps' glows were placed from the car's centre of mass, flat, so they stood off the
  lamps: now every lamp point is taken through the car's own origin and rotation as drawn (`carOrigin`, `R`; tilt included);
  the tail glows smaller (the LED segments stay seen); the light trails a thin ribbon (one camera-facing piece per frame gap,
  `seg`, mode 2 in the shader) at about a fifth of the old width and strength; the head lights brighter and longer (dipped
  ~24 m, high beam ~44 m; the traffic's short pools brighter too).
- **0.9.7 (owner 2026-12-01: "1 and 2 stars are overpowered; when I hit he goes forward a lot and misses; in Focus the aiming is
  slow motion too"):** (1) **the law by stars** (`ACC_S`, `DMG_S`, `PAUSE_S`, `WARN_S` in `src/sim/agents.js`): at 1 star a third
  of the aim, 55 % of the harm, pauses 2.2 times longer and 3.5 s in sight before the first shot; at 2 stars 55 %, 75 %, 1.6x,
  2 s; 3 stars 80 / 90 %; 4-5 as before; police cars ram only from 3 stars (at 1-2 they follow, siren on). Measured
  (`tests/fair.mjs`, three officers 12 m away, 20 s): harm 11 / 9 / 85 per 10 s at 1 / 2 / 4 stars. (2) **a strike plants him**
  (`player.strike`, `strikeV`): he stops at once, a short step in only toward one just out of reach, and a strike without a
  lock turns to the one just in front (`pickTarget` within reach + 1.2 m); running 3.6 m/s -> 0.5 m/s while striking.
  (3) **Focus: the aim in real time**: in Focus the world takes a third of the game steps, and the camera moved only on
  those (about 21 times a second); now on foot in Focus the right stick and the camera run once per drawn frame with the
  real time (`lookFrame` in player.js, `focusLook` in main.js), the aim assist's pull too. Check: `tests/fair.mjs`.
  Known, not from this change (also on 0.9.6): `tests/aim.mjs` "crash: scooter < car < wall" and "people: others back off"
  (flaky), `tests/character.mjs` "a new level heals the HP it adds".
- **0.9.8 (owner 2026-12-01: "when he jumps the shadow jumps with him"):** people's soft shadows read the ground's height from
  their own instance field (`IST` 76: + `gy`; `BLOB_VS` with `GROUND`, program `P.pblob`); his is the ground under him while
  in the air (`P.gy` from `surfY`), everyone else's their feet as before.
- **0.10.0 the phone, stage A** (owner 2026-12-01; the full plan and its status: `docs/phone_funcs.md`):
  - The phone at the bottom right: home screen, widgets, apps, notifications, badges.
  - Maps = the GPS everywhere: the real A* route on foot (both ways) or driving (one-way streets kept), found again when he
    strays; distance, arrival, turn by turn with street names; saved / recent / nearby / search / lists; waypoints on the
    city map; a green beam.
  - Weather = the real weather set and its forecast.
  - Settings: keep the game running, wallpaper, size, notifications.
  - Controller ◀ on foot, ▶ at the wheel; Pause menu > Phone on the remote.
- **0.10.1 the phone, stage B:**
  - **WAiNK** reads the vehicle in the middle of the screen off its own data (model, paint, condition, value, the export list,
    ratings from the physics' numbers).
  - **The Cop Scanner** writes the police AI's own events (src/sim/scanner.js) as radio messages, with street names, and
    lists the units near him.
- **0.10.2 the phone, stage C (Step 1 done)**:
  - **WhatUp:** contacts and messages from the story's own lines and real events, calls.
  - **BuckMe:** every change of his money with its reason, the takings.
  - **Snapmatic:** posts from the police radio, the weather, the hour, his businesses; likes, follows.
  - Next: Step 2 (`docs/phone_funcs.md`: vehicle theft first).
- **0.10.3 (owner 2026-12-01):**
  - Parked vehicles: only 25 % of the parking places are filled (`PARK_KEEP` in world.js, chosen by position, the random
    numbers still drawn; 542 -> 132 near the start), for the frame rate.
  - Bigger position arrows on the minimap and the city map.
  - The city map's first opening:
    - Its land picture (~200,000 ground samples) is now built a few rows a frame in the background (`bigmapPrepare`).
    - Streets are culled by their bounding box.
    - Stick panning redraws at most 15 times a second.
    - First opening: 253 ms -> 16 ms on the cloud machine.
  - The phone looks like iOS.
- **0.10.5 (owner 2026-12-01):**
  - The pause menu is shortened: Missions -> the phone's Agenda, Character -> Fitness, the city map -> Maps; Story removed.
  - The weather's odds: clear 50 %, cloudy 20 %, rain 13 %, sea fog 5 % (x1.3 at night; it was 10 % and twice at night),
    wind 12 %.
  - The minimap's route is wider, its arrows bigger.
  - The city map's A zooms again.
- **0.10.8 (owner 2026-12-01):**
  - **Parked vehicles** (owner: "sometimes empty, sometimes crowded"): one manager for the whole drawn distance
    (`parkStep` in `src/world/world.js`, every 0.5 s, within the car distance up to 170 m). The tiles' parking places are
    slots (`t.slots`); the count follows the buildings within that distance (`parkInfo.lots`): fewer than 3 lots none,
    under 25 lots 2, under 60 lots 3, else 4, never more. A car comes out of sight (or past 110 m) on a free place 30 m+ away
    and goes the same way; one he took leaves the slots for good (`c.taken`).
  - **The driver he pulls out** (owner: "they just disappear"): 30 % try to stop him (follow him and the car, shove: a fighter
    with a tenth of the blows' weight, `A.resist`), 20 % fight him for real, the rest run (`carjacked` in main.js). Nobody
    vanishes in his sight: a runner (`P.vic` in people.js) goes only past 95 m and out of view; the two who fight give up after
    4 s without him (`A.lostT`, over 38 m or out of sight) and walk off, freed past 120 m. Check: `tests/jack.mjs`.
- **0.10.11 (owner 2026-12-01): his recordings and the screen's shake.** The knife's slash, the rifle's and the shotgun's own shots
  (no more pitched-down pistol / SMG), a blast (a petrol bomb catching; a car's tank going up, played deeper and loudest), a
  fire's crackle near any fire (louder the nearer). Levels on one scale (`tools/audio-level.mjs`, the loudest 400 ms: knife
  -14 dB, pistol / SMG -10, rifle -8, shotgun -6, the blast at the ceiling and played at full gain; fire -26 LUFS).
  Camera shake (`src/sim/shake.js`): a trauma value (falls 1.4 a second, the camera moves by its square along smooth noise)
  and a recoil kick lifting the view; the shotgun 0.42, the rifle builds up over a burst, the pistol / SMG barely; a car's tank
  shakes hard near (0.88 at 9 m) and little far (0.19 at 45 m), a petrol bomb within 40 m. Only the drawn camera moves (aim
  and logic untouched). Check: `tests/impact.mjs`.
- **0.11.0 (owner 2026-12-01): every place has an interior; the repeatable ones scattered.** `src/sim/places.js` adds places to
  `SHOPS` at load, on named streets of built-up tiles (gzip size > 18 KB), each new one the farthest from those of its kind
  and 140 m from any other place: **20 night clubs** (Le Phare + 19), **10 cafés** (businesses: Zarqa, Nejma + 8, each its
  price / takings / two of three improvements), **2 gun dealers** (Hakim + Driss), **3 courier offices**, **6 street races**
  (the finish 2-3.5 km away). Every place gets a template, a palette, a fictional name (French + Arabic sign, its own sign
  texture: `shopfront.js signTexture`), what it offers as a chain (each place one item more or less than the one before:
  café menu of six, club bar of five, the dealers' eight products, the couriers' parcel / express / fragile), how full it gets,
  its hours (clubs 20:00-05:00, cafés 06:00-24:00, couriers 07:00-22:00) and its music. Rooms (`src/world/interior.js TPL`, one
  built at a time): night club (0.8.1's, now from the palette, with a mirror ball and a light rig), café (zellige lattice floor
  and dado, carved frieze, arches with lanterns, banquettes, round brass tables with tea glasses, the counter with pastry case,
  espresso machine and tea pots, lit shelves, the TV), gun dealer (hardware shop in front, the back room with the gun board,
  crates, the dealer's table), courier office (dispatch desk, parcels to the ceiling, the lit route board, the loading gate),
  safehouse flat (living room, laptop to save, bedroom: the bed sleeps), respray garage (driven into: his car in the paint booth
  under its lights, the screen, out again). Each room its own light (`light`), people (`CASTS` in `src/sim/club.js`: staff,
  guests by the place's crowd, by the hour), spots (`uses`: the bar, the menu, the till, the safe, the goods, a delivery, save,
  sleep). Menus heal (+5 to +40 health; a coffee or an energy drink refills the stamina). Music: 13 CC0 tracks from Freesound
  (`assets/audio/music`, `assets/LICENSES/music.txt`, levelled and made into seamless loops by `tools/audio-level.mjs`), heard
  inside and, from the street, through an open club's walls (low-pass) within 40 m. Maps: clubs in pink (♪ on the city map).
  Check: `tests/places.mjs`. The fight clubs (×20, indoor halls) are the next release.
- **0.11.1:** My PC's zip install (guide section 27): `"zip": true`, the SDK's workflow `.github/workflows/mypc-zip.yml` (unchanged)
  puts the whole app in release `v<version>` as `mypc-app.zip` on every push to `main`.
- **0.12.0 (owner 2026-12-01): gig apps, mini-games, the phone in first person, loading screens.**
  - **Gig apps** (`src/sim/gigs.js`, phone `src/ui/phone.js`): fictional brands in the real apps' colours (the game's rule: no real
    brand). **Yummo** (yellow / green; food and groceries): online -> orders every 15-35 s while he is free (a minute to take
    them); accepted, the GPS to the restaurant / shop; someone comes out of the building's door with the bag; to the client's
    street, the client comes down from home to the pavement, takes it, pays (a tip for a quick, unshaken delivery; 1-5 stars) and
    goes back in. **YallaGo** (lime on black; rides, inDrive-style fares: take the passenger's price or ask +15 % / +30 %, which
    they may refuse): needs a car; the passenger waits on the pavement, walks to the passenger door, sits beside him
    (`paxSeat` in main.js, the 'sit' clip 0.28 m higher), is driven, gets out and walks off; scared out by the police or a
    wild ride (no pay). **Ghost** (black / red; more often at night): a hit (an armed man and his guard on a street), a car to
    bring (body + colour, as Mourad's list) to a drop, a package (a contact hands it over; 40 % the police were tipped: a star).
    Pickup points are on the pavement (off any asphalt, never inside a lot); a building's door = the last point outside its
    lot toward it. One gig at a time (`jobs.kind = 'gig'`); earnings, jobs done, rating and online state in the save (`gg`);
    BuckMe lists the pay by app. Check: `tests/gigs.mjs`.
  - **Arcade** (`src/ui/minigames.js`, a 2D canvas inside the phone, the world held): **Dood Arena** (a worm arena: eat, grow,
    make the 7 others hit your body; ◀ ▶ / the stick steer, OK held sprints) and **Kasbah Stack** (drop each storey on the last;
    the overhang falls; perfect drops keep the width, three in a row widen it); best scores in the phone's save.
  - **The phone in first person** (owner): open on foot, the camera goes to his eyes (level, steady) and the phone is the
    screen's own, larger, held by his right hand (an SVG hand in his skin colour), never moving; he walks with it (a
    controller's stick). Closed: the third-person camera again. In a car the phone is as before. (`phoneFpv` in main.js,
    `.ph.fpv` in the CSS; the 3D phone and its arm pose (`phonePose`, rigid from the standing pose) stay for other views.)
  - **Loading screen** (owner: "every spawning action"): `LOAD` in main.js covers the start, any far camera jump (60 m: a
    spawn, a teleport, the title to play), a place's door (in and out: `inside.cover`) and a respawn (hospital, police
    station); the world waits behind it, nothing is drawn and the city builds with 14 ms a frame; it lifts when the tiles and
    the detailed buildings round the camera are built (`detailBusy` in world.js) and three frames were drawn under it (12 s at
    most). The name, a thin bar, a tip (`ld_tips`, 4 languages). Check: `tests/loading.mjs`.
- **0.13.0 (owner 2026-12-01, Step 1 of his four): the fight clubs indoors, the age question.**
  - **20 fight halls** (Le Hangar, now indoors, + 19 spread by `src/sim/places.js`): room template `fight` in
    `src/world/interior.js` (an old warehouse: corrugated walls with graffiti in the hall's colours, steel trusses, the pit
    painted on the concrete and ringed with tyres, a light rig of eight floods over it, the promoter's table by the door,
    pallet stands, drums with fires, tyre stacks, a van under a tarp, the sign on the back wall, bare bulbs); the crowd round the
    pit and the promoter from `CASTS.fight` (`src/sim/club.js`); music `fight_1`; open 20:00-04:00. Fights run in the room:
    agents spawned there are `P.inRoom` (drawn in it, the room's floor and walls, no line of sight test against the city above:
    `src/sim/agents.js`), fighting allowed in a place only while a ring fight is on, the remote's OK strikes there. Each hall its
    own five fighters (`S.roster`: a first name and a nickname, `t.nicks`, `t.fnick` in four languages; Le Hangar keeps
    0.4.7's five), its own progress (`jobs.rings`, in the save) and its toughness and purses (`S.mult` = 1 + 3.5 % per hall,
    `foeOf`). Leaving a hall ends a fight still on and sends its fighters home (`ringLeave`). Check: `tests/ring.mjs`.
  - **The age question** (`src/sim/age.js`): asked at the first start (a dialog over everything; arrows / D-pad and OK / A, or
    touch), changed in Settings > Age, saved (`MyPC.save('age')`). Under 18: every night club (Le Phare too) closed with its
    door locked, off the minimap, the city map and the phone's Maps (`ageHidden`), its music not heard from the street; no blood
    whatever the Blood setting says; the Ghost app hidden (the home screen's rows rebuilt round it: `layoutApps`) and no
    contracts. Check: `tests/age.mjs`.
  - Nothing pressed behind the loading screen goes through (a mission's OK can no longer be pressed blind).
- **0.13.0, the gig apps' names** (owner: "I really need the same names: inDrive for rides, Glovo for deliveries; this is a
  private game, not commercial"): Yummo -> **Glovo**, YallaGo -> **inDrive** (ids `yummo` / `yalla` kept inside the code and the
  saves); their colours as before, the icons our own drawings (no copied logo). Ghost stays fictional.
- **0.13.1 (owner, Step 2 of his four): the cameras, the GPS, the abilities, the missions' enemies.**
  - **The car camera** (`carCamera` in `src/sim/drive.js`): pulled in before a building between the car's roof and where it
    wants to be (along the line and 0.45 m to either side, `insideBuildingQ`), in at once, out smoothly, never nearer than 1.4 m.
  - **The foot camera** (`playerCamera`, `src/sim/player.js`): with a wall close behind him it rises over his shoulder and
    looks down nearer; with the wall right behind him it swings to his side along the wall (right, then left) looking just past
    him; still closer than 0.62 m to his head: he is not drawn (`P.hideCam`). Check: `tests/camera.mjs`.
  - **The GPS** (`src/sim/route.js`): walking on a network of every street, lane, square path and flight of steps (16 978
    streets, ~81 000 points: points within 2.5 m merged, an end touching another street's middle joined; built once in ~0.2 s,
    a route ~1 ms); driving on the same network without lanes, steps or footpaths, one-way streets kept (`carRoute`; traffic and
    the police keep their own graph); both ends snapped to the main connected part; an unreachable place: the way to the
    nearest point reached, then straight on (`routeInfo.reach`); lane hints ("Keep left / right") within 220 m of a turn on a
    wide street. From Place de France all 109 places of the game are reached walking and driving (before: 105 walking).
    `SK.gpsCheck()`; the city bot's report lists any place not reached (`unreachable`); `tests/gps.mjs` writes `bot_log/gps/`.
  - **Strength, stamina and Focus ×2** (`ABIL`): health 200-300, melee ×2-×2.6, sprint 40-110 s, swim 50-120 s, recovery
    8-16 %/s, Focus 6-20 s; the Focus help text says so. `tests/character.mjs` no longer flaky (it waited neither for a heal
    still to come nor for the loading screen; its button presses last long enough for a slow frame rate).
  - **The missions' enemies** (owner: "mission 3 has 5 or 6 gangsters, I keep failing: make it 2; not top accuracy: mission 1
    easy, the last hard"): mission 3 two (a bat, a pistol), mission 7 three (its texts say so), mission 14 three; their aim and
    harm by the mission (`storyFoe`: x0.5 / x0.65 at mission 3 up to x1 at mission 16; `A.accK`, `A.dmgK` in agents.js).
    Check: `tests/foes.mjs`.
  - **Steering by the stick's angle** (owner: "a little = a slight curve, all the way = a circle"): the stick's travel taken
    straight (no more curve that shrank small movements); on two wheels the stick asks for its share of the sharpest turn
    possible at that speed (the front wheel's lock when slow, the tyres' grip when fast; before, past ~5 % of the stick the grip
    capped it, so a touch turned as hard as full). Measured at 12 m/s: scooter 10 / 50 / 100 % of the stick = 9 / 49 / 100 % of
    the turn, car 16 / 64 / 100 %. Check: `tests/steer.mjs`.
  - Fixed along the way: a NaN into the engine sound's pitch on two-wheelers (a page error since 0.10.x); held arrows kept
    through a loading screen; `tests/bike.mjs` (no parked scooter near the start since 0.10.8: it makes one), `tests/aim.mjs` and
    `tests/story.mjs` (his health is doubled; they wait for the loading screen).
- **0.14.0 (owner, Step 3 of his four): the phone and the world.**
  - **The phone's camera and its gallery** (`docs/phone_funcs.md` 2.6): the Camera app (dock) is first person from his eyes
    (the right stick looks, the left walks), ▶❚❚ a selfie from his outstretched hand (the phone not drawn, his head up), ▲ ▼ zoom
    x1-x4; the HUD, the minimap and the phone hidden behind a viewfinder; A / OK takes the photo (960x540 + a 240x135 thumbnail,
    JPEG). **Photos on the USB drive** through `MyPC.files` (API 28: `/photos/<id>.jpg`, `_t.jpg`, `index.json` with the place,
    the time and the camera; up to 200); without a drive they last the session and the camera says so (`src/sim/photos.js`).
    Photos app: the grid, one photo (send in WhatUp, post on Snapmatic, the GPS to where it was taken, delete); a sent photo
    shows in the thread and the contact answers it; a post carries it (his own account `@rayan.tng`). Check: `tests/photos.mjs`.
  - **A ride as a passenger** (inDrive's top section "Go somewhere"; `src/sim/ryde.js`): to the GPS destination, a fare of
    30 DH + 5 per 100 m; a petit taxi (the story's driven cars: `npcMake` / `npcRoute` / `npcDrive`) comes to him, A / OK at
    its door: in, the camera behind the taxi; A / OK on the way: skip to the end behind the loading screen (the clock moves on);
    paid at the end (BuckMe `ryde`). Not with the police on him, nor while driving. Check: `tests/ryde.mjs`.
  - **His own vehicles and Scooter Bros** (`src/sim/garage.js`): any vehicle driven to the door of a safehouse he owns, A / OK
    "Into the garage": stored and registered (a Moroccan plate `12345 | ب | 40`, its paint, its condition; 6 at most), he is out
    on foot at the door. WAiNK > My vehicles: each one, where it is (a garage, out in the city, being driven), its value; "Bring
    it here" (150 DH): a courier drives it from 100-240 m away by the streets (the start whose route really ends by him), parks
    it by him and walks off; where no car can reach him, on the nearest street for cars with the GPS set to it; held up 2
    minutes, it is parked by him anyway. Taken out of a garage or driven home again it stays the same record (no second entry);
    a written-off one says so. In the save (`gv`). Check: `tests/garage.mjs`.
  - **Everyone's vehicles have a condition** (`src/sim/wreck.js` `carDamage`): traffic, police, parked and left cars, hp 100 to 0
    like his: knocked by his car (`pushDyn`: the other car's share of the knock, its mass), shot (the bullets stop in a car:
    **cover**; `carOnLine` = a box per style), in a fire pool, near a blast. Below 60 the bonnet smokes (the nearest three of up to
    eight), a car in traffic or a police car below 30 limps on slower; at 0 it is on fire: a traffic car's driver gets out and
    runs, a police car's chase is over (`policeCarDown`: the crew out round it, hostile; the Cop Scanner reports it), a parked
    car burns where it is; 9 s later the tank goes, and the cars within ~5.5 m catch fire (a chain, a shorter fuse), further
    ones are hurt. Four burn at once at most. **Dents and broken glass**: the car's flags carry a damage level 0-3 (`dentOf`):
    the body pushed in in pockets, more at its ends (the same for each vertex at a point: no cracks), a scuffed duller coat, at 3
    the glass a spider web of cracks. Check: `tests/vehdamage.mjs`.
  - **People** (`PEOPLE_VS` / `PEOPLE_FS`): a build per person (the shoes' fourth byte: thin to heavy: the trunk and hips wider
    and deeper, a belly, thicker legs, the arms out with the shoulders, one smooth change down the body), a cut (the hair's fourth
    byte: fitted to loose: the cloth stands off the body), folds down the trouser legs, creases at the knees, the elbows and above
    the belt (from the rest pose, no texture), and the djellaba's hood: up over the head (a soft point behind) on some, down on the
    back as a pouch on the others. No new buffer, no new draw. Check: `tests/clothes.mjs` (pictures).
- **0.14.1 (owner: "the text on the phone is very small; accept / OK and cancel easy to spot on a TV from the couch; the
  missions in the menu too, I struggle reading from the phone"):** the phone a little larger (44 x 82 vh) and its text about a
  third bigger (rows 2.45 vh, titles 4.1 vh, the cards' text 2 vh); every accept / OK row (an offer, a ride, a delivery, an
  answer) a green button and every cancel / decline row a red one (`isBtn` in `src/ui/phone.js`: a row with an action and the
  class `good` / `warn`; over the apps' own themes), the focused button ringed in white; the hint at the bottom shows the keys
  in colour (A / OK green, B / Back red); a thicker focus ring on the other rows. **Pause menu > Missions** is back (the 0.6.4
  screen: every mission, what to do and where, the reward, the objectives, the map; A follows one on the GPS), the phone's
  Missions app stays. Check: `tests/phoneui.mjs`.
- **0.14.2:** the cars the story drives (and the inDrive taxi, the Scooter Bros courier) keep their own rules: `carDamage`
  leaves them alone (mission 10's rammed kidnappers' car caught fire before Ilyas could be picked up).
- **0.14.3:** a police car takes a third of the damage from a knock (built for ramming: at 3 stars their rams wrecked their
  own cars after three hits and the chase fell apart).
- **0.14.4 (owner: "a music app in the phone so I can hear music even without a car, similar to Apple Music; riding a vehicle,
  a sound of the phone connecting to it, getting off the disconnection; it must use the My PC SDK"):** the **Music** app (in the
  dock; Settings moved onto the home screen) on `MyPC.music` (API 27), the same single player as the car radio
  (`src/audio/radio.js`: `musicPlay`, `musicAct`, `radio.phone`): Now Playing (the station's logo or an Apple-red artwork, the
  title, the artist in red, where it comes from, the progress bar with the time gone and the time left, LIVE for a station), a
  green Play / Pause, Next, Previous, Shuffle (a switch), Repeat (Off / All / One), then his Playlists and his favourite Radio
  stations (the one playing in red). Started from the phone it plays on foot (the slim now-playing line shows it) and goes on
  when he gets out of a vehicle (the car radio's own music still stops then, as before). Getting into any vehicle: the phone
  connects (`bt_on`, Kenney's Interface Sounds "maximize_006", CC0) with "Phone connected to the vehicle"; getting out:
  `bt_off` ("minimize_006") and "Phone disconnected" (`btLink` in main.js; not behind a loading screen, a death or an arrest).
  Without the bridge the app says Music needs My PC with MyMusic. Check: `tests/music.mjs` (a fake `MyPC.music`).
- **0.14.5 (owner: "at 4 stars weird shaped lights, maybe the helicopter; smooth its edges, make it realistic"):** the
  helicopter's searchlight was a flat 34 m disc at one height: slopes, kerbs and pavements cut it into odd shapes, and added
  as plain white it burnt out. Now (`fx.spot`, `spotGrid` in `src/sim/heli.js`, `drawSpot` in `src/world/fx.js`) a pool laid on
  the ground itself (15 x 15 points on the street surface / terrain + 18 cm), stretched into an ellipse by the beam's slant,
  a bright middle and a wide soft rim, **multiplied onto the ground** (the lit street keeps its colours: ground x (1 + light)),
  faint by day, strong at night; at night a faint cone of light in the air from the lamp under the nose to the pool (stronger
  in rain and fog). Found on the way: a local `fx` in `render()` hid the effects' `fx`, so `fx.night` was always 0: the
  police light bars' halos, the fires' and wrecks' glow and the police cars' headlights at night now get their night look.
  Check: `tests/heli.mjs` (pictures by night and by day).
- **0.14.6 (owner: "today Tangier's women dress like in Europe or the USA: traditional clothes are under 10 %; make half of them
  Western, tight jeans; men in shorts and T-shirts too"; and "a Season setting, the four, each with its weather"):**
  - **Clothes** (`dress` in `src/world/people.js`): women 50 % Western (a fitted top from `TOPS_W`, tight jeans from `JEANS`
    in denim washes / black / white, trainers or flats `SHOES_W`, no headscarf, the cut fitted), 42 % modern and more covered
    (long sleeves mostly, a headscarf on about half), 8 % traditional (djellaba or a long robe); men in short sleeves and
    shorts by the season (summer 82 % T-shirts, 31 % shorts; winter 17 % / 2 %), the djellaba 3-10 % (mostly a winter coat).
    Headscarf colours with no skin-like beige (it read as a bald head). Measured over 4,000 people per season.
  - **Season** (Settings > Season ◀ ▶, saved `MyPC.save('season')`, the first start takes the date's; `season`,
    `setSeason`, `loadSeason`, `SEASON_ODDS` in `src/world/rain.js`): odds of clear / cloudy / rain / sea fog / wind — spring
    48/20/15/6/11, summer 70/7/2/7/14 (the Levante, the strait's fog), autumn 45/22/18/5/10, winter 30/26/31/5/8; the
    forecast is picked again at a change; the phone's Weather app shows the season; people dress for it.
  Check: `tests/season.mjs`.
- **0.14.7 (owner: "the girls in the street with curvy shapes are only for 18 or older"):** the Western style's figure-hugging
  cut (tight jeans, a fitted top) only when the player answered 18 or older (`age.v === 1`); under 18, or before the age
  question is answered, the same clothes in a regular cut (`westFit` in `src/world/people.js`; people already in the street are
  refitted when the answer changes: `refitCrowd` from `applyAge`). Everyone's clothes stay ordinary street clothes (the game's
  content limit: no sexual content). Traditional dress now 7 % of the women. Check: `tests/season.mjs` ("fitted cut 18+ only").
- **0.14.8 (owner: "under 18 still see ordinary Western styles; the very appealing looks are for 18+; you can have new animation
  styles"):** about half of the Western-style women carry a **fashion look** (`P.fstyle`, drawn by `PEOPLE_VS` from the scarf's
  fourth byte): 1 a crop top + jeans (the midriff bare), 2 a sleeveless top + a mini skirt, 3 a short sleeveless dress, 4 a crop
  top + denim shorts; the skirt is the robe's tube squeezed into its top part, its lower rings following the thighs. They walk a
  **runway walk** (`strut`, made by `tools/people.mjs` from the walk: the pelvis swaying further over the standing leg and
  tilting with it, the chest level, the knees stepping toward the middle line, the arms closer; the free animation library has no
  such clip). Worn and walked only for a player 18 or older (`fashionOn`, `applyFashion`, `walkClipOf`, `refitCrowd`); under 18
  or not asked, the same women in their ordinary clothes and walk. Fashion-level clothing as in mainstream open-world games: no
  nudity, no sexualised poses (the game's content limit). Check: `tests/fashion.mjs` (pictures front, back, side; under 18).
- **0.15.0 (owner 2026-12-02: club nights, a girlfriend, vice-crime jobs; nudity and sexual content declined: the content limit
  stays): club nights.** By night in the 20 clubs (closed under 18 as before): the guests dressed for a night out (`partyDress` in
  `src/world/people.js`: women in short party dresses or a top and a mini skirt, some in **sequins** that flash as the light turns,
  PEOPLE_FS from the rounded rest position; men in shirts), two **go-go dancers** on lit podiums at the dance floor's back corners in
  sequinned stage outfits (fashion styles 5-7 = 2-4 + sequins), the **doormen** big and in black (at the door, at the VIP), and the
  **VIP booth** behind a velvet rope on chrome posts: its opening kept by the doorman (`vipGap` in the club template, a block until
  `club.vipOpen`), 500 DH at the rope (spot `vip`, BuckMe `vip`) and he steps aside for the night. Without the 18+ answer the
  short looks and sequins fall back to ordinary clothes. Strings: `src/i18n-vice.js`. Check: `tests/clubnight.mjs`.
- **0.15.1: his girlfriend, Salma** (`src/sim/romance.js`; affection only, a night together is a fade to black). A nurse, met
  once at a café terrace in the evening (17:00-23:00, "Talk to her"); from then on her WhatUp thread (a card: where they
  stand, love, trust) with what he can say: ask her out (dinner at a café 20:00, 150 DH: "Have dinner together" by her; a walk on
  the Corniche 18:30: she walks beside him; a drive 21:00: picked up at her flat in Iberia, the cliffs at Marchan, home again; a
  club night 23:00, dating + 18+: in together, a while inside; his place 22:00, together: his own flat once bought, else the
  safehouse: "Later that night…" and the morning), something sweet / a gift (flowers 200, perfume 900, a watch 3,500; once a day),
  her help (patching him up at hers when hurt; an alibi at 1-2 stars, together, once a day). She writes every 6-10 game hours;
  left unanswered a day she minds; a date missed, the police on a date, leaving her: trust down; under 15 she ends it. With his
  reputation up, someone follows her now and then: a call, 4 minutes to reach her, three men to deal with. Love / trust make the
  stage (talking, dating at 30, together at 70 + trust 50). Saved (`gf`). A date's moment shows as a quiet sentence
  (banner kind `note`). Check: `tests/romance.mjs`.
- **0.15.2: vice jobs in the Ghost app** (`vice()` in `src/sim/gigs.js`; 18+ as Ghost is; the club ones by night, at open clubs
  250-2,600 m away): **protection money** from a club (the manager comes out; 40 % refuse: he and a doorman fight, beaten under
  half his health he pays; killed: nothing), a **VIP deal** (the VIP opened by the contact, the buyer met in the booth, out again;
  a tip-off now and then: a star), **photos** of a fictional notable leaving a club with a woman not his wife (the phone's
  camera within 40 m and ~15 degrees of him: `gigPhoto` from `camCapture`), a **debt** to collect on a street (hurt under half:
  he pays; dead: nothing). 1,200-3,600 DH. Check: `tests/vicejobs.mjs`.
- **0.15.3: Nadia's arc against the ring** (`src/sim/vice.js`; 18+): once he has done two of Ghost's jobs or his Reputation reaches 400, Nadia (fictional,
  a journalist) writes in WhatUp at night: women are brought into the city's clubs against their will. Three jobs, one a day, taken in her thread
  (`viceTake`): **1 the lieutenant** (Rachid "El Mahi", outside a club by night: his photo with the phone's camera, then his men come;
  `vicePhoto` from `camCapture`), **2 the van** (a white van drives the women to the house; stop it without wrecking it: block it
  or ram it 3 times; the driver and his mate fight, the women walk free; failed if it arrives, or he is 700 m behind /
  7 minutes), **3 the house** (the ring's house in Bni Makada: five armed men and El Mahi). Pay 2,000 / 3,000 / 6,000 DH, Reputation 80 / 120 / 300; a
  closing card after each (`vc.card`, banner kind `note`), a failed job offered again the next day; save `vc`. The HUD: a toast
  moves below a banner while one shows (`#hud.banOn`). Check: `tests/vicearc.mjs`.
- **0.16.0 (owner 2026-12-02): his name, Mature content, the places, his partner, talking with people.** Nudity asked again
  ("GTA 6 does it"; "a mode with a code"): declined again, the content limit stays; the code-locked switch was built for the 18+
  content that exists. (1) **His name** = the My PC profile's first name (`src/hero.js`: `heroFromProfile(info)`, `nameTexts`
  on the game's and the story's texts at start; "Rayan" when there is no profile or a generic one; French elision; Snapmatic
  handle). (2) **Settings > Mature content** (`src/sim/age.js` `age.m`, `age.x` = 18+ and on; `setMature`, `MATURE_CODES`; main.js
  `matureToggle` asks the code on My PC's keyboard `MyPC.text.keyboard`, kind password; the code is **free** (or libre / gratis /
  مجاني / حر), off needs no code; saved with the age): off by default; it holds the fashion looks and runway walk, the sequinned
  club looks, the club / home dates with Salma, the photo jobs, Nadia's arc. (3) **The minimap inside a place** draws the place's
  plan (`roomMap` in `src/ui/play.js`: rooms, furniture, what can be used, the door, the people; 11 m to the rim). (4) **Place
  markers** (`src/world/markers.js`): the coloured spheres are gone; a ring of light on the pavement at the door (three arcs
  turning, the place's colour) and a badge over the door (dark rounded square, coloured rim, a vector icon per kind from a canvas
  atlas, fades 45-75 m); every place but the races is on a building: `shopfront.js nearestFace` moves a place without a wall
  behind it to the nearest street-facing wall within 80 m (27 of 59 moved, 5-53 m), its spot on the pavement at its door
  (`tests/markers.mjs`). (5) **Salma as his partner** (`src/sim/romance.js` `askPartner` / `partnerStep` / `sendHome`, `rel.pt`;
  agents.js `ally`, `allyTarget`, `fireAt`, enemies may turn on her `onAlly`; combat.js `P.noDie`): asked in her thread she decides
  (love, trust, closeness, a night shift one night in three, 3+ stars, hurt in the last two days), comes by taxi (the GPS), at his
  side on foot, in his passenger seat, a pistol at a fight with a gang member's aim, never at the police; hurt to 45 she pulls out
  (never killed), 4 stars or left 250 m behind: home; three hours at most (`tests/partner.mjs`). (6) **Talking with people**
  (`src/sim/talk.js`, the first part of `docs/npc_ai_request.md`): every person has a mind (`soc warm aggr cur brave mood`, people.js
  `dress`) and a memory while they exist (`met`, `memV`); A facing someone = Talk; answers scored from the mind, the memory and the
  moment (a gun out, stars, his name known, night, the place): greet, chat, the way (the phone's waypoint), news drawn from the game
  (a dealer, police, Ghost work, a race, a fight hall, a club), eat together (time, health, 40 DH), a drink and a dance in a club,
  work (an offer in Glovo / inDrive / Ghost), a compliment, 50 DH given, a robbery (they pay and run, or fight; a crime), an insult;
  people speak first now and then (the time, a light, a tourist lost, a fan, a warning about the police, a few dirhams); the panel
  in `css/game.css` `.talkp`; strings `src/i18n-life.js` (`tk*`). Checks: `tests/life.mjs`, `tests/markers.mjs`, `tests/partner.mjs`,
  `tests/talk.mjs`. Next for the people (todo.md): NPC-NPC social life, persistent memories of the story's people, witnesses.
- Still to do in Phase 3 (section 14): the city bot's remaining counts, Detailed 30 steady, then the Phase 3 TV gate (the owner's
  Step 4); Act 2 when the owner approves its outline.

- **0.16.19 (owner 2026-12-02): weapons in the hand, palms, the light.** (1) *Grips:* the bodies' fingers were modelled
  straight and skinned to the hand (no finger bones in the game), so every hand was a flat plank and the weapons sat against
  it. `tools/people.mjs curlHands` now curls the fingers of the rest skeleton into a loose grip before skinning (and folds the
  thumb), and writes each hand's handle point to `people.json grip`. `src/world/weapons.js` fixes every weapon to that point in
  the hand's own frame (`gripPose`; `RAKE`, `GPT`, `SUP`, `restVecs`): guns with the grip along the knuckles, fists (knife, bat,
  bottle) out of the thumb's side, his phone in the palm. Two-handed: each hand's grip point is put on the gun (`gripWrist`),
  the support hand palm up under the fore end, sliding back along it when out of reach (`slideIn`, `SLIDE`), the chest turned
  for a long gun (`twist`: 0.35 carried, 0.5 aimed), the raised pistol 56 cm out (was 72, out of reach), the rifle's and the
  shotgun's stocks 6 cm shorter (a real length of pull). Check: `tests/gripclose.mjs` (close-ups from three sides, the
  support hand on its place). (2) *Palms:* 30 % of the palms kept (8,537 -> 2,520): whole avenues by name, the seafront first
  (Avenue Mohammed VI, La Corniche, then 9 more, `PALM_ST` in `tools/build-city.mjs`, 44 % of the avenues' length); the other
  avenues get ordinary trees in the palms' places (the same places, so nothing else in a tile moves; thinned on loading like
  every tree, `TREE_GAP`); parks ordinary trees only. Mixed only where two streets meet. (3) *Light:* Tangier is a
  Mediterranean city, not a desert one: by day a neutral white sun (was cream), a grey bounce from the ground (was brown), a
  slightly cooler sky; the sunset less orange (`TOD` in main.js). The buildings' own colours are unchanged.

- **0.16.20 (owner 2026-12-02): every mission doable.** The mission GPS took the traffic network only: Wheelman's drop in the
  Kasbah (144 m into the foot lanes) was never reached, the route stopped short and the 150 s clock was below the ~2 km drive.
  Now: the GPS on the Maps app's ways (driving / on foot), a car's places snapped to where a car reaches, clocks from the real
  route when they start, the story's people walking along the lanes, Wheelman / Forty Thousand at the Kasbah's edge.
  `tests/missions.mjs` plays all sixteen (teleports, skipped cutscenes) and checks each place's route and clock: all pass.

- **0.16.20 on the TV** (measurements `c29w4vpkgpe5nr93hetx`, `kehpbucjq0r7d0ggmkdx`, against 0.14.4 `bvjl5nw6rgw2cb6laei2`): every
  preset on its automatic resolution holds its rate (Detailed 30 by day 28.7-29.1 FPS, 5 % late, 768-854 wide; by night 29.3;
  Light 60 57-60; Custom 30 28-29); triangles down ~20-30 % (Detailed 162k -> 130k, Light 69k -> 50k: the thinned trees); fixed
  1280x720 Detailed 30 unchanged at 21-22 FPS (pixel-bound: fewer triangles did not raise it), 28 without sun shadows in one run;
  JavaScript update up from 1.5 to 2.2-2.6 ms a frame (Detailed: the new traffic, crowd and witness logic), still small.

## 19. Shader rules learned from the TV test

- **TVs run `mediump` as 16-bit floats.** Anything a fragment shader computes with must stay small: UVs in metres from
  the building's own corner (not world coordinates), distances under a few hundred metres, local positions per tile.
- **Never feed an interpolated value into a hash** (`fract(sin(x) * 43758.5)`): tiny rounding differences between
  pixels become noise. Round it first, or pass ids as `flat` varyings.


### Locked cars (0.34.0, reworked 0.38.0)
`src/sim/locks.js`: every parked or driving car has a fixed lock from its model, paint and place. **Old models** (the petit
taxi, the lorries, the two-wheelers, most hatches / vans / pickups) have a **key lock**: tier 1, picked on `src/ui/lock.js`'s
pick screen with **2-4 pins** (`pinsOf`; more pins = a narrower sweet spot, two picks instead of three at four). **Modern
models** (saloon, SUV, the C3, some hatches / vans / pickups) have an **electronic lock**: tier 2 (tier 3 hardened: another
code, less time), opened only by the WAiNK hack (arrow codes); a hack that goes through opens the doors, no pick after it.
Pick screen: a tube per pin with an LED (off = far, amber = near the place, green = on it, with a tick), the lifted driver pin
and a green tube once set, the picks left as small pick icons. Traffic drivers of modern cars lock up unless a gun is out.
Check: `tests/touchlock.mjs`.


### 0.39.0 the owner's list of 2026-12-09
Economy x5-x10 (missions, Ghost, businesses, repairs by hp), cars registered and kept (place, hp, paint, upgrades), tow / recovery,
the Tesla (rare, tracked, autopilot), race rivals (prize by place), drone training circuits (parks for the quadcopter, avenues for the
plane), a see-through sea near the eye, the swim stroke forwards, traffic knocked by mass. Car parks and his own garages postponed
(todo.md). See CLAUDE.md 0.39.0.
0.39.2: the ten car parks placed at their real places (six underground, four open; `src/world/parkings.js`), his own garages still to place.

### 0.49.0 the Tesla from the owner's model
The Tesla (style 13) is the owner's `roadster.glb` cut down by `tools/tesla-car.mjs`: nothing the outside cannot see (a visibility pass from 420 directions; the glass is opaque dark in the car shader), the game's wheels, three levels 9 186 / 4 597 / 2 021 triangles (9 986 near with its four wheels: the budget is 10 000), 221 KB `assets/cars/tesla.bin`, 4.40 x 1.93 x 1.17 m on the old 2.875 m wheelbase. Model budget per car: <= 10 000 triangles near. See CLAUDE.md 0.49.0.

## Police career (0.40.0, owner 2026-12-10; 0.41.0 calls, the L wheel, the police HUD, colleagues)

0.44.0: the police look real: the Moroccan arm patch and the Sûreté Nationale livery (owner exception to the fictional rule), drawn
by the shaders on the owner's four police car models (src/world/polcars.js) and the uniforms.

0.43.0: the police story. Once a game day on duty the commissioner calls with a case; each case is a crime-story mission seen
from the police side, its criminals played by the game (their cars drive their own routes): film the stolen saloon from the drone
to Mourad's garage, the exchange office robbery and its getaway car, Saha's collector to the handover, the weapons deal with the
anti-gang brigade, Hamza from the police helicopter to a roadblock. Same engine and steps as the crime story.

0.42.0: the units' uniforms (src/sim/uniforms.js, after the 2017 uniform reform's press photos): the stars choose who comes (1-2 urban
police, 3 the anti-gang brigade, 4-5 anti-gang / intervention), a robbery's backup is the judicial police, armed men the anti-gang
brigade; he picks his own at the station by rank. The police HUD is a patrol terminal: square map, one status panel, angular frames.

0.41.0: calls come from dispatch (on shift 180-480 m away, any kind; off duty 70-150 m, the lighter kinds, joined by walking up).
Suspects by nature: cooperative, nervous (runs from orders, tackled when caught up), criminal (fights / shoots). Orders on the L
wheel; an arrest pays by the kind and gives XP. Force against a suspect is his job; against anyone else it is misconduct, and
enough of it makes him rogue: the normal wanted system hunts him until they lose him, then he loses XP.

Two careers, each with its own save slot: the crime story (underworld) and a police officer (badge). `src/sim/career.js` is the one
source of truth every system asks (`isCriminal()` / `isPolice()`); what each career sees, earns and may do is in CLAUDE.md (0.40.0)
and what is left in todo.md ("Police career": the officer and patrol car models, dispatch, incidents, arrests, traffic stops,
pursuits). An officer is never wanted: his crimes are misconduct on his record.
**0.57.0 (owner 2026-12-14):** a player whose profile age is under 16 gets the police career only (`streetOk()` in
`src/sim/age.js`; the title's street life row is shown locked). The motorcycle unit rides a police motorbike (style `pmoto`, built in
code in `src/world/bike.js`: white tourer, fairing, panniers, mast flashers and siren). "Send to station" on the Police wheel books the
cuffed suspect where he stands: a police car comes fast, an officer gets out and walks him in (`src/sim/arrest.js`).

## Arrests and crimes (0.53.0, owner 2026-12-12)

Cuffing and searching are played scenes (~4 s, `src/sim/arrest.js`); on a call he takes the suspect to a station himself (0.52.0), in a story case a police car fetches him. Each call's kind has
its own script until the officer is noticed, then its own odds of fleeing, fighting or giving up (`src/sim/crimes.js`): robbery,
street fight, bag snatcher, car vandal, stolen car (a car chase), suspicious person, armed men.
**0.54.0 (owner 2026-12-13):** a call's criminals never stand still once they see him: they run, drive off or fight (no "stop" or
hands up at a word; they give up only once caught, hurt or their car stopped). The stolen car is driven by the thief from the start,
at a town speed with the GPS on it; close behind (45 m in a car, 28 m on foot), the siren within 110 m, a ram, a shot or an order:
the chase.
**0.55.0 (owner 2026-12-13):** the car he chases has a red arrow over it on the screen with how far it is (on the screen's edge,
turned towards it, when it is out of sight) and a red blip on the minimap. In the chase a takedown bar fills with each ram or shot;
full, the car crashes and skids to a stop, and he gets out to run or fight.

## The menus: one layout everywhere (0.48.0, owner 2026-12-11)

The owner asked for menus that help more, names that do not clash, one layout, the choices in the big right panel (under a
row's name only its current value), the police station on the same layout and the long workshop / garage / bay lists in
categories. The proposal (approved "Approved, build it") and what was built:

- **Rows are data** (`src/ui/menu.js` `build(screen)`), one kind each: `opt` a choice (◀ ▶ change it at once; OK moves into
  the panel's list, OK there sets it, B leaves unchanged), `lvl` a level 0..n (bar in the panel), `cyc` stepped without a list,
  `sub` a page › (the panel previews the page's rows read-only), `act` an action (`conf`: a reset asks a second OK in 4 s),
  `bind` a controller button (OK = the button grid, now over the panel), `grp` a shop category (◀ ▶ / OK open the panel; only
  OK in the panel buys and the panel stays open; ◀ ▶ never buy). The DOM is rebuilt only when the rows' signature changes;
  input only sets texts and classes (nothing per frame).
- **Pages:** title; pause (Resume, Missions / Police wheel, Phone, Radio wheel, Settings, Report a bug, Developer tools);
  Settings = Graphics, Controls, Audio, HUD & map, **Game & content** (Season, Button hints, Blood, Player age, Mature content);
  Developer tools in sections World / Vehicles / Tests / Debug (Teleport = the old Go to, with the map in the panel).
- **Renames** (no two things share a name): Radio wheel, Police wheel, HUD & map, Theme colour, HUD size, City ambience,
  Dispatch voice, Radio on when I get in, Player age, Quality preset, Performance numbers, Car detail range, Car model quality,
  Building detail, Surface relief, Crowd size, Reset audio / HUD / controls, Reset to recommended, Camera mode, Teleport,
  Car LOD (test), Crime story, Armoured body, Body armour, Park it here / in your spot, Collect the takings, Issue my role's kit.
  Strings: `src/i18n-menu.js` (`MENUTXT`, merged last in i18n.js).
- **Shops in categories** (`shopMenu(S, at)` in shops.js wraps the flat `shopRows` ids into rows, `{s}` sections and
  `{g, ids}` groups; each id keeps goodName / goodValue / goodText / goodUse): workshop = Repair, Paint, Roof & trim colour
  (C3: `ac0..ac7` pick a colour, was the next colour each time), Upgrades, Papers & tracker, Export list; garages / car parks =
  park it, Cars kept here, Repair, Papers, the upgrade; gun dealers / drone shops / businesses in sections.
- **The police station** = five rows: Shift (on / off duty, time and pay), Role and uniform, Patrol car, Armoury, Service
  record (the numbers as tiles in the panel). `station.sec` and its sub-lists are gone.
- Accents only from `--gold` / `--acc` (the mission and Teleport maps read `--gold`). Check: `tests/menus.mjs` (41 checks,
  remote keys only, en + ar, screenshots).
