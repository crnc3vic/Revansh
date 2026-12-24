# Blame the Goat

**Pitch:** A herd of mountain goats is tied to one rope and has to reach the last cable car down. Everybody wins or loses together, and after every fall the game says whose fault it was.

**Core verb and twist:** pull. The rope swings you, saves you and drags you off the cliff. Two things are ours. A goat that is hit only gets dizzy: the herd drags it along or wakes it with a nudge, so one mistake never ends the run for all. When the whole herd does fall, the first goat that lost its footing gets the blame and wears a cowbell until somebody else earns it.

**Closest existing games, and what we do differently:** co-operative platformers with players on a rope are an existing genre. Ours has one endless-feeling mountain dealt from shuffled sections instead of numbered levels, dead weight instead of instant death, hauling as an active job, and blame. Characters, sections, art and texts are our own.

**Players and modes:** 2 to 8 on one rope, one team. Bots fill the herd to four. Order on the rope is drawn by lot for every match.

**Match:** one climb from meadow to summit against one clock. Full: 9 sections. Quick: 3. Sections are drawn from a pool and sorted from easy to hard. The herd wins when every goat stands on the platform of the cable car before the clock ends. Stars: one for arriving, one for at least 70% of the bells, one for arriving with a quarter of the time left.

**Rules and numbers:** all in `RULES` in `sim/rules.ts`. The ones that shape the game:

- A jump carries 5.6 across and 2.6 up. The rope is 3.4 long. So one goat can never clear a wide gap while the next one stands still, and the herd has to go together.
- The rope is a soft spring. It bends over cliff edges, so a goat below an edge is pulled up and not into the rock.
- A standing goat holds one dangling goat. Two dangling goats drag it to the edge, unless it digs in.
- Dig in: a goat on the ground cannot be moved, and it hauls dangling neighbours up. In the air beside a cliff it clings for a moment.
- A dangling goat can tap Jump to climb the rope, a bit with every kick.
- Dizzy lasts 4 seconds, or until another goat nudges it.
- The herd returns to its last flag when nobody has footing any more. After three falls in one section an eagle carries everyone to the next flag. The clock is the only price.
- Wind pushes back everyone who does not dig in, and is announced a second before.

**Phone:** a stick that walks left and right, Jump, and Hold. The note says when you hang, when you are dizzy, and who has the blame. Nothing is secret here. The phone gives eight people a controller.

**TV:** one side-on camera that follows the herd and is wider for a bigger one. Goats carry their player's colour on a coat and their shape above their head. Clock at the top, bells and the way to the summit beside it.

**Weaker, eliminated and late players:** nobody is out. The others can carry a beginner, since a goat that only holds is useful and one that does nothing gets dragged along. Bots take over a dropped phone.

**Bots:** they follow the route of the section, wait for the goat behind them, jump together, dig in when a neighbour hangs, and wake dizzy goats. Levels differ in reaction and in how often a jump goes wrong.

**Look and sound:** a printed mountain travel poster: few flat colours, hard light and shadow planes, paper grain. The palette moves from morning meadow over noon rock to evening snow. Brass-band oompah that gains drums when the clock runs down, goats that bleat at their own pitch.

**Performance risks:** eight goats and seven ropes over a wide view of the mountain. The whole mountain is one mesh, and all scenery that stands still is two more.

**Out of scope for the first version:** goats standing on each other, versus mode with two herds, hand-made endings.

**Riskiest assumption, and how we test it:** that eight people on one rope is funny and not only frustrating. Bots can prove that every section can be finished. Only a sofa can answer the rest: watch whether people shout at each other and laugh, or go quiet.
