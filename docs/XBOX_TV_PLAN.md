# Xbox support, TV speed, animations and graphics: the plan (2026-12-22, on 0.71.0)

Status: **step 1 done (0.72.0); step 2 done (My PC builds 220 and 221, game 0.73.0), to be tried on a real Xbox; step 3 done (0.74.0); step 4 done (0.75.0), to be measured on the TV (Measure & send); step 5 done (0.76.0); step 6 done (bench 0.77.0, the level 0.78.0), **its bench and the level to be run by the owner on the Xbox One X**; step 7 waits for the owner's devices; steps 8 and 9 (Tangier like the real one) added 2026-12-22, not started.** One release per step, each measured before and after.

Marks: **[run]** seen in a real browser run, **[code]** read in the code, **[web]** from a web page, not tried on a console.
There is no Xbox and no Samsung TV here: steps 2, 4, 5 and 6 need the owner's "Measure and send" on both to be called done.

## What was measured

Owner's PC (Intel HD 530), 1280 x 720, by day, locked 30. The chip lowers its own clock under a frame limit, so read these as
shares of the frame, not as absolute costs.

| | draws | triangles | chip ms | of it near walls + ground | of it people |
|---|---|---|---|---|---|
| Detailed, calm street | 255 | 174k | 20.7 | 10.0 | 4.0 |
| Detailed, on foot, 4 stars | 232 | 156k | 18.1 | 8.4 | 5.1 |
| Detailed, at the wheel, 5 stars | 184 | 84k | 11.7 | 4.8 | 0.05 |
| Ultra, calm street | 346 | 239k | 23.0 | 10.9 | 5.2 |

- Memory at Ultra: 142 MB JavaScript + 79 MB meshes + 57 MB textures (render targets not all counted). [run]
- Garbage collections in 5 s of a chase: 24 in one run, 10 in another. The rule is none. [run]
- Static check of all of `src/`: no undefined names; the repeated keys looked at (`src/sim/enter.js` 179, 196) hold the same value twice.

## Step 1: bugs that hurt today

1. **The TV starts too sharp.** 0.45.5 capped automatic resolution on TVs (start 960 x 540, top 1024 x 576), but only inside
   `applySettings()` (`src/main.js:3507`). The start calls `derive()` alone (`src/main.js:4347`), so until a setting is changed the
   TV starts at 1280 x 720 and may climb back to it. [run: `rTop` 2 on a mid-tier device] Fix: the cap moves into one place used by both.
2. **Graphics settings follow the account.** `MyPC.save('gfx')` goes with the player account to every device: Ultra chosen on the
   Xbox opens on the TV, Light chosen on the TV opens on the Xbox. [code + My PC guide] Fix: one saved set per kind of device; the
   old one is kept for the TV.
3. **The chip lost = frozen for good.** After `webglcontextlost` the loop stops and only a "restored" event brings the game back;
   when none comes the last picture stays with no message. [run] Fix: a message with Restart, and one graphics step lower next time.
4. **Old tests.** `controls.mjs` fails 6 checks and `menus.mjs` 2. Most look like old expectations (five settings pages, there are
   six now; the default buttons), the D-pad / GPS one still has to be looked at. Fix: right checks first, so later steps are guarded.

## Step 2: Xbox

### In My PC (`imad-os/g`)

My PC does not know the Xbox: it is "a PC" (`js/core/backup.js` `kind()`), full screen is asked on phones only (`js/core/pwa.js`), and
nothing handles the browser's own Back.

1. Recognise the Xbox: its own kind of device (saves, "saved on", reports).
2. A first-run screen in 4 languages: press A on **Full screen**, then **hold the Menu button and choose game controls**. The order
   matters: reports say controller presses no longer count as a click afterwards. A page cannot switch the mode by itself. [web]
3. Back guard: Back opens My PC's menu instead of leaving the page. Reports differ on when B does this, so it is guarded always. [web]
4. My PC's menu is Start + Select held 1 s, and holding Menu is Edge's own switch: on the Xbox, hold **View** instead.
5. A hint when the cursor is still on while a game runs.

### In the game

1. Cursor mode: the first A press is a mouse click, which locks the pointer and switches to keyboard + mouse. [run, with a click]
   On the Xbox a click never does that.
2. Button names: A B X Y are right, but LB RB LT RT View Menu show as L R ZL ZR − + (`src/controls.js:133`). Use the printed names.
3. Vibration: there is none anywhere. Add it for shots, crashes, hits and kerbs, with a switch, where the browser offers it.
4. A **Console** preset with automatic resolution (now a level of its own: step 6). Players report WebGL crashes in Xbox Edge at high settings [web], so it starts
   in the middle and climbs only while frames are on time. An older Xbox One must land on a lighter level by itself.
5. HUD kept inside the TV's safe area.

## Step 3: animations

1. **Passers-by snap between poses.** The shader can blend two clips and the hero and officers do, but `src/world/people.js` only ever
   sets the blend to 0: walk, talk, run, jog and cower change in one frame. [code] Fix: a 0.2 s blend on every change.
