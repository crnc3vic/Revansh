# Overtime

**Pitch:** Two teams of wooden figures fight over one puck on an inlaid pub table. Every goal your team scores opens your own goal wider, so no lead is ever safe.

**Core verb and twist:** shoot. The twist is the goals. They are brass gates that slide open. Score, and your own gate opens a notch. If the clock runs out level, both gates keep opening until somebody scores.

**Closest existing games, and what we do differently:** puck and ball games with round players seen from above, and table hockey. In those, the goals never change. Ours grow with the lead and in overtime. One button does everything: with the puck it shoots, without it, it lunges. The look is wood inlay and brass, with owls against roosters.

**Why it needs phones:** up to eight people play on one screen, each with their own stick, without eight gamepads.

**Players and modes:** 2 to 8 players in two teams, from 2 against 2 to 4 against 4. Teams are drawn by lot in each match, and people are spread evenly over both. Bots fill up to four seats. A team that is still short gets a clockwork stand-in. It plays, but never wins anything.

**Match:** best of three sets. A set goes to the first team with four goals, or to the leader after 75 seconds. If it is level, everyone lines up again for overtime, and the next goal takes the set. Both gates close to their first width for each new set. The quick match is one set. A full match lasts about three to six minutes.

**Who wins:** the team with more sets. Its best player takes first place, because every Gamerr match has exactly one winner. The rest of the winning team follows, then the other team. The number in the results is the sets that a player's team won, or the goals in a quick match. Inside a team, the order comes from goals (3), assists (2), saves (2) and steals (1), then from time on the puck.

**Rules and numbers:** all in `RULES` in `sim/rules.ts`. The ones that shape the game:

- **Carrying:** a slow puck sticks to the nearest figure. A carrier is slower than everyone else, so running alone is a bad plan.
- **Shooting:** a tap is a pass that a teammate can catch. Holding for half a second makes it a shot that nobody can catch, only block.
- **First touch:** a press while a loose puck is in reach hits it at once, and harder than any charged shot. That is the skill to learn.
- **Lunge:** a press without the puck throws the figure forward. It knocks the puck off a carrier and staggers them. A miss leaves you behind for most of a second.
- **After a goal** the team that conceded gets the puck on its own side.
- **No stalling:** a carrier loses the puck after six seconds, and a puck that nobody touches for five gets a thump from the table. So a match ends even if nobody plays.

**Phone:** a stick, and one button. It says "Shoot" with the puck and "Lunge" without it. The line below shows the player's team and the score. Android phones buzz for a hit, a steal and a goal.

**TV:** a fixed camera over the whole table that leans slightly towards the puck. Every figure has its player's colour, and its shape above the head. Owls have ear tufts and a dark base, and defend the dark left half. Roosters have a comb and a pale base, and defend the pale right half. The score, the sets and the clock are at the top.

**Weaker, eliminated and late players:** nobody is out. A weak player can stand in the gate and block, which counts as a save. A leading team has the wider gate to defend. A bot plays for a dropped phone, and the person takes over again on return.

**Bots:** one chases, the last one guards the gate, the others look for space. The three levels differ in aim, in how often they notice a chance, and in how well they read a shot.

**Look and sound:** warm, heavy, polished. Dark stained veneer against pale ash, brass lines, one lamp above and a dark room around. Player colours are gloss lacquer, the only bright paint in the picture. Wooden knocks, brass bells, and a walking bass that gets drums in overtime.

**Performance risks:** overtime with eight figures, a trail and splinters. Static parts are merged, and the table top is one texture.

**Out of scope for the first version:** choosing teams, handicaps, other tables, replays.

**Riskiest assumption, and how we test it:** that people understand a gate that grows when they score, without being told. On an evening with four people, ask nobody anything, and listen for someone saying "our goal is bigger now" in the first match.
