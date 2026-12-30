# Licences of things we did not make

Add a row before you use anything from outside. The licence must allow an open-source release.

## Assets and content

| What                                              | Source                                                                                                                                                                                                           | Licence                                                                                                                                                                   | Checked    | Used in                                                 |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------- |
| Archivo (font)                                    | [Fontsource](https://fontsource.org/fonts/archivo)                                                                                                                                                               | SIL Open Font License 1.1                                                                                                                                                 | 2026-12-23 | TV and phone pages                                      |
| Facts in Tall Tales and numbers in Bet the Number | written for Gamerr; each names the page that proves it, mostly Wikipedia. No text was copied                                                                                                                     | CC BY 4.0 (ours)                                                                                                                                                          | 2026-12-23 | `games/bluff-club/content`, `games/number-bets/content` |
| Survey results in Crowd Meter                     | the numbers of 29 published surveys, by YouGov, Pew Research Center, Ipsos, Eurobarometer and others; each names its page. The questions are written for Gamerr, no text was copied                              | facts; the wording is CC BY 4.0 (ours)                                                                                                                                    | 2026-12-23 | `games/crowd-meter/content`                             |
| Quiz questions                                    | written for Gamerr; each names the page that proves it, mostly Wikipedia. No text was copied. The names and facts of the questions with a `series` come from Wikidata (CC0)                                      | CC BY 4.0 (ours)                                                                                                                                                          | 2026-12-24 | `packages/kit/content/questions`                        |
| English word list of Loophole, 114,516 words      | [SCOWL](http://wordlist.aspell.net) 2020.12.07 by Kevin Atkinson, sizes 10 to 70, without names and slurs. `tools/words.ts` makes it                                                                             | its own licence, like MIT: free to use, change and sell when the notice stays with it. The notice is `games/word-traps/words/COPYRIGHT-en.txt`                            | 2026-12-24 | `games/word-traps/words/en.json`                        |
| Croatian word list of Loophole, 932,993 forms     | [hr_HR of LibreOffice](https://github.com/LibreOffice/dictionaries/tree/master/hr_HR) by Denis Lackovic, Krunoslav Šebetić, Mirko Kos and Boris Juric, without names and vulgar words. `tools/words.ts` makes it | GPL 2.0, LGPL 2.1 or MPL 1.1, and we use MPL 1.1: free to use, change and sell, and this one file stays under it. The notice is `games/word-traps/words/COPYRIGHT-hr.txt` | 2026-12-24 | `games/word-traps/words/hr.json`                        |

The prompts and ready answers of `games/quip-duel` were written for it, in each language on its own. They are ours, CC BY 4.0. So are the words and doodles in `packages/kit/content` and the words of `games/doodle-relay` and `games/the-outsider`.

The pairs of `games/mind-dial/content` and their examples were written for it, in each language on its own. They are ours, CC BY 4.0.

The cards of `games/three-turns/content` were chosen for it, in each language on its own. They are ours, CC BY 4.0.

The word lists in `packages/kit/content/nouns` were chosen for Gamerr, in English, Croatian and Czech. The clues beside each word are ours too, CC BY 4.0.

The questions of `games/pigeonholed/content` were written for it. They are ours, CC BY 4.0.

The categories of `games/word-traps/content` and their words were chosen for it. They are ours, CC BY 4.0.

All shapes, landscapes, cars, sound effects and music so far are made by code in this repository.

## Libraries that ship to players

| What             | Licence |
| ---------------- | ------- |
| three            | MIT     |
| qrcode-generator | MIT     |
| ws (server)      | MIT     |

## In the repository only

`apps/tv-android/gradle/wrapper` and `gradlew` come from [Gradle](https://github.com/gradle/gradle), Apache License 2.0. They build the TV app and are not part of it. `package.json` lists the other tools for development.
