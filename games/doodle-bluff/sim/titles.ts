import { cleanText, type Lang } from "@gamerr/kit";
import type { Prompt } from "./prompts.ts";
import { RULES } from "./rules.ts";

const cut = (text: string) => [...text].slice(0, RULES.maxLength).join("").trim();

/** All titles look alike: capitals, no quotes, no full stop, no English article in front. Otherwise habits give the truth away. */
export function tidy(raw: string, lang: Lang): string {
  let text = cleanText(raw.replace(/[\p{Default_Ignorable_Code_Point}\u2800]/gu, ""), RULES.maxLength)
    .replace(/^["'“”„‘’»«\s.…_-]+|["'“”„‘’»«\s.,;:!?…_-]+$/gu, "")
    .replaceAll("’", "'");
  // In Croatian "a" means "but".
  if (lang === "en") text = text.replace(/^(a|an|the) (?=\S\S)/i, "");
  // Some letters grow in capitals, such as "ß".
  return cut(text.toUpperCase());
}

/** Two titles with the same key are the same title. */
export function keyOf(text: string): string {
  const key = text
    .toLowerCase()
    .replaceAll("đ", "d")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
  return key || text;
}

const SMALL = new Set(
  (
    "a an the is are was of on in at to for from with and or by its his her their it he she they who that my your our " +
    "i u na za od do s sa k ka o po pri iz se je su ne koji koja koje kojoj svoj svoja svoje svog bi da ide"
  ).split(" "),
);

/** The beginnings of the words that carry the meaning, so that "kasni" and "kasniti" are the same. */
const stems = (text: string): Set<string> =>
  new Set(
    keyOf(text)
      .split(" ")
      .filter((w) => !SMALL.has(w))
      .map((w) => w.slice(0, 4)),
  );

/**
 * True when a title says the same as the secret, so that people would argue about it: all its important words are
 * there, or all but one and nothing new. A title counts in either language. Its last word may be half typed,
 * because the clock can end in the middle of it.
 */
export function saysTruth(text: string, prompt: Prompt): boolean {
  const mine = stems(text);
  if (mine.size === 0) return Object.values(prompt.words).some((w) => keyOf(w.text) === keyOf(text));
  const last = keyOf(text).split(" ").at(-1) as string;
  return Object.values(prompt.words).some((words) => {
    const truth = stems(words.text);
    const missing = [...truth].filter((w) => !mine.has(w) && !(last.length > 1 && w.startsWith(last))).length;
    if (missing === 0) return true;
    const extra = [...mine].filter((w) => !truth.has(w)).length;
    return missing === 1 && extra === 0 && truth.size >= 3;
  });
}
