# Bet the Number

**Pitch:** nobody knows how many rivets are in the Golden Gate Bridge, but somebody has the best guess. Everybody types a number, then everybody bets on whose number is best, and a small submarine dives until it reaches the truth.

**Core verb and twist:** guess, then bet on the guesses. You can win without knowing anything, by knowing who does.

**Closest existing games, and what we do differently:** betting on guesses is an old parlour idea. The questions, texts, the dive as the reveal and the look are our own.

**Match:** seven questions, at most nine and a half minutes, less when everybody is quick. The biggest bank wins. A quick match has two questions. The host can choose 5, 7 or 10 questions, double time, and how much of the bank can be bet before the last question.

**A question:**

| Part    | Time  | What happens                                                                                         |
| ------- | ----- | ---------------------------------------------------------------------------------------------------- |
| Intro   | 2.5 s | Its number                                                                                           |
| Guess   | 30 s  | Everybody types a whole number                                                                       |
| Bet     | 30 s  | The guesses stand from low to high. Two free chips each, then money from the bank on the same fields |
| Chips   | 3 s   | All chips fall at once, so nobody can follow somebody else                                           |
| Dive    | 9.5 s | The submarine passes one guess after the other and stops at the truth. Then the banks change         |
| Ranking | 6 s   | The answer and the banks                                                                             |

When all have answered, a part ends at once. When only one is missing, the clock drops to 10 seconds. An answer that arrives up to 0.8 seconds after zero still counts. Typed but unsent numbers count too.

**The winning field** is the nearest guess that is not above the truth. When all guesses are above it, "All too high" wins.

**What a field pays:** the middle one 2 to 1, with an even count both middle ones. Each step away from the middle adds 1, up to 5 to 1. "All too high" pays 6 to 1. So trusting the crowd is safe, and doubting it pays.

| For                               | The bank                         |
| --------------------------------- | -------------------------------- |
| Free chip (100) on the winner     | plus 100 times the odds          |
| Free chip elsewhere               | nothing                          |
| Money from the bank on the winner | it stays, plus it times the odds |
| Money from the bank elsewhere     | lost                             |
| Your own guess wins               | plus 300                         |

- Before the last question at most half of the bank can be bet, so nobody is out early. In the last one, everything can be.
- Equal guesses are one field, and each author gets the 300.
- Whoever did not guess can still bet. When nobody guesses, the question is skipped.
- **Tie:** the tied players get one more number, 20 seconds. The nearest guess wins, on either side, then the faster one.

**Phone:** a number field, then one tap for each free chip, then one tap for each field with money: nothing, a quarter, half or everything that is allowed, each with what it can win. No sums to type. Nothing shows the answer or other people's bets early.

**TV:** the question on top, the submarine in its lane on the left, the guesses as shelves on the right, each with its author's shape, its chips and what it pays. The banks stay at the bottom in seat order.

**Weaker, eliminated and late players:** nobody is eliminated, because the two free chips come back every time. Late players join the next match, as in every game.

**Bots:** a bot's guess is the truth with an error (easy up to 5.5 times too high or low, normal 3.7, hard 2.1; for years up to 153, 117 and 68 years). For its bets it also listens to the middle guess, the hard ones least. At the end the leader is careful, and the others are not.

**Questions:** `content/numbers.json`, each with the number, its sign, the page on which it was checked, and words in both languages. Numbers that change every year carry their year in the question.

**Look and sound:** an evening over a clear sea: coral sky, turquoise water that gets dark, a round red research submarine with brass windows, and a sea floor of coloured stones. Palette: `#ff9e6d`, `#2bb3ac`, `#071f3b`, `#fff3dc`, `#ffc857`, `#e8483f`. Music: a slow swell with a plucked line, bells for the bets, a pulse for the dive.

**Performance risks:** few. One flat camera, about 30 draw calls, no shadows. Text is DOM.

**Riskiest assumption, and how we test it:** that betting is as clear to a newcomer as guessing. Watch whether people understand "not too high" by the second question.
