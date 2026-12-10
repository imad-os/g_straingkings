# Ultra at 60 FPS in full HD: two plans, Plan A done (0.45.0)

Owner's request (2026-12-10): Ultra at a steady 60 FPS at 1920 × 1080, **without giving up any graphics quality**: sun and
shadows, far rendering, far detailed buildings all stay. Two plans: **Plan A**, the techniques engine teams use today, and
**Plan B**, a new way built for this game's city. The owner chose Plan A: its result is section 0; sections 1-5 are the plan as
written before (its estimates kept as they were, corrected in section 0).

Everything below was measured on **0.44.3**, on the owner's PC: **Intel HD Graphics 530** (integrated, Skylake) + Core i5-6600,
Chromium with ANGLE on Direct3D 11, the game at Ultra, 60 FPS mode, 1920 × 1080. A weak integrated GPU is a good stand-in for
the "stronger device" Ultra is meant for. (The owner's TV, a Mali-G31, is ~3-4× slower in pixels: Ultra 60 at 1080p is not
in reach there with either plan. What each plan does for the TV is in the comparison.)


## 0. Result: Plan A done in 0.45.0 (owner's choice, 2026-12-10)

Ultra at 1920 × 1080 now fits the 60 FPS frame with room to spare on the owner's PC, nothing removed or lowered that can be
seen. Same test, same PC, 0.44.3 → 0.45.0 (the chip's ms per drawn frame, 60 FPS limit off so the chip runs at full speed;
`tests/perfchase.mjs` phases by day, Ultra 60, 1920 × 1080):

| | 0.44.3 avg / p95 | 0.45.0 avg / p95 |
|---|---|---|
| calm street | 15.5 / 16.4 ms | **12.0 / 12.9 ms** |
| on foot, 4 stars, officers shooting, helicopter | 14.0 / 15.7 ms | **11.8 / 13.0 ms** |
| at the wheel, 5 stars | 11.0 / 13.0 ms | 10.7 / 12.7 ms |
| part by part, calm street (`tests/gpusplit.mjs`) | 15.75 ms | **11.8 ms** |
| part by part, driver's seat | 17.1 ms | **13.2 ms** |

With the limit on, every chase phase (day and night) ran at the test browser's own ceiling (an empty page gets 55.6 frames a
second there) with 0-1 late frames, where 0.44.3 was at 54 FPS with the chip over budget.

**What Step 0 changed in the plan.** The per-pass GPU timers (new, `SK.prof(1, true)`) showed the 1.3 estimates were partly
wrong, and the work followed the measurements instead of the table in section 2:

1. **The biggest cost was overdraw** in the first pass (near walls and ground: ~9.5 of the 15.75 ms): the ground is built in
   layers a few cm apart (terrain, pavements, asphalt, kerbs) and buildings stand on it, so the photo shader ran 2-3 times per
   pixel. **Fix: a depth pre-pass** (the near city's depth within 60 m first, no colour; `DIAG.zpre` in main.js): that pass
   9.6 → 5.6 ms for 0.9 ms more. Pictures with it off and on, the same frozen frame, by day, by night and from the driver's
   seat: the 3D picture identical (the only differing pixels are the dev numbers line).
2. **People** cost ~3 ms not because of their vertex work (a bone palette, a pass blending each person's bones once a frame,
   was built and measured: no gain, removed) but because their triangles were smaller than pixels: Ultra drew a person
   18 m away (~90 pixels tall) with 6,000 triangles, and the chip shades 2 × 2 pixel blocks per triangle, so the clothes shader
   ran several times per visible pixel. **Fix: their levels by size on screen**: Ultra 12 / 30 m (was 18 / 55), all presets
   scaled by the 3D picture's height / 1080 (`pplDist` in main.js). The same frame with both: 130 pixels differ in the whole
   picture, round one far person, not visible. Also their triangles in the vertex cache's order at load (`src/engine/vcache.js`,
   Forsyth: 1.3-1.7 → 0.7-1.0 vertices shaded a triangle; free, no gain measurable here, less work for weaker chips).
