#!/usr/bin/env node
// Plays one Gamerr match with a TV page and N simulated phones.
// The pages must provide the test hooks described in docs/game-kit.md.
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";

const { values: args } = parseArgs({
  options: {
    game: { type: "string" },
    players: { type: "string", default: "4" },
    /** Phones that join once the match runs. They vote in games that have an audience. */
    audience: { type: "string", default: "0" },
    base: { type: "string", default: "http://localhost:5173" },
    seconds: { type: "string", default: "300" },
    length: { type: "string", default: "quick" },
    out: { type: "string" },
    /** en, hr, cs, or mixed: the TV in Croatian and every second phone in English. */
    lang: { type: "string", default: "en" },
    "no-drop": { type: "boolean", default: false },
    /** Another TV, as in the home of friends, joins in the middle of the match and follows it to the end. */
    "second-tv": { type: "boolean", default: false },
    /** good, or bad: 60 to 260 ms each way, and one cut of several seconds. */
    network: { type: "string", default: "good" },
    /** More than 1 plays rematches at high speed and checks that memory does not grow. */
    matches: { type: "string", default: "1" },
    /** For machines that draw slowly without a GPU, such as those of GitHub: simple pictures, and four times the patience. */
    slow: { type: "boolean", default: false },
  },
});

const playerCount = Number(args.players);
const guests = Number(args.audience);
/** Phones with a player's seat once everybody is here. The rest sit in the audience. */
const seated = Math.min(8, playerCount + guests);
const matchSeconds = Number(args.seconds);
if (!args.game || !Number.isInteger(playerCount) || playerCount < 1 || !(matchSeconds > 0)) {
  console.error(
    "Usage: playtest.mjs --game <id> [--players 4] [--audience 0] [--base URL] [--seconds 300] [--length quick|full] [--out DIR] [--lang en|hr|cs|mixed] [--no-drop] [--second-tv] [--network good|bad] [--matches 1] [--slow]",
  );
  process.exit(2);
}

const outDir = resolve(args.out ?? join("playtest-output", args.game));
const { chromium, devices } = await loadPlaywright();
/** For screenshots. Without a GPU the first pictures of a game can take a minute. */
const PATIENCE = { timeout: 120_000 };

