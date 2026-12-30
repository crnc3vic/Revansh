# Sole Survivor

**Pitch:** Grandmas on a small Adriatic island settle everything with a house slipper. It flies out, it comes back, and one hit is enough.

**Core verb and twist:** throw. A slipper that finds nobody turns round and flies home. A slipper that hits a wall drops to the floor, and its owner has only her legs until she calls it back. The way back hits as hard as the way out, so where you stand when you call is a second shot.

**What the phone gives:** eight players without eight gamepads, and one Throw button that does the right thing. In hide and seek, nobody but you knows which flowerpot you are.

**Closest existing games, and what we do differently:** one-hit arena fights with a returning weapon are a known genre. Ours has its own people (eight grandmas), place (a sunny stone island), weapon (a slipper), arenas and power-ups (jars from the pantry). Frozen water carries you, a slap knocks a flying slipper down, and everyone picks the mode together on their phones.

**Players:** 2 to 8, bots fill to 5. The genre often stops at 6. Eight still fit, because each grandma has a colour, a shape above her and a hat of her own, and bigger groups start with a bigger play area.

## Match

1. **Vote.** Every phone picks a mode, at most 9 seconds, and then whether players who are behind get a tray (a shield), at most 6. It goes on as soon as every person has voted. Bots vote only when nobody else is there. The first option breaks a tie. The quick match skips the second question.
2. **Rounds.** Each on another island. 1.3 seconds to look, then fight.
3. **End.** One player, or one team, reaches the target. Everyone gets a title.

| Mode                  | Points                                                                                                       | Target, full (quick)                                               |
| --------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| Last one standing     | 1 for the last one up                                                                                        | 10, 8, 7, 6, 6, 5, 5 with 2 to 8 players (2)                       |
| Most hits             | 1 for each rival you put out, 1 less when it is your own fault, never below 0                                | 16, 18 with 5 or more players (5)                                  |
| Teams, from 4 players | 1 for the team with someone left                                                                             | 10 (2)                                                             |
| Golden slipper        | 1 for each second that you carry it. You walk slower, and drop it when hit. Everyone is back after 2 seconds | 65 with 2 players, down to 34 with 8 (12)                          |
| Hide and seek         | hunters: 1 for each one found. Hiders: 2 for not being found                                                 | everyone hunts equally often, in at least 5 rounds (one turn each) |

A target counts at the end of a round and needs a sole leader, otherwise there is another round. After 6 minutes (75 seconds in a quick match), or when hide and seek ends level, the leaders play a **decider**: the last one up wins. Other players watch that one round.

A round without a last one, because the last two went out in the same step, gives no point.

## Rules and numbers

All in `RULES` in `sim/rules.ts`. A tile is 2 units, an island 22 by 12 tiles.

| What              | Number                                                                                                                                                                   |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Walk              | 9.5 units a second, full speed in 0.1 seconds                                                                                                                            |
| Throw             | leaves in the step in which the press arrives. 22 units a second, turns round after 12 units                                                                             |
| Way home          | 21 units a second, over walls and water, straight to its owner. Hits                                                                                                     |
| Aim help          | up to 7 degrees towards a rival whom you can see, the same for everyone                                                                                                  |
| Slap              | instead of a throw when a rival, or a rival's slipper, is within 2.7 units in front. Reach 2.9 units, 0.12 seconds, 0.3 until the next                                   |
| Two slippers meet | both drop                                                                                                                                                                |
| Dash              | 0.17 seconds at 27 units a second, over water and gaps. Ready again after 1.1 seconds. It pushes whoever it meets and stops there. A push into the water counts as a hit |
| Hit area          | a player 0.72, a slipper 0.42. Less than they look                                                                                                                       |
| Water, edge       | Walking stops at the edge. A dash or a push carries over it, then 0.2 seconds of grace                                                                                   |
| Dotted line       | starts to close after 6.5 seconds, small after 14.5, gone at 17. Outside it for 1.5 seconds in a row is out                                                              |
| Early press       | counts for 0.12 seconds                                                                                                                                                  |

So nobody who is out waits longer than 20 seconds. In golden slipper it is less than 4.

