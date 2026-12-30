import { createRng, type GameEvent, type Input, input, NO_INPUT, type Skill, STEP } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import { LEVELS, play } from "./bots.ts";
import game from "./index.ts";
import {
  begin,
  create,
  goal,
  hideRounds,
  inHand,
  isPot,
  open,
  type Player,
  result,
  type State,
  step,
} from "./sim/index.ts";
import { COLUMNS, ISLANDS, type IslandId, middle, ROWS } from "./sim/islands.ts";
import { type JarKind, MODES, type Mode, POWERS, RULES } from "./sim/rules.ts";

const at = <T>(list: readonly T[], i: number) => list[i] as T;
const who = (state: State, seat: number): Player => at(state.players, seat);

/** A round that has just begun. The first players stand where the test puts them, the others in far corners. */
function fight(
  count: number,
  places: readonly [number, number, number?][],
  { mode = "last" as Mode, island = "theWell" as IslandId, help = false, seed = 1 } = {},
): State {
  const state = create(setup(count, seed, "full"));
  state.order[0] = ISLANDS.findIndex((i) => i.id === island);
  begin(state, mode, help);
  while (state.phase !== "fight") step(state, [], () => {});
  state.nextJar = 999;
  const corners: [number, number][] = [
    [-12, -9],
    [12, -9],
    [-12, 9],
    [12, 9],
    [-7, -9],
    [7, -9],
    [-7, 9],
    [7, 9],
  ];
  state.players.forEach((p, i) => {
    const [x, y, dir = 0] = places[i] ?? at(corners, i);
    Object.assign(p, { x, y, dir, vx: 0, vy: 0, tray: false });
  });
  return state;
}

/** Plays for some seconds. `inputs` holds for the whole time, but presses count only in the first step. */
function run(state: State, seconds: number, inputs: readonly Input[] = []): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < Math.round(seconds / STEP); i++) {
    const now = i === 0 ? inputs : inputs.map((n) => (n ? { ...n, pressedA: false, pressedB: false } : NO_INPUT));
    step(state, now, (e) => events.push(e));
  }
  return events;
}

const THROW = input({ a: true, pressedA: true });
const DASH = input({ b: true, pressedB: true });
const types = (events: readonly GameEvent[]) => events.map((e) => e.type);
const outs = (events: readonly GameEvent[]) => events.filter((e) => e.type === "out").map((e) => [e.seat, e.text]);

describe.each(ISLANDS)("island $id", (island) => {
  const free = (i: number) => ".=".includes(island.tiles[i] as string);

  it("is fair to both sides", () => {
    expect(island.tiles).toHaveLength(COLUMNS * ROWS);
    const flip = [...island.tiles].map((_, i) => {
      const c = COLUMNS - 1 - (i % COLUMNS);
      const r = Math.floor(i / COLUMNS);
      return { mirrored: r * COLUMNS + c, turned: (ROWS - 1 - r) * COLUMNS + c };
    });
    const same = (key: "mirrored" | "turned") =>
      [...island.tiles].every((t, i) => t === island.tiles[at(flip, i)[key]]);
    expect(same("mirrored") || same("turned")).toBe(true);
  });

  it("lets a player walk to every place", () => {
    const start = [...island.tiles].findIndex((_, i) => free(i));
    const seen = new Set([start]);
    for (const i of seen) {
      const c = i % COLUMNS;
      for (const j of [c > 0 ? i - 1 : -1, c < COLUMNS - 1 ? i + 1 : -1, i - COLUMNS, i + COLUMNS])
        if (j >= 0 && j < COLUMNS * ROWS && free(j)) seen.add(j);
    }
    expect(seen.size).toBe(island.floor.length);
  });

  it("has no path beside water or a drop that is only one tile wide", () => {
    const tile = (c: number, r: number) =>
      c < 0 || r < 0 || c >= COLUMNS || r >= ROWS ? "" : (island.tiles[r * COLUMNS + c] as string);
    const floor = (c: number, r: number) => tile(c, r) === "." || tile(c, r) === "=";
    const square = (c: number, r: number) => floor(c, r) && floor(c + 1, r) && floor(c, r + 1) && floor(c + 1, r + 1);
    const around = [-1, 0, 1].flatMap((dc) => [-1, 0, 1].map((dr) => [dc, dr] as const));
    const narrow = [...island.tiles].flatMap((_, i) => {
      const c = i % COLUMNS;
      const r = Math.floor(i / COLUMNS);
      const wet = around.some(([dc, dr]) => "~_".includes(tile(c + dc, r + dr) || "."));
      const wide = square(c, r) || square(c - 1, r) || square(c, r - 1) || square(c - 1, r - 1);
      return floor(c, r) && wet && !wide ? [[c, r]] : [];
    });
    expect(narrow).toEqual([]);
  });

  it("has ground inside the smallest line", () => {
    const inside = island.floor.filter((s) => Math.abs(s.x) < RULES.lineSmallX && Math.abs(s.y) < RULES.lineSmallY);
    expect(inside.length).toBeGreaterThanOrEqual(6);
  });
});

