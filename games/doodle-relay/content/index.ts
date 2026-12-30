import { LANGS } from "@gamerr/kit";
import type { Content } from "@gamerr/kit/content";
import { DOODLES, wordIn } from "@gamerr/kit/doodles";
import { RULES } from "../sim/rules.ts";
import { en } from "../text/en.ts";

interface Entry {
  id: string;
  en: string;
  hr: string;
  cs: string;
}

export default {
  title: en.title,
  about: "Words and short phrases that a player draws and the next one guesses.",
  examples: [{ en: "rooster", hr: "pijetao", cs: "kohout" }],
  longest: { en: RULES.maxLength, hr: RULES.maxLength, cs: RULES.maxLength },
  rules: [
    "People can draw it in a minute without letters or numbers.",
    "Small letters, unless it is a name.",
    "It is not in the list of shared doodles, which this game uses too.",
  ],
  file: () => "words",
  id: (e) => e.en,
  problems: (e) =>
    LANGS.filter((lang) => DOODLES.some((d) => wordIn(d, lang) === e[lang])).map(
      (lang) => `"${e[lang]}" is already one of the shared doodles: leave this entry out`,
    ),
} satisfies Content<Entry>;
