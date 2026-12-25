# The crime story

[Back to the guide](README.md)

Rayan comes back to Tangier after five years in a Spanish cell. His younger brother **Ilyas** owes the **Saha crew**,
and four fictional powers fight over the city: the **Harbour Union** (the port's smugglers, El Haj Tarik), the **Saha
crew** (the street crew of the south quarters, Driss and Hamza), **the Consortium** (developers, Monsieur Lahlou) and
**Brigade Nine** (a crooked police unit, Inspector Benali). Every person, gang and business is invented.

Data: `assets/missions/act1.json`, `act2.json`, `act3.json` (+ `.en.json` texts); engine `src/sim/missions.js`.

## How missions work

- The missions are played **in order**: passing one unlocks the next. There is no choice of order.
- The next mission waits at its **marker**: a gold beam of light. Walk into it (or stop beside it in a car) and press
  **A / OK** ("Start"). Two missions (**Back in Town** and **Saha's Answer**) start by themselves, as soon as you are not
  wanted.
- The marker is on the minimap and the city map; **D-pad ▼** (the GPS action) puts the next mission on the GPS or takes it
  off. The phone's **Missions** app and **Pause menu > Missions** list every mission so far with its briefing, where it is
  and what it paid; choosing one there follows it on the GPS.
- A mission **fails** when you go down (hospital) or are arrested, the mission's car is lost, one of your people falls
  (some only faint for a while: see Act 3), a clock runs out, the man you tail sees you or gets away, or a load breaks. Start it again at its marker.
- Cutscenes play in the engine; **OK / Back** skips one.
- Money below is what the mission changes your cash by (the "pay" steps). Since 0.44.2 the dialogue says the same sums
  (the Saha crew's debt is 320 000 DH).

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
| m16 | **320 000 Dirhams** (called Forty Thousand before 0.44.2) | Ilyas's flat | Pick up Ilyas, drive to the Kasbah to meet Driss (you pay for Hamza's mother); then drive to Ibn Battouta airport, get past security to the **Cessna**, take off along the runway, fly over the Kasbah, set the plane down on the water off the beach east of the port, swim ashore to Ilyas. The bag is recovered. **End of Act One** | −80 000, then +120 000 |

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
| m24 | **Al Yaqout** | Centre-ville | Friday night: reach the back door unseen past two guards, open the safe (dial), reach the getaway car, lose the police, bring the jewels to Anouar's lock-up by the port. Take 600 000: Anouar 25 %, Karim 10 %, Tarik 15 % | +300 000 (your half) |
| m25 | **Two Fires** | Le Phare | For Lahlou: slip into the Saha yard unseen (plant his phone in Driss's car), then get out of the Saha's streets | +40 000 |
| m26 | **The Uniform** | Centre-ville | Ram the security company's laundry van until it stops, knock down the two guards and take their shirts (1 star), drive the shirts to Anouar | +16 000 |
| m27 | **The Layout** | Centre-ville | From the Marshan wall, photograph the Consortium site's yard and gate, slip up to the fence unseen, drive away | +12 000 |
| m28 | **Building Permits** | Marshan | In the guards' uniform, walk into the site office past three guards, open the safe (Lahlou's ledger), get away. Take 300 000: Anouar 20 % | +240 000 |
| m29 | **Eyes in the Sky** | the port | Collect the uniform from Anouar, drive to the air base at Oum Banin, walk in to the **helicopter** keeping away from the soldiers, take off (ZR or CH + climbs, ZL or CH − sinks), follow the white truck from the air, land on the open ground north of its yard, get out | +64 000 |
| m30 | **Blind the Coast Guard** | the port | The boat round the end of the mole to the north quay, swim ashore, in uniform to the naval base's radio mast (don't brush past anyone), back to the quay, swim to the boat, back into the port, step ashore | +56 000 |
| m31 | **The Night Cargo** | Mghogha | Take out the escort, take the cargo truck (2 stars), drive it gently to the Corniche beach, take Samir's boat to the cove past Malabata, lose the coast guard. Take 750 000: Tarik 40 %, Samir 10 % | +375 000 |
| m32 | **Mourad's Price** | Ilyas's flat | Lahlou's ledger names Mourad: he sold Rayan to Brigade Nine five years ago. Go to Mourad's garage; Brigade Nine arrives: survive | +32 000 |
| m33 | **Heat Five** | Mourad's garage | Ram Mourad's car until it stops; then **five stars**: reach the helicopter at the naval base, fly east past Malabata, set down on the headland, get out. **End of Act 2** | +80 000 |

## Act 3: The Strait (m34-m47)

Brigade Nine has closed the city, everybody wants Lahlou's ledger, and Rayan stops running. Three parts: **Hunted**
(m34-m37), **Open war** (m38-m41) and **The ship** (m42-m47), with two endings.

| # | Mission | Where | What happens | Pays |
|---|---|---|---|---|
| m34 | **No Way Home** | the headland past Malabata | Dawn. Two roadblocks on the avenue: go wide round both on foot without being seen, take the scooter by the roundabout, ride to the flat where Leila hides Ilyas | +40 000 |
| m35 | **The Ledger** | the hiding place | Nadia finds one line that comes back every year: "the ship". Take Leila's car, follow Lahlou along the coast (not too close, not too far), then film him and Inspector Benali with **the drone in the boot of her car** | +35 000 |
| m36 | **Last Orders** | Le Phare | Closing time: Driss's men come for the club in three waves, at the front door, through the gardens and up the back alley. Brahim the doorman and Anouar fight beside you | +60 000 |
| m37 | **The Truce** | Dradeb | Walk into Driss's yard without a weapon and tell him the truth. Brigade Nine comes for you both: keep Driss alive, then drive him out of Dradeb | +80 000 |
| m38 | **Three Fires** | Mghogha | Night, a clock. Two of Driss's men ride with you: burn Lahlou's six trucks in three yards (petrol bombs or bullets; you get nine bottles and an SMG), each yard better guarded than the last, lose the police, bring both men back to Driss on the hill | +90 000 |
| m39 | **The Abattoir** | Route de l'Abattoir | Mourad calls: Brigade Nine has his son Sami again. Into the yard behind the old abattoir, quietly or not, cut him loose, hold out against two cars, get him into a car, lose the police, bring him to his father | +75 000 |
| m40 | **Front Page** | Nadia's hiding place | Night, a motorbike, a clock: three envelopes for the editor, the judge and the commissioner, in any order, the police after you all the way (three stars). Nobody takes an envelope while an officer is looking | +50 000 |
| m41 | **Inspector Benali** | the mountain road | Dawn. Take the commissioner's car, catch up with Benali on the mountain road with Brigade Nine's helicopter above you, ram his car until it stops, before he reaches the airfield | +120 000 |
| m42 | **Tarik's Offer** | the Corniche | Drive El Haj Tarik to the lookout. Two cars come after you: shake them off, or ram them until they stop. There he shows you the *Amal*, at anchor in the bay with the Consortium's whole year in her safe | +30 000 |
| m43 | **Eyes on the *Amal*** | the Corniche | Night. Fly the lent drone out to the ship: find all nine guards, the way up and the captain's cabin. Not too close, they can hear it | +30 000 |
| m44 | **Two Engines** | the cove past Malabata | Five guards round the tobacco cousins' boat, quietly or not. Take her, outrun two coast guard boats, bring her to Samir's quay | +60 000 |
| m45 | **The Dock Pass** | the port | In a docker's clothes through the Consortium's container yard: open the office's lock, photograph the guards' list, take a pass, leave unseen | +40 000 |
| m46 | **Sunday Night** | the quay on the Corniche | The heist. Fog. Take the boat out, swim to the rope ladder, past the guards to the captain's cabin, open the safe, hold the bridge while the crane lowers the money, over the rail, and lose the coast guard | +150 000 |
| m47 | **The Strait** | the quay on the Corniche | Anouar shoots, you steer: Tarik's boats. Then the choice, at the wheel: **leave** for the lights of the other coast, or **stay** and settle it with Tarik on the quay (the two endings below) | +1 200 000 |

**New in Act 3:**

- **People who fight beside you** have their own weapon. A green dot on the minimap. Most of them **faint** when they are hit too
  often and get up again after about 20 seconds; keep the enemies away from them. The one whose health shows on the screen
  (Driss) must not fall.
- **Waves**: a new group comes a few seconds after the last one is beaten. Defending a place, its bar shows how much it can still take:
  it sinks while enemies stand at the door, and comes back a little after each wave.
- **Roadblocks**: a car is always seen and stopped. On foot, stay out of the officers' sight (the Seen meter).
- **People who ride with you**: those who follow you get into your car by themselves when you stop near them, and out again with you. If your car is too
  small for everybody, the game says so.
- **Several places in any order** (Front Page): all of them are on the minimap and the city map; the GPS leads to the nearest one. On a motorbike it takes the
  old town's lanes too.
- **Cars behind you** (Tarik's Offer): they follow your own line and shoot from beside and behind. They give up when they are far behind for a while, and stop when they are wrecked.
- **Hold it in the middle of the picture** (Eyes on the *Amal*): the drone's camera has to see each guard, near the middle, for a second. Within 13 m they hear the drone; after a moment that is the end of it. Leila's battery lasts about seven minutes there; if you lose the drone, what you have counted stays counted.
- **The ship**: swim to the rope ladder on her side and press A. Containers hide you, and in the fog the guards see less far. One of them walks up and down before the captain's cabin: wait behind the stairs and go in when he turns his back. On the bridge a bar shows how much it can still take, as at Le Phare.
- **The fight at sea**: Anouar shoots by himself at whatever is near enough. Keep the other boats within his reach, ramming helps. Your boat's bar is at the top.
- **The lock** (The Dock Pass): the same lock as on parked cars.

**The two endings** (the choice in m47: ◀ ▶, then A; nothing happens until you choose):

- **Leave.** He crosses the Strait, and comes back six months later for a visit. The police have forgotten him, and the cousins' boat with her two engines is his: she waits at the Corniche.
- **Stay.** The city is his. His businesses earn **a quarter more**, and **two of his men** can be called to a fight: WhatUp > Your men > *Call two of my men*. They come on foot, armed, ride along in your
  car, get up again when they are knocked down, and go home when you say so or after four quiet minutes. Then they rest for an hour of the game.

The game goes on after both. Start **The Strait** again at its marker (it stays on the map) to see the other ending; it does not pay a second time.

- **The lent drone**: stand by the boot of Leila's car, talk button (or CH + on the remote), A. Stay at least 30 m away from the people you film.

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
