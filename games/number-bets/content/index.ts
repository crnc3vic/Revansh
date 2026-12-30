import { LANGS } from "@gamerr/kit";
import type { Content } from "@gamerr/kit/content";
import type { Question } from "../sim/questions.ts";
import { RULES } from "../sim/rules.ts";
import { en } from "../text/en.ts";

export default {
  title: en.title,
  about: "Questions with a number as the answer. Players guess it, then bet on the best guess.",
  examples: [
    {
      topic: "history",
      answer: 269,
      unit: "m",
      source: "https://en.wikipedia.org/wiki/Titanic",
      family: true,
      en: "How many metres long was the Titanic?",
      hr: "Koliko je metara bio dug Titanic?",
      cs: "Kolik metrů měřil Titanic na délku?",
    },
    {
      topic: "history",
      answer: 1912,
      year: true,
      source: "https://en.wikipedia.org/wiki/Titanic",
      family: true,
      en: "In which year did the Titanic sink?",
      hr: "Koje je godine potonuo Titanic?",
      cs: "Ve kterém roce se potopil Titanic?",
    },
  ],
  optional: ["unit", "year"],
  longest: { en: 96, hr: 96, cs: 96 },
  oneOf: {
    topic: [
      "animals",
      "art",
      "body",
      "books",
      "croatia",
      "games",
      "geography",
      "history",
      "inventions",
      "music",
      "places",
      "science",
      "screen",
      "space",
      "sport",
    ],
  },
  rules: [
    "Nobody knows the exact number, but everybody has an idea of it.",
    "The number does not change over time, or the question names the year in which it was true.",
    '"unit" is a sign that is the same in every language, such as m, km or kg. Leave it out for a plain count.',
    'For a year, write "year": true and no "unit". Leave "year" out for everything else.',
    '"family" is false when the question is not for children.',
    "The question names the unit too, and never gives the number away.",
  ],
  file: () => "numbers",
  id: (e) => `${e.source.split("/").at(-1)} ${e.answer}`,
  problems: (e) => [
    ...(Number.isSafeInteger(e.answer) && e.answer > 0 && String(e.answer).length <= RULES.digits
      ? []
      : [`"answer" must be a whole number above 0 with at most ${RULES.digits} digits`]),
    ...(e.year === false || (e.year && e.unit)
      ? ['"year" is only there for a year, as true, and then without "unit"']
      : []),
    ...LANGS.flatMap((lang) => {
      const text = e[lang];
      if (text === undefined) return [];
      return [
        ...(/[?.]$/.test(text) ? [] : [`"${lang}" must end with a question mark: "${text}"`]),
        ...(new RegExp(`(?<!\\d)${e.answer}(?!\\d)`).test(text.replace(/[.,\s]/g, ""))
          ? [`"${lang}" gives the number away: "${text}"`]
          : []),
      ];
    }),
  ],
} satisfies Content<Question>;
