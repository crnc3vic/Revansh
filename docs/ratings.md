# Ratings

Every game has a rating from 0 to 100. It starts as an estimate, and the votes of players take over.

Players never meet the number in the list of games. The list opens with up to five good picks: the best rated games that the group can start and has not played on this evening, at most two of a kind. Everything else follows by name. The host finds all ratings of this TV at the end of the settings, the weakest first.

## How it is made

- **Estimate.** Five parts from 0 to 10, in `apps/web/src/tv/ratings.ts`. It is a judgement from the rules, screenshots and simulated matches. Nobody has played for it, so it can be wrong by 15 points or more.
- **Votes.** After a match every phone asks how much fun the game was, from 1 (0 points) to 5 (100 points). Everybody can also vote in the list of games, for a game that was played on this evening. A phone has one vote for each game, and a new one replaces it.
- **Rating.** The average of both. The estimate counts as much as three people, so with three votes both weigh the same.

Votes stay in the storage of the TV. Another TV has its own.

| Part             | Weight | 10 means                                                 |
| ---------------- | ------ | -------------------------------------------------------- |
| Fun together     | 30%    | people shout and laugh at each other, not only at the TV |
| Easy to learn    | 20%    | a newcomer knows what to do within half a minute         |
| Controls         | 15%    | they work blind and exactly on glass                     |
| Variety          | 20%    | the tenth match still brings something new               |
| Close to the end | 15%    | anyone may still win late, and nobody waits              |

A new game gets an estimate in the same change. Compare it with its neighbours in the list, and use the whole scale.

## When a game may be removed

Only the owner decides. A low estimate alone is a reason to play a game, not to remove it. A game is a candidate when at least three people have voted and the rating is below 50.

## Estimates

"Best bot wins" is how often one hard bot beat three easy ones in 40 full matches with four players. 25% is chance. Near 100% means that a mixed group may always see the same winner. For co-operative games it is how often a team of four easy bots won. Measured on 2026-12-23 on a cloud machine, with stronger bots than today's.

| Game           | Estimate | Parts      | Best bot wins | Why                                                                                    |
| -------------- | -------- | ---------- | ------------- | -------------------------------------------------------------------------------------- |
| Cheap Laughs   | 83       | 10 9 8 6 7 | 43%           | The most laughs, with at least three real people. Dull with bots                       |
| Mind Dial      | 83       | 9 7 9 8 8  | 65%           | One needle for the whole team, so everybody argues. Bots know only a few examples      |
| Echo Clue      | 82       | 8 9 9 8 7  | team won 10%  | Everybody writes, and the obvious clue is the worst one. Beginner bots choose it       |
| Sole Survivor  | 82       | 9 8 8 9 6  | 95%           | 34 arenas, 14 power-ups and 5 modes. Strong players win a lot                          |
| Three Turns    | 82       | 10 7 9 7 7 | 68%           | The same words three times. Needs four people, and a shy one may dislike the stage     |
| Bad Sketch     | 80       | 9 9 7 7 7  | 75%           | Bad drawings are funny. 137 words                                                      |
| Blame the Goat | 80       | 9 8 7 7 8  | team won 57%  | Everyone is tied together, and somebody gets the blame                                 |
| Out of Context | 79       | 9 7 9 7 7  | not measured  | Every answer is a riddle about a friend. Only 48 cards so far                          |
| Buzzkill       | 79       | 7 9 9 8 7  | 63%           | A quiz in which knowing your friends counts. 10,904 questions                          |
| Fuse           | 79       | 8 8 8 8 7  | 78%           | A proven genre with a readable twist                                                   |
| Shove          | 78       | 9 9 8 6 6  | 85%           | One button, big splashes                                                               |
| Signal Words   | 78       | 8 6 9 8 8  | 70%           | One word for five others, and the wrong one ends it. Clue givers need a minute         |
| Pigeonholed    | 77       | 8 9 9 6 6  | 83%           | About the people in the room. Bots know nobody, so it needs three real people          |
| Crowd Meter    | 77       | 7 9 9 7 7  | 68%           | Clear at once, and every answer starts a talk. 249 questions, most about Americans     |
| Tall Tales     | 77       | 8 9 8 6 7  | 63%           | Strong idea, simple now. 256 facts last for about 30 matches                           |
| Topple         | 77       | 8 9 8 6 7  | 75%           | One tower, and everybody shouts                                                        |
| Cold Feet      | 76       | 9 6 6 8 8  | 53%           | The players make their own chaos. Exact jumps on glass are the risk                    |
| Mammoth Lie    | 76       | 9 7 7 6 8  | 30%           | Drawing and lying at once. 71 prompts                                                  |
| Overtime       | 75       | 8 9 8 5 7  | 85%           | Clear at once, with teams. One table only                                              |
| Pin Drop       | 76       | 9 8 8 5 7  | not measured  | Funny at once, and everybody talks. The rounds are alike                               |
| Torn Map       | 76       | 9 7 7 7 7  | team won 74%  | Everybody shouts at once. Useless without talking, and bots cannot talk                |
| Loophole       | 74       | 8 5 8 9 7  | 60%           | Friends work each other out, and new rules every round. Many buttons for a first match |
| Bet the Number | 73       | 7 7 9 7 7  | 35%           | You can win by knowing who knows. 314 questions. The betting needs one round to learn  |
| Updraft        | 70       | 8 7 6 7 6  | 85%           | Funny knockouts. Two buttons, jumps and wind are a lot for a thumb                     |
| Ricochet Yard  | 68       | 7 8 7 7 4  | 100%          | Good fights. The strongest player won every simulated match                            |
| Afterglow      | 66       | 7 5 8 6 7  | 65%           | Stealing light is hard to understand from the picture                                  |
| Papercut Rally | 66       | 6 9 8 5 5  | 93%           | Everyone understands it. Few players affect each other, and there are three tracks     |
| Windbreakers   | 66       | 7 6 8 5 7  | 73%           | Pretty and close, but riding behind to win later is a subtle idea                      |
| Ferry's Coming | 64       | 8 5 7 6 5  | team won 3%   | Good chaos, but beginners nearly always lose                                           |
| Short Game     | 64       | 7 7 5 7 5  | 93%           | Fun collisions. "Up is my arrow" may confuse people                                    |
| Goat Down      | 61       | 7 4 6 7 6  | team won 50%  | Good tension, but many tools and rules. Half of the matches of beginners were lost     |
| Tin Medal      | 60       | 6 5 7 7 5  | 98%           | Five games to learn in one match. The strongest player nearly always won               |
| Second Hand    | 55       | 5 4 7 6 6  | 75%           | A clever idea, but the rules take long to explain                                      |
| Home Run Home  | 53       | 4 6 9 3 6  | 60%           | About 16 nearly equal rounds of picking a die                                          |
| Hook & Spare   | 53       | 4 8 5 4 6  | 85%           | Everyone looks at their own lane. Ten equal frames                                     |
| Twelve Yards   | 53       | 6 6 5 3 6  | 88%           | Two moments, kick or dive, over and over                                               |
| Hedge Bets     | 50       | 4 3 7 6 6  | 65%           | Quiet planning with many rules. More a board game than a couch game                    |
| Split Decision | 46       | 4 7 5 4 3  | 100%          | The same throw at five targets. The strongest player won every simulated match         |
