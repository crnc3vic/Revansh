# Last Guest

**Pitch:** A quiz in a haunted hotel, played by suitcases. Whoever answers wrong has to go into the danger room, and whoever fails there goes on as a ghost. In the last corridor everybody runs for the front door, and ghosts take the lives of guests who are too slow.

**Core verb and twist:** know it or survive it. A lost life changes your role, not your chance to play.

**Closest existing games, and what we do differently:** quizzes in which wrong answers lead to small trials, with a race at the end, are a known form of party game. The hotel, the suitcases, the two trials and all texts are ours. In our own `trivia-show` speed earns nothing and you bet on who is wrong. Here speed earns points, and the points only decide ties.

**Does it need a phone?** Yes: answers, keys and symbols are chosen in secret and at the same time.

**Players:** 2 to 8, everyone for themselves. Bots fill up to 4.

**Match:** 8 questions, then the corridor. A quick match has 3 questions and a shorter corridor. The corridor opens early when only one guest is alive.

| Part        | Longest                | What happens                                                              |
| ----------- | ---------------------- | ------------------------------------------------------------------------- |
| Question    | 2.5 s to read, 15 s    | Four answers. Living guests who are wrong or silent go to the danger room |
| Danger room | 4 s, then the trial    | Keys or Memory, in an order by lot, each as often as the other            |
| Keys        | 10 s                   | Take one of five keys. One is a trap, by lot                              |
| Memory      | 4 s to look, 16 s      | Five symbols of eight, in the right order. The fewest right places lose   |
| Corridor    | 12 s for each question | At most 15 questions, quick 8                                             |

**Danger room:** in Memory all who share the last place lose, unless all of them remember everything. Whoever does nothing loses in both rooms. Guests who are safe, and ghosts, play along for 100 points: they look for the trap, or remember all five.

**Corridor:** the door is on step 10, quick on step 7. The living start on step 3, ghosts on step 2. A right answer is one step.

- When a ghost gets ahead of a living guest, the two change roles. It is always the living guest furthest back who loses their life.
- When nobody is alive at the start, the ghost with the most points wakes up.
- The first living guest at the door wins. When two arrive together, more points win, then a lot drawn at the start.
- After the last question the living guest who is furthest wins.

**Points**, all in `sim/rules.ts`: a right answer pays 500, and up to 500 more for speed, falling evenly with the time. The results show steps, because steps win.

**Why ghosts start on step 2:** with a start on step 0, bots took a life in fewer than one of ten matches with 4 players, so a dead player had almost no chance. From step 2 a match with 4 has about one swap, and in 80 matches each with 2, 4 and 8 bots a third of the winners had been a ghost. In a quick match it is one in twenty with 4 players. Those were stronger bots than today's normal ones.

**Clocks:** a part ends one second after the last player has chosen. The host can choose long timers, which double the time to answer, choose a key and enter symbols.

**Phone:** four answers, five keys, or eight symbols with "Take back". Between them it says whether the player is alive. It learns the result when the TV shows it.

**TV:** the lobby with the question on a page of the guest book. A green cellar with keys on hooks or five picture frames. A corridor with one lane for each guest and the front door in the moonlight. Ghosts lose their legs, turn pale and float.

**Weaker, eliminated and late players:** ghosts answer all questions and can win. Late players join the next match, and a bot goes on for a dropped phone.

**Bots:** a bot knows an answer with a chance that depends on level and skill (normal: 54, 33 and 15 %), has one strong and one weak topic, and otherwise guesses. It picks keys at random and remembers each symbol with a chance of 58, 65 or 79 %.

**Content:** the questions in `packages/kit/content/questions`, which `trivia-show` asks too. Each names the page that proves it. The TV remembers for each game which questions it has asked, so a question from Buzzkill can come up here once more.

**Look and sound:** mustard wallpaper, dark wood and a teal carpet, and mint light for everything dead. A waltz from a music box, with a heartbeat in the danger room and a chase in the corridor. A desk bell for each answer.

**Performance risks:** three backgrounds that are painted once, and eight animated suitcases. There is no 3D scene.

**Out of scope for the first version:** more danger rooms, playing as teams.

**Riskiest assumption, and how we test it:** that Keys is exciting although it is pure luck. Watch whether people cheer or shrug when the trap opens.
