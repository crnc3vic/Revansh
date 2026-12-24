# Papercut Rally

**Pitch:** Tiny cars race around a paper island, all on one screen. Three short races, and the last one is worth the most.

**Core verb and twist:** drift. Hold the button through a corner and let go for a boost. Driving close behind a rival gives extra speed, so the leader is always being hunted.

**Closest existing games, and what we do differently:** top-down racers with small cars are an old genre. Ours shows the whole track, so nobody is ever off the screen or knocked out. There are no weapons or random items. Speed comes only from drifting, slipstream and the line you drive.

**Match:** three races on three tracks, in random order. A race has 5 laps. The quick match is one race of 4 laps. The most points win. `result()` in `sim/index.ts` holds the tie-break.

**Rules and numbers:** all in `RULES` in `sim/rules.ts`. The ones that shape the game:

- The last race pays half as much again, so the title is usually still open.
- The first grid is drawn by lot. After that the leader starts last.
- The soft verge halves the top speed, but a running boost ignores it. That makes a brave cut possible.
- Once the winner is home, the others have 10 seconds. Nobody waits long.
- A car that makes no progress for 2 seconds hops back onto the road.

**Phone:** a stick that steers left and right, and Drift. The car accelerates by itself. The phone shows your place, and your points between races.

**TV:** a fixed camera over the whole track. Every car carries its player's colour and shape. Race order is at the top left, the lap at the top right.

**Weaker, eliminated and late players:** nobody is eliminated. Slipstream and the grid order pull the field together. Bots fill the field to six cars and take over a dropped phone.

**Look and sound:** layered cut paper, with thick edges, long shadows and one strong palette for each track: Clay Bay, Pine Loop and Night Shift. Sound is synthesized in `view/song.ts`.

**Riskiest assumption, and how we test it:** that people follow their own small car among eight from three metres away. Only a real sofa and TV can answer that, and it has not been tried yet.
