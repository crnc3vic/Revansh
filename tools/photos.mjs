#!/usr/bin/env node
// Takes real pictures of a match, moment by moment. The page gets a clock of its own, so a slow computer makes the
// same smooth pictures as a fast one. Needs the test hooks, see docs/game-kit.md.
//
//   pnpm photos --game bowling              pictures of a whole match, to choose a moment from
//   pnpm photos --game bowling --keep 24    the picture at 24 seconds becomes games/bowling/photo.jpg
//   pnpm photos --film                      apps/web/public/games.mp4, from the clips that lie beside the pictures
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { chromium, devices } from "playwright";

const { values: args } = parseArgs({
  options: {
    game: { type: "string" },
    base: { type: "string", default: "http://localhost:5173" },
    /** Phones that join. Bots play better than simulated phones, so one is best where bots can fill in. */
    phones: { type: "string" },
    /** Seconds of the match, and between two pictures. */
    seconds: { type: "string", default: "100" },
    every: { type: "string", default: "4" },
    /** Seconds at which clips for the film start. */
    clips: { type: "string", default: "14,36,64" },
    keep: { type: "string" },
    film: { type: "boolean", default: false },
  },
});
const root = resolve(import.meta.dirname, "..");
const output = join(root, "playtest-output/photos");
/** Of the match, and of the film. */
const TICKS = 60;
const FPS = 30;
const CLIP_SECONDS = 1.6;
const names = ["Mia", "Leo", "Ana", "Tom", "Ivy", "Sam", "Zoe", "Max"];
/** Large, because the film is made from it. */
const H264 = ["-c:v", "libx264", "-preset", "ultrafast", "-crf", "12", "-pix_fmt", "yuv420p"];
/** Three digits, so that files are in order. */
const at = (seconds) => String(seconds).padStart(3, "0");

if (args.film) await film();
else if (args.keep) await keep(args.game, Number(args.keep));
else await match(args.game);

async function match(game) {
  const out = join(output, game);
  mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({
    channel: "chromium",
    args: ["--ignore-gpu-blocklist", ...(process.platform === "darwin" ? ["--use-angle=metal"] : [])],
  });
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    // A busy computer may need minutes for a page.
    context.setDefaultTimeout(180_000);
    await context.addInitScript(ownClock);
    await context.addInitScript(
      (key) => localStorage.setItem(key, JSON.stringify({ quality: "best", fails: {}, good: 0 })),
      `gamerr:level:${game}`,
    );
    const tv = await context.newPage();
    tv.on("pageerror", (error) => console.error(`${game}: ${error.message}`));
    await tv.goto(`${args.base}/?game=${game}&length=full&lang=en`);
    await tv.waitForFunction(() => window.__gamerr?.roomCode);
    const { room, people } = await tv.evaluate(() => {
      const { roomCode, session } = window.__gamerr;
      if (session.game.id !== new URLSearchParams(location.search).get("game")) throw new Error("No such game");
      return { room: roomCode, people: session.game.people ?? 0 };
    });
    const phones = [];
    for (let i = 0; i < Number(args.phones ?? Math.max(1, people)); i++) {
      const phone = await (await browser.newContext({ ...devices["iPhone 15"], deviceScaleFactor: 1 })).newPage();
      await phone.goto(`${args.base}/play?room=${room}&name=${names[i]}&bot=1`);
      phones.push(phone);
    }
    await tv.waitForFunction((n) => window.__gamerr.players >= n, phones.length);
    await tv.evaluate(() => {
      window.__gamerr.session.start();
      window.__gamerr.session.timer = 0.05;
    });
    // The countdown runs on the clock of the page as well.
    while (!(await tv.evaluate(() => window.__run(30) && window.__gamerr.phase === "playing" && window.__gamerr.ready)))
      await tv.waitForTimeout(30);
    const cdp = await context.newCDPSession(tv);
    const picture = async () =>
      Buffer.from((await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 92 })).data, "base64");
    const clips = args.clips.split(",").map(Number);
    let second = 0;
    const over = () => tv.evaluate(() => window.__gamerr.phase !== "playing");
    while (second < Number(args.seconds) && !(await over())) {
      if (clips.includes(second)) {
        const encoder = ffmpeg([
          "-f",
          "image2pipe",
          "-framerate",
          FPS,
          "-i",
          "-",
          ...H264,
          join(out, `${at(second)}.mp4`),
        ]);
        for (let i = 0; i < CLIP_SECONDS * FPS; i++) {
          await tv.evaluate((n) => window.__run(n), TICKS / FPS);
          encoder.stdin.write(await picture());
        }
        encoder.stdin.end();
        await encoder.done;
      }
      if (second % Number(args.every) === 0) {
        writeFileSync(join(out, `${at(second)}.jpg`), await picture());
        await phones[0].screenshot({ path: join(out, `${at(second)}-phone.jpg`), type: "jpeg", quality: 60 });
      }
      await tv.evaluate((n) => window.__run(n), TICKS);
      second++;
    }
    console.log(`${game}: ${second} seconds in ${out}`);
  } finally {
    await browser.close();
  }
}