2. **They turn in one frame** when they flee or change their mind (`flee()` sets the heading at once). Fix: a fast, limited turn.
3. Feet: walk speed and step length matched on every change, so nobody slides.
4. Then a filmed pass: getting in and out, falls and getting up, aiming, the arrest. Fixed where the film shows a fault.

**Done in 0.74.0.** Measured frame by frame (`tests/moves.mjs`): the biggest jump of a hand or foot in one frame when a passer-by goes
from talking to running fell from 0.69 m to 0.11 m; a foot on the ground now slides by 1-9 % of the speed (the hero jogging: about 57 %
before). Also found on film and fixed: guns went from carried to aimed in one frame; getting out of a car he was drawn one frame
standing outside, then back in his seat; at the car's door he jumped the last 25 cm and turned at once. The arrest looked at in twelve pictures (hands up, both cuffs, the search,
the police car): nothing to fix.

## Step 4: speed on the TV

1. **People's clothes baked once** into a small texture instead of worked out per pixel each frame (Plan B2 in `docs/ULTRA60.md`).
   People are 20-28 % of the frame on foot.
2. **Near walls and ground**, about half the frame: cheaper far away, full detail near. Compared by pictures, the same look.
3. **Garbage to zero in play:** `boxes`, `updateCrowd`, `carMove`, `playerCamera`, the car's `step`, `placeMarks`, `cells`,
   `socialStep`, the minimap.
4. **No hitch on first sight:** every shader variant drawn once behind the loading screen (`todo.md` item 12).

Kept: no depth pre-pass (it slowed the TV in 0.45.0).

**Done in 0.75.0, not yet measured on the TV.** On the owner's PC (Intel HD 530, the chip's own timers, the same street drawn both ways):
1920 wide 16.3 -> 13.4 ms a frame (walls 7.8 -> 4.9); 960 wide: walls 4.3 -> 3.3, the whole frame the same within this PC's
noise (12.4 -> 11.7). Measure & send draws the same street as 0.74.0 and as now, one after the other: that is the number that counts.

1. **Clothes: not baked.** Measured first: the patterns are 0.4-0.5 of the people's 3.2 ms; most of it is their triangles. So the people nearest
   keep their full shape a little less far (7 / 24 m at Short, 8 / 30 at Medium, 9 / 36 at Far; were 9 / 26, 12 / 34, 14 / 42 at a 1080p picture).
2. **Walls and ground:** the faces turned away from the camera are no longer drawn (buildings, windows, street furniture, people; not cars nor the ground; it also removed the
   neighbour's windows that showed through walls as white panels), the sun's shadow and the relief are read only where the sun reaches.
3. **Garbage:** people against cars no longer reads every car for every person (it was the largest source in a chase: about 17 % less in all);
   every parked, left and mission car has one shape in memory. Left: the car's own physics step, the crowd, `carMove` (small numbers made while
   the browser warms up, not objects).
