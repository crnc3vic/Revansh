# Out of Context

A working title. It has not been checked for trademarks.

**Pitch:** Your phone asks you something that nobody else sees. Your answer goes onto the TV without the question, and the others have to work out what you were asked.

**Core verb and twist:** mislead, but not too much. You see the two false questions that will stand beside yours, so you write an answer that fits all three. You earn for each person you fool, but only if at least one person gets it right.

**What the phone gives:** a private question for each player at the same time, and secret guesses.

**Closest existing games, and what we do differently:** in parlour games with hidden clues, a clue must be neither too clear nor too dark, and that idea is free. Our questions, texts, characters and look are our own. In our own `bluff-club` people lie about one fact that all can see. In `quip-duel` two people answer the same question and the funnier one wins. In `the-outsider` one person does not know what the others know. Here everybody has a different secret, and every answer is a small riddle about somebody in the room.

**Players:** 3 to 8, each for themselves. Bots fill up to 4.

**Match:** each round everybody writes one answer, and then all answers are guessed one by one. Three rounds with 3 or 4 players, two with 5 to 8, one in a quick match. The last round pays double. At most 7 minutes with 4 players and 7.5 with 8, even when nobody touches a phone; four quick players need about 4. The most points win. Those who tie for first place guess one more answer that the game wrote: it stands alone for 3 seconds, then the questions appear for 10. The first right tap wins and a wrong one is out. When nobody is right, whoever fooled more people wins, then a lot drawn at the start, and the TV and the phones say which of the two it was.

**One round**

| Part   | Longest | What happens                                                                                                                                         |
| ------ | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Write  | 45 s    | Each phone shows its own question large, and small the two others that people will choose from. At most 30 characters. "Answer for me" lends one     |
| Guess  | 14 s    | One answer large on the TV with its author's name, and the three questions below. Everybody but the author taps one. The author sees "Straight face" |
| Reveal | 5 s     | Who thought what, then the right question, then the points                                                                                           |

Guess and reveal repeat for each answer, in an order drawn by lot. A part ends a second after the last answer has arrived. When only one person is missing in Write, the clock drops to 15 seconds. A round begins with 3 seconds in which its number is shown.

**Points** (all in `sim/rules.ts`)

| For                                                                  | Points |
| -------------------------------------------------------------------- | ------ |
| The right question                                                   | 2      |
| The author, for each person who was wrong, if at least one was right | 2      |
| The author, when nobody was right: "Too far out"                     | 0      |
| The author, when everybody was right: "Too easy"                     | 0      |
| An answer lent by the game pays the author half                      |        |

**Text that people write:** in the language of the TV, as in `bluff-club`. Rude words are filtered in the same way as there. An answer that repeats three or more different words of its own question is refused, on that phone only, and the player may try again. What somebody typed but did not send counts when the time runs out.

**Content:** at least 45 cards in all languages of the game. A card is three questions which one short answer could fit, about daily life, habits and silly situations, never about looks, origin, faith, politics or sex. With each card come three ready answers that fit at least two of its questions, for bots and for "Answer for me". The first belongs to the first question, and so on, so that a lent answer always suits its question, and the decider has one right question. A card comes only once in a match, and seen cards are avoided.

**Phone:** `text` for writing, `choices` for guessing with the questions in full.

**TV:** one large card in the middle with the answer in quotation marks, three smaller ones below with a letter, and the players at the bottom as characters in their colour and shape, who look puzzled, smug or caught. After the reveal, the shapes of those who guessed stand on the question they chose.

**Weaker, eliminated and late players:** nobody is out and everybody guesses every time. Whoever writes nothing gets a lent answer, and whoever does not guess counts as wrong. A bot takes over a dropped phone.

**Bots:** write the ready answer that belongs to their question, for full points, and guess with a chance that depends on their level: 40, 50 and 62%. They never read the secret, except to roll that chance.

**Look and sound:** a radio play studio at night, in paper and felt: cut-out cards hang on strings, one lamp, felt puppets on stools. Palette `#20304a`, `#f0e2c8`, `#d1495b`, `#edae49`, `#3f7d6e`. Double bass and brushes, a drum brush before each reveal.

**Out of scope for the first version:** an audience, own questions.

**Riskiest assumption, and how we test it:** that people find an answer that fits more than one question in 45 seconds. Watch how often "Answer for me" is used: more than one in three means that the cards are too far apart.
