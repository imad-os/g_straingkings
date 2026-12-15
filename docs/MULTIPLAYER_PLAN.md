# Tanger City: two-player plan (co-op)

Owner's ask (2026-12-15): a very big multiplayer update so the owner can play with a friend through the My PC SDK. Two
players are teammates: both criminals (street life) or both police officers. Both can ride in one car; getting in uses the
seat nearest to where the player stands (top-right door -> that seat), so one drives and the other takes another seat.
Every player keeps their own menu, stats, bag, money, cars, phone and everything else, fully separate. Plan first, build
later, one phase at a time.

This file is the plan to follow. Each phase ends with a "Done when" list. Tick the phase off here when it ships and write
its release notes in `CLAUDE.md` / `docs/DESIGN.md` as usual. Nothing in this plan changes until the owner approves it.

---

## 1. What the My PC SDK gives us (guide section "Multiplayer: `MyPC.multiplayer`", API level 3)

**The key fact: multiplayer is two devices on the same Wi-Fi (or the same home network). It does not work over the internet
between two houses.** Connections are direct (WebRTC), with no relay.

What it does:
- `MyPC.multiplayer.host({ max })` opens a room; My PC draws the "Open a room" screen, the "<name> wants to join: Accept /
  Decline" dialog and all the errors. `join()` shows the "Join a friend" list of this game's open rooms. We build no lobby,
  no codes, no server, no Firebase (also a rule in `CLAUDE.md`).
- We get **peers**: `{ id, name, send(msg), onMessage(fn), onClose(fn), close() }`. `name` = the friend's My PC profile name.
- Messages: any JSON value, **4 KB at most**, **100 per second at most** each way, **ordered and reliable** (no lost or
  reordered packets, so a message can arrive late but is never lost). A peer silent for 5 s is closed.
- Up to 7 friends per room (we use `max: 1`).
- Works without internet too, but then the Wi-Fi needs a "room host": a phone with the My PC Android app open, or a computer
  running `node tools/lan-hub.mjs` (a TV cannot be the room host).
- Standalone (the game opened in a normal browser): the same API works between **two tabs of the same browser**. That is how
  we test without two TVs.
- When a friend asks to join, My PC pauses the host's game for the dialog (`onPause` / `onResume`).

What it does not do:
- No internet play between two homes, no matchmaking with strangers.
- No server: one of the two devices must be the **authority** (the guide says so: "the host is the authority").
- No shared save: `MyPC.save` is per My PC profile on each device.

Same TV, two controllers (split screen): the SDK does tell us which pad pressed what (`dev` = `'pad0'`..`'pad3'`), so it is
possible in theory, but the city would have to be drawn twice every frame. The owner's TV (Mali-G31, 1 GB) already works hard
for a steady 30 FPS with one view. **Not in this plan.** A cheap same-TV idea that needs no second view is in section 9.

**Chosen approach:** two devices (TV + TV, TV + phone, TV + PC: any device running My PC with the game installed), linked
with `MyPC.multiplayer`. The player who opens the room is the **host** and owns the shared world; the friend is the
**guest**. Each device keeps running its own copy of the game and its own save.

---

## 2. The big design choice: each device owns its own player

Every player already has their own device, their own My PC profile and their own `MyPC.save`. So we keep the game's
single-player state exactly as it is and let it mean **"me"** on each device:

- `game` (money, rep, counters), `arms` (weapons, ammo), `player`, `drive`, `phone`, `garage`, `shops.owned`, `clothes`,
  `career`, `focus` (level, XP), `age`, the controls (`pad`, `keys`), the menus, the HUD settings: all stay single, all stay
  local, all keep saving with `MyPC.save` on that device.
- The friend appears on my screen as a **remote player**: a person drawn from the friend's messages (position, pose, weapon,
  outfit, name tag), and nothing of the friend's state lives in my modules.

