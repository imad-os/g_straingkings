# The police career

[Back to the guide](README.md)

A second way to play: you are an officer of Tangier's police. It is a career of its own with **its own save**; the crime
story is untouched. Start it from the title screen (**Police career**); go back with **Street life**. The game shows the
real Moroccan police arm patch and the Sûreté Nationale livery; every person in it (the commissioner, colleagues) is
invented. Source: `src/sim/career.js`, `src/sim/cop.js`, `src/sim/uniforms.js`, `assets/missions/police*.json`.

## Where to start

A new police career starts **at the police station** (the Commissariat in Marchan) in uniform. There are **three
stations** (shield icon on the maps): Marchan, one in the west and one in the east ([Places](places.md#police-stations)).
At a station's door press **A / OK** for its screen: five rows, each with its current value under the name; the choices
open in the panel on the right (OK there takes one, B goes back to the rows):

| Row | Does |
|---|---|
| **Shift** | Off duty / on duty for how long and the pay so far. OK starts the shift (it also issues your role's kit) or ends it and pays. A shift is counted in game hours (1 game hour = 1 real minute) |
| **Role and uniform** | The 8 units (by rank, below) and **Civilian clothes**; ✓ = the one you wear. Choosing a role puts on its uniform, picks its vehicle and issues its kit |
| **Patrol car** | The 4 patrol cars (by rank): take another one than your role's, parked outside |
| **Armoury** | **Issue my role's kit**, or one item: service pistol, baton, body armour (Cadet), shotgun (Senior Officer), submachine gun (Sergeant), assault rifle (Lieutenant). Free, with full ammunition |
| **Service record** | Your rank and XP; the panel shows arrests, traffic stops, calls, pursuits, failed calls, shifts |

**Each role's vehicle and kit** (the vehicle is the best your rank allows, else the patrol car):

| Role | Vehicle | Kit |
|---|---|---|
| Urban, summer, traffic, motorcycle squad, tourist police | Patrol car | Service pistol, baton |
| Judicial police | Pursuit car (unmarked) | Service pistol, body armour |
| Anti-gang brigade | Patrol SUV | Service pistol, shotgun, submachine gun, body armour |
| Intervention group | Patrol SUV | Service pistol, assault rifle, body armour |

There is no police motorbike yet: the motorcycle squad drives the patrol car.

## Ranks, XP and pay

| Rank | Police XP needed | Salary per game hour on shift |
|---|---|---|
| Cadet | 0 | 60 DH |
| Officer | 600 | 85 DH |
| Senior Officer | 1 600 | 115 DH |
| Sergeant | 3 200 | 150 DH |
| Lieutenant | 5 600 | 200 DH |

- **A shift** pays the salary of your rank for each game hour worked, plus **40 police XP per game hour**, when you end it
  at a station ("Shift over: +… DH, +… police XP"). An 8-hour shift is 8 real minutes.
- **Calls** and **arrests** pay XP (and money on a shift); the **daily case** pays the most (below).
- Promotion is automatic when your XP reaches the next rank ("Promoted: …"). XP can be lost (going rogue), and then the
  rank can drop too.
- The HUD shows your rank, XP bar, on / off duty and the shift clock instead of the wanted stars; the minimap is square.

## Uniforms (station rows)

| Uniform | From rank |
|---|---|
| Urban police (navy jacket, cap) | Cadet |
| Urban police · summer (white shirt, navy tie) | Cadet |
| Traffic police (white, white gloves and belt) | Cadet |
| Motorcycle squad (white helmet) | Officer |
| Tourist police (orange reflective vest) | Officer |
| Judicial police (plain clothes, black POLICE vest) | Senior Officer |
| Anti-gang brigade (helmet, balaclava, plate carrier) | Sergeant |
| Intervention group (black, cap, tactical vest) | Lieutenant |

## Patrol cars (station rows)

| Car | From rank |
|---|---|
| Patrol car (white saloon) | Cadet |
| Patrol SUV (black) | Senior Officer |
| Pursuit car | Sergeant |
| Rapid response coupé | Lieutenant |

Only **your own patrol car** can be driven: colleagues' police cars stay theirs ("A colleague's car. Take your own patrol
car at the station."). **The police drones (the quadcopter and the RC plane) come with the patrol car**: open its trunk like any of your own
cars ([Drones](drones.md#launching-a-drone)). You do not need to buy them. With the issued gun in your hand, **ZR** beside the patrol car
still opens the trunk, as long as you are not aiming (ZL) and nobody hostile is within 35 m; otherwise ZR fires. The police drone reaches **900 m** from where you
launch it (a bought drone: 500 m); farther and the signal is lost.

**It is your car.** The game saves where you left it (or where you are driving it), its kind and its condition, and it is there when you come back. You have one only: taking another at the station replaces it. It is on both maps (blue), and in the phone under **WAiNK > My vehicles**, where **Bring it to me** delivers it to your street for free.

**You always have a patrol car on shift.** When your shift starts, your patrol car waits on the road outside the police station. If you
have none (or it was wrecked), a new one is parked outside the nearest station within a few seconds. It is shown on the
minimap and the city map as a **blue car with a red and blue light bar**. Far from it? Phone > **Dispatch > Patrol car >
Bring it to me** parks it on the street next to you. You can still pick another model at the station.

**Siren and light bar:** in your patrol car (or any police car), **tap the horn button** (L3 by default) to switch the siren
and the flashing lights on or off. **Hold** it for the horn.

## Dispatch calls

**What you find there** (the call card tells you what to do next):

| Call | What they are doing | When they notice you |
| --- | --- | --- |
| Robbery | Holding up a passer-by with a gun or knife | Runs, or turns on you |
| Street fight | Two men hitting each other | Stop, run or attack |
| Bag snatcher | Pulling a bag from someone's hands | Runs through the streets |
| Car vandal | Smashing a parked car with a bat | Runs, or comes at you |
| Stolen vehicle | Breaking into a car | Drives off: ram it, shoot it, box it in or stay on it until it gives out |
| Suspicious person | Trying a car's doors | Often stops, may run |
| Armed criminal | Two men shooting in the street | Shoot it out |

**Cuffing** is done on foot: get out of the car, go up to a suspect with hands up (or on the ground) and give the order.
You put the handcuffs on (someone out cold is lifted to his feet first), then take him in (below).

- **On shift**, dispatch offers a call every **45-110 seconds**, 180-480 m away, of any kind. **Off duty**, a crime
  happens near you every 150-260 s (70-150 m away, only the lighter kinds); off duty a call pays XP only.
- A call shows on the call card (with its distance and the seconds left to take it), the minimap (a beacon) and the
  phone's **Dispatch** app. Take it with a **quick tap of ▶** (on foot or at the wheel), the **command wheel → Take the
  call** (hold ▶), or **Dispatch > Take the call** (or **Decline** there); the GPS is set. An offered call expires
  (another unit takes it), and it goes when a case of the day begins.
- With two suspects, the card counts them as you book them (1 / 2 arrested). One booked and the other gone still
  closes the call, at half pay.
- **Taking them in:** an arrested suspect from a call is **in your custody**: cuffed, he walks behind you, and he gets
  into your car when you drive off within 14 m of him (he gets out with you). The GPS goes to the nearest police station,
  and the call card shows "1 in custody · station … m". At a station (within ~30 m of its door, on foot or stopped in the
  car) everyone in your custody is **booked** ("Booked at the station: 2 in the cells"), and that closes the call with its
  pay and XP. A call is not dropped for being far from the scene while you take them in. In a case of the day the arrest
  still books the suspect on the spot (a police car comes for him).

| Call | Suspects | Pay on shift | XP |
|---|---|---|---|
| Robbery in progress | 1, criminal, pistol or knife | 320 DH | 140 |
| Street fight | 2, aggressive, fists | 220 DH | 100 |
| Stolen vehicle | 1, criminal, fists or knife | 280 DH | 130 |
| Bag snatcher | 1, criminal, no weapon | 240 DH | 115 |
| Car vandal | 1, aggressive, a bat | 200 DH | 95 |
| Suspicious person | 1, cooperative or aggressive | 140 DH | 70 |
| Armed criminal | 2, criminal, pistol or rifle | 520 DH | 220 |

Suspects are **cooperative** (obey), **nervous** (run when ordered; chase and tackle them) or **criminal** (fight or
shoot). Force against a suspect of your call is your job, not misconduct: that includes shooting at them from a
distance and ramming their car, on a call's scene or in a case of the day.

**Suspects are never killed.** In the police career, a suspect of a call or a case is never killed, whoever hurts him
(your shots, your fists, a colleague's shots, fire, a car):

- Shot in the **legs** (below the hips, with free aim): he goes down at once.
- Shot in an **arm** (wide of the chest): his weapon falls from his hand; if he was fighting, he gives up (hands up).
- Hit anywhere else, by shots or blows: he flinches, and once worn down he falls **out cold** ("Suspect down and
  subdued: cuff him"). With aim assist on, your shots go to the body: that works too, it only takes a few more.
- On the ground he stays alive: he lies there stirring, an arm and a knee moving. Orders like Hands up do nothing ("Out
  cold on the ground: cuff him"). **Cuff** or **Arrest** him there; a few seconds later he comes round and stands up in
  cuffs. Left alone for about a minute and a half, he comes round by himself and runs again (or stands, if cooperative).
- With several suspects, you can put them all down, then cuff and arrest them one by one and take them all to the station.
- Blows on a suspect who is already out cold, in cuffs or in custody are misconduct (the blow that put him down is not).

## The command wheel

**Hold ▶** (D-pad right; Settings > Controls > Police moves it), choose with the **right stick**, **let go of ▶** to
give the order (the D-pad moves the pointer too). It works on foot and at the wheel. A quick tap of ▶ takes an offered call, else does what ▶ does on its own. With the remote: **Pause menu > Police wheel** (on foot or at the wheel; anywhere else it says so).

| Order | Use |
|---|---|
| Stop! | Stops a person (civilians stop for you for a moment) |
| Hands up | Then cuff |
| Get down | Then cuff |
| Cuff | Needs hands up or on the ground first (or out cold) |
| Search | After cuffing; may find a knife, stolen phones, a pistol or contraband cigarettes |
| Arrest | After cuffing, or straight away on a suspect with hands up, on the ground or out cold (cuffs him too): on a call he is in your custody, take him to a police station; the call pays when he is booked there. In a case of the day a police car comes for him |
| Take the call | Accept the offered dispatch call |
| Backup | Officers come to your side |
| Let go | From a few steps: frees a stopped or cooperative suspect who was searched and found clean (not in a story case, not one carrying something). Counts as dealt with: half the XP, no pay when nobody was arrested |

Talking to people as an officer adds orders (stop, papers, frisk). Colleagues greet you in the street.

A call you leave ends by itself: more than 400 m from the scene and every suspect for a minute (not while you take arrested suspects to a station), it goes to someone else. Dying or being arrested ends the call too.

## Misconduct and going rogue

An officer is **never wanted**: a crime you commit (a punch, a shot, a killing, a stolen car...) is **misconduct** on
your record ("An officer does not do that"). Enough of it (a killing counts much more than a punch) and you go
**rogue**: your colleagues turn on you and the normal wanted system hunts you. When they lose you, it goes on your
record: **−300 police XP**. Dying or being arrested while rogue ends the hunt instead (the hospital or the bail is the price, no XP taken). Force is part of the job only against a **suspect still free** on your call: hitting, shooting or running over a bystander or a fellow officer next to one is misconduct. Today misconduct has no other ladder (reprimand, suspension, demotion are not in the game yet).

What an officer does not have: gun dealers, drone shops, respray garages, fight halls, street races, businesses, night
clubs, the **Ghost** and **Cop Scanner** apps, the crime story's missions. What both careers keep: Salma, Glovo, inDrive,
the Tesla, clothes shops, cafés, the phone's other apps.

## The case of the day (c1-c9)

Once a **game day**, while you are **on shift**, not rogue and not on a call, **Commissioner Haddou** calls you on WhatUp:
a case waits at the station's door. Each case is the other side of a crime-story mission: the same places and people,
the criminals played by the game. Its marker is at the station; press A / OK there. The cases come in order; after c9
there are no more cases yet. c1-c5 mirror crime-story missions; c6-c9 (0.56.0) are new, with the police launch at sea, the police plane, the drone and the helicopter.

**Where to see it:** the phone's **Dispatch** app (and **Agenda**) shows **Case of the day** with its number (1 / 9), its
title and what to do now: while it runs, the current objective; otherwise why it waits (start your shift, done for today,
finish your call first) or "The commissioner is waiting at the police station" (A sets the GPS to the station). Agenda also
lists all nine cases: done (✓), running (●), next, or locked.

| Case | Mirror of | What you do | Pay |
|---|---|---|---|
| c1 **Stolen to Order** | m2 The Export List | Drive to where the grey saloon was taken, **film it from the drone** as it drives off, follow it to the garage, arrest the garage crew (hold ▶: hands up, then arrest) | +3 500 DH, +450 XP |
| c2 **Exchange Alarm** | m12 Cash Exchange | Silent alarm at the exchange office on Boulevard Pasteur: stop the robbers, stop the getaway car, arrest the driver | +4 000 DH, +550 XP |
| c3 **Follow the Money** | m6 Follow the Money | Drive towards Iberia, film the red hatchback from the drone, follow it to the handover, arrest the men there | +3 500 DH, +500 XP |
| c4 **The Deal** | m13 Bad Deal | Join the anti-gang brigade at a weapons deal in the east and arrest the buyers (a brigade officer down does not fail the case) | +5 000 DH, +700 XP |
| c5 **Air Support** | m14 Hamza | Get into the **police helicopter**, keep Hamza's white hatchback in sight from the air until a roadblock stops it, land on the street within 70 m of the car (or land farther off and walk to it), get out, arrest Hamza and his man | +6 000 DH, +900 XP |
| c6 **Night at the Port** | (new) | Drive to the old port's quay, **film the smugglers' skiff from the drone**, then take the **police launch** moored there and stay alongside the skiff (within 14 m for 4 s) before it reaches the open sea: they stop. Lead it back to the quay (it follows your launch), step ashore, arrest the smugglers. Too slow and it gets away | +5 500 DH, +800 XP |
| c7 **Over the Strait** | (new) | Get to the airport (a police helicopter waits by the station), take the **police plane** on the apron, fly out over the Strait and keep the go-fast boat in sight from the plane (within 450 m, about 25 s) until the navy stops it, then land back in one piece and get out. A crashed or ditched plane fails the case | +6 000 DH, +850 XP |
| c8 **The Courier** | (new) | Drive towards the medina, **film the white van from the drone**, follow it to where it stops, then ram it until it stops (the takedown bar), arrest the courier | +5 000 DH, +750 XP |
| c9 **Sea Chase** | (new) | Get into the **police helicopter**, keep the red speedboat in sight from the air as it runs across the bay, follow it to the beach where it lands, land there, get out and arrest the crew | +7 000 DH, +950 XP |

Inspector Benali works the cases with you. A failed case can be started again.

## Not in the game yet

Traffic stops (ID, licence, ticket), car pursuits of a suspect driving off, a misconduct ladder, more cases (Act 2's
heists from the police side). See `todo.md` ("Police career").
