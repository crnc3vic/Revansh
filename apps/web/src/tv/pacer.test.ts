import { STEP } from "@gamerr/kit";
import { expect, it } from "vitest";
import { Pacer } from "./pacer.ts";

/** Plays for some seconds while steps arrive as `arrives` says. Returns the steps in every picture. */
function run(pacer: Pacer, seconds: number, arrives: (tick: number) => number) {
  const played: number[] = [];
  let waiting = 0;
  for (let tick = 0; tick < seconds * 60; tick++) {
    waiting += arrives(tick);
    const steps = pacer.due(STEP, waiting, true);
    waiting -= steps;
    played.push(steps);
  }
  return { played, waiting };
}

it("plays evenly with a small reserve on an even network", () => {
  const { played, waiting } = run(new Pacer(), 20, () => 1);
  expect(waiting).toBeLessThanOrEqual(4);
  expect(played.slice(10).filter((n) => n !== 1).length).toBeLessThan(5);
});

it("keeps a larger reserve once steps come in lumps, and then runs without gaps", () => {
  const pacer = new Pacer();
  const { reserve } = pacer;
  const { played } = run(pacer, 20, (tick) => (tick % 9 === 0 ? 9 : 0));
  expect(pacer.reserve).toBeGreaterThan(reserve);
  const late = played.slice(-300);
  expect(Math.max(...late)).toBeLessThanOrEqual(2);
  expect(late.filter((n) => n === 0).length).toBeLessThan(40);
});

it("catches up at once when it is far behind", () => {
  const pacer = new Pacer();
  expect(pacer.due(STEP, 100, true)).toBe(100 - pacer.reserve);
});

it("plays the last steps without waiting for more", () => {
  const pacer = new Pacer();
  expect(pacer.due(STEP, 1, true)).toBe(0);
  expect(pacer.due(STEP, 1, false)).toBe(1);
});
