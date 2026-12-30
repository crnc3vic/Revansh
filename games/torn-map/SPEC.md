# Torn Map

A working title. It has not been checked for trademarks.

**Pitch:** Everyone is lost in the same dark maze. The map was torn, and each phone has a different piece of it, so nobody gets out unless people shout.

**Core verb and twist:** guide. The TV shows where everybody stands and no walls. The walls are only on the phones, and hardly ever on your own.

**What the phone gives:** a private piece of the map above the stick. No other way of playing can hide it from the person beside you.

**Closest existing games, and what we do differently:** games in which one person reads a manual to another are a known party genre. Here everybody walks and everybody guides at the same moment, and who helps whom changes with every step. In our own `dark-rescue` the TV shows the mine and light is the tool. Here there is no light to carry, no enemy, and talking is the only tool.

**Players:** 2 to 8, all together. Everybody wins or everybody loses. Bots fill up to 4.

**Match:** three mazes, each larger than the last, about 4 minutes. The quick match is one maze of the second size. One clock for the whole match: what is left of one maze helps in the next. When it reaches zero, the match is lost.

**One maze**

1. Look, 4 seconds. The TV shows the floor of the maze, cut into zones. Each zone carries the colour and shape of the person who holds its map. No walls are shown.
2. Everybody walks at once. Each player has one key in their own colour and shape somewhere in the maze, in a zone whose map somebody else holds. Everybody starts at a different place. The TV does not show keys. The map of that zone does.
3. A wall that you bump into lights up on the TV for 2 seconds and leaves a faint chalk line for the rest of the maze.
4. Holes are only on the maps too. Whoever steps into one climbs out where they started after 2 seconds, and the clock loses 4 seconds. The hole stays visible on the TV from then on.
5. Whoever has their key goes to the exit, which everybody sees on the TV from the start. It is always in the middle half of the top row, so that its door faces the sofa. The door opens when all keys have been brought there, and whoever has brought one may walk away again to guide. When everybody is through, the next maze begins. Whoever is through can go on guiding.

**Rules and numbers** (all in `sim/rules.ts`)

| What             | Number                                                                                                                                         |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Size of the maze | 8 x 5, 10 x 6 and 12 x 7 squares. A tenth of the walls is taken away, so there are loops                                                       |
| Clock            | 75 s for the first maze, 85 more for the second, 95 more for the third                                                                         |
| Walking          | 3 squares a second. Walls stop you, and you slide along them                                                                                   |
| Holes            | 1, 2 and 4, never on the only way to a key or to the exit                                                                                      |
| Zones            | One for each person, at least 2. Rectangles of about equal size, and not long and thin, because a long side makes the squares small on a phone |
| Way to a key     | Start and key, and key and exit, are at least half of width plus height apart, where the maze allows it                                        |
| Between mazes    | 3 s. The clock stands still, as it does while people look                                                                                      |
| Stars            | 1 for getting out, 2 from 25 s left, 3 from 60 s. In the quick match from 15 and 32 s                                                          |

**Who holds which map:** only people hold pieces, because a bot cannot talk. With one person and bots, that person holds the whole map. When a phone drops and a bot plays for it, its piece goes to the next person at once. It comes back when the person does. Nobody starts in the zone whose map they hold, unless there is only one person. In a match of bots alone every bot counts as a person. The match is not told when a bot takes over, so bots mark their inputs (`BOT_MARK`).

**Meeting:** people walk past each other. Only those who wait at the door make room for each other.

**Help with walking:** whoever pushes towards an opening a little beside it is led into it.

**Phone:** the pad with a stick, no buttons, and the `picture` of the pad: the piece of the map, the same way up as the TV, with walls, holes, keys in the colour of their owner, and the exit. It does not show where people are, so one has to look up. The line above says what to do now: which key you look for, or that you have it and go to the exit. The picture is one drawing for each maze and does not change with every step.

**TV:** a fixed camera from above over the whole maze. Players are small figures with a glow, in their colour, with their shape above them and their name. The floor of a zone has a thin border and the large faint shape of the map's holder, so that "Who has the map here?" is answered at a glance. The name of the holder is written in the corner of the zone, and a dot marks each square, as on the phones, so that people can count. Clock large at the top, keys found beside it.

**Weaker, eliminated and late players:** nobody is out. A player who walks badly can still guide well. A bot takes over a dropped phone.

**Bots:** they know the way, but walk like somebody who is being told: they stop at crossings, sometimes turn wrong, and never step into a hole on purpose. Easy, normal and hard differ in how long they stop and how often they err. Four bots alone, 200 matches each: normal gets out in 74% of full matches and 79% of quick ones, easy in 36% and 51%, hard in all.

**Awards** for everybody, for: most guided (the way that others walked on this map), most bumps, most falls, first key, first out, longest way, no bump at all.

**Look and sound:** paper, ink and lantern light. The floor of the TV is a huge torn parchment on a dark table, and the walls that light up are drawn with ink. Palette `#f3e3c3`, `#3a2a20`, `#1c2b33`, `#d9803a`, `#7fa38a`. Plucked strings and a hand drum that gets quicker with the clock.

**Out of scope for the first version:** enemies, doors with switches, choosing a maze.

**Riskiest assumption, and how we test it:** that six people who shout at once is fun and not noise. Watch whether people use names ("Mia, left!").
