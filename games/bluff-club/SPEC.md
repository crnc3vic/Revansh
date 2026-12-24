# Tall Tales

**Pitch:** A strange true fact has a gap. Everyone fills it with a lie, and then has to find the truth among all the lies.

**Core verb and twist:** bluff. The lies are shown one by one: first who believed it, then who wrote it. So every lie has its own small trial, with the liar in the same room.

**Closest existing games, and what we do differently:** fake-answer games are an old parlour genre, usually played with a dictionary. The facts, look, characters and texts here are our own. The host can also switch on pointing: before the lies are shown, everybody points at the person who wrote the most believed one.

**Players and modes:** 3 to 8, everyone for themselves. Bots fill up to 4.

**Match:** seven questions, about ten minutes. The last question counts double. A quick match has two, and its second counts double. The most points win. The host can choose 5, 7 or 10 questions, double time for writing and choosing, and pointing.

A tie for first place is played out, because every match on this platform has one winner. The tied players see one more fact with four answers. The first right tap wins and a wrong tap is out. If nobody finds it, there is one more. If that fails too, more people fooled wins, then more truths found, then a lot drawn at the start.

**One question:**

| Part   | Longest    | What happens                                                                                                                 |
| ------ | ---------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Intro  | 3 s        | Number of the question                                                                                                       |
| Write  | 45 s       | The fact is on the TV with a gap. Each phone writes a lie of at most 40 characters, and may send up to 5 times to improve it |
| Vote   | 25 s       | All lies and the truth in random order. Nobody sees their own lie on their phone                                             |
| Point  | 15 s       | Only with pointing on: who wrote the most believed lie?                                                                      |
| Lies   | 3.6 s each | Each believed lie, fewest believers first: who believed it, then who wrote it. Lies that nobody believed are left out        |
| Truth  | 5 s        | The truth is marked, with who found it                                                                                       |
| Scores | 6 s        | The ranking                                                                                                                  |

**Clocks:** when all have answered, a part ends after 1 second (Write: 3 seconds, for a last change). When only one is missing, the clock drops to 20 seconds in Write and to 10 in the others, so nobody waits long. An answer that arrives up to 0.8 seconds after zero still counts, because phones are slower than the clock.

**Rules and numbers:** all in `RULES` in `sim/rules.ts`.

| For                                                                            | Points |
| ------------------------------------------------------------------------------ | ------ |
| Finding the truth                                                              | 1000   |
| Each player who believes your own lie                                          | 500    |
| Each player who believes the lie you got from "Lie for me"                     | 250    |
| With pointing: the right finger                                                | 500    |
| With pointing: each finger that misses you while your lie is the most believed | 250    |

- "Lie for me" gives a player an unused lie from the pack. An own lie sent afterwards replaces it and earns full points again.
- Matching lies become one answer with several writers, and each of them is paid in full. Matching follows `sameText` in the kit.
- A lie that is the truth, or nearly, is refused, on that phone only. So is one that the word filter stops. After five refusals the game lends a lie.
- If there are fewer than five answers, the game adds lies of its own. Believing one pays nobody.
- Whoever writes nothing can still find the truth.
- The facts and all answers have one language, the TV's, because players read each other's lies. The labels around them follow each phone.
- All answers are shown in capitals without a full stop, so that spelling habits do not give the truth away.

**Phone:** the kit's text screen with "Lie for me", then a list of answers (two columns from six answers). Points appear in the moment in which the TV shows why, never before.

**TV:** the players are lacquered wooden heads in a row at the bottom, in seat order, each with their colour, shape, name and points. The question is in the middle, then the answers as cards. When someone has answered, their head looks up and a card lies in front of it. Whoever believed a lie gasps, and its writer gets the spotlight.

**Weaker, eliminated and late players:** nobody is eliminated. Children and slow writers have "Lie for me". Late players join the next match, as in every game.

**Bots:** they write a lie from the pack. Each has a chance to know the truth (easy 15%, normal 30%, hard 50%, less for harder questions) and a chance to read the writer's face (5%, 15%, 30%). Otherwise they guess among what is on their screen. They take 5 to 16 seconds to write and 4 to 11 to choose.

**Facts:** each has its text with one gap, the truth, other spellings of it, eight lies and a source that was opened and read. The Croatian ones are written for Croatian.

**Look and sound:** a small, warm, slightly shabby club stage: oxblood velvet, brass, and ivory cards under one spotlight. The heads are turned wood with painted faces, which stay still until they are caught. Palette: `#3a1220`, `#6e1f2e`, `#c8963e`, `#f3e7cf`, `#16090f`. Music: brushed drums and a sneaky walking bass, thinner while people write.

**Performance risks:** eight heads with a shadow each. They share geometry, so the most expensive moment stays far below the budget. Text is DOM.

**Out of scope for the first version:** teams, own questions, voting for the funniest lie.

**Riskiest assumption, and how we test it:** that people can write a good lie on a phone within 45 seconds and find it funny. Only a real group can show that. Watch how often "Lie for me" is pressed: more than one lie in three means that the clock is too short.
