# Updraft

**Pitch:** People in raincoats fence with umbrellas on the rooftops of an old town. Every hit makes you lighter, and the wind carries light people away.

**Core verb and twist:** swat. The twist is the wind. It turns every few seconds, a board shows the next wind four seconds ahead, and it moves whoever is in the air. An open umbrella catches it: that saves you, or takes you off the roof.

**Closest existing games, and what we do differently:** platform fighters with knockouts at the edge of the picture. Those have casts of heroes with special moves, and a damage counter that climbs. Here everyone is the same and has one weapon, which is also the parachute. There is no damage. Everyone starts with a coat full of brass weights, and hits knock them out. The stage pushes back: wind, washing that shows it, and warm air above the chimneys.

**Why it needs phones:** up to eight people fight on one screen without eight gamepads.

**Players and modes:** 2 to 8, everyone for themselves. Bots fill up to four.

**Match:** three roofs of 65 seconds, about four minutes. The quick match is one roof, drawn by lot, for 75 seconds. Points add up over the roofs. When the clock ends nobody can swat any more, but someone who is still in the air after a hit can still fall, for up to 1.6 seconds.

**Who wins:** most points. If the best are level, only they meet again in the storm on the first roof. They start light, nobody comes back, and the wind grows until nobody can stand. The last one in play wins. If the last ones leave in the same step, the one who got less far wins. The storm lasted 16 seconds at most in 400 bot matches, so the others never wait for longer than 20.

**Points**

| What                                                           | Points            |
| -------------------------------------------------------------- | ----------------- |
| Knockout: your swat or clash threw them last, within 5 seconds | 1                 |
| Knockout of the only leader, who wears a crown                 | 2                 |
| Falling without anyone's help, before the clock ends           | −1, never below 0 |

The crown appears from two points on. It is the open way to come back.

**Rules and numbers:** all in `RULES` in `sim/rules.ts`, and the roofs in `sim/roofs.ts`. The ones that shape the game:

- **Weight:** 100 at the start and after each fall, 20 at least. A tap takes 9, a fully held swat 14. At 100 a hit throws someone about a body's length or two. At 20 it throws them off the picture.
- **Swat:** a tap swings at once. Held for 0.6 seconds it hits up to 1.27 times as hard, and the holder walks at half pace. The stick decides the direction: ahead, up, or down while in the air.
- **Clash:** two equal swats that meet throw both apart and cost nothing. If one was held clearly longer, only that one counts.
- **Jump:** once from the ground and once in the air. A press counts if it is 0.12 seconds early, or 0.1 seconds after leaving an edge.
- **Umbrella:** hold Jump. It opens when you begin to fall, slows the fall to a seventh, and catches three times as much wind.
- **Wind:** none, a breeze, a gale, or an updraft over the whole roof. It changes every 5.5 to 8.5 seconds and is never the same twice in a row. The first roof of a full match has no gales. Wind does not move people who stand, except in the storm.
- **Warm air:** above a chimney an open umbrella rises. This is the way back for someone who has used up both jumps.
- **Planks:** can be jumped through from below. The stick held down drops through them.
- **Coming back:** after 1.3 seconds, from above, at the emptiest of four places. Nobody can hit you for 2.2 seconds or until you swat.

**Phone:** stick, "Jump" and "Swat". The line below shows the points, and says when you are getting light. Android phones buzz for a hit and a fall.

**TV:** a camera that shows the whole stage and leans a little towards the crowd. The shape of each player floats above them, and stays at the edge of the picture when they are beyond it. At the top: wind now, clock, next wind. This board turns half clear while someone is behind it. At the bottom: one card for each player with points and a bar for their weight.

**Weaker, eliminated and late players:** nobody is out for more than 1.3 seconds before the storm. Weak players score by finishing off someone light, by hitting down the wind, or by taking the crown from the leader. A bot plays for a dropped phone, and the person takes over again on return.

**Bots:** they choose someone near, light or crowned, judge the distance with an error, and come back with jump, umbrella and warm air. The three levels differ in aim, in how quickly they use an opening, and in how well they read wind and danger.

**Look and sound:** a storybook evening, painted and windy. The first roof is in golden light, the second at dusk, the third by moonlight, and the storm is grey and green with rain. The town is muted and hazy, so that eight raincoats are the brightest things in it. A quick waltz with plucked bass and a whistled tune, which gets drums at the end.

**Performance risks:** eight players with trails and washing. Everything that stands still is one mesh, and the washing moves in the vertex shader.

**Out of scope for the first version:** picking up lost weights, other weapons, teams, a handicap, more roofs.

**Riskiest assumption, and how we test it:** that people plan with the forecast and do not only fight. On an evening with four people, listen for someone shouting about the wind before it turns. If nobody does by the second match, make gales more common.
