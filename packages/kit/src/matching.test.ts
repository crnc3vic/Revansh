import { describe, expect, it } from "vitest";
import { grouped } from "./language.ts";
import { sameText, typos } from "./matching.ts";

describe("sameText", () => {
  it.each([
    ["The Unicorns", "unicorn"],
    ["  Crème   brûlée! ", "creme brulee"],
    ["an apple", "Apples"],
    ["rock'n'roll", "rocknroll"],
    ["ice-cream", "ice cream"],
  ])("in English, %s is %s", (a, b) => expect(sameText(a, b, "en")).toBe(true));

  it.each([
    ["bus", "bu"],
    ["cat", "car"],
    ["theatre", "atre"],
    ["🦊", "🐻"],
    ["red apple", "apple"],
  ])("in English, %s is not %s", (a, b) => expect(sameText(a, b, "en")).toBe(false));

  it.each([
    ["Jednorog", "jednoroga"],
    ["patka", "patkama"],
    ["KUĆE", "kuća"],
    ["Đurđevac", "durdevac"],
    ["golubove", "golubovima"],
  ])("in Croatian, %s is %s", (a, b) => expect(sameText(a, b, "hr")).toBe(true));

  it.each([
    ["luk", "luka"],
    ["kamin", "kamion"],
    ["slama", "salama"],
    ["crvena jabuka", "jabuka"],
  ])("in Croatian, %s is not %s", (a, b) => expect(sameText(a, b, "hr")).toBe(false));
});

it("counts typing mistakes", () => {
  expect(typos("giraffe", "girafe")).toBe(1);
  expect(typos("cat", "elephant")).toBe(3);
});

it("puts a mark between thousands", () => {
  expect(grouped("en", 1234567)).toBe("1,234,567");
  expect(grouped("hr", 12500)).toBe("12.500");
  expect(grouped("en", 999)).toBe("999");
});

it("accepts Czech answers without accents while keeping distinct words apart", () => {
  expect(sameText("Červený deštník", "cerveny destnik", "cs")).toBe(true);
  expect(sameText("voda", "vody", "cs")).toBe(false);
});
