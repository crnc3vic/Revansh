# Topple

**Pitch:** The last train leaves in a minute, and everybody's luggage has to go on one trolley. Each piece earns points by its height when it settles, and again if it still stands when the bell rings.

**Core verb and twist:** drop. The twist is that there is one tower and everybody owns pieces of it. Your best place is on top of your rivals, so you need their work to stand, and the player who is behind needs it to fall.

**Closest existing games, and what we do differently:** stacking games where each player builds a tower of their own or takes turns at one. Here everyone drops at the same time, on the same tower. There are no rows to clear and no square-cell pieces. The pieces are luggage: suitcases, trunks, ski cases, hat boxes, doctor's bags and cello cases.

**Why it needs phones:** up to eight people work on one tower at once, each with a stick and two buttons. Eight gamepads are rare in a living room. Phones carry no secret here, because everything happens in the open.

**Players and modes:** 2 to 8, everyone for themselves. Bots fill up to four seats.

**Match:** four rounds, each on another base. The Trolley is always first, then the other three in random order. A quick match is one round on a random base. A round lasts up to a minute. A full match takes three to five minutes.

**A round:**

1. Three seconds to look at the base and try the hook.
2. Everyone moves a hook and drops luggage. The belt brings everyone a piece at a steady beat, slower in bigger groups, and up to two wait for a player who takes their time. Everyone gets the same pieces in the same order.
3. A piece that has stood for a second and a half pays its owner the height of its middle, in whole units, at least 1. From then on it also holds on to its neighbours a little.
4. Three times in a round a train passes behind the platform. The signal warns three seconds before, then the base shakes, harder each time. Thin towers suffer most.
5. The round ends in one of two ways. A piece that rests against the bell line for a second and a half rings the bell: the tower is safe at once, and its owner gets a bonus. The first piece at the line keeps its claim, so a late drop on top cannot steal it. Or the clock runs out: the hooks close, and the tower has to stand for two more seconds.
6. Every piece that still stands pays its height a second time.

A piece that touches the platform is lost at once, also when it still leans on the tower. A piece in the air pays nothing.

**The four bases:** The Trolley is flat. Two Carts leave a gap that somebody must bridge. The Shunter rolls from side to side. The Scales tip towards the heavier side. The bell line rises in every round, and hangs three units lower over The Scales, so later rounds are worth more, up to about one and a half times the first.

**Who wins:** the most points after the last round. If two are level, the exact heights decide, before rounding, so a tie is practically impossible.

**Rules and numbers:** all in `RULES` in `sim/rules.ts`, pieces in `sim/pieces.ts`, bases in `sim/sites.ts`. All texts are in `text/`.

**Physics:** our own, in `sim/physics.ts`. Convex pieces, no bounce, high friction. Falling speed is capped, so a high hook does not hit harder than a low one.

**Why the rules are like this,** measured with bots in full matches of four:

- The belt has a steady beat because haste won before: a bot that never waited won 55% of 60 matches against three equal ones.
- Settled pieces hold on to each other because about 70% of all luggage fell before, whoever had placed it, and good aim made no difference.
- With both, and with pay on settling, a `hard` bot wins 67% of 36 matches against three `easy` ones, and 39% against three `normal` ones.

**Phone:** the stick moves the hook, A is "Turn" by a quarter, B is "Drop". The line above shows what comes next. A drop into another falling piece waits until the way is free, for at most half a second.

**TV:** one fixed side view that pulls back as the tower grows. Hooks hang in rows above the tower, at most two players to a row, and the rows change every round. Each hook has its owner's colour and shape, and a guide shows where the piece will land. Every piece carries the owner's shape as a sticker. Cards at the bottom show the banked points and, after a plus, what stands now.

**Weaker, eliminated and late players:** nobody is out. A weak player can place low and wide, where pieces are safe and still pay. The leader's pieces are on show, and one careless trunk on the edge can take them down. A bot plays for a dropped phone.

**Bots:** they read the outline of the tower, choose a place that is high and still well supported, and miss it by an error that depends on the level. They see only what is on the TV.

**Look and sound:** a travel poster of the 1930s at dusk. Flat mountains and big shapes in deep green, plum and apricot, a warm station lamp, and glossy luggage in the players' colours as the only bright thing. Leather thuds, brass clasps, a station bell and a steam whistle. The music is a train rhythm that gains layers as the tower nears the bell.

**Performance risks:** eight players and about sixty pieces with stickers. Each kind of piece is one instanced mesh.

**Out of scope for the first version:** special luggage, wind, teams, choosing the base.

**Riskiest assumption, and how we test it:** that a shared tower makes people talk to each other ("not there!") and not only drop in silence. On an evening with four people, count the shouts in the first match.
