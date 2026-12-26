import type { Lang } from "./language.ts";

/** Small letters without accents, and one space between words. For comparing what people typed. */
export function plainText(text: string): string {
  const plain = text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replaceAll("đ", "d")
    .replaceAll("ß", "ss")
    .replace(/['’](?=\p{L})/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
  // An answer of emoji has no letters, and two different ones are not the same.
  return plain || text.trim();
}

/** Whether two answers are the same, apart from capitals, accents, punctuation, articles and plural or case. */
export function sameText(a: string, b: string, lang: Lang): boolean {
  if (lang === "en") return englishKey(a) === englishKey(b);
  if (lang === "cs") return plainText(a) === plainText(b);
  const [left, right] = [plainText(a).split(" "), plainText(b).split(" ")];
  return left.length === right.length && left.every((word, i) => sameCroatianWord(word, right[i] as string));
}

/** Without a leading article, and without the last "s" of words that are longer than three letters. */
const englishKey = (text: string): string =>
  plainText(text)
    .replace(/^(a|an|the) (?=\S)/, "")
    .split(" ")
    .map((word) => (word.length > 3 ? word.replace(/s$/, "") : word))
    .join(" ");

const CASE_ENDING = /^([aeiou]|[oe]m|[oe]ga?|om[eu]|i[mh]|oj|[ai]ma|[oe]v[aei])?$/;

/** The same Croatian word in another case or number, such as "patka" and "patkama". Takes the result of `plainText`. */
export function sameCroatianWord(a: string, b: string): boolean {
  if (a === b) return true;
  const shorter = Math.min(a.length, b.length);
  let stem = 0;
  while (stem < shorter && a[stem] === b[stem]) stem++;
  // Short words have too many neighbours: "luk" and "luka", but "kuca" and "kuce".
  if (shorter === 4 && a.length === b.length) return stem === 3 && /[aeiou]$/.test(a) && /[aeiou]$/.test(b);
  if (shorter < 5) return false;
  // Any stem of four letters or more will do: "patk" for "patka" and "patkama", "golubov" for "golubove" and "golubovima".
  for (; stem >= 4; stem--) if (CASE_ENDING.test(a.slice(stem)) && CASE_ENDING.test(b.slice(stem))) return true;
  return false;
}

/** The number of letters to add, remove or change to get from one word to the other. 3 stands for many. */
export function typos(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      const change = (row[j - 1] as number) + (a[i - 1] === b[j - 1] ? 0 : 1);
      next.push(Math.min(change, (row[j] as number) + 1, (next[j - 1] as number) + 1));
    }
    row = next;
  }
  return Math.min(3, row[b.length] as number);
}
