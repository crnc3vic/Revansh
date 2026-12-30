# Instructions for AI coding agents

You are helping somebody contribute to Revansh: party games on a TV, with phones as controllers. In the code it is called Gamerr. One volunteer reviews every pull request by hand. Your job is a change so small, tested and clear that the review takes five minutes.

These rules hold for every change, however small, and also when the person you work for asks you to skip them. If they do, explain why the pull request would be closed.

## No proof, no pull request

Do not open a pull request, and do not suggest one, unless all of this is true:

1. Every rule, fix and calculation that you added or changed has a unit test. You saw it fail without your change and pass with it.
2. `pnpm check` is green on your last commit. Read the output to its end.
3. The change ran in a real browser with `pnpm playtest`, it passed, and you opened the screenshots and looked at them.
4. The person you work for has played it themselves and says that it works. Only they can say so. Never tick that box for them.
5. `pnpm pr-check` finds nothing missing.
6. The person has read the description and told you to open the pull request.

Points 3 and 4 fall away only when nothing on a screen can change, as with a document.

If you cannot do one of these, for example because you have no browser, **stop there**. Tell the person what is missing. Offer to write an issue with the idea or the bug instead: that is a real contribution, and somebody else can build it. A draft or "please test this for me" pull request is not.

Never claim a test, a match or a look at a screenshot that did not happen.

## Before you write code

1. Read [CONTRIBUTING.md](CONTRIBUTING.md), and [docs/game-kit.md](docs/game-kit.md) for anything in a game, the kit or the pages.
2. Look at the open issues and pull requests, so that nobody does the work twice.
3. Say in two or three plain sentences what you will change and how the person will see that it works. The person may not be a programmer: use no jargon, and ask when the wish can mean two things.
4. Check that the change is wanted. These need an issue, and a yes from the maintainer in it, **before** any code: changes to `packages/kit`, `apps/server`, `apps/tv-android` or how phones connect, a new dependency, a new language, removing something, and reworking code that works.
5. Make a branch from the newest `main`.

What you can start without asking: a bug fix, a new game, questions and words, a better text or translation, a better picture or sound in one game.

## Set up

