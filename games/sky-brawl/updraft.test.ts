import { createRng, type GameEvent, type Input, input, NO_INPUT, STEP } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import { HABITS, type Habits, play } from "./bots.ts";
import game from "./index.ts";
import { create, leader, type Player, type State, startSpots, step } from "./sim/index.ts";
import { ROOFS } from "./sim/roofs.ts";
import { RULES } from "./sim/rules.ts";

/** Everyone stands on the first roof, far from each other, in still air that lasts. */
function roof(count = 2, length: "quick" | "full" = "full"): State {
  const state = create(setup(count, 1, length));
  state.roof = 0;
  while (state.phase === "ready") step(state, [], () => {});
  calm(state);
  state.players.forEach((p, i) => {
    put(p, -10 + (i * 20) / Math.max(1, count - 1), 0);
  });
  step(state, [], () => {});
  return state;
}

function calm(state: State): void {
  state.wind = { x: 0, up: 0, strength: 0 };
  state.next = { ...state.wind };
  state.gust = { x: 0, up: 0 };
  state.change = 1000;
}

const put = (p: Player, x: number, y: number) => Object.assign(p, { x, y, vx: 0, vy: 0 });
const at = (state: State, i: number) => state.players[i] as Player;

function run(state: State, seconds: number, inputs: (n: number) => (Partial<Input> | undefined)[] = () => []) {
  const events: GameEvent[] = [];
  for (let n = 0; n < Math.round(seconds / STEP); n++)
    step(
      state,
      inputs(n).map((i) => (i ? input(i) : NO_INPUT)),
      (e) => events.push(e),
    );
  return events;
}

/** One tap of Swat in the first step. */
const tap = (part: Partial<Input> = {}) => ({ ...part, pressedB: true, b: true });

function duel(gap = 2.2): State {
  const state = roof();
  put(at(state, 0), -gap / 2, 0);
  put(at(state, 1), gap / 2, 0);
  at(state, 0).face = 1;
  at(state, 1).face = -1;
  return state;
}

describe("swats", () => {
  it.each([0, 1])("throw a rival away and make them lighter (from seat %i)", (from) => {
    const state = duel();
    const to = at(state, 1 - from);
    const start = to.x;
    run(state, 0.3, (n) => (from === 0 ? [n ? {} : tap()] : [undefined, n ? {} : tap()]));
    expect(to.weight).toBeCloseTo(RULES.weight - RULES.weightPerHit);
    expect((to.x - start) * (from === 0 ? 1 : -1)).toBeGreaterThan(1.5);
    expect(at(state, from).weight).toBe(RULES.weight);
  });

  it("throw a light rival much further", () => {
    const reach = (weight: number) => {
      const state = duel();
      at(state, 1).weight = weight;
      run(state, 0.5, (n) => [n ? {} : tap()]);
      return at(state, 1).x;
    };
    expect(reach(20)).toBeGreaterThan(reach(100) * 2);
  });

  it("hit harder when held, and hit nobody twice", () => {
    const state = duel();
    run(state, 1.2, (n) => [{ pressedB: n === 0, b: n < 45 }]);
    expect(at(state, 1).weight).toBeCloseTo(RULES.weight - RULES.weightPerHit * 1.6);
    expect(at(state, 0).hits).toBe(1);
  });

  it.each([1, 2, 3])("clash and throw both, even when one began %i steps later", (late) => {
    const state = duel();
    const events = run(state, 0.4, (n) => [n ? {} : tap(), n === late ? tap() : {}]);
    expect(events.filter((e) => e.type === "clash")).toHaveLength(1);
    expect(at(state, 0).x).toBeLessThan(-2);
    expect(at(state, 1).x).toBeGreaterThan(2);
    expect(state.players.map((p) => p.clashes)).toEqual([1, 1]);
  });

  it("clash when they are equal: both fly, nobody loses weight", () => {
    const state = duel();
    const events = run(state, 0.3, (n) => (n ? [] : [tap(), tap()]));
    expect(events.filter((e) => e.type === "clash")).toHaveLength(1);
    expect(state.players.map((p) => p.weight)).toEqual([100, 100]);
    expect(at(state, 0).x).toBeCloseTo(-at(state, 1).x);
  });

  it.each([0, 1])("are won by the one held longer (seat %i)", (strong) => {
    const state = duel();
    // Both let go in the same step.
    run(state, 1, (n) => {
      const long = { pressedB: n === 0, b: n < 45 };
      const short = { pressedB: n === 45, b: false };
      return strong === 0 ? [long, short] : [short, long];
    });
    expect(at(state, strong).weight).toBe(100);
    expect(at(state, 1 - strong).weight).toBeLessThan(90);
  });

  it("cannot hurt someone who has just come back, until that player swats", () => {
    const state = duel();
    at(state, 1).safe = 1;
    run(state, 0.3, (n) => [n ? {} : tap()]);
    expect(at(state, 1).weight).toBe(100);
    run(state, 0.1, () => [undefined, tap()]);
    expect(at(state, 1).safe).toBe(0);
  });
});