const checks = [];
const errors = [];
const tvLang = args.lang === "mixed" ? "hr" : args.lang;
const phoneLang = (i) => (args.lang === "mixed" ? ["hr", "en"][i % 2] : args.lang);
const wires = new Set();
const check = (name, ok, detail = "") => {
  checks.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `: ${detail}` : ""}`);
  return ok;
};

await mkdir(outDir, { recursive: true });
const browser = await chromium.launch({
  args: [
    // Hidden local addresses need multicast, which test machines often lack.
    "--disable-features=WebRtcHideLocalIpsWithMdns",
    "--js-flags=--expose-gc",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});
let frames = null;
let draw = null;

try {
  await play();
} catch (error) {
  check("Run completed", false, error.message.split("\n")[0]);
} finally {
  await browser.close();
}

if (errors.length > 0) check("No page errors", false, `${errors.length}, first: ${errors[0]}`);
else check("No page errors", true);

const passed = checks.every((c) => c.ok);
const report = { game: args.game, players: playerCount, passed, checks, frames, draw, errors };
await writeFile(join(outDir, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(`\n${passed ? "Passed" : "Failed"}. Report and screenshots: ${outDir}`);
process.exit(passed ? 0 : 1);

async function play() {
  // What Android TV reports. Browsers there lay pages out as a phone does.
  const tvContext = await browser.newContext({
    viewport: { width: 960, height: 540 },
    screen: { width: 960, height: 540 },
    deviceScaleFactor: 2,
    isMobile: true,
  });
  await tvContext.addInitScript(collectTexts);
  if (args.slow) {
    // As if every level above had failed on this TV before.
    const learned = { quality: "low", fails: { best: 9, high: 9, medium: 9 }, good: 0 };
    await tvContext.addInitScript(
      ([game, level]) => localStorage.setItem(`gamerr:level:${game}`, level),
      [args.game, JSON.stringify(learned)],
    );
  }
  const tv = await tvContext.newPage();
  watch(tv, "tv");

  const screenUrl = new URL("/", args.base);
  screenUrl.search = new URLSearchParams({
    game: args.game,
    autostart: String(playerCount),
    length: args.length,
    lang: tvLang,
    // Without a GPU a picture can take most of a second. Keep the match at normal speed anyway.
    catchup: "120",
  });
  await tv.goto(screenUrl.href);
  const hasRoom = await until(tv, () => Boolean(window.__gamerr?.roomCode), 15);
  if (!check("TV opened a room", hasRoom, hasRoom ? "" : "window.__gamerr.roomCode never appeared")) return;
  const room = await tv.evaluate(() => window.__gamerr.roomCode);
  await still(tv, () => tv.screenshot({ ...PATIENCE, path: join(outDir, "tv-lobby.png") }));

  const phones = [];
  const addPhone = async (i) => {
    // As if the player had picked the language on an earlier evening. A phone without one follows the room.
    const picked = [{ name: "gamerr:lang", value: phoneLang(i) }];
    const context = await browser.newContext({
      ...devices[i % 2 === 0 ? "iPhone 15" : "Pixel 7"],
      storageState: { cookies: [], origins: [{ origin: new URL(args.base).origin, localStorage: picked }] },
    });
    await context.addInitScript(collectTexts);
    if (args.network === "bad") await spoil(context);
    const name = `Bot${i + 1}`;
    const url = new URL("/play", args.base);
    url.search = new URLSearchParams({ room, name, bot: "1" });
    phones.push({ context, name, url: url.href, page: await openPhone(context, name, url.href) });
  };
  for (let i = 0; i < playerCount; i++) await addPhone(i);

  const started = await until(tv, () => window.__gamerr.phase === "playing", 40);
  const joined = await tv.evaluate(() => window.__gamerr.players);
  check("All phones joined", joined === playerCount, `${joined} of ${playerCount}`);
  if (!check("Match started", started)) return snapshot(tv, phones, "stuck");
  // A dev server that is older than the game does not know it, and the TV plays another one.
  const playing = await tv.evaluate(() => window.__gamerr.session.game.id);
  if (!check("The TV plays this game", playing === args.game, playing)) return;

  for (let i = 0; i < guests; i++) await addPhone(playerCount + i);
  if (guests > 0) {
    const here = await until(tv, (n) => window.__gamerr.players + window.__gamerr.audience === n, 15, phones.length);
    check("The audience joined", here);
  }

  const deadline = Date.now() + matchSeconds * 1000;
  await tv.waitForTimeout(2000);
  await snapshot(tv, phones, "early");
  frames = await measureFrames(tv, 3000);
  const stage = await tv.evaluate(() => {
    const { x, y, width, height } = document.querySelector(".stage").getBoundingClientRect();
    return [x, y, width, height].map(Math.round).join(" ");
  });
  check("The picture fits the screen", stage === "0 0 960 540", stage);

  await hostMenu(tv, phones[0].page);
  const second = args["second-tv"] ? await secondTv(room) : null;
  if (!args["no-drop"] && playerCount > 1) await dropAndReturn(tv, phones[playerCount - 1]);
  if (args.network === "bad") await cutAll(tv);
  else {
    const direct = await until(
      tv,
      (n) => window.__gamerr.links.filter((l) => l.direct).length >= n,
      10,
      // The audience has nothing urgent to say, so it stays on the relay. A phone tries only once, and a slow machine
      // can miss that moment. The relay carries it then, so one direct phone shows that the path works.
      args.slow ? 1 : seated,
    );
    const links = await tv.evaluate(() => window.__gamerr.links);
    check(
      "Phones reach the TV directly",
      direct,
      links.map((l) => `${l.direct ? "" : "relay "}${l.delay} ms`).join(", "),
    );
  }
  await snapshot(tv, phones, "later");
  await second?.screenshot({ path: join(outDir, "tv2-later.png") });

  const secondsLeft = Math.max(1, (deadline - Date.now()) / 1000);
  const finished = await until(tv, () => window.__gamerr.phase === "results", secondsLeft);
  check("Match reached results", finished, finished ? "" : `not within ${matchSeconds} s`);
  draw = await tv.evaluate(() => window.__gamerr.draw);
  // Let the results finish building up.
  await tv.waitForTimeout(4500);
  await snapshot(tv, phones, "end");
  if (second && finished) {
    const [here, there] = await Promise.all([tv, second].map((p) => p.evaluate(() => window.__gamerr.result)));
    check("The second TV has the same results", there !== null && JSON.stringify(here) === JSON.stringify(there));
    await second.screenshot({ path: join(outDir, "tv2-end.png") });
  }

  await saveTexts(tv, phones);

  if (Number(args.matches) > 1) await rematches(tv, Number(args.matches) - 1);

  await tv.reload();
  const same = await until(tv, (code) => window.__gamerr?.roomCode === code, 15, room);
  const everyone = same && (await until(tv, (n) => window.__gamerr.players === n, 10, seated));
  check("Room survived a TV reload", everyone);
}

/** Runs in the page. Remembers every text that was shown, and those that did not fit. */
function collectTexts() {
  const seen = new Set();
  const tight = new Set();
  window.__texts = { seen, tight };
  const fill = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function (text, ...rest) {
    seen.add(`[canvas] ${text}`);
    return fill.call(this, text, ...rest);
  };
  const look = () => {
    if (!document.body) return;
    const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (words.nextNode()) {
      const text = words.currentNode.data.trim();
      const el = words.currentNode.parentElement;
      if (!/\p{L}/u.test(text) || !el.checkVisibility({ opacityProperty: true })) continue;
      seen.add(text);
      // A list that scrolls may end anywhere.
      if (el.closest(".games")) continue;
      const range = document.createRange();
      range.selectNodeContents(words.currentNode);
      const box = range.getBoundingClientRect();
      const out = box.left < -1 || box.top < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1;
      const cut = getComputedStyle(el).overflowX !== "visible" && el.scrollWidth > el.clientWidth + 1;
      const wide = el.clientWidth > 0 && box.width > el.getBoundingClientRect().width + 2;
      if (out || cut || wide) tight.add(`${out ? "off screen" : cut ? "cut off" : "wider than its box"}: ${text}`);
    }
  };
  setInterval(look, 250);
}

/** Writes them to texts.txt, for whoever checks a language. */
async function saveTexts(tv, phones) {
  const lines = [];
  for (const [who, page] of [["TV", tv], ...phones.map((p) => [p.name, p.page])]) {
    const { seen, tight } = await page.evaluate(() => ({
      seen: [...window.__texts.seen],
      tight: [...window.__texts.tight],
    }));
    lines.push(`# ${who}`, ...seen, ...tight.map((t) => `! ${t}`), "");
  }
  await writeFile(join(outDir, "texts.txt"), lines.join("\n"));
}

