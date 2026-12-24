import { expect, test } from "vitest";
import { REACH, Stick } from "./stick.ts";

const GLASS = { width: 734, height: 343 };

function landed(x: number, y: number, axes: "xy" | "x" = "xy"): Stick {
  const stick = new Stick(axes);
  stick.land(x, y);
  return stick;
}

test("a thumb that lands or rolls a little does not steer", () => {
  const stick = landed(200, 200);
  stick.move(204, 198, GLASS);
  expect([Math.abs(stick.x), Math.abs(stick.y)]).toEqual([0, 0]);
});

test("full tilt is the same distance in every direction, and never more than 1", () => {
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const stick = landed(200, 170);
    stick.move(200 + Math.cos(a) * REACH, 170 + Math.sin(a) * REACH, GLASS);
    expect(Math.hypot(stick.x, stick.y)).toBeCloseTo(1);
    expect(Math.atan2(-stick.y, stick.x)).toBeCloseTo(Math.atan2(Math.sin(a), Math.cos(a)));
  }
});

test("the way back is equally short after a thumb went too far", () => {
  const stick = landed(300, 200);
  stick.move(100, 200, GLASS);
  expect(stick.x).toBe(-1);
  stick.move(100 + REACH, 200, GLASS);
  expect(Math.abs(stick.x)).toBe(0);
  stick.move(100 + 2 * REACH, 200, GLASS);
  expect(stick.x).toBeCloseTo(1);
});

test("a thumb at the edge of the glass still reaches full tilt", () => {
  const left = landed(28, 200);
  left.move(6, 200, GLASS);
  expect(left.x).toBeCloseTo(-1);
  const low = landed(200, 319);
  low.move(200, 337, GLASS);
  expect(low.y).toBeCloseTo(-1);
});

test("a stick with one axis ignores up and down", () => {
  const stick = landed(200, 200, "x");
  stick.move(200 + REACH, 120, GLASS);
  expect([stick.x, Math.abs(stick.y)]).toEqual([1, 0]);
});
