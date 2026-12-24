# Mind Dial

**Pitch:** An old radio has a scale from "cold food" to "hot food". One player knows where the station is and may say one thing. "Yesterday's pizza." The team turns the dial and argues.

**Core verb and twist:** place an idea on a scale, together. The twist is the shared needle: every guesser can grab it, everybody sees it move, and it locks only when more than half agree.

**Closest existing games, and what we do differently:** party games about a hidden spot between two opposites. The idea of the genre is free. Our pairs, names, picture and music are our own, and the scale is a straight radio dial. Everybody who waits has a private mark: first a blind feeling for the spot, then an own opinion before the bet.

**Players and modes:** 4 to 8 in two teams that differ by one at most. Bots fill up to four. Phones beyond the eighth seat, and phones that arrive late, help the smaller team. They turn and bet, but never give a clue.

**Match:** the first team with 10 points wins, or with 4 in a quick match.

**A turn:**

1. **Clue,** 60 s. The clue giver sees the spot on the scale and types anything of up to 40 letters, but no number.
2. **Dial,** 60 s. The team moves one needle. A move takes back all locks.
3. **Bet,** 15 s. The other team says whether the spot is left or right of the needle. The majority counts, and a tie is no bet.
4. **Reveal,** 7 s.

| Distance    | Points for the team |
| ----------- | ------------------- |
| 0 to 4      | 4                   |
| 5 to 10     | 3                   |
| 11 to 17    | 2                   |
| 18 and more | 0                   |

- A right bet is 1 point, but not against a needle that got 4.
- Both teams can reach 10 in the same turn. Then the higher score wins. While they are equal, each team gets one more turn.
- The clue giver changes with every turn of the team.
- What was typed when the time ends counts as the clue. Without a clue the turn is lost.
- After 12 turns the higher score wins. A tie adds two turns, and then the team that was closer in all its turns wins.

**Options:** the time to think and turn, usual or double.

**Rules and numbers:** all in `sim/rules.ts`.

**Phone:** the clue giver has the scale with the mark above the text field. It is the only place that knows the spot. The guessers have a slider that follows the shared needle and a Lock button that shows how many agree.

**TV:** a radio on a kitchen shelf. The clue glows in the display, the needle moves over the scale, and 10 lamps count the points of each team. At the reveal the zones open around the spot.

**Weaker, eliminated and late players:** nobody is out. A bet keeps the other team in every turn, and one good clue is worth 4 points.

**Bots:** each pair has five things that belong at about 10, 30, 50, 70 and 90. A bot gives the closest one, and a guessing bot places it with an error that depends on its skill. A clue of a person is new to a bot, so it follows the people in its team and guesses near the middle without them.

**Look and sound:** mint tiles, walnut, cream and a red needle. Palette: `#cfeadb`, `#6d3a20`, `#fff3d8`, `#f7cf83`, `#d3291c`. Static hisses while the needle moves. Music: a small dance band.

**Content:** 303 pairs in each language, two lists and not a translation. All of them are fit for families. A pair comes back only when all others have been used.

**Measured** on 2026-12-23, on a cloud machine: 20 full matches for each skill with 4 and with 8 bots took 126 to 154 s and 5 to 6 turns. People will need longer, because bots do not argue. The needle is on the TV and on every phone of the team in the next step of the match, and a phone sends it about 16 times a second.

**Out of scope for the first version:** own pairs, more than two teams.

**Riskiest assumption, and how we test it:** that a shared needle is fun and not a fight. Watch whether a team locks before the time ends. If the clock ends more than every third turn, the last mover has to wait a moment before the next grab.
