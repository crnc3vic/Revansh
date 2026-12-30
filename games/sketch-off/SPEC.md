# Bad Sketch

**Pitch:** An opening night at a gallery. Two players draw the same secret word at the same time, and everyone else races to type what it is. Then the critics say which page convinced them.

**Core verb and twist:** sketch. Two artists compete on the same word, side by side, and the TV never says who draws which page until the reveal. So a vote goes to the drawing and not to a friend.

**Closest existing games, and what we do differently:** drawing and guessing is an old parlour genre. In the usual form one person draws and the others wait. Ours is a duel: speed and the choice of the first line matter, because the rival draws the same thing. Guessers judge as well as guess. The setting, the words and all doodles are our own.

**Players and modes:** 3 to 8, everyone for themselves. Bots fill up to 6. With 2 people a bot joins.

**Match:**

- Each round has two artists. Everyone draws equally often, seldom twice in a row.
- Full match: one round per player, so two turns each. With 3 or 4 players, twice as many. About 3 to 7 minutes.
- Quick match: the fewest rounds in which everyone draws equally often. About 2 minutes with 6 players.
- The words get harder: easy ones first, hard ones last.
- In the middle of a full match comes one round in which **everybody draws**. The host can choose never, once or three times. A quick match has none.
- The final round counts double.
- A tie for first place is played off. The two quickest of those who tied draw one more word, and the page with more votes wins. Then counts who convinced a guesser first, and then who guessed faster during the match.

**One round:**

1. _Ready, 3 seconds._ The cloths hang over the frames. The TV names both artists, but not their pages.
2. _Draw, up to 45 seconds._ Artists draw. Guessers type as often as they like. After 45%, 65% and 80% of the time a letter appears, for words of at least 3, 5 and 8 letters. The first letter of the word is never the first to appear.
3. _Last call._ The first right guess cuts the clock to 18 seconds, so nobody who is done waits for long.
4. _Vote._ Whoever got it says at once which page gave it away. Latecomers have 4 seconds more. Without a vote, neither artist gets points.
5. _Reveal, 6.5 seconds._ The word, the artists, their votes and the points.

**When everybody draws:**

1. _Call, 4.5 seconds._ The TV names two things, such as a ship and a snail.
2. _Paint, 35 seconds._ Everybody puts both into one picture on their phone. The TV shows only the task and the clock, so the pictures stay a surprise.
3. _Judge, up to 15 seconds._ All pictures hang side by side with a number and without a name. Everybody votes for the best one on their phone, which does not offer their own.
4. _Prizes, 8 seconds._ Who drew what, and who liked it. Each vote pays 2 points.

We looked at making this a game of its own. It would have shared the pen, the words, the bots and most of the evening with this one, and here it gives those a break who have only guessed.

**Points:** 3 for a right guess, and 2 more for the first or 1 more for the second. Right guesses in the same step share the better bonus. An artist gets points for every vote: 5 with 3 players, 4 with 4, 3 with 5, 2 with 6 or 7, and 1 with 8. Fewer guessers pay more, so a turn with the pen is worth about as much as a turn on the bench. All numbers are in `sim/rules.ts`.

**What counts as right:** capitals, accents, articles, spaces and a plural s do not matter. A word of 5 letters may have one typing error and a word of 8 letters two, if the first letter is right and the result is not another word that people might mean, such as mouse for house. Synonyms are in the pack. A guess counts in every language of the game, whatever the TV and the other phones speak. Croatian endings do not matter either, and "đ" may be typed as "d" or "dj". "Tall ship" counts for ship, but two things in one guess do not count.

**Phone:**

- Artist: a page to draw on. The secret word and "left page" or "right page" stand above it. "Start again" wipes it.
- Guesser: a text field, then two big buttons for the vote.
- The word is sent only to the two artists until the reveal, each in the language of their phone. The letters on the TV follow the language of the TV.
- The kind and `id` of the screen stay the same during drawing, because a change would wipe the canvas or a half-typed guess.

**TV:** a camera that hardly moves. Two canvases, each 500 pixels wide, with the clock between them and the letters above. Players sit on a bench at the bottom, seen from behind, in their colour, with their shape on the back and a head of their own. Their wrong guesses pop up above them. Artists wave a pencil, both in the same way, so it gives nothing away.

When everybody draws, a blue board with a gold rim comes down in front of both frames.

**Weaker, eliminated and late players:** nobody is eliminated. Letters help those who are stuck, late right guesses still pay 3, and a bad drawer earns as a guesser. Bots take over a dropped phone. They leave a drawing alone that is already well begun.

**Bots:** they draw the doodle that comes with each word, with their own size, tilt, warp and order. They guess by comparing the ink on both pages with those doodles, on a grid of 14 by 14, plus the letters on the TV. They never read the secret. Skill sets how long they wait before the first guess, how often they guess and how blurred they see. See `bots.ts`.

**Look and sound:** pompous, warm and silly. Burgundy wallpaper, gold frames and blue velvet around terrible drawings. Sound is a small jazz band, polite applause and grumbling critics, made in `view/song.ts` and `view/index.ts`.

**Content:** 137 words in `packages/kit/content/doodles`, which other games use too, in three levels and both languages. We wrote the words and drew the doodles as short text. `readDoodle` in the kit explains the format, and `pnpm content guide doodles` how to add one.

**Performance risks:** two full pages of ink, which is up to 6,000 copies of two small shapes. Nothing is uploaded except new lines.

**Known limits:**

- Nothing stops an artist from writing letters. The room does.

**Out of scope for the first version:** colours and an eraser, teams, a gallery of the evening.

**Riskiest assumption, and how we test it:** that people type quickly while the room is shouting, and do not simply say the answer aloud. Only an evening with at least four people can answer that. Watch whether somebody calls out the word.
