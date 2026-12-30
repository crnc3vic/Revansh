import { LANGS } from "@gamerr/kit";
import { answersIn, DOODLES, type Doodle } from "@gamerr/kit/doodles";

/** Everything that counts as right. Each player answers in a language of their own, whatever the TV shows. */
const answersTo = (item: Doodle): string[] => LANGS.flatMap((lang) => answersIn(item, lang));

/** Pairs that are one letter apart and both easy to see in a drawing. A typo must not turn one into the other. */
const LOOKALIKES = new Set(
  (
    "mouse horse hose rose nose clown brown drown grown snack snare shake stake spoke spike beach peach boot goat coat bout lake rake cane cape cave case bend band bean bear boar stair star stare staff chain chairs crane crate plant plank plate place panel flour floor flood trail brain drain grain sheep shell sheet shelf " +
    // Croatian, without accents
    "majka maska marka vrana vrat staklo oblik tuba kljun blato tocke pile koliba kovac baka banka barba kuna"
  ).split(" "),
);

/** Lower case, without accents, articles or punctuation. Croatian "đ" is typed as "d" or "dj", and both become "d". */
export function plain(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ|dj/g, "d")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/^(a|an|the|some|my)\s+/, "");
}

const joined = (text: string) => text.replaceAll(" ", "");
/** Without the s of a plural. "Ananas" has none, and "anana" is a part of "banana". */
const single = (text: string) => (text.length > 3 && !/(ss|ananas)$/.test(text) ? text.replace(/s$/, "") : text);
const key = (text: string) => single(joined(plain(text)));

// An exact spelling takes priority over an accent-free match in another language
// (Czech kočka means cat, Croatian kocka means die).
const spelling = (text: string) => text.trim().toLowerCase().normalize("NFC");
const SPELLINGS = new Set(DOODLES.flatMap(answersTo).map(spelling));

const KNOWN = new Set([...DOODLES.flatMap(answersTo).map(key), ...LOOKALIKES]);

/** A Croatian noun without its ending, so that "kuće" and "kuću" are as good as "kuća". */
const stem = (text: string) => text.replace(/(?<=..\p{L})(ov[aei]|ev[aei]|ama|ima|om|em|[aeiou])$/u, "");

/** To which items a Croatian stem belongs. */
const STEMS = new Map<string, Set<string>>();
for (const w of DOODLES)
  for (const a of answersIn(w, "hr")) {
    const s = stem(key(a));
    STEMS.set(s, (STEMS.get(s) ?? new Set()).add(w.id));
  }

/** Whether this is another form of a Croatian answer to this item, and of no other item. */
function isForm(text: string, item: Doodle): boolean {
  const items = KNOWN.has(text) ? undefined : STEMS.get(stem(text));
  return items?.size === 1 && items.has(item.id);
}

/** Whether these words contain that one, or its plural. */
function names(text: string, word: string): boolean {
  const flat = (t: string) => ` ${plain(t).split(" ").map(single).join(" ")} `;
  return flat(text).includes(flat(word));
}

/** Whether a wrong guess would still tell everyone the answer. */
export const givesAway = (guess: string, item: Doodle): boolean =>
  answersTo(item).some((a) => names(guess, a) || (a.length > 5 && key(guess).includes(key(a)))) ||
  plain(guess)
    .split(" ")
    .some((w) => isForm(w, item));

/**
 * Whether a guess names the secret. Small typing errors in long words count, because this is not a
 * spelling test. Another word from the pack never does, in no language.
 */
export function isRight(guess: string, secret: Doodle): boolean {
  const text = plain(guess);
  const mine = key(guess);
  if (!mine) return false;
  const answers = answersTo(secret);
  const typed = spelling(guess);
  if (SPELLINGS.has(typed)) return answers.some((a) => spelling(a) === typed);
  if (answers.some((a) => key(a) === mine)) return true;
  // "Vlak smrti" is a roller coaster and not a "vlak", which is a train.
  if (KNOWN.has(mine)) return false;
  // "Tall ship" is a ship. "Mouse house" is two guesses.
  const words = text.split(" ").map(single);
  if (
    answers.some((a) => words.length === 1 + plain(a).split(" ").length && names(text, a)) &&
    !words.some((w) => KNOWN.has(w) && !answers.some((a) => names(a, w)))
  )
    return true;
  if (isForm(mine, secret)) return true;
  return answers.some((a) => {
    const answer = key(a);
    const slips = answer.length >= 8 ? 2 : answer.length >= 5 ? 1 : 0;
    return slips > 0 && mine[0] === answer[0] && distance(mine, answer) <= slips;
  });
}

/** Steps between two words, where a step adds, drops, changes or swaps letters. */
export function distance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let before: number[] = [];
  let last = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min((last[j] as number) + 1, (row[j - 1] as number) + 1, (last[j - 1] as number) + same);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        best = Math.min(best, (before[j - 2] as number) + 1);
      row.push(best);
    }
    before = last;
    last = row;
  }
  return last[b.length] as number;
}
