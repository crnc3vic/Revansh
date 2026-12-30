import { isRude } from "@gamerr/kit";
import type { Content } from "@gamerr/kit/content";
import { RULES } from "../sim/rules.ts";
import { EASY, easyTraps, isSolvable, table } from "../sim/solve.ts";
import { type Category, hasGoodLetters, isWord, WORD_LANGS } from "../sim/words.ts";
import { en } from "../text/en.ts";

/** The spec of the game asks for so many. */
const LEAST = 150;
const SEATS = EASY.en.map((_, seat) => seat);

export default {
  title: en.title,
  about:
    "Categories with words that fit, in English, Croatian and Czech. The words decide whether a round can be solved, and bots play them.",
  examples: [
    {
      family: true,
      en: "Things in a kitchen",
      hr: "Stvari u kuhinji",
      cs: "Co je v kuchyni",
      words: { en: ["pan", "spoon", "kettle"], hr: ["nož", "žlica", "lonac"], cs: ["nůž", "lžíce", "hrnec"] },
    },
  ],
  anyLength: ["en", "hr", "cs"],
  longest: { en: 36, hr: 36, cs: 36 },
  rules: [
    `At least ${LEAST} words in each language, of ${RULES.minLetters} to ${RULES.maxLetters} small letters. English ones have only A to Z, Croatian and Czech words include their own diacritics.`,
    "Choose the words of each language on their own. They are no translations of each other.",
    "Nobody should want to argue about a word. Short, long and odd ones together, so that every trap leaves some.",
    "A category is wide enough that everybody thinks of ten words at once.",
    "Give it a short id of small letters by hand after adding it, such as `kitchen`.",
  ],
  file: () => "categories",
  id: (e) => e.en,
  problems: (e, all) =>
    WORD_LANGS.flatMap((lang) => {
      const words = e.words[lang];
      const problems = [
        // Czech category entries extend the dictionary when added.
        ...words.flatMap((w) => {
          if (lang === "cs")
            return hasGoodLetters(w, lang) && w.length >= RULES.minLetters && w.length <= RULES.maxLetters
              ? []
              : [`"${w}" needs ${RULES.minLetters} to ${RULES.maxLetters} Czech letters`];
          return isWord(w, lang) ? [] : [`"${w}" is not in the word list: run tools/words.ts, or drop it`];
        }),
        ...words.filter((w) => isRude(w)).map((w) => `"${w}" is rude`),
      ];
      // The guide shows an example with three words.
      if (all.length > 1) {
        if (words.length < LEAST) problems.push(`"words.${lang}" needs at least ${LEAST} and has ${words.length}`);
        const traps = easyTraps({ s: 1 }, lang, SEATS);
        if (!isSolvable(table(words, lang), traps, SEATS))
          problems.push(`too few words of "words.${lang}" are clean for the easiest traps`);
      }
      return problems;
    }),
} satisfies Content<Category>;
