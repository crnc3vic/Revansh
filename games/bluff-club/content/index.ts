import { LANGS } from "@gamerr/kit";
import type { Content } from "@gamerr/kit/content";
import type { Entry } from "../sim/facts.ts";
import { RULES } from "../sim/rules.ts";
import { isTruth, tidy } from "../sim/text.ts";
import { en } from "../text/en.ts";

export default {
  title: en.title,
  about: "Strange but true facts with a gap. Players fill the gap with lies, and look for the truth among them.",
  examples: [
    {
      topic: "animals",
      level: 2,
      source: "https://en.wikipedia.org/wiki/Boxer_crab",
      en: {
        text: "The tiny boxer crab carries ____ in its claws to defend itself.",
        right: "sea anemones",
        also: ["sea anemone", "anemones", "anemone"],
        lies: [
          "sharp pebbles",
          "empty shells",
          "sea urchins",
          "fish bones",
          "shark teeth",
          "baby jellyfish",
          "smaller crabs",
          "stolen fish hooks",
        ],
      },
      cs: {
        text: "Drobný krab boxer se brání tím, že v klepetech drží ____.",
        right: "sasanky",
        also: ["mořské sasanky", "sasanka"],
        lies: [
          "ostré kamínky",
          "prázdné mušle",
          "mořské ježky",
          "rybí kosti",
          "žraločí zuby",
          "malé medúzy",
          "menší kraby",
          "rybářské háčky",
        ],
      },
      hr: {
        text: "Sićušni rak boksač brani se tako da u kliještima drži ____.",
        right: "morske vlasulje",
        also: ["vlasulje", "vlasulja", "moruzgve", "anemone"],
        lies: [
          "oštre kamenčiće",
          "prazne školjke",
          "morske ježeve",
          "riblje kosti",
          "zube morskog psa",
          "mlade meduze",
          "manje rakove",
          "ukradene udice",
        ],
      },
    },
  ],
  optional: ["cs"],
  anyLength: ["also"],
  longest: { text: 90, right: RULES.maxLength, lies: RULES.maxLength },
  oneOf: {
    topic: ["animals", "culture", "food", "history", "inventions", "places", "sport", "words"],
    level: [1, 2, 3],
  },
  levels: [
    [0.1, 1],
    [0.3, 1],
    [0.15, 1],
  ],
  rules: [
    "Level 1: many people have heard it. Level 3: perhaps one person in the room has.",
    "The answers are words. A number alone is not allowed.",
    "The fact is so strange that a lie sounds just as likely. Nobody should know it from school.",
    "Every answer, true or false, must fit into the gap without changing the sentence. In Croatian that means the right case.",
    "The lies are certainly false. None of them may mean the same as the truth.",
    '"also" holds other words for the truth, such as the singular or another name. Leave the list empty when there are none.',
  ],
  file: () => "facts",
  id: (e) => `${e.topic}-#`,
  problems: (e) =>
    LANGS.flatMap((lang) => {
      const words = e[lang];
      if (!words) return [];
      const fact = { ...e, ...words, lang };
      return [
        ...(words.text.split("____").length === 2
          ? []
          : [`"${lang}.text" needs exactly one gap of four underscores: ____`]),
        ...[words.right, ...words.lies]
          .filter((text) => !/\p{L}/u.test(text))
          .map((text) => `"${text}" in "${lang}" is not a word: answers cannot be numbers alone`),
        ...words.lies
          .filter((lie) => isTruth(tidy(lie, fact), fact))
          .map((lie) => `the lie "${lie}" in "${lang}" is too close to the truth "${words.right}": write another lie`),
      ];
    }),
} satisfies Content<Entry>;
