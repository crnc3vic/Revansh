# Pigeonholed

The name is a working title. A web search in December 2026 found no game called this. A board game of 1979 is called Pigeon Hole.

**Pitch:** The town has put up a statue of everybody in the room. A question goes round, such as "Who would get lost with a map in each hand?", and the pigeons sit down on whoever fits.

**Core verb and twist:** vote for a friend, then guess what the friends think of you. The votes pay nothing. Only knowing your own reputation does.

**Closest existing games, and what we do differently:** voting on who fits a description, and guessing the own share, is known from party board games of the late eighties. The name, look, questions and texts here are our own. Players can write the questions themselves, and the last round also asks who gets the most.

**Players:** 3 to 8, everyone for themselves, best from five. Bots fill up to 4. They know nobody, so they are only company.

**Match:** eight questions, about five minutes. The host can choose 5 or 12. A quick match has three.

1. The question stands alone on the TV.
2. Every phone asks three things in a row: a first vote, a second vote, and how many votes the player gets: the most, some or none. In the last round a fourth: who gets the most.
3. The pigeons land one by one. Then the guesses appear, then the points.

**Rules and numbers:** all in `RULES` in `sim/rules.ts`, and the moments of the show in `timing.ts`.

| Right guess                          | Points |
| ------------------------------------ | ------ |
| The most, also when it is shared     | 3      |
| None                                 | 3      |
| Some                                 | 1      |
| Who gets the most, in the last round | 3 more |

- "Some" is the comfortable answer, so it pays least. In matches of eight bots half of all players got no vote in a round, and in matches of four a third.
- Both votes may go to one person. Nobody can vote for themselves, because that would make "the most" or "some" come true.
- Equal points: more right guesses win, then more votes, then a lot drawn at the start.
- Who does not vote in time gives no votes. Without a guess there are no points.

**Our own questions:** with the option "We write" a different person writes the question in each round, in an order drawn at the start. They have 50 seconds. A ready question steps in when they press the button or type nothing. What was typed counts when time is up. The TV names the writer. The phone of the next one says so while the points are paid, so that they can start to think.

**Secret:** who voted for whom. No phone and no picture ever says it. The TV shows how many votes are in, never whose.

**Phone:** answer buttons with the colour and shape of each player, three large buttons for the guess, and a text field for the writer.

**TV:** the statues stand in seat order, each with a badge, a sash and a hat of its own. Pigeons wait on the arcade, one for each vote that is in. Above each statue stand the count and the guess, below it the name and the points.

**Questions:** 152 in English, Croatian and Czech. They tease and never hurt: nothing about bodies, money, love, faith, politics, illness or how clever somebody is. In Croatian they begin with "tko" and in Czech with "kdo", which have the same verb for everybody.

**Weaker, eliminated and late players:** nobody is eliminated. A round pays at most three points and the last one six, so the match stays open.

**Bots:** they share a prejudice that is drawn for each question, so their votes gather like those of people. Hard ones guess from it, easy ones by chance.

**Look and sound:** a small old town in the morning, with crooked gables, an arcade and stone busts that watch the birds. Whoever guessed wrong gets what pigeons leave behind. Palette: `#a9d8de`, `#fdeccb`, `#d8d2c4`, `#24323e`, `#ffcf4a`. Music: a sleepy town band in three-four time.

**Out of scope for the first version:** votes by an audience, questions for groups that know each other very well.

**Riskiest assumption, and how we test it:** that people laugh about the votes and are not hurt. Only real people can show that. Watch the face of whoever gets the most pigeons twice in a row. Watch too whether large groups learn to say "none" every time: then it should pay less.
