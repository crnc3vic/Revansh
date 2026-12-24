import { createRng, type GameEvent, type Input, input, NO_INPUT, STEP } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import game from "./index.ts";
import { type Charge, create, isOpen, type Player, type State, step } from "./sim/index.ts";
import { BAG, RULES } from "./sim/rules.ts";
import {
  at,
  BOX,
  COLS,
  FLOOR,
  fallTime,
  GONE,
  layTable,
  MID_C,
  MID_R,
  RIBBON,
  ROWS,
  SPAWNS,
  TABLES,
  WALL,
} from "./sim/tables.ts";

/** An empty table in open play, with everyone parked in a corner. */
function playing(count = 2, length: "quick" | "full" = "quick"): State {
  const state = create(setup(count, 1, length));
  // The match shuffles this list. Here seat 0 comes first, to keep the tests readable.
  state.players.sort((a, b) => a.seat - b.seat);
  while (state.phase === "ready") step(state, [], () => {});
  state.cells = state.cells.map(() => FLOOR);
  state.players.forEach((p, i) => {
    const [c, r] = SPAWNS[i] as readonly [number, number];
    Object.assign(p, { x: c, y: r });
  });
  return state;
}

function run(state: State, seconds: number, inputs: Input[] = []): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < seconds / STEP; i++) step(state, inputs, (e) => events.push(e));
  return events;
}

const player = (state: State, i: number) => state.players[i] as Player;
const charge = (owner: number, c: number, r: number, part: Partial<Charge> = {}): Charge => ({
  owner,
  by: owner,
  c,
  r,
  reach: 2,
  fuse: 0.01,
  age: 1,
  lit: false,
  arms: [0, 0, 0, 0],
  ...part,
});
const types = (events: GameEvent[]) => events.map((e) => e.type);

describe.each(TABLES)("table $id", (table) => {
  const cells = layTable(table, createRng(1), false);
  const ring = (c: number, r: number) => Math.min(c, r, COLS - 1 - c, ROWS - 1 - r);

  it("lets everyone walk to the middle, however much has fallen", () => {
    for (let gone = 0; gone <= MID_R; gone++) {
      const seen = new Set([at(MID_C, MID_R)]);
      for (const i of seen) {
        const [c, r] = [i % COLS, Math.floor(i / COLS)];
        for (const [x, y] of [
          [c + 1, r],
          [c - 1, r],
          [c, r + 1],
          [c, r - 1],
        ] as const)
          if (ring(x, y) >= gone && cells[at(x, y)] === FLOOR) seen.add(at(x, y));
      }
      const all = cells.flatMap((k, i) => (k === FLOOR && ring(i % COLS, Math.floor(i / COLS)) >= gone ? [i] : []));
      expect(
        all.filter((i) => !seen.has(i)),
        `after ${gone} rings`,
      ).toEqual([]);
    }
  });

  it("gives every start square room to drop a charge and get out of its way", () => {
    const full = layTable(table, createRng(3), true);
    for (const [c, r] of SPAWNS) {
      const free = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].filter(
        ([dx, dy]) =>
          ring(c + (dx as number), r + (dy as number)) >= 0 &&
          full[at(c + (dx as number), r + (dy as number))] === FLOOR,
      );
      expect(free.some(([x]) => x !== 0) && free.some(([, y]) => y !== 0), `start ${c}, ${r}`).toBe(true);
    }
  });

  it("is the same from every corner", () => {
    const full = layTable(table, createRng(9), true);
    full.forEach((kind, i) => {
      const [c, r] = [i % COLS, Math.floor(i / COLS)];
      expect(full[at(COLS - 1 - c, r)]).toBe(kind);
      expect(full[at(c, ROWS - 1 - r)]).toBe(kind);
    });
  });
});

