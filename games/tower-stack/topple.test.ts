import { type GameEvent, type Input, input, Match, STEP } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import { bot } from "./bots.ts";
import game from "./index.ts";
import { type Block, create, hookY, type Player, type State, shakeAt, step, worth } from "./sim/index.ts";
import { type Body, simulate } from "./sim/physics.ts";
import { BELT, PIECES } from "./sim/pieces.ts";
import { RULES } from "./sim/rules.ts";
import { type SiteId, shuntAt } from "./sim/sites.ts";

const SUITCASE = 0;
const SKIS = 2;

/** A round that has just begun to play, on the base that the test needs. */
function table(site: SiteId = "trolley", count = 2, length: "quick" | "full" = "full"): State {
  for (let seed = 1; ; seed++) {
    const state = create(setup(count, seed, length));
    if (state.sites[0] !== site) {
      if (length === "full" && site !== "trolley") {
        // Only the first round has a fixed base, so skip to the round with this one.
        while (state.sites[state.round] !== site) {
          state.phase = "payout";
          state.clock = 0;
          run(state, STEP);
        }
      } else continue;
    }
    while (state.phase === "ready") run(state, STEP);
    return state;
  }
}

function run(state: State, seconds: number, inputs: (Input | undefined)[] = []): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < Math.round(seconds / STEP); i++) step(state, inputs as Input[], (e) => events.push(e));
  return events;
}

const types = (events: GameEvent[]) => events.map((e) => e.type);
const only = (seat: number, part: Partial<Input>) => {
  const all: Input[] = [];
  all[seat] = input(part);
  return all;
};
const player = (state: State, seat: number) => state.players.find((p) => p.seat === seat) as Player;

let nextId = 500;
/** Puts a piece into the world. It already counts as standing, unless told otherwise. */
function put(state: State, seat: number, x: number, y: number, part: Partial<Block> = {}): Block {
  const piece = PIECES[part.piece ?? SUITCASE] as (typeof PIECES)[number];
  const block: Block = {
    id: nextId++ % 900,
    seat,
    piece: part.piece ?? SUITCASE,
    where: "tower",
    stood: 9,
    gone: 0,
    corners: piece.corners,
    radius: piece.radius,
    x,
    y,
    angle: 0,
    vx: 0,
    vy: 0,
    spin: 0,
    im: 1 / piece.mass,
    ii: 1 / piece.inertia,
    group: 1,
    grip: 0,
    spring: 0,
    ...part,
  };
  state.blocks.push(block);
  return block;
}

/** A straight stack of suitcases, from the base up. Seats take turns. */
const stack = (state: State, count: number, x = 0, seats = [0, 1]) =>
  Array.from({ length: count }, (_, i) => put(state, seats[i % seats.length] as number, x, 0.8 + i * 1.6));

describe("physics", () => {
  const rules = { gravity: RULES.gravity, fallSpeed: RULES.fallSpeed, friction: RULES.friction };

  it("keeps a straight stack of twelve pieces still for half a minute", () => {
    const state = table();
    const world = { bodies: [...state.bases, ...stack(state, 12)] as Body[], memory: [] };
    for (let i = 0; i < 1800; i++) simulate(world, STEP, rules, () => {});
    const top = world.bodies.at(-1) as Body;
    expect(top.x).toBeCloseTo(0, 1);
    expect(top.y).toBeCloseTo(0.8 + 11 * 1.6, 0);
  });

  it("tips a piece whose middle is outside its support, and not one whose middle is inside", () => {
    for (const [x, stays] of [
      [1, true],
      [1.5, false],
    ] as const) {
      const state = table();
      put(state, 0, 0, 0.8);
      const piece = put(state, 1, x, 2.4);
      run(state, 2);
      expect(piece.where === "tower" && piece.y > 2, `at ${x}`).toBe(stays);
    }
  });

  it("gives the mirrored result for a mirrored tower", () => {
    const ends = [1, -1].map((side) => {
      const state = table();
      put(state, 0, 0.4 * side, 0.8);
      const piece = put(state, 1, 1.9 * side, 2.4);
      run(state, 0.6);
      return piece.x * side;
    });
    expect(ends[0]).toBeCloseTo(ends[1] as number, 1);
  });

  it("holds every piece of the belt on every turn, without sinking or jumping", () => {
    for (const index of new Set(BELT))
      for (let turn = 0; turn < 4; turn++) {
        const state = table();
        const piece = put(state, 0, 0, 3.2, { piece: index, angle: (turn * Math.PI) / 2, where: "air", stood: 0 });
        run(state, 4);
        expect(piece.where, `${PIECES[index]?.id}, turn ${turn}`).toBe("tower");
        expect(piece.y).toBeGreaterThan(0.34);
        expect(Math.hypot(piece.vx, piece.vy)).toBeLessThan(0.05);
      }
  });
});

