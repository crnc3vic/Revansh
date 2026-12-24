import { createRng, input, NO_INPUT, type Skill } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import game from "./index.ts";
import { type Axe, aim, create, discsAt, onWall, type Player, type State, step, throwId, worth } from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";
import { TARGETS } from "./sim/targets.ts";

const FLIGHT = Math.ceil(RULES.flightSeconds * 60) + 1;

/** A match on the target that stands still, with the knot out of the way. */
function yard(count: number, length: "quick" | "full" = "full"): State {
  const state = create(setup(count, 1, length));
  state.knot = { disc: 0, u: 0, v: -2.4 };
  return state;
}

const player = (state: State, seat: number) => state.players.find((p) => p.seat === seat) as Player;

/** The flick that lands on a spot of the wall. */
const flickTo = (state: State, seat: number, x: number, y: number) =>
  input({
    actions: [
      {
        type: "flick",
        id: throwId(state, player(state, seat)),
        angle: x / RULES.aimGain,
        speed: RULES.middleSpeed * Math.exp(y / RULES.liftGain),
        curve: 0,
      },
    ],
  });

function run(state: State, steps: number, first: ReturnType<typeof input>[] = []): string[] {
  const events: string[] = [];
  for (let i = 0; i < steps; i++) step(state, i === 0 ? first : [], (e) => events.push(e.type));
  return events;
}

function stick(state: State, seat: number, u: number, v: number): Axe {
  const axe = { id: state.nextAxe++, seat, disc: 0, u, v };
  state.axes.push(axe);
  return axe;
}

describe("throwing", () => {
  it("lands the same flick on the same spot", () => {
    expect(aim(0, RULES.middleSpeed)).toEqual({ x: 0, y: 0 });
    expect(aim(0.1, 4)).toEqual(aim(0.1, 4));
    expect(aim(0.1, 4).x).toBeGreaterThan(0);
    expect(aim(0, 4).y).toBeGreaterThan(0);
    expect(aim(0, 2).y).toBeLessThan(0);
  });

  it("sticks in the wood where it was aimed", () => {
    const state = yard(1);
    run(state, FLIGHT, [flickTo(state, 0, 1, 0.5)]);
    expect(state.axes).toHaveLength(1);
    expect(state.axes[0]?.u).toBeCloseTo(1);
    expect(state.axes[0]?.v).toBeCloseTo(0.5);
  });

  it("tells a player who missed what to change", () => {
    const state = yard(1);
    run(state, FLIGHT, [flickTo(state, 0, 0, 4.4)]);
    expect(state.axes).toHaveLength(0);
    expect(player(state, 0).last?.advice).toBe("tooHigh");
  });

  it("ignores a second flick while the first axe flies", () => {
    const state = yard(1);
    run(state, 5, [flickTo(state, 0, 0, 0)]);
    run(state, FLIGHT, [flickTo(state, 0, 1, 1)]);
    expect(player(state, 0).throws).toBe(1);
  });

  it.each([
    [2, RULES.axes],
    [RULES.crowd, RULES.crowdAxes],
  ])("with %i players keeps the best %i axes", (count, most) => {
    const state = yard(count);
    const low = stick(state, 0, 0, 3);
    for (let i = 1; i < most; i++) stick(state, 0, 0.1 * i, 0);
    run(state, 1, [flickTo(state, 0, 1, 1)]);
    expect(state.axes).toHaveLength(most - 1);
    expect(state.axes).not.toContain(low);
  });

  it("turns with the wood", () => {
    const state = yard(1);
    state.round = 1;
    run(state, FLIGHT, [flickTo(state, 0, 2, 0)]);
    const { u, v } = state.axes[0] as Axe;
    const before = onWall(discsAt(state, state.time)[0]!, u, v);
    run(state, 60);
    const after = onWall(discsAt(state, state.time)[0]!, u, v);
    expect(after.y).toBeGreaterThan(before.y + 0.5);
    expect(Math.hypot(after.x, after.y)).toBeCloseTo(Math.hypot(before.x, before.y));
  });
});

describe("knocking out", () => {
  it("removes a rival's axe and never one's own", () => {
    const state = yard(2);
    const rival = stick(state, 1, 1, 1);
    const own = stick(state, 0, 1.1, 1);
    run(state, FLIGHT, [flickTo(state, 0, 1, 1)]);
    expect(state.axes).not.toContain(rival);
    expect(state.axes).toContain(own);
    expect(player(state, 0).knocks).toBe(1);
    expect(player(state, 1).lost).toBe(1);
  });

  it("is looser and pays a bounty against the leader", () => {
    for (const lead of [0, 5]) {
      const state = yard(2);
      player(state, 1).score = lead;
      stick(state, 1, 0, 1);
      const between = (RULES.knockRadius + RULES.crownRadius) / 2;
      run(state, FLIGHT, [flickTo(state, 0, 0, 1 + between)]);
      expect(state.axes).toHaveLength(lead > 0 ? 1 : 2);
      expect(player(state, 0).score).toBe(lead > 0 ? RULES.bounty : 0);
    }
  });

  it("leaves both axes when two players land on one spot in the same step", () => {
    const state = yard(2);
    run(state, FLIGHT, [flickTo(state, 0, 1, 1), flickTo(state, 1, 1, 1)]);
    expect(state.axes.map((a) => a.seat).sort()).toEqual([0, 1]);
  });

  it("lets two players share the credit for one axe, whoever comes first in the list", () => {
    const state = yard(3);
    player(state, 2).score = 9;
    stick(state, 2, 1, 1);
    run(state, FLIGHT, [flickTo(state, 0, 1, 1), flickTo(state, 1, 1, 1)]);
    expect([0, 1].map((s) => player(state, s).score)).toEqual([RULES.bounty, RULES.bounty]);
    expect(player(state, 2).lost).toBe(1);
  });
});

