# Ferry's Coming

**Pitch:** The ferry is on its way with families who have nowhere to sleep. You are a team of crabs in paper hats, and you have about a minute and a quarter to turn piles of stone into a street of homes.

**Core verb and twist:** carry. The twist is that the clock is a ship that everybody sees coming, and that each house has a wish that only one phone knows.

**Closest existing games, and what we do differently:** co-op kitchen, moving and building scrambles. Here there are no orders that expire and no separate levels to unlock. The whole island is one street, every house shows what it needs next, one deadline counts for all, and the last step of every house needs somebody to shout.

**Why it needs phones:** the wish for a door is a secret on one phone. The team has to talk, and the player who knows it is often the one with the full claws. Eight players also fit without eight gamepads.

**Players and modes:** 2 to 8, all in one team. Bots fill up to four. Everyone wins or loses together.

**Match:** three days on three maps: The Quay, The Canal, The Old Walls. A quick match is one day on a random map. A full match takes about four minutes, a quick one a little over a minute.

**A day:**

1. Three seconds to look around, while the ferry leaves.
2. Build. The day ends when the ferry docks, or as soon as every family has a home.
3. Seven seconds at the pier. Families walk to the finished houses, and the lights go on. The rest stay on the beach.

**A house:**

1. One or two plots start with rubble. Grab it and throw it away.
2. Walls: 3 stones, or 4 for two floors. Then hammer.
3. Frame: 1 beam. A log becomes a beam at the saw. Then hammer.
4. Roof: 2 loads of tiles, or 3 for two floors. Then hammer.
5. Door: fish, sun or anchor. The owner of the wish sees it on their phone from the roof on. After 14 seconds without a door the family calls it out, and the TV shows it too. A wrong door is refused and stays in your claws.

**Carrying:** everything goes slower with a load. A beam is dragged at 42% of walking speed by one crab and carried at 88% by two. Stones, logs, tiles and doors can be thrown, to a friend who catches them or straight into a house. Tiles that land on the ground break. With empty claws the throw button is a short dash, which knocks a load out of whoever you run into.

**Trouble:**

| What       | When it comes                   | What it does                                                    | What helps                                |
| ---------- | ------------------------------- | --------------------------------------------------------------- | ----------------------------------------- |
| Burst pipe | every map                       | a growing puddle where crabs slide                              | hold Grab on it for 1.8 s                 |
| Goat       | every map                       | eats what lies around, one thing every 1.4 s or so              | throw it out, best into the sea           |
| Wind       | from day 2, warned for 4 s      | pushes empty-handed crabs, lifts tiles that are not hammered in | hold something, hammer the roof down      |
| Lightning  | day 3 and quick, warned for 4 s | sets a house on fire, which takes one part every 6 s, up to 3   | a bucket from the well, carried or thrown |

The first day has only pipes and goats.

**Who wins:** the team, with one star at 60% of all families housed, two at 80%, three at 100%. The results list players by how much they helped, and everybody gets an award.

**Rules and numbers:** all in `RULES` in `sim/rules.ts`, maps in `sim/maps.ts`, the times of trouble in `PLANS` in `sim/index.ts`. The important ones:

| Number                 | Value                                                                        |
| ---------------------- | ---------------------------------------------------------------------------- |
| Time to build          | Quay 80 s, Canal 91 s, Old Walls 78 s, and 95% of it in a quick match        |
| Less for bigger teams  | × 0.92, 0.92, 0.91, 0.85, 0.80, 0.77, 0.75 for 2 to 8 players                |
| Houses a day           | 2, 3, 4, 5, 5, 6, 6 for 2 to 8 players                                       |
| Houses with two floors | none on day 1, 20% on day 2, 50% on day 3, one day earlier from 6 players on |
| Hammering              | walls 2.6 s, frame, roof and saw 1.8 s. Two crabs work 1.7 times as fast     |

**Why the numbers are like this,** measured with teams of equal bots, on a cloud machine. 200 matches for each number with normal bots, 24 with easy ones:

| Matches won   | 2   | 3   | 4   | 6   | 8   |
| ------------- | --- | --- | --- | --- | --- |
| Full, easy    | 4%  | 8%  | 0%  | 4%  | 0%  |
| Full, normal  | 94% | 86% | 83% | 73% | 83% |
| Quick, normal | 56% | 78% | 60% | 66% | 60% |

- Time is the strongest lever. Ten percent less turned a win rate of 95% into 60% or lower.
- Bigger teams get less time because six and eight normal bots won every match with the full time.
- The canal gets more time because two bridges make every way longer.

**Phone:** the stick walks. A is "Grab": a tap picks up and puts down, holding it hammers, saws and mends. B is "Throw". With empty claws the TV rings what a tap would do, with a load where a throw would land, so nobody needs to look down. The line above says what you carry, or the wish of a house: "Shout it! House 2 wants the sun door". Between days it says that the ferry has left or arrived.

**TV:** a fixed camera shows the whole street. Each house has a sign with its number and what it needs next. From the sofa you read the ferry's distance, the signs, your marker above your crab, and the row of homes with the stars. The clock turns red in the last ten seconds.

**Weaker and late players:**

- A weaker player is useful with the stick and one button: every stone counts, and a second pair of claws makes a hammer or a beam faster. Nobody can lose the match alone. The wish makes them the most important player for a moment.
- Nobody is ever out. A knock costs 0.7 seconds.
- A late player waits for the next match, as in every game here. A phone that drops is played by a bot, and gets its crab back.

**Bots:** they take the nearest useful job that nobody else has, carry, hammer, help with beams, put out fires and throw out goats, and say the wish after a moment. `easy` stands around 22% of the time and walks slower, `normal` 17%, `hard` 3% and throws whenever it can.

**One match with four:** Ana, Marko, Iva and their grandfather start on the quay. Grandfather finds the stones, taps, walks to the sign that shows stones and taps again. Iva saws, and Marko runs to take the other end of her beam. A goat eats two loads of tiles before Ana throws it into the sea. House 2 has its roof, and grandfather's phone says "sun". He shouts "sun!", Marko throws him the door, and the house opens. The ferry docks with one house open to the sky, and one family sits on the beach. On the canal Ana throws stones over the water instead of walking. On the last day lightning hits a finished house, everyone runs for the well, and they are one home short of the second star. Somebody asks for another go.

**Look and sound:** sunny, handmade, busy. Pale stone, red tiles, deep blue sea, crabs in the player colours with folded newspaper hats. The light turns to evening as the ferry comes near. A small island band plays, faster when time runs out, and the ship's horn sounds when it docks. Everything is made by the game's code.

**Performance risks:** eight crabs, six houses under tiles, fire and rain on the last day: about 200 draw calls on high, 165 on medium and 120 on low, and 170,000, 140,000 and 90,000 triangles, measured in a cloud browser. Medium and low are above their budgets of 150 and 80 calls at that moment. Frame rate on a real TV is not measured.

**Out of scope for the first version:** more maps, players against players, levels to unlock.

**Riskiest assumption, and how we test it:** that people shout the wish instead of waiting for the TV to show it. Play one full match with four people who do not know the game, and count how many doors go in before the family calls out. If it is fewer than half, wait longer, or never show it.