describe("the hook", () => {
  it("moves with the stick and stays near the base", () => {
    const state = table();
    run(state, 3, only(0, { x: 1 }));
    expect(player(state, 0).x).toBeCloseTo(state.edge);
  });

  it("turns by a quarter with each press, and drops what it shows", () => {
    const state = table();
    run(state, STEP, only(0, { pressedA: true }));
    run(state, 0.2);
    run(state, STEP, only(0, { pressedB: true }));
    const piece = state.blocks[0] as Block;
    expect(piece.angle).toBeCloseTo(Math.PI / 2, 1);
    expect(piece.piece).toBe(state.belt[0]);
    expect(player(state, 0).turn).toBe(0);
  });

  it("has nothing to drop until the next piece arrives", () => {
    const state = table();
    const press = only(0, { pressedB: true });
    run(state, 0.5, press);
    expect(state.blocks.length).toBe(1);
  });

  it("gives everyone the same number of pieces, however fast they are", () => {
    const state = table("trolley", 2);
    const beat = RULES.nextBase + 2 * RULES.nextPerPlayer;
    // One drops at once, the other always waits for a second.
    for (let t = 0; t < beat * 6; t += STEP) {
      const slow = player(state, 1);
      const inputs: Input[] = [input({ pressedB: true }), input({ pressedB: slow.held > 1 })];
      state.blocks = [];
      step(state, inputs, () => {});
    }
    expect(Math.abs(player(state, 0).stats.dropped - player(state, 1).stats.dropped)).toBeLessThanOrEqual(1);
  });

  it("gives everyone the same pieces in the same order", () => {
    const state = table();
    const seen: number[][] = [[], []];
    for (let t = 0; t < 12; t += STEP) {
      step(state, [input({ pressedB: true }), input({ pressedB: state.time > 1 })], () => {});
      for (const b of state.blocks) seen[b.seat]?.push(b.piece);
      state.blocks = [];
    }
    const count = Math.min(seen[0]?.length ?? 0, seen[1]?.length ?? 0);
    expect(count).toBeGreaterThan(2);
    expect(seen[0]?.slice(0, count)).toEqual(seen[1]?.slice(0, count));
  });

  it("waits for a free way when two drop into each other, and lets both go", () => {
    const state = table("trolley", 2);
    for (const p of state.players) Object.assign(p, { x: 0, row: 0 });
    const both = [input({ pressedB: true }), input({ pressedB: true })];
    run(state, STEP, both);
    expect(state.blocks.length).toBe(1);
    run(state, RULES.waitForWay);
    expect(state.blocks.length).toBe(2);
  });

  it("hangs above the tower, so that a piece never starts inside it", () => {
    const state = table();
    stack(state, 7);
    run(state, 3);
    expect(hookY(state, player(state, 0))).toBeGreaterThan(7 * 1.6 + 2.5);
  });
});

