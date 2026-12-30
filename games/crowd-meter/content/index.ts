import { LANGS } from "@gamerr/kit";
import type { Content } from "@gamerr/kit/content";
import type { Question } from "../sim/questions.ts";
import { en } from "../text/en.ts";

export default {
  title: en.title,
  about: "Questions about what people do or think, with a percentage from a real survey as the answer.",
  examples: [
    {
      topic: "food",
      percent: 60,
      by: "YouGov",
      source: "https://yougov.com/en-us/articles/53202-accounting-for-taste-12-food-fights-that-split-americans",
      sampleSize: 1126,
      surveyDate: "2025-10",
      family: true,
      en: "What percent of Americans say that chili is a stew?",
      hr: "Koliko posto Amerikanaca kaže da je chili varivo?",
      cs: "Kolik procent Američanů považuje chilli za dušené maso?",
    },
  ],
  longest: { en: 98, hr: 98, cs: 98 },
  oneOf: {
    topic: [
      "bathroom",
      "books",
      "brave",
      "feelings",
      "food",
      "gifts",
      "habits",
      "looks",
      "luck",
      "mysteries",
      "old",
      "pets",
      "phones",
      "sleep",
      "sport",
    ],
  },
  rules: [
    "Only real surveys. Copy the number from the page of the survey and never estimate one.",
    '"percent" is a whole number from 1 to 99. "by" is who asked, and "sampleSize" is how many people answered, at least 1000.',
    '"surveyDate" is when people were asked, as a year or a year and a month: "2025" or "2025-10".',
    "The question says who was asked, such as Americans or people in Croatia.",
    '"family" is false when the question is not for children. No politics, no religion, no illness.',
  ],
  file: () => "surveys",
  id: (e) => `${e.topic} ${e.percent}`,
  problems: (e) => [
    ...(Number.isInteger(e.percent) && e.percent >= 1 && e.percent <= 99
      ? []
      : ['"percent" must be a whole number from 1 to 99']),
    ...(Number.isInteger(e.sampleSize) && e.sampleSize >= 1000
      ? []
      : ['"sampleSize" must be the number of people who answered, at least 1000']),
    ...(/^20\d\d(-(0[1-9]|1[0-2]))?$/.test(e.surveyDate)
      ? []
      : ['"surveyDate" must be a year or a year and a month: 2025-10']),
    ...LANGS.filter((lang) => new RegExp(`(?<!\\d)${e.percent}(?!\\d)`).test(e[lang] ?? "")).map(
      (lang) => `"${lang}" gives the number away: "${e[lang]}"`,
    ),
    ...LANGS.filter((lang) => e[lang]?.endsWith("?") === false).map(
      (lang) => `"${lang}" must end with a question mark: "${e[lang]}"`,
    ),
  ],
} satisfies Content<Question>;