describe("a slipper", () => {
  it("flies out, turns round and comes back to the hand", () => {
    const state = fight(3, [[-10, 5]]);
    const events = run(state, 0.3, [THROW]);
    expect(types(events)).toContain("throw");
    expect(inHand(state, who(state, 0))).toBe(0);
    expect(types(run(state, 1))).toContain("catch");
    expect(inHand(state, who(state, 0))).toBe(1);
  });

  it("puts a rival out on the way there", () => {
    const state = fight(3, [
      [-10, 5],
      [-3, 5],
    ]);
    expect(outs(run(state, 0.6, [THROW]))).toEqual([[1, "slipper"]]);
  });

  it("goes in the direction of the stick in the same step", () => {
    const state = fight(3, [[0, 5, 0]]);
    run(state, STEP, [input({ y: 1, a: true, pressedA: true })]);
    expect(at(state.slippers, 0).dy).toBeCloseTo(1);
  });

  it("drops at a wall, and hits from behind when it is called back", () => {
    // From the west into the wall at x = -12, and home again through somebody who stepped in between.
    const state = fight(3, [[-19, 3]]);
    expect(types(run(state, 0.6, [THROW]))).toContain("drop");
    expect(at(state.slippers, 0)).toMatchObject({ state: "floor" });
    Object.assign(who(state, 1), { x: -15.5, y: 3 });
    const events = run(state, 0.4, [THROW]);
    expect(types(events)).toContain("call");
    expect(outs(events)).toEqual([[1, "back"]]);
    expect(who(state, 0).stats.back).toBe(1);
  });

  it("is picked up by its owner who walks over it", () => {
    const state = fight(3, [[-19, 3]]);
    run(state, 0.6, [THROW]);
    expect(types(run(state, 0.8, [input({ x: 1 })]))).toContain("catch");
  });

  it("drops when it meets another one", () => {
    const state = fight(4, [
      [-8, 5, 0],
      [8, 5, Math.PI],
    ]);
    const events = run(state, 0.5, [THROW, THROW]);
    expect(types(events)).toContain("clash");
    expect(outs(events)).toEqual([]);
  });

  it("does not wait for a second press after a miss", () => {
    const state = fight(3, [[-10, 5]]);
    run(state, 0.9, [THROW]);
    // Pressed just before it is back.
    while (at(state.slippers, 0)?.state !== "home") run(state, STEP);
    while (Math.abs(at(state.slippers, 0).x - -10) > 2.5) run(state, STEP);
    expect(types(run(state, 0.12, [THROW]))).toContain("throw");
  });
});

