# Shove

**Pitch:** Round hippos in swim rings barge each other off the tiled floor of an old bathhouse. The hardest hits break the floor, so every good shove leaves less room for the next one.

**Core verb and twist:** shove. Hold to charge, let go to launch belly first. A full charge breaks the tile where it lands, and the one who shoved is now standing on it.

**Why a phone:** eight players on one floor, each with a thumb stick. The phone also says when you climb back in, which would be clutter on the TV.

**Closest existing games, and what we do differently:** push-out arenas with balls or wrestlers are an old genre. Ours has no items, no health and no random events. The players wear the floor down themselves, and falling in is a short swim and not the end of the round.

**Match:** three rounds on three of four floors, in random order. The quick match is one round. A round has two parts:

1. **Open bath**, 50 seconds (quick: 40). Who falls in swims, and climbs out again after 2.2 seconds at the nearest tile. It ends early when less than 40% of the floor is left.
2. **Last stand.** Everybody hops onto a fresh round floor, which crumbles from the edge in 14 seconds. Nobody climbs back. The last one dry gets the prize.

**Scoring:**

| What                                                    | Points |
| ------------------------------------------------------- | ------ |
| Your hit sends a rival into the water, within 3 seconds | 1      |
| The same, when the rival wears the crown                | 2      |
| Last one dry                                            | 2      |
| Last one dry in the final round of a full match         | 4      |
| Falling in by yourself                                  | 0      |

The only player with the most points wears the crown, so everyone can see who to hunt. A tie for first place after the last round is played out: the tied players meet in one more last stand. If the last ones fall in the same instant, whoever is nearer the middle was last.

**Rules and numbers:** all in `RULES` in `sim/rules.ts`. The ones that shape the game:

- A tap launches at 9 units a second, a full charge of 0.7 seconds at 22. A tap moves a rival about 1.5 units, a full hit about 5, which is two tiles. Charging slows you to 45%.
- A shove of 60% power or more cancels the charge of the one it hits. A tap does not, so tapping alone loses to charging.
- Only a launched hit hurts the floor. From 50% power it cracks a tile, and a cracked tile breaks at the next one. From 80% it breaks a whole tile at once and cracks the tiles next to it.
- After a launch you need 1 second before the next charge.
- A breaking tile shakes for 0.7 seconds before it falls. That is time to leave it.
- Walking stops at the edge. Only a launch, a hit or a tile that breaks puts a hippo in the water.
- Nobody falls before their middle has been over water for 0.14 seconds. A full launch therefore crosses a gap of one tile.
- After climbing out nobody can touch you for 1.5 seconds, or until you charge.
- The floor grows with the group: 2 to 3, 4 to 5, and 6 to 8 players.

**Phone:** the pad, with a stick and Shove. The controls never change during a round, so no thumb is dropped. The line above says your points, or "Swim! Back in 2". Between rounds the phone shows your points.

**TV:** a fixed camera above the pool, closer for small groups and for the last stand. Swimmers cannot leave the picture. Every hippo carries its player's colour, and its shape above the head. An arrow on the floor grows with the charge. Points are at the top left in seat order, with a crown for the leader, and the clock is at the top right.

**Weaker, eliminated and late players:** in the open bath a fall costs about three seconds, and the swimmer steers to pick where to climb out. In the last stand the first one out swims freely for at most 14 seconds. A weaker player can stay near the middle, wait for others to charge and step aside. Bots fill up to five and take over a dropped phone.

**Bots:** they aim with the stick like people, with an error of up to about 37, 31 and 19 degrees for easy, normal and hard. Better ones lead a moving target, step aside from a charge, look where a shove would send a rival, and wait for a fuller charge.

**Look and sound:** steamy, glazed and silly. A bathhouse at dusk: cream and blue tiles with brass, over deep green water that throws light on everything. Colours of the room stay muted, so the hippos stand out. Rubber squeaks, cracking crockery, big splashes, an attendant's whistle and a cheeky brass band.

**Performance risks:** the last stand with eight players, a crumbling floor and several splashes. Tiles, cracks and drops are instanced.

**Out of scope for the first version:** items, teams, moving floors, a handicap.

**Riskiest assumption, and how we test it:** that charging, aiming and stopping before the hole you made feels good with a thumb on glass. Bots can only show that it is fair. It needs four people on a sofa.