This gives the owner's "everything separate" rule for free: my menu, my stats, my bag, my money, my cars, my phone data are
never touched by the friend's game, because they are not even on the same device. It also keeps the 4,000-line `main.js`
mostly as it is, instead of turning every global into a list of players (that rewrite would touch almost every file and
break the single-player game for weeks).

What has to become shared is only **the world around the two players**, and the host decides it (section 4).

---

## 3. What lives where (mapped onto the current code)

| Thing | Where it is now | In co-op |
|---|---|---|
| Money, rep, deaths, arrests, kills | `src/sim/state.js` `game` | Per player, local. Rewards arrive as messages (section 6). |
| Weapons, ammo, armour | `src/sim/combat.js` `arms`, `player.armour` | Per player, local. Shots and hits are sent as events. |
| Position, pose, on foot / in car | `src/sim/player.js` `player`, `src/sim/drive.js` `drive` | Per player, local, sent 15 times a second. |
| Save slot | `src/sim/save.js` (`auto` / `auto_b` per career) | Per player, on their own device. Guest's save rules in section 7. |
| Phone (apps, messages, photos, settings) | `src/ui/phone.js` `phone`, `MyPC.save('phone')`, `src/sim/photos.js` | Per player, local. Calls from the boss / dispatch come from the host's world as messages. |
| Own cars, garage, parking | `src/sim/garage.js` | Per player. A car one player takes out becomes a shared car (owner = that player). |
| Businesses, shops owned | `src/sim/shops.js` | Per player, local. |
| Clothes, outfit | `src/sim/clothes.js` | Per player; the outfit is sent once at join so the friend sees it. |
| XP, level, Focus slow motion | `src/sim/focus.js` | XP per player. Slow motion off in co-op (it slows the world's clock, which is shared). |
| Police career (rank, shift, case) | `src/sim/career.js` `career`, `src/sim/cop.js` `cop` | Rank, salary, XP per player. The case and dispatch calls run in the host's world. |
| Crime story (missions) | `src/sim/missions.js` `story` | The host's mission runs; the guest helps (section 6). |
| Wanted level (stars) | `src/sim/police.js` `heat` | One team heat, owned by the host. |
| Time of day, weather, season | `src/sim/clock.js`, rain | Host's, sent every few seconds. |
| Town / map | `src/sim/region.js` `region`, `switchRegion()` in `main.js` | Host's town. The guest is always in the same town (section 7). |
| Ambient crowd and traffic | `src/sim/agents.js`, `src/world/people.js`, `setupCrowd(world.area, 777, ...)` | **Local on each device** (not synced), see 4.2. |
| Controls, key and pad mapping | `src/controls.js` (`pad`, `keys`, 0.59 keyboard and mouse) | Per device, unchanged. |
| Age, under-16 lock, Mature | `src/sim/age.js` `MyPC.save('age')` | Per player, checked at join (section 8). |
| Developer tools | `app_config.debug`, `dbg` in `src/ui/debug.js` | Per device. A dev-only shortcut that changes the shared world works only on the host. |
| Graphics, audio, radio | `gfx`, `audio`, `radio` saves | Per device, unchanged. Car radio: each player hears their own. |

New files (planned): `src/net/link.js` (the `MyPC.multiplayer` wrapper, message packing, rate limit, version check),
`src/net/remote.js` (the friend's body: interpolation, name tag, minimap dot), `src/net/shared.js` (the shared-entity list
and who owns what), `src/sim/seats.js` (seats for every vehicle), `src/ui/coop.js` (the Play together screen and the
teammate HUD), strings in `src/i18n-coop.js` (en / fr / es / ar).

---

## 4. The shared world

### 4.1 Who decides what (authority)

- **Each player decides their own body**: where they walk, aim, shoot, which car door they open. Their device moves them
  right away (no waiting for the network), then tells the other device. This keeps the controls feeling exactly like solo.
- **The driver's device decides the car**: the car physics (`src/sim/vehicle.js`, `bike.js`) run on the device of whoever
  sits in the driver's seat. Passengers draw the car from its messages, smoothed. When the driver changes, so does the owner.
- **The host decides everything shared**: the time and weather, the town, the wanted level, police units chasing the team,
  mission and case people (suspects, gang members, witnesses), who sits in which seat, arrests, mission rewards.
- The guest asks, the host answers. Example: the guest opens a door -> "seat request" -> host says yes (seat free) or gives
  the next free seat. Messages from the other device are checked before use (the guide's rule): numbers in range, ids known,
  never put into `innerHTML`.

### 4.2 What is synced and what is not

The message limits (4 KB, 100 a second) and the TV's CPU decide this.

**Synced (shared entities, each with a small id):**
- the two players;
- every car a player drives or sits in, and every car a player has left (the `world.cars.left` list), so both see it where it
  was parked;
- people that matter to the game: the current case's suspects and witnesses, mission targets, a carjacked driver, people a
  player is fighting, arresting or has handcuffed, the colleagues of a police shift, Salma when she is with a player;
- police units that are chasing the team, helicopters, drones, boats and planes of the cases;
- dropped weapons and money bags, fires, explosions.

**Not synced (local on each device):**
- the ambient crowd on the pavements and the everyday traffic. Each device keeps spawning its own around its own camera, as
  it does today (`setupCrowd` with the same seed, so the streets look alike). If a player shoots or rams an ambient person or
  car, that one is promoted to a shared entity on the spot (the host gives it an id and the other device spawns a copy).

Why: syncing a whole city of people and cars would need more than 4 KB a message and would make the TV lag. Players far
apart never notice that the passers-by differ; players side by side see the same important people.

### 4.3 Messages (first version)

Packed as small arrays, not objects with long names; numbers rounded to centimetres and hundredths of a radian. No new
objects per frame: buffers are reused (the game's zero-allocation rule).

- `hello` (once): game version, career, age group, dev flag, outfit, name. Different versions cannot play together.
- `me` (15 a second): my position, heading, speed, animation and frame, weapon, aiming, seat (car id + seat number or none),
  health, down / cuffed state.
- `car` (15 a second, from the driver's device): car id, position, rotation, speed, steering, lights, siren, damage level, doors.
- `world` (2 a second, from the host): clock minute, weather, wanted level, police units near the players.
- `ents` (10 a second, from the host): shared people and vehicles near either player (id, kind, position, heading, state).
- Events (when they happen): `shot`, `hit`, `seatAsk` / `seatSet`, `enterCar` / `leaveCar`, `arrest` steps, `cuff`, `loot`,
  `reward` (money, XP, rep for one player), `call` (dispatch call / boss call), `case` steps, `travel` (coach), `chat` (quick
  lines, section 9), `bye`.

That is about 2-4 KB a second each way, well inside the limits. The other device's movement is drawn about 100 ms behind
and smoothed (interpolation), so it never jumps.

---

## 5. Cars and seats (the owner's seat rule)

Today only the driver's seat exists for the player (`seatLocal()` in `src/sim/enter.js`, `doorDims()` in
`src/world/car.js`); passengers are drawn only for gig fares and Salma (`paxSeat()` in `main.js`).

New: `src/sim/seats.js` gives every style a list of seats, each with its door:
- car (hatch, sedan, taxi, police, C3, Tesla, SUV): 0 driver (front left), 1 front passenger (front right), 2 rear left,
  3 rear right; van and pickup: front two (and the van's side door to the back seats);
- bus: driver + rows of seats from the front door;
- truck and tipper: driver + one passenger;
- scooter, moto, police bike: rider + pillion (getting on from either side);
- boats, helicopter, plane, drones: pilot + passengers where the model has room; drones pilot only.

Rules:
1. **Nearest door wins.** Pressing A near a car picks the seat whose door is nearest to where the player stands. Top-right
   door -> front passenger seat; rear-left door -> rear left seat.
2. **Taken seat:** if a teammate is already in it, the next free seat on the same side is used, then the other side.
3. **Driver's seat of a traffic car with a driver:** the carjack stays as it is today. From another door, a player cannot
   take the wheel of an NPC's car (a passenger door of an occupied traffic car does nothing, as now).
4. **Switch seats** without getting out: hold A in the car (or a "Switch seat" line in the quick menu) moves to the next
   free seat; the driver's seat only when it is free. When the driver gets out, the front passenger can slide over.
5. **Locked:** a player's own car is open to the teammate by default; Settings lets each player lock their own cars to the
   teammate.
6. **As a passenger:** own camera (free look around the car), own radio, own HUD; on foot weapons become drive-by: a pistol
   or SMG out of the window (aim with the right stick), only as a passenger.
7. **Getting out** from your own seat's door. A passenger can get out while the car moves slowly (a roll out at speed is a
   later idea).
8. Salma, gig fares and arrested suspects use the same seat list, so a teammate in the front seat sends Salma to the back,
   and a suspect always goes in the back of the police car.

The seat system works in single player too, so it ships first (Phase 1) and gets played on the TV before any network code.

---

## 6. Playing the two careers together

Both players must be on the **same career**: the host's. The guest's own saves are untouched; while connected the guest plays
their own character of that career (their own police officer with their rank, or their own street-life character).

**Police team:**
- Both go on shift; each earns their own salary and police XP for the time on shift (from their own rank).
- Dispatch calls come to the host's world and show on both phones / HUDs; either player can accept. The call's people are
  shared entities.
- Stop, Hands up, Down, Cuff, Search, Arrest, Send to station work for both; the suspect is the host's, so two players never
  cuff the same person at once (the host gives the act to the first one).
- The boss's cases (`cop.js`, the 9 cases, 4 with drones / boats / plane / helicopter): the host's case runs; both get the
  case's XP and pay when it closes; the guest's own case progress moves only if they were on the same case themselves.
- One police car with two officers: driver + front passenger, the suspect in the back.

**Street life team:**
- The host's story mission runs (`missions.js`); the guest is in it as backup. The host's story moves on; the guest gets the
  pay and rep (option in section 9: split or both full) and an "assist" mark, not story progress.
- Gigs, side jobs, businesses and shopping stay per player (each on their own phone).
- Wanted level is one team heat: a crime by either player raises it; police chase both; losing them clears it for both.
- Giving money or a weapon to the teammate: a "Give" action face to face (an event: taken from mine, added to theirs), with a
  confirm on both screens.

**Down and arrested:**
- Down: the teammate can revive within 30 s (hold A next to them). After that the usual fate (hospital) for that player
  only, and they come back near the hospital in the same world.
- Busted: during the arrest scene the teammate can free them (kill or chase off the officer) before the car leaves.
- Friendly fire off by default (Settings), so a stray bullet in a fight never hurts the teammate.

---

## 7. Joining, leaving, travel and saves

- **Play together** (new line in the pause menu and on the title screen, hidden when `MyPC.multiplayer.supported` is false
  or `apiLevel < 3`): Host / Join. The host chooses only this; My PC does every other screen.
- **Joining:** the guest loads their own save of the host's career, then is placed next to the host (in the host's town).
  If the guest has no save of that career yet, a new one starts (their own new character).
- **The guest's save** while connected: money, XP, weapons, items, cars bought, phone data are saved as always. Their
  **position, town, time of day and story step are not** taken from the host's world: when they leave, they are back where
  they were before joining (their own last solo place, their own time). Rewards stay.
- **Leaving:** "Leave" in the menu, or the link drops (5 s silent). The guest goes back to solo on the spot (a short screen,
  then their own last place); the host keeps playing alone; shared cars driven by the guest stop where they are. Mission or
  case items the guest was carrying go back to the host's world.
- **Reconnect:** for 60 s after a drop, the room stays open for the same friend (the host's game shows "Waiting for <name>"),
  and the guest's Join puts them back where their body was.
- **Coach to another town:** only the host can buy the ticket while connected. The guest gets "<host> is taking the coach to
  Sidi Kacem: come along?" Yes = both load the town (each device loads its own map, so map streaming is not touched), and both
  arrive at the same station. No = the guest leaves the session first. The guest pays their own fare.
- **Pauses:** My PC's menu on the guest pauses only the guest's device; the guest's body stands still on the host's screen
  with a "paused" icon and cannot be hurt. My PC's menu on the host freezes the shared world for both ("<host> paused").
  The game's own menus, the phone and the city map no longer stop the world in co-op (as with "Keep the game running"), and
  phone mini-games are not offered in co-op. The host needs `allow_background_running` set only if we want the world to run
  while the host's My PC is in the background; the plan keeps it off (the world just pauses).

---

## 8. Checks per player (age, career, developer tools)

- **Under 16:** street life is locked (0.57.0). A guest under 16 can join only a police session; a host under 16 can only host
  police. The Join list shows every room (My PC's list), so the game checks at `hello` and says "This game is in street life,
  which is for 16 and older" before closing the link.
- **Under 18 / Mature:** blood, night clubs, the Ghost app and the 18+ looks follow **each player's own** age on their own
  screen (the friend's blood setting never changes mine). A teammate under 18 cannot enter a club; the club door stays shut
  for them only.
- **Developer tools** (`app_config.debug`, the debug overlay, dev spawns, coach on a police shift): per device. Anything that
  changes the shared world (spawning, teleports, clock) works only on the host's device and is sent to the guest.
- **Game version:** both must run the same version (checked at `hello`); otherwise "Update Tanger City on both devices".

---

## 9. Ideas to improve the two-player game (for the owner to pick)

1. **Rewards: split or both full.** A mission or case pays each player the full amount (simple, generous) or splits it
   (fairer for money balance). Suggested default: both full for XP, money split.
2. **Ping marker.** A button (e.g. right stick click held) drops a marker where you aim ("go here" / "this car" / "this
   suspect"); it shows on the friend's screen and minimap for 10 s. No voice chat in My PC, so this does most of the talking.
3. **Quick lines.** A small wheel with 8 lines ("Follow me", "Wait", "Get in", "I'll drive", "Cover me", "Thanks", "Go go
   go", "Need help"), shown on the friend's screen and read aloud with the game's voice lines where we have them.
4. **Teammate on the HUD:** name tag over their head, a coloured dot on the minimap and city map, their health bar, an arrow
   at the screen edge when they are out of view, and "Go to teammate" on the GPS.
5. **Revive and free from arrest** (section 6). This is what makes it feel like a team.
6. **Friendly fire off** by default, a setting on the host.
7. **Drive-by from the passenger seat** (section 5), and the passenger shooting at the tyres of a fleeing car in police chases.
8. **Two-player police tricks:** one blocks the road while the other chases; "Backup" calls the teammate first; a two-officer
   arrest bonus.
9. **Same-TV co-pilot (later, cheap):** a second controller on the same TV joins as a passenger only (shoots from the window,
   one camera). No second view needed, so the TV's speed is safe.
10. **A shared crew garage spot** at the host's home so the friend can leave a car there between sessions (optional).
11. **Session summary** when leaving: money, XP, arrests, kills, cars wrecked, for each player.
12. **Tether rule:** if the players are more than 2 km apart, a gentle "Your teammate is far away" and the GPS to them, so
    they do not lose each other in the 8 towns.

Things that are easy to miss, with the answer this plan gives:
- A friend in another house cannot join (same Wi-Fi only).
- Offline at home, a phone with My PC open must be on the Wi-Fi as the room host.
- Focus slow motion cannot work for one player only: off in co-op (or later: both press it together).
- What happens to Salma (romance) with a teammate around: she stays with her own player, uses a free seat, and is not shared
  with the guest (and only for players 16+).
- The phone's mini-games and the menus can no longer stop the world in co-op.
- Cheating guard: the host never takes money or XP numbers from the guest; rewards are computed by the host and each device
  adds them to its own save.

---

## 10. Phases (each one is a release that the owner tests on the TV)

Every phase keeps single-player exactly as it is, keeps zero allocation per frame, has strings in en / fr / es / ar, works
with the TV remote alone, updates `docs/guide/` and bumps the version.

### Phase 1: seats for every vehicle (single player first) (built in 0.65.0, waiting for the TV try)
`src/sim/seats.js`, the seat lists, nearest-door choice, switch seat, getting out by your own door, passenger camera,
Salma / gig fares / suspects moved onto the same seats.
**Done when:** in solo play the player can enter any car from any door and sit in that door's seat; Switch seat works; a
suspect goes in the back; Salma takes a free seat; `tests/seats.mjs` checks every style's seats and doors; the owner has
tried it on the TV.

### Phase 2: the link and the friend's body (built in 0.66.0, waiting for the try on two devices)
`src/net/link.js`, `src/net/remote.js`, the Play together screen, `hello` with version / career / age checks, `me` messages,
the friend drawn walking, running, aiming, with name tag and minimap dot; Leave and drop handling; nothing shared yet.
**Done when:** two browser tabs (standalone) see each other walk around Tangier; under-16 and version checks refuse
correctly; a closed tab sends the other back to solo; then two devices on the owner's Wi-Fi.

### Phase 3: shared world and riding together (built in 0.67.0, waiting for the try on two devices)
Host's clock / weather / town; shared entity list (`src/net/shared.js`); cars driven by players synced from the driver's
device; seat requests through the host; both in one car (driver + passenger), switching seats, the driver changing.
**Done when:** the guest sits in the host's car and sees it drive smoothly; they swap seats; the guest drives the host away;
both see a parked car where it was left; time and rain match.
**As built (0.67.0):** no `shared.js` entity list yet: each car a player is in has an id (the host's odd, the guest's even), its
full state (origin, rotation, velocity, seat) goes in the `m` message, and the device at the wheel runs it (nobody at the wheel:
the host's); the other device's copy follows it. Seats are not asked of the host: each player takes a free one, and if both land
at the wheel the guest moves over. Two-wheelers are drawn but not shared. Slow motion (Focus) is off while playing together.

### Phase 4: fighting, police and the team's fate (built in 0.68.0, waiting for the try on two devices)
`shot` / `hit` events, NPCs hit through the host, ambient people promoted on contact, team wanted level, police chasing both,
down + revive, busted + free, friendly fire setting.
**Done when:** a fight with a gang works with both shooting; stars rise for both; police chase both; a downed player is
revived; an arrested player is freed by the friend.
**As built (0.68.0):** no NPCs run through the host: each device keeps running its own enemies (police, crews) and sends the
ones near the friend (`E`, 10 a second, 8 at most: id, pose, kind, dead / fired); the other device draws them as "ghosts"
(`src/net/foes.js`, `P.ghost` = the id). A hit on a ghost goes back as `K` and the owner's device hurts the real agent. An
enemy nearer the friend than its own player goes for the friend (`src/sim/agents.js` `mateT`); its damage goes as `H`. Shots
are drawn on both screens (`S`). Ambient passers-by are not promoted yet (each device's own). The team's stars: the host's
count (`m` carries each player's stars and fate); the guest takes the host's and loses them with him; the host takes the
guest's when they rise. Down or arrested with the friend near: a 30 s wait (Back gives up), the friend's A / OK sends `U` and
the player is back where he lies (no bill, no bail; freed: 4 s before the officers try again). Friendly fire: the host's
setting, off by default (`w` carries it); off, the friend is no target at all.

### Phase 5: careers together (built in 0.69.0, waiting for the try on two devices)
Police: shift, dispatch calls to both, arrests by either, Send to station, the boss's cases with the drones / boats / plane /
helicopter, pay and XP per player. Street life: host's mission with the guest as backup, rewards, Give money / weapon,
quick lines and ping marker.
**Done when:** a full police case and a full crime mission are finished by two players; each player's money, XP and
inventory are right after leaving and loading again.
**As built (0.69.0):** the host's world runs the career for both (`src/net/career.js`). Police: the host sends a copy of
his call (`C`: kind, place, state, suspects booked, case); the guest draws it as a mirror call (`cop.call.mate`) with no calls
of his own while joined (`cop.team`). The guest's accept goes as `A`, his orders as `O` (order, suspect's ghost id, where he
stands); the host runs them through `mateOrder` (`src/sim/cop.js`: the mate's cuffs are instant, his arrest books the suspect
by police car) and answers `R`. Suspects ride the enemy list (`E`, a 13th field: the suspect's state; bit 4: not fighting).
Pay and XP go as `P` (call, mission assist, failed); the guest's pay on a call only on his shift. Street life: the host's
mission start and end go as `Q`; the guest's own story and cases are locked while joined (`story.lock`). Gifts: `G` offer,
`g` answer, `J` the gift (taken from the giver on the answer, added to the taker only for the offer he took); 5 m, 25 s.
Quick lines `Y`, spot `Z`. Not done: a mission's drones / boats / plane / helicopter are not drawn on the guest; the mate's
cuffing has no hands and the cuffed suspect follows the host; assists are not a saved stat. Not tried on two devices yet.

### Phase 6: travel, reconnect, polish (built in 0.70.0, waiting for the try on two devices)
Coach travel together, reconnect within 60 s, pause rules, session summary, teammate HUD arrow, tether hint, the guide
pages, a two-tab test script (`tests/coop.mjs`) and a frame-time check with the friend on screen.
**Done when:** both ride the coach to Sidi Kacem and back; a dropped Wi-Fi rejoins; frame pacing on the TV is the same as
solo (Quality 30 FPS) with the friend and their car on screen.
**As built (0.70.0):** only the host buys the coach; his pick goes as `T` and the guest answers `t` (come and pay his own fare,
stay and leave, or cannot pay, and then nobody goes); 30 s with no answer, the host goes alone. A guest whose link drops is
waited for 60 s (`st 'wait'`, only the same name let in) and goes back to where he was on a Join within that minute. My PC's
pause goes as `p` (the host's freezes the guest's world; a paused guest is drawn still, tagged, and is no target); the game's
own menus and map no longer stop the world while linked (input is gated instead). `X` carries each player's numbers for the
banner on leaving. A green arrow at the screen edge points to the friend off screen; over 2 km apart, a hint and a GPS pin.
Not done here: the two-tab browser test (`tests/coop.mjs`; this build's checks are in `tests/coop-link.mjs`) and the frame-time
check on the TV. Not tried on two devices yet.

---

## 11. Risks to watch

- **TV speed:** the friend's body and car are one more person and one car to draw; messages are parsed 30-40 times a second.
  Keep it inside the frame budget; measure with the debug overlay in Phase 2.
- **`main.js` size:** new co-op code goes in `src/net/` and `src/sim/seats.js`, with small hooks in `main.js`, not inside its
  big functions.
- **Missions written for one hero:** some mission steps assume one player (cutscenes, "he walks to the door"). In Phase 5 each
  mission step gets checked; a step that cannot work for two pauses the guest (a "watching" camera) instead of breaking.
- **Saves:** the guest must never save the host's town or position as their own; a test checks the guest's save before and
  after a session.
- **Same Wi-Fi only:** the owner must know this before the build starts.
