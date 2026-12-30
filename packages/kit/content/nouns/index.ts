import type { Content } from "../../src/content.ts";
import { isRelated, stems } from "../../src/index.ts";
import type { Lang } from "../../src/language.ts";
import type { Noun } from "../../src/nouns.ts";

type Entry = Noun & { lang: Lang };

export default {
  title: "Shared nouns",
  about: "Everyday things with clues, for the games about words, such as Signal Words.",
  examples: [
    { lang: "en", word: "river", clues: ["water", "flow", "bank", "bridge", "fish"], kinds: ["nature"] },
    { lang: "hr", word: "rijeka", clues: ["voda", "teče", "most", "riba", "Neretva"], kinds: ["priroda"] },
  ],
  anyLength: ["kinds"],
  longest: { word: 13 },
  oneOf: { lang: ["en", "hr", "cs"] },
  rules: [
    'Each language has its own list, because clues do not survive a translation. "lang" says which one it is.',
    "The word is one single word in small letters. A child can picture it.",
    "Five clues, the best one first. Each is one single word, and none is a form or a part of the word.",
    "Up to two kinds: the family that it belongs to. Use kinds that are already in the list, or leave it empty.",
  ],
  file: (e) => e.lang,
  id: (e) => `${e.lang}-${e.word}`,
  problems: (e) => {
    const around = [...e.clues, ...e.kinds];
    return [
      ...(/^\p{Ll}{2,13}$/u.test(e.word) ? [] : [`"${e.word}" must be one single word in small letters`]),
      ...around.filter((w) => !/^\p{L}{2,}$/u.test(w)).map((w) => `"${w}" must be one single word`),
      ...around
        .filter((w) => isRelated(w, e.word, e.lang))
        .map((w) => `"${w}" gives "${e.word}" away, because the words are related: use another one`),
      ...(new Set(e.clues.map((c) => stems(c, e.lang)[0])).size < e.clues.length
        ? ["two clues are forms of the same word: replace one"]
        : []),
      ...(e.kinds.length > 2 ? ['"kinds" has at most two words'] : []),
    ];
  },
} satisfies Content<Entry>;