4. **No hitch on first sight:** every shader is used once behind the loading screen (the people's first use alone took 266 ms here, in play).
   With the processor slowed six times: the longest pause while driving 129 -> 89 ms, standing 119 -> 76. The city map's land, the
   streets' paint and the shops' signs are now made in small pieces.

## Step 5: graphics

For every device, cheap enough for the TV:

1. **Side walls.** Only street-facing walls get real windows; side and back walls keep flat painted ones even at arm's length
   (`src/world/facade.js:127`). Side walls seen from a street get frames, sills and shutters when near.
2. Shop shutters: the plain brown slabs get slats, a frame, a handle and wear.
3. The dotted light lines on building corners (gaps between wall pieces) closed.
4. The shore: a sand / wet edge and foam instead of grass cut straight into flat water.

**Done in 0.76.0**, on every graphics level:

1. Side and back walls have recessed windows with frames, bars, a sill, curtains, open and closed shutters, small bathroom windows and
   blank bays, drawn per pixel on one flat wall (no extra triangles); far fronts get the same with shops at the ground floor. Too small to
   see, they fade to the wall's mean colour instead of flickering.
2. Shutters in slats with a roller box, a bottom rail and a lock, in seven colours, down to the pavement; front doors with two panelled
   leaves, a frame, a light above and a handle; goods on shelves behind the shop windows.
3. The dotted lines on the corners are closed: walls end exactly at the corner, with a 1 cm strip over the joint.
4. The beaches run down into the sea (`src/world/shore.js`, worked out while a tile loads, no city data changed): wet sand, waves that run
   up and break in foam, foam at the foot of quays, rocks where a lawn ends at the water. He wades to his waist, then swims. Steps between two
   pieces of ground had no upright face all over the city (one looked in under the pavement): closed, about 64 faces a tile.

Measured on the owner's PC (Intel HD 530), old and new build in turn at the same places: the same within 3 % at 1920 wide
(10.64 -> 10.61, 10.30 -> 9.95, 8.12 -> 8.27, 10.91 -> 11.00 ms), triangles + 2 to 6 %. Not measured on the TV yet.

The costly effects (smooth edges, contact shadows, glow, far shadows) moved to step 6: they are built for Console first, and Ultra
gets those a strong PC holds.

## Step 6: the "Console" graphics level (owner, 2026-12-22)

Owner: "we need one more graphics preset, 'console', tweaked for my Xbox One X to use its full potential ... do what it needs to
make it look like Xbox games". A fourth level above Ultra; Light, Detailed and Ultra stay as they are.

**First, what the console really gives.** A web page in Edge does not get the whole machine, and how much it gets is not known
here. So before anything is built, a short bench in the game (Settings > Measure and send, run by the owner on the Xbox One X)
times the chip at 1080p, 1440p and 4K, each effect below on its own, and the memory it can use before Edge gives up. The budget
of the level is set from those numbers, not from the console's data sheet.

**The bench (0.77.0):** Measure and send on the Xbox (6 runs, then the bench) or on a strong PC. The owner's PC (Intel HD 530), ms of the chip,
the same street in Ultra's detail:

| | street | contact shadows | reflections | glow | light shafts | edges over time | last pass | edges x4 | pictures' memory |
|---|---|---|---|---|---|---|---|---|---|
| 1920 x 1080 | 12.7 | 5.0 | 4.1 | 2.6 | 3.0 | 4.2 | 2.6 | +15.8 | 66 MB (x4: 161) |
| 2560 x 1440 | 14.5 | 9.5 | 9.9 | 4.9 | 7.6 | 6.8 | 3.6 | +30.1 | 117 MB (286) |
| 3840 x 2160 | 24.7 | 25.3 | 34.1 | 10.2 | 31.4 | 15.3 | 8.2 | +58.2 | 264 MB (644) |

Full detail 1.6 x further: +3.5 ms (449k triangles instead of 274k), 2.4 x: +7 ms (592k). One whole redraw of the sun's shadow at 2048: 1.5 ms, 4096: 5 ms.

**What it adds**, in this order, each measured and kept only if it fits:

1. **Sharper picture**: 1440p, 4K if the bench allows it, automatic below that so that frames stay on time.
2. **Smooth edges** (there is no anti-aliasing at all today).
3. **Light and shadow**: sun shadows in rings to about 400 m (128 m today), sharper near him; soft contact shadows in corners, under
   cars and people; street lamps and headlights that light walls, ground and people at night.
4. **Glow and colour**: bloom on lights, signs and the sun, a film-like exposure and colour grade by hour and weather, light haze
   with distance.
5. **Reflections**: wet streets, shop windows, car paint and the sea reflect what is on screen.
6. **More life**: more people and cars, full detail kept further, the far city with real windows instead of flat ones, denser
   trees and street things.
7. **Better close-ups**: finer textures on walls, ground, clothes and faces where memory allows, depth of field in cutscenes,
   motion blur at speed (with a switch).

**Rules.** 60 frames a second is the target, with a "30, best picture" choice as console games have. When frames run late the
picture size falls first, then the effects in reverse order, and never below Ultra's look. If the chip is lost (players report
crashes in Edge at high settings) the next start is one level lower (0.72.0 does this already). Offered on the Xbox and on strong
PCs, never on the TV or a phone, and it must cost those devices nothing: no extra download, no extra shader compiled. The name in
the four languages, the player's guide updated.

**Done when:** pictures of the same places at Ultra and Console side by side, and a "Measure and send" from the Xbox One X with
under 2 % late frames and no crash in an hour of play.