describe("a slap", () => {
  it("hits who stands close, without a throw", () => {
    const state = fight(3, [
      [0, 5],
      [2, 5],
    ]);
    const events = run(state, 0.2, [THROW]);
    expect(outs(events)).toEqual([[1, "slap"]]);
    expect(types(events)).not.toContain("throw");
  });

  it("knocks a slipper out of the air", () => {
    const state = fight(3, [
      [-6, 5, 0],
      [2, 5, Math.PI],
    ]);
    run(state, 0.02, [THROW]);
    while (at(state.slippers, 0).x < 0.1) run(state, STEP);
    const events = run(state, 0.3, [NO_INPUT, THROW]);
    expect(types(events)).toContain("clash");
    expect(outs(events)).toEqual([]);
  });

  it("puts both out when both slap in the same step, whatever their seats", () => {
    const state = fight(4, [
      [0, 5, 0],
      [2, 5, Math.PI],
    ]);
    expect(outs(run(state, 0.1, [THROW, THROW]))).toHaveLength(2);
  });

  it("does not reach through a wall", () => {
    const state = fight(3, [
      [-13, 3, 0],
      [-7, 3],
    ]);
    expect(outs(run(state, 0.2, [THROW]))).toEqual([]);
  });
});

describe("a dash", () => {
  it("crosses a gap of two tiles", () => {
    const state = fight(3, [[0, -4.2, Math.PI / 2]], { island: "twinDocks" });
    Object.assign(who(state, 0), { x: -14, y: 7 - 0.8, dir: -Math.PI / 2 });
    const down = input({ y: -1, b: true, pressedB: true });
    expect(outs(run(state, 0.5, [down]))).toEqual([]);
    expect(who(state, 0).y).toBeLessThan(2);
  });

  it("pushes a rival into the water, and that counts as a hit", () => {
    const state = fight(3, [
      [-7.5, 0, 0],
      [-5.2, 0],
    ]);
    const events = run(state, 0.8, [DASH]);
    expect(types(events)).toContain("push");
    expect(events.filter((e) => e.type === "out")).toMatchObject([{ seat: 1, text: "water" }]);
    expect(who(state, 0).stats.hits).toBe(1);
  });
});

describe("water, cliffs and the line", () => {
  it("nobody can stand on water", () => {
    const state = fight(3, [[0, 0]]);
    expect(outs(run(state, 0.3))).toEqual([[0, "water"]]);
    expect(who(state, 0).stats.own).toBe(1);
  });

  it("walking stops at the edge, and goes along it", () => {
    const state = fight(3, [[0, 3]]);
    expect(outs(run(state, 0.8, [input({ x: 0.3, y: -1 })]))).toEqual([]);
    const p = who(state, 0);
    expect(p.y).toBeGreaterThan(2);
    expect(p.y).toBeLessThan(2.3);
    expect(p.x).toBeGreaterThan(1);
  });

  it("a dash over the edge still ends in the water", () => {
    const state = fight(3, [[0, 3]], { island: "oldPier" });
    Object.assign(who(state, 0), { x: -12, y: -7, dir: -Math.PI / 2 });
    expect(outs(run(state, 0.8, [input({ y: -1, b: true, pressedB: true })]))).toEqual([[0, "water"]]);
  });

  it("a cliff has an edge", () => {
    const state = fight(3, [[-10, 0]], { island: "highTerrace" });
    expect(outs(run(state, 0.3))).toEqual([[0, "edge"]]);
  });

  it("the line closes and ends the round, and the one nearest to the middle wins it", () => {
    const state = fight(3, [
      [0, 3],
      [10, 5],
      [18, 5],
    ]);
    const events = run(state, RULES.lineGone + RULES.outsideTime + 0.5);
    expect(outs(events).map(([, how]) => how)).toEqual(["line", "line"]);
    expect(events.find((e) => e.type === "won")).toMatchObject({ seat: 0 });
    expect(who(state, 0).score).toBe(1);
  });

  it("a short step over the line costs nothing", () => {
    const state = fight(8, []);
    state.squeeze = 0.5;
    run(state, 3);
    expect(state.line).toBeCloseTo(0.5);
    // The corners are far outside of half the island.
    expect(state.players.every((p) => p.status === "out")).toBe(false);
  });
});

