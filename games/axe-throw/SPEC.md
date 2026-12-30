# Split Decision

A working title. It has not been checked for trademarks.

**Pitch:** Everyone throws axes at the same slab of wood, all at once. A bell pays every axe that is still in the wood, so the best moment to knock a rival out is just before it rings.

**Core verb and twist:** throw. An axe earns nothing when it lands. It earns when the bell rings, and until then anyone can knock it out.

**Closest existing games, and what we do differently:** axe and knife throwing games usually take turns or ask one player to avoid the axes already there. Here nobody waits for a turn, hitting an axe is the attack, and points come from holding a place.

**Players:** 1 to 8, each for themselves. Bots fill up to five.

**Match:** five targets with three bells each, about 3 minutes and 20 seconds. The first bell comes after 14 seconds, the next ones after 11 each. The last target pays double. A quick match is one of the first three targets, about 40 seconds. The most points win. Players who tie for first place throw one more axe each, and the closest to the middle wins. If even that is equal, the best single bell decides, then a lot drawn at the start.

| Target       | What it does                                 |
| ------------ | -------------------------------------------- |
| Old Oak      | One big slice that stands still              |
| Slow Turn    | It turns, and the middle stays               |
| The Swing    | It swings, so throw ahead of it              |
| Three Stumps | Three slices rise and fall                   |
| Mill Wheel   | Four small slices go round, twice the points |

**Rules and numbers:** all in `RULES` in `sim/rules.ts`, and the targets in `sim/targets.ts`. The ones that shape the game:

- Rings pay 5, 4, 3 and 2 from the middle outwards. The steps are small, so a beginner who hits the wood stays in the match.
- The golden knot pays 8 and moves after every bell. It is the second way to be good: the crowd fights for the middle, and the knot is small and off to the side.
- Everyone has three axes in the wood, or two with six or more players. One more throw takes back the one that pays least, so there is always a reason to throw and always a small risk. The old axe leaves at once, so a throw in the last 0.6 seconds before a bell gives up its pay.
- An axe that lands close to a rival's axe knocks it out. Players cannot knock out their own.
- Whoever leads alone wears the crown. Their axes have a golden rim, sit loose (they fall to a hit from further away) and pay 3 points at once to whoever knocks one out.
- Two axes that land in the same step both stay.

**Phone:** one flick on the glass. The direction aims left and right, the finger speed sets the height. The same flick always lands on the same spot. The bend of the flick only bends the path on the TV, because thumbs move in arcs and people would be punished for that. While the axe flies and for a moment after, the phone says what it will pay, or after a miss what to change. Nothing on the phone is secret.

**TV:** a fixed camera on the wall. Axes fly from the player's own plate at the bottom. Handles have the player's colour, and a coin on the end has the shape. Plates show the score and, in red, what the next bell will pay. The bell clock is at the top right. The last miss of each player stays marked on the wall until the next throw.

**Weaker, eliminated and late players:** nobody is eliminated. The most anyone waits is a 9-second play-off or 4 seconds between targets. A bot takes over a dropped phone.

**Bots:** they differ in aim, pace, how well they lead a moving target, and how readily they risk three good axes. The numbers are in `bots.ts`.

**Balance:** measured over 200 full matches per row with bots, on a cloud machine.

| Match                                         | Wins |
| --------------------------------------------- | ---- |
| Hard bot against three normal ones            | 81%  |
| Normal bot against three easy ones            | 53%  |
| Hard bot against seven normal ones            | 53%  |
| A quarter less error than three normal rivals | 56%  |

Hard bots make about two thirds of the error of normal ones. Before the crown loosened the leader's axes, a bot with half the error of its rivals won 98% of four-player matches. The last row was measured once while tuning, with a bot that is no longer in the code.

**Look and sound:** a timber yard at night: a wall of blue-green logs, warm lamps, pale wood and burnt numbers. The world stays muted, so the only strong colours are the players and the gold. Stomps, a plucked bass and a thin fiddle, with claps in the last seconds before a bell. Everything is made in code in `view/`.

**Performance:** the busiest playtest, with eight players, drew 56 draw calls and about 52,000 triangles. Frame rate on a real TV has not been measured.

**Out of scope for the first version:** swinging the phone, teams, special axes.

**Riskiest assumption, and how we test it:** that people can control height by finger speed after a few throws. Watch a new player's first target: by the third bell, most throws should hit the wood. If not, lower `liftGain`. Only people with real phones can answer that, and it has not been tried yet.