**Built (0.78.0).** The fourth preset, on an Xbox and on a PC My PC rates 'high'; `src/engine/post.js` (the picture's passes), `src/engine/conlevel.js`
(its size by itself), "The Console level" in main.js.

| Asked for | Now |
|---|---|
| Sharper picture | 1080p at the start, 720p to 1440p by itself, 4K where the bench holds it or by his own choice |
| Smooth edges | four samples a pixel where there is time |
| Light and shadow | a second sun shadow 480 m wide, a sharper near one (4096), moving shadows of people and cars, contact shadows, lamps and headlights that light everything |
| Glow and colour | glow, light shafts, film curve, a colour for each hour, clearer air |
| Reflections | wet streets and the sea. **Not yet:** shop windows and car paint (they keep the sky's reflection) |
| More life | further detail, view and people's close shapes, fuller trees. **Not yet:** real windows on the far city, more people than Ultra |
| Close-ups | soft background in cutscenes, motion blur with a switch. **Not yet:** finer textures |

What is "not yet" costs time on the chip, so it waits for the numbers of the real Xbox. On the owner's PC (Intel HD 530, far slower than the console's
chip) the level holds about 21 to 28 frames a second at 720p to 1080p: it runs there, it is not meant for it. Nothing here has been seen on an Xbox.
The other levels cost what they did in 0.77.0 (that PC, five places: Ultra at 1920 within 3 %; Detailed at 960 within what 0.77.0 differs from itself).

## Step 7: proof on the real devices

"Measure and send" on the TV and on the Xbox after steps 2, 4, 5 and 6, and the player's guide updated.
**Done when:** the TV holds a steady 30 at Detailed with under 2 % late frames, the Xbox a steady 60 on Console, and no crash in an
hour of play on either.

## Steps 8 and 9: Tangier like the real one (owner, 2026-12-22)

Owner: "check street pictures from Google Street or a similar service and make the Tangier city similar to real life, very similar:
if I just drive in a place I should recognise it", in two steps: the popular places first, then the rest. **Only the Tangier map**; the
towns stay as they are.

**Where the game stands.** The streets, squares, parks and coast are real (OpenStreetMap). **The buildings are not**: they are made up
per block from the look of the district (0.9.0: 3 to 5 photos for each of 9 areas). So the street under him is right and the walls
beside it are not. The city's builder draws no mosque.

**Pictures.** Google Street View is not copied, traced or used as textures: its terms forbid it, and the project has kept to that since
0.58.0. Used instead:

- Mapillary: street photos, used in 0.9.0. Needs its access token, which was kept in the cloud environment, not on this PC.
- Wikimedia Commons (landmarks) and Panoramax. How much of Tangier each one covers is to be counted first.
- The owner's own photos, for places the others miss. The owner knows the city, so their eye is the last check of every place.

Photos are looked at to build from. None goes into the game unless its licence allows it, and then with its credit.

**Buildings.** Real outlines from Microsoft's open building footprints (`tools/footprints.mjs`, already used for Sidi Kacem) and
OpenStreetMap's buildings with their floors. To check first: how well they separate houses in the medina, where roofs touch.

**Rules for both steps.**

- The TV's budget stays (about 140k triangles a frame at 30), and the app stays under 3800 files (2341 today): new models are packed.
- Real buildings move walls, so doors, shops, safehouses, missions, car parks, parked cars and GPS targets are checked again after
  every area. Old saves must still load, with nobody inside a wall.
- Streets keep their order and ids (`data/city/edges-ref.json`).
- Places of worship are shown with respect and are never battlegrounds. No real person, face or number plate.
- **Real names** (owner, 2026-12-22: "Use real names"): the famous cafes, hotels, cinemas and other well-known businesses of Tangier
  carry their real names on their signs, in French and Arabic as they are written there. Each name is checked against photos or
  OpenStreetMap, never written from memory. Lettering and signs are drawn by us, no logo file is copied.
  Proposed limits, following the rule that no real organisation is depicted in the crime story: a place with a real name is never a
  gang's, a crime front, a robbery target or a business he can buy; those, and the ordinary small shops, keep invented names. The
  README's line on fictional names changes with the first release that has them.

## Step 8: the popular places

1. **Count what exists** (done 2026-12-22, table at the end of this step): photos and outlines per area, with a map of the gaps, so that the owner knows which photos would help.
2. **One place as a trial**: the Grand Socco. Finished completely, then shown beside real photos. The others start when the owner says
   it is right. (Built 2026-12-22, 0.79.0, "Item 2, the result" below; **approved by the owner 2026-12-23**: "Ok go for the rest".)
3. **The places**, one release per group (a first list, the owner adds or removes):
   - Centre: Place de France, Boulevard Pasteur, the terrace with the cannons (Sour Al Maagazine), Boulevard Mohammed V, Place des Nations.
   - Grand Socco: the square, Sidi Bou Abid mosque, the cinema, the Mendoubia gardens, St Andrew's church.
   - Medina and Kasbah: Petit Socco, Rue Siaghine, the walls and gates, Borj al-Hajoui, the Kasbah square.
   - Seafront: the port, the marina, the Corniche, the town beach, the railway station and its towers.
   - Marchan and Iberia: the cliff cafe and its terraces, Place du Koweit and Mohammed V mosque, the cathedral.
   - Malabata and Villa Harris, Casabarata market, Bni Makada, the Grand Stade, the way in by Route de Rabat.
   - Cap Spartel, the Caves of Hercules, Achakar and Parc Perdicaris: first check whether today's map reaches them.
4. **What each place gets**: its landmarks as their own models; the buildings around it one by one (outline, floors, colour, balconies,
   arcades, ground floor); the ground, trees, lamps, walls, steps and signs that people know it by; the view from it (sea, port, hills).

**Done when:** for every place, a picture of the game from the same spot as a real photo, side by side; the owner drives through with the
street names and the map hidden and recognises it; "Measure and send" on the TV shows no more late frames than before.

### Item 1, the result (2026-12-22)

`tools/tangier-data.mjs` asks the open sources (GitHub job "The real Tangier"), `tools/tangier-gaps.mjs` counts per place:

- **Outlines: enough almost everywhere.** 9,671 from OpenStreetMap (named, only 203 with floors) + 65,547 from Microsoft (traced from
  satellite pictures, no name, no floors). OpenStreetMap alone has 3 to 10 % of the medina's ground; with Microsoft 59 to 75 %, but still
  only 9 % round Borj al-Hajoui.
- **Photos: the gap.** 515 on Wikimedia Commons in the whole city, most in the medina and at Cap Spartel; Panoramax has 3. **None or
  almost none**: Cafe Hafa, Malabata, Casabarata, Bni Makada, Route de Rabat, Gran Teatro Cervantes, the Corniche, the Grand Stade,
  Boulevard Pasteur, the Marchan, Parc Perdicaris. There the owner's own photos, or a Mapillary key (repository secret `MAPILLARY_TOKEN`,
  then the job by hand with parts `photos` and fresh `1`), decide how close it gets.
- **Not in the game's map**: Cap Spartel, the Caves of Hercules and Achakar, Parc Perdicaris (2 to 7 km west of its edge) and the Grand
  Stade (230 m east of the south-west part). Each needs new land first.
