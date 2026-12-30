# Afterglow

**Pitch:** Lantern boats draw walls of light across a lagoon at dusk. A rival's light sinks you, so trap them in yours, and ride beside theirs to steal it.

**Core verb and twist:** steal. Riding close beside a rival's light turns it into your colour, piece by piece. Your own light never hurts you, so a wall that kept you out becomes a door for you and a trap for its owner.

**Closest existing games, and what we do differently:** games about leaving a deadly trail are as old as arcades. In most of them the wall stays, your own wall kills you, and whoever is out sits and watches. Here light fades after 7 seconds, changes owner, spares its owner, and those who are out keep playing. The look is ours too: wooden boats, water, pines and mist, and no grid, no vehicles from films, no neon city.

**Players:** 2 to 8, everyone alone. Bots fill up to 5.

**Match:** seven rounds of about 20 seconds, on four lagoons in random order. The quick match has two rounds. The last round pays double. The most points win. If first place is shared, those players ride a decider in a smaller lagoon, up to three times. Only those who lasted longest ride the next one. If nobody can be separated even then, which takes phones that nobody touches, the lot decides.

**Rules and numbers:** all in `RULES` in `sim/rules.ts`. The ones that shape the game:

| Rule                                   | Number                                             | Why                                                         |
| -------------------------------------- | -------------------------------------------------- | ----------------------------------------------------------- |
| Somebody sinks while you are afloat    | 1 point                                            | Staying alive counts                                        |
| Somebody sinks in light of your colour | 2 points, 4 if they wear the crown                 | Setting traps beats hiding, and everyone hunts the leader   |
| Glow                                   | starts at 60%, each stolen piece adds 3%           | Stealing is the only way to refill                          |
| Shield                                 | from 50% glow, one touch of light costs all of it  | A first mistake is forgiven                                 |
| Burst                                  | a full tank lasts 1.5 s, 23 units/s and not 15     | It spends the shield, so every burst is a choice            |
| Stealing                               | within 3 units, along the light, after 0.3 s       | Close enough to be brave                                    |
| Stolen light                           | hurts after 0.3 s, and does not last longer        | Nobody sinks in a wall that changed under them              |
| Mist                                   | closes in from second 10 to 28, and puts light out | Rounds end while people still care                          |
| Last light                             | from second 28 nothing can be stolen               | A crowd would otherwise keep refilling its shields for ever |
| Shore, rocks, mist, other boats        | slow you down, never sink you                      | Only light sinks a boat. One rule to learn                  |

Everybody left at 45 seconds shares the round. Bots stronger than today's normal ones never got there in 48 matches.

**Phone:** a stick that steers left and right, and Burst. The boat sails by itself. A ghost keeps the same controls, so no thumb is dropped. Between rounds the phone shows your points. The line at the top says whether you have a shield, and how to get one. Nothing is secret.

**TV:** a fixed camera over the whole lagoon. Each boat has its player's colour and shape. The shape also stands on the light every few metres. The ring around a boat is its glow: thin and orange without a shield, wide and cream with one. Light that is about to go sinks to the water, and flat light is harmless. Scores are at the top left in seat order.

**Weaker, eliminated and late players:** a boat that sinks becomes a ghost, which passes through everything and keeps stealing light. A trap set by a ghost pays the same 2 points. So nobody waits, and somebody who sank first can still win points. Bots take over a dropped phone.

**Bots:** they pick from eleven ways to turn by how far each stays clear, then lean towards light to steal or a bow to cut. Levels differ in reaction (1, 0.75 and 0.4 s), how far they look, how often they do not look at all, and nerve.

**Look and sound:** warm, wet and quiet, then suddenly not. Dark teal water, the last orange of the sunset, muted pines, and only the players in full colour. Plucked chords, with a beat for the last light. Each player has their own note.

**Performance risks:** the glow on the water covers many pixels when eight trails cross. Triangles are few.

**Out of scope for the first version:** teams, items, more lagoons.

**Riskiest assumption, and how we test it:** that people understand from the picture alone that light in their own colour is safe, and that riding beside other light steals it. Watch four people who were told nothing: by the third round, does anyone ride beside a rival's light on purpose?