describe("walking", () => {
  it("goes up when the stick goes up", () => {
    const state = playing();
    Object.assign(player(state, 0), { x: 5, y: 5 });
    run(state, 0.3, [input({ y: 1 })]);
    expect(player(state, 0).y).toBeLessThan(4.5);
  });

  it("takes a corner that is pressed a little late", () => {
    const state = playing();
    state.cells = state.cells.map((_, i) => (Math.floor(i / COLS) === 5 || i % COLS === 6 ? FLOOR : WALL));
    Object.assign(player(state, 0), { x: 6.4, y: 5 });
    run(state, 0.5, [input({ y: 1 })]);
    expect(player(state, 0).x).toBe(6);
    expect(player(state, 0).y).toBeLessThan(4);
  });

  it("stops at walls, boxes and charges", () => {
    for (const block of [WALL, BOX, RIBBON, GONE, "charge"] as const) {
      const state = playing();
      Object.assign(player(state, 0), { x: 5, y: 5 });
      if (block === "charge") state.charges = [charge(1, 7, 5, { fuse: 9 })];
      else state.cells[at(7, 5)] = block;
      run(state, 1, [input({ x: 1 })]);
      expect(player(state, 0).x).toBe(6);
    }
  });

  it("can leave the charge that was just dropped, but not return to it", () => {
    const state = playing();
    Object.assign(player(state, 0), { x: 5, y: 5 });
    run(state, STEP, [input({ x: 1, pressedA: true })]);
    run(state, 0.4, [input({ x: 1 })]);
    expect(player(state, 0).x).toBeGreaterThan(6);
    run(state, 1, [input({ x: -1 })]);
    expect(player(state, 0).x).toBe(6);
  });
});

describe("charges", () => {
  it("cannot be dropped beyond the limit", () => {
    const state = playing();
    for (let i = 0; i < 80; i++) step(state, [input({ x: 1, pressedA: true })], () => {});
    expect(state.charges).toHaveLength(RULES.charges);
  });

  it("stop at walls, and break one box in each direction", () => {
    const state = playing();
    state.cells[at(6, 5)] = WALL;
    state.cells[at(4, 5)] = BOX;
    state.cells[at(3, 5)] = BOX;
    Object.assign(player(state, 0), { x: 7, y: 5 });
    state.charges = [charge(1, 5, 5)];
    run(state, 0.1);
    expect([state.cells[at(6, 5)], state.cells[at(4, 5)], state.cells[at(3, 5)]]).toEqual([WALL, FLOOR, BOX]);
    expect(player(state, 0).alive).toBe(true);
  });

  it("leave a parcel where a box had a ribbon", () => {
    const state = playing();
    state.cells[at(6, 5)] = RIBBON;
    state.charges = [charge(0, 5, 5)];
    run(state, 0.1);
    expect(state.parcels).toEqual([{ c: 6, r: 5 }]);
  });

  it.each([
    [0, 1],
    [1, 0],
  ])("turn seat %i's fire on seat %i's charge into a steal", (thief, owner) => {
    const state = playing(3);
    Object.assign(player(state, 2), { x: 8, y: 5 });
    state.charges = [charge(owner, 6, 5, { fuse: 2 }), charge(thief, 5, 5)];
    const events = run(state, RULES.chain + 0.1);
    expect(types(events)).toContain("steal");
    expect(player(state, 2).alive).toBe(false);
    expect(player(state, thief).score).toBe(1);
    expect(player(state, owner).score).toBe(0);
  });

  it("stay with their owner when two fires are equally near", () => {
    const state = playing(4);
    state.charges = [charge(2, 6, 5, { fuse: 2 }), charge(0, 5, 5), charge(1, 7, 5)];
    run(state, 0.05);
    expect(state.charges.map((b) => b.owner)).toEqual([2]);
  });
});

