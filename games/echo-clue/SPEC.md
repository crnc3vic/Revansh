# Echo Clue

**Pitch:** One bat flies through a dark cave and does not see what is in front of it. The others hang from the ceiling and shout one-word clues. Two of them shout the same, and nobody hears either.

**Core verb and twist:** write the clue that nobody else will think of, but that still helps. The obvious clue is the best one for the guesser and the worst one for the team, because the others have it too.

**Closest existing games, and what we do differently:** co-operative word games in which equal clues are taken away. The idea of the genre is free. The cave, the words, the look and the sound are our own. While the others write, the guesser bets on how many clues will be left, and while the guesser thinks, the writers bet on the answer, so nobody only waits. In our own catalogue Signal Words also has one-word clues, but there two teams race with one clue giver each. Here everybody writes at once, and all win or lose together.

**Players and modes:** 3 to 8, one team. Bots fill up to four. Phones beyond the eighth seat, and phones that arrive late, may write clues until ten hang in the cave. They never guess.

**Match:** 13 words, or 4 in a quick match. The guesser changes with every word, and people come before bots.

**A word:**

1. **Clue,** 30 s. All phones but one show the secret word. Everybody types one word. With two writers each gives two clues. Once only one is missing, 12 seconds are left.
2. **The echoes meet,** 3.4 s. Clues that are the same cancel each other, all of them. "Barka" and "barke" are the same in Croatian. The TV shows how many were lost, never which words.
3. **Guess,** 30 s. The TV shows what is left. The guesser types one answer or passes.
4. **Reveal,** 4.6 s. The word, and all clues with the lost ones crossed out.

| Answer              | What happens                                                                 |
| ------------------- | ---------------------------------------------------------------------------- |
| Right               | 1 point                                                                      |
| Pass, or time is up | the word is lost                                                             |
| Wrong               | this word and one more are lost, or 1 point when there is no other word left |
| No clue is left     | the word is lost without a guess                                             |

- A clue that is, contains or hides in the secret word, a clue of two words and a rude one are refused at once, and the player tries again.
- What was typed when the time ends counts as a clue. A typed answer that nobody sent counts only when it is right.
- One wrong letter is forgiven in an answer of five letters or more, two from nine on, unless they make another word of the list.
- **Winning:** 6 of 13 words are one star and a win, 9 are two, 12 are three. In a quick match 2, 3 and 4. The TV remembers the best result of the same people.

**Options:** the time to write and guess, usual or double.

**Rules and numbers:** all in `sim/rules.ts`.

**Phone:** the writers see the word, the guesser never does. The guesser's phone gets only the clues that are left.

**TV:** the bats of all players hang in seat order. The guesser flies with shut eyes until the clues are there. Below stand 13 crystals: one lights up for each found word, a wrong answer cracks two. The cave gets brighter with every point.

**Weaker, eliminated and late players:** nobody is out. A weak guesser may pass, which costs less than a wrong answer.

**Bots:** they write one of the five clues or kinds of the word in the word list. Easy ones take the first idea more often, so they meet more often. As guessers they compare the clues with the whole list and never look at the word.

**Look and sound:** deep blue rock, warm clues, green crystals. Palette: `#10183a`, `#28517a`, `#ffe9b8`, `#56f0d4`, `#ffa08c`. Every sound comes back from the walls. Music: drops over one low tone.

**Content:** the word list of the kit, 700 words in English and 704 in Croatian. A word comes back only when all others have been used.

**Measured** on 2026-12-23, on a cloud machine, 20 full matches each: a full match of bots takes 230 to 300 s. Four easy bots win 5% to 15%, normal ones 30% to 45%, hard ones 60% to 70%.

**Out of scope for the first version:** own words, a longer list of old results.

**Riskiest assumption, and how we test it:** that people find a clue in 30 seconds. Watch how often the clock ends the writing. In more than every third word, the clue time is too short.
