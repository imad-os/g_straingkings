# The phone (owner request 2026-12-01)

The owner's spec: a complete, GTA 6-inspired smartphone where every app works with the game's real systems (no mock-up).
Split on the owner's word into two steps:

- **Step 1: what the game already has.** The phone itself and the apps that only need to *show and use* systems
  that already exist (the street graph and its A* route, the minimap and city map, the missions and their people, the police AI
  and its events, money, shops, businesses, the export list, the vehicles' data). No new world systems, no new assets.
- **Step 2: the big things.** New systems the game does not have yet (vehicle theft removed by the owner): a bank account apart
  from cash, ATMs in the world, pictures (camera, gallery, photos in posts and messages), recorded voices and ringtones,
  footpaths off the streets.

Status keys: `todo` · `wip` · `done (version)` · `step 2` (moved there, with the reason).

The owner's sections 8-10 came on 2026-12-01 (camera and gallery, more apps, the technical rules): added below.
**Order of work (owner):** GPS, WAiNK and the Cop Scanner first (vehicle theft later removed by the owner); then messages, banking, the social feed and
the other apps. Each stage is tested in the browser before the next.

---

## What exists to build on (inspected 2026-12-01)

| Need | Already in the game | File |
|---|---|---|
| Routes | A* on the street graph, `findRoute(ax, az, bx, bz, out, max, oneWay)`, typed arrays (no garbage); one-way streets kept when driving | `src/sim/route.js` |
| Route on screen | the deep-emerald GPS line on the minimap, the city map and the Missions screen (`strokeRoute`); recomputed every few seconds for the mission marker (`mission.route`, `mission.rn`, `story.routeT`) | `src/ui/gps.js`, `src/ui/play.js`, `src/ui/bigmap.js`, `src/sim/missions.js` |
| A marker in the world | the mission goal marker (`fx.goal`) | `src/world/fx.js` |
| Places | 24 "Go to" places, shops / safehouses / gun dealer / respray (`SHOPS`), businesses (`BIZ`), side jobs, street and area names (`streetAt`, `placeLabel`, Arabic names) | `src/ui/menu.js`, `src/sim/shops.js`, `src/sim/jobs.js`, `src/world/world.js` |
| Missions and their people | Act 1's 16 missions, briefings in 4 languages, the story's people (`actor`, `looks`), states, rewards; Pause menu > Missions | `src/sim/missions.js`, `assets/missions/act1*.json` |
| Police AI events | crimes queued by type (`CRIMES`, `crime()`), stars, the search timer (`heat.left`, `SEARCH`), cars and their roles, units (police / intervention / army), roadblocks, the helicopter, losing them | `src/sim/police.js`, `src/sim/agents.js`, `src/sim/heli.js` |
| Money | one balance, `game.money` (cash); earned by jobs, car sales, the ring, takings; spent in shops | `src/sim/jobs.js`, `src/sim/shops.js` |
| Vehicles' data | 10 styles with sizes and mass (`STYLES`, `MASS`), the handling numbers (`vehicle.js`), condition (`drive.hp`, shells' `hp`), paints, the export list's prices (`BASE`) | `src/world/car.js`, `src/sim/vehicle.js`, `src/sim/drive.js`, `src/sim/jobs.js` |
| Menus | the AAA menu system (cards, lists that scroll by whole rows, the accent colour, remote + controller + keyboard), Settings, toasts | `src/ui/menu.js`, `src/ui/theme.js` |
| Clock, weather | the game clock (`clock.js`), the weather set | `src/sim/clock.js`, `src/world/rain.js` |
| Saves | `MyPC.save` (64 KB in all: the phone keeps short lists only) | `src/sim/save.js` |