describe("powers", () => {
  const pair: [number, number, number?][] = [
    [-10, 5, 0],
    [-3, 5],
  ];
  const give = (state: State, kind: JarKind, seat = 0) => open(state, who(state, seat), kind);

  it("keeps the last three", () => {
    const state = fight(3, []);
    for (const kind of ["fire", "ice", "boom", "sale"] as const) give(state, kind);
    expect(who(state, 0).powers).toEqual(["ice", "boom", "sale"]);
    give(state, "ice");
    expect(who(state, 0).powers).toEqual(["boom", "sale", "ice"]);
  });

  it("are taken from a jar by who is nearest", () => {
    const state = fight(3, [
      [1, 5],
      [-1.4, 5],
    ]);
    state.jars.push({ id: 900, x: 0, y: 5, kind: "coffee" });
    run(state, STEP);
    expect(state.jars).toEqual([]);
    expect(who(state, 0).powers).toEqual(["coffee"]);
  });

  it("chilli leaves fire on the ground", () => {
    const state = fight(3, [[-10, 5, 0]]);
    give(state, "fire");
    run(state, 0.4, [THROW]);
    Object.assign(who(state, 1), { x: -6, y: 5.6 });
    state.slippers = [];
    expect(outs(run(state, 0.4))).toEqual([[1, "fire"]]);
  });

  it("ice makes a bridge over water", () => {
    const state = fight(3, [[-6, 0, 0]]);
    give(state, "ice");
    run(state, 0.5, [THROW]);
    Object.assign(who(state, 0), { x: -2, y: 0 });
    expect(outs(run(state, 1))).toEqual([]);
    expect(outs(run(state, 3))).toEqual([[0, "water"]]);
  });

  it("the pressure cooker spares nobody near it", () => {
    const state = fight(4, [
      [-10, 5, 0],
      [-3, 5],
      [-3, 7],
    ]);
    give(state, "boom");
    const events = run(state, 0.8, [THROW]);
    expect(types(events)).toContain("blast");
    expect(
      outs(events)
        .map(([seat]) => seat)
        .sort(),
    ).toEqual([1, 2]);
  });

  it("the sale throws five, of which one comes back", () => {
    const state = fight(3, [[-10, 5]]);
    give(state, "sale");
    run(state, STEP, [THROW]);
    expect(state.slippers).toHaveLength(5);
    run(state, 1.5);
    expect(state.slippers).toHaveLength(0);
    expect(inHand(state, who(state, 0))).toBe(1);
  });

  it("a pair gives a second throw", () => {
    const state = fight(3, [[-10, 5]]);
    give(state, "pair");
    run(state, 0.2, [THROW]);
    run(state, 0.1, [THROW]);
    expect(state.slippers).toHaveLength(2);
  });

  it("a ghost goes through walls", () => {
    const state = fight(3, [
      [-14, 3, 0],
      [-6, 3],
    ]);
    give(state, "ghost");
    expect(outs(run(state, 0.6, [THROW]))).toEqual([[1, "slipper"]]);
  });

  it("the house call brings her to her slipper", () => {
    const state = fight(3, [[-10, 5]]);
    give(state, "call");
    run(state, 0.35, [THROW]);
    const events = run(state, STEP, [THROW]);
    expect(types(events)).toContain("jump");
    expect(who(state, 0).x).toBeGreaterThan(-5);
    expect(inHand(state, who(state, 0))).toBe(1);
  });

  it("the string bends the flight", () => {
    const state = fight(3, [[-10, 5, 0]]);
    give(state, "string");
    run(state, 0.2, [THROW]);
    run(state, 0.2, [input({ a: true, y: 1 })]);
    expect(at(state.slippers, 0).dy).toBeGreaterThan(0.7);
    // She stands while she steers.
    expect(Math.abs(who(state, 0).y - 5)).toBeLessThan(0.1);
  });

  it("the flowerpot hides who stands still", () => {
    const state = fight(3, [[-10, 5]]);
    give(state, "pot");
    run(state, 1);
    expect(isPot(who(state, 0))).toBe(true);
    run(state, 0.2, [input({ x: 1 })]);
    expect(isPot(who(state, 0))).toBe(false);
  });

  it("a twin takes a hit in her place", () => {
    const state = fight(3, pair);
    give(state, "twin", 1);
    run(state, 0.3, [NO_INPUT, DASH]);
    expect(state.twins).toHaveLength(1);
    const twin = at(state.twins, 0);
    Object.assign(who(state, 1), { x: 10, y: 11 });
    Object.assign(twin, { x: -4, y: 5, dir: 0 });
    expect(types(run(state, 0.5, [THROW]))).toContain("pop");
    expect(who(state, 1).status).toBe("up");
  });

  it("coffee makes her faster", () => {
    const state = fight(3, [
      [-10, 5],
      [-10, 9],
    ]);
    give(state, "coffee");
    const right = input({ x: 1 });
    run(state, 1, [right, right]);
    expect(who(state, 0).x).toBeGreaterThan(who(state, 1).x + 1);
  });

  it("a baking tray stops one hit, but not the water", () => {
    const state = fight(3, pair);
    give(state, "tray", 1);
    const events = run(state, 0.6, [THROW]);
    expect(types(events)).toContain("tray");
    expect(outs(events)).toEqual([]);
    expect(who(state, 1).tray).toBe(false);
    give(state, "tray", 1);
    Object.assign(who(state, 1), { x: 0, y: 0, vx: 0, vy: 0, pushed: 0 });
    expect(outs(run(state, 0.3))).toEqual([[1, "water"]]);
  });

  it("closing time moves the line at once", () => {
    const state = fight(3, []);
    give(state, "line");
    run(state, 1);
    expect(state.line).toBeCloseTo(0.75);
  });

  it("the wrong glasses turn the stick of all others round", () => {
    const state = fight(3, [
      [-10, 5],
      [0, 5],
    ]);
    give(state, "glasses");
    const right = input({ x: 1 });
    run(state, 0.3, [right, right]);
    expect(who(state, 0).x).toBeGreaterThan(-9);
    expect(who(state, 1).x).toBeLessThan(-1);
  });

  it("all come up in play", () => {
    const seen = new Set<string>();
    const state = fight(8, []);
    for (let i = 0; i < 14; i++) {
      state.nextJar = 0;
      state.time = 0;
      for (const p of state.players) p.outFor = 0;
      step(state, [], (e) => e.type === "jar" && seen.add(at(state.jars, -1 + state.jars.length).kind));
      state.jars = [];
    }
    expect(seen.size).toBe(POWERS.length + 3);
  });
});

