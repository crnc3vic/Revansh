# Mammoth Lie

**Pitch:** One player scratches a secret on a cave wall while everybody else, at the same moment, invents a false title for it. Then the titles hang beside the drawing, and the artist has three more lines to save the truth.

**Core verb and twist:** mislead. The drawing is alive the whole time. A title that fits perfectly after ten seconds may look silly after thirty. During the vote the liars defend their titles aloud, and the artist answers with charcoal.

**Closest existing games, and what we do differently:** drawing with false titles is a known party genre. There the drawing is finished before anyone writes, and the artist then sits and waits. Here drawing and lying happen at once, so nobody waits, and the artist fights back during the vote. In our own `sketch-off` two artists race and nobody lies. In our own `bluff-club` the lies are about facts and nobody draws. Setting, characters, prompts and scoring are ours.

**Does it need a phone?** Yes: a secret, a page to draw on and a text field, all at the same time in different hands.

**Players and modes:** 3 to 8, everyone for themselves. Bots fill up to 5.

**Match:** everyone draws once, with 3 players twice. A quick match has three drawings, by artists drawn by lot. The last drawing counts double. The most points win. About 4 to 8 minutes.

A tie for first place is played off. A drawing appears on the wall by itself, line by line, with four titles. Only the tied players tap. The first right tap wins, and a wrong tap is out. Whoever is left alone wins. If nobody finds it there is one more. If that fails too, more people fooled wins, then more truths found, then a lot drawn at the start.

**One drawing:**

| Part   | Longest | What happens                                                                                                         |
| ------ | ------- | -------------------------------------------------------------------------------------------------------------------- |
| Pick   | 7 s     | The artist takes one of two secrets. Without a tap it is the first                                                   |
| Draw   | 40 s    | The artist draws live on the TV. The others write a title of at most 32 characters, and may replace it up to 4 times |
| Vote   | 20 s    | All titles and the true one in random order. Nobody sees their own title on their phone. The artist may add 3 lines  |
| Reveal | 6–14 s  | Lies that fooled someone fall one by one with their writer, the best last. Then the truth, then the points           |

With 6 players Draw lasts 34 seconds, and with 7 or 8 it lasts 30. In a quick match it lasts 30.

**Clocks:** Vote ends one second after the last vote. When one voter is missing, the clock drops to 8 seconds. Answers up to 0.8 seconds late still count.

**Points**, all in `sim/rules.ts`:

| For                                               | Points                         |
| ------------------------------------------------- | ------------------------------ |
| Finding the true title                            | 3                              |
| Each player who believes your title               | 2                              |
| The artist, for each player who finds the truth   | 2, or 1 with 5 or more players |
| A title that the game wrote for you, per believer | 1                              |

- Two players with the same title are both its writers and both are paid. Neither can vote for it.
- A title that says the same as the secret is refused, on that phone only, in either language. So is one that the word filter stops.
- All titles are shown in capitals, without quotes, a full stop or an English article in front, so habits do not give the truth away.
- With fewer than five titles the game adds its own. Believing one pays nobody.
- In Vote a line counts when the finger touches the page. "Start again" is gone then.

**Phone:** the artist gets two big choices, then the drawing page with the secret above it. The page stays the same through Vote. Writers get the text field, then a list (two columns from six titles). In Reveal a phone says nothing before the TV does.

**TV:** the drawing is a pale patch of rock on the left, 690 pixels wide. The right side belongs to words: who draws, the clock and who is ready, then the titles as slabs of bone. The players are eight mammoths along the bottom, in seat order, each in its colour, with its shape on the forehead and its own hairdo. The artist holds the charcoal in its trunk. A mammoth whose player has answered lifts its trunk.

**Weaker, eliminated and late players:** nobody is eliminated. A bad drawer earns as a voter, and a bad drawing makes good lies easy. Whoever writes nothing gets a title from the pack that pays half. Late players join the next match, as in every game.

**Bots:** they draw the doodle of the secret, crooked, and keep its last two lines for the vote. They write a title from the pack. They cannot see, so each has a chance to recognise a drawing (easy 20%, normal 35%, hard 55%, a third of that while the wall is nearly empty) and otherwise guesses among the titles on its own phone. They write after 8 to 20 seconds and vote after 5 to 12.

**Languages:** titles are in the language of the TV, because everyone reads them. The artist reads the secret in the language of their own phone.

**Look and sound:** warm, shaggy, sly. Firelight on limestone, with old paintings in the dark around it. Palette: `#17110d`, `#5b3a26`, `#c9792b`, `#efe2c4`, and a cold `#22384a` from the mouth of the cave. Music: log drums, a bone flute and a low hum. Voices are trunks.

**Content:** `content/secrets.json` holds the secrets with seven false titles each, in English and Croatian, and the drawing for bots. `sim/parts.json` holds single doodles, and a drawing is a few of them put together. Everything is written by us. The Croatian still needs a review by a native speaker.

**Performance risks:** eight mammoths with fur and one page of ink. The fur is baked into one mesh for each mammoth. No shadows: light is painted.

**Out of scope for the first version:** colours, an eraser, own prompts, teams, a gallery at the end, a vote for the funniest title.

**Riskiest assumption, and how we test it:** that people can watch a drawing and write a good lie at the same time. Only a real group can show it. Watch how many titles the game has to write: more than one per drawing means that Draw is too short.

**Known limits:** an artist whose phone dropped does not see on the phone what a bot drew meanwhile, only on the TV. Also, nothing stops an artist from writing letters. The room does. The Croatian prompts need a read by a native speaker.
