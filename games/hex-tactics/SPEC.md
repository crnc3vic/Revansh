# Hedge Bets

A working title. A quick web search on 2026-12-23 found no game with this name, but it has not been checked for trademarks. In Croatian the game is called "Mali vrtni rat".

**Pitch:** Garden gnomes fight over the flower beds. Everybody plans in secret on their phone, then all gnomes move at once.

**Core verb and twist:** guess. Orders are given at the same time and carried out at the same time, so the question is never only "where do I want to go" but "where will they go". Two equal gnomes who want one hex both stop.

**What the phone gives:** a secret plan, given with one tap on a map for each gnome, and a secret mission.

**Closest existing games, and what we do differently:** hex tactics for several players usually take turns, use action points and let the attacker choose a target. Here nobody waits for a turn, one tap is a whole order, and gnomes hit by themselves by a fixed rule. There is no money to count and nobody is ever out. The gnomes, the gardens, the look and the words are our own.

**Players:** 2 to 6, each for themselves. Bots fill up to four. Six is the limit because a hexagon has six equal corners, and because more than 18 gnomes cannot be read from a sofa.

**Match:** eight rounds, about 5 minutes. A quick match has four, no questions at the start and no secrets. In the last round beds pay double. The most points win. While the first place is shared, another round is played, at most three. Then more knockouts win, then a lot drawn at the start.

**Before the first round**

1. With three or more players, everyone votes on secrets. Only people count, and a tie means no, because the plain game is easier to learn. Each answer says what it means.
2. Everyone chooses which of the four gnomes stays at home. The other three play.

**One round**

1. **Plan.** Tap a gnome, then the hex where it should go. No order means that it stays. Planning ends once everyone is ready, and 20 seconds after half of the people are. A tap on the map takes Ready back.
2. **Walk.** Everyone moves one hex at a time, together. Then frogs land.
3. **Water.** Every hose sprays.
4. **Hits.** Every other gnome hits, all at the same time.
5. **Points.** A gnome on a bed takes it. A bed stays yours when you leave, and pays every round until somebody else stands on it.
6. Gnomes that were knocked out in an earlier round come back at home.

**Details that decide arguments**

- Two equal gnomes who want the same hex both stay where they are. A pot wins against anyone but another pot.
- Rivals cannot trade places. A gnome may follow another one that leaves, and stops behind one that stays.
- Gnomes of one player never block each other: the second waits a step.
- A hedge ends a walk. A frog leaps over everything and only needs a free place to land. If it is taken, the frog stays where it was. Whoever follows a frog waits until it leaps.
- A gnome hits the rival in reach with the least health, then one on a bed, then the nearest. What is left is a lot that is new every round.
- Water goes in a straight line up to three hexes and stops at the first gnome or stone. Of its six directions a hose picks a push into a pond, then off a bed, then against something.
- A pushed gnome moves one hex. If it cannot, it loses 1 health. The same happens with water from two directions, and to two gnomes pushed against each other. A gnome in a pond is out.
- A knockout pays 1 point to everyone who hit or sprayed that gnome in this round.
- A knocked out gnome misses the next round and comes back as any of the four, chosen on the phone.
- Standing on a rival's home at the end of a round steals 2 of their points.

**Gnomes**

| Gnome   | Health | Hexes | Hits                          | Special                           |
| ------- | ------ | ----- | ----------------------------- | --------------------------------- |
| Pot     | 5      | 2     | 2 next door                   | wins a hex that two gnomes want   |
| Slinger | 3      | 2     | 2 from two hexes, 1 next door | 1 less into a hedge               |
| Frog    | 3      | 3     | 2 next door                   | leaps over everything, lands last |
| Hose    | 3      | 2     | none                          | pushes one hex                    |

Two attackers on opposite sides of a gnome do 1 extra damage together.

**Points and times:** all in `RULES` in `sim/rules.ts`.

| What                                    | Number          |
| --------------------------------------- | --------------- |
| A bed, and the one in the middle        | 1 and 2         |
| A knockout, for everyone who helped     | 1               |
| A raid                                  | 2               |
| Time to plan: first round, later, quick | 40, 27 and 20 s |
| Vote, choice of gnomes, last guess      | 12, 14 and 16 s |

**Secrets:** everybody has a secret about one other player, and everybody is the subject of exactly one. A _grudge_ is done after helping to knock out two of that player's gnomes. An _admirer_ is happy when that player ends in the top half (the first two of three, the first three of five), before secrets are paid. After the last round everyone guesses whose secret was about them. A done secret pays 4 points, or 2 if it was guessed. A right guess pays 2.

**Gardens:** made anew for every match from the seed. Everything is mirrored or turned from one home to all others, so no home is better. With five players one of six homes is empty, and homes are dealt at random. There is one bed near every home, one in the middle and more between, with water beside some of them.

**Phone:** `choices` for the questions and `board` for the plan. The board shows the hexes up to three away from the chosen gnome, with bright borders where it can go, your own gnomes where they will be and rivals where they are. The secret stays above it. While the gnomes fight, the phone says to look up.

**TV:** the whole garden from above at an angle. Hats, homes and flowers have the colour of the player, and a flag and a tag with the player's shape say the same without colour. The tag holds the health. A tick on a player's card means ready. The TV never shows a plan.

**Weaker, eliminated and late players:** a gnome without an order still hits and still holds its bed, so half a plan is worth something. Nobody is ever out. Late players join the next match, as in every game.

**Bots:** they see the lawn and their own secret, never a plan. They judge every hex by beds, targets, danger and their secret. Levels differ in how fast they plan and how wrongly they judge. They guess secrets at random.

**Look and sound:** glazed, sunlit, petty. A slab of garden on a terracotta terrace in the evening sun, with gnomes of painted clay. Palette: `#a9583a`, `#7fae45`, `#2f9ac4`, `#2b1a14`, `#ffd75e`. A plucked tiptoe tune in A minor, with a hurried drum in the last round.

**Performance risks:** six players with 18 gnomes, each its own mesh with a shadow. Everything that repeats in the garden is instanced.

**Out of scope for the first version:** teams, seven and eight players, choosing a garden, a handicap.

## Balance

Bots only, measured on 2026-12-23. The last row was measured on 2026-12-27, the rest with stronger bots than today's normal ones. Chance alone moves each share by a few points.

| What                                                  | Result                                                                     |
| ----------------------------------------------------- | -------------------------------------------------------------------------- |
| Wins per seat, 800 full matches with 4                | 23.8 to 26.0%                                                              |
| Wins per seat, 800 full matches with 6                | 13.3 to 18.9%, chance allows 11.7 to 21.7%                                 |
| Length of a full match between bots with 2, 4 and 6   | 2:16, 2:40 and 2:42. People take longer: at most 5:40 without extra rounds |
| The leader after four rounds wins, with 2, 3, 4 and 6 | 76, 63, 58 and 47%, 400 matches each                                       |
| Knocked out gnomes in a match with 2, 4 and 6         | 5, 14 and 20                                                               |
| Matches with an extra round                           | 2 to 7%                                                                    |
| Secrets done with 4 players: grudge, admirer          | 53%, 49%                                                                   |
| Secrets done with 6 players: grudge, admirer          | 26%, 52%                                                                   |
| One hard bot against 3 easy, against 3 normal         | wins 62%, 48% (100 matches each)                                           |

With two players the leader holds on more often than we want. A grudge is harder in a large garden.

**Riskiest assumption, and how we test it:** that people enjoy guessing each other's moves and do not feel robbed when both stop. Only a real group can show that. Listen after the first bumps: laughing is good, and "that is unfair" means that the rule needs a clearer picture.
