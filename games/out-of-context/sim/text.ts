import { cleanText, type Lang, plainText } from "@gamerr/kit";
import { RULES } from "./rules.ts";

/** What the TV shows of an answer. It stands in quotation marks there, so it brings none of its own. */
export function tidy(raw: string, lang: Lang): string {
  // Letters without a picture would make an empty card.
  const text = cleanText(raw.replace(/[\p{Default_Ignorable_Code_Point}\u2800]/gu, ""), RULES.maxLength)
    .replace(/^["“”„‘’\s]+|["“”„‘’\s]+$/gu, "")
    .replace(/(?<!\.)\.$/, "");
  const [first = "", ...rest] = [...text];
  // A small first letter would tell who types on which phone.
  const capital = first.toLocaleUpperCase(lang);
  return capital.length === 1 ? capital + rest.join("") : text;
}

/** Whether an answer gives its question away by repeating it. */
export function copies(answer: string, question: string): boolean {
  const asked = new Set(plainText(question).split(" "));
  return (
    new Set(
      plainText(answer)
        .split(" ")
        .filter((word) => asked.has(word)),
    ).size >= RULES.copied
  );
}