describe("modes", () => {
  const vote = (value: number, id: string) => input({ actions: [{ type: "choice", id, value }] });

  it("are voted for, first the mode and then the help", () => {
    const seats = setup(4, 1, "full");
    for (const s of seats.seats) if (s.id < 3) s.bot = false;
    const state = create(seats);
    // The bot in seat 3 has no vote while people are there.
    step(state, [vote(1, "vote"), vote(1, "vote"), vote(3, "vote"), vote(3, "vote")], () => {});
    expect(state).toMatchObject({ mode: "hits", phase: "help" });
    step(state, [vote(1, "help"), vote(1, "help"), vote(0, "help")], () => {});
    expect(state).toMatchObject({ help: true, phase: "ready" });
  });

  it("start without a vote when nobody chooses", () => {
    const state = create(setup(3));
    run(state, RULES.voteTime + RULES.helpTime + 1);
    expect(state.round).toBe(0);
    expect(state.mode).toBe("last");
  });

  it("most hits: takes a point for an own mistake, but never below zero", () => {
    const state = fight(4, [[0, 0]], { mode: "hits" });
    who(state, 0).score = 3;
    run(state, 0.3);
    expect(who(state, 0).score).toBe(2);
    Object.assign(who(state, 1), { x: 0, y: 0 });
    run(state, 0.3);
    expect(who(state, 1).score).toBe(0);
  });

  it("two teams: slippers pass friends", () => {
    const state = fight(4, [], { mode: "teams" });
    const [a, b] = state.players.filter((p) => p.team === 0) as [Player, Player];
    const rival = state.players.find((p) => p.team === 1) as Player;
    Object.assign(a, { x: -10, y: 5, dir: 0 });
    Object.assign(b, { x: -5, y: 5 });
    Object.assign(rival, { x: -1, y: 5 });
    const inputs = state.players.map((p) => (p === a ? THROW : NO_INPUT));
    expect(outs(run(state, 0.6, inputs))).toEqual([[rival.seat, "slipper"]]);
  });

  it("two teams: the smaller one has a tray that goes from hand to hand", () => {
    const state = create(setup(5, 3, "full"));
    begin(state, "teams", false);
    const holders = () => state.players.filter((p) => p.tray);
    expect(holders()).toHaveLength(1);
    const team = holders()[0]?.team;
    expect(state.players.filter((p) => p.team === team)).toHaveLength(2);
  });

  it("help: gives a tray to who is behind", () => {
    const state = create(setup(3, 1, "full"));
    state.players.forEach((p, i) => {
      p.score = [4, 2, 3][i] as number;
    });
    begin(state, "last", true);
    expect(state.players.map((p) => p.tray)).toEqual([false, true, false]);
  });

  it("golden slipper: seconds count, a hit drops it, and players come back", () => {
    const state = fight(3, [[-10, 5]], { mode: "gold" });
    state.gold = { x: -10, y: 5, seat: -1 };
    run(state, 3.1);
    expect(who(state, 0).score).toBe(3);
    Object.assign(who(state, 1), { x: -12, y: 5, dir: 0 });
    const events = run(state, 0.2, [NO_INPUT, THROW]);
    expect(types(events)).toContain("goldDrop");
    expect(who(state, 0).status).toBe("out");
    run(state, RULES.goldBack + 0.1);
    expect(who(state, 0).status).toBe("up");
  });

  it("hide and seek: a press gives a hidden player away, and nothing else does", () => {
    const state = create(setup(4, 1, "full"));
    begin(state, "hide", false);
    while (state.phase !== "fight") step(state, [], () => {});
    const hidden = state.players.filter((p) => p.hidden);
    expect(hidden).toHaveLength(3);
    const seat = at(hidden, 0).seat;
    run(
      state,
      0.3,
      state.players.map((p) => (p.seat === seat ? input({ x: 1 }) : NO_INPUT)),
    );
    expect(who(state, seat).hidden).toBe(true);
    const events = run(
      state,
      STEP,
      state.players.map((p) => (p.seat === seat ? THROW : NO_INPUT)),
    );
    expect(types(events)).toContain("reveal");
    expect(who(state, seat).hidden).toBe(false);
  });

  it("hide and seek: whoever is not found gets points when the time is over", () => {
    const state = create(setup(4, 1, "full"));
    begin(state, "hide", false);
    while (state.phase !== "fight") step(state, [], () => {});
    const hidden = state.players.filter((p) => p.hidden).map((p) => p.seat);
    run(state, RULES.huntTime + 0.1);
    expect(hidden.map((s) => who(state, s).score)).toEqual([2, 2, 2]);
  });

  it.each([2, 3, 4, 5, 6, 7, 8])("hide and seek: %i players hunt equally often", (count) => {
    const state = create(setup(count, 1, "full"));
    const turns = new Map<number, number>();
    begin(state, "hide", false);
    for (let i = 1; ; i++) {
      for (const h of state.hunters) turns.set(h, (turns.get(h) ?? 0) + 1);
      if (i === hideRounds(count, false)) break;
      state.phase = "fight";
      state.clock = STEP;
      const round = state.round;
      while (state.round === round && !result(state)) step(state, [], () => {});
    }
    expect(turns.size).toBe(count);
    expect(new Set(turns.values()).size).toBe(1);
  });

  it("a match ends when the time is over and somebody leads", () => {
    const state = fight(4, [
      [-10, 5],
      [-7.5, 5],
      [0, 0],
      [0, 1],
    ]);
    state.total = RULES.matchSeconds;
    who(state, 1).score = 2;
    who(state, 3).score = 3;
    const events = run(state, RULES.wonTime + 1.5, [THROW]);
    expect(outs(events)).toHaveLength(3);
    // Seat 0 won this round and has one point. Seat 3 leads, so it is over.
    expect(state.phase).toBe("end");
    expect(result(state)?.[0]).toMatchObject({ seat: 3 });
  });

  it("only the leaders play the decider", () => {
    const state = fight(4, [
      [-10, 5],
      [-7.5, 5],
      [0, 0],
      [0, 1],
    ]);
    state.total = RULES.matchSeconds;
    who(state, 0).score = 2;
    who(state, 1).score = 3;
    run(state, RULES.wonTime + 0.7, [THROW]);
    expect(state.finalists).toEqual([0, 1]);
    expect(state.players.filter((p) => p.status === "up").map((p) => p.seat)).toEqual([0, 1]);
  });
});