/** Delays everything between this phone and the server, unevenly but in order, and switches the direct path off. */
async function spoil(context) {
  await context.addInitScript(() => {
    delete window.RTCPeerConnection;
  });
  await context.routeWebSocket(/\/ws$/, (page) => {
    const server = page.connectToServer();
    // One line of messages. Separate timers with nearly equal ends could swap two of them.
    const late = (deliver) => {
      let next = 0;
      let line = Promise.resolve();
      return (message) => {
        next = Math.max(next, Date.now() + 60 + Math.random() * 200);
        const at = next;
        line = line.then(async () => {
          const left = at - Date.now();
          if (left > 0) await new Promise((done) => setTimeout(done, left));
          deliver(message);
        });
      };
    };
    page.onMessage(late((m) => server.send(m)));
    server.onMessage(late((m) => page.send(m)));
    const wire = { page, server };
    wires.add(wire);
    page.onClose(() => wires.delete(wire));
  });
}

/** Cuts every phone at once, as when the router restarts. */
async function cutAll(tv) {
  for (const { page, server } of [...wires]) {
    await server.close();
    await page.close({ code: 1001 });
  }
  wires.clear();
  const back = await until(tv, (n) => window.__gamerr.players === n, 15, seated);
  check("All phones returned after the network was cut", back);
}

/** Plays more matches as fast as the machine can, as a long evening does. */
async function rematches(tv, count) {
  const memory = () =>
    tv.evaluate(() => {
      window.gc?.();
      return Math.round(performance.memory.usedJSHeapSize / 1e6);
    });
  const canvases = () => tv.evaluate(() => document.querySelectorAll("canvas").length);
  // A view may have several, but each match takes its own away.
  const before = await canvases();
  const used = [];
  for (let i = 0; i < count; i++) {
    const done = await tv.evaluate(async () => {
      const { session } = window.__gamerr;
      session.start();
      while (session.phase !== "results") {
        await new Promise(requestAnimationFrame);
        for (let k = 0; k < 10 && window.__gamerr.ready && session.phase !== "results"; k++) session.tick(1);
        if (session.phase === "lobby") return false;
      }
      return true;
    });
    if (!done) return check("Rematches", false, `match ${i + 2} went back to the lobby`);
    used.push(await memory());
  }
  check("Rematches", true, `${count}`);
  // The first ones fill caches. After that it must stay level.
  const early = used[Math.min(2, used.length - 1)];
  const late = used.at(-1);
  const after = await canvases();
  const level = late <= early * 1.15 + 3 && after <= before;
  check("Memory stays level", level, `${used.join(", ")} MB, canvases: ${before}, then ${after}`);
}

