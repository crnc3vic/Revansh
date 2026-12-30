# Short Game

A working title. It has not been checked for trademarks.

**Pitch:** Eight balls, one cup, no turns. Everyone putts at the same time on a sewing table. Speed gets you in first, and care gets you in with the fewest putts.

**Core verb and twist:** putt. Nobody waits for a turn, so a rival's ball is part of the course. Use it as a cushion, or knock it into the tea.

**Closest existing games, and what we do differently:** mini golf games usually take turns, or let balls pass through each other, and count strokes alone. Here balls collide, being first pays most, and the clock shrinks once a ball is in.

**Players:** 1 to 8, each for themselves. Bots fill up to five.

**Match:** nine holes, about 3 minutes with bots, probably 4 to 5 with people. It opens with one of the two easy holes, and The Last Stitch at the end counts double. The quick match has two holes. A hole lasts at most 40 seconds, and 10 more once the first ball is in. The most points win. Players who tie for first place play one short extra hole: first ball in wins, or the nearest ball after 15 seconds.

| Hole            | What it does                                      |
| --------------- | ------------------------------------------------- |
| Buttonhole      | Sewn-on buttons kick balls back                   |
| Dog Ear         | A folded corner to bank off                       |
| Ruler of All    | A ruler turns across the way                      |
| Tea Break       | Spilled tea sends a ball back to where it was hit |
| Zip Line        | Zips carry balls along                            |
| Deep Pockets    | One pocket leads to another, close to the cup     |
| The Crease      | The felt slopes, so aim above it                  |
| Spool Party     | Two spools slide across                           |
| The Last Stitch | A turning ruler, and tea around the cup           |

**Rules and numbers:** all in `RULES` in `sim/rules.ts`, and the holes in `sim/holes.ts`. The ones that shape the game:

- The places pay 7, 4, 2 and then 1 for everyone else who gets in. The fewest putts pay 3 more, to everyone who shares them.
- A golden button off the straight way pays 2 to the first ball that touches it. A hole in one pays 2.
- Whoever leads alone wears the crown and starts from the back of the tee. The first hit of each rival on the crowned ball takes 1 point from the leader.
- A new putt is possible as soon as the ball lies still, or after 3.5 seconds if it only rolls slowly.
- When the time is up, balls that still roll may drop. New putts do not count.
- Hits between balls are worked out from the same moment for everyone. When two balls reach the cup together, the nearer one is first.

**Phone:** one flick on the glass. Up is the way the player's arrow points on the TV. The arrow points at the cup, or at the spot that leaves the easiest next putt. A flick to one side turns the putt to that side. Faster rolls further. The bend of a flick is ignored, because thumbs move in arcs. Nothing on the phone is secret.

**TV:** a fixed camera over the whole hole, a little closer while a hole is announced. Each ball has its player's colour, and the shape floats above it. Only people have arrows. Every ball sews a line of stitches where it rolls, so everyone can see what just happened.

**Weaker, eliminated and late players:** nobody is eliminated. After the first ball is in, the hole ends within about 15 seconds, so nobody waits more than 20 for the next putt. Only a play-off can take longer. A bot takes over a dropped phone.

**Bots:** they differ in aim, pace, and how often they go for the golden button or the leader. The numbers are in `bots.ts`. They do not time moving things.

**Balance:** full matches with bots, on a cloud machine.

| Match                                      | Matches | Wins |
| ------------------------------------------ | ------- | ---- |
| Hard bot against three normal ones         | 200     | 60%  |
| Hard bot against one normal one            | 150     | 80%  |
| Hard bot against seven normal ones         | 150     | 35%  |
| Normal bot against three easy ones         | 200     | 32%  |
| Twice the aim, against three normal rivals | 200     | 43%  |

Hard bots make about 60% of the error of normal ones and think 60% as long. Under earlier rules without the crown a bot with half the error of its rivals won 86% of 100 four-player matches.

"Twice the aim" makes half the error of its rivals at the same pace. That row was measured with stronger bots than today's normal ones. It wins less often than hoped, because pace and traffic matter as much as aim. No single skill runs away with the match.

**Look and sound:** felt, cord and thread on a cutting mat, under a warm lamp. The world stays muted, so the players and the gold stand out. A lazy plucked tune, with the rattle of a sewing machine in the last seconds. Everything is made in code in `view/`.

**Performance:** the busiest playtest, with eight players, drew 70 draw calls and about 57,000 triangles. Frame rate on a real TV has not been measured.

**Out of scope for the first version:** teams, jumps, swinging the phone, holes made by players.

**Riskiest assumption, and how we test it:** that people accept "up is my arrow" when the arrow points left or down on the TV. Watch a new player on Zip Line, where the way turns back. If they flick the wrong way after the third hole, the arrow must be replaced by aiming with a stick. Only people can answer that, and it has not been tried yet.
