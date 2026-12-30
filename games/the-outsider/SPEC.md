# The Outsider

**Pitch:** A flock paints a barn door by night, one line each. Everybody knows what the picture is going to be, except for one: the wolf in sheep's wool. The flock wants to find it, and the wolf wants to look like a sheep.

**Core verb and twist:** one line has to say "I know the word" to the flock and nothing to the wolf.

**Closest existing games, and what we do differently:** drawing together with one player who does not know the word is a known party game, and so is one hidden stranger in a group. The flock, the words, the suspicion that counts as a vote and the lights on each player's lines are ours. In our own `doodle-bluff` one player draws and the others lie. In `doodle-relay` everybody draws alone.

**Does it need a phone?** Yes: the word is on every phone but one, and all of them look the same from a distance.

**Players:** 4 to 8, everyone for themselves. Bots fill up to 5.

**Match:** 5 rounds, or 3 or 7 if the host says so. A quick match has 2. Everybody is the outsider once before anybody is it twice. The order of drawing is drawn by lot in every round, and the outsider may be first.

| Part       | Longest          | What happens                                                                                    |
| ---------- | ---------------- | ----------------------------------------------------------------------------------------------- |
| Secret     | 5 s              | Phones show the category and the word. The outsider sees the category and "?"                   |
| Draw       | 20 s for a line  | One after the other adds one line to the picture. The turn ends when the finger lifts. Two laps |
| Talk       | 60 s, quick 30 s | The TV lights up the lines of one player after the other. Everybody ready ends it               |
| Vote       | 20 s             | Everybody votes for one other player                                                            |
| Count      | 5 s              | The votes appear one after the other                                                            |
| Last guess | 20 s             | Only when the outsider alone has the most votes: they may type the word                         |
| Reveal     | 8 s              | The outsider, their lines, the word and the points                                              |

**Large groups:** with 7 or 8 players, and in a quick match with 6, there is one lap. Sixteen turns would be a long wait, and one line from each makes a full picture.

**Clocks:** a turn without a line is skipped when its time is up. In the talk, 10 seconds are left once more than half are ready. The host can choose long timers, which double the time to draw, talk, vote and guess.

**Points**, all in `sim/rules.ts`:

| What happened                                       | Points               |
| --------------------------------------------------- | -------------------- |
| The outsider does not have the most votes, or a tie | 3 for the outsider   |
| Caught, and the last guess is right                 | 3 for the outsider   |
| Caught, and the last guess is wrong or missing      | 1 for everybody else |

- A tie at the end goes to the player with more right votes, then to the one who was sure of them for longer, then to a lot drawn at the start.
- The last guess counts in every language of the game. Capitals, accents and articles do not matter, and one wrong letter is forgiven in a word of five letters or more. Another word of the same category is wrong.

**Phone:** in their turn a player sees the picture so far and draws one line with the chalk of their colour. In all other turns, and during the talk, the phone lists the other players. A tap marks a suspect, and the mark is the vote of whoever does not vote in time. The outsider has the same screens with "?" for the word.

**TV:** the barn door with the picture in the middle, round and category on the left, clock and task on the right. The flock stands in front of it. The one who draws glows. In the reveal the sheep turns out to be a wolf.

**Weaker, eliminated and late players:** nobody is eliminated. Drawing well does not matter. Everybody can suspect somebody at any time, so nobody only waits. Late players join the next match, and a bot goes on for a dropped phone.

**Bots:** a bot that knows the word adds the part of its doodle that is missing most. A bot as the outsider compares the picture with the doodles of the category and goes on with what it takes it for. It guesses in the same way and is never told the word. Bots do not judge lines: a vote is right with a chance of 5, 10 or 25 % by skill, and otherwise random. In 40 matches of stronger bots than today's normal ones the outsider was caught in about half of all rounds and won about 6 of 10. With bots in the match the word is one that has a doodle.

**Look and sound:** a warm red barn in a blue-green night, lanterns, chalk with grain. Dyed wool in the colours of the players. Plucked bass, banjo and crickets, a "baa" for each turn, and a howl for the wolf.

**Content:** 304 words in 16 categories, in English and Croatian: 131 doodle words that all games share and 173 of our own in `content/words.json`. All are written by us and suit a family.

**Performance risks:** eight animated sheep and one drawing of 700 pixels that is painted again whenever it grows. There is no 3D scene.

**Out of scope for the first version:** own words, two outsiders.

**Riskiest assumption, and how we test it:** that people dare to talk during the talk. Watch whether anybody accuses somebody aloud in the first round.