async function openPhone(context, name, url) {
  const page = await context.newPage();
  watch(page, name);
  await page.goto(url);
  return page;
}

async function secondTv(room) {
  const context = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  watch(page, "tv2");
  await page.goto(new URL(`/?watch=${room}`, args.base).href);
  const follows = await until(page, () => window.__gamerr?.phase === "playing" && window.__gamerr.ready, 30);
  check("A second TV joined the match", follows);
  await page.screenshot({ path: join(outDir, "tv2-early.png") });
  return page;
}

/** The host opens the menu, the match waits, and it goes on afterwards. */
async function hostMenu(tv, phone) {
  await phone.locator(".open-menu").click();
  const held = await until(tv, () => window.__gamerr.session.menuOpen, 5);
  await still(tv, () => tv.screenshot({ ...PATIENCE, path: join(outDir, "tv-paused.png") }));
  await phone.locator(".cover .big").first().click();
  const back = await until(tv, () => !window.__gamerr.session.menuOpen, 5);
  check("Host can pause and go on", held && back);
}

async function dropAndReturn(tv, phone) {
  if ((await tv.evaluate(() => window.__gamerr.phase)) !== "playing") {
    check(
      "Dropped phone returned",
      false,
      "match ended before the drop could be tested; use a longer match or --no-drop",
    );
    return;
  }
  await phone.page.close();
  const noticed = await until(tv, (n) => window.__gamerr.players === n - 1, 10, seated);
  check("TV noticed the dropped phone", noticed);
  // Same browser context, so the seat token in localStorage survives.
  phone.page = await openPhone(phone.context, phone.name, phone.url);
  const back = await until(tv, (n) => window.__gamerr.players === n, 5, seated);
  check("Dropped phone returned", back, back ? "" : "not back within 5 s");
}

async function snapshot(tv, phones, label) {
  await still(tv, async () => {
    await tv.screenshot({ ...PATIENCE, path: join(outDir, `tv-${label}.png`) });
    for (const { page, name } of phones) {
      await page.screenshot({ ...PATIENCE, path: join(outDir, `${name.toLowerCase()}-${label}.png`) });
    }
  });
}

/** Without a GPU a screenshot of a running match can take half a minute, and the match would be over before the next check. */
async function still(tv, work) {
  await tv.evaluate(() => window.__gamerr.hold(true));
  await work();
  await tv.evaluate(() => window.__gamerr.hold(false));
}

async function measureFrames(page, durationMs) {
  return page.evaluate(
    (duration) =>
      new Promise((done) => {
        const times = [];
        const start = performance.now();
        let last = start;
        const tick = () => {
          const now = performance.now();
          times.push(now - last);
          last = now;
          if (now - start < duration) return requestAnimationFrame(tick);
          times.sort((a, b) => a - b);
          const at = (p) => Number(times[Math.floor((times.length - 1) * p)].toFixed(1));
          done({
            note: "This machine, not a TV",
            count: times.length,
            medianMs: at(0.5),
            p95Ms: at(0.95),
            worstMs: at(1),
          });
        };
        requestAnimationFrame(tick);
      }),
    durationMs,
  );
}

async function until(page, predicate, seconds, arg) {
  try {
    await page.waitForFunction(predicate, arg, { timeout: seconds * (args.slow ? 4000 : 1000) });
    return true;
  } catch (error) {
    if (error.name === "TimeoutError") return false;
    throw error;
  }
}

function watch(page, who) {
  page.on("pageerror", (error) => errors.push(`${who}: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`${who}: ${message.text()}`);
  });
}

async function loadPlaywright() {
  const require = createRequire(join(process.cwd(), "package.json"));
  for (const name of ["playwright", "@playwright/test"]) {
    try {
      return require(name);
    } catch (error) {
      if (error.code !== "MODULE_NOT_FOUND") throw error;
    }
  }
  console.error(
    "Playwright was not found. Install it with: pnpm add -Dw @playwright/test && pnpm exec playwright install chromium",
  );
  process.exit(2);
}
