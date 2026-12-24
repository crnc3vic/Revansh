# Ricochet Yard

**Pitch:** Tanks in a container port at dusk. Shells bounce, a hit off a wall counts double, and every wreck is pressed into a cube that becomes a new wall.

**Core verb and twist:** bank. A direct hit is worth 1, a hit after a bounce 2. So the best shot is rarely the shortest one, and hiding behind a container is no safety. The yard changes all the time, because wrecks stay as cover.

**Closest existing games, and what we do differently:** tank duels with bouncing shells are an old genre. Ours has no mines, no mazes and no lives. Banks pay double, wrecks turn into walls that can be shot away, and whoever is hit steers the crane that brings the next tank.

**Match:** three rounds of 70 seconds on three of four yards, in random order. About 4 minutes. The quick match is one round of 60 seconds. In the last 15 seconds of a round, shells bounce five times and guns load twice as fast.

Most points win. If the best scores are equal, those players play a decider: one life each, inside a circle of light that closes to nothing in 13 seconds. The last tank in the light wins. The others wait at most 15 seconds and a bit.

**Rules and numbers:** all in `RULES` in `sim/rules.ts`. The ones that shape the game:

| What              | Number                                                                                                                                 |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Hit               | 1 point, 2 after a bounce, and 1 more against the sole leader, who wears a crown                                                       |
| Own shell         | costs 1, never below 0. It cannot hurt its owner in the first 0.3 seconds                                                              |
| Shells            | two in the gun, 1.5 seconds to load one. Two bounces, and the third wall breaks it                                                     |
| Shell meets shell | both are gone, so a shell can be shot down                                                                                             |
| Speed             | tanks 8.5, shells 17 units a second. The yard is 48 by 26, a tank 2.6 wide                                                             |
| Wreck             | becomes a cube on the nearest square, unless that would wedge another tank in. Three shells break it. At most 8, the oldest goes first |
| Back after a hit  | 2.4 seconds on the crane. The gun is empty on landing, and the tank is safe until its first shell is loaded                            |
| Crate             | every 7 seconds, at most two, at the free place furthest from all tanks                                                                |

A hit in the last step of the clock counts. When two shells reach one tank in the same step, the closer one scores. Two tanks can wreck each other.

| Special shell | What it does                                         |
| ------------- | ---------------------------------------------------- |
| Splitter      | becomes three at its first bounce                    |
| Superball     | a third faster, seven bounces                        |
| Drill         | goes through one wall, and bounces as usual after it |

Every player gets the three kinds in an own random order, each once before one repeats.

**Phone:** one stick and Fire. The stick drives. While Fire is held the tank stands still and the stick turns the gun. Letting go shoots, and a tap shoots straight ahead. On the crane, the stick steers the hook. The line below shows the loaded shells, and names a special shell. That name is private: the TV only shows a lamp on the tank. The controls never change during a round, so a thumb is never dropped.

**TV:** a fixed camera over the whole yard. Tanks have their player's colour, with the shape on the hatch and above it, larger at the start of a round. Dots show the aim up to the first wall and a little beyond. Everyone sees them, so aiming long is a warning. Shells have a coloured rim and a white core that turns gold after a bounce. Scores stay in seat order.

**Weaker, eliminated and late players:** nobody is out for more than 2.4 seconds, and even then steers the crane. Crates land far from everyone, so they are no reward for the strongest. The crown makes the leader the best target. A dropped phone is played by a bot, and gets its seat and points back.

**Bots:** they drive to crates, rivals and free places, look for a shot along straight and bounced lines, and step aside for shells. Levels differ in reaction (500, 300 and 180 ms), error, how far they aim ahead and how many bounces they think of (0, 1 and 2). They do not look at which special shell a rival has.

**Look and sound:** heavy, sunny, toy-like. Concrete and faded steel under a low sun, so that only tanks and shells have strong colour. A bounce rings, and each further bounce rings higher. A stubborn bass with hammers on steel, joined by a horn line in the rush.

**Performance risks:** eight tanks in the rush, with many shells, trails and explosions.

**Out of scope for the first version:** teams, more yards, walls that move.

**Riskiest assumption, and how we test it:** that people try banks and do not only shoot straight. If fewer than a quarter of the hits of new players are banks after two matches, the sight line should show more of the second leg. Watch four people play two matches and count.
