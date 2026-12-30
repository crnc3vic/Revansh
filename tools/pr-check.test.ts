import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { type Change, matchesToPlay, missingInDescription, missingTests, weakenedTests } from "./pr-check.ts";

const change = (file: string, ...added: string[]): Change => ({ file, deleted: false, added });
const EXPECT = "  expect(score).toBe(3);";
const template = readFileSync(new URL("../.github/PULL_REQUEST_TEMPLATE.md", import.meta.url), "utf8");

describe("tests that belong to a change", () => {
  it("asks for one beside the code that changed", () => {
    const code = change("games/bowling/sim/rules.ts");
    expect(missingTests([code])).toHaveLength(1);
    expect(missingTests([code, change("games/bowling/bowling.test.ts", EXPECT)])).toEqual([]);
  });

  it("does not count a test of another game, or one that checks nothing new", () => {
    const code = change("games/bowling/bots.ts");
    expect(missingTests([code, change("games/mini-golf/mini-golf.test.ts", EXPECT)])).toHaveLength(1);
    expect(missingTests([code, change("tests/every-game.ts", EXPECT)])).toHaveLength(1);
    expect(missingTests([code, change("games/bowling/bowling.test.ts", "// checked")])).toHaveLength(1);
    expect(missingTests([code, { ...change("games/bowling/bowling.test.ts", EXPECT), deleted: true }])).toHaveLength(1);
  });

  it("accepts a shared test for the kit, and asks for each part", () => {
    const both = [change("packages/kit/src/math.ts"), change("apps/server/src/rooms.ts")];
    expect(missingTests(both)).toHaveLength(2);
    expect(missingTests([...both, change("packages/kit/src/math.test.ts", EXPECT)])).toHaveLength(1);
    expect(missingTests([...both, change("tests/every-game.ts", EXPECT)])).toEqual([]);
  });

  it("asks for none when only pictures, texts, content or documents changed", () => {
    const files = [
      "games/bowling/view/index.ts",
      "games/bowling/poster.ts",
      "games/bowling/picture.ts",
      "games/bowling/text/en.ts",
      "games/bluff-club/content/facts.json",
      "apps/web/src/shared/text/en.ts",
      "apps/web/src/tv/tv.css",
      "docs/games.md",
    ];
    expect(missingTests(files.map((file) => change(file)))).toEqual([]);
  });

  it("notices tests that were switched off or deleted", () => {
    const file = "games/bowling/bowling.test.ts";
    expect(weakenedTests([change(file, EXPECT)])).toEqual([]);
    expect(weakenedTests([change(file, 'it.skip("counts", () => {')])).toHaveLength(1);
    expect(weakenedTests([{ ...change(file), deleted: true }])).toHaveLength(1);
  });
});

describe("the description", () => {
  const filled = template
    .replace("## What changed", "## What changed\n\nStrikes count double.")
    .replace("## How it was tested", "## How it was tested\n\nPlayed it.")
    .replaceAll("[ ]", "[x]");
  const code = [change("games/bowling/sim/rules.ts")];
  const picture = "\n![The lane](https://github.com/user-attachments/assets/1)";

  it("is not the empty template", () => {
    const boxes = template.match(/\[ \]/g)?.length ?? 0;
    expect(boxes).toBeGreaterThan(0);
    // Two empty parts, every box, and the screenshot.
    expect(missingInDescription(template, code)).toHaveLength(2 + boxes + 1);
  });

  it("is fine once it is filled in, also with the line ends of a browser", () => {
    expect(missingInDescription(filled + picture, code)).toEqual([]);
    expect(missingInDescription((filled + picture).replaceAll("\n", "\r\n"), code)).toEqual([]);
  });

  it("needs a screenshot only when something can be seen", () => {
    expect(missingInDescription(filled, code)).toHaveLength(1);
    expect(missingInDescription(filled, [change("docs/games.md")])).toEqual([]);
  });

  it("keeps the checklist", () => {
    const without = "## What changed\nA\n## How it was tested\nB";
    expect(missingInDescription(without, [change("docs/games.md")])).toHaveLength(1);
  });
});

it("names the matches to play", () => {
  expect(matchesToPlay([change("games/bowling/view/index.ts"), change("games/bowling/bowling.test.ts")])).toEqual([
    "pnpm playtest --game bowling --players 4",
  ]);
  expect(matchesToPlay([change("packages/kit/src/math.ts")])[0]).toContain("playtest:all");
  expect(matchesToPlay([change("docs/games.md")])).toEqual([]);
});