describe("points", () => {
  it("pays a piece once it has stood for a moment, by its height", () => {
    const state = table();
    stack(state, 3);
    const piece = put(state, 0, 0, 5.6, { where: "tower", stood: 0 });
    const before = player(state, 0).score;
    expect(types(run(state, RULES.firmSeconds - 0.2))).not.toContain("firm");
    expect(types(run(state, 0.4))).toContain("firm");
    expect(player(state, 0).score - before).toBe(6);
    expect(worth(piece)).toBe(6);
    run(state, 3);
    expect(player(state, 0).score - before).toBe(6);
  });

  it("pays what stands again at the end, and nothing for the platform or the air", () => {
    const state = table();
    stack(state, 2, 0, [0]);
    put(state, 1, -9, RULES.floor + 0.8);
    state.clock = STEP / 2;
    run(state, RULES.settleSeconds - 0.3);
    put(state, 1, 0, 9, { where: "air" });
    run(state, 0.4);
    expect(state.phase).toBe("payout");
    expect(player(state, 0).score).toBe(1 + 2);
    expect(player(state, 1).score).toBe(0);
  });

  it("does not pay a tower that falls after the clock has run out", () => {
    const state = table();
    put(state, 0, 0, 0.8);
    const falling = put(state, 1, state.half + 1.4, 1.1);
    state.clock = STEP / 2;
    run(state, RULES.settleSeconds + 0.1);
    expect(state.phase).toBe("payout");
    expect(falling.where).toBe("lost");
    expect(player(state, 1).score).toBe(0);
  });

  it("closes the hooks with the clock: a press in the last step counts, one step later does not", () => {
    for (const [left, drops] of [
      [STEP * 1.5, 1],
      [STEP * 0.5, 1],
      [0, 0],
    ] as const) {
      const state = table();
      if (left > 0) state.clock = left;
      else {
        state.clock = STEP / 2;
        run(state, STEP);
      }
      run(state, STEP, only(0, { pressedB: true }));
      expect(state.blocks.length, `${left} s left`).toBe(drops);
    }
  });

  it("loses a piece that touches the platform, even when it leans on the tower", () => {
    const state = table();
    const x = -state.half - 0.9;
    const piece = put(state, 0, x, -0.4, { piece: SKIS, angle: Math.PI / 2 - 0.2 });
    run(state, 1.5);
    expect(piece.where).toBe("lost");
  });
});

describe("the bell", () => {
  /** The number of suitcases that reaches the line. */
  const tall = (state: State) => Math.ceil(state.bell / 1.6);

  it("rings when a calm piece holds the line, ends the round and pays a bonus", () => {
    const state = table();
    const pieces = stack(state, tall(state));
    const owner = (pieces.at(-1) as Block).seat;
    const early = run(state, RULES.bellHold - 0.2);
    expect(types(early)).toContain("touch");
    expect(types(early)).not.toContain("bell");
    const events = run(state, 0.4);
    expect(events.find((e) => e.type === "bell")?.seat).toBe(owner);
    expect(state.phase).toBe("payout");
    const sum = pieces.filter((b) => b.seat === owner).reduce((total, b) => total + worth(b), 0);
    expect(player(state, owner).score).toBe(sum + RULES.bellBonus);
  });

  it("does not ring for a piece that only flies past", () => {
    const state = table();
    put(state, 0, 0, state.bell + 1, { where: "air" });
    expect(types(run(state, 1.5))).not.toContain("touch");
  });

  it("goes to the higher of two pieces, whatever their order", () => {
    for (const order of [
      [0, 1],
      [1, 0],
    ]) {
      const state = table();
      const n = tall(state);
      for (const seat of order) stack(state, seat === 0 ? n : n + 1, seat === 0 ? -1.8 : 1.8, [seat]);
      // Let both stacks come to rest under a line that is out of reach, then lower it on both at once.
      const line = state.bell;
      state.bell = 99;
      run(state, 1);
      state.bell = line;
      const bell = run(state, RULES.bellHold + 0.1).find((e) => e.type === "bell");
      expect(bell?.seat).toBe(1);
    }
  });

  it("stays with the piece that held the line, when a rival drops one on top at the last moment", () => {
    const state = table();
    const n = tall(state);
    stack(state, n, 0, [0]);
    const events = run(state, RULES.bellHold - 0.4);
    put(state, 1, 0, 0.8 + n * 1.6, { stood: 0 });
    events.push(...run(state, 0.5));
    expect(events.find((e) => e.type === "bell")?.seat).toBe(0);
    expect(types(events)).not.toContain("tick");
  });

  it("does not ring after the clock has run out", () => {
    const state = table();
    stack(state, tall(state));
    state.clock = RULES.bellHold - 0.1;
    expect(types(run(state, RULES.bellHold + 1))).not.toContain("bell");
  });
});

