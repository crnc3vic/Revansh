# Crowd Meter

**Pitch:** how many people out of a hundred eat pizza with a knife and fork? One player sets the needle, the others say higher or lower, and then a hundred wooden people hold up their cards.

**Core verb and twist:** guess what the crowd does, or judge the guess of a friend. The answer is a real survey, so there is always something to talk about.

**Closest existing games, and what we do differently:** guessing a percentage and judging "higher or lower" is an old parlour idea. The questions, texts, the crowd as the reveal and the look are our own.

**Match:** each player has two turns with up to five players, otherwise one. The host can choose one, two or three turns, and double time. A quick match has one turn each and no ranking between turns. Most points win.

**A turn:**

| Part      | Time | What happens                                                                                            |
| --------- | ---- | ------------------------------------------------------------------------------------------------------- |
| Question  | 4 s  | The TV shows it large, and whose turn it is                                                             |
| Guess     | 30 s | The player moves a slider from 0 to 100, and the needle on the TV follows. The others try it privately  |
| Challenge | 20 s | The others say much lower, lower, higher or much higher, in secret. The meter shows where each one pays |
| Reveal    | 10 s | The needle climbs from 0 to the truth, and as many of the hundred people hold up a card. Then points    |
| Ranking   | 5 s  | Scores, and who asked how many people when                                                              |

A part ends at once when nobody is missing. When one person keeps others waiting in the challenge, the clock drops to 10 seconds. When time runs out, the needle counts where it stands. Whoever never touched the slider gets no points, and the turn ends.

**Points**, with _d_ as the distance between the guess and the truth:

| Who           | For                                                   | Points              |
| ------------- | ----------------------------------------------------- | ------------------- |
| Active player | the guess                                             | 1000 − 40·d, min. 0 |
| Everyone else | right direction with "lower" or "higher"              | 200                 |
| Everyone else | right direction with "much", and _d_ is more than 15  | 400                 |
| Everyone else | wrong direction, "much" with _d_ up to 15, or _d_ = 0 | 0                   |

- **Tie:** the tied players answer one more question at the same time, 20 seconds. The nearest wins, then the faster one.
- While one player guesses, the slider of the others brings no points. It keeps them busy, their phone reminds them of their number in the challenge, and the nearest gets an award.
- When a phone drops out, a bot plays on after five seconds, as in every game. So a turn never stands still.

**Phone:** the slider with one button, then four large answers. Nobody's phone tells anything before the needle has stopped.

**Bots** have an idea of the number, which is the truth with an error of up to 45, 32 or 22 points. They set the needle by it and judge others by it.

**Questions:** 249 results of 29 surveys, from YouGov, Pew Research Center, Ipsos, Eurobarometer, GfK, the Croatian Bureau of Statistics and the Croatian book survey of 2026. Most asked people in the USA, 68 people in the United Kingdom, Croatia, the EU or several countries. Each names who asked, the page, the sample and the date. No number is made up, and results without a published sample were left out.

- `sampleSize` counts everybody whom the survey asked. Some questions went only to a part of them, such as dog owners, and the question says so.
- Two YouGov articles join two surveys of nearly equal size and do not say which one a number comes from. For them `sampleSize` is the smaller one.
- Four questions are left out while the family filter is on.

**Look:** a theatre at night. Velvet curtain, a brass meter with a cream face, a hundred wooden peg people. The four answers have the same colours in the boxes and on the meter.

**Sound:** a sneaky theatre tune with a walking bass. The climb ticks once for each person, and a bell rings at the truth.
