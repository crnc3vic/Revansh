# Cold Feet

**Pitch:** Lost odd socks race home to the sock drawer. Before every run each of them puts one more thing into the room: a step to stand on, or a cactus to run into.

**Core verb and twist:** jump, through a course that the group makes harder itself. The twist is that a run pays nothing when everybody gets home, and nothing when nobody does. The best trap is one that you can pass and a rival cannot.

**Closest existing games, and what we do differently:** platform races where players build the level. Here a sock that is out is not a spectator: it goes limp, and may still flop home for a point. The first one home starts to close the drawer for everyone else. The pile of things on offer also balances itself: after a run that was too easy it holds more traps, after one that was too hard more help and scissors. Socks, rooms, things, names, music and pictures are ours.

**Players and modes:** 2 to 8, each for themselves. Bots fill up to four.

**Match:** seven rounds, or three in a quick match, in one room that fills up. First to 24 points, or the most points after the last round. A quick match has no target. A tie at the top is run out in the empty room, and the first one home wins. If nobody gets there in 18 seconds, the nearest sock wins.

**A round:**

1. **Pick,** 9 s. Things lie on cards, always more of them than players. Move your badge onto one and take it. A rival can take it first. Whoever takes nothing gets what is left.
2. **Place,** 16 s. Everyone moves their thing over the room at the same time, turns it and puts it down. The TV shows all of them, with the way that a moving thing will go. Red and crossed out means that it does not fit. The last one who still builds gets 7 s.
3. **Run,** 32 s. Everybody starts together. Once a sock is home the drawer closes in 9 s.
4. **Count,** 5 s. Every point is shown above the player who got it.

**Points:**

| For                                              | Points  |
| ------------------------------------------------ | ------- |
| Reaching the drawer                              | 3       |
| First, second, third one home                    | 3, 2, 1 |
| Being the only one home                          | 2       |
| Each rival who is caught by your trap            | 2       |
| Bringing a lost button home                      | 2       |
| Getting home after two runs in which you did not | 2       |
| Sliding home limp                                | 1       |

When everybody or nobody gets home on their feet, the round pays nothing at all.

**Things:**

| Thing         | What it does                                                      |
| ------------- | ----------------------------------------------------------------- |
| Ironing board | four cells to stand on, or a wall                                 |
| Basket        | a big step                                                        |
| Mattress      | bounces, up, down or sideways                                     |
| Pulley shelf  | moves to and fro, sideways or up and down                         |
| Lost button   | carry it home. Whoever is caught drops it                         |
| Scissors      | cut one thing out of the room                                     |
| Cactus        | hurts                                                             |
| Hot iron      | trembles, then drops on whoever runs below                        |
| Peg slinger   | shoots pegs in one of four directions, up to the next solid thing |
| Dryer         | lets balls roll out                                               |
| Moth          | flies to and fro                                                  |

Every trap wears the badge of its owner. Nothing can be put on the start or in front of the drawer, and nothing that would close the last way between them.

**Rules and numbers:** all in `RULES` in `sim/rules.ts`, the three rooms in `sim/rooms.ts`, the things in `sim/pieces.ts`.

**Why a jump works on a phone.** Thumbs on glass are late and imprecise, so the game forgives: a press 0.16 s early or 0.13 s late still counts, feet that miss an edge by a third of a cell still get up, a head slides past a corner, and even the shortest tap makes a real hop. Measured with a simulated thumb that is off by 40 ms, 1,500 jumps for each number:

| Jump                         | Direct | Over the server | Bad network |
| ---------------------------- | ------ | --------------- | ----------- |
| Gap of 4 cells               | 100%   | 100%            | 100%        |
| Gap of 5 cells               | 100%   | 100%            | 92%         |
| Up 2 cells                   | 100%   | 100%            | 100%        |
| Gap of 3 and up 3 cells      | 94%    | 94%             | 76%         |
| Island of one cell, gap of 4 | 97%    | 97%             | 79%         |

Bad means 60 to 260 ms each way. The rooms alone never ask for more than a gap of 4 or a step of 2. A room is finished in about 4 s when it is empty.

**How matches go** with stronger bots than today's normal ones, on a laptop:

| Players        | Median length | Rounds that paid |
| -------------- | ------------- | ---------------- |
| 4, 240 matches | 174 s         | 56%              |
| 8, 240 matches | 218 s         | 58%              |
| 4 quick, 400   | 78 s          | 56%              |

Bots take 5 to 9 s of the 25 s for picking and placing. People need more, so expect four to six minutes.

**Phone:**

- Pick and place: the stick moves, A is "Take" and then "Put down", B is "Turn". A button that would do nothing is dim. The line above says what the thing is and does.
- Run: the stick runs, and A is "Jump", half of the screen. It is there as soon as your thing is placed, so a thumb can rest on it before the start.
- There are no secrets. All eyes belong on the TV.

**TV:** a fixed camera shows the whole room. From the sofa you must see your sock, every trap and whose it is, the drawer, the clock and the points. Each player has a colour, a shape and a sock pattern of their own.

**Weaker, eliminated and late players:**

- A caught sock waits 1.4 s or less and is then limp: slow, with a low hop, but safe from traps. It may still slide home for a point. The longest that anybody had nothing to do in 40 matches of eight bots was 18.1 s.
- A trap scores while its owner lies in a pit, so a slow runner can win by building well.
- After two failed runs a finish pays 2 more.
- A phone that drops is played by a bot, and gets its sock back.

**Bots:** they look for a way through the room as it really is, with the same jumps as people, and run it with their own delay. They put traps next to the way that others will take, but keep a way for themselves, and help when nobody got home. `easy` reacts late and jumps badly, `hard` runs cleaner.

**Options for the host:** besides the full or quick match.

| Option  | Values                 | Changes                                                                            |
| ------- | ---------------------- | ---------------------------------------------------------------------------------- |
| Target  | 15, **24**, 40         | the points to win, with 5, 7 or 10 rounds. Bots need about 2, 3 and 4.5 minutes    |
| Time    | short, **usual**, long | seconds to pick, place and run: 6/10/22, 9/16/32, 14/28/45                         |
| Things  | kind, **mixed**, mean  | how many of the things in a pile hurt                                              |
| Gravity | moon, **usual**, heavy | 0.6, 1 or 1.2 times the pull. Every bare room can be finished with each, both ways |

**One match with four:** Ana takes a cactus and puts it where everybody lands. Marko has the mattress and lays it over the gap beside it. All four get home, "Too easy!", and nobody gets a point. The next pile is full of traps. Iva hangs the iron over the way to the drawer. It drops on Marko and on Ana. Grandfather is late, walks under it while it goes up again, and is the only one home: eight points. Marko flops over the floor and slides in for one more. Now everyone wants the scissors.

**Look and sound:** a small stage of felt and wool, sewn with visible stitches: a teal laundry room, a balcony at dusk, a yard with washing in the wind. Backgrounds are muted, socks and traps are bright. A tiptoeing bass and a clarinet play, and drums join when the drawer closes. Everything is made by the game's code.

**Riskiest assumption, and how we test it:** that running and jumping on a phone feels exact enough for people. Machines say yes. Next is a sofa with four people: count how often somebody says "but I did press".
