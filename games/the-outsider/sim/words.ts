import { LANGS, type Lang, plainText, type Rng, sameText, shuffle, typos } from "@gamerr/kit";
import { answersIn, DOODLES } from "@gamerr/kit/doodles";
import pack from "../content/words.json" with { type: "json" };
import { GROUPS } from "./categories.ts";

export interface Word {
  id: string;
  /** Place in `CATEGORIES`. */
  category: number;
  /** All that counts as this word, by language. The first one is shown. */
  names: Record<Lang, string[]>;
  /** How a bot draws it, one line for each turn. */
  doodle?: string;
}

const doodles = new Map(DOODLES.map((d) => [d.id, d]));

export const CATEGORIES: readonly Record<Lang, string>[] = GROUPS.map(({ en, hr, cs }) => ({ en, hr, cs }));

export const WORDS: readonly Word[] = GROUPS.flatMap((group, category) => [
  ...group.doodles.flatMap((id): Word[] => {
    const d = doodles.get(id);
    return d
      ? [
          {
            id,
            category,
            names: { en: answersIn(d, "en"), hr: answersIn(d, "hr"), cs: answersIn(d, "cs") },
            doodle: d.doodle,
          },
        ]
      : [];
  }),
  ...pack
    .filter((w) => w.category === group.id)
    .map(({ id, en, hr, cs }): Word => ({ id, category, names: { en: [en], hr: [hr], cs: [cs] } })),
]);

const byId = new Map(WORDS.map((w) => [w.id, w]));

export const wordOf = (id: string): Word => byId.get(id) as Word;

/** New words first, then the ones that were shown longest ago, and each from another category than the one before. */
export function pickWords(rng: Rng, count: number, seen: readonly string[], drawable: boolean): string[] {
  const age = new Map(seen.map((id, i) => [id, i + 1]));
  const pool = shuffle(
    rng,
    WORDS.filter((w) => w.doodle || !drawable),
  ).sort((a, b) => (age.get(a.id) ?? 0) - (age.get(b.id) ?? 0));
  const picked: Word[] = [];
  while (picked.length < count) {
    const used = new Set(picked.map((w) => w.category));
    const next = Math.max(
      0,
      pool.findIndex((w) => !used.has(w.category)),
    );
    picked.push(...pool.splice(next, 1));
  }
  return picked.map((w) => w.id);
}

/**
 * Whether a guess names the word, in any language. One wrong letter is forgiven in a longer word. A guess that is
 * another word of the same category is wrong, even when it can also mean this one.
 */
export function isWord(guess: string, id: string): boolean {
  const word = wordOf(id);
  const called = (names: readonly string[], lang: Lang) => names.some((name) => sameText(name, guess, lang));
  const shown = (w: Word) => LANGS.some((lang) => called(w.names[lang].slice(0, 1), lang));
  if (shown(word)) return true;
  if (WORDS.some((w) => w.category === word.category && w !== word && shown(w))) return false;
  if (LANGS.some((lang) => called(word.names[lang], lang))) return true;
  const typed = plainText(guess).replace(/^(a|an|the) /, "");
  return LANGS.flatMap((lang) => word.names[lang]).some(
    (name) => name.length >= 5 && typos(plainText(name), typed) <= 1,
  );
}
