# Host Revansh

One small process serves the pages and passes messages. It keeps rooms in memory and stores nothing.

## At home

The [README](../README.md#play) has the steps with Docker. After that it works without internet.

A container cannot see the address of its computer. The QR code is right as long as the TV opens that address. When the TV page runs on the computer itself, over HDMI, open the address there too, or tell the server once:

```sh
docker run -d --name revansh --restart unless-stopped -p 5173:5173 -e ADDRESS=192.168.1.20 ghcr.io/crnc3vic/revansh
```

Then `docker logs revansh` prints the full address, and `localhost` works on that computer. Settings can also stay in a file: copy `.env.example` to `.env` and use `--env-file .env`.

On Linux, `--network host` instead of `-p 5173:5173` lets the container see the network of its computer. Then it finds its address by itself, and IPv6 works too.

To update, get the new version and replace the container:

```sh
docker pull ghcr.io/crnc3vic/revansh
docker rm -f revansh
docker run -d --name revansh --restart unless-stopped -p 5173:5173 ghcr.io/crnc3vic/revansh
```

### Build it yourself

Download the repository (the green Code button, then Download ZIP, or `git clone`), open a terminal in its folder and run:

```sh
docker build -t revansh .
docker run -d --name revansh --restart unless-stopped -p 5173:5173 revansh
```

In the other commands on this page, `revansh` then stands in place of `ghcr.io/crnc3vic/revansh`.

Without Docker you need [Node.js](https://nodejs.org) 22.18 or newer and pnpm: `pnpm install && pnpm build && pnpm start`. It prints its address.

## On the internet

Put it behind a proxy that provides HTTPS and passes WebSockets on. Then phones also stay awake and may use motion.

| Setting         | Meaning                                                                                                                                                         |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PORT`          | Port, 5173 if unset                                                                                                                                             |
| `ADDRESS`       | Address of the computer on the home network, for the QR code. Found by itself outside a container                                                               |
| `PUBLIC_SERVER` | Address of the public server that this one tells where it is at home, see below. Empty switches it off                                                          |
| `TRUST_PROXY`   | `1` behind a proxy that writes `X-Forwarded-For` itself. Without it, all visitors share one limit. Without a proxy, never set it: anyone could dodge the limits |
| `APP_DIR`       | Folder with the Android TV app, `local/app` if unset                                                                                                            |
| `MAX_ROOMS`     | Rooms at the same time, 5000 if unset. Set it to what the connection carries                                                                                    |

- Run exactly one instance. Rooms are not shared between processes.
- Host close to the players. On the same network phones also connect straight to the TV, and then the distance hardly matters for steering.
- After an update, an open TV page loads the new version by itself as soon as it is in the lobby or the next match is started, and so do the phones. That match then starts by itself. The room, the seats and the picked settings stay, the points of the evening start again.
- A restart does not end a match. The TV page runs it, and TV and phones come back to the same room by themselves.

## Play from two homes

Friends elsewhere can play along with a TV of their own:

1. All TVs and phones need the same server, so use one that both homes reach: on the internet, or in a private network such as a VPN.
2. Open the page on the first TV as usual. This one runs the games.
3. On the other TV, open the page, choose "Join the room of another TV" and type the code of the first one. `/?watch=<code>` leads there directly.
4. Everybody scans the code on the TV in front of them.

Call each other as well, because many games are about talking.

- Up to four other TVs can join, also in the middle of a match.
- The first TV decides, so players elsewhere feel the way to it and back. Quizzes, cards and drawing do not mind. In fast games the home of the first TV has an advantage.
- When the first TV closes, the others wait for it.
- Whoever knows the code can follow the room, as with phones. The lobby of the first TV says how many other TVs there are.
- If the first TV is in a home with its own server, the public page switches to that one, and nobody elsewhere can reach it. Choose "Go to the public server" there.

## Offer the Android TV app

The lobby shows the address `/app`, a page that explains how to get the app onto a TV. `/app.apk` is the file itself. It leads to the newest release on GitHub, so there is nothing to set up. The server itself sends and fetches nothing for this.

A server can hand out an app of its own instead, from the folder `local/app`. Then an app that is older than the one in the folder tells its players about the new one.

The folder holds two files that the Android build writes: the signed app and `output-metadata.json` with its version. The server reads them at every request, so a new version needs no restart.

Which app to offer:

- **For your home:** any app that finds a server on the home network. Mind that it opens the public server of whoever built it when nothing answers at home.
- **For a public server of your own:** build one that knows its address, with your own key. [apps/tv-android](../apps/tv-android/README.md#release-it) has the steps. A TV that has the app of somebody else must uninstall that first.

With Docker, add the folder when you start the container:

```sh
docker run -d --name revansh --restart unless-stopped -p 5173:5173 -v "$PWD/local/app:/app/local/app:ro" ghcr.io/crnc3vic/revansh
```

`pnpm release-app` builds a new version, puts it into this folder, and can copy it to the server: see [apps/tv-android](../apps/tv-android/README.md#release-it).

## From the public page to the server at home

Whoever opens the public page at home lands on the server at home by itself. The lobby always says "Home server" or "Public server". At home, a link beside it leads to the public one and stays there. So do Back and loading the page again.

A browser cannot search a home network, so this takes two steps:

1. A home server tells the public one where it is. The public page gets the places behind the same internet address.
2. The page asks each of them over the home network. It only goes to one that answers with its proof, a random number that the home server has told the public one too. Strangers can share an internet address, as with some providers. Their servers do not answer, because they are not in this home.

**What a home server sends:** its own address at home, such as `192.168.1.20:5173`, and that number, once a minute, as `POST /home` to `PUBLIC_SERVER`. No name, no rooms, no players. As with any connection, the public server sees the internet address that it comes from.

**What the public server keeps:** these three things, in memory, for two and a half minutes. It never writes them down. Others behind the same internet address could look up the first two. They lead nowhere outside that home.

**Switch it off:** start with `-e PUBLIC_SERVER=`. In the code it is off, because the code names no public server. The image on GitHub names none either. Your own can bring one: `docker build --build-arg PUBLIC_SERVER=https://play.example.com`. The server says at its start whom it tells.

**At home** it needs two things:

- Port 5173 over UDP as well, for step 2: with Docker `-p 5173:5173 -p 5173:5173/udp`, and open in the firewall. `--network host` on Linux includes it.
- The same kind of internet address as the TV. Many homes have IPv6, and a container has it with `--network host`, but usually not with `-p`. If the TV uses IPv6 and the server cannot, the visitor stays on the public server.

A container without `ADDRESS` learns its address when the first TV or phone opens it by that address after a start. Until then it tells nothing.

The public page also links to `/host`, which explains how to run a server at home.

**On the public server** it needs `TRUST_PROXY=1` and nothing else. It accepts only addresses inside home networks, at most 8 for each internet address and 10,000 internet addresses in all.

In a network that strangers share, such as a student home, somebody can run a server on purpose, and visitors there would land on it. The address bar shows it.

## How much it carries

`node tools/load.ts --rooms 60` opens rooms with 8 phones each, all moving their thumb 60 times a second. On a 4-core cloud machine, with the test on the same machine: 480 phones, 27,900 messages a second, 95% passed on within 0.8 ms, about 100 MB of memory. The real internet adds its own delay.