**Jars** land inside the line: the first after 2.5 seconds, then every 5, at most two at a time (three from 6 players). The picture on the jar says what is in it. A player holds three powers and keeps them for the match. A fourth replaces the oldest.

| Jar             | What it does                                                                          |
| --------------- | ------------------------------------------------------------------------------------- |
| Hot coals       | the slipper leaves fire for 1.6 seconds. Its owner can walk through                   |
| Ice box         | the slipper leaves ice for 4 seconds. Everyone slides on it. On water it carries you  |
| Pressure cooker | the slipper blows up where it hits: 2.7 units, after 0.45 seconds, its owner included |
| Slipper sale    | five slippers in a fan. Four of them do not come back                                 |
| The other one   | a second slipper                                                                      |
| Ghost felt      | goes through walls                                                                    |
| House call      | tap while the slipper is away: you jump to it, and slap whoever is there              |
| Long string     | hold Throw: you stand still and the stick bends the flight                            |
| Flowerpot       | stand still for 0.7 seconds and you look like a pot. Bots do not see you either       |
| Twin sister     | every dash leaves a copy that runs on. Every 5 seconds                                |
| Baking tray     | stops one hit, then it is gone. It takes none of the three places                     |
| Strong coffee   | walk 22% faster                                                                       |
| Closing time    | at once: the dotted line closes by a quarter                                          |
| Wrong glasses   | at once: everyone else steers the wrong way round for 4 seconds                       |

**Hide and seek.** One hunter, two from 5 players. All others are pots, barrels and crates among 14 plain ones. For 5 seconds everything shuffles about, and you find yourself by moving. Then the hunters have 18 seconds. A hunter breaks a plain pot with one hit. A dash ends the disguise and lets you run for it. No jars and no closing line.

**Teams.** Two teams by lot. Slippers fly through your own team. In odd groups the smaller team has one tray in each round. It goes from hand to hand.

## Phone

`pad`: stick, **Throw** and **Dash**. One button for throw, call and slap, because at any moment only one of them makes sense: with the slipper in hand it throws, or slaps when somebody is close; with the slipper away it calls. The label says what it does now: Throw, Call back, or with a power Jump to it or Steer. A slap is not named, because the label would flicker in a scuffle. A button that does nothing now is dim, such as Dash until it is ready again. The line above names your powers. A knocked-out player keeps the controls, so the thumb is there for the next round.

## Arenas

34, drawn as letters in `sim/islands.ts`: 8 stone yards, 9 harbours, 8 cliffs and 9 gardens. Each is the same for both sides, connected on foot, has ground inside the smallest line, and beside water or a drop the ground is at least two tiles wide. The tests check all four.

## TV picture

A fixed camera over the whole island. It stands nearer for small groups. Grandmas are at least 7% of the height of the picture. Shapes above the head, larger at the start of a round. A thrown slipper has its owner's colour with a pale trail. The dotted line turns red when it moves. Scores in seat order with the held powers below them.

**Weaker, eliminated and late players:** out means out for the rest of a round of about 8 seconds. Players who are behind by two or more points can get a tray, when the group votes for it. A dropped phone is played by a bot and gets its seat back.

**Bots:** they walk around water along the shortest way, take jars, throw when the line is free, call the slipper when a rival stands in its way home or it lies on the floor, dodge with a dash, and stay inside the line. Levels differ in reaction (750, 620 and 400 ms), aim and how often they dodge. They cannot see through a disguise, and they fall for copies.

**Look and sound:** sunny, stony, cheeky. Pale limestone, turquoise sea, pots of oleander, all muted beside the players' colours. A plucked tamburica-like loop that gets a bass and claps when two are left. A slipper flaps in the air and smacks when it lands.

**Performance risks:** eight players late in a match, all with five slippers, fire and explosions. Slippers, flames, ice and bits are instanced and capped.

**Out of scope for the first version:** islands with moving parts, choosing powers or the target.

**Riskiest assumption, and how we test it:** that one button for throw, call and slap feels like control and not like luck. Watch four people play one match and count how often somebody says that the button did the wrong thing. More than twice each: slap only within 2 units.
