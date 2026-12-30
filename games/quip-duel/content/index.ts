import { type Lang, sameText } from "@gamerr/kit";
import type { Content } from "@gamerr/kit/content";
import type { Prompt, SetPrompt } from "../sim/prompts.ts";
import { RULES } from "../sim/rules.ts";
import { tidy } from "../sim/text.ts";
import { en } from "../text/en.ts";

type Entry = { lang: Lang } & ((Prompt & { kind: "one" }) | (SetPrompt & { kind: "three" }));

export default {
  title: en.title,
  about: "Prompts that two or more players answer with something funny. Each has ready answers for bots.",
  examples: [
    {
      kind: "one",
      lang: "en",
      text: "The worst thing to shout in a quiet library",
      ready: ["Bingo!", "I found the good part!"],
    },
    {
      kind: "three",
      lang: "hr",
      text: "Tri loša imena za trojke",
      ready: [
        ["Jedan", "Dva", "Rezerva"],
        ["Sol", "Papar", "Kevin"],
        ["Ups", "Opet", "Dosta"],
      ],
    },
  ],
  anyLength: ["ready"],
  longest: { text: 80 },
  oneOf: { kind: ["one", "three"], lang: ["en", "hr", "cs"] },
  rules: [
    'Each language has its own prompts, because a joke does not survive a translation. "lang" says which one it is.',
    '"one" asks for one answer and needs two ready answers. "three" asks for three short things and needs two or three ready sets of three, with at least five different lines.',
    `A ready answer has at most ${RULES.maxLength} characters in "one" and ${RULES.maxLine} in "three". It starts with a capital letter.`,
    "The text can hold {name} once. The game puts a player there who does not answer this prompt.",
    "The prompt leaves room for many jokes. It is not a joke itself.",
  ],
  file: (e) => e.kind,
  id: (e) => (e.kind === "one" ? `${e.lang}-p#` : `${e.lang}-s#`),
  problems: (e) => {
    const longest = e.kind === "one" ? RULES.maxLength : RULES.maxLine;
    const lines = e.ready.flat();
    return [
      ...(e.kind === "one" && e.ready.length !== 2 ? ['"ready" needs exactly two answers'] : []),
      ...(e.kind === "one" && e.ready[1] && sameText(e.ready[0] as string, e.ready[1], e.lang)
        ? ['"ready" has the same answer twice']
        : []),
      ...(e.kind === "three" &&
      (e.ready.length < 2 || e.ready.length > 3 || e.ready.some((set) => set.length !== RULES.setLines))
        ? ['"ready" needs two or three sets of three lines']
        : []),
      // Five different lines make ten sets, enough for eight players.
      ...(e.kind === "three" && new Set(lines).size < 5 ? ['"ready" needs at least five different lines'] : []),
      ...lines.flatMap((line) => {
        if ([...line].length > longest)
          return [`"${line}" is too long: ${[...line].length} characters, at most ${longest}`];
        const shown = tidy(line, longest, e.lang);
        return shown === line ? [] : [`"${line}" would be shown as "${shown}": write it like that`];
      }),
      ...(e.text.split("{name}").length > 2 ? ['"text" can hold {name} only once'] : []),
    ];
  },
} satisfies Content<Entry>;
