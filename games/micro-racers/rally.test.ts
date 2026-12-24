import { createRng, input, NO_INPUT, type Skill, STEP } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import game from "./index.ts";
import { create, type State, step } from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";
import { MIN_RADIUS, ROAD_HALF, TRACKS, tightest, VERGE } from "./sim/tracks.ts";

const nothing = () => {};

function racing(count: number, seed = 1): State {
  const state = create(setup(count, seed));
  while (state.phase === "grid") step(state, [], nothing);
  return state;
}

describe.each(TRACKS)("track $name", (track) => {
  it("has no corner that is too tight", () => {
    expect(tightest(track.x.map((x, i) => [x, track.z[i] as number]))).toBeGreaterThanOrEqual(MIN_RADIUS * 0.98);
  });

  it("never runs into itself", () => {
    for (let i = 0; i < track.length; i++) {
      for (let j = i + 25; j < track.length; j++) {
        if (track.length - j + i < 25) continue;
        const gap = Math.hypot(
          (track.x[i] as number) - (track.x[j] as number),
          (track.z[i] as number) - (track.z[j] as number),
        );
        expect(gap).toBeGreaterThan((ROAD_HALF + VERGE) * 2);
      }
    }
  });

  it("stays inside the picture", () => {
    expect(Math.max(...track.x.map(Math.abs))).toBeLessThan(50);
    expect(Math.max(...track.z.map(Math.abs))).toBeLessThan(26);
  });
});

describe("driving", () => {
  it("rewards a drift with a boost", () => {
    const state = racing(1);
    const events: string[] = [];
    for (let i = 0; i < 90; i++) step(state, [NO_INPUT], nothing);
    for (let i = 0; i < 40; i++) step(state, [input({ x: 0.5, a: true })], (e) => events.push(e.type));
    step(state, [NO_INPUT], (e) => events.push(e.type));
    expect(events).toContain("boost");
    expect(state.cars[0]?.boost).toBeGreaterThan(0);
  });

  it("pulls a car along behind another", () => {
    const state = racing(2);
    const [a, b] = state.cars as [State["cars"][0], State["cars"][0]];
    Object.assign(a, { x: b.x + 6 * Math.cos(b.angle), z: b.z + 6 * Math.sin(b.angle), angle: b.angle });
    for (const car of [a, b]) Object.assign(car, { vx: 22 * Math.cos(car.angle), vz: 22 * Math.sin(car.angle) });
    for (let i = 0; i < 20; i++) step(state, [NO_INPUT, NO_INPUT], nothing);
    expect(b.slipstream).toBeGreaterThan(0.3);
    expect(a.slipstream).toBe(0);
  });

  it("puts a car that is stuck back on the road", () => {
    const state = racing(1);
    const events: string[] = [];
    // Turning on the spot for ever is the easiest way to get nowhere.
    for (let i = 0; i < 20 / STEP && !events.includes("hop"); i++)
      step(state, [input({ x: 1, a: true })], (e) => events.push(e.type));
    expect(events).toContain("hop");
  });

  it("does not count laps driven backwards", () => {
    const state = racing(1);
    const car = state.cars[0] as State["cars"][0];
    car.angle += Math.PI;
    const start = car.progress;
    for (let i = 0; i < 60; i++) step(state, [NO_INPUT], nothing);
    expect(car.progress).toBeLessThan(start);
    expect(car.place).toBe(0);
  });
});

describe("a race", () => {
  it("gives a photo finish to the car that is further ahead, whatever its seat", () => {
    for (const winner of [0, 1]) {
      const state = racing(2);
      const goal = RULES.lapsQuick * (TRACKS[state.order[0] as number]?.length as number);
      for (const [i, car] of state.cars.entries()) {
        const track = TRACKS[state.order[0] as number] as (typeof TRACKS)[0];
        const a = track.angle.at(-1) as number;
        const side = i === 0 ? -3 : 3;
        const lead = i === winner ? 0.15 : 0;
        Object.assign(car, {
          at: track.length - 1,
          progress: goal - 1,
          best: goal - 1,
          angle: a,
          x: (track.x.at(-1) as number) - Math.sin(a) * side + Math.cos(a) * (0.35 + lead),
          z: (track.z.at(-1) as number) + Math.cos(a) * side + Math.sin(a) * (0.35 + lead),
          vx: 24 * Math.cos(a),
          vz: 24 * Math.sin(a),
        });
      }
      for (let i = 0; i < 10; i++) step(state, [NO_INPUT, NO_INPUT], nothing);
      expect(state.cars[winner]?.place).toBe(1);
    }
  });

  it("is won more often by better drivers", () => {
    let wins = 0;
    const matches = 60;
    for (let seed = 0; seed < matches; seed++) {
      const all = setup(4, seed);
      const skilled = seed % 4;
      const rng = createRng(seed);
      const { result } = playMatch(game, {
        setup: { ...all, seats: all.seats.map((s) => ({ ...s, bot: s.id !== skilled })) },
        skill: "easy",
        human: (match, seat) => game.bot(match.state, seat, "hard" as Skill, rng),
      });
      if (result?.[0]?.seat === skilled) wins++;
    }
    // Pure chance would give 25%.
    expect(wins / matches).toBeGreaterThan(0.45);
  });
});
