# Places

[Back to the guide](README.md)

Sources: `src/sim/places.js`, `src/sim/shops.js`, `src/world/parkings.js`, `src/world/bays.js`, `src/world/bases.js`, `src/sim/boat.js`, `src/sim/tesla.js`, `src/main.js` (`HOSP`).

Every place below shows on the minimap and the city map unless you turned its kind off (Settings > HUD & map > Map icons, see [World and settings](world-and-settings.md#hud)). Players under 18 do not see night clubs; in the police career there are no gun dealers, drone shops, workshops (resprays), fight halls, races, businesses or clubs, and the police stations are only for the police career.

Positions are given as the game's own map coordinates (x east, z south, metres) only where a place has no name you can see in the game.

## The Grand Socco, as in real life

Since 0.79.0 the **Grand Socco** (Place du Grand 9 Avril 1947) is built after the real square: the houses round it stand on their real
outlines, with their real floors and colours as far as open photos show them. You can recognise:

- the **mosque of Sidi Bou Abib** with its clock tower, the arcade with seven arches and the red minaret;
- the gate **Bab Al Fahs**, which you walk and drive through to Rue d'Italie;
- **Cinema Rif** (the Cinémathèque de Tanger) and its café tables;
- the **fountain**, the palms, the araucarias, the lanterns and the flags;
- the white palace of the **Mendoubia** gardens with its two cannons, and **St Andrew's church** up the hill.

The cinema, the cafés and shops there carry their real names. They are scenery: nothing of the crime story happens in them. Cars now
drive round the square too (Rue de la Liberté, Rue d'Angleterre, Rue de la Plage, Rue d'Italie, Rue San Francisco).

## The centre, as in real life

Since 0.80.0 the modern centre is built the same way, from Place de France to Place des Nations. You can recognise:

- the **terrace with the cannons** (Sour Al Maagazine) on Boulevard Pasteur: four bronze cannons, brick lines in the paving, the garden below it;
- **Place de France** with its small fountain (since 0.85.0), the walls, gate and red arcade of the **French consulate** and its garden, the clipped ficus trees, the **Gran Café de Paris**;
- **Boulevard Pasteur**: the tower of tiles of **Dar Al Salaf**, the old corner house **Bolsa**, the round white tower where the boulevard turns;
- the **Gran Teatro Cervantes** (1913) with its yellow and blue sign, on the slope below the boulevard;
- **Boulevard Mohammed V**: **Bank Al-Maghrib** with its stone portal and two palms, the court house behind it, the black street lamps with two lanterns;
- the **French church** with its tall square tower at the end of Rue Omar Ibn Khattab;
- **Place des Nations** with its palms.

The houses between them stand on their real outlines. Where nobody has published a photo of a house, its floors and colours follow its neighbours.

## The medina and the Kasbah, as in real life

Since 0.81.0 the old town has its real walls, gates and squares. You can recognise:

- the **ramparts** round the medina and the Kasbah with their gates: **Bab Kasbah**, **Bab el Assa**, **Bab Haha**, **Bab el Bahr** (the sea gate with its two cannons), **Bab el Marsa** by the port;
- the **Kasbah square**: the palace with the museum, the octagonal minaret, the round-towered **Château York**;
- the **Petit Socco** (Souk Dakhel) with its café terraces: **Gran Café Central**, **Café Tingis**, **Hôtel Fuentes**;
- **Rue Siaghine** with the bell tower of the Spanish church, and **Palais Zahia**;
- the **Grand Mosque** with its green-tiled portal and minaret (seen from outside, as for any visitor who does not pray there);
- the **Hôtel Continental** and the white houses over the port.

The walls are solid: you go through the gates. Most lanes are on foot only.
The other well-known places follow one by one.

## Police stations

| Station | Where |
|---|---|
| Main station | Marchan (the first one; a new police career starts here) |
| West station | West of the centre (map position about −2880, 1180) |
| East station | East, towards Malabata (about 3700, 1100) |

At a station: start / end your shift, change uniform, take your patrol car, read your service record. See [Police career](police-career.md).

## Where you wake up after dying or being arrested

You come back at the nearest of six points: the three police stations and three others (about −180, 520 in the centre; −600, 3050 in the south; 2850, 3420 in the south-east). Costs: see [Money and jobs](money-and-jobs.md).

## Workshops (repair and paint garages)

Seven drive-in workshops with a roller door: **Mourad's** (by the port, Avenue Mohammed VI), **Atlas** (far south), **Iberia**, **Marchan**, **Souani**, **Beni Makada**, **Malabata**. Drive in and stop: repair, paint, accent colour (C3), upgrades, register your car, remove the Tesla's tracker (Mourad). Details and prices: [Vehicles](vehicles.md#workshops-repair-paint-upgrades).

## Car parks

You can rent spots here to keep more registered cars (up to 3 per car park).

| Car park | Kind | Price of a spot |
|---|---|---|
| Place des Nations | Underground | 135 000 DH |
| Grand Socco – 9 Avril | Underground | 130 000 DH |
| Cervantes | Underground | 120 000 DH |
| Ligue Arabe | Underground | 110 000 DH |
| Corniche | Underground | 145 000 DH |
| Iberia – Place du Koweït | Underground | 115 000 DH |
| Kasbah | Open | 60 000 DH |
| Bab El Marsa | Open | 55 000 DH |
| Casabarata | Open | 42 000 DH |
| Grand Stade | Open | 40 000 DH |

Your own private garages exist in the code but **none is placed in the city yet**, so they cannot be bought.

## Safehouses

- **Ilyas's flat**: yours from the start, free.
- **Rue de Fès**: 950 000 DH; gives 2 extra car spaces.

Sleep (8 hours) and save. See [City life](city-life.md).

## Shops and places to go

| Kind | How many | Hours | Notes |
|---|---|---|---|
| Gun dealers | 2 | — | **Hakim** (near Casabarata, everything) and **Driss** (south-east). [Combat](combat-and-police.md) |
| Drone shops | 2 | 09:00-22:00 | **Aéro Détroit** (west, near home) and **Pixel RC** (in town). [Drones](drones.md) |
| Courier offices (Colis Rapide) | 3 | — | The first is on Place de France. [Money and jobs](money-and-jobs.md) |
| Street races | 6 | — | Including the Corniche and the mountain road. |
| Fight halls | 20 | 20:00-04:00 | Le Hangar on the port road is the first. |
| Night clubs | 20 | 20:00-05:00 | 18+ only. Le Phare on the Corniche is a business you can buy after Act 1. |
| Cafés | 10 | 06:00-24:00 | Café Zarqa (Marchan, over the strait) and Café Nejma (Centre-ville) can be bought. Salma sits at hers in the evening. |
| Clothes shops | 30 | 09:00-23:00 | [City life](city-life.md) |

## Military bases and the airport

- **Air base** at Oum Banin (helicopter).
- **Naval base** on the port's mole (helicopter).
- **Ibn Battouta Airport** (the Cessna).

Guarded: see [Air and sea](air-and-sea.md).

## Boat moorings

Four moorings on quay edges: one in the port near the start (about 470, −596), one a little further east along the port (about 874, −294), one on the east bay (about 2642, 427) and one far east (about 4595, −929). See [Air and sea](air-and-sea.md).

## Drone circuits

Seven: four quadcopter circuits in parks, three RC plane courses over avenues. Names and medals: [Drones](drones.md).

## Tesla kerbs

The Tesla appears at one of five upmarket kerbs (only after Act 1 and character level 8). See [Vehicles](vehicles.md#the-tesla).

## The Atlantic side and the Grand Stade, as in real life

Since 0.84.0 the map reaches the Atlantic, about 11 km west of the centre. Follow the coast road west past the Marchan. You can recognise:

- **Cap Spartel**: the lighthouse with its square tower, its court, and the viewpoint where the Atlantic meets the Strait;
- the **Caves of Hercules**: walk in past the brick pillars and down the hall to the opening on the sea in the shape of Africa; a low doorway in the hall's wall leads to a second hall
  with the old millstones that were cut out of the rock (since 0.85.0); the cafés' terraces with straw parasols are outside;
- **Achakar beach**, below the road, and the camels that wait beside it;
- **Parc Perdicaris**: the white villa over the Strait, in its woods;
- the **Grand Stade** in the south, with its white folded walls, its roof and the pitch inside (the gates are shut; it is seen best from the air).

Between them lies open country: hills, woods, few houses, few cars. Taxis do not wait out there. The lighthouse and the villa are seen from outside.

Since 0.85.0 the roundabouts have planted islands with lawns, flower beds and palms. On **Place Oued El Makhazine** stands the fountain Ain Ktiouet on its floor of coloured tiles.
Cars now also drive on Rue Portugal and Rue de la Kasbah.

## The rest of the city

Since 0.83.0 the city outside the places described on this page follows the real map too: about 78,000 of its 124,000 houses stand on ground plans from open maps (the others are made up where the maps
know nothing), with every mosque of the map with its minaret, 960 real cafés, bakeries, pharmacies,
banks and shops with their names on the street they are on, and the avenues' planted middle strips. The colour of a house is its district's: nobody has a photo of each one.

## The seafront, the Marchan, Iberia and the east, as in real life

Since 0.82.0 you can recognise:

- **Tanger Ville station**: the glass hall, the square with its palms, the towers and hotels round it;
- the **port**: the ferry terminal, the port's mosque with its minaret, the fishing boats at their quay;
- the **marina**: the broad steps down from the avenue, the pontoons with sailing boats and yachts, the breakwater;
- the **Corniche**: the promenade over the beach with its rows of palms and the big hotels behind it;
- **Café Hafa**: its little door in the white wall, the stairs, the terraces with their tables looking over the strait;
- the **Marchan** with the Mendoub's white palace, and **Place du Koweït** with the Mohammed V mosque, its tall minaret and the stone gate;
- the **cathedral** near Place du Koweït, with its fluted tower and dark spire;
- **Villa Harris** in its park at Malabata, and the hotels by the beach;
- **Casabarata market**: the long rows of stalls under their sheets, and the arcades;
- **Bni Makada**'s market hall, and the big shops at the roundabout of the Rabat road.

You can walk down to the terraces of Café Hafa and along the pontoons. Mosques and the cathedral are seen from outside.
