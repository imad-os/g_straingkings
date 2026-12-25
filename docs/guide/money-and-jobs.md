# Money and jobs

[Back to the guide](README.md)

Money is in **dirhams (DH)**, shown top right. There is no bank account to put it in: all your money is **cash**. The
phone's **BuckMe** app shows the cash, money in and out, and every payment with its reason (job payment, takings, gun
dealer, hospital bill, tow truck...). Prices: `src/sim/econ.js`, `src/sim/shops.js`, `src/sim/jobs.js`, `src/sim/gigs.js`.

## Ways to earn (crime story)

| Way | Where | Pays |
|---|---|---|
| Story missions | mission markers | 4 000 - 375 000 each ([The crime story](crime-story.md)) |
| The export list | Mourad's garage | 15 000 - 46 500 a car |
| Courier runs | Colis Rapide offices | ~650 - 1 250 a parcel (more for express / fragile) |
| Street races | 6 race starts | 18 000 / 7 000 / 3 000 by place |
| Fight halls | 20 halls, at night | 1 500 - 9 600 a fight (more in later halls) |
| Businesses | cafés, Le Phare | 12 000 - 60 000 a day into their safe |
| Glovo / inDrive | phone | small fares, tips |
| Ghost contracts | phone (18+) | 4 000 - 18 000+ |
| Spy contracts | drone shops | 7 500 - 11 000 |
| Drone circuit medals | parks and avenues | 900 - 3 400 once per medal |
| Nadia's jobs | WhatUp (Mature content) | |

In the police career the money comes from shifts, calls and the daily case ([The police career](police-career.md)).

## What costs money

- **Hospital** (you went down): 1 500 DH + 10 % of your cash. **Arrest** (bail): 2 500 DH + 10 % of your cash, and your
  guns and petrol bombs are taken. Never more than you have.
- Weapons, ammunition and vests, cars' papers, repairs, paint and upgrades, garages and parking spots, a safehouse, the
  businesses, clothes, food and drinks, drones, the tow truck, Salma's gifts and dinners, the VIP area of a club (500 DH),
  a witness's silence (200 DH), an inDrive ride you order as a passenger, Scooter Bros bringing your car (250 DH).

## The export list (Mourad's garage)

Mourad's garage is on Avenue Mohammed VI by the port. **On foot** at his door, A / OK shows the list: **three wanted
cars** (a body and a colour: Hatchback, Saloon, Van, Pickup or SUV). Steal one of them and **drive it into his
workshop**: the row **Sell this car to Mourad** sells it (he keeps the car). He does not take your own registered cars; the client of a Ghost "steal" job does not either. Base prices: hatchback 15 000, van 21 000,
saloon 24 000, pickup 30 000, SUV 39 000 DH, plus up to 7 500. When a new car goes on the list, Mourad writes on WhatUp.
The phone's **WAiNK** tells you whether a car you point at is on today's list and what it is worth.

## Courier runs (Colis Rapide)

Three Colis Rapide offices (yellow sign; the first at Place de France), open **07:00-22:00**. Inside, at the counter,
take a delivery **on foot**: a parcel to a street across town against the clock. Pay = 250 DH + 0.45 DH a metre (a
0.9-2.2 km run pays roughly 650-1 250 DH).

| Kind | |
|---|---|
| A parcel | the normal run |
| Express parcel | a quarter less time, 60 % more pay |
| Fragile parcel | 35 % more pay, but it breaks if you get hurt on the way |

Late = refused, no pay. Each office offers some of the three kinds.

## Street races and rivals

Six race starts: **the Corniche**, **the mountain road** and four more spread over the city (on the maps as Street races). In
a car, stop on the start and press A / OK (**Start the race**). **Three rival cars** wait lined up at every start
whenever you come within 180 m, and race the same route. Follow the checkpoints to the finish, 2-3.5 km away. The prize
goes by your place: **1st 18 000, 2nd 7 000, 3rd 3 000 DH**, last of four: nothing. Leaving the car ends the race. Your
best time is kept.

