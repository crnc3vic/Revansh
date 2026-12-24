import { expect, test } from "vitest";
import { readRange } from "./range.ts";

test("a request gets the part of a file that it asks for", () => {
  expect(readRange("bytes=0-", 100)).toEqual({ start: 0, end: 99 });
  expect(readRange("bytes=10-19", 100)).toEqual({ start: 10, end: 19 });
  expect(readRange("bytes=90-500", 100)).toEqual({ start: 90, end: 99 });
  expect(readRange("bytes=-20", 100)).toEqual({ start: 80, end: 99 });
  expect(readRange("bytes=-500", 100)).toEqual({ start: 0, end: 99 });
});

test("anything else gets the whole file", () => {
  for (const header of [
    undefined,
    "",
    "bytes=-",
    "bytes=100-",
    "bytes=20-10",
    "bytes=0-1,5-6",
    "bytes=-0",
    "lines=1-2",
  ])
    expect(readRange(header, 100)).toBeNull();
});
