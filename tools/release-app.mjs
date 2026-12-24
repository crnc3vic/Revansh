#!/usr/bin/env node
// Builds and signs the Android TV app, puts it where this server offers it, and copies it to another server.
// Usage: pnpm release-app. apps/tv-android/README.md says what it needs in local/tv-app.
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const own = join(root, "local/tv-app");
const offered = join(root, "local/app");
const project = join(root, "apps/tv-android");
const built = join(project, "build/outputs/apk/release");
// The app comes first, because a server goes by the second file.
const files = ["gamerr-tv-release.apk", "output-metadata.json"];

function run(command, args, options) {
  const { status, error } = spawnSync(command, args, { stdio: "inherit", ...options });
  if (status !== 0) stop(`${command} failed${error ? `: ${error.message}` : ""}`);
}

function stop(why) {
  console.error(why);
  process.exit(1);
}

const keystore = join(own, "release.jks");
const list = join(own, "release.properties");
if (!existsSync(keystore) || !existsSync(list)) stop("No key in local/tv-app. See apps/tv-android/README.md.");
const settings = Object.fromEntries(
  readFileSync(list, "utf8")
    .split(/\r?\n/)
    .filter((line) => line.includes("=") && !line.startsWith("#"))
    .map((line) => [line.slice(0, line.indexOf("=")).trim(), line.slice(line.indexOf("=") + 1).trim()]),
);
if (!settings.password) stop("No password in local/tv-app/release.properties.");

const code = Number(/versionCode = (\d+)/.exec(readFileSync(join(project, "build.gradle.kts"), "utf8"))?.[1]);
const last = join(offered, "output-metadata.json");
const before = existsSync(last) ? JSON.parse(readFileSync(last, "utf8")).elements[0].versionCode : 0;
if (code < before) stop(`versionCode ${code} is older than the released ${before}.`);
if (code === before)
  console.log(`versionCode ${code} was released before. TVs that have it are not told about this one.`);

// By environment, so that the password is in no list of running programs.
run("./gradlew", ["build", `-Pgamerr.publicServer=${settings.publicServer ?? ""}`], {
  cwd: project,
  env: { ...process.env, GAMERR_KEYSTORE: keystore, GAMERR_KEYSTORE_PASSWORD: settings.password },
});

mkdirSync(offered, { recursive: true });
for (const file of files) copyFileSync(join(built, file), join(offered, file));
if (settings.copyTo) for (const file of files) run("scp", [join(offered, file), `${settings.copyTo}/${file}`]);
console.log(`The app is in local/app${settings.copyTo ? " and on the other server" : ""}.`);
