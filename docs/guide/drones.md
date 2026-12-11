# Drones: quadcopter, RC plane, RC car

[Back to the guide](README.md)

Three radio-controlled vehicles. You stand where you launched it and fly or drive it from there; the camera goes with it.
Sources: `src/sim/rc.js`, `src/sim/shops.js` (`rcShop`), `src/sim/places.js` (the shops), `src/sim/circuits.js`,
`src/sim/spy.js`, `src/ui/rchud.js`.

## Where to buy them

Two **drone shops** (crime story only), open **09:00-22:00**, drone icon on the maps (Settings > HUD & map > Map icons >
Drone shops):

- **Aéro Détroit** (teal sign): near Ilyas's flat, in the west of the centre.
- **Pixel RC** (purple sign): in town, towards the Corniche.

Inside, at the counter (**See the drones**):

| Drone | Price | Signal range | Battery (about) |
|---|---|---|---|
| **Quadcopter** ("Hovers, climbs straight up") | **8 500 DH** | 500 m | 4 minutes |
| **RC plane** ("Fast and far") | **12 000 DH** | 700 m | 5 minutes |
| **RC car** ("A little car that goes where he cannot") | **2 500 DH** | 220 m | 6 minutes |

"Bought. It rides in the trunk of your own car." Each is bought once and kept in your save.

In the **police career** the drone shops are closed to you, but **the police quadcopter and RC plane come with your patrol car**.

## Launching a drone

1. Stand beside **one of your own vehicles** (a registered car, e.g. the C3, or your patrol car), on foot.
2. Open the trunk: **ZR** on a controller (beside your car it opens the trunk; with a gun in your hand too, as long as
   you are not aiming with ZL and nobody hostile is within 35 m), **CH +** on the remote. The prompt shows "RC vehicles".
3. **◀ ▶** choose among the drones you own, **A / OK** launches it (2 m in front of you; the plane is thrown from the
   hand). **B / Back** closes.

If you own none: "Nothing in the trunk yet. … sells drones (see the map)".

Flying: see [Controls](controls.md#helicopter-cessna-and-drones-use-the-driving-set). **A / OK packs it up** (back in
the trunk); while flying, A does nothing else (people, doors and cars near you are left alone). **D-pad ▲** switches the
quadcopter / plane between **Stabilized** and **Manual**; the mode shows under the drone's name on its screen. **Y** (remote Play / Pause)
changes the camera view.

## Battery and range

- The drone screen shows **Battery, Signal, Range, Speed, Height**, and the drone, you and the range ring on both maps.
- Warnings: "Getting far: turn back" (80 % of the range), "Signal almost lost!" (92 %), "Battery low" (25 %),
  "Battery critical: land now" (10 %). Past the range: "Signal lost: it is back in the trunk". An empty battery: it comes
  down by itself.
- **Recharging:** a battery recharges whenever that drone is not in use: from empty to full in about **90 seconds**. A
  drone needs at least 8 % to launch ("Battery charging: …%").
- A crashed drone: "It broke. There is a spare in the trunk".

## Training circuits and medals

Seven circuits of glowing gates (orange gate-ring icon on the maps; the medal you won shows as a coin on the badge):

| Circuit | For | Where |
|---|---|---|
| Jardins de la Mendoubia | quadcopter | the Mendoubia gardens, by the Grand Socco (a figure of eight with a dive) |
| Parc Municipal | quadcopter | south of the centre (a spiral tower) |
| Parc Villa Harris | quadcopter | Malabata (a slalom of low gates) |
| Riad Tétouan | quadcopter | south-east of the centre (figure of eight) |
| Avenue Mohammed VI | RC plane | along the Corniche |
| Belgique – Pasteur | RC plane | Boulevard de Belgique, Place de France, Boulevard Pasteur |
| Boulevard Moulay Youssef | RC plane | south of the centre |

- Fly the right drone to within **300 m** of a circuit: its **gold start gate** glows. When you launch, a toast names the
  nearest circuit for that drone. Fly through the gold gate to start the clock; the **next gate glows cyan**.
- Medals by time: **gold / silver / bronze**. Too slow (2.5× the bronze time) stops the circuit.
- Medals pay **once**; a better medal later pays the difference. Quadcopter: bronze 900, silver 1 600, gold 2 600 DH.
  RC plane: bronze 1 200, silver 2 100, gold 3 400 DH. Your best time is kept.
- Circuits do not run during a story mission or another job.

## Spy contracts

Taken at a drone shop's counter (rows **Job: …**), one at a time; the taken row cancels it. Drive near the spot with your
own car, then launch the right drone ("Drive close with your own car, then launch the …"). The spot is on your map.

| Contract | Drone | What you do | Pay |
|---|---|---|---|
| **Job: film the meeting** | quadcopter | Keep the camera on two smugglers from 15 to 60 m; nearer, they hear it | 7 500 DH |
| **Job: tail the man** | quadcopter | Find the runner in a red top, keep him in view until he arrives (20 s out of view loses him) | 11 000 DH |
| **Job: photograph three sites** | RC plane | Fly low over each of three sites | 9 000 DH |
| **Job: bug the talk** | RC car | Stop beside two men to record them; their lookout must not see the car | 9 500 DH |

A "noticed" meter fills when they see or hear the drone: full = "They saw it. Job lost." While the quadcopter has its
target, its camera tilts and zooms on it.

The **Ghost** app (18+) offers the same contracts for the underworld's money, plus **Drone: roof drop** (fly a package
onto a roof terrace and set it down on the glowing mark), when you own the drone it needs.

## The drone in story and police missions

The police cases **Stolen to Order** and **Follow the Money** ask you to film a car from the drone
([The police career](police-career.md#the-case-of-the-day-c1-c5)). Spy work in the crime story's missions uses the
phone's camera, not drones.
