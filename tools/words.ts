/**
 * Makes the word lists of Loophole: `node tools/words.ts <folder of SCOWL 2020.12.07> <folder of hr_HR>`.
 *
 * English is SCOWL from http://wordlist.aspell.net: its words up to size 70 in every spelling, without names,
 * abbreviations and slurs. Croatian is the spelling dictionary of LibreOffice, from the folder `hr_HR` of
 * https://github.com/LibreOffice/dictionaries: every form of its words, without names and vulgar words. Both also
 * hold the words of our own categories.
 */
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import categories from "../games/word-traps/content/categories.json" with { type: "json" };

const [scowl, hunspell] = process.argv.slice(2);
if (!scowl || !hunspell) throw new Error("Name the folder of SCOWL and the folder of hr_HR");
const to = join(import.meta.dirname, "../games/word-traps/words");

function english(from: string): string[] {
  const read = (file: string) => {
    try {
      return readFileSync(join(from, file), "latin1").split(/\s+/);
    } catch {
      // Not every spelling has every size.
      return [];
    }
  };
  const spellings = ["english", "american", "british", "british_z", "canadian", "australian"];
  const sizes = [10, 20, 35, 40, 50, 55, 60, 70];
  const slurs = new Set(["offensive.1", "offensive.2"].flatMap((file) => read(`misc/${file}`)));
  return spellings
    .flatMap((spelling) => sizes.flatMap((size) => read(`final/${spelling}-words.${size}`)))
    .map((word) => word.normalize("NFKD").replace(/\p{M}/gu, ""))
    .filter((word) => /^[a-z]{3,15}$/.test(word) && !slurs.has(word) && !slurs.has(word.replace(/s$/, "")));
}

/** Each word of the dictionary names a set of flags, and each flag stands for endings that make the other forms. */
function croatian(from: string): string[] {
  const lines = (file: string) =>
    readFileSync(join(from, file), "utf8")
      .split("\n")
      .map((line) => line.trim().split(/\s+/));
  const sets: string[][] = [];
  const endings = new Map<string, { cut: string; add: string; when: RegExp }[]>();
  for (const [kind, flag = "", cut = "", add = "", when] of lines("hr_HR.aff")) {
    // The first line of the sets only counts them.
    if (kind === "AF" && !/^\d+$/.test(flag)) sets.push(flag.match(/../g) ?? []);
    if (kind !== "SFX" || when === undefined) continue;
    const list = endings.get(flag) ?? [];
    list.push({ cut: cut.replace(/^0$/, ""), add: add.replace(/\/.*|^0$/, ""), when: new RegExp(`${when}$`) });
    endings.set(flag, list);
  }
  const forms: string[] = [];
  for (const [entry = ""] of lines("hr_HR.dic").slice(1)) {
    const [word = "", set] = entry.split("/");
    const flags = sets[Number(set) - 1] ?? [];
    // ZP marks words that a spelling checker must not suggest.
    if (word !== word.toLowerCase() || flags.includes("ZP")) continue;
    forms.push(word);
    for (const { cut, add, when } of flags.flatMap((flag) => endings.get(flag) ?? []))
      if (word.endsWith(cut) && when.test(word)) forms.push(word.slice(0, word.length - cut.length) + add);
  }
  return forms.filter((word) => /^[a-zčćđšž]{3,15}$/.test(word));
}

/** By the first four letters, so that a TV looks through few words. Then each word as a capital, how many letters it shares with the one before, and the rest. */
function save(lang: "en" | "hr", found: string[], least: number): void {
  const words = [...new Set([...found, ...categories.flatMap((c) => c.words[lang])])].sort();
  if (words.length < least) throw new Error(`Only ${words.length} words in ${lang}: is this the right folder?`);
  const packed: Record<string, string> = {};
  let last = "";
  for (const word of words) {
    const start = word.slice(0, 4);
    if (packed[start] === undefined) last = start;
    let same = start.length;
    while (word[same] !== undefined && word[same] === last[same]) same++;
    packed[start] = `${packed[start] ?? ""}${String.fromCharCode(65 + same)}${word.slice(same)}`;
    last = word;
  }
  writeFileSync(join(to, `${lang}.json`), `${JSON.stringify(packed, null, 2)}\n`);
  console.log(`${words.length} words in ${lang}`);
}

save("en", english(scowl), 100_000);
save("hr", croatian(hunspell), 900_000);
copyFileSync(join(scowl, "Copyright"), join(to, "COPYRIGHT-en.txt"));
