# The game kit

`packages/kit/src/game.ts` is the contract and `controls.ts` the phone layouts. Read both first. This page holds what the types do not say. `games/_template` is the smallest complete game, and `games/micro-racers` a finished one.

## A match

`create(setup)` makes the state. `step(state, inputs, emit)` runs 60 times a second. `controls(state, seat, lang)` says what a phone shows. `bot(...)` plays a seat. `result(state)` ends the match. A co-op game also has `outcome(state)`, and then the whole team wins or loses. The TV page is the only place where a match runs.

- State is plain data: objects, arrays, numbers, strings. Tests turn it into JSON.
- Keep the generator from `createRng(setup.seed)` in the state, and draw every random number from it. Bots use the `rng` they are given.
- `inputs` is indexed by seat id, and seats can have gaps such as 1, 4, 6. Never use a seat id as an index into your own list.
- `pressedA` is true for one step per tap. `a` is the held button. Use `pressedA` for actions and `a` for charging.
- `actions` holds choices, flicks, text and strokes. Compare `action.id` with the current question. Old answers do arrive.
- `emit` is for the view and for a buzz on phones. The simulation never reads events back.
- Team games give every player a `team` in `rank`. Place 1 is then the best player of the winning team, and the phones of all its members say that they won.
- Name two `teams` in the game, and the lobby deals everybody into one, people evenly first. The host can move players on the how to play page. `setup.seats[].team` is the result. A phone beyond the seats has no team: put it into the smaller one yourself, as `games/signal-words` does.
- A game in which people talk or act sets `people`, the fewest real people it needs. Bots then only fill seats beyond them.
- Honour `length: "quick"`: one round, about a minute.
- A `hand` stays open and sends `{ type: "card", card }` for every tap, also for cards marked `off`. The game decides. Give each card a `key` that never moves to another card, because a tap can arrive after the hand has changed.
- A `board` is a map of hexagons that works like a `hand`: it stays open and every tap is a `card` action. Send at most seven hexagons side by side. `games/hex-tactics` shows how to give orders with it.
- When a clock ends a `text` question, set `drafts: true` and use the last draft, so an answer that nobody sent still counts. A text sent as the layout disappears would arrive too late.
- A `text` layout with `number` asks for a whole number. Its action holds plain digits: read it with `Number`, and show it with `grouped`, except for years.
- A `text` layout with `scale` draws a line with a secret mark on it, for a clue about a place between two opposites.
- A `slider` sends `slide` actions while the finger moves. Keep the last one in the state and give it back as `value`: a phone that reloads then shows it, and a knob that several players share follows everybody.
- `sameText(a, b, lang)` says whether two answers are the same apart from capitals, accents, articles and endings. `plainText` is the key for exact comparisons.
- `isRelated(a, b, lang)` is for the rules of clues: it also catches a word inside another one and other forms of a Croatian word. It is stricter than `sameText`, so never use it to judge an answer.
- `nouns(lang)` in `@gamerr/kit/nouns` are 700 everyday things per language, each with five clues and its kinds, so that bots can give and read clues.
- A `text` layout can show `cards` above the field, for what the player must keep in mind while typing. `choices` with `look: "row"` put up to three short options beside each other. A `hand` with `look: "words"` is a grid of short words.
- The phone keeps its drawing through a reload, until another layout or a new `id` appears. A stroke of one point is a dot: canvas and WebGL lines without length show nothing unless you draw them as one.
- `draw` can have a palette (`colors`), a Done button, one line only (`once`) and what others drew before (`under`). A `text` layout can show a private drawing above the field. Make both pictures with `packDrawing`, and draw them on the TV with `paintDrawing` or `Ink`.
- Bots draw with `drawByHand` from `@gamerr/kit/hand` and recognise drawings with `resemblance` from `@gamerr/kit/doodles`.
- Text from people that others will see goes through `isRude` when `setup.filter` is not false.
- Content that should not repeat, such as questions: return the used ids from `shown(state)`, and avoid `setup.seen` in `create`.
- **An audience:** phones that do not play, because the match is full or already runs. Set `audience: true`, and `controls` is asked for their seats too. In `step` such a seat has an input while its phone is connected, and none otherwise, so `inputs` also tells who is there. They come and go at any moment: never wait for them, and never let one of them decide who is host or who wins alone. `games/quip-duel` lets them vote.
- A `text` layout can have one extra `button`, such as a ready-made answer. It arrives as a `card` action with the card "".
- **Options for the host:** list at most four in `options`, each with two to twelve presets and a usual one, and give them short words under `options` in the texts. Read them in `create` with `chosen(OPTIONS, setup.options)` and keep the numbers in the state, for the simulation and the bots alike. The menu, storage and the TV's line about changed rules are done for you, and the shared tests play a match with every value. `games/trap-builders` has four.
- `word` in a layout is what the screen is about: the secret word, the clue, the question. The phone shows it large under a small `title`. Never build it into the title, where it gets lost in a sentence.
- `picture.ts` explains the game when it opens, in two frames without words: what a player does, and what wins. Draw them with `@gamerr/kit/picture`, whose shapes and colours are the same for every game. Show the button that the frame is about pressed on its `pad`, one idea per frame, and nothing that the rules do not say. The three lines of `how` appear when somebody taps "Read the rules" on the phone, and while the menu is open.
- `kind` puts the game into a group of the picker.
- `icon.svg` stands beside the title on phones and on the TV, on a tile in the `color` of the game. Draw one thing that only this game has, in a box of 48 × 48 with about 4 free on each side: flat shapes in `#1d0a29` and `#fff1de`, gold `#ffc43d` for one small detail, no letters and no background. Look at it at 28 pixels.
- `photo.jpg` shows the game before anybody has joined: in the empty lobby, on the page `/games` and in the first pictures of a visitor. It is 800 by 450 and comes from a real match. With `pnpm dev` running, `pnpm photos --game <id> --base http://localhost:5173` plays one and saves a picture every four seconds in `playtest-output/photos/<id>`. Choose a moment in which something happens, then `pnpm photos --game <id> --keep <second>`. It needs [ffmpeg](https://ffmpeg.org/download.html). A game without a photo is listed with its icon.
- A person can become a bot in the middle of a match and return. Keep nothing outside the state.

## Languages

Each phone shows the language its player picked, or else that of the room, which the TV shows too. So one match is read in several languages at once.

- Every word that people read lives in `games/<id>/text`: `en.ts`, `hr.ts` with the same type, and `index.ts` with `translations({ en, hr })`. A missing text is a type error. Texts with numbers or names are functions.
- The state holds no words, only keys and numbers. Phones use `texts.in(lang)` in `controls`, and the view `texts.in(ctx.lang)`. Awards, teams, outcomes and `event.text` are keys as well.
- A language changes words only. The layout's `kind`, `id` and order of options stay the same, or answers go to the wrong option.
- When players read each other's writing, the match needs one language: `setup.lang`, the TV's. Labels around it still follow each phone. When only the answer counts, as in a drawing game, accept it in every language of the game.
- `plural`, `decimal` and `colorName` in the kit know each language's rules. Never add an "s" to a word.
- Text drawn into a canvas goes through the same files. Leave a third more room than English needs.
- To add a language: a line in `LANGUAGES` in the kit, a colour list beside it, the pages' texts in `apps/web/src/shared/text`, then `text/<code>.ts` in each game that has it.
- Content in a language that is not there yet falls back to English: keep it as `ByLang` and read it with `inLang`. When players write, the whole match falls back, as `wordLang` in `games/doodle-relay` does. `tests/new-language.test.ts` plays every game in a language that only has its menus.

## Fair by construction

- Read first, then write. Compute everyone's decision from the same state, then apply all of them.
- When two players reach something in the same step, decide by a measure such as distance, not by list order.
- Give bots no habits tied to their seat id. In the racer, bots in neighbouring seats liked almost the same line, and seat 0 won 10.5% of 4,000 races instead of 12.5%. Use `mix(state.rng.s, seat, …)` for a bot's moods.
- A bias this small passes 300 matches. Run `THOROUGH=1` before you call a game fair.

## Phones

- `controls` runs 20 times a second for each phone. The result is sent only when it changes.
- On a `pad`, labels, `aOff`, `bOff` and `note` may change freely, so let a button say what it does right now, and dim it when it does nothing. Another `stick`, or a button that comes or goes, rebuilds the pad and drops a held thumb. `picture` puts a private drawing above the thumbs, such as a piece of a map.
- `flick`, `text`, `draw` and `hand` keep the finger, the typed text, the drawing and the place of every card while their `id` stays. Titles and hints may change.
- An option of `choices` that is a player gets its `seat`, so the phone shows the colour and shape. A rule or explanation goes into `detail`.
- A `choices`, `flick`, `text` or `draw` layout needs a new `id` for each new question.
- Secrets go here and nowhere else. The TV shows everything that `view` draws.

## The view

`createView({ root, seats, lang, audio, quality, reducedMotion })` returns `render` and `dispose`.

- A view can also be made of pictures and text, without a 3D scene: see `@gamerr/kit/dom` and `games/doodle-relay/view`. Paint what stands still once, and animate only position and opacity.
- The stage is always 1920 × 1080 and is scaled to fit, so pixel sizes are fixed numbers.
- Add `velocity * ahead` to positions, so movement stays smooth when the screen and the simulation do not line up.
- `events` holds everything since the last picture, including several steps.
- Draw everything from the state, and use `events` only for effects and sounds. A TV elsewhere can join in the middle of any phase, and its view starts there. It never sees what an earlier phase has left on the screen.
- `dispose` must free every geometry, material, texture and sound. TVs close pages that leak.

## Rooms and connections

- The server knows rooms, seats and tokens, and passes messages on without reading them. The TV checks every phone message with `readUp`.
- A phone keeps its seat by the token in its `localStorage`. The TV keeps its room by the token in `sessionStorage`. A closed page or app leaves it in `localStorage` for the next one, for ten minutes (`tv/kept-room.ts`).
- Phones always get their complete screen, never a change to it. A phone that returns needs only the latest message.
- A phone sends its pad on change and every 100 ms, with running totals of presses. So a lost message heals, and a quick tap still counts.
- A disconnect releases all controls at once. After 5 seconds a bot drives. After 10 seconds the host role moves on, and it returns with the first host.
- The host can open a menu during a match. The match waits meanwhile, and the game does not notice.
- The pad also travels straight from phone to TV over WebRTC when the network allows it (`shared/direct.ts`, `phone/link.ts`). It may lose messages. The relay carries every press and the state every 100 ms, and must always be enough on its own: guest networks isolate devices, and Chrome plans [permission prompts](https://groups.google.com/a/chromium.org/g/blink-dev/c/CDy8LAs-DoA) for local WebRTC.
- Phones measure their round trip every 2 seconds. Above 120 ms the lobby shows "slow Wi-Fi" at that seat. This is the network's part only, not the delay of the TV picture.
- The server names its build first on every connection. When it differs from the one a page was loaded with, the TV and the phones reload in the lobby. An update takes away the files of games that the old TV page has not opened yet, so a start on an old page, or a view that does not load, also reloads the TV once and then starts that game. A phone that cannot draw what an old TV sends says so.
- After a server restart the TV brings its room back with the same code, and phones return to their seats. The match goes on.
- On plain HTTP a phone has no motion sensors, no wake lock and no `crypto.randomUUID`.

## More than one TV

Up to four other TVs can show the same room, for example in the homes of friends: `/?watch=<code>`.

- One TV runs the evening (`tv/session.ts`), as always. The others follow it (`tv/follower.ts`). Both are a `Picture`, which is all that the lobby, the screens and the views know.
- The first TV sends what surrounds the match whenever it changes, and the inputs of every step, also those of bots (`tv/broadcast.ts`). The others run `step` with the same inputs, so they get the same match and draw it themselves. This takes about 16 KB a second for each of them.
- A TV that joins, or that has lost a message, gets a copy of the whole state as JSON. So a state must survive `JSON.parse(JSON.stringify(state))`: no `Infinity`, no `undefined` in a list, no two names for one object that must stay one. The shared tests join every game in the middle and compare.
- Every five seconds the first TV adds a fingerprint of its state. Browsers may round `Math.sin` differently. Where the fingerprint differs, the other TV takes a new copy and puts it into the objects it has, so that its view keeps them.
- The others keep a few steps in reserve against an uneven network, at least 50 ms and at most 300 (`tv/pacer.ts`).
- The state holds the secrets of all players. A TV never shows them, but somebody who follows a room with developer tools could read them.
- When a first TV and a follower have different builds, the follower waits or loads the new page.

## Test hooks

Only in development, or when built with `VITE_TEST_HOOKS=1`.

- TV: `/?game=<id>&autostart=<phones>&length=quick&catchup=120`, and `window.__gamerr` with `roomCode`, `phase`, `players`, `audience`, `result`, `draw` and `session`. `hold(true)` stops the match and its picture.
- Phone: `/play?room=<code>&name=<name>&bot=1` plays by itself through the real controls.
- `pnpm playtest --game <id> --second-tv` lets another TV join in the middle and compares the results.
- On a computer, a phone page takes arrow keys, space for A and shift for B.
