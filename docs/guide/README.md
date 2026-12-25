# Tanger City: the player's guide

This is how to play **Tanger City** (app id `strait-kings`), written for players and for anyone (or any AI) asked
"how do I ...?". Every fact here was checked against the game's code and in-game texts at **version 0.44.2**
(2026-12-10), and updated for **version 0.88.0** (2026-12-25). Names are the in-game English names. Where something is not clear from the code, the page says so.

The game is an open-world crime game on the real streets of Tangier, with a second career as a police officer.
You play **Rayan**, back in Tangier after five years in a Spanish prison (or, in the police career, an officer of the
city's police).

## Pages

| Page | What is in it |
|---|---|
| [Getting started](getting-started.md) | Title screen (Continue / New game / Police career), saves, the age question, Mature content, loading screens, the pause menu |
| [Controls](controls.md) | TV remote, controller on foot / driving / boat / aircraft / drones, every default button, rebinding, the phone's touch pad |
| [The crime story](crime-story.md) | Act 1 (m1-m16), Act 2 (m17-m33) and Act 3 (m34-m47, two endings): names, where they start, what they ask, what they pay |
| [The police career](police-career.md) | Ranks, shifts, salary, XP, uniforms, patrol cars, dispatch calls, the L command wheel, misconduct, the daily case c1-c9 |
| [Money and jobs](money-and-jobs.md) | Cash and BuckMe, the export list, courier runs, street races and rivals, fight halls, businesses, Glovo / inDrive / Ghost |
| [Vehicles](vehicles.md) | Taking cars, locked cars (pick / hack), registering, garages and car parks, tow truck, workshops (repair, paint, upgrades), the C3, the Tesla, lights, radio |
| [Drones](drones.md) | Quadcopter, RC plane, RC car: where to buy, launching from the trunk, battery and range, circuits and medals, spy contracts |
| [Air and sea](air-and-sea.md) | The light helicopter, the Cessna, boats, swimming, military bases, the airport |
| [Fighting, weapons and the police](combat-and-police.md) | Fists and kicks, weapons and gun dealers, aiming, wanted stars, witnesses, losing the police, hospital and bail |
| [City life](city-life.md) | Talking to people, Salma (romance and partner), Nadia, clubs, cafés, clothes shops and the fitting room, safehouses, Focus and character level |
| [The phone](phone.md) | Every app: Maps, Weather, WAiNK, Cop Scanner, Dispatch, Missions, Fitness, BuckMe, Snapmatic, Glovo, inDrive, Ghost, Arcade, Settings, Camera, Photos, WhatUp, Music |
| [World and settings](world-and-settings.md) | Clock, day and night, weather, seasons, how every menu works, Settings (Graphics, Controls, Audio, HUD & map, Game & content), Developer tools |
| [Towns and travel](towns-and-travel.md) | Asilah to Sidi Kacem (with Douar Ouled Yahya in its map), the coach from the bus stations, fuel and fuel stations, the full map's region view |
| [Play together](play-together.md) | Two players on two devices on the same Wi-Fi (My PC): Open a room / Join a friend, what each keeps, what is shared, what is not yet |
| [Places](places.md) | Police stations, shops, garages, car parks, bases, circuits, moorings: a list with where they are |
| [FAQ](faq.md) | Short answers: "how do I get the quadcopter?", "how do I lose the police?", ... |

## Rules for keeping this guide right

- **Every release updates this guide** (rule in `CLAUDE.md`): a new system gets its "how do I" text, a changed price or
  button is changed here, and the version line at the top of this page moves on.
- Check facts in the code, never from memory. The useful sources: `src/controls.js` (buttons), `src/sim/shops.js`,
  `src/sim/places.js`, `src/sim/econ.js` (prices), `src/sim/career.js` and `src/sim/cop.js` (police career),
  `assets/missions/*.json` + `*.en.json` (missions), the `src/i18n*.js` files (exact in-game names).
- Some in-game texts are older than the code they describe; the [FAQ](faq.md#in-game-texts-that-are-out-of-date) lists the
  known ones.
