import { expect, it } from "vitest";
import { Ahead, type Steps } from "./ahead.ts";

const log: string[] = [];
const build = (name: string) =>
  function* (): Steps<string> {
    for (const part of ["a", "b"]) {
      log.push(name + part);
      yield;
    }
    return name;
  };

it("does one step at a time and hands the result over once", () => {
  log.length = 0;
  const ahead = new Ahead<string>();
  ahead.work("1", build("x"));
  expect(log).toEqual(["xa"]);
  for (let i = 0; i < 9; i++) ahead.work("1", build("x"));
  expect(log).toEqual(["xa", "xb"]);
  expect(ahead.take("1", build("x"))).toBe("x");
  expect(log).toEqual(["xa", "xb"]);
  expect(ahead.take("1", build("x"))).toBe("x");
  expect(log).toHaveLength(4);
});

it("finishes what was started, and drops what nobody wants any more", () => {
  log.length = 0;
  const ahead = new Ahead<string>();
  ahead.work("1", build("x"));
  expect(ahead.take("1", build("x"))).toBe("x");
  expect(log).toEqual(["xa", "xb"]);
  ahead.work("2", build("y"));
  expect(ahead.take("3", build("z"))).toBe("z");
  expect(log).toEqual(["xa", "xb", "ya", "za", "zb"]);
});
