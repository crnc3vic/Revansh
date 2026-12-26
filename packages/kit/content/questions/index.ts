import type { Content } from "../../src/content.ts";
import { plainText } from "../../src/index.ts";
import type { Item } from "../../src/questions.ts";

const PREFIX = {
  geography: "geo",
  nature: "nat",
  science: "sci",
  history: "his",
  food: "foo",
  sport: "spo",
  film: "fil",
  music: "mus",
  arts: "art",
};

export default {
  title: "Quiz questions",
  about: "Questions with one right and three wrong answers, for Buzzkill and Last Guest.",
  examples: [
    {
      topic: "geography",
      level: 1,
      source: "https://en.wikipedia.org/wiki/Flag_of_Nepal",
      en: {
        text: "Which country has the only national flag that is not a rectangle?",
        right: "Nepal",
        wrong: ["Bhutan", "Sri Lanka", "Qatar"],
      },
      cs: {
        text: "Který stát má jako jediný na světě vlajku, která není obdélníková?",
        right: "Nepál",
        wrong: ["Bhútán", "Srí Lanka", "Katar"],
      },
      hr: {
        text: "Koja jedina država ima zastavu koja nije pravokutna?",
        right: "Nepal",
        wrong: ["Butan", "Šri Lanka", "Katar"],
      },
    },
    {
      topic: "geography",
      level: 1,
      series: "capital",
      source: "https://en.wikipedia.org/wiki/Croatia",
      en: { text: "What is the capital of Croatia?", right: "Zagreb", wrong: ["Ljubljana", "Sarajevo", "Belgrade"] },
      hr: {
        text: "Koji je glavni grad države Hrvatska?",
        right: "Zagreb",
        wrong: ["Ljubljana", "Sarajevo", "Beograd"],
      },
    },
  ],
  optional: ["series", "cs"],
  longest: { text: 90, right: 30, wrong: 30 },
  oneOf: { topic: Object.keys(PREFIX), level: [1, 2, 3] },
  levels: [
    [0.25, 0.42],
    [0.25, 0.42],
    [0.25, 0.42],
  ],
  rules: [
    'Leave "series" out. It is for many questions of one kind that were made from data, such as all capitals.',
    "Level 1: most people in the room know it. Level 3: perhaps one person knows it.",
    "Wrong answers are certainly wrong, but sound possible. They are about as long as the right one.",
    "The wrong answers stand in the same order in every language, because the phone and the TV can differ in language.",
    "The game shuffles the answers. Never write the right one among the wrong ones.",
  ],
  file: (e) => e.topic,
  id: (e) => `${PREFIX[e.topic]}-#`,
  problems: (e) =>
    ([e.en, e.hr, e.cs] as const).flatMap((words) =>
      words
        ? [
            ...(words.text.endsWith("?") ? [] : [`"text" must end with a question mark: "${words.text}"`]),
            ...(words.wrong.some((wrong) => plainText(wrong) === plainText(words.right))
              ? [`the right answer "${words.right}" is also one of the wrong ones: replace it there`]
              : []),
          ]
        : [],
    ),
} satisfies Content<Item>;