## Fight halls

**20 indoor fight halls**: **Le Hangar** (on the port road, below the Kasbah) and 19 more (La Fosse, Le Dock, L'Arène...). Open
**20:00-04:00** only. Inside, talk to the promoter (**Fight**): bare knuckles, no weapons, **five fighters** one after
the other, each harder, for a purse. Knock him down to win; step out of the circle and you forfeit; knocked out, you get
up (no hospital) and can try again. After the fifth you are champion and defend the title. Purses in the first hall:
1 500, 2 700, 4 200, 6 000, 9 600 DH; each later hall is a little harder and pays a little more (up to about +66 %).
A ring win gives 75 Focus XP.

## Businesses

Bought once, a business **pays every day into its own safe**; go there and **Collect the takings** (at the till or the
safe). A day's takings come with **20 minutes of play** (sleeping counts half a day), and the safe holds **three days**:
when it is full, the manager writes on WhatUp and the money stops growing. Each business has **two improvements** that
raise its daily takings. Businesses for sale show a $ on the maps and in the phone's Maps (Businesses).

| Business | Price | A day | Improvements |
|---|---|---|---|
| **Le Phare** (club, the Corniche) | 1 600 000 | 60 000 | Sound system 140 000 (+35 %), VIP lounge 260 000 (+50 %) |
| **Café Zarqa** (over the strait, Marchan) | 380 000 | 14 000 | A bigger terrace 55 000 (+40 %), Espresso machine 32 000 (+25 %) |
| **Café Nejma** (Centre-ville) | 320 000 | 12 000 | A bigger terrace 48 000 (+40 %), Pastry counter 28 000 (+30 %) |
| 8 more cafés (Café Riad, Marhaba, Ouarda...) | 289 000-537 000 | ~3.7-4.3 % of the price (10 800-22 100) | two of: terrace, espresso, pastry (44 000-81 000 each) |

- Le Phare is for sale only after Act 1, and the Act 2 mission **Le Phare** gives it to you anyway.
- The eight other cafés were left at 2 500 DH by mistake until 0.44.2; they now cost about what Zarqa and Nejma cost.
  A café you already bought stays yours.
- Not in the police career.

## Gig apps: Glovo, inDrive, Ghost

Open the app on the phone and go **Online**: offers come every 15-35 seconds while you are free; each waits about a
minute. One gig at a time, and none during a story mission or another side job.

- **Glovo** (food orders, groceries): pick the order up at the shop on foot (walk into the doorway), take it to the
  client's street; the client waits on the pavement, never in the road, and you hand it over on foot. Pay ~55 DH + 0.12 DH a metre
  (+25 for groceries); a tip (up to 20 %) when it is quick and nothing was knocked about.
- **inDrive** (rides; needs a car, not a two-wheeler): the passenger names a fare; you can **ask more** (+15 %: they
  accept 7 times in 10; +30 %: 4 in 10, or they pick another driver). Pay ~70 DH + 0.15 DH a metre. A passenger thrown
  about, or seeing the police, wants out and does not pay. inDrive also lets you **order a petit taxi** as a passenger
  ([The phone](phone.md#indrive)).
- **Ghost** (18+ only, not for an officer; mostly at night): contracts for far more money: a **hit** (a man and his guard
  on a street, 12 000-18 000), a **car to deliver** (a body and colour to a drop, about 1.25-1.65× the export price), a
  **package run** (4 000 + 2 DH a metre; the police may have been tipped off), **debt collection** (6 000-9 000: hurt
  him, don't kill him), and at night at a club: **protection money** (8 000-12 000), a **VIP deal** (12 000-16 000),
  **photos** (9 000-13 000, Mature content). With drones you own, Ghost also offers the [spy contracts](drones.md#spy-contracts)
  and a **roof drop** with the quadcopter.

## Spy contracts and drone medals

See [Drones](drones.md).
