<p align="center"><img src="docs/images/logo.svg" alt="Revansh" width="420"></p>

<p align="center"><b>Party games for the TV. Your phones are the controllers.</b><br>
40 games, 2 to 8 players, free and open source. No app, no account, no ads.</p>

![The lobby: a code to scan, and everybody who has joined](docs/images/lobby.jpg)

Open a page on the TV, scan the code, and play. _Revansh_ comes from the Croatian _revanš_, a rematch: the one thing this wants your friends to ask for.

- **Fast to join.** Scan the code or type four letters. The phone needs only its browser.
- **Made for a sofa.** Everybody plays on one screen, and the phone shows what only you may see.
- **Never too few people.** Bots fill the empty seats, except in the parts where people must talk.
- **Two homes, one game.** A second TV elsewhere can [join the room](docs/hosting.md#play-from-two-homes), with its own phones.
- **Many languages at one table.** It starts in English, and each player can switch their own phone. Croatian and Czech are available, and [yours can be next](CONTRIBUTING.md#add-a-language).
- **Yours.** It runs on a computer at home, and after the setup it works without internet.

|                                                   |                                                 |
| ------------------------------------------------- | ----------------------------------------------- |
| ![Papercut Rally](docs/images/papercut-rally.jpg) | ![Shove](docs/images/shove.jpg)                 |
| ![Cheap Laughs](docs/images/cheap-laughs.jpg)     | ![Sole Survivor](docs/images/sole-survivor.jpg) |

## Play

You need a computer with [Docker](https://docs.docker.com/get-started/get-docker/) on the same network as the TV and the phones.

1. Open a terminal and run:

   ```sh
   docker run -d --name revansh --restart unless-stopped -p 5173:5173 ghcr.io/crnc3vic/revansh
   ```

   If Docker cannot get the image, [build it yourself](docs/hosting.md#build-it-yourself).

2. Find the address of the computer:

   | System  | Command                     |
   | ------- | --------------------------- |
   | Mac     | `ipconfig getifaddr en0`    |
   | Windows | `ipconfig`, "IPv4 Address"  |
   | Linux   | `hostname -I`, first number |

3. Open `http://<that address>:5173` in the browser of the TV, for example `http://192.168.1.20:5173`. Not `localhost`: phones cannot open that. Android TV and Google TV have no browser and [use an app](#android-tv-and-google-tv).
4. Scan the code on the TV with each phone. The first phone picks the game, and after each match it is the next player's turn.

If the TV finds nothing, allow port 5173 in the firewall of the computer. A guest Wi-Fi often keeps devices apart, so use the normal one.

[docs/hosting.md](docs/hosting.md) has updates, settings and running it without Docker.

Put the TV in game mode, which cuts its picture delay.

### Android TV and Google TV

1. On the TV, open the Play Store and install the free app Downloader by AFTVnews.
2. In Downloader, type the address from step 2 with `:5173/app.apk` behind it, for example `192.168.1.20:5173/app.apk`.
3. If the TV asks, allow Downloader to install apps. Then choose Install.

If Downloader stays on "Connecting", update it in the Play Store and check every letter of the address. Or download the file on your phone and send it to the TV with the free app Send files to TV.

The app finds your server by itself. You can also get the file from [the releases](https://github.com/crnc3vic/Revansh/releases/latest). It has run on one real device, an Nvidia Shield. [apps/tv-android](apps/tv-android/README.md) has its code.

### What you need

| Part                     | What it takes                                                                                                                | Tested on                                                                  |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| **Server**               | Any computer that runs Docker: Mac, Windows or Linux, 64-bit Intel, AMD or ARM. About 400 MB of disk and 100 MB of memory    | Mac and Linux. Not tested on Windows or a Raspberry Pi                     |
| **Big screen**           | A browser with WebGL 2 from 2021 or later: Chrome or Edge 94, Firefox 93, Safari 16. It draws the games, so it does the work | Chrome and Firefox on a computer. Not tested in Safari                     |
| **Samsung and LG TV**    | Should work from model year 2023, because of the browser that is built in                                                    | Not tested                                                                 |
| **Android or Google TV** | Android 8 or newer, with the app                                                                                             | One device, an Nvidia Shield                                               |
| **Phones and tablets**   | iOS 16, or Chrome 94 on Android. No app. One for each player, up to 8                                                        | Real phones, but no list of models. In Firefox only with a simulated phone |
| **Network**              | All of them on the same Wi-Fi or cable, and no guest network. The internet is needed only for the setup                      |                                                                            |

## The games

A match takes about three to eight minutes. [docs/games.md](docs/games.md) says more about each one, and what else is planned.

### Action

| Game               | What happens                                                   | Players |
| ------------------ | -------------------------------------------------------------- | ------- |
| **Afterglow**      | Trap your friends in light. Then steal theirs.                 | 2–8     |
| **Cold Feet**      | Build the course together. Hope the others trip.               | 2–8     |
| **Fuse**           | Matchstick people, a tabletop maze and far too many fireworks. | 2–8     |
| **Overtime**       | Two teams, one puck, and goals that grow.                      | 2–8     |
| **Papercut Rally** | Eight tiny cars, one paper island, no brakes.                  | 1–8     |
| **Ricochet Yard**  | Tanks in a container port. Bounce your shells for double.      | 2–8     |
| **Shove**          | Barge your friends into the bath. Mind the floor.              | 2–8     |
| **Sole Survivor**  | Grandmas, slippers, and an old score to settle.                | 2–8     |
| **Topple**         | One tower, everybody's luggage. Stack high before it topples.  | 2–8     |
| **Updraft**        | Umbrellas, rooftops, and wind that picks a side.               | 2–8     |
| **Windbreakers**   | Hide behind your rivals, then shoot past them.                 | 2–8     |

### Draw and talk

| Game               | What happens                                                      | Players |
| ------------------ | ----------------------------------------------------------------- | ------- |
| **Bad Sketch**     | Two artists, one secret, and a room full of critics.              | 3–8     |
| **Cheap Laughs**   | Two answers, one prompt. The room pays in chips.                  | 3–8     |
| **Doodle Relay**   | Draw it, guess it, pass it on. Snail mail gets everything wrong.  | 4–8     |
| **Loophole**       | Type a word. Somebody has a secret rule against it.               | 3–8     |
| **Mammoth Lie**    | One draws a secret on the cave wall. Everyone else lies about it. | 3–8     |
| **Mind Dial**      | One of you knows the spot. The others turn the radio.             | 4–8     |
| **Out of Context** | Your answer is on the TV. Your question is not.                   | 3–8     |
| **Signal Words**   | One word from the signal box, and your train rolls.               | 4–8     |
| **The Outsider**   | Everybody knows the word. One of you is only pretending.          | 4–8     |
| **Three Turns**    | The same cards three times: many words, one word, no words.       | 4–8     |

### Quiz

| Game               | What happens                                                       | Players |
| ------------------ | ------------------------------------------------------------------ | ------- |
| **Bet the Number** | Guess a number, then bet on whose guess is best.                   | 3–8     |
| **Buzzkill**       | Know the answer, or know who doesn't.                              | 2–8     |
| **Crowd Meter**    | How many people out of a hundred would say yes?                    | 3–8     |
| **Last Guest**     | A quiz in a haunted hotel. Wrong answers cost lives, not the game. | 2–8     |
| **Tall Tales**     | Finish a true fact with a lie, and fool your friends.              | 3–8     |

### Aim

| Game               | What happens                                                   | Players |
| ------------------ | -------------------------------------------------------------- | ------- |
| **Hook & Spare**   | Knock down pins to earn spin. Spend it to bend a rival's lane. | 1–8     |
| **Pin Drop**       | One of you bowls. The rest of you are the pins.                | 2–8     |
| **Short Game**     | Eight balls, one cup, and nobody waits for a turn.             | 1–8     |
| **Split Decision** | Stick your axes. Knock out theirs. Beat the bell.              | 1–8     |
| **Tin Medal**      | Wind-up athletes, four events, one last chase.                 | 2–8     |
| **Twelve Yards**   | One kicks, everyone else dives, and somebody is lying.         | 2–8     |

### Together

| Game               | What happens                                                   | Players |
| ------------------ | -------------------------------------------------------------- | ------- |
| **Blame the Goat** | One rope, one herd, one last cable car. And one goat to blame. | 2–8     |
| **Echo Clue**      | A clue that two of you shout is a clue that nobody hears.      | 3–8     |
| **Ferry's Coming** | Build homes together before the boat with the families docks.  | 2–8     |
| **Goat Down**      | One dark mine, one stubborn goat, no volunteers.               | 2–8     |
| **Torn Map**       | Your phone knows the way. Just not yours.                      | 2–8     |

### Tactics

| Game              | What happens                                                       | Players |
| ----------------- | ------------------------------------------------------------------ | ------- |
| **Hedge Bets**    | Garden gnomes at war over the flower beds. Everyone moves at once. | 2–6     |
| **Home Run Home** | Pick your jump in secret. Be first on the lily.                    | 2–6     |
| **Second Hand**   | Get rid of your cards. The last one has to survive.                | 2–8     |

## Help it grow

The hope is that people add what they miss. Three ways to start:

- **[Add a language.](CONTRIBUTING.md#add-a-language)** Menus first, then one game at a time.
- **[Add a game.](CONTRIBUTING.md#add-a-game)** One command makes a working game with bots, phone controls and tests:

  ```sh
  pnpm install
  pnpm new-game my-game "My Game"
  pnpm dev
  ```

  Change `games/my-game/sim.ts` and see it on the TV. You need [Node.js](https://nodejs.org) 22.18 or newer and [pnpm](https://pnpm.io/installation).

- **[Add questions and words.](docs/content.md)** No code needed.

## How it works

The TV page runs the whole match. Phones send input and show what their player needs. A small server hands out room codes and passes messages. On the same Wi-Fi, phones also connect straight to the TV. No accounts, no database, no tracking.

A server at home can tell a public one its home address once a minute, so that browsers at home go from the public page to it by themselves. With it goes a random number, nothing else, and `PUBLIC_SERVER=` switches it off. [docs/hosting.md](docs/hosting.md#from-the-public-page-to-the-server-at-home) has the details.

It is written in TypeScript with three.js. The code, packages and Android app id keep the project's first name, Gamerr.

## Licence

Code: [MIT](LICENSE). Our art, sound and questions: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Everything from others: [docs/licenses.md](docs/licenses.md).
