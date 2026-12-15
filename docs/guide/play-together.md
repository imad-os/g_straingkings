# Play together (two players)

Since **version 0.66.0** two people can play Tanger City together as teammates, each on their own device: two TVs, a TV and
a phone, or a TV and a computer, each with **My PC** and the game installed. Version 0.67.0 (phase 3 of
`docs/MULTIPLAYER_PLAN.md`) adds riding in one car and a shared clock and weather. Version 0.68.0 (phase 4) adds fighting
together: shots seen on both screens, enemies who fight both players, one wanted level, and helping each other up. Version
0.69.0 (phase 5) adds careers together, and 0.70.0 (phase 6) the coach together, coming back after a Wi-Fi drop, pauses and
a summary (see "What is not shared yet" below for what is still missing).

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

## Fighting together (0.68.0)

- **Each player's shots are seen and heard on the other's screen**: the flash at the gun, the shot (quieter far away) and
  the sparks where it went.
- **The enemies of each player are on both screens**: the police and the gangs after your friend are drawn in your game
  (up to 8 near your friend), with their guns and caps. You can shoot them, punch them and hit them with a bat; the hit
  counts in your friend's game, where they fall. Your aim's lock-on and assist pick them like your own enemies.
- **Enemies go for both of you**: an enemy nearer your friend than you (within 30 m) goes for your friend, and what it does
  to them hurts them in their game.
- **Friendly fire** (Play together > Friendly fire): **Off** by default, so your shots and blows never hurt your friend and
  the aim never locks onto them. Only the host can change it; the guest sees "set by the host". When it is On, a shot or a
  blow on your friend hurts them (never while they are down or in a car).
- **One wanted level for the team**: the host's stars count. The guest gets the host's stars and loses them when the host
  loses them; when the guest's own stars go up (a crime the guest did), the host's go up to match. In the police career
  nobody is hunted, as in solo play.

## Helping each other (0.68.0)

- When you go **down** or get **arrested** while your friend is near and in play, you are not sent to the hospital or the
  police station yet: "You are down. <name> can help you up (Back: give up)" (or "can free you"). You wait up to 30
  seconds; Back (or B on a controller) gives up and goes on as in solo play.
- Your friend walks up to you and sees the prompt **Help <name> up** or **Free <name>**; OK (or A) does it. You are back
  on your feet where you lie, with about a third of your health, and no hospital bill or bail. Freed from the police, you
  have a few seconds to get away before the officers try again. Your wanted level stays.
- If you are both down or arrested, or your friend is in another town, or 30 seconds pass, it goes on as in solo play.

## Careers together (0.69.0)

- **Police, both on shift:** the **host's** dispatch calls and the commissioner's cases count for both. The guest gets no
  calls of their own while joined: the host's call shows on the guest's phone, minimap and GPS too, and either player can
  take it ("<name> took the call"). Both can work it: stop, hands up, cuff, search, arrest and Send to station work on the
  suspect from either device (a suspect your friend is cuffing shows "Your teammate is cuffing this one"). Suspects are drawn
  on both screens, in orange on the minimap, with cuffs once cuffed. An arrest by the guest sends a police car for the
  suspect.
- **Pay and XP per player:** when a call ends well, each player is paid in their own game (the guest only while on shift);
  each gets their own XP. A failed call is told to both.
- **Street life:** the **host's** mission counts. The guest's own missions and cases are paused while joined; the guest
  sees "<name> started: <mission>" with the place pinned, helps as backup, and at the end gets an **Assist** pay, XP and
  reputation in their own game ("The mission of <name> failed" if it fails).

## Giving and talking (0.69.0)

In the pause menu, **Play together** has three more rows while your friend is in the game:
- **Give**: 100, 500 or 1000 DH, or **Give my weapon** (the one you hold). Stand next to your friend (5 m); they see
  "<name> offers you …" and the prompt **Take … from <name>**; OK (or A) takes it. The offer goes away after 25 seconds.
  Money and the weapon leave your bag only when your friend takes them. A gift shows in the bank history as "Between friends".
- **Quick lines**: Follow me, Wait here, Go, go, go!, I need help, Thanks!, Nice one! Your friend sees and hears the line.
- **Mark my spot**: your spot shows on your friend's map and minimap as a green diamond for a minute, with how far it is.

## Taking the coach together (0.70.0)

Only the host buys the coach ticket while you play together (the guest's bus station says "Only the host can buy the coach
while you play together). When the host picks a town, the host's fare is taken at once and the guest sees "<name> is
taking the coach to <town>: come along?". On foot and out of trouble, the **Play together** screen opens with two rows;
driving, wanted or in a fight, the guest is told to answer in the pause menu, Play together, instead (0.70.1):
- **Come along to <town>** (with the fare): the guest pays their own fare when the host sets off, and both arrive in the
  town together.
- **Stay here**: the guest leaves the game and plays on alone.

If the guest does not have the fare, nobody goes and the host gets the fare back; give them money first. If the host
started a mission or got wanted stars while waiting, nobody goes, the host gets the fare back and the guest is told
"<name> can not take the coach now". With no answer in 30 seconds the host goes alone and the guest leaves the game
("<name> went on without you"). If the host's town fails to load, the guest is taken back to the host after 90 seconds.

## Pauses and menus (0.70.0)

While you play together, the game's own menus and the map no longer stop the world: your character stands still while you
are in a menu, and your friend plays on. The My PC menu (the Home button) does pause:
- When the **host** opens it, the guest's game stops too ("<name> paused the game") until the host is back.
- When the **guest** opens it, the host sees "<name> paused" and the guest's character is drawn still, with "(paused)"
  next to the name; enemies leave them alone.

Phone games (the arcade on the phone) still pause your own game.

## Finding each other (0.70.0)

- When your friend is off the screen or behind you, a green arrow at the edge of the screen points to them.
- When you are more than 2 km apart in the same town, the game says how far your friend is (once every 3 minutes) and puts
  them on the GPS, if the GPS is free. The GPS line goes away when you are within 150 m.

## When the game ends (0.70.0)

When you leave, a banner shows what each of you did in this game: money earned, police XP, arrests and kills.

## What is not shared yet (version 0.70.1)

Each player's world still runs on its own device. So:
- **Traffic and passers-by are each player's own**: the cars and people walking around your friend on their screen are
  not the ones on yours. Only enemies and a call's suspects are drawn on both screens.
- A mission's drones, boats, plane and helicopter are only drawn in the host's game.
- When your friend cuffs a suspect, the suspect follows the host, and no hands are drawn doing it.
- Assists are not counted in the stats yet.
- Your friend's car is drawn without physics in your game: your car drives through it, and a crash on one screen is not on
  the other. Your car also goes through your friend's enemies (they are not knocked down).
- Each player's kills count in the game of the player whose enemy it was.

## How to stop

Pick **Play together** > **Leave** in the pause menu. The other player sees "<name> left the game". Each player's game goes
on; the guest goes back to their own place.

If the Wi-Fi drops or one device stops for 5 seconds (0.70.0):
- **The guest dropped:** the host's room stays open for one minute ("Waiting for <name> to come back"). Only the same
  friend can join in that minute (a friend with no My PC name can not be told apart, so nobody can). After it, the room
  closes.
- **On the guest's side:** the guest goes back to their own place and sees "Lost the link with <name>. Join again within a
  minute to go back where you were". Picking **Join** again within the minute puts them back where they were in the host's
  town.
- **The host dropped:** the game ends for the guest the same way, and the host opens a new room.