describe("knockouts", () => {
  it.each([
    [0, 1],
    [1, 0],
  ])("give the point to seat %i when seat %i burns", (by, victim) => {
    const state = playing();
    Object.assign(player(state, victim), { x: 6, y: 5 });
    state.charges = [charge(by, 5, 5)];
    run(state, 0.1);
    expect(player(state, by).score).toBe(1);
    expect(player(state, victim).alive).toBe(false);
  });

  it("score for both when two rivals' fires meet, and let two players burn each other", () => {
    const state = playing(3);
    Object.assign(player(state, 2), { x: 6, y: 5 });
    state.charges = [charge(0, 5, 5), charge(1, 7, 5)];
    run(state, 0.1);
    expect(state.players.map((p) => p.score)).toEqual([1, 1, 0]);

    const duel = playing();
    Object.assign(player(duel, 0), { x: 6, y: 5 });
    Object.assign(player(duel, 1), { x: 10, y: 5 });
    duel.charges = [charge(1, 5, 5), charge(0, 11, 5)];
    run(duel, 0.1);
    expect(duel.players.map((p) => [p.score, p.alive])).toEqual([
      [1, false],
      [1, false],
    ]);
  });

  it("are worth more against the leader, and cost a point for your own fire", () => {
    const state = playing();
    player(state, 1).score = 3;
    Object.assign(player(state, 1), { x: 6, y: 5 });
    state.charges = [charge(0, 5, 5)];
    run(state, 0.1);
    expect(player(state, 0).score).toBe(RULES.leaderKnockout);
    Object.assign(player(state, 0), { x: 6, y: 5 });
    state.blasts = [];
    state.charges = [charge(0, 5, 5)];
    run(state, 0.1);
    expect(player(state, 0).score).toBe(RULES.leaderKnockout - RULES.ownGoal);
  });

  it("count double in the last of several rounds", () => {
    const state = playing(2, "full");
    state.round = RULES.rounds - 1;
    Object.assign(player(state, 1), { x: 6, y: 5 });
    state.charges = [charge(0, 5, 5)];
    run(state, 0.1);
    expect(player(state, 0).score).toBe(2);
  });

  it.each([
    [[5, 6], false],
    [[5], true],
  ])("reach someone between two squares only when both burn: %j", (rows, alive) => {
    const state = playing();
    Object.assign(player(state, 1), { x: 6.5, y: 5 });
    // From above: one column of fire for each square.
    state.charges = rows.map((_, i) => charge(0, 6 + i, 4));
    run(state, 0.1);
    expect(player(state, 1).alive).toBe(alive);
  });

  it("give the same score whoever comes first in the list", () => {
    for (const turn of [false, true]) {
      const state = playing();
      Object.assign(player(state, 0), { x: 5, y: 5 });
      Object.assign(player(state, 1), { x: 6, y: 5 });
      state.charges = [charge(0, 5, 5)];
      if (turn) state.players.reverse();
      run(state, 0.1);
      expect(state.players.find((p) => p.seat === 0)?.score).toBe(0);
    }
  });

  it("bring you back in open play, safe for a moment", () => {
    const state = playing();
    Object.assign(player(state, 1), { x: 6, y: 5, trick: "hop", reach: 4 });
    state.charges = [charge(0, 5, 5)];
    run(state, 0.1);
    expect(player(state, 1)).toMatchObject({ alive: false, trick: null, reach: 3 });
    run(state, RULES.returnAfter + 0.1);
    expect(player(state, 1).alive).toBe(true);
    state.charges = [charge(0, Math.round(player(state, 1).x), Math.round(player(state, 1).y))];
    run(state, 0.1);
    expect(player(state, 1).alive).toBe(true);
  });
});

describe("tricks", () => {
  const holding = (trick: Player["trick"]) => {
    const state = playing();
    Object.assign(player(state, 0), { x: 5, y: 5, dir: 0, trick });
    return state;
  };
  const use = [input({ pressedB: true })];

  it("hop over a wall, once", () => {
    const state = holding("hop");
    state.cells[at(6, 5)] = WALL;
    run(state, STEP, use);
    run(state, RULES.hopSeconds + 0.05);
    expect(player(state, 0)).toMatchObject({ x: 7, y: 5, trick: null });
    run(state, STEP, use);
    run(state, 0.5);
    expect(player(state, 0).x).toBe(7);
  });

  it("count when they are pressed while a knockout stops the match", () => {
    const state = holding("hop");
    state.freeze = STEP * 3;
    run(state, STEP, use);
    run(state, 0.1);
    expect(player(state, 0).trick).toBeNull();
  });

  it("keep the hop when there is nowhere to land", () => {
    const state = holding("hop");
    state.cells[at(7, 5)] = WALL;
    expect(types(run(state, STEP, use))).toContain("nope");
    expect(player(state, 0).trick).toBe("hop");
  });

  it("snuff charges nearby and no others", () => {
    const state = holding("snuff");
    state.charges = [charge(1, 7, 5, { fuse: 1 }), charge(1, 8, 5, { fuse: 1 })];
    run(state, STEP, use);
    expect(state.charges.map((b) => b.c)).toEqual([8]);
  });

  it("spark only your own charges", () => {
    const state = holding("spark");
    state.charges = [charge(0, 12, 5, { fuse: 2 }), charge(1, 12, 9, { fuse: 2 })];
    run(state, STEP, use);
    expect(state.charges.map((b) => b.owner)).toEqual([1]);
    expect(state.blasts).toHaveLength(1);
  });
});

