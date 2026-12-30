import { expect, it } from "vitest";
import { nouns } from "./nouns.ts";
import { isRelated, sameWord } from "./stems.ts";

it.each([
  ["kuća", "kućama"],
  ["KUCA", "kuće"],
  ["pas", "psi"],
  ["lonac", "lonci"],
  ["ruka", "ruci"],
  ["knjiga", "knjizi"],
  ["orao", "orlovi"],
  ["grad", "gradovima"],
  ["đak", "đaci"],
])("knows that %s and %s are one Croatian word", (a, b) => {
  expect(sameWord(a, b, "hr")).toBe(true);
  expect(sameWord(b, a, "hr")).toBe(true);
});

it.each([
  ["vrat", "vrt"],
  ["more", "mreža"],
  ["sir", "sirena"],
])("keeps %s and %s apart", (a, b) => expect(sameWord(a, b, "hr")).toBe(false));

it("knows the forms of an English word", () => {
  for (const [a, b] of [
    ["dog", "Dogs"],
    ["berry", "berries"],
    ["knife", "knives"],
    ["swim", "swimming"],
    ["bake", "baking"],
    ["box", "boxes"],
  ])
    expect(sameWord(a as string, b as string, "en"), `${a} ${b}`).toBe(true);
  expect(sameWord("glass", "gla", "en")).toBe(false);
  expect(sameWord("", "", "en")).toBe(false);
});

it("finds a word that hides in another", () => {
  expect(isRelated("sunflower", "sun", "en")).toBe(true);
  expect(isRelated("fisherman", "fish", "en")).toBe(true);
  expect(isRelated("kućica", "kuća", "hr")).toBe(true);
  expect(isRelated("river", "water", "en")).toBe(false);
  expect(isRelated("🦊", "fox", "en")).toBe(false);
});

it.each(["en", "hr", "cs"] as const)("has enough nouns in %s", (lang) =>
  expect(nouns(lang).length).toBeGreaterThanOrEqual(600),
);

it("recognises Czech clues across case endings and missing accents", () => {
  expect(sameWord("kočka", "kočkami", "cs")).toBe(true);
  expect(sameWord("domek", "domku", "cs")).toBe(true);
  expect(isRelated("řeka", "reky", "cs")).toBe(true);
});