3. **Not done, on the numbers:** fewer draw calls (A1: the plain pass makes 108 draws in 0.9 ms: draw calls are not the cost
   here); the shadow only where its map reaches (A3: the lookup beyond the map is already skipped, < 0.3 ms); normal maps and
   glass by pixel size (A4: ≤ 0.4 ms left); smaller vertices (A5: the city's vertices are shaded once each already). What is
   left is the near city textured and lit once per pixel (~3.7 ms, about what this chip needs for 1080p), people 2 ms, the
   driver's own car up close (real pixels), the detailed buildings far away (kept: the owner's rule).

**Seen while measuring (not from this work, in 0.44.3 too):** at the wheel, a frame now and then takes 85-110 ms of the chip
(p95 is normal): most likely a newly streamed tile's first draw. `todo.md` item 12.

Plan B (section 3) is still open: the margin it would add is for longer shadows, more detail or the TV.

**0.45.1: the depth pre-pass only on desktop chips.** The owner's TV measure of 0.45.0 (Mali-G31, 2026-12-10, against 0.22.0 on
the same TV): the pre-pass drew 17.6 k triangles a frame in Light, ~35 k in Detailed (`tc[7]`), and Light 60's stripped-down
runs went from a worst frame of 16.8 ms to 33.3 ms (a dropped frame now and then), the chip's backlog (`gpuLag`) up 0.4-0.8.
Tile-based mobile chips (Mali, Adreno, PowerVR, Apple...) already shade only the nearest surface of each pixel, so there the
pass costs its triangles and saves nothing. `zpreDefault()` in main.js: off (0) on TVs, phones and those chips, 60 m elsewhere;
`?zpre=N` overrides it. Measure & send has four more runs (15-18): Light 60 at 960 and Detailed 30 at 1280 with the pass off,
then on, whatever the device's default; each run and the report carry `zpre` (and the report `zpreDef`).

---

## 1. What was measured

### 1.1 How

- A GPU timer (`EXT_disjoint_timer_query_webgl2`) wrapped round each drawn frame: **GPU ms per frame**, average and p95.
- The 60 FPS limit lifted for the split runs (`--disable-gpu-vsync --disable-frame-rate-limit`). With the limit on, the
  integrated GPU slows its own clock when it has time to spare and the timer then shows the frame "filling" the 16.7 ms.
  Without the limit the GPU stays at full speed and the numbers are its real cost.
- Each part of the picture switched off live through `SK.G` (sun shadow, surface detail, people, cars, detailed buildings,
  props, far city), 3 s each, same place, same time of day (day, clear).
- The chase test (`tests/perfchase.mjs`) with the GPU timer added, at Ultra 60 1080p, one option off per run.
- Scripts (not in the repository yet; Step 0 of either plan puts them in `tests/`):
  `C:\Users\im.el-kholti\AppData\Local\Temp\claude\s\571006576952\scratchpad\pcgpu.mjs` (perfchase + GPU timer) and
  `C:\Users\im.el-kholti\AppData\Local\Temp\claude\s\571006576952\scratchpad\split.mjs` (the part-by-part split).

### 1.2 Today: Ultra 60 at 1080p (60 FPS limit on, chase test, 6 s a phase)

| phase | FPS | GPU ms (avg / p95) | JavaScript ms | draws | triangles |
|---|---|---|---|---|---|
| calm street, by day | 54.3 | 16.2 / 17.5 | 2.1 | 347 | 286k |
| on foot, 4 stars, officers shooting, helicopter | 54.2 | 15.1 / 16.5 | 3.1 | 307 | 222k |
| at the wheel, 5 stars | 60.0 | 10.9 / 13.5 | 2.2 | 265 | 144k |
| on foot by night | 50.8 | 16.0 / 24.4 | 4.2 | 324 | 226k |

The GPU is the limit, not JavaScript (2-4 ms of the 16.7). A frame must fit in **16.7 ms**, and 1080p Ultra is at
15-17 ms: just over, so every few frames one is late.

### 1.3 Where the GPU time goes (60 FPS limit off, calm street, by day)

GPU ms per frame. "Saves" = what switching that part off removes.

