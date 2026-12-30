import type { Content } from "@gamerr/kit/content";
import type { Card } from "../sim/cards.ts";
import { RULES } from "../sim/rules.ts";
import { en } from "../text/en.ts";

export default {
  title: en.title,
  about: "Cards that a player explains in words, then in one word, then with hands and feet.",
  examples: [
    { lang: "en", text: "pirate with a cold" },
    { lang: "hr", text: "loše raspoloženje" },
  ],
  longest: { text: RULES.maxCard },
  oneOf: { lang: ["en", "hr", "cs"] },
  rules: [
    'Each language has its own cards, because everybody in the room speaks the same one. "lang" says which one it is.',
    "People can act it without a sound, and everybody knows it, children too.",
    "Small letters, unless it is a name.",
  ],
  file: () => "cards",
  id: (e) => `${e.lang} ${e.text}`,
} satisfies Content<Card>;
