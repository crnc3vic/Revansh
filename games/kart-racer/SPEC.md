# Windbreakers

**Pitch:** Kart racers in long scarves tear down a mountain in one pack. Riding in a rival's air grows your scarf, and the scarf is your boost, so everybody wants to be second until the gate comes.

**Core verb and twist:** draft. Boost comes only from somebody else's air. A race is scored like a cycling points race: every gate on the road pays, not only the finish. Leading between gates costs you, and leading at a gate pays.

**Closest existing games, and what we do differently:** kart racers with item boxes, and cycling sprints. We have no items, no luck and no laps. Our own `micro-racers` shows a whole small circuit from above and is about drifting through corners alone. Here the camera sits low behind the pack on an open road, there is no drift, and every move is about another kart.

**What the phone adds:** eight people race on one screen, each with a full controller.

## Match

Three stages on three roads, in random order, about 65 seconds each. The quick match is one stage. A stage has five gates and a finish. Most points win. Level on points: whoever was ahead in the last finish. After the first stage the grid follows the points, with the leader in front, where there is no air to ride in.

## Rules and numbers

All of them are in `RULES` in `sim/rules.ts`. Lengths are in units, and a kart is 4.4 long.

| Rule                                                                                            | Number                            |
| ----------------------------------------------------------------------------------------------- | --------------------------------- |
| Top speed. The kart accelerates by itself                                                       | 42 a second                       |
| Slipstream behind a kart: length, speed gain, time for one piece of scarf                       | 20, +6%, 1.5 s                    |
| Behind a kart that boosts: length, time for one piece                                           | 30, 0.75 s                        |
| Longest scarf                                                                                   | 3 pieces                          |
| One tap on Boost burns one piece. More taps add up                                              | 0.9 s at +35%                     |
| Ramming somebody from behind during a boost steals a piece. The victim slows, then has a shield | to 72% speed, 1.5 s               |
| Two karts that both boost only bump                                                             |                                   |
| Hop: passes over rams and obstacles. No steering, no slipstream                                 | 0.6 s, again 0.35 s after landing |
| Brake: pull the stick down                                                                      | to 68% speed                      |
| An obstacle: speed drops, the obstacle is gone                                                  | to 50% speed                      |
| Soft edge of the road                                                                           | 70% speed                         |
| Gates pay the first half of the field                                                           | 5, 3, 2, 1                        |
| The finish pays more. The last stage pays half as much again                                    | 10, 7, 5, 4, 3, 2, 1, 0           |
| More than this far behind the leader, a balloon carries you back to the pack                    | 52, 1.6 s, one piece of scarf     |

- **Why the balloon:** all share one picture, so nobody may be left behind. The rule is open and has a price: no gate pays while you hang there.
- **Why a boost leaves better air:** whoever attacks first tows the others. The best sprint is the last one that is still long enough.
- **Why braking has a floor:** a leader may stop working, but the pack never stands still.
- A road is a list of bends and widths. Narrow parts make a queue, and leaps throw everyone into the air at once.

## Phone

A stick, Boost and Hop. Boost is dim without a piece of scarf. Left and right steer, and pulling down brakes. The note shows your scarf and points. There are no secrets. Between stages it shows your points and what comes next.

## TV

A camera low behind the pack follows the road. It moves back when the pack stretches, so everybody stays in the picture. A kart is at least 5% of the picture high. Each kart has its player's colour, and the shape floats above it. The scarf shows how much boost is left. Scores are at the top in seat order, and the way to the next gate is above them.

## Weaker, eliminated and late players

Nobody is eliminated. Four players, one much weaker, and one whose phone drops: the weak player hits a barrel, falls back, and hangs from the balloon for 1.6 seconds, then lands right behind the pack, in the best air on the road. With one good boost they take a gate. A bot drives the dropped kart until the phone returns. Bots fill the field to six.

## Bots

They look for a kart to follow, leave the wake before a gate and boost. The levels differ in how late and how exactly they start the sprint, how often they hop over rams and obstacles, and how well they hold a line.

| Level  | Error in the start of a sprint | Sees a ram coming | Uses its slipstream |
| ------ | ------------------------------ | ----------------- | ------------------- |
| easy   | up to 55 units                 | 10%               | half of the time    |
| normal | up to 25 units                 | 35%               | most of the time    |
| hard   | up to 10 units                 | 70%               | always              |

## Look and sound

An old travel poster: bold, warm, wide. Flat colours with hard shade, long shadows, and mountains in bands that fade into haze. Three roads: Saddle Pass (morning, cream and pine), Salt Coast (noon, white rock and turquoise), Lantern Valley (dusk, plum and amber). Air is drawn as cream streaks. Music is a driving road tune with a layer that joins before each gate.

**Performance risks:** eight karts, scarves and streaks at a gate, with a shadow map. The road is split into pieces, so only what is ahead is drawn. One view, never split screen, until a measurement on a TV says that there is room.

**Out of scope for the first version:** split screen, teams, tilt steering, choosing a road.

**Riskiest assumption, and its test:** that people leave the front on purpose. Bots settle whether it pays: a bot that always leads must win fewer matches than one that drafts. Whether it is fun needs a sofa.
