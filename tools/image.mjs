#!/usr/bin/env node
// Builds the container that people run at home, starts it and checks that it serves the game.
// Usage: pnpm image [any option of `docker build`]
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const quiet = { encoding: "utf8" };

if (spawnSync("docker", ["info"], quiet).status !== 0) {
  console.log("CONTAINER NOT BUILT: Docker is not running here. Start it and run `pnpm image`.");
  // On a computer without Docker the other checks still count. The checks on GitHub must not skip this one.
  process.exit(process.env.CI ? 1 : 0);
}

const build = spawnSync("docker", ["build", "-t", "revansh", ...process.argv.slice(2), root], { stdio: "inherit" });
if (build.status !== 0) process.exit(1);

const started = spawnSync("docker", ["run", "-d", "-p", "127.0.0.1::5173", "revansh"], quiet);
const id = started.stdout.trim();
try {
  if (started.status !== 0) throw new Error(started.stderr);
  const at = spawnSync("docker", ["port", id, "5173"], quiet).stdout.trim();
  await healthy(`http://${at}/health`);
  for (const path of ["/", "/play", "/games", "/games.mp4", "/licenses.txt"]) {
    const { status } = await fetch(`http://${at}${path}`);
    if (status !== 200) throw new Error(`${path} answered ${status}`);
  }
  // Without an app of its own, the server leads to the one on GitHub.
  const app = await fetch(`http://${at}/app.apk`, { redirect: "manual" });
  if (!app.headers.get("location")?.endsWith(".apk")) throw new Error(`/app.apk answered ${app.status}`);
  await greeted(`ws://${at}/ws`);
  console.log("Container `revansh` is built, starts, and serves the pages and the rooms.");
} catch (error) {
  console.error(`The container does not work: ${error.message}`);
  if (id) console.error(spawnSync("docker", ["logs", id], quiet).stderr);
  process.exitCode = 1;
} finally {
  if (id) spawnSync("docker", ["rm", "-f", id]);
}

async function healthy(url) {
  for (let i = 0; i < 60; i++) {
    const ok = await fetch(url).then(
      (r) => r.ok,
      () => false,
    );
    if (ok) return;
    await new Promise((done) => setTimeout(done, 500));
  }
  throw new Error("no answer within 30 seconds");
}

/** The server says its version to everyone who connects. */
function greeted(url) {
  return new Promise((done, fail) => {
    const socket = new WebSocket(url);
    const timer = setTimeout(() => fail(new Error("no greeting on /ws")), 5000);
    socket.onerror = () => fail(new Error("/ws refused the connection"));
    socket.onmessage = ({ data }) => {
      clearTimeout(timer);
      socket.close();
      JSON.parse(data).t === "version" ? done() : fail(new Error(`unexpected greeting: ${data}`));
    };
  });
}