| | 1920 × 1080 | 960 × 540 | saves at 1080p | what kind of cost |
|---|---|---|---|---|
| **everything on** | **15.75** | 11.76 | | |
| people (72, Ultra) | | | **3.5** | mostly pixels (their shader) |
| sun shadow | | | **2.5** | mostly *not* pixels (2.0 of it at 540p too) |
| surface detail (normal maps) | | | **2.2** | pixels |
| detailed buildings | | | **1.5** | pixels (glass with rooms behind) |
| props (lamps, terraces, trunks) | | | 1.0 | geometry |
| cars | | | 0.7 | |
| far city (to 4.2 km) | | | 0.5 | small |
| **only ground + simple buildings + sky** | **8.6** | **5.2** | | a floor: ~4.5 pixels + **~4-5 ms fixed** |

From the driver's seat (car parked in the same street, more city in view, 326k triangles): **17.1 ms**; people 3.1, cars
2.8, shadow 2.6, detailed buildings 2.4, floor 7.5.

Rendering the 3D picture smaller (everything on):

| 3D resolution | 1920 × 1080 | 1600 × 900 | 1280 × 720 | 960 × 540 |
|---|---|---|---|---|
| GPU ms | 15.75 | 13.63 | 12.06 | 11.76 |

### 1.4 What the numbers say

1. **About a third of the frame is pixels (~5 ms at 1080p), two thirds is not (~10-11 ms).** Below 1280 × 720 the cost
   hardly falls: lowering the resolution alone can never give Ultra 60 margin. Any plan must cut the non-pixel part.
2. **A fixed ~4-5 ms floor** with almost nothing drawn (31k triangles): the cost of ~300 draw calls going through the
   browser's GPU process and ANGLE into Direct3D (the GPU waits between them), uploads (people's poses, instance buffers),
   the minimap, the full-screen sky and sea. Not yet split pass by pass (Step 0 below does it).
3. **People's pixel shader is the most expensive single thing** (clothes, patterns, uniforms, the police patch with its text,
   all worked out per pixel, every frame): ~2.7 ms of their 3.5 is pixels.
4. **The sun shadow costs ~2 ms that do not depend on pixels**: the shadow variant of every shader runs for every chunk,
   even chunks beyond the shadow map's 128 m window where the result is always "lit".
5. Far city and props are already cheap; cars too. Draw calls (~300) are many for a browser.

---

## 2. Plan A: the known way (what engine teams do)

Seven independent changes, each its own small release, each measured before / after. None removes or lowers anything the
player sees, except A8, which is optional.

