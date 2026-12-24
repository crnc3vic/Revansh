import { expect, it } from "vitest";
import { addStroke, emptyDrawing, packDrawing, unpackDrawing } from "./drawing.ts";
import { MAX_MESSAGE_BYTES } from "./protocol.ts";

it("brings a drawing to a phone and back", () => {
  const page = emptyDrawing();
  addStroke(page, [0, 0, 0.5, 1, 1, 0.123], 2);
  addStroke(page, [0.064, 0.063]);
  expect(unpackDrawing(packDrawing(page))).toEqual({ strokes: page.strokes, colors: [2, 0] });
  addStroke(page, [0.5, 0.5], 5);
  expect(unpackDrawing(packDrawing(page)).colors).toEqual([2, 0, 5]);
  expect(unpackDrawing("")).toEqual({ strokes: [], colors: [] });
});

it("fits any drawing into one message", () => {
  const page = emptyDrawing();
  for (let i = 0; i < 9000; i++) addStroke(page, [(i % 97) / 97, (i % 89) / 89], i % 6);
  expect(packDrawing(page).length).toBeLessThan(MAX_MESSAGE_BYTES - 2000);
});
