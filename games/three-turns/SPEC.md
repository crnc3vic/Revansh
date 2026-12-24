# Three Turns

**Pitch:** The village theatre gives one play in three acts, always with the same cards. In the first act you talk, in the second you have one word, and in the third you may only wave your arms.

**Core verb and twist:** get your team to say what is on your phone. The twist is memory: every card comes back in each act, so one funny moment in act one becomes the code for acts two and three.

**Closest existing games, and what we do differently:** the old parlour game of names in a hat, which belongs to nobody. Our cards, words, picture and music are our own. The phones replace paper, clock and referee: only the player on stage gets the card, and the other team can call a foul. In our own catalogue Signal Words also has clues for a team, but those are typed. This is the only game that is played aloud and standing up.

**Players and modes:** 4 to 8 people in two teams that differ by one at most. Phones beyond the eighth seat, and phones that arrive late, join the smaller team. They shout and call fouls, but are never on stage. **It needs four people.** Bots cannot hear, so they never fill a seat here. They only sit in for somebody who has left.

**Match:**

1. **Write,** 60 s. Everybody types three persons, animals or things. "No more ideas" ends it early. Doubles go out, and the pack fills the hat up to 24 cards.
2. **Act 1:** any words, but no part of the card. **Act 2:** one single word for each card. **Act 3:** only act.
3. An act ends when all cards are guessed. Then all of them go back into the hat.

**A turn,** 45 s. The next player of the next team starts the clock. "Got it!" is 1 point and brings the next card. "Skip" puts the card at the end, so it comes back in the same act. When the time ends, the open card goes back.

**Foul:** the other team sees the card that was guessed last. If more than half of them call a foul, during the turn or in the five seconds after it, the point is gone and the card goes back. That can happen twice in a turn.

**Winning:** more cards in all three acts. A tie goes to the team with more cards in the last act, and then to a lot.

- A quick match has 8 cards, one own card for each player, and turns of 30 s.
- When a player on stage has left for 15 seconds, the turn ends without more points.
- When nobody taps in three turns in a row, the act ends.

**Options:** the time to write and play, usual or double. Own cards, or only ready-made ones, for groups that want to start at once.

**Rules and numbers:** all in `sim/rules.ts`.

**Phone:** the player on stage has the card in large letters and two large buttons, so one look is enough. The team is told to shout. The other team has the rule of the act and the Foul button.

**TV:** a small stage with a red curtain. A spotlight falls on the hat with the number of cards that are left. The TV shows the clock, the rule, the scores and the last guessed card, never the open one. At the end it names the three cards that took the longest.

**Weaker, eliminated and late players:** nobody is out, and everybody is on stage in turn. Shy players may skip as often as they like.

**Look and sound:** red velvet, violet night, warm light. Palette: `#c8283a`, `#23163f`, `#ffc247`, `#6fc3ff`, `#fff6df`. Three knocks open each act, and the hall claps longer for a better turn. Music: a tired theatre band.

**Content:** 320 cards in English and 320 in Croatian, two lists and not a translation. All of them are fit for families. A card of the pack comes back only when all others have been used.

**Measured:** bots cannot show how long people need. In tests, bots that pretend to guess a card every 4.5 s finish a full match in 408 to 449 s (20 matches with 4 and 8 seats, 2026-12-23, on a cloud machine). With 8 s for a card a full match takes about 15 minutes.

**Out of scope for the first version:** more than two teams, sound recognition.

**Riskiest assumption, and how we test it:** that people play fair without a referee. Watch how often a foul is called. If it is more than once in a turn, the rule of the act has to stand larger on the TV.
