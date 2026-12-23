<p align="center"><img src="icon.png" width="160" alt="Tanger City"></p>

# Tanger City

An open-world crime game on the real streets of Tangier, for **My PC** (Samsung TVs, the Xbox, browsers, phones), with a second career
as a **Moroccan police officer**. Play it with the TV remote alone or with a controller.

**Now: version 0.77.0.** The whole city of Tangier streamed around you, on foot and at the wheel.

## What is in it

- **Two careers**, each with its own save: the **crime story** (33 missions in two acts, from Rayan's return after five years
  in a Spanish prison to the airport) and the **police career** (ranks from Cadet to Lieutenant, shifts and salary, dispatch
  calls, arrests, traffic stops, pursuits, and a case from the commissioner every game day that mirrors a crime-story mission).
- **Vehicles**: cars, vans, pickups, SUVs, buses, trucks, scooters and motorbikes, speedboats, a light helicopter and a Cessna;
  the owner's Citroën C3, a Tesla roadster, and the Moroccan police's own cars in the Sûreté Nationale livery.
- **A living city**: day and night, weather and seasons, crowds who notice and react, traffic that gives way and honks, a
  five-star wanted system with witnesses, roadblocks and a helicopter.
- **The phone**: Maps, Weather, WAiNK, Cop Scanner, Dispatch, WhatUp, BuckMe, Snapmatic, Camera and Photos, Music and the car
  radio, Glovo / inDrive / Ghost jobs, Arcade, Fitness.
- **Drones** (quadcopter, RC plane, RC car), spy contracts and circuits, street races, fight halls, businesses, clubs,
  clothes shops, a partner (Salma), and more.
- **Settings**: graphics presets up to Ultra (steady 30 or 60 FPS), and Console for the Xbox One X and strong PCs, every button can be changed, HUD colours, audio mix, four
  languages (English, français, español, العربية).

## How to play

The player's guide is in [docs/guide/README.md](docs/guide/README.md): controls, both careers, every system, the places and a
FAQ ("how do I get the quadcopter?").

## For developers

- [CLAUDE.md](CLAUDE.md): the release history and the rules of this repository.
- The plan, budgets and phases: [docs/DESIGN.md](docs/DESIGN.md); what is left: [todo.md](todo.md).
- Install: in the My PC App Store Manager (`https://imad-os.github.io/g/installer/`) add
  `https://imad-os.github.io/g_straingkings/`
- Build: `npm install`, then `npm run build` (esbuild to `dist/game.js`). The app id stays `strait-kings` (the game was called
  Strait Kings until 0.16.18).

## Credits

- Map data: streets, lanes, parks, beaches and the coastline © OpenStreetMap contributors (ODbL 1.0); the main streets came
  through `imad-os/g_taxi`. The real outlines of buildings: OpenStreetMap and Microsoft's Global ML Building Footprints (both ODbL 1.0);
  their floors, colours and shapes after photos on Wikimedia Commons (looked at, no photo is in the game). Car physics: the owner's shared driving core (Tangier TAXI / Tangier Asphalt).
- Photo materials: Poly Haven (CC0). Texture transcoder: Basis Universal (Apache-2.0). Sounds, music, voices and 3D models:
  see `assets/LICENSES/` (Tesla model "NEW TESLA ROADSTER 2027" by yarifmx, CC BY 4.0).
- All characters, gangs, police units, businesses and brands in the game are fictional, with the owner's exceptions:
  Glovo and inDrive, the real Moroccan police's patch and livery, and, from 0.79.0, Tangier's well-known cafés, cinemas and shops at the
  popular places (the Grand Socco, the centre, the medina and the Kasbah so far), whose real names stand on signs drawn by us, with no logo copied: they are part of the scenery only,
  never a gang's, a crime front, a robbery target or a business you can buy (a private, non-commercial game).
