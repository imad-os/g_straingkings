# Xbox support, TV speed, animations and graphics: the plan (2026-12-22, on 0.71.0)

Status: **step 1 done (0.72.0); step 2 done (My PC builds 220 and 221, game 0.73.0), to be tried on a real Xbox; step 3 done (0.74.0); step 4 done (0.75.0), to be measured on the TV (Measure & send); step 5 next.** One release per step, each measured before and after.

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

The costly effects (smooth edges, contact shadows, glow, far shadows) moved to step 6: they are built for Console first, and Ultra
gets those a strong PC holds.

## Step 6: the "Console" graphics level (owner, 2026-12-22)

Owner: "we need one more graphics preset, 'console', tweaked for my Xbox One X to use its full potential ... do what it needs to
make it look like Xbox games". A fourth level above Ultra; Light, Detailed and Ultra stay as they are.

**First, what the console really gives.** A web page in Edge does not get the whole machine, and how much it gets is not known
here. So before anything is built, a short bench in the game (Settings > Measure and send, run by the owner on the Xbox One X)
times the chip at 1080p, 1440p and 4K, each effect below on its own, and the memory it can use before Edge gives up. The budget
of the level is set from those numbers, not from the console's data sheet.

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

## Step 7: proof on the real devices

"Measure and send" on the TV and on the Xbox after steps 2, 4, 5 and 6, and the player's guide updated.
**Done when:** the TV holds a steady 30 at Detailed with under 2 % late frames, the Xbox a steady 60 on Console, and no crash in an
hour of play on either.
