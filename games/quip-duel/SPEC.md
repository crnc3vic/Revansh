# Cheap Laughs

**Pitch:** Two players get the same prompt and do not know about each other. Everybody else votes for the funnier answer, and then the writers show themselves.

**Core verb and twist:** write a joke. Nobody needs to know anything, draw anything or be quick. The twist is the delay: first the answers, then the votes, and only then who wrote them. That last moment gets the biggest laugh, so the TV gives it a scene of its own: the writer's gull leaves the rail and lands on its pile of chips.

**Closest existing games, and what we do differently:** answering a silly prompt and voting is an old parlour game, and there are well-known video versions of it. The prompts, names, characters, look and texts here are our own. An audience of up to 24 more phones votes with the players, prompts can be about somebody in the room, and a tie is written out instead of drawn by lot.

**Players and modes:** 3 to 8, everyone for themselves. Bots fill up to 4. Phones that join later, or when all eight seats are taken, are the audience: they vote from the next vote on.

**Match:** two rounds of duels and one round for all. Eight bots need under ten minutes; people may take up to 15. A quick match is the first round only. The host can choose one, two or three rounds of duels, and double time for writing and voting.

| Round | Prompts                                                     | Answers              | Points |
| ----- | ----------------------------------------------------------- | -------------------- | ------ |
| 1     | Two for each player, two players per prompt                 | One line             | × 1    |
| 2     | The same with new prompts and, from six players, new rivals | One line             | × 2    |
| Last  | One, the same for everybody                                 | Three lines, one set | × 2    |

In the last round everybody votes for one set that is not their own. Only the votes pay there: no extra points for the winner.

**One duel:** the prompt stands alone, the answers follow one by one, everybody votes, the chips fall, the writers land, the points are paid. Writers cannot vote. The TV says how many votes there are, never whose: whoever has not voted is a writer. For the same reason the voters are named only together with the writers.

**Rules and numbers:** all in `RULES` in `sim/rules.ts`, and the moments of the show in `timing.ts`.

| For                                                | Points         |
| -------------------------------------------------- | -------------- |
| Each percent of the votes                          | 10             |
| More votes than the rival, in a duel               | 100            |
| Every vote of two or more, in a duel (“whole bag”) | 250 instead    |
| An answer that was reheated                        | half           |
| Both told the same joke                            | 0 for them     |
| The rival has no answer                            | 1,000, no vote |

- With one voter every win would be a “whole bag”, so that needs two votes.
- **Reheat an old joke** is the button for people without an idea. It takes a ready answer from the pack. In the last round it fills only the lines that are missing. Two writers of one prompt never get the same one: for the last round the lines of all ready sets are mixed. When a phone is away, the game waits until the last second. Then it sends what was typed, or reheats a joke.
- What was typed counts when time is up, also if nobody pressed Send. In the last round one line of three is enough to take part.
- Two answers are the same joke when only case, accents, punctuation or an ending differ. The kit decides that for every game.
- A tie at the top is written out: one more prompt for all who are tied, and the room votes. If that is a tie too, more votes in the match win, then a lot drawn at the start.

**Clocks:** 90 seconds for two prompts, 90 for a set of three. Once half of the players have finished, 35 seconds are left, and 20 when only one is missing. Whoever is first may still wait longer than that. A vote takes 20 seconds, 40 for sets. When all players have voted the audience gets 4 more. With seven or eight players the show around each duel is 15% shorter.

**Prompts:** 500 for duels and 150 for the last round in each language. The match has the language of the TV, because players read each other's jokes. English and Croatian are two packs, not a translation: a joke that depends on sarma, the bura or the neighbour's drill has no English twin. About one in twenty prompts for duels names somebody in the room, people before bots, and never one of its writers. In Croatian the name is always the subject, so that it needs no case and no gender.

**Phone:** the prompt with a text field, Send, and the button for a reheated joke. Voting is a list of two large answers, or of up to seven sets in the last round. A writer sees that their own duel is on, and is told to keep quiet.

**TV:** the players stand on the rail of a pier in seat order, each with a colour, a badge and a stolen hat. Behind them the audience sits on a wire. The prompt is at the top, the answers are papers, and below each one stands a crate for the chips. In the last round with four or more players the sets are cards in one or two rows, each with a strip for the result.

**Weaker, eliminated and late players:** nobody is eliminated. A slow writer has the ready answer, and all votes count the same. All rounds after the first count double, so the match stays open.

**Bots:** they tell the ready jokes. Easy ones reheat 60% of them, normal ones 20%, hard ones none. They vote by chance, because nothing they could know makes a joke funny.

**Look and sound:** a harbour after sunset with a low sun, a lighthouse, and eight gulls with better hats than manners. Palette: `#131a33`, `#d8635f`, `#ffb066`, `#ffb93a`, `#fff4dc`. Music: a squeezebox polka, which is only a bass line while people write.

**Out of scope for the first version:** own prompts, a gallery of the best answers, teams.

**Riskiest assumption, and how we test it:** that a group which is not used to such games finds its answers funny enough. Only real people can show that. Watch how often the reheat button is used in round 1: more than one answer in three means that the prompts are too hard.
