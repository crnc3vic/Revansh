import { describe, expect, it } from "vitest";
import { firstTry, type Learned, learn, Pace, type Quality } from "./quality.ts";

/** Draws for some seconds. Every `n`th picture misses its turn and takes twice as long. */
const run = (pace: Pace, seconds: number, ms: number, n = Number.POSITIVE_INFINITY) => {
  for (let t = 0, i = 1; t < seconds; i++) {
    const dt = (i % n === 0 ? 2 * ms : ms) / 1000;
    pace.frame(dt);
    t += dt;
  }
};

describe("during a match", () => {
  it("holds a steady picture at 50, 60 and 120 Hz", () => {
    for (const ms of [20, 1000 / 60, 1000 / 120]) {
      const pace = new Pace("high");
      run(pace, 60, ms);
      expect(pace.scale).toBe(1);
      expect(pace.held).toBe(true);
    }
  });

  it("does not accept 54 of 60 pictures as smooth, but leaves the match alone", () => {
    const pace = new Pace("high");
    run(pace, 60, 1000 / 60, 9);
    expect(pace.late).toBeCloseTo(1 / 9, 2);
    expect(pace.scale).toBe(1);
    expect(pace.held).toBe(false);
  });

  it("does not accept a steady 30", () => {
    const pace = new Pace("low");
    run(pace, 60, 33);
    expect(pace.held).toBe(false);
  });

  it("ignores loading and a hiccup", () => {
    const pace = new Pace("high");
    run(pace, 2.9, 90);
    run(pace, 30, 1000 / 60);
    run(pace, 1, 200);
    run(pace, 30, 1000 / 60);
    expect(pace.held).toBe(true);
  });

  it("draws fewer pixels when the match suffers, and does not go back up", () => {
    const pace = new Pace("high");
    run(pace, 7, 30);
    expect(pace.scale).toBeCloseTo(0.85);
    run(pace, 120, 1000 / 60);
    expect(pace.scale).toBeCloseTo(0.85);
    expect(pace.held).toBe(false);
  });

  it("does not play a whole match at 48 when the best level was too much", () => {
    // Every fourth picture takes two turns.
    const pace = new Pace("best");
    run(pace, 7, 1000 / 60, 4);
    expect(pace.scale).toBeCloseTo(0.85);
    run(pace, 60, 1000 / 60);
    expect(pace.scale).toBeCloseTo(0.85);
    expect(pace.held).toBe(false);
    for (const ms of [20, 1000 / 60, 1000 / 120]) {
      const good = new Pace("best");
      run(good, 60, ms, 40);
      expect(good.held).toBe(true);
    }
  });

  it("never draws less than half", () => {
    const pace = new Pace("low");
    run(pace, 60, 80);
    expect(pace.scale).toBe(0.5);
  });
});

describe("from match to match", () => {
  const order: Quality[] = ["best", "high", "medium", "low"];
  /** Plays matches on a TV that can hold `best` and nothing higher. */
  const play = (best: Quality, matches: number, start: Quality) => {
    let now: Learned = { quality: start, fails: {}, good: 0 };
    let line = "";
    for (let i = 0; i < matches; i++) {
      line += now.quality[0];
      now = learn(now, order.indexOf(now.quality) >= order.indexOf(best));
    }
    return line;
  };

  it("climbs from low on a good TV and stays there", () => {
    expect(play("best", 6, "low")).toBe("lmhbbb");
  });

  it("tries a level that failed again, but more and more rarely", () => {
    expect(play("medium", 20, "high")).toBe("hmmmmmhmmmmmmmmmmhmm");
    expect(play("low", 9, "medium")).toBe("mlllllmll");
  });

  it("stays on low when even that is too much", () => {
    expect(learn({ quality: "low", fails: {}, good: 0 }, false).quality).toBe("low");
  });

  it("starts a new game one level above the last one", () => {
    const after = (quality: Quality, best = 0) => firstTry({ quality, fails: { best }, good: 0 }).quality;
    expect(order.map((q) => after(q))).toEqual(["best", "best", "high", "medium"]);
    expect(firstTry(null).quality).toBe("high");
  });

  it("does not try the best level in every game after it failed in one", () => {
    const next = firstTry({ quality: "high", fails: { best: 1, medium: 1 }, good: 3 });
    expect(next).toEqual({ quality: "high", fails: { best: 1 }, good: 0 });
    expect(learn(next, true).quality).toBe("high");
  });

  it("is lost on a TV that draws hardly anything, but not after a hidden page", () => {
    const pace = new Pace("high");
    const gap = (times: number) => {
      for (let i = 0; i < times; i++) pace.frame(0.4);
    };
    gap(11);
    pace.frame(1 / 60);
    gap(11);
    expect(pace.lost).toBe(false);
    gap(1);
    expect(pace.lost).toBe(true);
  });
});
