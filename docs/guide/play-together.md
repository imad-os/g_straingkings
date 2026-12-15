# Play together (two players)

Since **version 0.66.0** two people can play Tanger City together as teammates, each on their own device: two TVs, a TV and
a phone, or a TV and a computer, each with **My PC** and the game installed. Version 0.67.0 (phase 3 of
`docs/MULTIPLAYER_PLAN.md`) adds riding in one car and a shared clock and weather; later versions add more (see "What is not
shared yet" below).

## What you need

- **Both devices on the same Wi-Fi** (the same home network). It does not work over the internet between two houses.
- The **same version of the game** on both. If they differ, both players see "Both devices need the same version of the
  game" and nothing connects.
- With no internet, the Wi-Fi needs a "room host": a phone with the My PC Android app open, or a computer running
  `node tools/lan-hub.mjs`. A TV cannot be the room host.
- The row is hidden when My PC is too old (before multiplayer, API level 3) or when My PC is offline.

## How to start

1. One player opens the pause menu, picks **Play together**, then **Open a room**. My PC shows its own room screen.
2. The other player picks **Play together**, then **Join a friend**. My PC lists the rooms open on the Wi-Fi.
3. The first player gets My PC's "wants to join: Accept / Decline" dialog and accepts.

The player who opened the room is the **host**. The one who joined is the **guest**. Both see "<name> is playing with you"
(the name is the friend's My PC profile name).

What happens to the guest:
- The guest plays the **host's side**: if the host is on street life and the guest was in the police career (or the other
  way round), the guest's game switches to that career's own save, as the title screen's career switch does.
- The guest is taken to the **host's town** (no coach fare) and set down next to the host: "You are next to <name>".
- When the host takes the coach to another town, the guest follows. A guest who takes the coach alone stays there.
- The guest's **own place is kept**: when the game ends, the guest goes back to the career, town and spot they were at
  before joining.

**Join a friend** is refused while you are busy: on a mission, on a job (courier, Glovo, inDrive, Ghost), with the police
on you, or on a police shift (the same rule as the coach). Finish it first.

**Under 16:** street life is locked for a player under 16 (Settings > Game & content > Age), so such a player can play
together only when the host is in the police career. Otherwise both see "Street life is locked for a player under 16".

## What each player keeps

Everything stays separate, on each player's own device: money, BuckMe, the bag and weapons, the phone (apps, messages,
photos), owned cars and garages, businesses, clothes, XP and level, the police rank, settings, controls and saves. Nothing
of one player's game is ever sent to the other device except what is needed to draw them: where they are, their pose,
their outfit, the gun in their hands, their car's style and colour, and their My PC name.

## What you see of your friend

- Your friend walks, runs and fights in your city with their own clothes and the gun they hold.
- A green name tag over their head with their My PC name.
- A green dot ringed white on the minimap.
- When they drive, their car is drawn with them in their seat.
- Each of you only sees the other in the same town.

## Riding together (0.67.0)

- Walk up to your friend's car while it is stopped (or nearly) and press the get-in button: you get in by the door nearest
  you, into that door's seat. The seat your friend is in is never taken.
- Whoever sits at the wheel drives the car for both of you: on the passenger's screen the car moves as the driver's does.
  When nobody is at the wheel, the car stands still.
- A passenger can move to another free seat with the seat button, or take the wheel with the gas when it is free. While the
  friend drives, the passenger sees "<name> is at the wheel".
- If you both reach the wheel at once, the guest moves to the next free seat.
- A passenger can get out only once the car has (nearly) stopped: "Stop the vehicle first".
- When you leave a car in the street, your friend sees it parked where you left it and can get into it.
- Fuel is used only from the driver's own tank, as in solo play.
- Two-wheelers are not shared: you see your friend on a motorbike or scooter, but you cannot get on behind them.

## One clock and one sky (0.67.0)

The **host's** time of day and weather count for both: the guest's clock and sky follow the host's every 2 seconds. When the
game ends, the guest gets back the clock they had before joining and their own weather.

**Slow motion (Focus) is off** while you play together, because both players share one clock: "Slow motion is off while you
play together".

## What is not shared yet (version 0.67.0)

Each player's world still runs on its own device. So:
- **Traffic, people, the police and missions are each player's own**: the cars and people around your friend on their screen
  are not the ones on yours, and a mission or a police chase is only in the game of the player who started it.
- Your friend's car is drawn without physics in your game: your car drives through it, and a crash on one screen is not on
  the other.
- **Shots do not hit the friend**, and their shots do not hit anyone in your game yet.

## How to stop

Pick **Play together** > **Leave** in the pause menu. The other player sees "<name> left the game". If the Wi-Fi drops or
one device stops for 5 seconds, the game ends the same way. Each player's game goes on; the guest goes back to their own
place.
