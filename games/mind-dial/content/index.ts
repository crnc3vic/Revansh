import type { Content } from "@gamerr/kit/content";
import type { Pair } from "../sim/pairs.ts";
import { en } from "../text/en.ts";

export default {
  title: en.title,
  about: "Pairs of opposites. One player gives a clue for a place between them, and the others look for it.",
  examples: [
    {
      lang: "en",
      ends: ["Cold food", "Hot food"],
      at: ["ice cream", "yoghurt", "cheese sandwich", "pancakes", "fresh soup"],
    },
    { lang: "hr", ends: ["Tiho", "Glasno"], at: ["snijeg koji pada", "knjižnica", "kafić", "usisavač", "raketa"] },
  ],
  longest: { ends: 34, at: 40 },
  oneOf: { lang: ["en", "hr", "cs"] },
  rules: [
    'Each language has its own pairs, because players write their clues in one language. "lang" says which one it is.',
    '"ends" are the two opposites. Many things must fit between them, and people may argue about where.',
    '"at" holds five things in order: the first is nearly at the left end, the third in the middle, the last nearly at the right end.',
    "None of the five uses a word from the ends or a digit.",
  ],
  file: () => "pairs",
  id: (e) => `${e.lang} ${e.ends.join(" ")}`,
  problems: (e) =>
    e.at
      .filter((clue) => /\d/.test(clue))
      .map((clue) => `"${clue}" must have no digits, because clues cannot have any`),
} satisfies Content<Pair>;
