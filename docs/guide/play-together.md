# Play together (two players)

Since **version 0.66.0** two people can play Tanger City together as teammates, each on their own device: two TVs, a TV and
a phone, or a TV and a computer, each with **My PC** and the game installed. This is phase 2 of `docs/MULTIPLAYER_PLAN.md`;
later versions add more (see "What is not shared yet" below).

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

## What is not shared yet (version 0.66.0)

This is the first step of the plan; each player's world still runs on its own device. So:
- **Traffic, people, the police and missions are each player's own**: the cars and people around your friend on their screen
  are not the ones on yours, and a mission or a police chase is only in the game of the player who started it.
- **You cannot get into your friend's car yet**, and their car is drawn without physics (you drive through it). Riding
  together in one car comes next (phase 3).
- **Shots do not hit the friend**, and their shots do not hit anyone in your game yet.
- The time of day and the weather are each device's own.

## How to stop

Pick **Play together** > **Leave** in the pause menu. The other player sees "<name> left the game". If the Wi-Fi drops or
one device stops for 5 seconds, the game ends the same way. Each player's game goes on; the guest goes back to their own
place.