describe("parcels", () => {
  it("give what the phone promised, and the TV events do not tell", () => {
    const state = playing();
    const me = player(state, 0);
    me.bag = ["spark", "reach"];
    expect(game.controls(state, 0, "en")).toMatchObject({ b: "Trick", bOff: true, note: "Next: Spark" });
    expect(JSON.stringify(game.controls(state, 1, "en"))).not.toContain("Spark");
    state.parcels = [{ c: me.x, r: me.y }];
    const events = run(state, STEP);
    expect(me.trick).toBe("spark");
    expect(game.controls(state, 0, "en")).toMatchObject({ b: "Spark", bOff: false, note: "Next: Long cord" });
    expect(JSON.stringify(events).toLowerCase()).not.toContain("spark");
  });

  it("go to the nearer of two players, whatever their seats", () => {
    for (const near of [0, 1]) {
      const state = playing();
      Object.assign(player(state, near), { x: 5.2, y: 5 });
      Object.assign(player(state, 1 - near), { x: 4.6, y: 5 });
      state.parcels = [{ c: 5, r: 5 }];
      run(state, STEP);
      expect(player(state, near).stats.parcels).toBe(1);
      expect(player(state, 1 - near).stats.parcels).toBe(0);
    }
  });

  it("come from the same bag for everyone", () => {
    for (const p of create(setup(8)).players) expect([...p.bag].sort()).toEqual([...BAG].sort());
  });
});

describe("lights out", () => {
  const dark = (count = 2) => {
    const state = playing(count);
    state.phase = "lights";
    state.clock = 0;
    return state;
  };

  it("clears the boxes and brings everyone back", () => {
    const state = playing();
    state.cells[at(4, 4)] = BOX;
    Object.assign(player(state, 1), { alive: false, wait: 2 });
    state.clock = RULES.playSecondsQuick;
    run(state, STEP);
    expect(state.phase).toBe("lights");
    expect(isOpen(state, 4, 4)).toBe(true);
    expect(player(state, 1).alive).toBe(true);
  });

  it("gives the last one standing the bonus, and keeps nobody waiting for more than 20 seconds", () => {
    const state = dark();
    Object.assign(player(state, 0), { x: MID_C, y: MID_R });
    run(state, RULES.firstFall + 0.1);
    expect(player(state, 1).out).toBe(true);
    expect(state).toMatchObject({ phase: "won", standing: player(state, 0).seat });
    expect(player(state, 0).score).toBe(RULES.lastStanding);
    // Out at once, a player waits for the rest of this round, the table and the next start.
    const pause = RULES.wonSeconds + RULES.tableSeconds + RULES.readySeconds;
    expect(fallTime(MID_C, MID_R) + pause).toBeLessThanOrEqual(20);
  });

  it("gives nobody the bonus when all fall together, equally far out", () => {
    const state = dark();
    run(state, RULES.firstFall + 0.1);
    expect(state).toMatchObject({ phase: "won", standing: null });
  });

  it("settles a tie with a decider between the tied players only", () => {
    const state = dark(3);
    state.players.forEach((p, i) => {
      p.score = i === 1 ? 0 : 5;
    });
    state.phase = "table";
    state.clock = RULES.tableSeconds;
    run(state, STEP);
    expect(state.decider).toEqual([0, 2]);
    expect(player(state, 1).out).toBe(true);
    run(state, 30);
    const table = game.result(state);
    expect(table?.map((s) => s.score)).toEqual([5, 5, 0]);
    expect(table?.[0]?.seat).toBe(state.standing);
  });
});

it("is won more often by better players", () => {
  let wins = 0;
  const matches = 28;
  for (let seed = 0; seed < matches; seed++) {
    const all = setup(4, seed, "full");
    const skilled = seed % 4;
    const rng = createRng(seed);
    const { result } = playMatch(game, {
      setup: { ...all, seats: all.seats.map((s) => ({ ...s, bot: s.id !== skilled })) },
      skill: "easy",
      human: (match, seat) => game.bot(match.state, seat, "hard", rng),
    });
    if (result?.[0]?.seat === skilled) wins++;
  }
  // Pure chance would give 25%.
  expect(wins / matches).toBeGreaterThan(0.45);
});

it("stands still without input", () => {
  const state = playing();
  const { x, y } = player(state, 0);
  run(state, 1, [NO_INPUT]);
  expect(player(state, 0)).toMatchObject({ x, y });
});
