# Fighting, weapons and the police

[Back to the guide](README.md)

Sources: `src/sim/combat.js`, `src/sim/fight/`, `src/sim/shops.js` (`GOODS`), `src/sim/police.js`, `src/sim/agents.js`,
`COMBAT.md`. This page is about the **crime story**; an officer is never wanted ([The police career](police-career.md#misconduct-and-going-rogue)).

## Fists and kicks

- **Y** strikes: a jab, a cross, and a third heavier blow if you keep the combo going. A short lunge punch reaches about
  2 m. The fists turn to the nearest target by themselves.
- **X** kicks (with empty hands and someone in reach in front): a quick body kick, a long round kick from about 2 m,
  a high finishing kick at the end of a chain.
- People take about two combos before they go down. Hit someone and they stagger, then run, cower or fight back.
- With the **remote**, OK attacks the nearest enemy within reach, aimed for you.
- Fist fights in the [fight halls](money-and-jobs.md#fight-halls) pay purses.

## Weapons

**L / R** (remote CH − / CH +) step through what you carry, in this order: fists, knife, bat, pistol, pump shotgun,
SMG, assault rifle, petrol bombs. **ZL** aims over the shoulder (a crosshair; the right stick aims), **ZR** fires.
Aim assist and the crosshair are in Settings > Controls > Aiming.

| Weapon | Notes |
|---|---|
| Fists | always |
| Bat | a swing, quiet |
| Knife | silent: nobody hears it |
| Pistol | 12 a magazine |
| SMG | automatic, 30 a magazine |
| Pump shotgun | 8 pellets a shot, 6 in the tube: brutal up close, useless far away |
| Assault rifle | automatic, 30 a magazine, long reach |
| Petrol bomb | thrown with the fire button; sets the ground and anyone in it alight; up to 10 |

The story gives you a pistol and a bat in **A Message for Saha** (m3) and an SMG in **Bad Deal** (m13).

## Gun dealers

Two dealers (crime story only), open day and night, gun icon on the maps. Inside, **See the goods**:

- **Hakim's back room** (sign "HAKIM · QUINCAILLERIE", south-west, near Casabarata): everything.
- **Driss** (the second dealer, sign "DRISS", in the south-east of the city): all but one of Hakim's items (a weapon
  with its rounds counts as one item).

| Item | Price (DH) |
|---|---|
| Bat | 300 |
| Knife | 400 |
| Pistol (with 24 rounds) | 9 000 |
| Pistol rounds ×24 | 600 |
| SMG (with 60 rounds) | 28 000 |
| SMG rounds ×60 | 1 200 |
| Pump shotgun (with 18 shells) | 22 000 |
| Shotgun shells ×12 | 900 |
| Assault rifle (with 90 rounds) | 55 000 |
| Rifle rounds ×60 | 1 800 |
| Petrol bombs ×3 | 600 |
| Bulletproof vest (100 armour) | 7 500 |

Rounds need the weapon first ("Buy the weapon first"). **An arrest takes away all your guns and petrol bombs.**
Armour shows as a shield on the HUD and wears out.

## Wanted stars

A crime seen by an officer, a police unit or the helicopter's light counts at once; otherwise a **witness** may call
(below) and the stars come a few seconds later. Each crime has points and a minimum of stars; points add up while you are
wanted: 1 star at 1 point, 2 at 4, 3 at 9, 4 at 18, 5 at 32.

| Crime | Points | At least |
|---|---|---|
| A punch / a swing at someone | 1 | 1 star |
| A gunshot heard | 1 | 1 star (2 if an officer hears it) |
| Someone shot (wounded) | 1.5 | 1 |
| Someone killed | 2.5 | 2 |
| An attack on an officer (punch, shot, his car rammed) | 3 | 2 |
| An officer killed | 7 | 3 |
| A car taken from its driver | 1 | 1 |
| A parked car stolen (only seen from close by) | 1 | 1 |
| A police car taken | 2 | 1 (2 in front of an officer) |
| Someone knocked down by your car | 1 | 1 |
| Someone killed by your car | 2.5 | 1 |
| Cars rammed on purpose (a second hard knock within 20 s) | 0.8 | 1 |

Speeding and an accidental crash are not crimes.

| Stars | Who comes | Out of sight to lose them |
|---|---|---|
| 1 | one patrol car, officers who try to arrest you | 30 s |
| 2 | two cars; they shoot | 45 s |
| 3 | three cars working together (one follows, one cuts you off, one from the side), roadblocks, the anti-gang brigade, ramming | 75 s |
| 4 | five cars with the intervention unit's van, the **helicopter** with its searchlight | 115 s |
| 5 | **the army**: up to seven vehicles, army roadblocks, the helicopter with a marksman | 170 s |

Police cars take the shortest way through the streets, ram your car's rear quarter (PIT), and on foot work as a team.
Roadblocks come every 13-28 s at higher levels.

## Losing the police

- **Stay out of sight** of every unit and of the helicopter's light for the search time above (the stars flash while they
  search). They search a **red circle** round where you were last seen: hiding **inside it takes far longer**, so get out
  of it first ("Get out of the red circle on the map").
- **A new colour at a workshop**, if they did not see you drive in ([Vehicles](vehicles.md#workshops-repair-paint-upgrades)).
  Not in a tracked Tesla.
- The first car drives **straight to the place that was reported**, or where they last saw you, before it searches (since 0.85.0). Do not wait there.
  If cars cannot drive up to it (a lane, a side street), they stop as near as they can and the officers **run the rest on foot**, along the streets.
- A witness's description matters: change clothes / car or colour and their search runs out sooner.
- **Salma's alibi** (when she is your girlfriend, at 1-2 stars, once a day): ask her on WhatUp.
- The phone's **Cop Scanner** app tells you who is after you, where, and how long the search has left.

## Witnesses

A crime with no officer near is seen by a passer-by: they stop, turn away and **call the police** (a red ring on the
minimap, "Someone saw you: a witness is calling the police"). The call takes 5-9 seconds and sends the police to where
they saw you, with a description of you (on foot or the vehicle and its colour). Stop the call by:

- **aiming a gun** at them,
- **hurting** them,
- **talking**: frighten them into silence, or **bribe** them (200 DH) ("The witness will not call").

## Down or arrested

- **Hospital** (health at 0): you wake at the nearest hospital, minus 1 500 DH + 10 % of your cash (before 0.47.0 this was shown but never taken).
- **Arrested**: a night at the police station, minus 2 500 DH + 10 % of your cash, **and your guns are gone**.
- Either way a gig, a side job, a date or a police call under way ends.
- Either way the chase is over: for 12 seconds nothing you did before counts. Dying or being arrested also loses the XP
  you had towards the next character level (the level itself stays). A story mission under way fails.