describe("points", () => {
  const drop = (p: Player, by: number) => {
    p.y = RULES.floorLine - 1;
    p.hitBy = by;
    p.credit = 1;
  };

  it("go to whoever hit last", () => {
    const state = roof();
    drop(at(state, 1), 0);
    run(state, STEP);
    expect(state.players.map((p) => p.points)).toEqual([1, 0]);
  });

  it("are not given for a hit long ago", () => {
    const state = duel();
    run(state, 0.3, (n) => [n ? {} : tap()]);
    run(state, RULES.creditSeconds);
    at(state, 1).points = 1;
    put(at(state, 1), 0, RULES.floorLine - 1);
    run(state, STEP);
    expect(state.players.map((p) => p.points)).toEqual([0, 0]);
  });

  it("double for the only leader, and only then", () => {
    const state = roof(3);
    at(state, 1).points = 3;
    expect(leader(state)?.seat).toBe(1);
    drop(at(state, 1), 0);
    run(state, STEP);
    expect(at(state, 0).points).toBe(2);
    at(state, 0).points = 3;
    expect(leader(state)).toBeNull();
  });

  it("never fall below zero", () => {
    const state = roof();
    put(at(state, 0), 0, RULES.floorLine - 1);
    run(state, STEP);
    expect(at(state, 0).points).toBe(0);
    expect(at(state, 0).falls).toBe(1);
  });

  it("are the same for two who knock each other out in one step", () => {
    const state = roof();
    drop(at(state, 0), 1);
    drop(at(state, 1), 0);
    run(state, STEP);
    expect(state.players.map((p) => p.points)).toEqual([1, 1]);
  });

  it("everyone out at once comes back", () => {
    const state = roof(8);
    for (const p of state.players) p.y = RULES.floorLine - 1;
    run(state, RULES.respawnSeconds + 0.3);
    expect(state.players.every((p) => p.out === null && p.weight === 100 && p.safe > 0)).toBe(true);
  });
});

describe("the clock", () => {
  it("still counts someone who is flying when it ends", () => {
    const state = duel();
    put(at(state, 1), 11, 0);
    put(at(state, 0), 8.8, 0);
    at(state, 1).weight = 20;
    state.clock = 0.13;
    run(state, 1.5, (n) => [n ? {} : tap()]);
    expect(state.phase).not.toBe("play");
    expect(at(state, 0).points).toBe(1);
  });

  it("still counts a knockout when the rival jumps to save themselves", () => {
    const state = roof();
    Object.assign(at(state, 1), { x: 14, y: -5, vy: -20, on: -1, hops: 1, hitBy: 0, credit: 3, flying: true });
    state.clock = STEP / 2;
    run(state, 0.2, (n) => [undefined, { pressedA: n === 1, a: true }]);
    put(at(state, 1), 14, RULES.floorLine - 1);
    run(state, STEP);
    expect(at(state, 0).points).toBe(1);
  });

  it("allows no swat after it, not even one held before", () => {
    const state = duel();
    Object.assign(at(state, 1), { hitBy: 0, credit: 3 });
    put(at(state, 1), 2, 6);
    at(state, 1).on = -1;
    at(state, 0).charge = 0.5;
    state.clock = STEP / 2;
    run(state, STEP);
    expect(state.phase).toBe("last");
    const events = run(state, 0.3, () => [tap()]);
    expect(events.some((e) => e.type === "swat")).toBe(false);
  });

  it("does not wait when nobody is flying", () => {
    const state = roof();
    state.clock = STEP / 2;
    run(state, 3 * STEP);
    expect(state.phase).toBe("between");
  });
});

describe("the storm", () => {
  function tie(count = 4): State {
    const state = roof(count, "quick");
    at(state, 0).points = 2;
    at(state, 1).points = 2;
    state.clock = STEP / 2;
    while (!state.storm) run(state, STEP);
    return state;
  }

  it("is only for those who are level", () => {
    const state = tie();
    expect(state.players.map((p) => p.plays)).toEqual([true, true, false, false]);
    expect(game.controls(state, 2, "en").kind).toBe("wait");
    expect(game.controls(state, 0, "en").kind).toBe("pad");
  });

  it.each([0, 1])("is won by the last one in play (seat %i falls)", (loser) => {
    const state = tie();
    run(state, RULES.readySeconds + 0.1);
    at(state, loser).y = RULES.floorLine - 1;
    run(state, RULES.overSeconds + 0.1);
    expect(game.result(state)?.[0]?.seat).toBe(1 - loser);
  });

  it("has one winner even if both fall in the same step", () => {
    const state = tie();
    run(state, RULES.readySeconds + 0.1);
    put(at(state, 0), 0, RULES.floorLine - 1);
    put(at(state, 1), 0, RULES.floorLine - 1.2);
    run(state, RULES.overSeconds + 0.1);
    expect(game.result(state)?.[0]?.seat).toBe(0);
  });

  it("ends within 20 seconds when nobody moves", () => {
    const state = tie();
    let seconds = 0;
    while (state.phase !== "over" && seconds < 60) {
      run(state, STEP);
      seconds += STEP;
    }
    expect(seconds).toBeLessThan(20);
  });
});

