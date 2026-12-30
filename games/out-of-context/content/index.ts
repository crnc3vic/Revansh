import { isRude, LANGS, plainText } from "@gamerr/kit";
import type { Content } from "@gamerr/kit/content";
import type { Entry } from "../sim/cards.ts";
import { copies, tidy } from "../sim/text.ts";
import { en } from "../text/en.ts";

export default {
  title: en.title,
  about:
    "Cards with three questions that one short answer could fit. A player secretly gets one of them, and the others guess which one it was.",
  examples: [
    {
      en: {
        questions: ["What is under your bed?", "What would you save from a fire?", "What do you never lend to anyone?"],
        ready: ["An old box of cables", "My favourite blanket", "Socks, mostly"],
      },
      hr: {
        questions: ["Što se skriva pod tvojim krevetom?", "Što spašavaš iz požara?", "Što nikad nikome ne posuđuješ?"],
        ready: ["Stara kutija s kabelima", "Najdraža dekica", "Uglavnom čarape"],
      },
      cs: {
        questions: ["Co se skrývá pod tvojí postelí?", "Co zachraňuješ z požáru?", "Co nikdy nikomu nepůjčuješ?"],
        ready: ["Stará krabice s kabely", "Oblíbená deka", "Hlavně ponožky"],
      },
    },
  ],
  longest: { questions: 48, ready: 28 },
  rules: [
    "The three questions are different, but one short answer could fit all of them. Try it: if you cannot think of one, write another card.",
    "Start all three questions in the same way, such as with What, Where or How. Otherwise the grammar of an answer gives the question away.",
    "Ask about daily life, habits and silly situations. Never about looks, origin, faith, politics or sex.",
    "The first ready answer belongs to the first question, the second to the second, and the third to the third. Each of them must also fit at least one other question of the card.",
    "A ready answer starts with a capital letter and has no full stop at the end. It never repeats three words of its question.",
    "Speak to one player, and never guess whether that is a man or a woman. In Croatian and Czech use the present tense or a noun, not the past tense.",
    "The languages follow each other in the same order. Rewrite a joke when it does not survive the translation.",
  ],
  file: () => "cards",
  id: () => "card-#",
  problems: (e, all) =>
    LANGS.flatMap((lang) => {
      const words = e[lang];
      if (!words) return [];
      const { questions, ready } = words;
      return [
        ...questions.filter((q) => !q.endsWith("?")).map((q) => `"${q}" in "${lang}" needs a question mark at the end`),
        ...questions
          .filter((q) => all.some((o) => o !== e && o[lang]?.questions.some((p) => plainText(p) === plainText(q))))
          .map((q) => `"${q}" in "${lang}" is already on another card: ask something else`),
        ...ready.flatMap((answer, i) => {
          const shown = tidy(answer, lang);
          return [
            ...(shown === answer ? [] : [`"${answer}" would be shown as "${shown}": write it like that`]),
            ...(isRude(answer) ? [`"${answer}" in "${lang}" is rude`] : []),
            ...(copies(answer, questions[i] as string)
              ? [`"${answer}" in "${lang}" repeats its own question: use other words`]
              : []),
          ];
        }),
      ];
    }),
} satisfies Content<Entry>;
