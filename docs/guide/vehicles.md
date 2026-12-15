# Vehicles

[Back to the guide](README.md)

Sources: `src/sim/enter.js`, `src/sim/locks.js`, `src/sim/garage.js`, `src/sim/econ.js`, `src/sim/shops.js`,
`src/sim/tesla.js`, `src/world/parkings.js`.

## What there is

Hatchbacks, saloons, vans, pickups, SUVs, the **petit taxi**, scooters and motorbikes, city buses, box trucks and tippers
(buses and trucks are drivable; about ten stand parked round the city, for example a bus at Iberia), police cars, the
Citroën **C3** (Rayan's own, and others in six colourways in the city), one **Tesla**. Plus the speedboat, the
light helicopter and the Cessna ([Air and sea](air-and-sea.md)).

## Getting in

- Walk up to a vehicle and press **A** (remote **OK**): he opens the driver's door and gets in. On the wrong side of a
  bus or truck he walks round.
- **The nearest door, that door's seat** (since 0.65.0): at a parked or empty car he takes the door nearest him and sits in
  its seat: the front right door puts him in the front passenger seat, a back door in the back. Cars, taxis, SUVs and
  pickups have four seats; vans, trucks, the tipper and the Tesla two; a bus is always the driver's seat. Pulling a driver
  out of moving traffic, or taking a police car in use, is always the driver's seat.
- **In a passenger seat** nobody is at the wheel, so the car stays put. **ZR** (remote **▲**) moves him over to the wheel;
  **D-pad ◀** moves him to the next free seat (stop the car first); **A** gets out by his own door. In the view from his
  seat he sees from where he sits. A fare or Salma takes the front passenger seat, or the next free one, and suspects you
  hold sit in the back.
- **Moving traffic:** he pulls the driver out (carjacking, a crime). The driver may resist, attack or run. Drivers of
  modern cars **lock their doors** when they see you coming, unless you have a gun out ("A gun would change that").
- **Police cars:** in the crime story any police car can be taken (a crime); in the police career only your own patrol
  car.
- Inside: **A** stops and gets out. **Y** changes the view (the fourth view is from the driver's seat, where the right
  stick turns your head).

## Locked cars: pick or hack

Every parked car has a fixed lock, from its model, paint and place (the same car always has the same lock). The prompt
says which: **Pick the lock**, **Locked (electronic)** or **Doors locked**.

| Lock | Cars | How to open |
|---|---|---|
| Open | many parked cars (about half the hatchbacks) | just get in |
| **Key lock** (tier 1) | old models: the petit taxi, trucks, two-wheelers, most hatchbacks / vans / pickups | **Pick it** at the door: 2-4 pins. Move the pick with the left stick or ◀ ▶ (each pin has a light: amber near, green with a tick on the spot), then **hold ▲, ZR or the right stick down** to turn. You have three picks (two on a four-pin lock) |
| **Electronic** (tier 2) | modern models: saloons, SUVs, the C3, some hatchbacks / vans / pickups | **Hack it with WAiNK**: open the phone's WAiNK, point the camera at the car (within 40 m, in sight), choose **Hack the electronic lock**, watch the code and repeat it (D-pad, arrows or stick flicks). Three mistakes = the alarm. Once through, the doors are open |
| **Electronic, hardened** (tier 3) | some modern cars, the Tesla always | the same hack, one more code and less time |

Never locked: your own cars, cars you left, the story's cars, depot vehicles. Breaking into a car can set off its alarm.

## Stolen cars are only borrowed

A car you took off the street is not yours: left behind far away, it disappears. To keep a car, **register** it.

## Registering a car (making it yours)

In a **workshop** (drive into one of the seven repair garages), the first row is **Register this car**: "Papers and
plates in your name: it becomes yours, kept where you leave it, with its paint, upgrades and condition." The price is
2 500 DH + 18 % of the car's value. Police cars and buses cannot be registered.

You may own as many cars as you have **spaces**:

| Spaces | How many |
|---|---|
| Ilyas's flat (the start) | 2 |
| Safehouse Rue de Fès (if bought) | 2 more |
| A rented spot in a city car park | 1 each, up to 3 per car park |
| Own garages | planned (the "Buy this garage" rows exist in the code but no garage is placed in the city yet) |

With no space left: "No space for another car: rent a parking spot or buy a garage".

Your registered cars stay **where you left them**, with their condition, paint and upgrades, between sessions. They
show on both maps. The C3 counts as one of them from the start.

## Storing a car

- **Safehouse garage:** drive a registered car to a safehouse you own and press A / OK at its door (**Into the garage**):
  it is parked inside.
- **Car park:** at a car park's barrier, in your registered car, **Leave it in your spot** (needs a rented spot there).
  On foot at the barrier, **Take out: …** brings it back out.
- **Rent a spot** at a car park's barrier (on foot or in a car): 40 000-145 000 DH a spot, by car park
  ([Places](places.md#car-parks)).

## The phone: My vehicles, Scooter Bros and the tow truck

The phone's **WAiNK > My vehicles** lists your cars, their plates and where they are:

- **Bring it here** (Scooter Bros, 250 DH): someone rides your car to you and parks it by you.
- **Tow truck: nearest workshop** or **Tow truck: to your space**: for a car stuck, broken down or on fire, about a
  minute later; 500 DH in the city, up to 1 000 far out.
- A tow called for the car you are now driving is called off and the fee paid back; a tow under way when the game
  closes is paid back on the next load.
- **Recover and rebuild**: a burnt-out car (it stays where it burnt) is towed to the nearest workshop and rebuilt as new
  (25 000 DH for a saloon; more for bigger vehicles, less for small ones).

## Workshops: repair, paint, upgrades

Seven drive-in repair garages ("Garage Mourad", Atlas, Iberia, Marchan, Souani, Beni Makada, Malabata; [Places](places.md#workshops-repair-and-paint-garages)).
**Drive in**: the roller door closes behind you and the screen opens. Its rows are categories (0.48.0): **Repair**, **Paint**, **Roof & trim colour** (C3 only), **Upgrades**, **Papers & tracker**, **Export list** (Mourad's); under each the current state ("Engine 1 · Brakes 0 ..."). OK on a category lists its goods with their prices in the panel; OK there buys, and the panel stays open for the next one; ◀ ▶ only browse.

| Row | Price |
|---|---|
| Register this car | 2 500 + 18 % of its value |
| **Repair** (body, engine and tyres as new) | by damage: from 50 DH (a scratch) to ~15 000 (a wreck), × the vehicle's class (scooter 0.3 ... SUV 1.35, Tesla 1.6, bus 2) |
| **Paint**: White, Silver, Black, Blue, Red, Sand, Green | 2 500 each (also mends the body) |
| Roof & trim colour (C3 only: roof, mirrors, fog lamp rings; pick one of 8 colours) | 1 500 |
| **Engine** (more power and pull), 3 levels | 15 000 / 35 000 / 70 000 |
| **Brakes**, 3 levels | 6 000 / 14 000 / 28 000 |
| **Tyres** (more grip in corners), 3 levels | 5 000 / 12 000 / 24 000 |
| **Armoured body** (the car takes far more damage), 3 levels | 40 000 / 90 000 / 180 000 |
| Mourad's only: **Take out the tracker** (Tesla) | 25 000 |
| Mourad's only: **Sell this car to Mourad** (export list) | he pays |

**Losing the police with a new colour:** while wanted, drive into a workshop and buy a new colour. If no officer saw you
drive in ("Unseen when the door starts down"), the police lose you ("New colour: the police have lost you"). If they
watched you ("They saw you drive in"), or it is a tracked Tesla, it does not work. Workshops are not open to an officer.

## Vehicle condition

The bar under the speed is the condition (0-100). Below 70 the car pulls less, below 50 it pulls to one side, at 60 it
gives a haze, at 30 it smokes, coughs and wanders ("The engine is smoking"), at 0 it catches fire ("The car is on fire:
get out!") and about 9 seconds later the tank explodes. Get out in time. Repair at a workshop.

Under it, the **fuel gauge** (0.58.0): a full tank goes about 45 km, and an empty one stops the engine. Fill up at a fuel
station (orange pump on the map). Police vehicles, the bus and the Tesla need none. See [Towns and travel](towns-and-travel.md#fuel).

A car left on its roof or its side and nearly still for 2 seconds is set back on its wheels where it lies. A car that
falls into the sea or through the ground comes back on the nearest street on land (else the last place it stood on its
wheels), and stays yours: owner, plates, upgrades and paint are kept.

## Rayan's Citroën C3

His own car from the start: white with a red roof, parked by Ilyas's door on a new game, registered, his to keep. Paint
it at any workshop; the **Roof & trim colour** category changes the roof, mirror shells and fog lamp rings (red, black, cyan,
white, orange, yellow, blue, grey).

## The Tesla

- **One** Tesla in the city (a low, sharp-edged electric sports car, 4.4 m long; since 0.49.0 the owner's own 3D model, with dark tinted glass), rare: it appears only **after Act 1** and once Rayan is **character level 8**, at one
  of five upmarket kerbs (Malabata's sea front, the Marina, Californie, Boulevard Mohammed VI by the Corniche hotels,
  the Vieille Montagne), a new place each game day.
- Its lock is always the **hardened electronic** one: hack it with WAiNK.
- **The tracker:** 12 seconds after a stolen Tesla moves off, it calls the police (2 stars, "The Tesla's tracker has told
  the police where you are"), and while you are wanted in it the police always know where you are: a respray will not
  lose them. Registered, it **keeps the tracker** until **Mourad's workshop** takes it out (**Take out the tracker**,
  25 000 DH).
- **Autopilot:** set a destination in the phone's **Maps**, then **Maps > Autopilot**: the car drives the GPS route by
  itself (keeps its lane, slows for corners, brakes for what is ahead, parked and police cars included). At the destination it brakes to a stop, then hands back. Steering, braking or the handbrake takes over.

## Headlights

R3 on a controller (CH + / CH − on the remote) cycles **Auto / Dipped / High beam / Off**. Brake and reversing lights
work by themselves.

## The car radio

The radio plays **your own** music and radio stations through My PC's **MyMusic** (favourite stations and playlists made
in MyMusic on the desktop); without MyMusic the radio buttons do nothing.

- Controller in a vehicle: **X** play / pause, **R** next, **D-pad ▼** previous, **D-pad ▲** Radio / Playlists,
  **hold L** for the radio wheel (point with the right stick, let go to tune). Remote: **Pause menu > Radio**.
- Settings > Audio: **Radio on when I get in** and **Stop the music when I quit**.
- The phone connects to every vehicle: music from the phone's **Music** app plays through the car's speakers. It is **one player**: what the phone or the radio chose is what the other shows.
- **It remembers your last ride.** Getting into a car never starts music by itself. If music was playing when you left the last car, it goes on (same station or song, not tuned again); if it was stopped, it stays stopped on the same station or song, the top line names it, and **X** carries on with it. This holds across different cars and when you quit and come back.

## Two-wheelers, buses and trucks

Scooters and motorbikes: ZR throttle, ZL brake, B rear brake, he leans into corners; a hard hit throws him off. Buses
and trucks are heavy and slow (0-50 km/h in ~10 s, top ~83-94 km/h); no respray or inDrive rides in them.