| # | change | why (from 1.3) | promise at 1080p (GPU ms) |
|---|---|---|---|
| A1 | **Fewer draw calls**: one draw per material group per tile region instead of one per chunk and part; `WEBGL_multi_draw` (in Chromium) for the rest; the lighting uniforms in one uniform buffer set once a frame | the ~4-5 ms floor, ~300 draws | **-1.5 to -2.5** |
| A2 | **People's shader by distance**: the full clothes / uniform / patch detail only within ~20 m (where it can be seen); beyond, the same colours from a cheap path. Same look at the distance it is drawn | people 3.5 ms, 2.7 of it pixels | **-1.5 to -2.0** |
| A3 | **The shadow shader only where the shadow map reaches**: chunks wholly outside the 128 m window drawn with the no-shadow variant (they are always lit anyway); the shadow lookup skipped for faces turned away from the sun | shadow 2.5 ms, mostly not pixels | **-1.0 to -1.5** |
| A4 | **Glass and normal maps by distance and angle**: the room behind the window and the normal-map lighting fade out where a pixel is smaller than their detail (they already stop at 55 m; tie them to the pixel's footprint instead) | detailed buildings 1.5, surface 2.2, both pixels | **-0.8 to -1.2** |
| A5 | **Smaller vertices**: 32 → 20 bytes (positions as 16-bit per chunk, normals packed in 8 bits), triangles reordered for the vertex cache (meshoptimizer, as used by most engines) | integrated GPUs share memory: every byte read costs | **-0.5 to -1.0** |
| A6 | **Front-to-back across all materials**: near chunks of every material first (today each material pass goes near → far, but the plain and glass passes come after the textured one) | pixels drawn twice | **-0.3 to -0.8** |
| A7 | **Per-pass GPU timers in the dev profiler** (also Step 0): what each pass costs, in every bug report and Measure run | to keep it steady after | 0 |
| A8 | *(optional, the only one that touches the picture)* **dynamic resolution + a sharp upscaler** (FSR 1 style: edge-aware upscale + sharpening, ~0.6 ms): the 3D picture at 1600 × 900 only when a frame would be late, the HUD always at 1080p | 1.3: 1600 × 900 = -2.1 ms | -1.5 net, only when needed |

**Promise A (A1-A6):** calm street 15.75 → **~9.5-11 ms**; driver's seat 17.1 → **~11-12 ms**; heavy chase scenes similar.
1080p Ultra at 60 with 5-6 ms to spare on this PC.

- **Quality:** unchanged (A2 and A4 only skip detail smaller than a pixel; to be checked with close-up pictures side by side).
- **Risk:** low. Each step stands alone; any one that does not deliver is dropped without harming the others.
- **Effort:** 6 small releases, ~1-2 days each.
- **The TV:** helps too (A1, A3, A5 cut the parts that do not depend on pixels; A2 / A4 the pixels): Detailed 30 gets steadier.

---

## 3. Plan B: the new way, "never work out twice what has not changed"

### 3.1 The idea

In this game, **most of the screen is the city, and the city does not move**. Only the camera moves, and the game knows
exactly where it is every frame. People, cars, the sea, fire, effects and lights move; walls, streets, the far city and their
sun shadows do not. Today all of it is redrawn from nothing 60 times a second.

**B1, the city at half rate, half the screen at a time (alternating half-frustum).** The static city is kept in its own colour +
depth picture. Each frame redraws the city in **one half of the screen only** (left on even frames, right on odd), with the
geometry culled to that half: half the triangles, half the draw calls, half the pixels. The other half comes from the frame
before, **moved to the new camera exactly** using its depth (each pixel is a point in the world: it is placed where the new
camera sees it). Because the city is static and the camera exact, that move is not a guess: a wall stays where it is.
Every city pixel is at most one frame (16 ms) old. Then the moving things (people, cars, sea, effects, lights, his body) are
drawn on top every frame at full rate, tested against the city's depth.

- **A guard band**: the redrawn half is 10 % wider than half, and on the side the camera turns towards, so new parts coming
  into view are always fresh.
- **Holes** (a pole passing in front of a shop, uncovering what was behind it): the moved half has no picture there. They are
  found (the depth jumps) and filled from the current frame's other layers. If too many in a frame (a 180° turn, a teleport,
  a loading screen ending, a new tile appearing, a lightning flash, a weather change), that frame redraws the whole city.
- **Shadows come with it**: the sun's shadows on static walls are part of the static picture, redrawn with it.

**B2, people's clothes worked out once, not 60 times a second.** Each person's outfit (cuts, colours, stripes, collars,
the police patch, the POLICE letters) is worked out per pixel every frame today. It changes only when the person is dressed.
B2 bakes each person's clothes into a small picture in an atlas when they are dressed, and the people's shader then reads
one texture. The same look, steadier (mip-maps: no shimmering stripes at a distance), and the patch looks better far away.
Needs one unique UV layout of the body mesh (made once in `tools/people.mjs`).

**B3, the rest at half cost too**: the city's ~300 draw calls are halved with B1; the sun shadow's lookups on static walls
happen only in the redrawn half.

### 3.2 Promise B

From 1.3: the static city ≈ 11 ms of the 15.75, the moving things ≈ 4.7.