- "Same ground" = of the ground the game builds on, how much has a real building too: 0 to 57 % today, 46 % at the Grand Socco.

| Place | In the game's map | Real outlines (OSM / Microsoft) | With floors | Ground built: real / game | Same ground | Commons photos (since 2015) | Named places |
|---|---|---|---|---|---|---|---|
| **Grand Socco (the trial)** | | | | | | | |
| The square and Bab Al Fahs | yes | 20 / 7 | 0 | 45 % / 36 % | 46 % | 14 (9) | 15 |
| Sidi Bou Abid mosque and St Andrew's church | yes | 6 / 8 | 0 | 30 % / 24 % | 37 % | 5 (5) | 15 |
| Mendoubia gardens | yes | 28 / 6 | 0 | 26 % / 23 % | 48 % | 13 (11) | 14 |
| **Centre** | | | | | | | |
| Place de France | yes | 13 / 7 | 0 | 44 % / 32 % | 43 % | 3 (1) | 10 |
| Terrace with the cannons | yes | 12 / 2 | 0 | 44 % / 35 % | 56 % | 10 (7) | 9 |
| Boulevard Pasteur | yes | 17 / 27 | 0 | 65 % / 50 % | 57 % | 2 (2) | 27 |
| Boulevard Mohammed V | yes | 36 / 30 | 3 | 55 % / 45 % | 47 % | 4 (4) | 28 |
| Gran Teatro Cervantes | yes | 10 / 10 | 0 | 36 % / 31 % | 34 % | 1 (1) | 4 |
| **Medina and Kasbah** | | | | | | | |
| Petit Socco and Rue Siaghine | yes | 26 / 17 | 0 | 59 % / 66 % | 52 % | 27 (22) | 24 |
| Borj al-Hajoui, Grand Mosque | yes | 4 / 14 | 0 | 9 % / 55 % | 9 % | 9 (7) | 15 |
| The Kasbah square and its gates | yes | 12 / 6 | 1 | 75 % / 48 % | 53 % | 56 (53) | 28 |
| **Seafront** | | | | | | | |
| The port and the old marina | yes | 1 / 1 | 0 | 0 % / 1 % | 0 % | 7 (5) | 0 |
| Marina Bay, start of the Corniche | yes | 27 / 52 | 0 | 29 % / 27 % | 42 % | 7 (3) | 17 |
| Corniche and town beach | yes | 120 / 70 | 90 | 42 % / 32 % | 40 % | 1 (1) | 64 |
| Railway station and its towers | yes | 14 / 27 | 0 | 36 % / 20 % | 16 % | 9 (8) | 12 |
| **Marchan and Iberia** | | | | | | | |
| Cafe Hafa and the cliff | yes | 11 / 32 | 0 | 14 % / 15 % | 17 % | 0 (0) | 4 |
| Marchan square and avenue | yes | 26 / 72 | 0 | 28 % / 24 % | 29 % | 2 (2) | 6 |
| Place du Koweit, Mohammed V mosque, the cathedral | yes | 17 / 37 | 0 | 42 % / 28 % | 31 % | 4 (4) | 20 |
| **Malabata and the big districts** | | | | | | | |
| Malabata, Villa Harris | yes | 6 / 17 | 0 | 9 % / 0 % | 0 % | 0 (0) | 4 |
| Casabarata market | yes | 4 / 85 | 0 | 51 % / 11 % | 8 % | 0 (0) | 3 |
| Bni Makada, its market | yes | 16 / 210 | 0 | 48 % / 40 % | 42 % | 0 (0) | 4 |
| Grand Stade | **no** | 1 / 18 | 0 | 17 % / 0 % | 0 % | 1 (1) | 0 |
| Route de Rabat | yes | 12 / 123 | 0 | 26 % / 30 % | 26 % | 0 (0) | 3 |
| **The cape** | | | | | | | |
| Cap Spartel lighthouse | **no** | 7 / 12 | 0 | 2 % / 0 % | 0 % | 71 (70) | 7 |
| Caves of Hercules, Achakar | **no** | 14 / 54 | 1 | 8 % / 0 % | 0 % | 12 (9) | 8 |
| Parc Perdicaris | **no** | 0 / 34 | 0 | 1 % / 0 % | 0 % | 0 (0) | 0 |

### Item 2, the result (2026-12-22, 0.79.0): the Grand Socco

How a place is made, for the next ones:

- **`tools/lib/real-places.mjs`** says what a place is: its region, what is cleared, the cobbled parts, its landmarks (by points) and its real houses (by
  their number in the open data) with floors, wall and shutter colours, kind of ground floor, windows and roof edge, read off photos.
- **`node tools/build-city.mjs --places --workers 3`** builds only the tiles that touch a place (~30 s; `BLOCKS=<file>` keeps the cut blocks between runs), then
  `node tools/build-pvs.mjs` (what is seen from where; ~4 min on his PC).
- **`src/world/realfront.js`** draws a real house, **`src/world/landmarks.js`** the landmarks and what stands on the square, **`src/world/sheets.js`** the painted panels
  and signs: one picture of 1024 x 1024 for the whole place, painted by code when he comes near, one draw.
