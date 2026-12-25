# The world, time, weather and Settings

[Back to the guide](README.md)

Sources: `src/sim/clock.js`, `src/world/rain.js`, `src/settings.js`, `src/ui/menu.js`, `src/ui/theme.js`, `src/hero.js`.

## Time of day

- The game clock runs **1 game minute per real second**: a full day takes **24 real minutes**.
- Night (for things like Nadia's jobs and the fight halls) is roughly **21:00 to 05:00**, about 8 real minutes.
- Light: full daylight from about **07:30 to 17:30**, sunset from **17:30 to 19:00**, full dark by about **20:15** until about **05:15**.
- Opening hours that matter: cafés 06:00-24:00, clothes shops 09:00-23:00, drone shops 09:00-22:00, clubs 20:00-05:00, fight halls 20:00-04:00.
- Sleeping in a safehouse moves the clock on 8 hours (see [City life](city-life.md)).

## Weather and seasons

The weather changes on its own. Rough odds for each new spell: **clear 50%, cloudy 20%, rain 13%, fog 5%** (fog is about 1.3× as likely at night), and wind about **12%**. The phone's **Weather** app shows it (see [Phone](phone.md)).

**Season** (Spring, Summer, Autumn, Winter) is a setting: Settings > Game & content > Season. If you never chose one, the game uses the season of your device's date (northern hemisphere).

## How every menu works (0.48.0)

Every menu has the same layout: the list on the left, a big panel on the right. Under each row's name you see only its
**current value**; the panel says what the row does and shows its choices.

- **▲ ▼** choose a row. **◀ ▶** change a row's choice at once (a season, a volume, a colour), or step a level.
- **OK** on a row with choices moves into the panel: ▲ ▼ there, **OK** sets the one under the cursor (✓ marks the one in
  use), **B** goes back without changing anything.
- A row with **›** opens its page. While it is chosen, the panel shows what is on that page.
- **Reset** rows ask for a second OK within 4 seconds (the row says "Press OK again").
- In shops, **◀ ▶ only browse** a category; only **OK** in the panel buys. In Arabic everything is mirrored.

## Settings

Open from the title screen or the pause menu. Six pages: **Graphics, Controls, Keyboard and mouse, Audio, HUD & map, Game & content**. Each
row shows a summary (for example "Detailed · 30 FPS · Automatic").

- **Controls**: rebind every button, on foot and driving. See [Controls](controls.md).
- **Game & content**: **Season**, **Button hints** (show or hide the on-screen button prompts), **Blood** (on / off; always
  off for players under 18), **Player age** and **Mature content** (see [Getting started](getting-started.md); the Mature
  content code comes from the game owner and is not printed in this guide).

### Graphics

In three groups (Display, Detail, and the reset). The panel shows each row's cost and the graphics load meter.

| Row | Choices |
|---|---|
| Quality preset | **Light** ("Smooth 60 on TVs"), **Detailed** ("Full detail, steady 30"), **Ultra** ("For stronger devices"), **Console** ("Like a console game", on an Xbox or a PC: see below), or **Custom** (shown as soon as you change any row below by hand) |
| Frame rate | 30 / 60 |
| Resolution | Automatic or fixed sizes. On a TV or phone, Automatic starts at 960 × 540 and goes no sharper than 1024 × 576, so the frame rate stays steady. On an Xbox it starts at 1280 × 720 and goes up to 1920 × 1080 while every frame is on time. With Picture effects on, see **Console** below; the fixed sizes then go up to 3840 × 2160 |
| Performance numbers | Show the frame rate etc. |
| Picture effects | Off / On (on an Xbox or a PC): what makes the Console preset |
| Motion blur | Off / On (shown while Picture effects is on) |
| Sun shadows | Off / On / High |
| Surface relief | Off / On |
| Building detail | Near … Very far |
| View distance | Short … Very far |
| Crowd size | None … Crowded |
| Car detail range | Low … Ultra |
| Car model quality | Standard / High / Ultra |
| Reset to recommended | Put back the suggested settings for this device (a second OK) |

Choosing a preset sets every row at once. Picking **Quality preset** while on Custom goes back to Detailed.

**On an Xbox** (My PC must know that it is one: [Controls](controls.md#on-an-xbox)) the game starts at Detailed, 30 frames a second. After some seconds without a late frame it tries 60: if the console keeps up, 60
stays; if not, it goes back to 30 and does not try again. Choosing a frame rate yourself ends this; **Reset to recommended** starts it again.

**Console** (an Xbox or a PC; a TV or a phone does not show it): soft shadows that people and cars cast as they move,
sun shadows further down the street, soft shade in corners and under cars, street lamps and headlights that light walls, road and people at night,
wet streets and the sea that reflect, glow round lights, light shafts when you look toward the sun, fuller trees, smooth edges, and a soft background in
cutscenes. **Motion blur** at speed has its own switch. Choosing it shows the loading screen for a few seconds once you close the menu.
With Resolution on Automatic the picture starts at 1920 × 1080 and changes by itself: smaller when frames come late (down to 1280 × 720, where
reflections, light shafts and motion blur also stop), sharper again when there is time. It remembers the size it held. It goes above
2560 × 1440 only if the speed test of **Measure and send** (Developer tools, for the owner) found the device fast enough. If the
graphics chip refuses the effects, the game goes on with the ordinary picture.

The graphics settings are kept apart for each kind of device (TV, Xbox, PC, phone), also with a My PC player account: what you
choose on the PC does not change the TV.

**"The graphics stopped"**: the device took its graphics chip back (another app needs it, or the settings are too heavy for it).
Your game is saved. Choose **Restart with lighter graphics** (one step down) or **Restart with the same graphics**.

### Audio

Volume levels (◀ ▶, a bar in the panel): **Master volume, Effects, Vehicles, City ambience, Music and radio, Menu sounds,
Dispatch voice, GPS voice** (defaults 80 %). With MyMusic: **Radio on when I get in** and **Stop the music when I quit**.
**Reset audio** puts every level back.

### HUD & map

- **Look**: **Show the HUD**; **HUD size** (5 steps); **Theme colour** (the HUD and every menu): Gold, Emerald, Teal, Azure,
  Violet, Rose, Crimson, Amber, Ice. The panel shows a preview.
- **Show on screen**: **Minimap, Street name** (off by default), **Clock, Money, Health, Armour, Wanted, Weapon, Speed and condition**.
- **Map icons**: for each kind of place, *Off*, *Minimap only*, *City map only* or *Both*. If you cannot see shops, drone circuits or car parks on the map, check here.
- **Reset HUD** (a second OK).

## Report a bug

The pause menu has **Report a bug**: it sends a note with your position and state to the owner.

## Developer tools

Only for the game owner (My PC profile of the owner, or `?dev` on a local test build). Not available to normal players. In four groups: **World** (Time of day, Weather, Camera mode, Teleport: 24 places with the map, ◀ ▶ the place), **Vehicles** (Drive the test car, Spawn a vehicle, Car LOD (test), Car shader view (test)), **Tests** (Benchmark, Measure & send, Record my play, Do I know this place?), **Debug** (Debug overlay, Fight lab).

**Measure & send** runs 17 short tests (about three and a half minutes; two of them draw the city the way 0.74 did, right after the same street drawn the new way), sends them to the developer, and then shows the results on screen: for each graphics setting, the resolution, average, lowest and highest FPS, 1 % low, worst frame, late frames, CPU time and triangles. Your own settings are highlighted. The send code appears at the bottom when the report is sent. D-pad ▲▼ scrolls, B closes. **On an Xbox** it is shorter: 6 tests, then the console test, about a minute and a half in all: the same street drawn at 1920 × 1080, 2560 × 1440 and 4K, and each effect of the coming Console level on its own (a strong PC does this too, after its 17 tests). The picture stands still while it runs and it cannot be stopped in the middle. If the console closes the game during it, start the game again and measure once more: it remembers how far it came and does not try that size again.

**Record my play** records 60 seconds of your own play, whatever you do (walking, driving, flying), then shows the same kind of card in 10-second rows plus the whole minute, and sends it to the developer. Use it when the game feels slow while playing: Measure & send only drives a fixed camera route.

**Do I know this place?** puts you down in 20 streets of Tangier picked at random, with every name off the screen. Look round, press OK, say whether you know where you are; then the real street and district are shown and you say if that was it. At the end you see how many you knew and which ones you did not; the result is sent to the developer. Your own place is kept and you are put back there. It is not offered during a mission, while wanted, inside a place or in another town.
