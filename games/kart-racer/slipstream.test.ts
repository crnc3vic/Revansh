import { createRng, type GameEvent, type Input, input, NO_INPUT, type Skill } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import game from "./index.ts";
import { create, type Kart, pieces, result, roadOf, type State, step } from "./sim/index.ts";
import { AFTER, GAP, MIN_RADIUS, ROADS, sample } from "./sim/roads.ts";
import { RULES } from "./sim/rules.ts";

/** A race on a straight piece of road, without obstacles. Karts stand far apart until a test places them. */
function racing(count: number, seed = 1): { state: State; karts: Kart[] } {
  const state = create(setup(count, seed, "full"));
  while (state.phase === "grid") step(state, [], () => {});
  state.obstacles = [];
  state.karts.forEach((kart, i) => {
    Object.assign(kart, { s: 20 - i * 9, d: i % 2 ? 7 : -7, speed: RULES.topSpeed });
  });
  return { state, karts: state.karts };
}

function run(state: State, steps: number, inputs: readonly Input[] = []): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < steps; i++) step(state, inputs, (e) => events.push(e));
  return events;
}

const types = (events: GameEvent[]) => events.map((e) => e.type);

describe.each(ROADS)("$id", (road) => {
  it("has no bend that is too tight", () => {
    expect(1 / Math.max(...road.bend.map(Math.abs))).toBeGreaterThan(MIN_RADIUS);
  });

  it("never comes near itself", () => {
    for (let i = 0; i < road.x.length; i += 5)
      for (let j = i + 150; j < road.x.length; j += 5)
        expect(
          Math.hypot((road.x[i] as number) - (road.x[j] as number), (road.z[i] as number) - (road.z[j] as number)),
        ).toBeGreaterThan(180);
  });

  it("goes on after the finish, and leaps only where the road is wide", () => {
    expect(road.gates.at(-1)).toBe(road.length);
    expect(road.x.length * GAP).toBeGreaterThan(road.length + AFTER);
    for (const leap of road.leaps) {
      expect(sample(road.half, leap)).toBeGreaterThan(10);
      expect(Math.abs(sample(road.bend, leap))).toBeLessThan(0.001);
    }
  });

  it("carries even a braking kart over the gaps", () => {
    for (const leap of road.leaps) {
      const { state, karts } = racing(2);
      state.order[0] = ROADS.indexOf(road);
      Object.assign(karts[0] as Kart, { s: leap - 6, speed: 20, d: 0 });
      Object.assign(karts[1] as Kart, { s: leap - 26, speed: 20 });
      let landed = 0;
      for (let i = 0; i < 200 && !landed; i++)
        if (types(run(state, 1, [input({ y: -1 })])).includes("land")) landed = (karts[0] as Kart).s;
      expect(landed).toBeGreaterThan(leap + RULES.leapGap);
    }
  });
});

describe("slipstream", () => {
  it("grows the scarf behind a kart, and twice as fast behind a boost", () => {
    const grown = (boost: number) => {
      const { state, karts } = racing(2);
      const [a, b] = karts as [Kart, Kart];
      Object.assign(a, { s: 30, d: 0, boost });
      Object.assign(b, { s: 18, d: 0 });
      run(state, 30);
      expect(a.scarf).toBe(0);
      return b.scarf;
    };
    expect(grown(0)).toBeCloseTo(0.5 / RULES.pieceSeconds, 1);
    expect(grown(9)).toBeCloseTo(0.5 / RULES.towPieceSeconds, 1);
  });

  it("gives nothing beside a kart or in the lead", () => {
    const { state, karts } = racing(2);
    run(state, 60);
    expect(karts.map((k) => k.scarf)).toEqual([0, 0]);
  });

  it("burns one piece for each tap, and nothing without one", () => {
    const { state, karts } = racing(2);
    const kart = karts[0] as Kart;
    kart.scarf = 1.5;
    expect(types(run(state, 1, [input({ pressedA: true })]))).toContain("boost");
    expect(kart.scarf).toBeCloseTo(0.5);
    const { boost } = kart;
    expect(types(run(state, 1, [input({ pressedA: true })]))).toContain("empty");
    expect(kart.boost).toBeLessThan(boost);
  });
});

describe("ramming", () => {
  /** One kart boosts into the back of another. `first` is the attacker's place in the list. */
  function ram(first: 0 | 1, change: { attacker?: Partial<Kart>; victim?: Partial<Kart> } = {}) {
    const { state, karts } = racing(2);
    const attacker = karts[first] as Kart;
    const victim = karts[1 - first] as Kart;
    Object.assign(attacker, { s: 20, d: 0, scarf: 1, boost: 1, speed: 56, ...change.attacker });
    Object.assign(victim, { s: 25, d: 0.3, scarf: 2, speed: 40, ...change.victim });
    return { events: types(run(state, 12)), attacker, victim, state };
  }

  it("steals exactly one piece, whatever the seats are", () => {
    for (const first of [0, 1] as const) {
      const { events, attacker, victim } = ram(first);
      expect(events.filter((e) => e === "ram")).toHaveLength(1);
      expect(pieces(attacker)).toBe(2);
      expect(pieces(victim)).toBe(1);
      expect(victim.shield).toBeGreaterThan(0);
    }
  });

  it("does nothing to a shield, to another boost, or to a kart that hops", () => {
    for (const victim of [{ shield: 1 }, { boost: 1, speed: 50 }, { y: 1.8, vy: 3 }]) {
      const { events, victim: hit } = ram(0, { victim });
      expect(events).not.toContain("ram");
      expect(pieces(hit)).toBe(2);
    }
  });
});

