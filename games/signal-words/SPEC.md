# Signal Words

**Pitch:** Two trains wait at the same station. One player of each team knows which words on the board are theirs, and may say so only with one word and a number. Somewhere on the board is the boiler.

**Core verb and twist:** connect. One word has to point at as many of your team's words as possible, and away from everything else. The twist is that the others are never only waiting: their phones hold the same board, they mark words for themselves, and together they can blow the whistle to hurry a slow clue.

**Closest existing games, and what we do differently:** party games in which a clue giver connects words on a grid. The idea of the genre is free. Our words, names, picture and music are our own. The key is private on a phone instead of a card on the table, choices open by a vote of the team instead of one finger, and a clock with a last train ends every match. In our own catalogue Bad Sketch also asks a group to guess, but from drawings and against each other.

**Players and modes:** 4 to 8 in two teams that differ by one at most. Bots fill up to four. The host can move players on the how to play page. Phones beyond the eighth seat, and phones that arrive late, help the smaller team: they see its cards and vote, but never give a clue.

**Match:** one board of 25 words, five by five. The team that begins has 9 words, the other 8. 7 belong to nobody, and one is the boiler. A quick match has 16 words: 5, 4, 6 and the boiler, and 45 seconds for each clue and guess. With phones that tap at random it can last more than five minutes, so give the playtest `--seconds 540`.

**Options:** the time to think and type, usual or double.

**A turn:**

1. **Clue,** 90 s. The clue giver types one word, then taps a number from 1 to 9.
2. **Guess,** 90 s. A word opens once more than half of the guessers have chosen it for 1.6 seconds. After a right word the team goes on, with at least 30 seconds left.
3. The turn ends after the number plus one words, when more than half choose Stop, or with a wrong word. At least one word must be opened before Stop.

**What a word does:**

| Opened word        | What happens                                          |
| ------------------ | ----------------------------------------------------- |
| Own word           | the train moves up, and the team may go on            |
| Word of the others | their train moves up, and the turn ends               |
| Nobody's word      | the turn ends                                         |
| Boiler             | the match ends at once, and the other team has won it |

- When the guessing time runs out, the word with the most votes opens. A tie opens nothing.
- A clue is refused when it is not one word, when it is rude, or when it is, contains or is contained in a word that is still closed. In Croatian other forms of the word count too: “kućica” is refused for “kuća”. The phone says why, and the player tries again.
- A clue without a number counts as 1 when the time is up. Without a clue the turn is lost.
- **Winning:** the first team with all its words. After 14 turns the last train leaves: fewer closed words win, then more words found.
- The clue giver changes with every match, for as long as the group stays.

**Rules and numbers:** all in `sim/rules.ts`.

**Phone:** the clue giver has the key, a grid of words with their owner in words and colour. Everybody else has the same grid without the key. The guesses of the team show on the TV. The key goes only into the controls of the two clue givers.

**TV:** a split-flap board in a station hall at dusk. Open words turn over and show a sun, a moon, a dash or the boiler, never only a colour. Below it two trains carry the players towards their buffers, one length for each word.

**Weaker, eliminated and late players:** nobody is out. A team far behind can still win at any moment, because the boiler stays on the board until the end.

**Bots:** they use the five clues and the kinds that belong to each word in the word list. As clue givers they look for a clue that fits several of their words and stays away from the boiler. As guessers they read a person's clue only when the word list knows it. They follow the people of their team and never outvote them.

**Look and sound:** dusk behind iron arches, lamps, steam. Palette: `#1a2036`, `#ffab2e`, `#5fb4ff`, `#fff4dc`, `#d3291c`. Music: brushes and a walking bass, which becomes thinner while people think.

**Content:** 700 everyday words in English and 704 in Croatian, two lists and not a translation. All of them are fit for families. A word comes back only when all others have been used.

**Measured** on 2026-12-23, on a cloud machine: 20 full matches with four bots for each skill and language had a median of 320 to 340 seconds. Browser matches with 4 phones (TV in Croatian, every second phone in English) and with 8 phones and an audience of 2, where one phone dropped and came back, reached the results.

**Out of scope for the first version:** own words, pictures instead of words, more than two teams.

**Riskiest assumption, and how we test it:** that people enjoy the wait while the other clue giver thinks. Watch how often the whistle is blown. In more than every third turn, the clue time is too long.