describe("the bases", () => {
  it("lets skis bridge the gap between two carts, and swallows a briefcase", () => {
    const state = table("carts");
    const skis = put(state, 0, 0, 0.5, { piece: SKIS });
    run(state, 1);
    expect(skis.where).toBe("tower");
    const other = table("carts");
    const small = put(other, 0, 0, 0.6, { piece: 4 });
    run(other, 2);
    expect(small.where).toBe("lost");
  });

  it("tips the scales towards the heavier side, and never too far", () => {
    const state = table("scales");
    for (const y of [1, 3, 5]) put(state, 0, state.half - 1.2, y, { piece: 1 });
    run(state, 2);
    expect(state.bases[0]?.angle).toBeLessThan(-0.02);
    expect(state.bases[0]?.angle).toBeGreaterThan(-0.2);
  });

  it("stops the shunter without a jolt when the clock runs out", () => {
    const end = RULES.playSeconds;
    expect(Math.abs(shuntAt(end) - shuntAt(end - STEP)) / STEP).toBeLessThan(0.05);
  });

  it("carries the luggage along on the shunter", () => {
    const state = table("shunter");
    const piece = put(state, 0, 0, 0.8);
    let far = 0;
    for (let i = 0; i < 300; i++) {
      run(state, STEP);
      far = Math.max(far, Math.abs(state.bases[0]?.x ?? 0));
      expect(Math.abs(piece.x - (state.bases[0]?.x ?? 0))).toBeLessThan(0.4);
    }
    expect(far).toBeGreaterThan(1);
  });

  it("shakes only while a train passes, and ends where it began", () => {
    const at = RULES.trains[0];
    expect(shakeAt(at - 0.1)).toBe(0);
    expect(Math.abs(shakeAt(at + 1.1))).toBeGreaterThan(0);
    expect(shakeAt(at + RULES.trainSeconds + 0.1)).toBe(0);
    const state = table();
    const events = types(run(state, at + RULES.trainSeconds + 0.5));
    expect(events).toContain("warning");
    expect(events).toContain("train");
    expect(state.bases[0]?.x).toBeCloseTo(0, 5);
  });

  it("knocks over a thin tower with a train, and not a wide one", () => {
    const thin = table();
    put(thin, 0, -1, 2.35, { piece: SKIS, angle: Math.PI / 2 });
    put(thin, 0, -1, 7, { piece: SKIS, angle: Math.PI / 2 });
    const wide = table();
    const flat = [-2.45, 0, 2.45].flatMap((x) => stack(wide, 3, x));
    for (const state of [thin, wide]) {
      state.time = RULES.trains[2] - 0.1;
      run(state, RULES.trainSeconds + 1.5);
    }
    expect(thin.blocks.some((b) => b.where === "tower" && b.y > 5)).toBe(false);
    expect(flat.every((b) => b.where === "tower")).toBe(true);
  });
});

describe("a match", () => {
  it("plays every base once, starting with the trolley, and the line rises", () => {
    const state = create(setup(4, 3, "full"));
    expect(state.sites[0]).toBe("trolley");
    expect([...state.sites].sort()).toEqual(["carts", "scales", "shunter", "trolley"]);
    expect([...RULES.bell]).toEqual([...RULES.bell].sort((a, b) => a - b));
  });

  it("decides a tie by the exact heights", () => {
    const state = create(setup(3, 1));
    state.phase = "over";
    state.players.forEach((p) => {
      Object.assign(p, { score: 50, exact: p.seat === 1 ? 50.4 : 50.1 });
    });
    expect(game.result(state)?.[0]?.seat).toBe(1);
  });

  it("is won more often, but not always, by a clearly better player", () => {
    let wins = 0;
    const matches = 32;
    for (let seed = 1; seed <= matches; seed++) {
      const star = seed % 4;
      const mixed = {
        ...game,
        bot: (state: Readonly<State>, seat: number) =>
          bot(state, player(state as State, seat), seat === star ? "hard" : "normal"),
      };
      const match = new Match(mixed, setup(4, seed, "full"));
      while (!match.result)
        match.step(
          () => input({}),
          () => {},
        );
      if (match.result[0]?.seat === star) wins++;
    }
    expect(wins / matches).toBeGreaterThan(0.34);
    expect(wins / matches).toBeLessThan(0.9);
  });

  it("reaches the bell in most rounds between bots", () => {
    let bells = 0;
    for (let seed = 1; seed <= 6; seed++)
      bells += playMatch(game, { setup: setup(4, seed, "full") }).events.get("bell") ?? 0;
    expect(bells).toBeGreaterThan(9);
  });
});
