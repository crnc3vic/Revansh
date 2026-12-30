# Pin Drop

A working title. It has not been checked for trademarks.

**Pitch:** One of you bowls. The rest of you are the pins, and pins can sidestep once. But two pins on one spot knock each other over.

**Core verb and twist:** dodge. The pins choose in secret and all at once, so a pin fears its neighbours as much as the ball. Talking is allowed, and so is lying.

**What the phone gives:** a secret step for each pin, and a line drawn with a finger for the bowler.

**Closest existing games, and what we do differently:** bowling games have pins that stand still. In our own `bowling` everybody bowls at once on their own lane and no pin is a player. Here there is one lane, one ball, and a guessing game between bowler and pins.

**Players:** 2 to 8, each for themselves. Bots fill up to 6. With fewer than five pins, wooden pins that nobody plays fill the rack up to five. They never step, and a pin that steps onto one of them falls with it.

**Match:** everybody bowls equally often: twice with 5 to 8 players, three times with 3 or 4, four times with 2. The quick match is one ball each. The last round of balls pays double. About 4 minutes. The most points win. The order of bowlers is drawn anew for each round, and nobody bowls twice in a row. A tie for first place is played off: each of those who tied bowls one more ball at a full rack of seven wooden pins, while the others watch. The most pins win, then whose ball passed nearer to the middle pin, then a lot drawn at the start. The play-off adds no points.

**One ball, about 9 seconds between bots and at most 18**

1. The pins hop onto their spots: a front row and a back row, in an order drawn for this ball. Everybody can find themselves by colour, shape and name.
2. Choose, at most 9 seconds, less when all are done. Each pin picks left, stay or right on the phone. The bowler flicks, with a bend if they like. Nobody sees any of it.
3. The ball rolls. When it is half way, all pins hop at the same moment.
4. Two or more pins on one spot fall. Two that swap pass each other and stand.
5. The ball knocks over what it touches. A pin of the front row that falls backwards takes the pin along that stands where it falls.
6. Points fly to their owners, with the call of the moment, such as "Everybody stands!" or a clash with both names.

**Points** (all numbers in `sim/rules.ts`, tune them with matches between bots)

| For                                          | Points |
| -------------------------------------------- | ------ |
| The bowler, for each pin that the ball fells | 1      |
| A pin that still stands                      | 2      |
| A pin that fell in a clash                   | 0      |
| The bowler, when nobody stands afterwards    | 3 more |

A pin that another pin took along counts for the bowler, and so does a wooden one. A clash is nobody's work and pays nobody.

**Balance:** 300 full matches for each row, between normal bots.

| Players | Points for a turn as bowler | As pin | Played pins that the ball fells | That fall in a clash | Tied at the end |
| ------- | --------------------------- | ------ | ------------------------------- | -------------------- | --------------- |
| 2       | 2.6                         | 1.2    | 24%                             | 14%                  | 4%              |
| 4       | 1.8                         | 1.3    | 24%                             | 12%                  | 12%             |
| 6       | 1.2                         | 1.4    | 24%                             | 8%                   | 13%             |
| 8       | 1.4                         | 1.4    | 19%                             | 12%                  | 11%             |

A bowler's turn is worth about as much as a turn as a pin. With few players it is worth more, because wood stands still. A hard bot wins 56% of matches against three easy ones, and 34% against five. A wider ball would fell more, but then one step would no longer save a pin that the ball was aimed at.

**Spots:** a step leads to the neighbouring spot in the same row, which may be the spot of a neighbour. Beside each row there is one free spot at either end. The rows are shifted by half a spot, as in real bowling, with the larger half behind. When both are equal, a lot decides to which side. The ball is large: it fells every pin whose middle is nearer than three quarters of the way between two spots. So one step saves a pin from a ball aimed right at it, and a ball through a gap can touch both pins beside the gap and the one behind.

**Phone**

- Pin: `choices` in a row, the same way round as on the TV: left, stay, right. The detail says who stands there now, such as "Mia stands there" or "Free".
- Bowler: `flick`, with a hint how to bend. The same flick always rolls the same way. The ball crosses the front row where the finger pointed. A bent one swings out before that and goes on at a slant, so it meets other pins in the back row than a straight one. A faster flick only makes the ball faster.
- Whoever has chosen sees what they chose and "Look up".

**TV:** a camera behind the bowler, so that the pins look at the audience, and a quick zoom towards the pins when the ball arrives. The pins are round little figures in the players' colours with their shapes on the belly and scared eyes that follow the ball. Names stand above the back row and below the front row, so that no name covers a pin. A tick at the name shows that somebody has chosen, and never what.

**Weaker, eliminated and late players:** nobody is out for longer than one ball. In a play-off the others watch for about 10 seconds a ball. A pin that does not choose stays where it is. A bowler who does not flick gets a slow straight ball in a random direction. A bot takes over a dropped phone.

**Bots:** pins weigh their neighbours and the bowler's last balls. Bowlers aim at the densest place. Levels differ in aim and in how often they think at all. They never read what others chose. Between normal bots, every fourth ball meets nobody with six or more players.

**Look and sound:** a summer fair on a wooden pier: striped canvas, bulbs and painted boards. Muted world, players in full colour. Palette `#f4e6cc`, `#c8553d`, `#2f5d62`, `#e9b44c`, `#2a1f2d`. Barrel organ, a drum roll while the ball rolls, a wooden clatter.

**Performance:** a full match with eight players drew at most 24 draw calls and about 36,000 triangles, measured in a browser on a computer. There is no shadow map: pins and ball have painted shadows. Frame rate on a real TV has not been measured.

**Out of scope for the first version:** other steps than sideways, special balls, teams.

**Riskiest assumption, and how we test it:** that pins talk to each other before they step. Watch whether somebody says "I go left" and lies.
