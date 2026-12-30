import { createRng, input, NO_INPUT, STEP } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import game from "./index.ts";
import { CRACKED, GONE, NEXT, PLANS, planFloor, SPOTS, sizeFor, startSpots, tileAt, WHOLE } from "./sim/floor.ts";
import { create, crown, type Player, result, type State, step } from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";

const nothing = () => {};
const wait = (state: State, seconds: number, inputs = [] as (typeof NO_INPUT)[]) => {
  for (let i = 0; i < Math.round(seconds / STEP); i++) step(state, inputs, nothing);
};

/** A match in the open bath on a floor without holes, with everyone parked far apart. */
function open(count: number, length: "quick" | "full" = "quick"): State {
  const state = create(setup(count, 1, length));
  while (state.phase === "ready") step(state, [], nothing);
  state.tiles = planFloor(PLANS[0] as (typeof PLANS)[0], 1);
  state.shaking = state.tiles.map(() => 0);
  state.floorSize = state.tiles.filter(Boolean).length;
  state.players.forEach((p, i) => {
    Object.assign(p, { x: -14 + i * 4, y: 6.5, vx: 0, vy: 0 });
  });
  return state;
}

/** Puts two players face to face in the middle. The first one is launched at the second. */
function duel(state: State, a: number, b: number, speed: number): [Player, Player] {
  const pa = state.players[a] as Player;
  const pb = state.players[b] as Player;
  Object.assign(pa, { x: -1.05, y: 0, vx: speed, vy: 0, dash: RULES.dashTime });
  Object.assign(pb, { x: 1.05, y: 0, vx: 0, vy: 0 });
  return [pa, pb];
}

const drown = (p: Player) => Object.assign(p, { x: 0, y: 13, vx: 0, vy: 0 });

describe("the floors", () => {
  it.each(PLANS.flatMap((plan) => [2, 5, 8].map((n) => ({ plan, n, id: plan.id }))))(
    "$id is in one piece for $n players, the same on both sides, with room to start",
    ({ plan, n }) => {
      const tiles = planFloor(plan, sizeFor(n));
      const all = tiles.flatMap((t, i) => (t === GONE ? [] : [i]));
      const seen = new Set([all[0] as number]);
      for (const i of seen) for (const j of NEXT[i] ?? []) if (tiles[j]) seen.add(j);
      expect(seen.size).toBe(all.length);
      for (const i of all) expect(tiles[tileAt(-(SPOTS[i]?.x as number), SPOTS[i]?.y as number)]).toBe(WHOLE);
      for (let turn = 0; turn < 6; turn += 0.37) {
        const spots = startSpots(tiles, n, turn);
        for (const [k, s] of spots.entries()) {
          expect(tiles[tileAt(s.x, s.y)]).toBe(WHOLE);
          for (const o of spots.slice(k + 1))
            expect(Math.hypot(s.x - o.x, s.y - o.y)).toBeGreaterThan(RULES.radius * 2);
        }
      }
    },
  );

  it("finds the tile under a point", () => {
    for (const [i, s] of SPOTS.entries()) expect(tileAt(s.x + 0.6, s.y - 0.6)).toBe(i);
    expect(tileAt(60, 0)).toBe(-1);
  });
});

