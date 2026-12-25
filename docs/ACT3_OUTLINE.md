# Act 3: The Strait (outline; the owner said "Build Act 3" on 2026-12-25)

**Status:** built. Part one (34 to 37) is in the game since 0.86.0, part two (38 to 41) since 0.87.0, part three (42 to 47, both endings) since 0.88.0. The ship (`src/world/ship.js`,
`tests/ship.mjs`) and the container yard (`src/world/sets.js`, `tests/yard.mjs`) are only there while the missions need them. The page says what happens in each
mission, what the player does, and what the game needs for it.
14 missions (34 to 47), about 3 hours, two endings. Written 2026-12-24.

## Where Act 2 leaves him

- Mourad sold Rayan five years ago, because Benali held his son. Mourad has run away and his garage has burned.
- Rayan has **Lahlou's ledger**: every bribe the Consortium paid, Brigade Nine's too.
- The Saha crew and the Consortium are at each other's throats, because Rayan planted the phone in Driss's car.
- Brigade Nine lost him over the water. He stands on the headland past Malabata with a stolen uniform and no friends in reach.

## What Act 3 is about

Everybody wants the ledger. Rayan stops running, uses it to bring down Brigade Nine, and finds out where the Consortium's money
goes: once a year, on one cargo ship. He takes the ship. Then he chooses: leave across the Strait, or stay and run the city.

## The missions

### Part one: hunted (34 to 37)

| # | Name | What happens | What you do |
|---|---|---|---|
| 34 | No Way Home | Dawn on the headland. Brigade Nine has closed the roads into the city. | On foot past two roadblocks without being seen, steal a scooter, reach the flat where Leila hides Ilyas |
| 35 | The Ledger | Nadia can read accounts. She finds one line that comes back every year: "the ship". She needs proof that Benali and Lahlou know each other. | Tail Lahlou's car, then photograph the two of them from the air with the drone |
| 36 | Last Orders | Driss has worked out that someone planted that phone. His men come to Le Phare at closing time. | Defend the club: three waves, front door, terrace, back alley |
| 37 | The Truce | Rayan goes to Driss alone and tells him the truth. Brigade Nine arrives to kill them both. | A meeting with no weapon, then a shoot-out side by side and a car chase out of Dradeb |

### Part two: open war (38 to 41)

| # | Name | What happens | What you do |
|---|---|---|---|
| 38 | Three Fires | The Saha crew and Rayan hit the Consortium on the same night. | Burn three depots in Mghogha and Charf before the clock runs out, with two of Driss's men beside you |
| 39 | The Abattoir | Mourad calls. His son Sami (24) is still held in Brigade Nine's garage. He asks for nothing for himself. | Get in quietly or loudly, bring Sami out alive, drive him to his father |
| 40 | Front Page | Nadia has copied the ledger three times. Three people must have it before morning: a newspaper, a judge, the one honest commissioner. | A motorbike through the old town at night, three deliveries, Brigade Nine behind you all the way |
| 41 | Inspector Benali | The story is out. Benali runs for the airfield. | The long chase of the act: over the mountain, a helicopter above, ram him before the plane. His own colleagues take him away |

### Part three: the ship (42 to 47)

| # | Name | What happens | What you do |
|---|---|---|---|
| 42 | Tarik's Offer | El Haj Tarik knows the ship: the *Amal*, at anchor in the bay until Sunday, with the Consortium's whole year in its safe. He wants half. | A drive with Tarik, two cars that try to stop it, the plan on the table |
| 43 | Eyes on the *Amal* | First preparation: the ship itself. | Fly the drone round it by night: count the guards, find the ladder and the captain's cabin |
| 44 | Two Engines | Second preparation: a boat faster than the coast guard's. | Take a smuggler's boat from a guarded cove and outrun two patrol boats |
| 45 | The Dock Pass | Third preparation: the guards' shift list and a pass. | In a docker's clothes through a container yard, open the office's lock, leave unseen |
| 46 | Sunday Night | The heist. Sea fog. Samir waits without lights. | Swim to the ladder, cross the deck past the guards, open the safe, hold the bridge while the money goes down the side, jump |
| 47 | The Strait | Tarik never meant to share. His men wait on the quay. | Fight through Tarik's boats at sea. Then the choice, at the wheel of the boat |

## The two endings (the choice in mission 47)

- **Leave:** he turns the boat north. The last crossing, the swell, the lights of the other coast. Ilyas is on board. Title card, credits.
- **Stay:** he turns back to the port. A last fight with Tarik on the quay. At sunrise he opens Le Phare's doors as the owner of everything Tarik had.

The game goes on after both, with everything he owns:

- After **Leave:** "Six months later" he comes back for a visit. The police have forgotten him, and Samir's fast boat is his.
- After **Stay:** the city is his. His businesses earn a quarter more, and two of his men can be called to help in a fight.

He can play mission 47 again to see the other ending.

## What the game already has for it

Roadblocks and guards who see, the drone and its camera, tailing, defending, fires, the safe's dial, disguises, boats, swimming, the coast
guard, the helicopter, chases, cut scenes, Salma and the police crew as people who fight on his side.

## What has to be built

1. **The ship.** A cargo ship at anchor in the bay: a deck you can walk on, containers as cover, a bridge, a cabin with the safe.
   This is the biggest piece. It must stay inside the TV's limits, so it gets its own test first.
2. **Allies in a mission** who follow, shoot and can be lost (Salma's behaviour, made usable by the missions).
3. **Waves** for the defence of the club, and **several deliveries in any order** for Front Page.
4. **The choice** and its two endings, remembered in the save.
5. All texts in English, French, Spanish and Arabic.

Planned as three releases, one for each part. Each part is played through from start to end by the test bot before it goes out.

## What stays as agreed

No children, no sexual content, no places of worship as battlegrounds. Sami is an adult. Every person, crew, ship, newspaper and company is made up. Real
cafés, hotels and monuments are only scenery: nothing criminal happens in them.

## One mistake in the story so far (fixed in 0.86.0)

Hamza dies in mission 14, and in mission 16 Rayan pays "for Hamza's mother". In Act 2 a Hamza helps him from mission 21 on. The helper of Act 2
is a new person now, **Anouar**, in all four languages. Nothing else in the missions changes.

