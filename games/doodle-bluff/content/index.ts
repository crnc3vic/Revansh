import { type ByLang, eachLang, LANGS } from "@gamerr/kit";
import type { Content } from "@gamerr/kit/content";
import { drawingOf, PARTS } from "../sim/parts.ts";
import type { Words } from "../sim/prompts.ts";
import { RULES } from "../sim/rules.ts";
import { saysTruth, tidy } from "../sim/titles.ts";
import { en } from "../text/en.ts";

interface Entry extends ByLang<Words> {
  id: string;
  doodle: string;
}

/** What is wrong with a drawing. */
function drawing(doodle: string): string[] {
  const wrong = doodle
    .split("; ")
    .filter((item) => !/^\S+ \d+,\d+,\d+$/.test(item) || !PARTS[item.split(" ")[0] ?? ""]);
  if (wrong.length > 0)
    return wrong.map((item) => `"${item}" in "doodle" must be a part from the list, then x,y,size: snail 36,58,62`);
  const lines = drawingOf(doodle);
  return [
    ...(lines.length < 4 ? ['"doodle" is too simple: add another part'] : []),
    ...(lines.flat().some((v) => v < -0.02 || v > 1.02)
      ? ['"doodle" leaves the page: move a part to the middle or make it smaller']
      : []),
  ];
}

export default {
  title: en.title,
  about: "Secrets that one player draws while the others invent false titles for the drawing.",
  examples: [
    {
      doodle: "snail 36,58,62; clock 80,24,34",
      en: {
        text: "snail late for work",
        lies: [
          "time flies",
          "slow internet",
          "race against the clock",
          "my Monday morning",
          "fast food",
          "still in the queue",
          "pizza delivery",
        ],
      },
      cs: {
        text: "šnek jde pozdě do práce",
        lies: [
          "čas letí",
          "pomalý internet",
          "závod s časem",
          "pondělní ráno",
          "rychlé občerstvení",
          "stále ve frontě",
          "rozvoz pizzy",
        ],
      },
      hr: {
        text: "puž kasni na posao",
        lies: [
          "vrijeme leti",
          "spor internet",
          "utrka s vremenom",
          "ponedjeljak ujutro",
          "red na šalteru",
          "dostava pizze",
          "hrana za van",
        ],
      },
    },
  ],
  longest: { text: RULES.maxLength, lies: RULES.maxLength },
  rules: [
    "The secret is easy to draw and odd enough to laugh about: something that does what it never does.",
    "The lies fit the same drawing, but say something else than the secret. They need not be translations of each other.",
    "No full stop at the end, no quotes, and no a, an or the in front.",
    '"doodle" is how a bot draws it: two or more parts, each with its middle and its size on a page of 100 by 100.',
    `The parts are: ${Object.keys(PARTS).join(", ")}.`,
  ],
  file: () => "secrets",
  id: (e) => e.en.text,
  problems: (e) => [
    ...LANGS.flatMap((lang) => {
      const words = e[lang];
      if (!words) return [];
      const { text, lies } = words;
      return [
        ...[text, ...lies]
          .filter((title) => tidy(title, lang) !== title.toUpperCase())
          .map((title) => `"${title}" in "${lang}" must have no quotes, no article in front and no mark at the end`),
        ...lies
          .filter((lie) => saysTruth(tidy(lie, lang), { ...e, words: eachLang(e, (w) => w) }))
          .map((lie) => `the lie "${lie}" in "${lang}" says the same as the secret: write another lie`),
      ];
    }),
    ...drawing(e.doodle),
  ],
} satisfies Content<Entry>;