describe("a shove", () => {
  it("goes further after a longer charge, and starts on release", () => {
    const reach = [0.05, RULES.chargeTime].map((held) => {
      const state = open(2);
      const p = state.players[0] as Player;
      Object.assign(p, { x: -10, y: 0 });
      const aim = input({ x: 1 });
      wait(state, held, [{ ...aim, a: true }]);
      const from = p.x;
      wait(state, 0.3, [aim]);
      return p.x - from;
    });
    expect(reach[1]).toBeGreaterThan((reach[0] as number) * 1.5);
  });

  it("counts a tap that lasts one step, and one that comes a little early", () => {
    const state = open(2);
    const p = state.players[0] as Player;
    p.rest = 0.08;
    const types: string[] = [];
    step(state, [input({ x: 1, a: true, pressedA: true })], (e) => types.push(e.type));
    for (let i = 0; i < 12; i++) step(state, [input({ x: 1 })], (e) => types.push(e.type));
    expect(types.filter((t) => t === "launch")).toHaveLength(1);
  });

  it("breaks the tile where a full hit lands, and only cracks it after a weaker one", () => {
    for (const [speed, end] of [
      [RULES.fullSpeed, GONE],
      [RULES.fullSpeed * 0.65, CRACKED],
    ] as const) {
      const state = open(2);
      duel(state, 0, 1, speed);
      wait(state, RULES.shakeTime + 0.4);
      expect(state.tiles[tileAt(0, 0)]).toBe(end);
    }
  });

  it("does not hurt the floor when two players only walk into each other", () => {
    const state = open(2);
    const [a] = duel(state, 0, 1, RULES.fullSpeed);
    a.dash = 0;
    wait(state, 1);
    expect(state.tiles.every((t) => t !== CRACKED)).toBe(true);
  });

  it("does the same to both when they hit head-on, whatever their seats", () => {
    for (const [a, b] of [
      [0, 1],
      [1, 0],
    ] as const) {
      const state = open(2);
      const [pa, pb] = duel(state, a, b, 18);
      Object.assign(pb, { vx: -18, dash: RULES.dashTime });
      wait(state, 0.5);
      expect(pa.x).toBeCloseTo(-pb.x, 6);
      expect(pa.hitBy).toBe(b);
      expect(pb.hitBy).toBe(a);
    }
  });

  it("cancels a charge when it is hard", () => {
    const state = open(2);
    const [, b] = duel(state, 0, 1, RULES.fullSpeed);
    b.charge = 0.8;
    step(state, [NO_INPUT, input({ a: true })], nothing);
    step(state, [NO_INPUT, input({ a: true })], nothing);
    expect(b.charge).toBeLessThan(0.1);
  });

  it("cannot touch someone who has just climbed out", () => {
    const state = open(2);
    const [, b] = duel(state, 0, 1, RULES.fullSpeed);
    b.safe = 1;
    wait(state, 0.3);
    expect(b.x).toBe(1.05);
  });

  it("carries you across one missing tile, while walking stops in front of it", () => {
    for (const [speed, crosses] of [
      [RULES.fullSpeed, true],
      [RULES.walk, false],
    ] as const) {
      const state = open(2);
      state.tiles[tileAt(0, 0)] = GONE;
      const p = state.players[0] as Player;
      Object.assign(p, { x: -1.3, y: 0, vx: speed, dash: speed > RULES.walk ? RULES.dashTime : 0 });
      wait(state, 0.9, [input({ x: 1 })]);
      expect(p.mode).toBe("dry");
      expect(p.x > 0).toBe(crosses);
    }
  });
});

describe("points", () => {
  it("go to whoever hit last, and nobody gets any for a slip", () => {
    const state = open(3);
    const [a, b] = duel(state, 0, 1, RULES.fullSpeed);
    step(state, [], nothing);
    drown(b);
    drown(state.players[2] as Player).x = 9;
    wait(state, 0.3);
    expect(state.players.map((p) => p.score)).toEqual([1, 0, 0]);
    expect(a.shoves).toBe(1);
  });

  it("are not given for a hit that was too long ago", () => {
    const state = open(2);
    const [, b] = duel(state, 0, 1, 12);
    wait(state, RULES.creditTime + 0.3);
    drown(b);
    wait(state, 0.3);
    expect(state.players.map((p) => p.score)).toEqual([0, 0]);
  });

  it("double when the only leader falls in", () => {
    const state = open(3);
    const [, b] = duel(state, 0, 1, RULES.fullSpeed);
    b.score = 4;
    expect(crown(state)).toBe(1);
    step(state, [], nothing);
    drown(b);
    wait(state, 0.3);
    expect(state.players[0]?.score).toBe(RULES.crownPoints);
    (state.players[2] as Player).score = 4;
    expect(crown(state)).toBe(-1);
  });

  it("go to both when they knock each other in at the same moment", () => {
    const state = open(2);
    const [a, b] = duel(state, 0, 1, 18);
    Object.assign(b, { vx: -18, dash: RULES.dashTime });
    step(state, [], nothing);
    drown(a);
    drown(b).x = 5;
    wait(state, 0.3);
    expect(state.players.map((p) => p.score)).toEqual([1, 1]);
  });
});

describe("falling in", () => {
  it("costs a short swim, and ends on a tile that holds", () => {
    const state = open(2);
    const p = state.players[0] as Player;
    drown(p);
    wait(state, RULES.grace + RULES.fallTime + RULES.swimTime + RULES.climbTime + 0.15);
    expect(p.mode).toBe("dry");
    expect(state.tiles[tileAt(p.x, p.y)]).not.toBe(GONE);
    expect(p.safe).toBeGreaterThan(1);
  });
});

describe("swimmers", () => {
  it("stay where the TV shows them, nearer in for a small floor", () => {
    const far = [2, 8].map((count) => {
      const state = open(count);
      const p = state.players[0] as Player;
      drown(p);
      wait(state, 2.4, [input({ x: 0.7, y: -0.7 })]);
      expect(p.mode).toBe("wet");
      return Math.abs(p.y);
    });
    expect(far[0]).toBeLessThanOrEqual(8.4);
    expect(far[1]).toBeLessThanOrEqual(10.8);
  });
});

