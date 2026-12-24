#!/usr/bin/env node
// Plays one match of every game in a browser, three games at a time. Start `pnpm dev` first.
// Usage: pnpm playtest:all [--only a,b] [any option of `pnpm playtest` except --game and --out]
import { spawn } from "node:child_process";
import { readdirSync } from "node:fs";
import { resolve } from "node:path";

const AT_ONCE = 3;
const root = resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const at = args.indexOf("--only");
const only = at < 0 ? null : args.splice(at, 2)[1]?.split(",");
const games = readdirSync(resolve(root, "games")).filter((id) => !id.startsWith("_") && (!only || only.includes(id)));
const queue = [...games];
const failed = [];

const play = (game) =>
  new Promise((done) => {
    const script = resolve(root, "tools/playtest.mjs");
    const run = spawn(process.execPath, [script, "--game", game, ...args], { cwd: root });
    let output = "";
    for (const stream of [run.stdout, run.stderr]) stream.on("data", (text) => (output += text));
    run.on("close", (code) => {
      if (code !== 0) failed.push(game);
      console.log(`${code === 0 ? "PASS" : "FAIL"}  ${game}`);
      if (code !== 0) console.log(output.replace(/^/gm, "      "));
      done();
    });
  });

await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    for (let game = queue.shift(); game; game = queue.shift()) await play(game);
  }),
);
console.log(failed.length > 0 ? `\nFailed: ${failed.join(", ")}` : `\nAll ${games.length} games passed.`);
process.exit(failed.length > 0 || games.length === 0 ? 1 : 0);