- **Traffic**: the map calls the streets round the square small ones, so no car had ever driven there. `lively()` in `landmarks.js` names the streets that are busy in real life.
- Test: `tests/grand-socco.mjs` (solid, nothing in a street, through the gate, traffic, pictures).

Not like the real one yet: the arch of Bab Al Fahs is wider (the game's street passes under it), the mosaics and carvings are simplified, the market
inside the block south of the mosque is only its outer houses, and the side streets beyond the square keep the game's made-up houses.

### Item 3, group 1, the result (2026-12-23, 0.80.0): the centre

Place de France, the terrace with the cannons, Boulevard Pasteur, the Gran Teatro Cervantes, Boulevard Mohammed V, Place des Nations and the French church. New since the trial:

- **Every known outline is used**, not only the houses seen on a photo: `auto: true` takes OpenStreetMap's other outlines, then Microsoft's where OpenStreetMap has none; the made-up
  houses fill what is left. `fill` says what such a house may look like (`fillLook`: floors by the street and its size, colours, windows, by its number).
- A place says which ground is paved, lawn, level or free of trees (`paved`, `lawns`, `level`, `bare`); its open ground (`clear`) is cut out of every house nobody chose.
- One file per place in **`src/world/places/`** (landmarks, signs, things), shared pieces in **`src/world/placekit.js`** (walls, windows, cannon, ficus, cypress, bushes, two kinds of lamp).
- For all streets of the city: shop windows of four kinds (goods, clothes, cafe, office), iron bars on ground-floor windows of the simple houses, darker brown shutters far away.
- The builder: `LOTS=<file>` keeps the blocks no place stands in: 71 s -> 11 s for a second build.
- Triangles there, looking round at 7 spots, 0.79.0 -> now: Detailed 149k -> 135k on average, 203k -> 195k at most; Light 55k -> 54k and 70k -> 71k.
- Test: `tests/real-places.mjs` (`GROUP=centre`): landmarks solid, nothing in a street or in a house, the game's places free, traffic, triangles, pictures.

Not like the real one yet: the statues and carvings are simplified, Cervantes stands without its restored inside, parked cars and people are the game's, the houses on the side streets
have the right ground but only likely floors and colours.

### Item 3, group 2, the result (0.81.0): the medina and the Kasbah

The ramparts with eight gates, the Kasbah square with the palace, the museum, the octagonal minaret and Château York, Place du Tabor, the Petit Socco and Rue Siaghine, Rue de la
Marine with the Grand Mosque, the Spanish church's bell tower, Palais Zahia, the Hôtel Continental over the port. New since the centre:

- **`keep: true`**: in the old town the made-up houses stay (the open data has hardly an outline there) and are cut to the room the real ones, the squares and the walls leave;
  the centre's way (everything known, the rest filled) would have emptied it.
- **The walls are lines** (`src/world/places/ramparts-line.js`: 19 stretches, 8 gates, read by the builder and by the game). They are solid: their lots are made when the tiles load.
- **The builder writes a block's houses in the blocks' order**, so two builds give the same files byte for byte (before, the order in which the workers ended decided).
- A second build with `LOTS=<file>` 105 s -> 17 s: the medina's own blocks are kept too, and a house is cut only against the block it stands in.
- Triangles there, looking round at 9 spots, 0.80.0 -> now: Detailed 124k -> 122k on average, 191k -> 173k at most; Light 47k -> 50k and 67k -> 72k.
- Test: `tests/real-places.mjs` (`GROUP=medina`): as for the centre, and no wall or gate pier stands in a lane.

Not like the real one yet: the carvings and tiles are simplified, the houses in the lanes behind the squares are the game's, and the mosques are only seen from outside.

### Item 3, groups 3, 4 and 5, the result (0.82.0): the seafront, the Marchan, Iberia, Malabata, Casabarata, Bni Makada

- **The seafront**: the railway station with its glass hall and the towers round it, the port with its mosque, terminal and fishing boats, the marina (Tanja Marina Bay) with its broad steps and
  279 moored boats, the Corniche with its hotels, palms and promenade.
- **The Marchan**: Café Hafa with its little door, its stairs and seven terraces down the cliff; the Mendoub's white palace; the palace of pale stone in its garden.
- **Iberia**: Place du Koweït, the Mohammed V mosque with its great minaret and stone gate, the cathedral with its fluted tower and dark spire.
- **Malabata**: Villa Harris in its park, the hotels by the beach. **Casabarata**: the market's 166 rows of stalls (3.7 km of them, as on the map) with sheets over the lanes, its arcades, the
  Tariq Ibn Ziad mosque. **Bni Makada**: the market hall and its avenue. **The Rabat road**: the big shops round the roundabout.
- **Streets that stopped short.** 80 crossings of the map had two junctions 4 to 20 m apart with nothing between them: a car that came there could go nowhere, and the traffic queued behind it
  (found by the traffic test at the port's gate). The builder closes them now (`tools/lib/links.mjs`), and a test looks for new ones (`tests/dead-ends.mjs`): 85 such ends before, 8 now (at the map's edge, or a turn no car can take).
- **One mosque and one minaret for any place** (`src/world/places/mosques.js`, landmarks 75 and 76): step 9 uses them for every mosque of the map.
- **Hillsides are slopes** in a place with `hills: true` (the Marchan's cliff): between streets of different heights the ground was the nearest street's height, so it broke into a
  cliff in the middle. A house on a slope shows its lower floors' windows on the downhill side (it stood on a tall blank wall).
- **A harbour's yards** are worn asphalt (`aprons`, ground kind 14). A house with no street near still gets one front with a door and windows.
- **`slopes` and `ramps`** lay ground the old height data has wrong: the quays (it had them from 4 m under the sea to 20 m over it), the avenue over the beach (a hill of hotel roofs), the
  steps of the marina and the café's terraces.
- **The boats** come from the real piers: `tools/marina-boats.mjs` lays them along the pontoons of the map and writes `src/world/places/marina-boats.js`. No name and no company on any of them.
- **Curtain glass** is drawn per pixel (`shaders.js`): the station's hall and the towers' walls cost two triangles a side.
- Triangles there, looking round at the test's spots: Detailed 94k on average (from 61k by the Rabat road to 137k at Bni Makada; the most in one view 159k, on the marina's promenade), Light 47k.
- Test: `tests/real-places.mjs` (`GROUP=gare|port|marina|marchan|iberia|malabata|casabarata|makada|rabat`).
- **The clubs, cafés, halls and shops stay where they are** (`src/sim/spots.js`): they were spread again at every start by the size of the map's files, so this new map alone would have moved 28 of 115,
  and step 9 62 of them, a café he owns by kilometres. Only two moved: a café whose house is gone, and the fight hall Le Hangar, now on the port road (its old wall stood 77 m away).
  Test: `tests/spots-fixed.mjs`.
- **The missions on the new map** (`tests/mission-spots.mjs`): six missions of Act 2 had their marker inside a house, 5.4 m from where one can stand, and could not be started, on foot or in a car, since Act 2 came out in 0.17.0 (the story stopped at mission 21): it is
  in front of the café now. In "Blind the Coast Guard" the port's new quay lies where the beach was: he swims to the quay. A boat's stop in mission 19 was on the new quay: out on the water now.
- The GPS line across the whole city stopped at 512 points, 1.3 km short of the place in mission 16, and a mission's clock was worked out from that shorter way: 2048 now.

Not like the real one yet: the hotels between the known ones have the look of their street, not their own; the Marshan palace's front is worked out from two photos; there is hardly a free photo of
Malabata, Casabarata and Bni Makada, so their houses have the right outlines but the look of the district. The Grand Stade stood outside the game's land: group 6, below.

## Step 9: the rest of Tangier

1. Real outlines and floors for the whole city in place of the made-up buildings.
2. Every district looked at again in photos, main avenues along their whole length and a sample of its small streets: colours, floors,
   balconies, ground floors, garage doors, walls, trees, pavements, empty plots.
3. Its smaller landmarks: mosques, markets, schools, hospitals, stations, roundabouts and their monuments.
4. Main avenues: real number of lanes, middle strip, trees and lamps, so that they read as themselves at driving speed.

One release per group of districts. Built by rules from the data, not by hand like step 8.

**Done when:** the owner is put down in 20 places picked at random, names hidden, and knows the district in at least 16; every mission and
place still works; the TV is no slower than after step 8.

### Step 9, the result (0.83.0)

- **Every ground plan the open maps know is in the game**: 57,000 outlines of OpenStreetMap and Microsoft's open footprints carry 72,675 of the city's 115,701 houses, each with the colours, windows,
  shutters, roof and floors of its district (OpenStreetMap's own number of floors where it has one). The other 43,000 are made up as before: nothing is known there. No house stands twice in one place any
  more, none in a street, none on a roundabout's island (`tests/city-houses.mjs`).
- **Groups of houses are houses again**: seen from the air, a whole row built wall to wall is one outline (in the popular quarters more than half of the ground built on). Such an outline is cut into its
  houses, as wide as houses are in that quarter, each with its own colour and height (`tools/lib/parcels.mjs`; the group's outline is real, the walls between its houses are ours): the first try drew them as one building 90 m long in one colour. Halls and sheds stay whole.
- **Every mosque of the map** (135) with its minaret, plain and white, in the corner of its two longest sides.
- **Real shop names**: 960 cafés, bakeries, pharmacies, banks and shops of OpenStreetMap on the street front they belong to, in both scripts as on the map, on a sign drawn by us (no logo). A house
  with a known shop gets a shop's ground floor. A name with no street front near it (a school in its yard) is left out.
- **The avenues' middle strips** are planted, inside their kerbstones, with their trees or palms.
- **The roofs lie in the sun**: terraces in whitewash, bare cement, red tiles. Every roof near him had been black since 0.1.0: the sun's shadow map draws the simple houses, whose roof lies a metre
  higher, at the parapet's top, so each roof stood in its own shadow.
- **Hillsides are slopes everywhere**, not cliffs between two streets.
- Test: `GROUP=avenues node tests/real-places.mjs` (a spot on each of 18 avenues).
- Triangles, looking round on 15 avenues: Detailed 131k on average (the most in one view 193k), Light 58k (0.82.0 at the same spots: Detailed 132k, the most 216k). The first build was 13k over that, all of it in the far city: the real houses stand apart, so a block gave three far
  shapes instead of one; gaps up to 10 m are closed there now (`CLOSE`). The city's files: 26 MB.
- **A long building stays in the picture** while a part of it is in sight (a chunk's `vr`, `wide`): it was dropped as soon as the 80 m round its middle were out.

Not like the real one yet: the colours of a house nobody has a photo of are its district's, not its own. (The middle of the roundabouts: 0.85.0, "The gaps closed".)

### Step 8, group 6, the result (0.84.0): the Atlantic side and the Grand Stade

The map reaches 4 km further west, to the Atlantic, and round the stadium (123,550 houses now, 78,001 of them on real outlines).

- **Cap Spartel**: the lighthouse with its square ochre tower inside its white walls, the gate, the paved court between the trees, the viewpoint over the Strait.
- **The Caves of Hercules**: he walks in past the brick piers, down the hall with its scalloped walls, to the opening on the Atlantic in the shape of Africa; outside, the cafés' terraces with their
  straw parasols.
- **Achakar beach** below the road, with the camels that wait beside it.
- **Parc Perdicaris**: the white villa on its forecourt over the Strait, in the woods.
- **The Grand Stade** as it is since 2025: the white folded panels, the roof, two tiers of seats, the pitch.
- **The open country** between them: the hills' real heights, woods of stone pines and eucalyptus, scrub, olive and straw-coloured ground, cliffs of rock at the sea, banks above the beaches. Only
  houses of the open maps stand there; few people and few cars.
- Console: dry sand no longer mirrors like water (every beach).
- Low ground (the cave's hall, a beach under its road): the cameras, cars, thrown bodies and fires took the height of the nearest street, 6 to 14 m overhead. They take the ground as drawn now.
- Tests: `GROUP=spartel|caves|achakar|perdicaris|stade node tests/real-places.mjs`, `tests/low-ground.mjs`.
- Triangles, looking round in these places: Detailed 58k on average (the most in one view 106k), Light 33k. The city's files: 35 MB; the app 3,122 files.

Not like the real one yet: the inside of the lighthouse and of the villa are shut; the houses round the caves have their real outlines but
the look of the district.

### The gaps closed (0.85.0)

What was left open after step 9 and group 6 (owner 2026-12-24: "Start the list"):

- **Cars on Rue Portugal and Rue de la Kasbah.** The traffic goes from street end to street end, and these two meet others in their middle. `src/world/streets.js` cuts a street where a busy small one runs
  into it, joins the ends, and shuts every end that leads nowhere, so no car turns into a street it cannot leave. Test: `tests/lead-on.mjs`.
- **The roundabouts have islands**: one lawn inside the kerb, flower beds in patterns, palms. Ain Ktiouet on Place Oued El Makhazine with its floor of coloured tiles and its blue benches, the long fountain by the
  Avenue Mohammed V, the small one on Place de France. The open map gives where they stand and their size; the bowls and the patterns are ours. Test: `tests/isles.mjs`.
- **The second hall of the Caves of Hercules**, through a low doorway in the first one's wall, with millstones cut out of the rock. Its first hall was open on one side since 0.84.0: the map's coastline runs through it,
  and there was no floor and no solid wall beyond that line. From the terrace over them the halls are natural rock, not pits. Test: `tests/cave-floor.mjs`.
- **The hillside under the Marchan** is green, with scrub and pines (it was bare).
- **La Corniche's west part and the avenue past Malabata** lay at the sea's own height in the height data (0.9 m under it at one point): raised to 2 m over it, eased in over 60 m.
- **The police come on foot where cars cannot go**: half of the city's streets lie over 75 m from a street the police drive on, and nobody ever got out there. They stop where they pass nearest (up to 150 m) and run the rest
  along the streets. Found by the old test `wanted`.
- **No stop at the first walking route**: the map of all the ways on foot is made behind the loading screen (a third of a second on a PC; not measured on the TV).
- **Builder**: `--box "x0,z0,x1,z1;..."` builds only the tiles that touch these boxes, for a trial in a copy of the city (`CITY=<folder>`).

### His first run on the real Xbox (2026-12-25), and 0.87.1

60 frames a second on Ultra. Three things were wrong: no Full screen button, no Console level, and the controls felt late.

- **Edge on his console does not say it is an Xbox** (neither its name nor `gamepadInputEmulation`; it counted as a PC). My PC build 222 shows Full screen in every such Edge, asks once "Is this an Xbox?" and keeps the answer on the device
  (Control Panel > Gaming changes it); the game hears it as `device.kind`. The Console level is offered on every PC too, so it no longer hangs on the name.
- **The delay**: the part the game and My PC made themselves is measured and mostly gone; what is left is the browser's and the TV's (DESIGN.md 10c, `tests/latency.mjs`). Not measured on the console itself: only he can feel it there.

**Order.** Step 5 (side walls, shutters, corners, shore) comes before step 8: its pieces are what the real buildings are made of.
"Measure and send" (step 7) is run again after steps 8 and 9.
