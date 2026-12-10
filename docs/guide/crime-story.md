# The crime story

[Back to the guide](README.md)

Rayan comes back to Tangier after five years in a Spanish cell. His younger brother **Ilyas** owes the **Saha crew**,
and four fictional powers fight over the city: the **Harbour Union** (the port's smugglers, El Haj Tarik), the **Saha
crew** (the street crew of the south quarters, Driss and Hamza), **the Consortium** (developers, Monsieur Lahlou) and
**Brigade Nine** (a crooked police unit, Inspector Benali). Every person, gang and business is invented.

Data: `assets/missions/act1.json`, `act2.json` (+ `.en.json` texts); engine `src/sim/missions.js`.

## How missions work

- The missions are played **in order**: passing one unlocks the next. There is no choice of order.
- The next mission waits at its **marker**: a gold beam of light. Walk into it (or stop beside it in a car) and press
  **A / OK** ("Start"). Two missions (**Back in Town** and **Saha's Answer**) start by themselves, as soon as you are not
  wanted.
- The marker is on the minimap and the city map; **D-pad ▼** (the GPS action) puts the next mission on the GPS or takes it
  off. The phone's **Missions** app and **Pause menu > Missions** list every mission so far with its briefing, where it is
  and what it paid; choosing one there follows it on the GPS.
- A mission **fails** when you go down (hospital) or are arrested, the mission's car is lost, one of your people falls,
  a clock runs out, the man you tail sees you or gets away, or a load breaks. Start it again at its marker.
- Cutscenes play in the engine; **OK / Back** skips one.
- Money below is what the mission changes your cash by (the "pay" steps). Some dialogue lines still say older, smaller
  sums (for example Benali's "five thousand"); the money that moves is the figure here.

## Act 1: Back in Town (m1-m16)

| # | Mission | Starts | What you do | Money |
|---|---|---|---|---|
| m1 | **Back in Town** | by itself at the start | Take any car (walk up to one, A / OK) and drive to Ilyas on Rue de la Kasbah | +4 000 |
| m2 | **The Export List** | Ilyas's flat | Steal the grey saloon on Rue du Mexique near Boulevard Pasteur, lose the police (1 star) and deliver it to Mourad's garage on Avenue Mohammed VI by the port | +12 000 |
| m3 | **A Message for Saha** | Mourad's garage | Mourad gives you a **pistol** (36 rounds), a **bat** and a vest (60 armour). Find the Saha crew on the old mountain road in Dradeb, take them down, lose 2 stars | +16 000 |
| m4 | **Wheelman** | Mourad's garage | Pick up Yassine, get him to the Kasbah gate before the clock runs out, wait for him, bring him back to the garage | +9 500 |
| m5 | **Hot Wheels** | Mourad's garage | Steal the black SUV in front of the hotel on the Corniche, lose 2 stars, deliver it to Mourad's garage | +20 000 |
| m6 | **Follow the Money** | Ilyas's flat | Find the Saha collector's red hatchback in Iberia and tail him to their stash: not too close, never lose him | +6 500 |
| m7 | **The Stash** | Ilyas's flat | At night: the stash house in Dradeb, take out three guards, grab the money, lose 2 stars, back to Ilyas's flat | +48 000 |
| m8 | **Harbour Talk** | Mourad's garage | Midnight: meet El Haj Tarik on the quay | +4 000 |
| m9 | **Fragile** | by the port | Drive Tarik's van with thirty crates to a warehouse in Charf, against the clock: every knock breaks part of the load | +24 000 |
| m10 | **Saha's Answer** | by itself | Saha has taken Ilyas: catch the black saloon near Casabarata and ram it until it stops, deal with the kidnappers, take Ilyas home | +12 000 |
| m11 | **The Inside Man** | Boulevard Pasteur | Nadia's plan for the bureau de change: steal the navy saloon in Iberia and park it on the street behind the bureau | 0 |
| m12 | **Cash Exchange** | Boulevard Pasteur | Walk into the bureau de change, stay inside while the safe is emptied, run to the getaway car, lose the police (2 then 3 stars), bring the money to Mourad's garage | +48 000 |
| m13 | **Bad Deal** | Mourad's garage | Take the **SMG** (60 rounds) and meet a buyer in Malabata by the new hotels; it is a trap: fight your way out, lose 3 stars | 0 |
| m14 | **Hamza** | Ilyas's flat | Hamza's white hatchback outside the café in Dradeb: when he runs, ram him until his car stops, then finish Hamza and his friend; lose 2 stars | +16 000 |
| m15 | **The Cut** | Ilyas's flat | Evening: Inspector Benali of Brigade Nine is waiting. He wants a third of everything; you pay | −40 000 |
| m16 | **Forty Thousand** | Ilyas's flat | Pick up Ilyas, drive to the Kasbah to meet Driss (you pay for Hamza's mother); then drive to Ibn Battouta airport, get past security to the **Cessna**, take off along the runway, fly over the Kasbah, set the plane down on the water off the beach east of the port, swim ashore to Ilyas. The bag is recovered. **End of Act One** | −80 000, then +120 000 |

After Act 1: **Le Phare** (the club on the Corniche) is for sale (Act 2's first mission gives it to you anyway), and the
**Tesla** can appear once Rayan is also at character level 8 ([Vehicles](vehicles.md#the-tesla)).

## Act 2: Nights on the Corniche (m17-m33)

Rayan runs a club on the Corniche as the Harbour Union's front, pays Brigade Nine, pulls three heists with their prep
jobs, and finds out who sold him five years ago. New people: Leila (Le Phare's manager), Rais Samir (the boat), Karim
(the jeweller's night guard), Monsieur Lahlou (the Consortium).

New kinds of step in Act 2: photos with the phone's **Camera** app, **sneaking** past guards (a "Seen" meter fills when
they see you: then the mission fails or the alarm rings), **disguises** (a guard's or a soldier's uniform: they let you
pass unless you come close), **the safe's dial**, the **boat**, **swimming**, the **helicopter**, the **split** of a
heist's take with the crew.

| # | Mission | Starts | What you do | Money |
|---|---|---|---|---|
| m17 | **Le Phare** | the port | El Haj Tarik gives you **Le Phare** (yours from now: a business that pays every day). Drive to it on the Corniche | +16 000 |
| m18 | **Opening Night** | Le Phare | Throw the Saha crew off the terrace, then take Tarik his first envelope at the port | +24 000 |
| m19 | **Night Crossing** | the port quay | Rais Samir's speedboat: take the wheel (A), pass two marks in the harbour (ZR faster, ZL slower), stop by a floating bale, dive in (A) and swim to it, climb back aboard, cross the bay to the cove past Malabata, lose the coast guard, bring the boat back into the port and step ashore by the quay | +48 000 |
| m20 | **The Weekly** | Ilyas's flat | Pay Benali his weekly by the Corniche, then tail his car (not too close) to Brigade Nine's garage behind the old abattoir | −80 000, then +12 000 |
| m21 | **Eyes on the Jeweller** | Centre-ville (Café Nejma) | Photograph the front of Bijouterie Al Yaqout (phone > Camera), then the alley behind it; then tail the jeweller's runner by car | +8 000 |
| m22 | **Wheels** | Centre-ville | Steal the black saloon in Iberia (1 star), hide it in the lane behind the jeweller's | +12 000 |
| m23 | **The Inside Man** | Centre-ville | Meet Karim on the Rue de Fès and buy his help | −120 000 |
| m24 | **Al Yaqout** | Centre-ville | Friday night: reach the back door unseen past two guards, open the safe (dial), reach the getaway car, lose the police, bring the jewels to Hamza's lock-up by the port. Take 600 000: Hamza 25 %, Karim 10 %, Tarik 15 % | +300 000 (your half) |
| m25 | **Two Fires** | Le Phare | For Lahlou: slip into the Saha yard unseen (plant his phone in Driss's car), then get out of the Saha's streets | +40 000 |
| m26 | **The Uniform** | Centre-ville | Ram the security company's laundry van until it stops, knock down the two guards and take their shirts (1 star), drive the shirts to Hamza | +16 000 |
| m27 | **The Layout** | Centre-ville | From the Marshan wall, photograph the Consortium site's yard and gate, slip up to the fence unseen, drive away | +12 000 |
| m28 | **Building Permits** | Marshan | In the guards' uniform, walk into the site office past three guards, open the safe (Lahlou's ledger), get away. Take 300 000: Hamza 20 % | +240 000 |
| m29 | **Eyes in the Sky** | the port | Collect the uniform from Hamza, drive to the air base at Oum Banin, walk in to the **helicopter** keeping away from the soldiers, take off (ZR or CH + climbs, ZL or CH − sinks), follow the white truck from the air, land on the open ground north of its yard, get out | +64 000 |
| m30 | **Blind the Coast Guard** | the port | The boat round the end of the mole to the north beach, swim ashore, in uniform to the naval base's radio mast (don't brush past anyone), back to the beach, swim to the boat, back into the port, step ashore | +56 000 |
| m31 | **The Night Cargo** | Mghogha | Take out the escort, take the cargo truck (2 stars), drive it gently to the Corniche beach, take Samir's boat to the cove past Malabata, lose the coast guard. Take 750 000: Tarik 40 %, Samir 10 % | +375 000 |
| m32 | **Mourad's Price** | Ilyas's flat | Lahlou's ledger names Mourad: he sold Rayan to Brigade Nine five years ago. Go to Mourad's garage; Brigade Nine arrives: survive | +32 000 |
| m33 | **Heat Five** | Mourad's garage | Ram Mourad's car until it stops; then **five stars**: reach the helicopter at the naval base, fly east past Malabata, set down on the headland, get out. **End of Act 2** | +80 000 |

There is no Act 3 in the game yet (it is planned in `docs/DESIGN.md`, section 13.1).

## Nadia's story (side story, Mature content)

Separate from the numbered missions: Nadia, a journalist, writes to you on WhatUp about women forced into the city's
clubs. Three jobs: **The lieutenant** (photograph El Mahi outside a club by night, 21:00-05:00), **The van** (stop a white
van and free the women), **The house** (take the ring's house in Bni Makada). It needs **Mature content** on
([Getting started](getting-started.md#mature-content)). She first writes at night, outside a mission, once your
reputation is 400 or more or you have done two Ghost contracts; one job a game day, taken from her WhatUp thread.
A failed job can be taken again.

## The story's people remember you

Story characters keep a memory of you (missions together, failures, who got hurt). After an hour or more away, the one
who remembers you best writes on WhatUp, and a mission's giver says a line about your past under its title.
