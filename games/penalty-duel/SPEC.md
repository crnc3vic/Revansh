# Twelve Yards

**Pitch:** One player kicks a penalty and everyone else keeps goal at the same time. The kicker whispers a side to all keepers, and it is usually a lie.

**Core verb and twist:** bluff. Each keeper reads a private tip on their phone. It says what the kicker told them, but one in five hears the truth instead. Nobody knows which one they got, so keepers who compare tips aloud can catch the liar, or help a rival.

**Closest existing games, and what we do differently:** penalty shoot-outs are an old genre with one kicker against one keeper. Here up to seven keepers face the same ball, each alone, and the lie matters as much as the shot. There are no real teams, players or competitions.

**Match:** everyone kicks once in each round. The last round pays double, unless it is the only one. The most points win. In every round after the first, the leader kicks last.

| Players            | 2   | 3   | 4   | 5   | 6   | 7   | 8   |
| ------------------ | --- | --- | --- | --- | --- | --- | --- |
| Full match, rounds | 10  | 6   | 5   | 4   | 4   | 3   | 3   |
| Quick, rounds      | 4   | 3   | 2   | 2   | 1   | 1   | 1   |

**One kick:**

1. The kicker picks what the keepers hear: left, middle or right. 5 seconds, then it is drawn by lot.
2. The kicker flicks. 7 seconds, then the ball just rolls at the middle.
3. A run of 2 seconds. Every keeper gets a tip, steps sideways and picks a moment.
4. The ball flies for 0.62 to 1.15 seconds. Harder is faster.
5. 2.6 seconds to see what happened and whether the kicker lied.

**Points:** 1 for the kicker for every keeper who was beaten. 2 for every keeper who saved it. Nothing for a ball that misses the goal. A save by one keeper changes nothing for the others.

**Tie-break:** sudden death. Only the tied players kick and score, while everyone else still keeps goal. After two such rounds the wider margin wins: how far own shots passed the keepers, minus how far others passed you.

**Rules and numbers:** all in `RULES` in `sim/rules.ts`. The ones that shape the game:

- Keepers step at most 1.7 m from the middle, and a dive reaches 2.7 m. So a corner is safe only for someone who has already stepped that way, and then the far corner is open.
- A dive needs 0.34 seconds to stretch out and is over after 0.7. Early is as bad as late. Getting up takes until 1.15.
- A flick of 7.5 phone heights (660 px each) a second is the hardest that surely stays under the bar. From about 7.8 it hits the bar, and from about 8.5 it goes over. Softer ones are slower and easier to read.
- A bent flick swings out first and comes back. It lands where the finger pointed.
- "Left" is always left on the TV.

**Phone:** the kicker gets three buttons, then the flick. Keepers have a stick and Dive all the time, and the tip in the line at the top. Dive goes where the stick points. Without the stick it is a jump on the spot.

**TV:** the camera stands behind the kicker. Every keeper has their colour and shape above the head, stacked when they stand together. The steps of the run can be heard, so a dive can be timed by ear. The TV never shows the tip before the ball is home.

**Weaker, eliminated and late players:** nobody is out and nobody waits, because everyone who does not kick keeps goal. A guess is right one time in three without any skill. The double last round keeps the title open. Bots fill up to five players and take over a dropped phone.

**Bots:** they use only what a person in their seat can see. They differ in the error of the flick, how close to the frame they aim, the error of the dive's moment, how often they wait for the ball, and how fast they react.

**Look and sound:** a printed match-day programme: flat inks, shade made of dots, dark outlines, a pale board behind the goal so that all eight shirts stand out. A supporters' band, a crowd that swells, a clang for the post. Everything is made in code.

**Performance risks:** eight figures with outlines and the crowd. There are no lights and no shadow map.

**Out of scope for the first version:** chosen kickers, own handicaps, replays.

**Riskiest assumption, and how we test it:** that people read a tip on the phone, look up and still time their dive within two seconds. Only people on a real sofa can answer that. If they are always late, `runSeconds` is the number to raise.