describe("the bell", () => {
  it("pays each ring and the knot", () => {
    const state = yard(1);
    const r = TARGETS[0]!.radius;
    const pay = (share: number) => worth(state, { disc: 0, u: r * share, v: 0 });
    expect([0.1, 0.3, 0.6, 0.9].map(pay)).toEqual(RULES.rings.map((ring) => ring.points));
    expect(worth(state, state.knot)).toBe(RULES.knotPoints);
  });

  it("pays only axes that are in the wood when it rings", () => {
    const state = yard(2);
    stick(state, 0, 0, 0);
    stick(state, 0, 1, 0);
    state.clock = 0.5;
    run(state, 31, [NO_INPUT, flickTo(state, 1, 0, 0)]);
    expect(player(state, 0).score).toBe(5 + 4);
    expect(player(state, 1).score).toBe(0);
    expect(state.axes.length).toBeGreaterThan(0);
  });

  it("counts an axe that lands in the step in which it rings", () => {
    const state = yard(1);
    run(state, 1, [flickTo(state, 0, 0, 0)]);
    const flight = player(state, 0).flight!;
    flight.t = RULES.flightSeconds;
    state.clock = 0;
    run(state, 1);
    expect(player(state, 0).score).toBe(5);
  });

  it("pays double on the last target of a full match, and not in a quick one", () => {
    for (const [length, points] of [
      ["full", 10],
      ["quick", 5],
    ] as const) {
      const state = yard(1, length);
      state.round = state.order.length - 1;
      stick(state, 0, 0, 0);
      state.clock = 0;
      run(state, 1);
      expect(player(state, 0).score).toBe(points);
    }
  });
});

describe("the end", () => {
  function tied(): State {
    const state = yard(3, "quick");
    Object.assign(state, { phase: "table", clock: 0 });
    player(state, 0).score = player(state, 1).score = 20;
    run(state, 1);
    expect(state.phase).toBe("playoff");
    return state;
  }

  it.each([0, 1])("gives a tie to the closer axe, seat %i", (closer) => {
    const state = tied();
    const far = (seat: number) => (seat === closer ? 0.3 : 0.9);
    // The third player has fewer points and may not throw.
    run(
      state,
      60 * 5,
      [0, 1, 2].map((s) => flickTo(state, s, s === 2 ? 0 : far(s), 0)),
    );
    const standings = game.result(state)!;
    expect(standings.map((r) => r.seat)).toEqual([closer, 1 - closer, 2]);
    expect(player(state, 2).throws).toBe(0);
  });

  it("counts an axe that is in the air when the play-off clock runs out", () => {
    const state = tied();
    run(state, 1, [flickTo(state, 0, 2, 0)]);
    run(state, 60 * RULES.playoffSeconds - 20);
    run(state, 60, [NO_INPUT, flickTo(state, 1, 0, 0)]);
    expect(player(state, 1).distance).toBeCloseTo(0);
    expect(game.result(state)?.[0]?.seat).toBe(1);
  });

  it("has no knot in a play-off", () => {
    const state = tied();
    expect(worth(state, state.knot)).toBeLessThan(RULES.knotPoints);
  });

  it("ends a play-off in which nobody throws", () => {
    const state = tied();
    run(state, 60 * 10);
    expect(game.result(state)?.map((r) => r.place)).toEqual([1, 2, 3]);
  });

  it("keeps the winner of a clear match out of a play-off", () => {
    const state = yard(2, "quick");
    Object.assign(state, { phase: "table", clock: 0 });
    player(state, 1).score = 3;
    run(state, 1);
    expect(game.result(state)?.[0]?.seat).toBe(1);
  });
});

describe.each(TARGETS)("target $id", (target) => {
  it("stays where axes can reach it and off the score plates", () => {
    for (let t = 0; t < 40; t += 0.1) {
      for (const { x, y, r } of target.at(t)) {
        expect(r).toBe(target.radius);
        expect(Math.abs(x) + r).toBeLessThan(RULES.wallX);
        expect(y + r).toBeLessThan(RULES.wallTop);
        expect(y - r).toBeGreaterThan(RULES.wallBottom);
      }
    }
  });
});

it("lets the better player win more often, but not always", () => {
  const wins = (star: Skill, others: Skill) => {
    let count = 0;
    for (let i = 0; i < 60; i++) {
      const match = setup(4, i + 1, "full");
      const seat = i % 4;
      const rng = createRng(i * 77 + 5);
      const { result } = playMatch(game, {
        setup: { ...match, seats: match.seats.map((s) => ({ ...s, bot: s.id !== seat })) },
        skill: others,
        human: (m) => game.bot(m.state, seat, star, rng),
      });
      if (result?.[0]?.seat === seat) count++;
    }
    return count / 60;
  };
  expect(wins("hard", "normal")).toBeGreaterThan(0.6);
  expect(wins("easy", "normal")).toBeLessThan(0.25);
});
