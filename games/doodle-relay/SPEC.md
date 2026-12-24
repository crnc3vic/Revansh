# Doodle Relay

**Pitch:** A sorting office run by snails. Everybody draws a secret word, the next player guesses what it is, and the one after that draws the guess. Then the TV opens every letter and shows where it went wrong.

**Core verb and twist:** pass it on. Everybody works at the same moment, on a different letter, and nobody knows what their letter was before.

**Closest existing games, and what we do differently:** drawing and guessing in a chain is an old paper game. The snail post, the words, the hearts during the show and the final votes are ours. In our own `sketch-off` two artists race and everybody guesses live. In our own `doodle-bluff` one player draws and the others lie. Here nobody competes for the same drawing, and the fun is in the mistakes.

**Does it need a phone?** Yes: up to eight secret pages and eight secret drawings at the same time.

**Players:** 4 to 8, everyone for themselves. Bots fill up to 5.

**Match:** each player starts one letter with a word of their own. Every step moves every letter to the next player, in an order drawn by lot. Steps alternate between Draw and Guess. There are as many steps as players, or one less with an odd number, so a letter ends with a guess and nobody sees a letter twice. A quick match has at most 4 steps.

| Part    | Longest                    | What happens                                                                    |
| ------- | -------------------------- | ------------------------------------------------------------------------------- |
| Draw    | 60 s, quick 40 s           | Draw what the letter says, in six colours. Done ends it early                   |
| Guess   | 30 s, quick 25 s           | The phone shows the drawing. 1 to 40 characters                                 |
| Show    | 13 to 27 s for each letter | The word, then every drawing draws itself, then every guess. Delivered, or lost |
| Votes   | 20 s each                  | The best drawing, then the funniest mistake. Never your own                     |
| Results | 8 s                        | The two winners with their voters                                               |

**Clocks:** a step ends when everybody is done. When at most a quarter of the players are missing, 15 seconds are left. When time is up, the lines and the typed letters that are there count. The host can choose long timers, which double the time to draw, guess and vote. An empty page or guess becomes "?", and the next player draws whatever they like.

**Points**, all in `sim/rules.ts`:

| For                                          | Points                           |
| -------------------------------------------- | -------------------------------- |
| The last guess of a letter is its first word | 1,000 for each player on its way |
| Each vote for your drawing                   | 500                              |
| Each vote for your mistake                   | 250                              |

- Two texts are the same as in `sameText` of the kit.
- A mistake is a guess that is not what the drawer before had to draw. "?" is none.
- During the show each phone can give a heart to everything that is on the TV. Hearts are no points. The six drawings and the six mistakes with the most hearts go into the votes, because nobody can choose from 32.
- A tie at the end goes to the player with more hearts, then to a lot drawn at the start.

**Phone:** a page with six colours, Undo, Start again and Done. Then the drawing with a text field under it. Then hearts, then two lists.

**TV:** while everybody works, a letter from the office says what to do and how far the letters have come. A snail wiggles its pencil while its player draws or types, and seals its letter when the player is done. Between two steps the letters fly to the next snail. In the show the cards of one letter stand in a row, and the row moves along. At the end the whole letter can be seen at once, with a stamp.

**Weaker, eliminated and late players:** nobody is eliminated. A bad drawing makes good mistakes. Late players join the next match, and a bot goes on with the letter of a dropped phone.

**Bots:** they draw the doodle that comes with a word, or somebody who shrugs when they know none. They compare a drawing with the doodles they know and name the closest, so they also recognise what people draw, and they make mistakes. With normal bots about half of all letters arrive with 4 players and one in seven with 8.

**Languages:** words and guesses are in the language of the TV, because players read each other's.

**Look and sound:** cosy, slow and proud. Bottle-green pigeonholes, red lamps, cream paper with airmail stripes. A brass band that is in no hurry, rubber stamps and the scratching of pencils.

**Content:** 137 doodle words that all games share, in `packages/kit/content`, and 422 words and phrases of our own in `content/words.json`. All are written by us and suit a family. A bot starts with a word that it can draw.

**Performance risks:** eight animated snails and up to four drawings of 600 pixels. There is no 3D scene: the office is painted once, and only positions move.

**Out of scope for the first version:** own words, saving the drawings.

**Riskiest assumption, and how we test it:** that the show of eight letters is not too long. Watch whether people still look up at the sixth letter.
