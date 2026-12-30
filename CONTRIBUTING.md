# Contributing

You can bring a [game](#add-a-game), a [language](#add-a-language), or [questions and words](#add-questions-or-words). Ideas and bug reports help too: open an issue.

Three rules keep this project alive with one maintainer:

- **Every change is tested**, however small: a [unit test](#tests) for each rule and fix, and a match in a browser.
- **One change for each pull request.**
- **If you could not test it, do not open a pull request.** Open an issue and describe the idea or the bug. That helps more than code that nobody has tried.

## With an AI tool

You do not have to be a programmer. AI-written changes are welcome and meet the same bar as all others. [AGENTS.md](AGENTS.md) tells your tool how to work here. Most tools read it on their own. To be sure, open the folder of the project in your tool and begin with:

> Read AGENTS.md completely and follow it. Then tell me in plain words what you will change, how you will test it, and what I have to try myself. I want to: …

Your part is what the tool cannot do: play the change yourself, look at the screenshots, and read the description before it is sent. You answer for the pull request, not the tool. If the tool says that it cannot run the tests or a browser, stop there and open an issue.

## Add a game

1. `pnpm install`, then `pnpm new-game <id> "Title"`. Play it with `pnpm dev`.
2. Fill in `SPEC.md`. Half a page is enough. What is the one action, and what is new about it?
3. Change the rules in `sim.ts`, the phone controls in `index.ts`, and the picture in `view.ts`. Then draw the two frames that explain the game in `picture.ts`. Draw its [icon](docs/game-kit.md) in `icon.svg`. A photo of a real match, `photo.jpg`, is welcome too: `pnpm photos` takes it.
4. Read [docs/game-kit.md](docs/game-kit.md) when you want to know what the kit can do.
5. Test as you go: `GAME=<id> pnpm test every-game`. It plays hundreds of matches with bots and checks that they end, that every seat has the same chance, and that nonsense from phones breaks nothing.
6. Play it with people. This is the test that counts.
7. Write tests for its own rules in `games/<id>/<id>.test.ts`.
8. Go through [Checks](#checks) and open a pull request with a screenshot.

On one computer: open the TV page in one window and scan or open the phone page in another. Arrow keys steer, space is A, shift is B.

## What a game needs

- A clear winner after three to eight minutes, and bots.
- Controls that work without looking at the phone.
- Players told apart by shape as well as colour.
- Its own name, look, levels and sound. A new take on a known genre is welcome. A copy of a known game is not.
- Every asset that you did not make, listed in `docs/licenses.md` with its source and licence.

## Add questions or words

No code needed. [docs/content.md](docs/content.md) has the steps, and `pnpm content` checks what you wrote.

## Add a language

Revansh starts in English and also speaks Croatian and Czech. More languages are very welcome, best from people who grew up with them. You can do it in steps, and each step can be its own pull request:

1. **Say so in an issue**, so that nobody does the work twice. The first person to add a language gets help with the code there.
2. **The menus.** Add a line to `LANGUAGES` and one to `COLORS` in `packages/kit/src/language.ts`. Copy `apps/web/src/shared/text/en.ts` to a file with your two-letter code, translate it, and add it in the `index.ts` beside it. The language then shows up in the settings of every phone.
3. **The games, one by one.** Copy `games/<id>/text/en.ts`, translate it, and add it in the `index.ts` beside it. A game without your language is shown in English, so you can start with your favourite.
4. **Questions and words.** Games such as the quiz and the drawing games also have content in each language. Until yours is there, they play with English words. Bring one complete list at a time. This part takes some code: ask in the issue.

Write what a friend on the sofa would say, not a word-for-word translation, and rewrite jokes. Leave out nothing: a missing text is a type error. [docs/croatian.md](docs/croatian.md) shows the kind of rules that help, such as not guessing whether a player is a man or a woman. Then look at the TV and the phones in your language with `pnpm playtest --game <id> --lang <code>`: longer words must still fit.

## Change the kit

Open an issue first. The kit grows when a second game needs something. If your change breaks a game, fix that game in the same pull request.

## Where things are

| Path                 | Holds                                                                         |
| -------------------- | ----------------------------------------------------------------------------- |
| `packages/kit`       | everything a game may import: input, phone layouts, stage, audio, tests       |
| `apps/server`        | rooms, codes, seats, message relay, serves the pages                          |
| `apps/web/src/tv`    | lobby, how to play, results, runs the match                                   |
| `apps/web/src/phone` | join page, menus, controls                                                    |
| `apps/web/src/games` | page `/games`: what this is, how to start, and all games with a photo         |
| `apps/tv-android`    | Android TV app around the TV page, with its own build and README              |
| `games/<id>`         | one game: `index.ts`, simulation, bots, `view/`, `icon.svg`, `SPEC.md`, tests |
| `tests`              | the tests that every game gets                                                |
| `docs`               | how the kit works, hosting, content, licences                                 |

## Rules for code

- `pnpm format` settles the style.
- Games import only `@gamerr/kit` and `three`, and never another game.
- The simulation is deterministic: no DOM, clock, `Math.random()` or three.js. Its state is plain data. The view reads it and never changes it.
- What only one player may see goes into the `controls()` of that player and nowhere else.
- Text from people is inserted as text, never as HTML.
- A new dependency needs a reason in the pull request.
- The server starts without settings, account, database or internet. A new setting has a default that works at home, and goes into [docs/hosting.md](docs/hosting.md) and `.env.example`.

## Tests

A test stands beside the code as `*.test.ts` and runs with `pnpm test`. It fails without your change and passes with it. For a bug, write the test first. Rules, scoring, bots and phone controls always need one. Pure drawing, sound, styles and texts need screenshots instead.

Never skip, loosen or delete a test to get green.

## Checks

`pnpm check` runs types, lint, tests and the build, then builds the container and starts it. Without Docker it skips the container and says so.

After a change to a game, the kit or a page, also play one match in a browser:

```sh
pnpm exec playwright install chromium   # once
pnpm dev                                # keeps running
pnpm playtest --game <id> --players 4   # in a second terminal
```

It plays with simulated phones and leaves screenshots in `playtest-output`. Look at them. Add `--network bad` after a change to connections, and `--matches 10` after a change to loading or drawing.

Commit, then run `pnpm pr-check`. It says which tests are missing and which matches to play. The same check runs on GitHub, where it also wants the description filled in, every box ticked, and a screenshot of what can be seen. When a unit test makes no sense for a change, say why, and the maintainer can add the label `no-test-needed`.

By opening a pull request you confirm that you may contribute the work under this repository's licences. Be kind; see the [code of conduct](CODE_OF_CONDUCT.md).
