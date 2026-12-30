/**
 * Somebody adds a language in steps: the menus first, then the games, then the questions and words. In between, every
 * game has to work with what is not there yet. "xx" stands for a language that only has its menus.
 */
import { type AnyGame, LANGS, type Lang, type Layout } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it, vi } from "vitest";
import { check, listOf, load, NAMES } from "../tools/content.ts";

vi.mock("../packages/kit/src/language.ts", async (original) => {
  const kit = await original<typeof import("../packages/kit/src/language.ts")>();
  return {
    ...kit,
    LANGUAGES: { ...kit.LANGUAGES, xx: "New" },
    LANGS: [...kit.LANGS, "xx"],
    colorName: (seat: number, lang: string) => kit.colorName(seat, lang === "xx" ? "en" : (lang as Lang)),
  };
});

const NEW = "xx" as Lang;
const games = Object.values(import.meta.glob<{ default: AnyGame }>("../games/*/index.ts", { eager: true }));

/** All texts that a phone shows. */
const texts = (value: unknown): string[] =>
  typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(texts) : [];

/** Without the marks between digits, which the language has and the game has not. */
const plain = (layout: Layout) => texts(layout).map((text) => text.replace(/(?<=\d)[.,\s](?=\d)/g, ""));

it("is in the list", () => expect(LANGS).toContain(NEW));

describe("a language with nothing but its menus", () => {
  it.each(games.map((g) => [g.default.id, g.default] as const))("plays %s in English", (_, game) => {
    const start = setup(game.fillTo, 5);
    const { hash: _hash, ...report } = playMatch(game, {
      setup: { ...start, lang: NEW },
      eachStep: (match) => {
        if (match.steps % 30 !== 0) return;
        for (let seat = 0; seat < game.fillTo; seat++)
          expect(plain(game.controls(match.state, seat, NEW))).toEqual(plain(game.controls(match.state, seat, "en")));
      },
    });
    expect(report.result).not.toBeNull();
    // The fingerprint may differ, because some games keep the language of the TV in their state.
    const { hash: _other, ...english } = playMatch(game, { setup: { ...start, lang: "en" } });
    expect(report).toEqual(english);
  });

  it.each(NAMES)("leaves the content of %s good", async (name) => {
    const pack = await load(name);
    expect(check(pack, listOf(pack)).map(({ at, text }) => `${at}: ${text}`)).toEqual([]);
  });
});