| | today | with B |
|---|---|---|
| static city | 11.0 | 5.5 (half) + 0.6 (guard band) + 1.0 (moving the other half: one full-screen pass) = **7.1** |
| people, cars, effects | 4.7 | 2.4 (B2 removes most of the people's pixel cost) |
| **calm street** | **15.75** | **~9.5** |
| **driver's seat** | **17.1** | **~11** |

Combined with A1 / A3 / A5 (which also apply to the half that is redrawn): **~7-8 ms**, about half of today. That margin could
even bring back more than today has: sun shadows beyond the 128 m window, longer detailed-building distance.

- **Quality:** the same picture when it works; the risk is **artefacts**: a thin line at the seam between halves, smears in
  holes when the camera moves fast past near objects, glass reflections one frame late (they depend on the viewing angle).
  Each needs a fix and a close look; a mistake shows as a flicker. Clear rules for what is "static" (no sea, no glass whose
  look changes fast, no night window that blinks).
- **Risk:** medium to high. B1 is a new layer in the renderer: colour and depth pictures to keep, a reprojection shader,
  culling by half, a guard band, the "redraw everything" cases. It works only when *everything* that moves is drawn in the
  moving layer (a missed case = a ghost).
- **Memory:** ~24 MB more GPU memory at 1080p (two colour + depth pictures), and the clothes atlas (~4-8 MB). Fine on a PC;
  only for Ultra.
- **Effort:** B1 ~1.5-2 weeks, B2 ~1 week (the body's UV layout is the hard part), plus checks.
- **The TV:** B1 halves the TV's pixel work too (its real limit), so a later "Detailed at 60" could become possible. Memory is
  tight there (1 GB): it would need a lower-resolution static picture.

### 3.3 Is it really new?

The pieces are known: moving last frame's picture to a new camera (VR "timewarp", temporal anti-aliasing), checkerboard
rendering (half the pixels a frame), baking procedural detail into textures. What is not common, as far as I know, is this
combination: **splitting the static world from the moving world, and redrawing the static one by alternating halves of the
view with its geometry culled per half**, so that triangles, draw calls *and* pixels are all halved, not only pixels. It fits
a city game with an exact camera especially well. I cannot promise nobody has done it before.

---

## 4. Comparison

| | Plan A: known techniques | Plan B: static city at half rate + baked clothes |
|---|---|---|
| calm street, 1080p (today 15.75 ms) | **~9.5-11 ms** | **~9.5 ms** |
| driver's seat (today 17.1 ms) | ~11-12 ms | ~11 ms |
| with the other plan's safe parts | A + B2: ~8.5-10 | B + A1/A3/A5: **~7-8 ms** |
| picture | unchanged | unchanged if done right; artefacts possible (seam, holes, fast turns) |
| what can go wrong | a step gives less than promised | flicker / ghosts that take long to hunt down |
| risk | low | medium-high |
| effort | ~6 small releases (~1-2 weeks in all) | ~2.5-3 weeks, then tuning |
| extra memory | none | ~30 MB (Ultra only) |
| the TV (Mali-G31) | steadier Detailed 30 | could open a path to Detailed 60 (with a smaller static picture) |
| room for more detail later | some | a lot (half the city's cost is freed) |
| proven in shipped games | yes (each item) | the pieces yes, this combination not that I know of |

**My recommendation:** Plan A first: it alone should reach 1080p Ultra 60 on this PC, without risk. Then, if we want the extra
margin (more shadow distance, the TV), Plan B on top. B2 (baked clothes) is safe on its own and can go with Plan A.

---

## 5. How each would be proven

Step 0 (both plans, half a day): per-pass GPU timers in the dev profiler (`SK.prof`), `pcgpu.mjs` and `split.mjs` into
`tests/`, so every release shows its GPU ms per part. It also confirms where the 4-5 ms floor comes from before we spend
effort on it.

Then each change:

1. `split.mjs` before and after (60 FPS limit off: real GPU ms) in a calm street and in the driver's seat, by day and by night.
2. `tests/perfchase.mjs` at Ultra 60, 1920 × 1080 (60 FPS limit on): FPS, late frames, p95 GPU ms in the chase phases.
3. Pictures side by side from the same places (street, close-ups of people and the patch, glass at 10 m / 50 m, the far
   city), and for Plan B also a recording while turning fast and driving past poles (seam, holes).
4. The existing checks (`look`, `play`, `gc`, `wanted`, `cop`, `career`, `fair`) on the GPU, one at a time.

**Done when:** at 1920 × 1080 Ultra, 60 FPS mode, on this PC: 60 FPS in all chase phases, late frames under 1 %, GPU p95
under 14 ms, and the pictures the same as today.
