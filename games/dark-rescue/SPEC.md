# Goat Down

**Pitch:** A crew goes down a dark salt mine to fetch a goat that fell in. She is easy to find and hard to bring home, because she will not set a hoof into the dark.

**Core verb and twist:** light the way. The one you rescue walks only on lit squares, so somebody has to lead her, somebody has to light the ground, and the same light brings badgers and moths.

**Why a phone:** up to eight people move at once, each with a thumb stick. The ear trumpet makes the TV glimmer where something moves, and tells only the one who holds it which way and how far the goat and the nearest badger are.

**Closest existing games, and what we do differently:** co-operative rescues through dark mazes exist, with torches, plates and patrols. In ours the oil in the lamps is the clock, every knock spills some of it, light is good and bad at once, and the mole comes to noise from under the rock. The goat, the crew, the mines and the words are our own.

**Match:** three mines, each deeper than the last. A mine is done when the goat stands in the lift and the lift leaves. A lost mine can be tried once more in a full match, then the match is lost. The quick match is one mine of the second or third depth, without a second try. Everyone wins or loses together, and each player gets an award.

**Stars:** one for the goat, one when everybody is in the lift with her, one when 35% of the oil is left. The match gets the average of its mines, rounded down.

**Rules and numbers:** all in `RULES` in `sim/rules.ts`. The ones that shape the game:

| What     | Rule                                                                                                                                                      |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Briefing | The mine is lit for 4.4 seconds, so you can learn the way. Then the lights go out                                                                         |
| Oil      | 90, 98 and 115 seconds by depth, 12 more for each player below four. A knock spills 5                                                                     |
| Light    | Everyone has a candle of 2 squares. A lamp throws a beam of 7.5. A lamp on the floor keeps shining                                                        |
| Steps    | Up to 60% of the stick is silent. Faster boots are heard 5 squares away                                                                                   |
| Doors    | Open only while a plate is held, by a person, the goat or the heavy bell. Each door has a plate on both sides, and never shuts on somebody in the doorway |
| Goat     | Untie her by waiting beside her for 1.2 seconds. She follows a bell, then the last whistle, then the nearest person. 2.2 seconds of dark make her bleat   |
| Down     | You crawl. A friend beside you gets you up in 1.2 seconds, else you get up alone after 14. When everybody is down, the mine is lost                       |
| Lift     | Once the goat is in, the others have 12 seconds                                                                                                           |

**Things to carry**, one each: the lamp switches on and off, the bell is thrown and rings for 4.5 seconds, the rope pulls a friend, the goat or a thing over 5.5 squares and over pits, the ear trumpet shows everything that moves for 4 seconds. Empty hands whistle.

**Who lives there:**

- **Badger**, the night watchman. Walks a round, and his red cone shows what he sees: 5.2 squares when you are lit, 2.6 in the dark. He chases at 3.75 squares a second, just slower than you with your hands full (3.9). A bell or a whistle makes him look.
- **Mole**, blind. Digs under the rock to the last noise, shakes for 0.75 seconds and comes up. Be elsewhere by then.
- **Moth.** Sits on lit lamps and puts them out. A whistle within 3.5 squares chases it away.
- **Steam** blows for 1.1 of every 3.4 seconds. **Rotten boards** carry one crossing.

From five players on there are always two badgers. Two players meet only one.

**Phone:** the pad, with a stick and two buttons. The first says what it does with the thing in your hands: Whistle, Light, Throw, Pull or Listen. It is dim while it rests. The second is Take, or Put down with full hands. The line above says what the thing in your hands does. With empty hands it says what to do next, or what the thing at your feet does, and Take lights up only beside a thing.

**TV:** a fixed camera that shows the whole mine, so nobody runs off the picture. What has been seen stays faintly visible in blue. Everyone glows a little and carries their shape above the head. Oil top left, who carries what in the middle, name of the mine top right.

**Weaker, eliminated and late players:** nobody is out. Holding a plate is a real job that needs no skill, and the bell can take it over. Bots fill up to four, help the fallen first and hold doors, so a weak player is never the only hope. A dropped phone is played by a bot after five seconds.

**Bots:** the simulation works out who should do what from where everything stands (`sim/crew.ts`). It works around people, who do as they like. Easy, normal and hard differ in how long they stand about, how early they mind a badger and how often they walk softly.

**Look and sound:** dark, warm and silly. Violet rock, rose and amber salt that lights up in a beam, and small bright people in thick coats. Everything in shadow is cold blue. A creeping bass and drips, a shuffle once the goat is free, hurried strings when the oil runs low, and a goat that never sounds pleased.

**Performance risks:** eight candles, three beams and two cones at once. All light is drawn from above into one small picture, 616 by 352, and every material reads it once. There are no shadow maps.

**Out of scope for the first version:** more than two doors, keys, choosing a mine, a harder mode after three stars.

**Riskiest assumption, and how we test it:** that a group talks to each other instead of each running alone. Bots cannot show it. Watch whether somebody says "shine over here" in the first mine.
