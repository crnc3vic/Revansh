import type { Content } from "@gamerr/kit/content";
import type { Question } from "../sim/questions.ts";
import { RULES } from "../sim/rules.ts";
import { en } from "../text/en.ts";

export default {
  title: en.title,
  about: "Questions about the people in the room. Everybody votes for the player who fits best.",
  examples: [
    {
      en: "Who would talk to a plant and expect an answer?",
      hr: "Tko bi razgovarao s biljkom i čekao odgovor?",
      cs: "Kdo by si povídal s kytkou a čekal odpověď?",
    },
  ],
  longest: { en: RULES.maxLength, hr: RULES.maxLength, cs: RULES.maxLength },
  rules: [
    'It begins with "Who" in English, "Tko" in Croatian and "Kdo" in Czech. After "tko" and "kdo" the verb is masculine for everybody, so nobody\'s gender is guessed.',
    "Friends, families and colleagues must all be able to answer it, also people who met today.",
    "It teases, and it never hurts: nothing about bodies, money, love lives, faith, politics, illness or how clever somebody is.",
    "Whoever gets the most votes should be able to laugh about it.",
    "Several people in a room could be the answer. A question about age, size or a job has only one.",
  ],
  file: () => "questions",
  id: () => "q#",
  problems: (e) => [
    ...(/^Who\b.*\?$/.test(e.en) ? [] : ['"en" must begin with "Who" and end with a question mark']),
    ...(e.hr === undefined || /^Tko .*\?$/.test(e.hr)
      ? []
      : ['"hr" must begin with "Tko" and end with a question mark']),
    ...(e.cs === undefined || /^Kdo .*\?$/.test(e.cs)
      ? []
      : ['"cs" must begin with "Kdo" and end with a question mark']),
  ],
} satisfies Content<Question>;
