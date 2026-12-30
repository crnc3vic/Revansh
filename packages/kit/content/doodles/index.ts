import type { Content } from "../../src/content.ts";
import { type Lang, readDoodle } from "../../src/index.ts";

type Words = { word: string; also?: string[] };
type Entry = { id: string; level: number; doodle: string } & Record<Lang, Words>;

export default {
  title: "Shared doodles",
  about: "Things that people and bots draw, for all drawing games. Each needs a drawing made of simple shapes.",
  examples: [
    {
      level: 1,
      doodle:
        "L 20,46 20,90 80,90 80,46;L 12,48 50,14 88,48 12,48;L 42,90 42,64 58,64 58,90;L 26,56 36,56 36,68 26,68 26,56",
      en: { word: "house", also: ["home"] },
      cs: { word: "dům", also: ["domek", "domeček", "barák"] },
      hr: { word: "kuća", also: ["kućica", "dom", "kućerak"] },
    },
  ],
  optional: ["also"],
  anyLength: ["also"],
  longest: { also: 24 },
  oneOf: { level: [1, 2, 3] },
  rules: [
    "This list needs a drawing, which is hard to get right. For words without a drawing, use Doodle Relay or The Outsider.",
    "The page is 100 by 100, with 0,0 at the top left. Shapes are separated by semicolons.",
    "L is a straight line through points, S a smooth line, C a closed smooth line, P a dot, O an ellipse as x,y,radius or x,y,radius,radius.",
    '"also" holds other words that count as right. Level 1 is easy to draw, 3 is hard.',
    "Small letters. English has at most two words and 14 characters, Croatian and Czech 18 characters.",
    "Look at the drawing before you send it: play Bad Sketch with bots, or draw it as an image.",
  ],
  file: () => "doodles",
  id: (e) => e.en.word,
  problems: (e) => {
    const strokes = readDoodle(e.doodle);
    const points = strokes.flat();
    return [
      ...(/^[a-z]{3,}( [a-z]{3,})?$/.test(e.en.word) && e.en.word.length <= 14
        ? []
        : [`"${e.en.word}" must be one or two words of small letters, at most 14 characters`]),
      ...(/^[a-zčćđšž]{2,}( [a-zčćđšž]{2,})*$/.test(e.hr.word) && e.hr.word.length >= 3 && e.hr.word.length <= 18
        ? []
        : [`"${e.hr.word}" must be small letters, 3 to 18 characters`]),
      ...(/^[a-záčďéěíňóřšťúůýž]+( [a-záčďéěíňóřšťúůýž]+)*$/.test(e.cs.word) && e.cs.word.length <= 18
        ? []
        : [`"${e.cs.word}" must be lowercase, at most 18 characters`]),
      ...(e.doodle
        .split(";")
        .every((part) => /^([LSC]( -?[\d.]+,-?[\d.]+){2,}|P [\d.]+,[\d.]+|O [\d.]+(,[\d.]+){2,3})$/.test(part))
        ? points.every((v) => v >= -0.02 && v <= 1.02)
          ? []
          : ['"doodle" leaves the page: all numbers must be from 0 to 100']
        : ['"doodle" is not a list of shapes such as "O 50,50,20;L 50,8 50,22"']),
      ...(points.length <= 20 ? ['"doodle" is too simple: add shapes'] : []),
      ...(points.length / 2 >= 420 ? ['"doodle" is too long to draw in half a round: leave shapes out'] : []),
    ];
  },
} satisfies Content<Entry>;