/** Straight to the last stand, one step before the crumbling starts. */
function lastStand(count: number, length: "quick" | "full" = "quick"): State {
  const state = open(count, length);
  state.clock = STEP / 2;
  while (state.phase !== "last") step(state, [], nothing);
  return state;
}

describe("the last stand", () => {
  it("starts early when the floor is nearly gone", () => {
    const state = open(2);
    state.tiles = state.tiles.map((t, i) => (i % 3 === 0 ? t : GONE));
    step(state, [], nothing);
    expect(state.phase).toBe("gather");
  });

  it("brings everyone back, even from the water in the last second", () => {
    const state = open(4);
    drown(state.players[1] as Player);
    (state.players[2] as Player).charge = 0.5;
    state.clock = 0.2;
    while (state.phase !== "last") step(state, [], nothing);
    expect(state.players.map((p) => p.mode)).toEqual(["dry", "dry", "dry", "dry"]);
  });

  it("has no floor left at the end, and always finds a last one", () => {
    const state = lastStand(8);
    // Nobody can touch anybody, so only the floor decides.
    for (const p of state.players) p.safe = 60;
    let last = state.clock;
    while (state.phase === "last") {
      last = state.clock;
      step(state, [], nothing);
    }
    expect(last).toBeLessThan(4);
    expect(state.phase).toBe("won");
    expect(state.lastDry).toBeGreaterThanOrEqual(0);
  });

  it("goes to the one nearer the middle when both fall at once, whatever their seats", () => {
    for (const winner of [0, 1]) {
      const state = lastStand(2);
      state.tiles.fill(GONE);
      state.players.forEach((p, i) => {
        Object.assign(p, { x: i === winner ? 2 : -4, y: 0, vx: 0, vy: 0 });
      });
      wait(state, RULES.grace + 0.1);
      expect(state.lastDry).toBe(winner);
      expect(state.players[winner]?.score).toBe(RULES.standPoints);
    }
  });

  it("is worth more in the final round of a full match only", () => {
    for (const [round, points] of [
      [0, RULES.standPoints],
      [RULES.rounds - 1, RULES.finalStandPoints],
    ] as const) {
      const state = lastStand(2, "full");
      state.round = round;
      drown(state.players[1] as Player);
      wait(state, 0.3);
      expect(state.players[0]?.score).toBe(points);
    }
  });
});

describe("the winner of a stand", () => {
  it("stays dry while the TV cheers, even when charging or already over the edge", () => {
    for (const [x, charge] of [
      [0, 1],
      [30, -1],
    ] as const) {
      const state = lastStand(2);
      const p = state.players[0] as Player;
      drown(state.players[1] as Player);
      wait(state, RULES.grace - STEP * 2);
      Object.assign(p, { x: x || p.x, vx: 15, charge });
      while (state.phase === "last") step(state, [input({ x: 1 })], nothing);
      expect(state.lastDry).toBe(0);
      wait(state, 0.5, [input({ x: 1, a: true })]);
      wait(state, 0.5, [input({ x: 1 })]);
      expect(state.phase).toBe("won");
      expect(p.mode).toBe("dry");
      expect(state.tiles[tileAt(p.x, p.y)]).not.toBe(GONE);
    }
  });
});

describe("the end", () => {
  it("settles a tie for first place in one more stand, without the others", () => {
    const state = lastStand(3);
    Object.assign(state.players[0] as Player, { score: 5 - RULES.standPoints });
    Object.assign(state.players[1] as Player, { score: 5 });
    drown(state.players[1] as Player);
    drown(state.players[2] as Player).x = 6;
    while (!state.decider) step(state, [], nothing);
    expect(result(state)).toBeNull();
    expect(state.stand).toEqual([0, 1]);
    while (state.phase !== "last") step(state, [], nothing);
    expect(state.players[2]?.mode).toBe("wet");
    drown(state.players[0] as Player);
    while (!result(state)) step(state, [], nothing);
    expect(result(state)?.map((r) => r.seat)).toEqual([1, 0, 2]);
    expect(result(state)?.map((r) => r.score)).toEqual([5, 5, 0]);
  });

  it("goes to better players more often, but not always", () => {
    let wins = 0;
    const matches = 60;
    for (let seed = 0; seed < matches; seed++) {
      const all = setup(4, seed, "full");
      const skilled = seed % 4;
      const rng = createRng(seed);
      const { result } = playMatch(game, {
        setup: { ...all, seats: all.seats.map((s) => ({ ...s, bot: s.id !== skilled })) },
        skill: "normal",
        human: (match, seat) => game.bot(match.state, seat, "hard", rng),
      });
      if (result?.[0]?.seat === skilled) wins++;
    }
    // Pure chance would give 25%.
    expect(wins / matches).toBeGreaterThan(0.45);
    expect(wins / matches).toBeLessThan(0.9);
  });
});
