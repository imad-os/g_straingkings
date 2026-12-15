# Towns beyond Tangier, the coach and fuel (0.58.0)

[Back to the guide](README.md)

## The towns

Since 0.58.0 the game has more places south of Tangier, each a map of its own built from OpenStreetMap (streets,
parks, fields, the mapped buildings and the built-up land, the ground's real heights):

| Town | Size of the map | Notes |
|---|---|---|
| Asilah | 3.2 x 3.4 km | on the coast |
| Larache | 4.4 x 4.6 km | on the coast |
| Ksar El Kebir | 4.6 km square | |
| Souk El Arbaa | 3.6 km square | |
| Mechra Bel Ksiri | 3.2 km square | |
| Sidi Kacem | 8 x 19.8 km | the town, and the countryside north of it up to Douar Ouled Yahya (below) |

**Douar Ouled Yahya** (since 0.60.0) is in Sidi Kacem's map, about 16 km north and 4.5 km east of the town's centre,
round its mosque (at the spot you pinned; OpenStreetMap does not have it). You drive there from Sidi Kacem: the road north,
then the tracks into the douar. The villages on the way (Bab Tiouka, Douar Rhami, Bir Taleb) are on the map and in the
places list, with the douar. Beyond 3.2 km from Sidi Kacem's centre the houses are a village's, one or two floors. The
douar is no longer a coach stop. A game saved in the douar before 0.60.0 continues there, in Sidi Kacem's map.

Since 0.61.0 the whole douar is there, each house where it really stands: the outlines of the countryside's buildings
come from satellite pictures (Microsoft's Global ML Building Footprints, an open licence, ODbL), about 220 houses round the
douar's mosque and 5,400 in the countryside of Sidi Kacem's map. They are village houses of one floor: a flat roof inside
a low parapet, the front painted (white, ochre, pink, pale green or blue) over a darker band at the foot, a metal door,
small barred windows, and a walled yard where a few houses stand round one. The GPS now takes you into the douar on its
tracks, to its mosque. Inside 3.2 km of Sidi Kacem's centre the town's houses are as before.

Since 0.62.0 the douar has one asphalt road, the one that comes in from the paved road and runs through the village past
the mosque. Its other lanes are dirt tracks (earth, no kerbs), where a car turns in only now and then. Out in the
countryside (beyond 3.2 km of the town's centre) only a few vehicles are about, and no bus or taxi: those stay in the town.

Since 0.64.0 every house of the douar stands on the ground: none floats above it or is half under it (the ground round
them is drawn from the 16 m terrain, and each floor follows the ground drawn at its corners).

Since 0.64.0 **Souk El Arbaa** has its real buildings: about 9,000 outlines from the same satellite footprints, each where
it stands, in place of the made-up blocks. Along the streets they are town houses of two to five floors, with shops on the
busier streets; the small ones have one or two floors, and the big ones (over 900 m2) are low sheds and halls.

(The sizes are each map's box in `tools/lib/towns.mjs`.) Where OpenStreetMap has few buildings mapped, the town's
blocks are filled with houses of its kind inside the built-up land it shows; the fields between stay open.

Only one map is loaded at a time, so Tangier streams exactly as before. There are no highways to drive between the towns
yet: you go by coach (below). The roads between them are drawn on the full map.

## The coach (intercity bus)

- Every map has a **bus station** (in Tangier and the bigger towns, OpenStreetMap's gare routière; in a town where none is
  mapped, a coach stop on the main street at the centre). It is a blue **BUS** marker on both maps and the minimap.
  Since 0.64.0 it also has a blue door and a **BUS** sign on the building beside it, with the marker on the pavement in
  front of the door (in Sidi Kacem the stop had ended up behind another building's wall, where neither could be seen).
- Walk up to it and press **OK**: one row per town, **Coach to <town> · <km>**, with the ticket price. The price is about
  0.38 DH a kilometre on the road, 20 DH at the least (`src/sim/region.js fare`).
- Buying the ticket takes you there: a loading screen ("On the coach to ..."), and the time on the road passes on the clock
  (15 minutes plus the distance at about 70 km/h). You get off at that town's bus station.
- If a town cannot be loaded, the coach brings you back to the bus station you left and the ticket is refunded (0.59.2).
- Not possible during a mission, a job, a gig or a ride, while wanted, or on a police shift (on a profile that has the
  Developer tools in its menu, the shift does not stop it: 0.59.1): the row says why.
- Your cars, the C3 and the patrol car left out in Tangier wait there until you are back. In the other towns there are
  no missions, police calls, races or businesses yet: they are for driving and walking around.
- The game saves where you are; Continue brings you back to that town. New game starts in Tangier.

## Fuel

- Every car, van, pickup, truck, scooter and motorbike now has a **fuel gauge** (under the condition bar while driving).
  A full tank goes about 45 km; idling uses a little.
- At about an eighth left you get **"Fuel is low"**; at empty the engine stops ("Out of fuel").
- Since 0.64.0 police cars, patrol cars and the police motorbike use fuel too and fill up at the pumps like any car
  (paid from your money, at the same price). A patrol car taken at the station starts full. The bus and the Tesla
  (electric) need no fuel.
- Cars you find in the street have 30-90 % of a tank; your own cars keep their level (saved).
- **Fuel stations** are OpenStreetMap's, in Tangier and in every town (at least two in each; one too far from any street
  to drive to is left out): an orange pump marker. **Drive up to the pumps**,
  stop, press **OK**: **Fill the tank**, **100 DH of fuel** or **200 DH of fuel**, at 14.5 DH a litre.

## The full map: from Tangier to Sidi Kacem

Open the full map and keep zooming **out** past the city: it changes to the region, with the main roads (motorway, trunk
and primary roads), every town (the one you are in highlighted, your dot in it) and the highway's **rest areas and fuel
stations** between the towns (pump icons). Zoom back **in** (or OK) to return to the town's map. Map data (c)
OpenStreetMap contributors, ODbL.

The rest areas can only be seen on the full map for now: you will stop at them once the highways are driven.