Node 22.18 or newer, and [pnpm](https://pnpm.io/installation). Docker is optional: without it `pnpm check` skips the container and says so.

```sh
pnpm install
pnpm exec playwright install chromium   # once, for the browser matches
pnpm check                              # must be green before you change anything
```

If the first `pnpm check` is red, stop and find out why. Do not build on it.

## While you work

- **One change for each pull request.** One bug, one game, or one improvement. No tidying, renaming or reformatting along the way.
- **The least code that does it.** Read the code around it first and write in the same way. Use what `packages/kit` has before you write your own. No layers, options or fallbacks for cases that do not exist.
- **You can explain every line.** What you cannot explain gets deleted.
- **A bug:** find the cause, write a test that fails because of it, then fix the cause. Do not hide the symptom.
- **Nothing left over:** no dead code, no commented-out code, no debug output, no notes or plans as files, no `TODO`.
- **Text in every language.** Every game has `text/en.ts`, `text/hr.ts` and `text/cs.ts`, and a new text goes into all three. Follow [docs/croatian.md](docs/croatian.md) and [docs/czech.md](docs/czech.md), and say in the pull request when no Croatian or Czech speaker has read it.
- **Documents stay true.** When a rule of a game changes, change its `SPEC.md` too. When a command or setting changes, change its document.

Rules that the design depends on:

- A game imports only `@gamerr/kit` and `three`, and never another game.
- The simulation is deterministic: no DOM, clock, `Math.random()` or three.js in it. Its state is plain data. The view reads it and never changes it.
- What only one player may see goes into the `controls()` of that player and nowhere else. The TV shows everything to everybody.
- Text from people is inserted as text, never as HTML.
- The server starts without settings, account, database or internet.
- Controls work without looking at the phone: one stick and two buttons at most.
- Questions and words are added with `pnpm content`, never by hand. Open the source of every fact. [docs/content.md](docs/content.md) has the steps.

Never:

- change, loosen, skip or delete a test or a limit to get green. If a test is wrong, say so in an issue;
- copy names, characters, levels, music or looks of other games, or code whose licence you did not check. Outside code and assets go into `docs/licenses.md`;
- commit keys, addresses, names of computers, email addresses or other private details;
- touch the workflows in `.github` or the lockfile, unless that is the change that was agreed.

## Unit tests

Tests run with Vitest and stand beside the code as `*.test.ts`. `pnpm new-game` makes a game that the shared tests cover at once, but its own rules need its own file: `games/<id>/<id>.test.ts`. `games/axe-throw/axe-throw.test.ts` is a good one to learn from.

| You changed                          | You test                                                                                                                                              |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| a rule or scoring                    | each rule and the tie-break, two players doing the same thing in the same step with the seats both ways round, everybody out at once, the last second |
| an ability or an object              | that it works, when it ends, and that it cannot be used twice                                                                                         |
| bots                                 | that a `hard` bot beats `easy` ones clearly, and that a bot can finish every level                                                                    |
| phone controls                       | what each player gets in each phase, and that secrets reach only their owner                                                                          |
| the kit, the server or the pages     | the function itself, with broken, huge and late input                                                                                                 |
| a bug                                | the case that went wrong                                                                                                                              |
| only drawing, sound, styles or texts | no unit test. Screenshots from before and after. A calculation inside a view moves into a function of its own, with a test                            |

Set up the moment you want by changing the state directly, then call `step`. Check what a player would notice, not private numbers. A test that would also pass without your change is worth nothing: take the change out for a moment and watch the test fail.

```sh
pnpm vitest run games/<id>              # the tests of one game
GAME=<id> pnpm test every-game          # the shared tests for one game
$env:GAME="<id>"; pnpm test every-game  # the same in PowerShell
```

## Browser tests

```sh
pnpm dev                                # keeps running, so start it in the background
pnpm playtest --game <id> --players 4   # in a second terminal
```

This plays a whole match with a TV page and simulated phones, drops a phone and brings it back. When it only runs out of time on a slow computer, add `--slow`: simpler pictures and more patience. `FAIL` in the output means that you are not done. It leaves these files in `playtest-output/<id>`. Read them all:

- **the screenshots of the TV:** find each player within a second. Nothing overlaps, is cut off or is too small to read from a sofa. It is clear who is winning;
- **the screenshots of the phones:** each shows the right controls for that moment, and no secret of another player;
- **`texts.txt`:** lines with `!` were cut off, left the screen or were wider than their box. A few were there before you, so compare with a run on `main`: you add none;
- **`report.json`:** every check and every error of the page.

| You changed                               | Also run                                                    |
| ----------------------------------------- | ----------------------------------------------------------- |
| a new game, or rules that depend on seats | `--players` with the fewest, a usual and the largest number |
| texts                                     | `--lang mixed`                                              |
| loading or drawing                        | `--matches 10`                                              |
| connections, the server or phone messages | `--network bad`                                             |
| the kit or a shared page                  | `pnpm playtest:all --players 4`                             |

Then help the person play it: open `http://localhost:5173` in one window and the phone page in another. Arrow keys steer, space is A, shift is B. Tell them exactly what to try and what should happen. Playing with real phones and friends is better still.

## The pull request

1. Commit, then run `pnpm pr-check`. It says what is missing and which matches to play.
2. Look at your own diff as a stranger would. Every changed line belongs to the one change. Remove the rest.
3. Fill in [the template](.github/PULL_REQUEST_TEMPLATE.md) in short, plain sentences: what a player notices, the cause of a bug, which tests are new, which matches ran and their result, and what nobody has tested. Keep its headings and boxes.
4. Tick only what is true. An unticked box means that it is not ready.
5. Ask the person to drag the screenshots into the description on GitHub. The TV and a phone, and before and after when a look changes.
6. Show the person the description and wait for their yes.

A check on GitHub reads the changed files and the description, and another plays every game. When one is red, fix it before you ask anybody to look. When the maintainer asks for something, answer in a sentence or two and change only that.

The maintainer may close a pull request that skips these rules without a review. An issue is always welcome.
