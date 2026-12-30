import { describe, expect, it } from "vitest";
import { colorName, decimal, eachLang, grouped, inLang, LANGS, type Lang, plural, translations } from "./language.ts";

describe("languages", () => {
  it("formats Czech scores and numbers", () => {
    const forms = { one: "bod", few: "body", other: "bodů" };
    expect([1, 2, 4, 5, 21].map((n) => plural("cs", n, forms))).toEqual(["bod", "body", "body", "bodů", "bodů"]);
    expect(decimal("cs", 1.5)).toBe("1,5");
    expect(grouped("cs", 12000)).toBe("12\u00a0000");
  });

  it("puts the marks of a new language between the thousands", () => {
    const marks = (lang: string) => grouped(lang as Lang, 1234567.4);
    expect(["en", "hr", "fr", "ru"].map(marks)).toEqual([
      "1,234,567",
      "1.234.567",
      "1\u202f234\u202f567",
      "1\u00a0234\u00a0567",
    ]);
  });

  it("counts in Croatian", () => {
    const points = (n: number) => `${n} ${plural("hr", n, { one: "bod", few: "boda", other: "bodova" })}`;
    expect([0, 1, 2, 4, 5, 11, 12, 21, 22, 25, 101, -1].map(points)).toEqual([
      "0 bodova",
      "1 bod",
      "2 boda",
      "4 boda",
      "5 bodova",
      "11 bodova",
      "12 bodova",
      "21 bod",
      "22 boda",
      "25 bodova",
      "101 bod",
      "-1 bod",
    ]);
  });

  it("uses `other` where a language has no form of its own", () => {
    expect(plural("en", 2, { one: "point", other: "points" })).toBe("points");
    expect(plural("hr", 2, { one: "point", other: "points" })).toBe("points");
  });

  it("writes decimals the way the language does", () => {
    expect([decimal("en", 1.25), decimal("hr", 1.25, 2)]).toEqual(["1.3", "1,25"]);
  });

  it("falls back to English", () => {
    const texts = translations({ en: { hello: "Hello" } });
    expect(texts.languages).toEqual(["en"]);
    expect(texts.in("hr").hello).toBe("Hello");
  });

  it("makes the same in every language that is there, and reads the rest in English", () => {
    const loud = eachLang({ en: "yes", cs: "ano" }, (word) => word.toUpperCase());
    expect(loud).toEqual({ en: "YES", cs: "ANO" });
    expect([inLang(loud, "cs"), inLang(loud, "hr")]).toEqual(["ANO", "YES"]);
  });

  it("names eight different colours in every language", () => {
    for (const lang of LANGS)
      expect(new Set(Array.from({ length: 8 }, (_, seat) => colorName(seat, lang))).size).toBe(8);
  });
});
