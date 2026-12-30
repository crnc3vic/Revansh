# Hook & Spare

A working title. It has not been checked for trademarks.

**Pitch:** Everyone bowls at once, each on their own lane. Strikes and spares earn spin, and spin bends a rival's lane, so the straight ball that worked a moment ago now ends in the gutter.

**Core verb and twist:** roll. The ball draws the line that the finger drew. A lane that bends asks for a flick that bends in the same way.

**Closest existing games, and what we do differently:** bowling games take turns on one straight lane, and score strikes with the balls that follow. Here nobody waits for a turn, points are counted at once, and the lane itself is the weapon.

**What the phone gives that a gamepad could not:** a line drawn with a finger, and a secret choice of victim.

**Players:** 1 to 8, each for themselves. Bots fill up to four.

**Match:** ten frames, or three in a quick match. The last frame pays double. The most points win. Players who tie for first place roll one more ball each at a single pin, and the ball that arrives closest to its middle wins. If even that is equal, a lot drawn at the start decides.

**Rules and numbers:** all in `sim/rules.ts`. The ones that shape the game:

- Ten pins with one ball pay 20, with two balls 15. Otherwise each pin pays 1. This is simpler than the scoring of real bowling, so everyone can see who leads and why.
- A strike or a spare earns one spin. A player holds two at most.
- Whoever has finished a frame and holds a spin may pick one rival, until the next frame starts. The pick is secret until the lanes bend. It lasts for one frame. A player who does not pick keeps the spin.
- Spins on one lane add up: 0.6, 0.8 and 1.0 units, where half the lane is 0.62 wide. All lanes of a frame bend to the same side, so neighbours never cross. The side is drawn when the frame starts.
- Whoever leads alone wears the crown, and their lane starts with one bend.
- First ball 7 seconds, second ball 5, and 8.5 for the first ball of the match. A ball that is not thrown in time is lost.
- The same flick always rolls the same way. A flick that bends less than 12% counts as straight, because thumbs move in arcs. Finger speeds above 4 phone heights (660 px each) per second add nothing, so nobody has to flick hard.
- The pins are bodies that push each other, in `sim/pins.ts`. Seen from above, a fallen pin is a stick that turns and sweeps others away. Nothing about them is random.

**Phone:** one flick on the glass for each ball. Before a flick it says how the lane bends or how many pins are left, and after a poor ball what to change. Then the names of the rivals, as buttons.

**TV:** a fixed camera over all lanes. A card above each lane shows score, spins and how each frame went. Below the ball is its clock. The signs of the players who bent a lane stand beside the bend, with a crown for the leader's own bend. Dots show the way of the last ball until the next one.

**Weaker, eliminated and late players:** nobody is eliminated. A quick player waits at most 20 seconds for a slow one, and can pick a rival in that time. A bot takes over a dropped phone.

**Bots:** they differ in aim, in how well they draw a curve, in how much of a bend they answer, and in pace. The numbers are in `bots.ts`. In 70% of picks they go for the leader.

**Balance:** full matches with bots, on a cloud machine.

| Match                                      | Matches | Wins |
| ------------------------------------------ | ------- | ---- |
| Twice the aim, against three normal rivals | 400     | 66%  |
| Twice the aim, against seven normal rivals | 200     | 50%  |
| Twice the aim, against one normal rival    | 400     | 87%  |
| Hard bot against three normal ones         | 400     | 64%  |
| Normal bot against three easy ones         | 400     | 38%  |
| Easy bot against three normal ones         | 400     | 14%  |

"Twice the aim" makes half the error of its rivals at the same pace. Those three rows were measured with stronger bots than today's normal ones. Before the leader's lane bent by itself, such a player won about 80% against three. Against a single rival it still wins too often. Those bots rolled 25% strikes and 24% spares. Four of them took 2 minutes and 5 seconds in the middle of 400 matches, and 2:22 at most. People think longer than bots.

**Look and sound:** a night lounge from the middle of the last century: teal and wine-red panels, brass sunbursts, a carpet of boomerangs, and glossy boards that mirror the pins. The world stays muted, so the players and the gold stand out. In the last frame the pins are golden. A walking bass, brushes and a vibraphone. Everything is made in code in `view/`.

**Performance:** the busiest playtest, with eight players, drew 73 draw calls and about 121,000 triangles. On the low setting there is no mirror and no shadow, and eight players take 46 calls and about 41,000 triangles. Frame rate on a real TV has not been measured.

**Out of scope for the first version:** swinging the phone, which needs motion in the kit, teams, and choosing the side of a bend.

**Riskiest assumption, and how we test it:** that people can draw a curve on purpose. Watch a new player's second bent lane: the ball should at least stay on it. If not, raise `curveGain`, or lower the numbers in `bends`. Only people with real phones can answer that, and it has not been tried yet.