/** Runs in the page, before everything else. Time goes on only when `__run` is called. */
function ownClock() {
  let now = 0;
  let waiting = [];
  window.requestAnimationFrame = (run) => waiting.push(run);
  window.cancelAnimationFrame = () => {};
  performance.now = () => now;
  const moving = new WeakMap();
  window.__run = (ticks) => {
    for (let i = 0; i < ticks; i++) {
      now += 1000 / 60;
      const due = waiting;
      waiting = [];
      for (const run of due) run(now);
      for (const animation of document.getAnimations()) {
        if (!moving.has(animation)) {
          animation.pause();
          moving.set(animation, now);
        }
        const time = now - moving.get(animation);
        const end = animation.effect.getComputedTiming().endTime;
        if (time >= end) animation.finish();
        else animation.currentTime = time;
      }
    }
    return true;
  };
  // Until the match starts, it runs by itself.
  setInterval(() => window.__gamerr?.phase !== "playing" && window.__run(2), 33);
}

function keep(game, second) {
  const from = join(output, game, `${at(second)}.jpg`);
  const to = join(root, "games", game, "photo.jpg");
  return ffmpeg(["-i", from, "-vf", "scale=800:450:flags=lanczos", "-map_metadata", "-1", "-q:v", "5", to]).done;
}

/** One clip of each game, in an order that mixes the kinds. A file `clip.txt` beside the clips names the best one. */
async function film() {
  const clips = readdirSync(output)
    .filter((game) => existsSync(join(root, "games", game)))
    .flatMap((game) => {
      const own = readdirSync(join(output, game)).filter((file) => file.endsWith(".mp4"));
      const choice = join(output, game, "clip.txt");
      const file = existsSync(choice) ? `${at(readFileSync(choice, "utf8").trim())}.mp4` : own[0];
      return file ? [{ game, file: join(output, game, file) }] : [];
    });
  if (clips.length === 0) throw new Error("There are no clips. Run it with --game first.");
  // The alphabet puts no two similar games together, except by accident.
  const list = join(output, "clips.txt");
  writeFileSync(list, clips.map(({ file }) => `file '${file}'`).join("\n"));
  const to = join(root, "apps/web/public/games.mp4");
  const encoder = ffmpeg(
    [
      "-f",
      "concat",
      "-safe",
      "0",
      "-i",
      list,
      "-an",
      "-map_metadata",
      "-1",
      "-c:v",
      "libx264",
      "-preset",
      "slow",
    ].concat(["-crf", "27", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-fflags", "+bitexact", to]),
  );
  await encoder.done;
  console.log(`${clips.length} games in ${to}`);
}

function ffmpeg(options) {
  const program = spawn("ffmpeg", ["-y", "-loglevel", "error", ...options.map(String)], {
    stdio: ["pipe", "inherit", "inherit"],
  });
  program.done = new Promise((done, fail) => {
    program.on("error", () => fail(new Error("This needs ffmpeg: https://ffmpeg.org/download.html")));
    program.on("close", (code) => (code === 0 ? done() : fail(new Error(`ffmpeg ended with ${code}`))));
  });
  return program;
}
