import { readDoodle } from "@gamerr/kit";
import parts from "./parts.json" with { type: "json" };

/** Single doodles that a drawing is put together from. */
export const PARTS: Readonly<Record<string, string>> = parts;

const drawings = new Map<string, readonly (readonly number[])[]>();

/** Puts the parts of a doodle in their places. Strokes are x, y pairs from 0 to 1. Made once for each doodle. */
export function drawingOf(doodle: string): readonly (readonly number[])[] {
  const known = drawings.get(doodle);
  if (known) return known;
  const lines = doodle.split("; ").flatMap((item) => {
    const [name, place] = item.split(" ") as [string, string];
    const [x, y, size] = place.split(",").map(Number) as [number, number, number];
    return readDoodle(PARTS[name] as string).map((line) =>
      line.map((v, i) => ((i % 2 === 0 ? x : y) + (v - 0.5) * size) / 100),
    );
  });
  drawings.set(doodle, lines);
  return lines;
}
