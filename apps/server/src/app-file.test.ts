import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { appIn } from "./app-file.ts";

let folder = "";
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "gamerr-app-"));
});
afterEach(() => rmSync(folder, { recursive: true }));

const release = (versionName: string, versionCode: number, outputFile = "gamerr-tv-release.apk") =>
  writeFileSync(
    join(folder, "output-metadata.json"),
    JSON.stringify({ elements: [{ versionName, versionCode, outputFile }] }),
  );

test("offers a new version as soon as it is in the folder", () => {
  expect(appIn(folder)).toBeNull();
  release("0.4.0", 4);
  expect(appIn(folder)).toEqual({ version: "0.4.0", code: 4, file: join(folder, "gamerr-tv-release.apk") });
  release("0.5.0", 5);
  expect(appIn(folder)?.code).toBe(5);
});

test("offers nothing that a TV would refuse", () => {
  release("0.4.0", 4, "gamerr-tv-release-unsigned.apk");
  expect(appIn(folder)).toBeNull();
  writeFileSync(join(folder, "output-metadata.json"), "{");
  expect(appIn(folder)).toBeNull();
});

test("never reaches outside of the folder", () => {
  release("0.4.0", 4, "../../secret.apk");
  expect(appIn(folder)?.file).toBe(join(folder, "secret.apk"));
});
