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

**Season** (Spring, Summer, Autumn, Winter) is a setting: Settings > Season. If you never chose one, the game uses the season of your device's date (northern hemisphere).

## Settings

Open from the title screen or the pause menu. Rows: **Controls, Graphics, Audio, HUD, Season, Button hints, Blood, Age, Mature content**.

- **Controls**: rebind every button, on foot and driving. See [Controls](controls.md).
- **Button hints**: show or hide the on-screen button prompts.
- **Blood**: on/off. It is always off for players under 18.
- **Age** and **Mature content**: see [Getting started](getting-started.md). The Mature content code comes from the game owner and is not printed in this guide.

### Graphics

| Row | Choices |
|---|---|
| Picture preset | **Light** ("Smooth 60 on TVs"), **Detailed** ("Full detail, steady 30"), **Ultra** ("For stronger devices"), or **Custom** (shown as soon as you change any row below by hand) |
| Frame rate | 30 / 60 |
| Resolution | Automatic or fixed sizes. On a TV or phone, Automatic starts at 960 × 540 and goes no sharper than 1024 × 576, so the frame rate stays steady |
| Numbers on screen | Show the frame rate etc. |
| Sun shadows | Off / On / High |
| Surface detail | Off / On |
| Detailed buildings | Near … Very far |
| View distance | Short … Very far |
| People | None … Crowded |
| Car detail | Low … Ultra |
| Vehicle models | Standard / High / Ultra |
| Recommended settings | Put back the suggested settings for this device |

Choosing a preset sets every row at once. Picking **Picture preset** while on Custom goes back to Detailed.

### Audio

Volume sliders: **Master, Effects, Vehicles, Ambience, Music and radio, Menu sounds, Police radio, GPS voice** (defaults around 80%). **Car radio**: *Auto-play* (the radio comes on when you get in) or *Stop when I quit*.

### HUD

- **Show** the HUD or hide it; **Size** (5 steps); **Accent colour**: Gold, Emerald, Teal, Azure, Violet, Rose, Crimson, Amber, Ice.
- Parts you can turn on or off: **Minimap, Street name** (off by default), **Clock, Money, Health, Armour, Wanted, Weapon, Speed and condition**.
- **Map icons**: for each kind of place, *Off*, *Minimap only*, *City map only* or *Both*. If you cannot see shops, drone circuits or car parks on the map, check here.

## Report a bug

The pause menu has **Report a bug**: it sends a note with your position and state to the owner.

## Developer tools

Only for the game owner (My PC profile of the owner, or `?dev` on a local test build). Not available to normal players. Rows: Camera, Time of day, Go to (24 places), Drive the test car, Spawn a vehicle, Car level (test), Car shader view (test), Benchmark, Measure & send, Record my play, Debug overlay, Fight lab, Weather.

**Measure & send** runs 14 short tests, sends them to the developer, and then shows the results on screen: for each graphics setting, the resolution, average, lowest and highest FPS, 1 % low, worst frame, late frames, CPU time and triangles. Your own settings are highlighted. The send code appears at the bottom when the report is sent. D-pad ▲▼ scrolls, B closes.

**Record my play** records 60 seconds of your own play, whatever you do (walking, driving, flying), then shows the same kind of card in 10-second rows plus the whole minute, and sends it to the developer. Use it when the game feels slow while playing: Measure & send only drives a fixed camera route.
