# Buzzkill

**Pitch:** A quiz show where being clever is only half of it. Answer in secret, then point at the rival who you think got it wrong.

**Core verb and twist:** call. After your own answer, your phone asks who is wrong. A good call pays you. A bad call pays the person you doubted.

**Closest existing games, and what we do differently:** quiz games where everyone answers on a phone are an old genre. In most of them you play against the questions and a clock. Here speed earns nothing, and somebody who knows their friends can beat somebody who knows the capitals. The players are light bulbs on an old theatre stage, and calls are wires between them.

**Why it needs phones:** answers and calls are secret until the reveal, for up to eight people at once.

## Players

2 to 8, everyone for themselves. Bots fill the show to four.

## Match

| Part       | Full match                                                       | Quick match                      |
| ---------- | ---------------------------------------------------------------- | -------------------------------- |
| Round 1    | 4 mixed questions                                                | 3 questions, the last for double |
| Rounds 2–3 | 4 questions each. The player in last place picks one of 3 topics | none                             |
| Finale     | 1 question for double                                            | none                             |
| Length     | about 5 minutes, never more than 8 without a tie                 | about 1 to 2 minutes             |

The host can choose one category in the rules, or leave it at mixed. With one category all questions come from it, and nobody picks topics.

The most points win. A tie for first place is played off: only the tied players answer, and the first right answer wins. The others back a favourite, for honour only. After four questions without a right answer, a draw decides.

## Rules and numbers

`RULES` in `sim/rules.ts` holds every number. The important ones:

| Level | Right answer | A good call pays | A bad call costs | Break-even |
| ----- | ------------ | ---------------- | ---------------- | ---------- |
| 1     | 100          | 150              | 50               | 25% wrong  |
| 2     | 200          | 100              | 50               | 33% wrong  |
| 3     | 300          | 75               | 50               | 40% wrong  |

- The harder the question, the more likely a rival is wrong, so the less a call pays. A call is a real decision at every level.
- The points of a bad call go to the rival you doubted. Ganging up on a leader who knows the answer feeds the leader.
- A good call takes nothing from the rival. Being wrong is punishment enough, and eight calls on one person would ruin a match.
- Everyone starts with 100. Nobody can pay more than they have, so no score is below zero.
- In the finale all of this counts double.
- No answer counts as wrong. You can still call.
- Everything in a reveal is worked out from the scores before it, so seat order never matters.

One question takes: 2.5 s to read, up to 15 s to answer, up to 6 s for the last calls, then a reveal of 6 to 8 s. Answers close early when everybody has one.

## Phone

- **Read:** "Eyes on the TV", with the value of the question.
- **Answer:** the four answers in the same places as on the TV. The first tap counts.
- **Call:** half a second later the phone asks who is wrong: Nobody, or a rival. The pause also counts when answers close, and stops a double tap from making a call. Fast players are never idle.
- **Wait:** repeats your answer and your call, so you can look forward to the reveal.
- **Reveal:** the points you won or lost. The right answer is never sent to a phone before the TV shows it.

## TV

The board with the question and answers fills the top half. The bulbs stand in seat order below, each with its colour, its shape as the glowing wire inside, its name and its score. The leader has a gold plate. A bulb hops when its player has locked in. The reveal goes in steps: who chose what, the right answer, the calls, the points.

## Weaker and late players

- Nobody is eliminated.
- Knowing people is a second way to win.
- Last place picks the topic of a round, in the open, unless the host chose one category.
- Late players join the next match. A bot answers for a dropped phone.

## Balance

Measured with equal bots, stronger bots than today's normal ones, 300 full matches for each size:

| Players | Middle length | Longest | Tie-breaks | Leader after 6 questions wins |
| ------- | ------------- | ------- | ---------- | ----------------------------- |
| 2       | 256 s         | 283 s   | 2%         | 65%                           |
| 4       | 279 s         | 302 s   | 3%         | 38%                           |
| 8       | 293 s         | 310 s   | 1%         | 33%                           |

One hard bot beats three normal ones in 37% of 400 full matches, where chance gives 25%.

## Bots

A bot has a chance of knowing an answer that depends on level and skill, and a favourite and a weak topic in each match. It judges rivals only by their record in this match. It never looks at their locked answers, and most of its calls are bad, so people can profit from it. Skill levels: easy knows 48, 27 and 10% of the three levels, normal 56, 34 and 15%, hard 73, 48 and 27%. When it does not know, it guesses.

## Questions

The questions are in the kit, because `last-guest` asks them too: one file per topic in `packages/kit/content/questions`. To add some, see `docs/content.md`. A TV asks only questions that exist in its language, and offers only topics that have some. A phone shows the answers in its own language, in the order of the TV, or in the language of the TV when a translation is missing. There are nine topics: geography, nature, science, history, food, sport, film, music and arts. Most questions are written one by one. The others belong to a series, which was made from data, such as all capitals: a match takes them in turns and uses each series once at most, so that it never feels like a list. A question ships only after its answer was compared with its source page. A match never repeats a question, and the TV remembers what it has asked, so the next matches bring new ones.

## Look and sound

Warm, mechanical, a little shabby. An old variety theatre at night: oxblood curtain, brass, bottle-green enamel and bulbs. Glow carries all emotion: a right answer flares, a wrong one fizzles to smoke. Sound is a sly walking bass with brushes, relay clicks and electric zaps.

## Performance risks

Eight glowing bulbs with halos and eight wires at once, all of it overdraw. The wires are one instanced mesh, and halos are small sprites.

## Out of scope for the first version

Picture and sound questions, typed answers, teams, reporting a bad question from the phone.

## Riskiest assumption, and how we test it

That people enjoy doubting their friends, and call somebody on most questions. Play one evening with four people and count how often they choose Nobody. Bots cannot answer this.
