import { type ByLang, LANGS, plainText, sameText, typos } from "@gamerr/kit";
import type { Content } from "@gamerr/kit/content";
import { answersIn, DOODLES } from "@gamerr/kit/doodles";
import { GROUPS } from "../sim/categories.ts";
import { en } from "../text/en.ts";

interface Entry extends ByLang<string> {
  id: string;
  category: string;
}

export default {
  title: en.title,
  about: "Things to draw, sorted by category. The outsider sees only the category and has to guess the word.",
  examples: [{ category: "farm", en: "cow", hr: "krava", cs: "kráva" }],
  longest: { en: 24, hr: 24, cs: 24 },
  oneOf: { category: GROUPS.map((g) => g.id) },
  rules: [
    `The categories are: ${GROUPS.map((g) => `${g.id} (${g.en})`).join(", ")}.`,
    "Several people draw it together, one line each. It needs a clear shape.",
    "Nobody could mix it up with another word of its category: not both cup and mug.",
    "Small letters, unless it is a name.",
  ],
  file: () => "words",
  id: (e) => e.en,
  group: (e) => e.category,
  problems: (e, all) => {
    const group = GROUPS.find((g) => g.id === e.category);
    const shared = DOODLES.filter((d) => (group?.doodles as readonly string[] | undefined)?.includes(d.id));
    return LANGS.flatMap((lang) => {
      const word = e[lang];
      if (word === undefined) return [];
      const others = [
        ...all.filter((o) => o !== e && o.category === e.category).flatMap((o) => o[lang] ?? []),
        ...shared.flatMap((d) => answersIn(d, lang)),
      ];
      const near = (other: string) =>
        sameText(other, word, lang) ||
        (other.length >= 5 && word.length >= 5 && typos(plainText(other), plainText(word)) <= 1);
      return others
        .filter(near)
        .map((other) => `"${word}" is too close to "${other}" in the category "${e.category}": leave this entry out`);
    });
  },
} satisfies Content<Entry>;