describe("the phone", () => {
  const pad = (state: State) => game.controls(state, 0, "en");

  it("says what the button does now", () => {
    const state = fight(3, [[-19, 3]]);
    expect(pad(state)).toMatchObject({ a: "Throw", aOff: false, bOff: false });
    run(state, 0.6, [THROW]);
    expect(pad(state)).toMatchObject({ a: "Call back", aOff: false });
    run(state, STEP, [THROW]);
    expect(pad(state)).toMatchObject({ a: "Call back", aOff: true });
  });

  it("dims Dash until it is ready, and both buttons for who is out", () => {
    const state = fight(3, [[-10, 5]]);
    run(state, STEP, [DASH]);
    expect(pad(state)).toMatchObject({ aOff: false, bOff: true });
    who(state, 0).status = "out";
    expect(pad(state)).toMatchObject({ aOff: true, bOff: true });
  });
});

describe("a match", () => {
  /** Bots play one mode from the start. */
  function match(mode: Mode, count: number, seed: number, skill: (seat: number) => Skill = () => "normal") {
    const state = create(setup(count, seed, "full"));
    begin(state, mode, true);
    const rng = createRng(seed + 99);
    const waits = state.players.map(() => 0);
    let longest = 0;
    let seconds = 0;
    while (state.phase !== "end" && seconds < 600) {
      const inputs = state.players.map((p) => play(state, p.seat, LEVELS[skill(p.seat)], rng));
      step(state, inputs, () => {});
      seconds += STEP;
      state.players.forEach((p, i) => {
        // A decider is short, and only the leaders play it.
        waits[i] = p.status === "out" && !state.finalists ? (waits[i] as number) + STEP : 0;
        longest = Math.max(longest, waits[i] as number);
      });
    }
    return { state, seconds, longest };
  }

  it.each(MODES)("of %s ends in time, with one winner and nobody out for long", (mode) => {
    for (const count of mode === "teams" ? [4, 5, 8] : [2, 5, 8]) {
      const { state, seconds, longest } = match(mode, count, count);
      expect(seconds).toBeGreaterThan(45);
      expect(seconds).toBeLessThan(RULES.matchSeconds + 45);
      expect(longest).toBeLessThan(24);
      const places = result(state) ?? [];
      const first = places.filter((p) => p.place === 1);
      if (mode === "teams") expect(new Set(first.map((p) => p.team?.id)).size).toBe(1);
      else expect(first).toHaveLength(1);
      expect(new Set(places.map((p) => p.award)).size).toBeGreaterThan(places.length / 2);
    }
  });

  it("goes to the better players", () => {
    let wins = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const good = seed % 4;
      const { state } = match("last", 4, seed, (s) => (s === good ? "hard" : "easy"));
      if (state.champion === good) wins++;
    }
    expect(wins).toBeGreaterThanOrEqual(9);
  });

  it("does not favour a seat", () => {
    const wins = [0, 0, 0, 0];
    for (let seed = 1; seed <= 60; seed++) {
      const { result: r } = playMatch(game, { setup: setup(4, seed) });
      const seat = r?.find((p) => p.place === 1)?.seat ?? 0;
      wins[seat] = (wins[seat] as number) + 1;
    }
    expect(Math.max(...wins)).toBeLessThan(28);
    expect(Math.min(...wins)).toBeGreaterThan(5);
  });

  it("asks for fewer round wins with more players", () => {
    const goals = [2, 5, 8].map((n) => {
      const state = create(setup(n, 1, "full"));
      return goal(state);
    });
    expect(goals).toEqual([10, 6, 5]);
  });
});

it("a tile and its middle belong together", () => {
  expect(middle(0)).toEqual({ x: -21, y: 11 });
});
