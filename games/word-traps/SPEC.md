# Loophole

**Pitch:** Everybody hides one rule about words, such as "no letter E". You type words, the TV stamps them clean or trapped, and whoever sees through a rule accuses its owner.

"Loophole" is a working title and has not been checked for trademarks. In Croatian it is "Rupa u zakonu". The id `word-traps` stays when the title changes.

**Core verb and twist:** work out. All 24 rules stand on a public list, so nobody guesses in the dark. A verdict tells how many traps a word broke, but not whose. Because your own trap never applies to you, your clean words can give you away.

**Closest existing games, and what we do differently:** the idea comes from induction card games, in which players discover a hidden rule. Names, rules, texts and look are our own. Every player has a rule, all rules come from a public list, and a new round brings new ones, so nobody knows the house rules better.

**Players and modes:** 3 to 8, each for themselves. Bots fill up to four.

**Match:** three rounds with 3 to 5 players, two with 6 to 8. Everybody types twice in a round. The last round pays double. A quick match has one round, with one turn each from five players on.

**A round:**

1. **Setup,** 30 s. The TV shows a category. Each phone offers three traps, and nobody else gets the same ones. No pick: a lot decides.
2. **Turns.** The order of the first round is drawn. Later the player with the fewest points begins, then the next lowest.
   - **Turn,** 25 s. One player types a word of 3 to 15 letters. Unknown, used and rude words are refused, and the clock goes on. What was typed when the time ends counts if it is a word.
   - **Bet,** 8 s, and less once all have bet. The others bet clean or trapped. Each can also say that the word does not fit the category. When more than half of them do, it is void: used, but without points.
   - **Verdict,** 4 s. Clean or trapped, with the number of traps. It goes to the log on the TV.
3. **Reveal.** All traps, their owners, what they caught, and the hidden points. Then the ranking.

**Accusations:** any time in a turn, bet or verdict, once a turn and three times a round. Choose a player, then a rule. Right: the trap is open and stops. A bet or word that is still waiting ignores it. Wrong: the TV says only that it was wrong. When two are right, the first one counts and the second costs nothing. The player at the keyboard can read the rule list, and accuses once the word is sent.

**Sabotage:** each player has each card once a match, and a turn takes one card. It can be played from the verdict before the turn until the player types the first letter, because at the start of a turn alone there would be no time for it.

| Card     | Effect                                                |
| -------- | ----------------------------------------------------- |
| Rush     | 10 seconds for the word                               |
| Jinx     | the word starts with a letter that the saboteur picks |
| Blackout | the log is hidden until the verdict                   |

A jinx needs three clean words with that letter. The phone offers every letter with three unused words and refuses the others when they are tapped, once a turn. Otherwise the missing letters would tell which traps are out there.

**Points:**

| Event                                            | Points                                    |
| ------------------------------------------------ | ----------------------------------------- |
| Clean word                                       | 100                                       |
| Your trap catches a word                         | 50 for each trap, hidden until the reveal |
| Right bet                                        | 20                                        |
| Right accusation                                 | 200                                       |
| Wrong accusation                                 | −50, never below 0                        |
| Your trap caught something and nobody cracked it | 150 at the reveal                         |

**Tie at the top:** every game here has one winner, so the tied players race: the first word that breaks none of three open rules wins. After 25 seconds without one, cracks decide, then clean words.

**Always solvable:** after the setup at least ten words of the category are clean for each player. If not, the owners of the newest traps that do not fit choose again, 10 s, from rules that do. If nothing fits, everybody gets one of eight easy traps, which a test proves for every category. With random picks this second choice came up in 2% of rounds with five players and 41% with eight, and with Croatian words in 3% and 30%.

**Traps:** `sim/traps.ts` has them all, 24 for each language. Four English ones catch nearly nothing or nearly everything in Croatian: A, E at the end, double letters, and two vowels side by side. In their place Croatian has K, I, A at the end, and letters with a mark (č, ć, đ, š, ž). Y is a consonant. Š is not S, and lj and nj are two letters. "Not first: last word's last letter" does nothing on the first word of a round.

**Languages:** the words are in the language of the TV, English, Croatian or Czech, because all players share them and the traps look at their letters. Categories, rules and buttons follow each phone, so a phone in English asks for "One Croatian word" when the TV is in Croatian.

**Czech words:** The Czech starter dictionary draws on all 30 categories. The game restores missing accents, so players can type "lzice" for "lžíce". Czech uses the same set of traps as Croatian. Its vowel rules include Y, all long vowels and Ě, and the trap for letters with a mark covers all Czech diacritics. Each written letter counts once, so CH counts as two.

**Croatian words:** every form of a word is on the list, such as "žlica", "žlice" and "žlicom". After one of them the others count as used, as far as `sameCroatianWord` sees it. A word typed without marks gets them back: "zlica" becomes "žlica". The words of the category come first, so "kuca" means "kuća" in a city.

**Phone:** three cards for the moment (sabotage or bets), then Accuse and Rule list, always in the same places. In the rule list a tap crosses a rule out, only for that player and that round. An accusation needs a second tap on the button, because the 24 rules are small.

**TV:** a form on a green desk with the word and a stamp, the log beside it, and a sealed envelope for each player that opens when the trap is cracked.

**Weaker, eliminated and late players:** nobody is out. Betting needs no typing. The weakest begins the next round. When somebody leaves, a bot goes on for them, as in every game here, so the trap stays.

**Bots:** they see the log, their own trap and options, and what is cracked. They try many ways to deal the traps and keep the ones that explain the log. Better bots think longer, compare more words and accuse earlier. They object only to a word of another category, or together with a person when the word is not on the list.

**Look and sound:** dry, busy, a little official. Palette: `#123a35`, `#fbf3df`, `#c02a22`, `#15714a`, `#e86a4a`. Typewriter, bell and stamps, over a tiptoeing bass.

**Content:** 30 categories with 150 or more words in each language, which decide what is solvable and what bots play. People may type any word of the word lists: 114,516 English words, 932,993 Croatian forms and the Czech category vocabulary.

**Options:** time usual or double, sabotage on or off.

**Measured** on 2026-12-24, on a cloud machine, 40 full matches each, of stronger bots than today's normal ones:

| Players | Middle length | Longest | Traps cracked |
| ------- | ------------- | ------- | ------------- |
| 3       | 5:37          | 5:55    | 30%           |
| 4       | 7:17          | 7:38    | 53%           |
| 5       | 8:56          | 9:18    | 60%           |
| 8       | 9:16          | 9:46    | 43%           |

With Croatian words the same matches took 5:41, 7:17, 8:55 and 9:18, the longest 9:40, and the bots cracked 30%, 50%, 60% and 43% of the traps.

People think longer than bots, so expect 10 to 15 minutes. One hard bot beat three easy ones in 63% of 40 matches.

**Out of scope for the first version:** rules written by players, words in more languages, voice.

**Riskiest assumption, and how we test it:** that people crack traps, and not only guess. Watch three things: whether 30% to 70% of the traps are cracked, whether 200 points for a crack are too many beside 100 for a clean word, and whether the sabotage cards are used before the end.
