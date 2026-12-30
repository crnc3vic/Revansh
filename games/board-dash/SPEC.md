# Home Run Home

**Pitch:** The garden's glazed frogs come alive at night, and only one lily on the pond is free. Take a die in secret, jump together, and be home before the sun comes up.

**Core verb and twist:** outguess. Everyone picks from the same dice at the same time, and whoever picks the same die has to share its steps. The best die is only the best if nobody else wants it.

**Closest existing games, and what we do differently:** race games with dice and a path of good and bad squares are centuries old. In those the dice decide and players take turns. In ours the dice are open before anyone acts, nobody waits for a turn, and what you get depends on what the others want. Frogs, garden, cards and rules are our own.

**What the phone gives:** a secret choice, a secret hand, and a private look at where each die leads.

**Players and modes:** 2 to 6, everyone for themselves. Bots fill up to 4.

**Match:** one race over 66 stones, about 16 rounds and five minutes. A quick match starts at stone 42. The race ends in the round in which a frog reaches the lily, and whoever got furthest wins. After 26 rounds (quick: 9) the sun is up, and the frog in front wins.

A tie is played out. The tied frogs jump to the lily, a firefly crosses it, and they leap when it is over the middle. The closest leap wins. If it stays equal three times, a lot drawn at the start decides.

**One round:**

| Part   | Seconds       | What happens                                                                                                                                       |
| ------ | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Roll   | 1.3           | 3 to 5 dice with different values fall onto the pond (2 or 3 players: 3, 4: 4, 5 or 6: 5)                                                          |
| Choose | up to 14      | Each phone takes a die, then a card or none. With one player missing the clock drops to 7                                                          |
| Show   | 2             | Who took which die, how many steps that gives, and which cards were played                                                                         |
| Hop    | 0.2 each step | Everyone hops at once                                                                                                                              |
| Tongue | 0.8           | Tongues pull their frogs to the next frog                                                                                                          |
| Push   | 0.9           | On each stone the frog with the longest jump stays. The others fly back 3 stones. A tongue arrives last and beats every hop. Equal jumps both stay |
| Land   | 1             | Stones do what they do. A pushed frog gets nothing from its stone                                                                                  |

**Rules and numbers:** all in `RULES` in `sim/rules.ts`.

- A shared die is divided by the number of takers and rounded down, but never below 1 step. Elbows is the exception: the others on that die get nothing.
- Who does not choose takes the smallest die. An answer up to 0.4 seconds late still counts, because phones are slower than the clock.
- Of every six stones one is a toadstool (4 ahead), one is slime (3 back) and one has a lantern (a new card). They never lead to another moving stone. The order is drawn for each match.
- A hand holds at most 3 cards. Everyone starts with Flip and Elbows, so the first rounds are about reading people.

| Card        | Effect                                                                                    |
| ----------- | ----------------------------------------------------------------------------------------- |
| Flip        | Uses the underside of the die: 7 minus its value                                          |
| Elbows      | Keeps all steps of a shared die. The others on it stay put. Two Elbows share between them |
| Leap        | 3 extra steps, after sharing                                                              |
| Tongue      | After the hops, zips to the next frog, up to 10 stones ahead, and pushes it               |
| Sticky feet | Neither a push nor slime moves the frog back                                              |

**Phone:** the kit's list of choices. Each die says where it leads if nobody shares it. Then the cards, each with its rule. During the jumps the phone tells its owner what happened to them. In the decider it is one button, Leap.

**TV:** the whole garden from a fixed camera. The path winds twice around the pond, and the dice lie in the middle. The chips on top show each player's stones to go, and how many cards they hold. They light up when a player has chosen, and never say what.

**Weaker, eliminated and late players:** nobody is eliminated. The last frog gets a card at the start of each round while it is at least 9 stones behind the first. Everyone sees that. Frogs behind can push the leader back, and Tongue only works from behind. Late players join the next match, as in every game.

**Bots:** they see only what a person in that seat sees. They weigh every die and card by where it leads and by how likely the others are to take the same die. Easy ones think that others choose at random, and often take something else than their best idea. Hard ones think one step of "they think that I think".

**Balance, measured with bots only:** in 1,000 full matches with four equal bots, stronger bots than today's normal ones, seats won between 21.9% and 27.5%. The leader at half of the way won about half of the matches. One hard bot won 47% against three easy ones (300 matches). A player who knows everybody's choice in one round of four won 62%, and in one of three 71% (400 matches each).

**Look and sound:** glossy, quiet, moonlit. Glazed ceramic frogs on pale stones in dark moss, with lanterns as the only warm light. The night turns into a peach-coloured morning as the race goes on, so the light tells how close the end is. Crickets, a plucked tune and a croak for every hop, in a different pitch for each player.

**Screen edges:** text stays 96 px from the sides and 54 px from the top and bottom.

**Performance risks:** plants. They are instanced and thinner on lower quality. The busiest picture with six frogs drew 62 draw calls and about 151,000 triangles. No frame rate has been measured on a real TV.

**Out of scope for the first version:** teams, forks in the path, more cards, choosing a target for a card.

**Riskiest assumption, and how we test it:** that people talk, bluff and laugh while they choose, instead of quietly doing sums. Only a real group can show that. Watch whether they speak during the choice. If they do not, shorten the clock to 8 seconds first.