describe("wind", () => {
  it("is announced four seconds ahead, and comes as announced", () => {
    const state = create(setup(2, 3, "quick"));
    for (let i = 0; i < 8; i++) {
      while (state.phase === "ready" || state.change > RULES.forecast) run(state, STEP);
      const promised = { ...state.next };
      expect(state.change).toBeGreaterThan(RULES.forecast - 0.05);
      run(state, RULES.forecast + 0.05);
      expect(state.wind).toEqual(promised);
    }
  });

  it("has no gales on the first roof of a full match", () => {
    for (let seed = 1; seed < 30; seed++) {
      const state = create(setup(2, seed, "full"));
      while (state.round === 0 && state.phase !== "between") {
        run(state, 0.5);
        expect(state.wind.strength).toBeLessThan(2);
      }
    }
  });

  it("carries an open umbrella further than a closed one, and nobody who stands", () => {
    const drift = (hold: boolean) => {
      const state = roof();
      state.wind = { x: 1, up: 0, strength: 2 };
      put(at(state, 0), -5, 13);
      at(state, 0).on = -1;
      run(state, 0.6, () => [{ a: hold }]);
      return [at(state, 0).x + 5, at(state, 1).x - 10] as const;
    };
    expect(drift(true)[0]).toBeGreaterThan(drift(false)[0] * 1.5);
    expect(drift(true)[1]).toBeCloseTo(0);
  });
});

describe("roofs", () => {
  it.each(ROOFS)("$id is the same from both sides", ({ ledges, vents }) => {
    const mirror = (list: readonly { x: number }[]) =>
      list.map((l) => JSON.stringify({ ...l, x: l.x === 0 ? 0 : -l.x })).sort();
    const plain = (list: readonly { x: number }[]) => list.map((l) => JSON.stringify(l)).sort();
    expect(mirror(ledges)).toEqual(plain(ledges));
    expect(mirror(vents)).toEqual(plain(vents));
  });

  it.each(ROOFS)("$id has room for eight on solid ground, evenly", (r) => {
    const spots = startSpots(r, 8);
    for (const s of spots)
      expect(r.ledges.some((l) => l.kind === "house" && l.y === s.y && Math.abs(s.x - l.x) < l.half)).toBe(true);
    expect(spots.reduce((sum, s) => sum + s.x, 0)).toBeCloseTo(0);
  });

  it.each(ROOFS.flatMap((r, roofIndex) => r.vents.map((v) => ({ id: r.id, roofIndex, v }))))(
    "$id: warm air at $v.x lifts an open umbrella back above the roof",
    ({ roofIndex, v }) => {
      const state = roof();
      state.roof = roofIndex;
      put(at(state, 0), v.x, v.y + 0.5);
      at(state, 0).hops = 0;
      run(state, 1.6, () => [{ a: true }]);
      expect(at(state, 0).y).toBeGreaterThan(1.5);
    },
  );
});

describe("skill", () => {
  const share = (h: Habits, matches: number) => {
    let wins = 0;
    for (let i = 0; i < matches; i++) {
      const all = setup(4, 7000 + i, "full");
      const me = i % 4;
      const rng = createRng(i);
      const { result } = playMatch(game, {
        setup: { ...all, seats: all.seats.map((s) => ({ ...s, bot: s.id !== me })) },
        human: ({ state }, seat) =>
          play(state as State, (state as State).players.find((p) => p.seat === seat) as Player, h, rng),
      });
      if (result?.[0]?.seat === me) wins++;
    }
    return wins / matches;
  };

  it("lets a player who is twice as good win often, but not always", () => {
    const { aim, notice, react, sense } = HABITS.normal;
    const wins = share({ aim: aim / 2, notice: notice * 2, react: react / 2, sense: Math.min(1, sense * 1.5) }, 60);
    expect(wins).toBeGreaterThan(0.35);
    expect(wins).toBeLessThan(0.85);
  }, 60_000);

  it("lets a weak player win less often than the others", () => {
    expect(share(HABITS.easy, 40)).toBeLessThan(0.25);
  }, 60_000);
});