Rules that shape the phone (CLAUDE.md, DESIGN.md):
- **Strings** in en / fr / es / ar.
- **Every screen** works with the TV remote alone (A = OK, B = Back).
- **Zero allocation** per frame.
- **No generated audio** (owner rule 2026-11-28): ringtones, notification sounds and police radio voices must be recordings
  (CC0 or the owner's own). Until then the phone is silent, with text captions.
- **Performance first:** the phone is HTML over the canvas, `display: none` when closed, like the menu. Nothing is drawn per
  frame while it is shut.

---

## Step 1: the phone with what exists

### 1. The phone itself: `done (0.10.0)`
- The phone on screen:
  - A premium phone at the bottom right, sliding up and down (CSS transforms only).
  - App transitions: zoom from the icon, back with B.
  - Home screen: app icons, the game clock, the weather, the signal, the battery, notification badges.
  - Two widgets: the GPS destination and the stars / search.
  - The same look across all apps, in the HUD's accent colour (`--acc`).
- **Opening it:**
  - On foot and at the wheel, on a free D-pad direction:
    - on foot ◀ (free since 0.9.1);
    - at the wheel, Settings > Controls decides (the D-pad is full there), and the remote's channel / colour key.
  - Rebindable in Settings > Controls (`FOOT` / `DRIVE` action `phone`).
- **Navigation:**
  - D-pad / left stick move between icons and rows, A opens, B goes back / closes.
  - Keyboard arrows + Enter / Esc, and the mouse.
- **Settings > Phone:**
  - "Keep the game running while using the phone": on = the world goes on and he can still walk / drive slowly; off = the
    world holds still, like the menu.
  - Phone size.
- **Notifications:**
  - A slim card sliding in at the top of the HUD (also with the phone shut).
  - A badge on the app's icon.
  - A list on the home screen.
- **Incoming calls:**
  - From the story's people (Step 1: the text of the call, captioned, answer / decline).
  - Missed calls kept in WhatUp.
  - Voices and ringtone: Step 2.

### 2. GPS and navigation (Step 1 part): `done (0.10.0)`
- **Destinations:** any place the player has discovered:
  - the "Go to" places;
  - shops, safehouses, the gun dealer, resprays, businesses;
  - side jobs;
  - the next mission;
  - a custom waypoint set on the city map (`bigmap`: A sets / clears it).
- **One GPS for everything:** the mission marker's route code becomes one GPS (`gps.js`: target, kind, route, recompute).
  The mission uses it too.
- **Route:**
  - The real A* route from where he is, shown on the minimap at all times, walking or driving.
  - Recomputed when he strays more than ~25 m from the line (not only every few seconds).
  - **Driving:** one-way streets kept. **Walking:** both ways allowed, plus the medina's lanes (`lane` streets, already in
    the graph), so the route is a walking route.
- **Distance left and arrival time:**
  - walking at a jog;
  - driving from each street's class.
- **Directions:**
  - an arrow at the minimap's edge when the target is off it;
  - the direction in the phone's GPS card.
- **Turn by turn:** "In 120 m turn left onto Rue de la Liberté" from the route's corners and street names (`streetAt`,
  Arabic names). A slim banner at the top while a route is on; the next turn's arrow on the minimap.
- **Manage destinations:**
  - cancel, change;
  - **saved destinations** (up to 10, in the save);
  - recent ones.
- **Nearby and search:**
  - Nearby: within 1 km, by kind.
  - Search: by name over places, streets and areas, typed with the D-pad's letter grid or `MyPC.keyboard` on the TV.
- **In the world:** the destination's marker (`fx.goal` style, a slim beam seen from afar), fading in the last 15 m.