describe("gates", () => {
  it("pay the first half of the field, in the order of a photo finish, whatever the seats are", () => {
    for (const order of [
      [0, 1, 2, 3],
      [3, 2, 1, 0],
    ]) {
      const { state, karts } = racing(4);
      const gate = roadOf(state).gates[0] as number;
      for (const [i, n] of order.entries()) Object.assign(karts[n] as Kart, { s: gate - 0.2 - i * 0.1, d: -9 + n * 6 });
      run(state, 1);
      expect(order.map((n) => (karts[n] as Kart).score)).toEqual([5, 3, 0, 0]);
    }
  });

  it("pay nothing to a kart on the balloon, which costs one piece", () => {
    const { state, karts } = racing(3);
    const [a, b, c] = karts as [Kart, Kart, Kart];
    const gate = roadOf(state).gates[0] as number;
    Object.assign(a, { s: gate + 5 });
    Object.assign(b, { s: gate - 1 });
    Object.assign(c, { s: gate + 5 - RULES.leash - 1, scarf: 2 });
    a.gate = 1;
    state.passed[0] = 1;
    expect(types(run(state, 1))).toContain("lift");
    expect(pieces(c)).toBe(1);
    run(state, 150);
    expect(c.lift).toBe(0);
    expect(c.gate).toBe(1);
    expect(c.score).toBe(0);
    expect(a.s - c.s).toBeLessThan(RULES.leash);
  });

  it("break a tie by the last finish", () => {
    const state = create(setup(3, 1, "full"));
    state.phase = "over";
    for (const [i, kart] of state.karts.entries()) Object.assign(kart, { score: 20, lastPlace: [2, 3, 1][i] });
    expect(result(state)?.map((r) => r.seat)).toEqual([2, 0, 1]);
  });
});

describe("the road", () => {
  it("costs speed at an obstacle, once, and a hop passes over it", () => {
    for (const hops of [false, true]) {
      const { state, karts } = racing(2);
      const kart = karts[0] as Kart;
      kart.d = 0;
      state.obstacles = [{ s: kart.s + 13, d: 0, hit: false }];
      const events = [...run(state, 1, [input({ pressedB: hops })]), ...run(state, 40)];
      expect(types(events).filter((e) => e === "crash")).toHaveLength(hops ? 0 : 1);
    }
  });

  it("never lets anybody turn round or get stuck, however they steer", () => {
    for (const x of [-1, 1]) {
      const { state, karts } = racing(2);
      const kart = karts[0] as Kart;
      const from = kart.s;
      run(state, 600, [input({ x }), input({ x })]);
      expect(kart.s - from).toBeGreaterThan(150);
    }
  });

  it("ends a stage soon after the winner is home", () => {
    const { state, karts } = racing(3);
    (karts[0] as Kart).s = roadOf(state).length - 1;
    for (const kart of karts) kart.gate = 5;
    run(state, 5 + (RULES.finishSeconds + 0.1) * 60);
    expect(state.phase).toBe("table");
    expect(karts.map((k) => k.place).sort()).toEqual([1, 2, 3]);
  });
});

describe("a match", () => {
  /** Share of matches that one player wins against three normal bots. */
  function share(play: (state: State, seat: number, rng: ReturnType<typeof createRng>) => Input, skill: Skill): number {
    const matches = 60;
    let wins = 0;
    for (let seed = 0; seed < matches; seed++) {
      const all = setup(4, seed, "full");
      const me = seed % 4;
      const rng = createRng(seed);
      const { result: standings } = playMatch(game, {
        setup: { ...all, seats: all.seats.map((s) => ({ ...s, bot: s.id !== me })) },
        skill,
        human: (match, seat) => play(match.state, seat, rng),
      });
      if (standings?.[0]?.seat === me) wins++;
    }
    return wins / matches;
  }

  // Pure chance would give 25%.
  it("is won more often by better drivers", () => {
    expect(share((state, seat, rng) => game.bot(state, seat, "hard", rng), "easy")).toBeGreaterThan(0.45);
  });

  it("is not won by burning every piece at once, or by never boosting", () => {
    expect(share((s, seat, rng) => ({ ...game.bot(s, seat, "hard", rng), pressedA: true }), "normal")).toBeLessThan(
      0.15,
    );
    expect(share((s, seat, rng) => ({ ...game.bot(s, seat, "hard", rng), pressedA: false }), "normal")).toBeLessThan(
      0.1,
    );
  });

  it("is not won by a phone in a pocket", () => {
    expect(share(() => NO_INPUT, "easy")).toBeLessThan(0.05);
  });
});
