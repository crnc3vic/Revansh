import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { check, finish, listOf, load, NAMES, type Placed, readEntries } from "../tools/content.ts";

describe.each(NAMES)("the content of %s", (name) => {
  it("is good", async () => {
    const pack = await load(name);
    const list = listOf(pack);
    expect(list.length).toBeGreaterThan(0);
    expect(check(pack, list).map(({ at, text }) => `${list[at]?.entry.id}: ${text}`)).toEqual([]);
  });

  it("has examples in its guide that would be accepted", async () => {
    const pack = await load(name);
    const { levels: _, ...content } = pack.content;
    const examples = pack.content.examples.map((entry) => ({ entry: entry as Placed["entry"] }));
    expect(check({ content }, examples)).toEqual([]);
  });
});

describe("a mistake in a new question", async () => {
  const pack = await load("questions");
  const old = listOf(pack);
  const good = {
    topic: "nature",
    level: 1,
    source: "https://en.wikipedia.org/wiki/Test_page",
    en: { text: "Is this a new question?", right: "Yes", wrong: ["No", "Maybe", "Never"] },
    hr: { text: "Je li ovo novo pitanje?", right: "Da", wrong: ["Ne", "Možda", "Nikad"] },
  };
  const problems = (entry: object) =>
    check(pack, [...old, { entry: entry as Placed["entry"] }]).map(({ at, text }) => {
      expect(at).toBe(old.length);
      return text;
    });
  const { hr: _, ...untranslated } = good;
  const { source: __, ...unproven } = good;

  it("is not there when all is well", () => expect(problems(good)).toEqual([]));

  it.each<[string, object, RegExp]>([
    ["no translation", untranslated, /"hr" is missing: write the Croatian text too/],
    ["no source", unproven, /"source" is missing/],
    ["a source that is not a page", { ...good, source: "Wikipedia" }, /"source" must be the full address/],
    [
      "a question that exists",
      { ...good, en: { ...good.en, text: old[0]?.entry && (old[0].entry.en as { text: string }).text } },
      /already there: \w+-\d+/,
    ],
    [
      "a question that exists in other words",
      {
        ...good,
        topic: "geography",
        en: { ...good.en, text: "Which is the smallest sovereign state in the world?", right: "Vatican City" },
      },
      /asks the same as geo-012, "Which is the smallest country/,
    ],
    [
      "two wrong answers",
      { ...good, en: { ...good.en, wrong: ["No", "Never"] } },
      /"en.wrong" needs exactly 3 items and has 2/,
    ],
    ["a text for a list", { ...good, en: { ...good.en, wrong: "No" } }, /"en.wrong" must be a list, such as/],
    ["a level in quotes", { ...good, level: "1" }, /"level" must be a number/],
    ["a level that does not exist", { ...good, level: 4 }, /"level" is 4, but must be one of: 1, 2, 3/],
    [
      "the right answer among the wrong ones",
      { ...good, en: { ...good.en, wrong: ["No", "yes", "Never"] } },
      /"Yes" is also one of the wrong ones/,
    ],
    [
      "the same wrong answer twice",
      { ...good, en: { ...good.en, wrong: ["No", "no", "Never"] } },
      /same item twice: "no"/,
    ],
    [
      "an answer that is too long",
      { ...good, en: { ...good.en, right: "Y".repeat(31) } },
      /"en.right" is too long: 31 characters, at most 30/,
    ],
    ["a field with another name", { ...good, answer: "Yes" }, /"answer" is not a known field/],
    ["an id", { ...good, id: "nat-500" }, /leave "id" out/],
    ["English in the Croatian text", { ...good, hr: good.en }, /"hr" is not translated/],
  ])("is named: %s", (_, entry, message) => expect(problems(entry).join("\n")).toMatch(message));

  it("is found in a list that is not JSON, with its line", () => {
    const file = join(mkdtempSync(join(tmpdir(), "content-")), "new.json");
    writeFileSync(file, '[\n  { "level": 1 }\n  { "level": 2 }\n]');
    expect(() => readEntries(file)).toThrow(/line 3[\s\S]*missing comma/);
  });

  it("never happens with ids, which follow the last one", () => {
    const ids = finish(pack, old, [good, good]).map(({ entry }) => entry.id as string);
    expect(ids.every((id) => /^nat-\d{3,}$/.test(id) && !old.some((o) => o.entry.id === id))).toBe(true);
    expect(new Set(ids).size).toBe(2);
  });
});