### 3. WAiNK: vehicle scanner (Step 1 part): `done (0.10.1)`
- **Scanning:** the phone held up (aim with ZL / the remote's OK); the car in the middle of the screen within 25 m is scanned.
- **What it shows:**
  - make / model (the game's fictional names per style), category, paint;
  - condition (its real `hp`), value (from the export list's `BASE` + paint + condition);
  - resale at the export garage, and whether it is on today's export list;
  - performance bars from the real handling numbers (top speed, acceleration, handling, durability = mass and hp).
- **Security fields** (locked, alarm, tracker, the theft method): shown as "unknown" until Step 2 adds them. WAiNK never unlocks
  anything.

### 4. Cop Scanner (Step 1 part, as text): `done (0.10.1)`
- **A dispatch feed** written from the real police events, with real street names and real units:
  - each crime as it is queued (`crime()` type, where);
  - a unit sent (car / intervention van / army, its role);
  - his description (on foot / the car's style and colour);
  - pursuit updates (direction of travel by street);
  - roadblocks placed (street);
  - the helicopter up;
  - "searching" with the time left;
  - lost him.
  - No message without an event behind it.
- **Units nearby** on a small map (only what the police would say on the radio: no X-ray), and "they are searching for
  you" while the search timer runs.
- **Voices** (recorded dispatch lines): Step 2.

### 5. WhatUp: messages and contacts (Step 1 part): `done (0.10.2)`
- **Contacts:** the story's people he has met (from the missions played), the gun dealer, the garages, the club, the cafés he owns.
- **Messages from the existing missions' data:**
  - mission invitations (the briefing text);
  - "come to …" with the place as a **GPS location** (A = set as destination);
  - after a mission, the giver's line.
- **NPCs start conversations on real events:**
  - a business's safe full;
  - a new car on the export list;
  - the ring's next fighter;
  - stars lost.
- **Replies:** two or three choices where the mission data allows (accept now / later).
- **Calls and missed calls** (text).
- **Saved:** the last 20 messages per contact, short.
- **Photos in messages:** Step 2.

### 6. Snapmatic: social feed (Step 1 part, text and icons): `done (0.10.2)`
- **Procedural posts from what happened** (no AI generation, a small grammar in 4 languages):
  - a chase seen on the Corniche;
  - a crash;
  - a fire;
  - the fight club's winner;
  - a new café owner;
  - the weather;
  - posts by the businesses (offers), so places and activities are discovered (A on a post = GPS there).
- **Profiles:** a dozen fictional accounts with their own voice.
- **Follow, likes and comments:** counts that grow, and comments from the same grammar.
- **Reactions** to his crimes: "someone was run over on Boulevard Pasteur", with the area, never his name.
- **Pictures in posts:** Step 2 (until then an illustrated card: the place's colour, an icon).

### 7. BuckMe: banking (Step 1 part): `done (0.10.2)`
- **Balance:** his real cash (`game.money`).
- **Transaction history:** every real change (shop, sale, pay, takings, a repair, a fine).
  - Logged where `game.money` changes: one `pay(amount, kind, where)` function replaces the scattered `game.money +=`.
  - Saved: the last 40.
- **Business takings** waiting in each safe, with GPS to it.
- **Notifications** for payments in / out.
- **Payments for services** already in the game (respray, safehouse, the gun dealer) listed as such.

---

### 8. Weather app: `done (0.10.0)`
- **Now:** the real weather state (`src/world/rain.js`: clear, cloudy, rain, sea fog, wind, with its strength); the game clock.
- **Forecast:** what the weather set will do next (its next pick and when, made ahead of time so the app is true).
- **Warnings:** rain / storm / fog notices.

### 9. Phone settings (Step 1 part): `done (0.10.0)`
- **Look:** wallpapers (drawn in CSS: gradients and shapes, no image files), the phone's size.
- **Notifications:** on / off per app; a quiet mode.
- **Keep the game running** while using the phone (on / off).
- **Ringtone and GPS voice:** Step 2 (they need recordings).

### 10. Technical rules (owner, all steps)
- Built on the game's own data: no copy of the world's, the vehicles', the people's or the police's data.
- **Event-driven:** the apps listen to events (`phone.emit(kind, data)` from police.js, shops, jobs, missions, the
  weather), keep a short cached list and repaint only when open and changed. Nothing polls per frame.
- The phone's DOM is built once; closed = `display: none`; no 3D phone model.
- Steady frame rate on the TV:
  - no per-frame work while the phone is shut, except the GPS route check, about 3 times a second;
  - no allocation per frame.
- Controller, remote, keyboard and mouse on every screen.
- Saved: the GPS (saved and recent destinations), messages, contacts, the bank log, phone settings
  (`MyPC.save('phone')`, a few KB).

## Step 2: the big things (new systems)

### 2.1 Vehicle security and theft: `removed` (owner 2026-12-01: "remove the car theft from the phone's step 2: it will make it complex")

WAiNK keeps reading what the game has (model, paint, condition, value, the export list, ratings); its "Security" row is gone.

### 2.2 GPS extras: `step 2`
- Footpaths off the streets (parks, squares, steps) for walking routes: needs a walking graph from the city builder.
- Lane guidance.

### 2.3 Sounds and voices: `step 2`
- Ringtone, message and notification sounds.
- Police dispatch voices (several lines per event kind).
- A car alarm.
- All recordings (CC0 via the Freesound key of the cloud environment, or the owner's own), credited in `assets/LICENSES/`.

### 2.4 Pictures: camera, gallery, photos and videos in posts / messages: `photos done (0.14.0)`; generated pictures, videos: `step 2`
- **The phone camera:** selfie / back camera, filters, the HUD hidden.
- **Where pictures go:** they cannot go in `MyPC.save` (64 KB). They need:
  - another store (e.g. `MyPC.drive`, section 19 of the guide);
  - or small thumbnails only.
  - **To decide with the owner.**
- **Generated pictures for posts:** rendered by the engine from the place of the event (an off-screen view, small, cached).
- **Short videos:** a few frames.
- Waiting for the owner's section 8 onwards.

### 2.6 Camera and gallery (owner section 8): `done (0.14.0)`
- **The camera:**
  - a functional phone camera from the engine: the world drawn from the phone's view;
  - selfie (him in front) and the back camera, zoom, the HUD hidden.
- **The gallery:** photos with their place and time, photos received in messages, photo collectibles and mission photos
  (optional).
- **Storage, decided (owner 2026-12-01, My PC API 28):** photos go on the USB drive through **`MyPC.files`** (the guide's section
  26: the app's own folder `MyPC/Data/strait-kings/`, seen as `/`):
  - `/photos/<n>.jpg` (the picture, ~60-120 KB at 960×540) and `/photos/<n>_t.jpg` (a thumbnail for the gallery);
  - `/photos/index.json` (place, time, the shot's street).
  - `MyPC.save` keeps only the photo count and settings.
  - **No USB drive** (`available()` false, or `nousb` / `unsupported` errors): the camera says so; a photo is kept for the
    session only.
  - **The drive pulled out:** a write fails with `nousb` and the gallery shows what it still has.
  - `MyPC.apiLevel >= 28 && MyPC.info().bridges.files` is checked first; standalone / in the browser it is unsupported.

### 2.7 RydeMe, Scooter Bros, Vehicles (owner section 9): `done (0.14.0)`
- **RydeMe:** call a petit taxi (style 9); it drives to him on the streets (the story's `npccar` driving), he gets in as a
  passenger, it drives to the destination on the GPS route; skippable (a fade, the clock moves on, he is there); the fare paid.
- **Vehicle ownership** (new: the game has no owned cars yet): his cars, registration, condition, garage storage (the
  safehouses).
- **Scooter Bros:** a courier brings one of his vehicles to where he is.
- **As built (0.14.0):** the ride is ordered in **inDrive** ("Go somewhere", to the GPS destination; `src/sim/ryde.js`), not a
  separate RydeMe app; his vehicles are in **WAiNK > My vehicles** with Scooter Bros' "Bring it here" (150 DH;
  `src/sim/garage.js`); a vehicle is stored by driving it to the door of a safehouse he owns.

### 2.5 BuckMe extras: `step 2`
- **Accounts:** a checking account apart from cash, and a savings account with interest.
- **ATMs in the world:** a prop on the streets, found by the city builder.
- **Deposits / withdrawals.**
- **Cash at risk:** cash can be lost when busted / killed; the bank cannot.

---

## Log
- 2026-12-01 **0.14.4** (owner): **Music** (Apple Music's look, MyPC.music: playlists, favourite stations, play / pause, next,
  previous, shuffle, repeat; on foot too) and the phone connecting to / disconnecting from every vehicle (a sound and a line).
- 2026-12-01 **0.14.1** (owner: "easy to spot on a TV from the couch"): bigger text, accept / OK green buttons, cancel /
  decline red buttons, coloured A / B keys in the hint; the missions also in the pause menu.
- 2026-12-01 **0.14.0** (owner's Step 3): the **Camera** (back / selfie, zoom, a viewfinder, the HUD hidden) and **Photos**
  (the USB drive through `MyPC.files`, the session without one; a photo sent in WhatUp, posted on Snapmatic, the GPS to where it
  was taken), a ride as a passenger in **inDrive**, **My vehicles** in WAiNK with **Scooter Bros**; the Cop Scanner reports a
  police car on fire. The home screen's dock: Camera, Photos, WhatUp, Settings.
- 2026-12-01 **0.12.0** (owner): the gig apps **Glovo**, **inDrive**, **Ghost** (src/sim/gigs.js) and **Arcade** (two mini-games,
  src/ui/minigames.js) on the home screen (three rows of four + the dock); opened on foot the phone is seen in first person,
  in his hand, still.
- 2026-12-01 **0.10.7**: the missions' app is named **Missions** (owner: "just keep it missions"; internally `agenda`).
- 2026-12-01 **0.10.5** (owner):
  - **Agenda** = the story's missions in the phone (next, the later ones as one line, done; A puts the next one on the GPS),
    a working name: the owner chooses the final one.
  - **Fitness** = the Character screen in the phone: health, armour, level and XP, steps and km on foot / sprinting / driving
    for today and all time (`src/sim/fit.js`), the abilities.
  - The city map is reachable from Maps.
  - The pause menu keeps Resume, Phone (only without a controller: the remote alone needs a way in), Radio, Settings, Report
    a bug and Developer tools; Missions, Character, Story and City map are gone from it.
  - The home screen: two rows of four plus WhatUp and Settings in the dock.
- 2026-12-01 **0.10.4** (owner: "the phone actually held by the character while walking, like the screenshot; no tapping with
  his fingers"):
  - A 3D phone in his right hand while it is open on foot (`buildWeapon('phone')`, `KEY_PHONE`; its screen lit by the car
    shader's new part 11).
  - The pose: his walk as usual, the right arm raised by IK so the phone lies in front of his chest with the screen toward
    his eyes, and his head bowed to it (`phonePose` in `src/world/weapons.js`, a live row).
  - Raised and lowered over a quarter of a second (`phoneHold`).
  - His weapon is put away and he does not fight or aim while it is out.
  - In a car the phone stays on screen only (his hands on the wheel).
- 2026-12-01 **0.10.3** (owner):
  - The phone restyled as iOS (dark mode):
    - the navigation bar with a back link in system blue and large titles;
    - grouped inset lists with hairline separators, grey values, chevrons and switches;
    - a dock;
    - iOS banners;
    - message bubbles.
  - Section headers are no longer focus stops.
  - Calls ring on game time.
  - Not phone work, same release: the parked vehicles cut to 25 % (`PARK_KEEP`), bigger position arrows on the minimap and
    the city map, and the city map's first opening fixed (its land is built in the background).
- 2026-12-01 **0.10.2 = stage C** (Step 1 complete):
  - **WhatUp** (`src/sim/msgs.js`, written by main.js `phoneEvents`, messages as keys so they follow the language):
    - the next mission's giver sends the briefing with its place: A sets the GPS; "On my way" / "Later";
    - a mission passed: the giver's last line, and the next giver calls (18 s; answer, decline, missed call);
    - Mourad writes about new cars on the export list;
    - a business's full safe;
    - the ring's next fighter;
    - Ilyas after the police lose him.
  - **BuckMe** (`src/sim/bank.js`): every real change of `game.money`, with its reason set where the money moves (`why()`
    in jobs / shops / missions / respawn; a change without a reason is shown as "Other"); the takings waiting in his
    businesses with GPS.
  - **Snapmatic** (`src/sim/social.js`, 12 accounts):
    - posts from the police radio's events (shots, crashes, chases, the helicopter, roadblocks, quiet again);
    - the weather turning;
    - the hour at a real place;
    - his businesses and races;
    - likes grow with time, two comments each, like, the GPS to the post's place, profiles to follow (notifications for
      followed accounts).
  - **Saved** in `MyPC.save('phone')` (about 1 KB after a session; at most 12 messages a contact, 40 transactions, 25 posts).
  - Checks: `tests/phone3.mjs`. `tests/story.mjs` now waits for m4's objective a few frames after the cutscene.
- 2026-12-01 **0.10.1 = stage B**:
  - **WAiNK** (`src/sim/vehdata.js`: fictional makes and models, the category, a value; ratings from `specOf`, the numbers the
    physics drives with).
    - The vehicle picked in the middle of the screen within 40 m, in sight (`scanCar` in main.js).
    - Its own paint and condition; the export list (`exportPrice` in jobs.js).
    - The world keeps running while WAiNK is open (`phone.live`), whatever "keep running" says.
    - The remote's ◀ ▶ turn him to aim.
  - **Cop Scanner:** `src/sim/scanner.js` (`copLog`) is written by police.js at its real events:
    - crimes reported (by an officer / a caller, which crime);
    - the stars;
    - units sent (call signs Tango-10..);
    - roadblocks;
    - the helicopter;
    - "searching" after 4 s out of sight, "spotted" again after a search;
    - the search called off.

    The texts in 4 languages are written only when the app is open. Units near him are listed with their role, distance and
    direction. Notifications go out for the search, roadblocks, the helicopter and the search called off.
  - Check: `tests/phone2.mjs`.
- 2026-12-01 **0.10.0 = stage A**:
  - The phone (`src/ui/phone.js`, strings in `src/i18n-phone.js`, CSS `.ph*` in `css/game.css`).
  - The GPS (`src/sim/nav.js`).
  - Weather (`src/world/rain.js` picks the next two changes ahead: `weather.q` / `qd`) and Settings.
  - Opened with ◀ on foot / ▶ at the wheel (actions `phone`; at the wheel the GPS action was unbound to make room) or
    Pause menu > Phone.
  - The minimap and the city map draw the GPS route (`nav.hide` while a mission's own route is on).
  - The city map sets waypoints: A, ▶❚❚ on the remote, OK in pick mode.
  - A green beam in the world (`fx.navb`).
  - The turn banner at the top.
  - Saved in `MyPC.save('phone')`.
  - Check: `tests/phone.mjs`.
  - **As built:**
    - Turns are measured over 9 m in and out (the route's points are close on bends).
    - The screen's right of a way f is (-fz, fx).
    - Rerouting happens when he is 22 m further off than when the route was found.
    - Walking routes use the drivable street graph both ways: the medina's lanes are not in it yet (Step 2.2).
- 2026-12-01: plan written from the owner's spec (sections 1–7; the text stopped at 8). Waiting: sections 8+, the owner's go
  for Step 1.
