# Controls

[Back to the guide](README.md)

The game works with the **TV remote alone**, with a **controller**, or with **My PC's touch pad on a phone**.
Controller buttons are named by letter: **A = OK, B = Back** in every menu. This page uses the Nintendo names; the game shows the
names printed on **your** controller (on an Xbox pad ZL ZR = **LT RT**, L R = **LB RB**, L3 R3 = **LS RS**, − = **View**, + = **Menu**). Source: `src/controls.js` (defaults `DEF`) and
`src/main.js` (`onInput`, `onButton`).

## TV remote

### Menus, the phone, shops, talks

Arrows move, **OK** chooses, **Back** goes back. In a talk the four answers sit on the four arrows; OK picks the best one.

### On foot

| Remote | Does |
|---|---|
| ▲ | Walk ahead (hold: jog) |
| ◀ ▶ | Turn |
| ▼ | Turn round |
| OK | The action shown on screen: start a mission at its marker, talk to Salma or the person you face, open a shop / door, get in a car, a boat, the helicopter or the plane; with an enemy near, attack (aimed for you). With nothing near: the pause menu |
| Back | Pause menu (Back twice quickly: My PC's menu) |
| CH + / CH − | Next / previous weapon. **Beside your own car: CH + opens the trunk** (drones) |
| Play / Pause | Focus (slow motion) |

The city map and the phone have no remote key in play: open them from the pause menu (**Phone** row; the phone's
**Maps > City map**).

### Driving (car, van, bus, two-wheeler)

| Remote | Does |
|---|---|
| ▲ | Gas (two-wheeler: throttle); in a passenger seat: over to the wheel |
| ▼ | Brake / reverse |
| ◀ ▶ | Steer (two-wheeler: lean) |
| OK | Stop and get out (get off) |
| CH + / CH − | Headlights: Auto / Dipped / High beam / Off |
| Play / Pause | Focus |
| Back | Pause menu |

### Flying and drones

| | Helicopter | Cessna | Drones (quadcopter, RC plane, RC car) |
|---|---|---|---|
| ▲ ▼ | fly forward / back | climb / dive | fly or drive |
| ◀ ▶ | turn | bank | fly or drive |
| CH + / CH − | climb / descend | throttle up / down | up / down |
| Play / Pause | camera view | camera view | camera view |
| OK | get out (on the ground) | get out (stopped) | pack it up |
| Back | pause menu | pause menu | pause menu |

### Boat

▲ faster, ▼ slower / back, ◀ ▶ steer, **OK** steps off (by a quay) or dives in (open water), **Back** opens the pause menu.
In a boat or an aircraft the arrows only steer (before 0.47.0 they also changed the time of day and the graphics preset).

## Controller

**+** always opens the pause menu, **Home** is My PC's. The **left stick** walks and steers, the **right stick** turns the
camera; the sticks cannot be remapped. The **D-pad never walks**: its four directions are shortcuts.

### On foot (defaults)

Since 0.51.0 these are the buttons of the owner's own controller (see "The default mapping, decoded" below).

| Button | Action (as named in Settings > Controls) |
|---|---|
| Left stick | Walk; pushed further, jog |
| Right stick | Camera |
| **A** | Get in · talk · shop: places, doors, vehicles, mission markers (talks only with a gun in hand) |
| **B** | Jump |
| **X** | Kick (with fists, someone in reach in front) |
| **Y** | Strike (fists: jab, cross, then a combo) |
| **ZL** | Aim (over the shoulder, crosshair) |
| **ZR** | Shoot · talk: fires with a gun in hand; **with empty hands it talks** to the person you face. Beside your own car (empty hands) it **opens the trunk** for the drones |
| **L3** (click the left stick) | Sprint (a switch: on until you let go of the stick or click again) |
| **−** | City map |
| **D-pad ◀ / ▶** | Previous / next weapon |
| **D-pad ▲** | Phone |
| **D-pad ▼** | Next mission on the GPS (on / off) |
| **R3** | Focus (slow motion) |
| L, R | free |
| Look behind | no button by default (you can give it one) |

### Driving (defaults; also boats and aircraft, see below)

| Button | Action |
|---|---|
| Left stick | Steer |
| Right stick | Camera; pulled down = look behind (outside the driver's-seat view) |
| **ZR** | Accelerate |
| **ZL** | Brake · reverse |
| **B** | Handbrake (two-wheeler: rear brake) |
| **A** | Get out |
| **Y** | Change view (4 views in a car, the last one from the driver's seat; 3 on a two-wheeler) |
| **L3** | Horn |
| **R3** | Focus |
| **−** | City map |
| **X** | Radio: play / pause |
| **R** | Radio: next |
| **L (hold)** | Radio wheel (choose with the right stick, let go to tune) |
| **D-pad ▼** | Headlights: Auto / Dipped / High beam / Off |
| **D-pad ▲** | Phone |
| **D-pad ◀** | Change seat (the car stopped; since 0.65.0). In a passenger seat **ZR** takes the wheel |
| Radio previous, Radio / Playlists, GPS, Look behind, D-pad ▶ | no button by default (you can give them one) |

The radio buttons only work when My PC has MyMusic ([Vehicles](vehicles.md#the-car-radio)). **Settings > Controls > Reset
controls** gives these buttons back (and the green crosshair); a mapping you saved yourself is never replaced by an update.

### The default mapping, decoded

The game saves your buttons as `pad` on the profile: `f` (on foot) and `d` (driving) list, for each action in this order,
the number of its button (the standard gamepad layout, `-1` = no button). Source: `src/controls.js`.

| No. | Button | | No. | Button |
|---|---|---|---|---|
| 0 | A | | 8 | − |
| 1 | B | | 10 | L3 |
| 2 | X | | 11 | R3 |
| 3 | Y | | 12 | D-pad ▲ |
| 4 | L | | 13 | D-pad ▼ |
| 5 | R | | 14 | D-pad ◀ |
| 6 | ZL | | 15 | D-pad ▶ |
| 7 | ZR | | 9 / 16 | + / Home: not mappable |

| Slot | On foot (`f`) | Button | | Slot | Driving (`d`) | Button |
|---|---|---|---|---|---|---|
| 0 | Get in · talk | A (0) | | 0 | Accelerate | ZR (7) |
| 1 | Sprint | L3 (10) | | 1 | Brake · reverse | ZL (6) |
| 2 | Strike | Y (3) | | 2 | Handbrake | B (1) |
| 3 | Aim | ZL (6) | | 3 | Get out | A (0) |
| 4 | Shoot · talk | ZR (7) | | 4, 5 | Steer left / right (stick only) | none |
| 5 | Previous weapon | D-pad ◀ (14) | | 6 | Change view | Y (3) |
| 6 | Next weapon | D-pad ▶ (15) | | 7 | Horn | L3 (10) |
| 7 | City map | − (8) | | 8 | City map | − (8) |
| 8-11 | Walk (stick only) | none | | 9 | Radio play / pause | X (2) |
| 12 | Jump | B (1) | | 10 | Radio next | R (5) |
| 13 | Focus | R3 (11) | | 11 | Radio previous | none |
| 14 | GPS | D-pad ▼ (13) | | 12 | Radio / Playlists | none |
| 15 | Phone | D-pad ▲ (12) | | 13 | Radio wheel (hold) | L (4) |
| 16 | Look behind | none | | 14 | Focus | R3 (11) |
| 17 | Kick | X (2) | | 15 | GPS | none |
| | | | | 16 | Headlights | D-pad ▼ (13) |
| | | | | 17 | Phone | D-pad ▲ (12) |
| | | | | 18 | Look behind | none |
| | | | | 19 | Change seat | D-pad ◀ (14) |

Options saved with it: invert up / down off, camera speed Normal, aim assist 5 / 10, crosshair **Green** (the one default that
differs from before), crosshair size Medium. The police officer's own buttons (command wheel on ▶ held, siren on L3 tapped)
are unchanged.

### Boat (uses the driving set)

ZR faster, ZL slower, left stick steer, **A** step off (onto a quay within reach) or dive into the sea, − map, ▶ phone,
◀ Focus.

### Helicopter, Cessna and drones (use the driving set)

| Button | Helicopter | Cessna | Quadcopter | RC plane | RC car |
|---|---|---|---|---|---|
| Left stick | fly forward / back and turn | throttle and rudder | climb / sink and turn | as the Cessna | throttle |
| Right stick | turn | pitch and roll (pull back to climb) | fly the way it is pushed | as the Cessna | steering |
| ZR / ZL | climb / descend | | | | |
| **D-pad ▲** | | Stabilized / Manual | Stabilized / Manual | Stabilized / Manual | |
| **Y** | camera view | camera view | camera view | camera view | camera view |
| **A** | get out (on the ground) | get out (stopped) | pack it up | pack it up | pack it up |

While flying, A only does that: people, doors and cars near where you stand are left alone.

On the quadcopter, **Manual** means: left stick = throttle (centre hovers) and turn, right stick tips it and it stays tipped. The mode in use shows under the drone's name on its screen (top left).

### Screens with their own keys

| Screen | Controller | Remote |
|---|---|---|
| City map | left stick move, right stick / A / R / L zoom, X waypoint, Y icons panel, L3 back to you, B close | arrows move, OK or CH + zoom in, CH − zoom out, Play / Pause waypoint, Back close |
| Phone | D-pad, A open, B back | arrows, OK, Back |
| Talking to someone | A best answer, X risky, Y next, B leave | the four arrows; OK = best |
| Lock pick | left stick / ◀ ▶ move the pick (a tick marks the spot), hold ▲, ZR or right stick down to turn, B leave | arrows, Back |
| Lock hack (WAiNK) | watch the code, then repeat it: D-pad or stick flicks | arrows |
| Safe dial | ◀ ▶ turn, A set the number, B step away | ◀ ▶, OK, Back |
| Camera app | A photo, X selfie, ▲ ▼ zoom, B back | OK photo, Play / Pause selfie, ▲ ▼ zoom, Back |
| Fitting room | ◀ ▶ category, CH ± turn | same |
| Drone trunk | ◀ ▶ choose, A launch, B close | ◀ ▶, OK, Back |
| Police command wheel (orders, take a radio call) | hold **▶** (on foot and at the wheel), right stick to choose, let go to give the order; a quick tap of ▶ still does what ▶ does (the phone at the wheel) | Pause menu > Police commands |
| Siren and lights (in a police car) | tap **L3**; hold L3 for the horn | — |

## On an Xbox

Open My PC (https://pc.geekspro.us/) in **Microsoft Edge** on the Xbox and start Tanger City from there.

**The first time:** Edge does not always say that it runs on an Xbox. Press **Full screen** (the first icon of My PC's home screen); if My PC asks
"Is this an Xbox?", answer **Yes**. My PC starts again, remembers it on this console, and from then on the game shows the Xbox's buttons and the
**Console** graphics. To change the answer: My PC's Control Panel > Gaming > This device is an Xbox.

1. If the controller moves an arrow on the screen, **hold the Menu button (☰)** and choose **Use game controls**. The game says so too when
   you press A with the arrow. Until then A only clicks.
2. **View**, a short press: the city map. **View held**: My PC's menu (the Xbox button stays with the console).
3. **Menu**, a short press: the game's menu. Held, it is Edge's.
4. The controller **vibrates** with shots, explosions, crashes, kerbs, blows and wounds (Settings > Controls > Vibration), if Edge on
   your console allows it.

The picture starts at a steady 30 frames a second and tries 60 by itself: see [World and settings](world-and-settings.md#graphics).
It runs on the owner's Xbox One X (60 frames a second on Ultra, his word of 2026-12-25); the Console graphics have been tested with a simulated Xbox only.

**It feels late?** Switch the TV's **Game Mode** on by hand: Edge is an app, so the TV may not switch it on by itself as it does for a game, and without it
a TV adds a delay of its own.

## Settings > Controls (rebinding)

- Two lists, **On foot** and **Driving**. Under each action you see its button. Choose an action and press OK: the right panel shows every button of the controller
  (A B X Y, L R ZL ZR, −, L3 R3, the D-pad, or **None**). A button that already does something else **swaps** with the
  old one, so no action is lost.
- Walking and steering stay on the left stick and cannot be put on the D-pad.
- **Camera:** Invert up / down (off by default), Camera speed (Slowest, Slow, Normal, Fast, Fastest).
- **Vibration:** on by default; the row is there only while a controller that can vibrate is connected.
- **Aiming:** Aim assist 0-10 (default 5; 0 = the shot goes exactly where the crosshair is), Crosshair colour (White,
  Green, Red, Yellow, Cyan, Pink), Crosshair size (Small, Medium, Large, Extra large).
- **Reset controls** (a second OK) puts everything back. Your buttons are saved on your My PC profile; the on-screen hints and prompts
  follow them.
- Settings > Game & content > **Button hints** shows the line of buttons along the bottom of the screen (off by default).

## Phone touch pad (playing on a phone)

My PC draws its own touch pad. **On foot** its stick only runs (in the direction you push, relative to the camera), and
**dragging a finger on the picture** (the right 65 % of the screen) turns the camera. In a car, in menus and in the phone,
the pad works as the remote's arrows. If you use a phone as a controller for the TV, it counts as a controller (and the
camera then needs a right stick, which My PC's pad does not have).

## Police buttons (police career)

**Settings > Controls > Police** (shown in the police career only) has two rows of their own: **Police commands and calls
(hold)**, default **▶**, and **Siren and lights (tap)**, default **L3**. They come before what the same button does otherwise,
on foot and at the wheel; a quick tap of the wheel's button still does that button's own action. With the siren on the horn's
button a tap is the siren, a hold the horn; on any other button it switches the siren and the light bar at each press.
