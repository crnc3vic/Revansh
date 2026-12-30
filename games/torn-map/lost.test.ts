import { type GameEvent, type Input, input, type PadLayout, seatLook, unpackDrawing } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import game from "./index.ts";
import { pieces } from "./map.ts";
import { BOT_MARK, holder, type Player, type State, step } from "./sim/index.ts";
import { beside, cellAt, cut, innerWalls, middle, open, steps, wallEnds, zoneAt } from "./sim/maze.ts";
import { RULES } from "./sim/rules.ts";

const STILL = input({});
const BOT = input({ actions: [BOT_MARK] });

function people(count: number, seed = 1, length: "quick" | "full" = "full", bots = 0) {
  const all = setup(count + bots, seed, length);
  return { ...all, seats: all.seats.map((s) => ({ ...s, bot: s.id >= count })) };
}
const start = (...order: Parameters<typeof people>) => {
  const state = game.create(people(...order)) as State;
  while (state.phase === "look") run(state, 1 / 60);
  return state;
};
/** Seats that a bot plays say so with every input, as in a match. */
function run(state: State, seconds: number, inputs: Partial<Record<number, Input>> = {}): GameEvent[] {
  const events: GameEvent[] = [];
  const all = Array.from({ length: 8 }, (_, seat) => inputs[seat] ?? STILL);
  for (let n = 0; n < Math.round(seconds * 60); n++) step(state, all, (e) => events.push(e));
  return events;
}
const player = (state: State, seat: number) => state.players.find((p) => p.seat === seat) as Player;
const put = (state: State, seat: number, cell: number) =>
  Object.assign(player(state, seat), middle(state.maze, cell), { cell, vx: 0, vy: 0 });
const types = (events: GameEvent[]) => events.map((e) => e.type);
/** Moves on to this maze of the match. */
function mazeNo(state: State, depth: number): State {
  while (state.depth < depth || state.phase === "look") {
    if (state.phase === "play") for (const p of state.players) p.through = true;
    run(state, 1 / 60);
  }
  return state;
}
const noted = (state: State, seat: number) => (game.controls(state, seat, "en") as PadLayout).note;

describe("every maze", () => {
  it("lets everybody reach their key and the exit without a hole, and nobody starts on their own map", () => {
    for (let seed = 1; seed <= 60; seed++)
      for (const count of [2, 3, 5, 8]) {
        const state = start(count, seed);
        for (let depth = 0; depth < 3; depth++) {
          const { maze: m } = mazeNo(state, depth);
          const size = RULES.mazes[depth] as (typeof RULES.mazes)[number];
          expect([m.w, m.h, m.holes.length]).toEqual([size.w, size.h, size.holes]);
          const far = steps(m, m.exit, m.holes);
          state.players.forEach((p, i) => {
            const [home, key] = [m.homes[i] as number, m.keys[i] as number];
            expect(far[home], `seed ${seed}: from the start to the exit`).toBeGreaterThan(0);
            expect(far[key], `seed ${seed}: from the key to the exit`).toBeGreaterThan(0);
            expect(holder(state, zoneAt(m, home)), "somebody else has the map of the start").not.toBe(p.seat);
            expect(holder(state, zoneAt(m, key)), "somebody else has the map of the key").not.toBe(p.seat);
          });
          const special = [m.exit, ...m.holes, ...m.homes, ...m.keys];
          expect(new Set(special).size, "nothing lies on something else").toBe(special.length);
          expect(m.exit).toBeLessThan(m.w);
        }
      }
  });

  it("has loops: a tenth of the walls is gone", () => {
    const { maze: m } = start(4, 3);
    const inner = innerWalls(m);
    const tree = inner.length - (m.w * m.h - 1);
    expect(inner.filter((i) => m.walls[i] === 1).length).toBe(tree - Math.round(tree * RULES.gaps));
  });

  it("is cut into one zone for each person, nearly equal, without gaps", () => {
    for (const { w, h } of RULES.mazes)
      for (let count = 2; count <= 8; count++) {
        const zones = cut(w, h, count);
        expect(zones).toHaveLength(count);
        const covered = new Set(
          zones.flatMap((z) =>
            Array.from({ length: z.w * z.h }, (_, i) => `${z.x + (i % z.w)},${z.y + Math.floor(i / z.w)}`),
          ),
        );
        expect(covered.size).toBe(w * h);
        const sizes = zones.map((z) => z.w * z.h);
        expect(sizes.reduce((a, b) => a + b)).toBe(w * h);
        expect(Math.max(...sizes) / Math.min(...sizes), `${count} in ${w} x ${h}`).toBeLessThanOrEqual(2.25);
      }
  });
});

describe("who has the map", () => {
  it("is only people: one person with bots has all of it", () => {
    const state = start(1, 4, "full", 3);
    const bots = { 1: BOT, 2: BOT, 3: BOT };
    run(state, 0.1, bots);
    expect(pieces(state, 0)).toHaveLength(state.maze.zones.length);
    for (const seat of [1, 2, 3]) expect(game.controls(state, seat, "en")).not.toHaveProperty("picture");
    expect(game.controls(state, 0, "en")).toHaveProperty("picture");
  });

  it("goes to the next person at once when a phone drops, and comes back with its owner", () => {
    const state = start(3, 2, "full", 1);
    run(state, 0.1, { 3: BOT });
    const before = game.controls(state, 2, "en");
    expect([0, 1, 2, 3].map((s) => pieces(state, s).length)).toEqual([1, 1, 1, 0]);
    run(state, 1 / 60, { 1: BOT, 3: BOT });
    expect([0, 1, 2, 3].map((s) => pieces(state, s).length)).toEqual([1, 0, 2, 0]);
    expect(game.controls(state, 2, "en")).not.toEqual(before);
    run(state, 1 / 60, { 2: BOT, 1: BOT, 3: BOT });
    expect(pieces(state, 0)).toHaveLength(3);
    run(state, 1 / 60, { 3: BOT });
    expect(game.controls(state, 2, "en")).toEqual(before);
  });

  it("shows keys only of the own piece, and the drawing stays the same while people walk", () => {
    for (const count of [2, 3, 4, 5, 6, 7, 8])
      for (let depth = 0; depth < 3; depth++) {
        const state = mazeNo(start(count, 6), depth);
        for (const { seat } of state.players) {
          const { picture } = game.controls(state, seat, "en") as PadLayout;
          const inMine = state.maze.keys.flatMap((cell, i) =>
            holder(state, zoneAt(state.maze, cell)) === seat ? [seatLook(state.players[i]?.seat as number).color] : [],
          );
          // The white key is only an outline, so it needs no colour.
          expect(picture?.colors.slice(3)).toEqual(inMine.filter((c) => c !== seatLook(7).color));
          expect(picture?.colors.length).toBeLessThanOrEqual(10);
          expect(picture?.ink.length).toBeLessThan(13_000);
          for (const v of unpackDrawing(picture?.ink ?? "").strokes.flat()) {
            expect(v).toBeGreaterThanOrEqual(0);
            expect(v).toBeLessThanOrEqual(1);
          }
          run(state, 0.5, { [seat]: input({ x: 1 }) });
          expect((game.controls(state, seat, "hr") as PadLayout).picture).toBe(picture);
        }
      }
  });

  it("fits a whole map for eight players into one drawing", () => {
    const state = mazeNo(start(1, 5, "full", 7), 2);
    run(state, 0.1, Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((s) => [s, BOT])));
    const { picture } = game.controls(state, 0, "en") as PadLayout;
    expect(picture?.colors).toHaveLength(10);
    expect(picture?.ink.length).toBeLessThan(13_000);
  });
});

describe("walking", () => {
  it("stops at a wall, slides along it, and lights it up", () => {
    const state = start(2, 1);
    const { maze: m } = state;
    // A square with a wall below and a way to the right.
    const cell = m.walls.findIndex(
      (_, i) => i % 2 === 1 && beside(m, i >> 1, 1) >= 0 && !open(m, i >> 1, 1) && open(m, i >> 1, 0),
    );
    const from = cell >> 1;
    m.holes = [];
    put(state, 0, from);
    const events = run(state, 0.4, { 0: input({ y: -1 }) });
    const p = player(state, 0);
    expect(cellAt(m, p.x, p.y)).toBe(from);
    expect(events.filter((e) => e.type === "bump")).toHaveLength(1);
    expect(state.bumped[cell]).toBeGreaterThanOrEqual(0);
    expect(p.stats.bumps).toBe(1);
    const before = p.x;
    run(state, 0.15, { 0: input({ x: 0.7, y: -0.7 }) });
    expect(p.x).toBeGreaterThan(before + 0.15);
  });

  it("never carries anybody through a wall", () => {
    const state = start(8, 7);
    state.time = 1e6;
    for (let n = 0; n < 6000; n++) {
      const before = state.players.map((p) => p.cell);
      const push = Object.fromEntries(
        state.players.map((p) => {
          const a = Math.sin(p.seat * 9 + Math.floor(n / 25) * 1.7) * 7;
          return [p.seat, input({ x: Math.cos(a), y: Math.sin(a) })];
        }),
      );
      run(state, 1 / 60, push);
      if (state.phase !== "play") break;
      const m = state.maze;
      state.players.forEach((p, i) => {
        const [a, b] = [before[i] as number, p.cell];
        if (a === b || b === m.homes[i]) return;
        const next = [0, 1, 2, 3].filter((d) => open(m, a, d)).map((d) => beside(m, a, d));
        // Around the end of a wall somebody can cross a corner in one step.
        const corner = next.flatMap((c) => [0, 1, 2, 3].filter((d) => open(m, c, d)).map((d) => beside(m, c, d)));
        expect([...next, ...corner], `step ${n}`).toContain(b);
      });
    }
  });

  it("knows where each wall stands", () => {
    expect(wallEnds({ w: 8 }, 9 * 2)).toEqual([2, 1, 2, 2]);
    expect(wallEnds({ w: 8 }, 9 * 2 + 1)).toEqual([1, 2, 2, 2]);
  });
});

describe("a hole", () => {
  it("costs four seconds, stays visible, and sends back to the start after two", () => {
    const state = start(2, 1);
    const { maze: m } = state;
    put(state, 0, m.holes[0] as number);
    const before = state.time;
    expect(types(run(state, 1 / 60))).toContain("fall");
    expect(state.time).toBeCloseTo(before - RULES.fallCost - 1 / 60, 5);
    expect(state.found).toEqual([0]);
    expect(noted(state, 0)).toMatch(/climbing/);
    run(state, 1.8, { 0: input({ x: 1 }) });
    expect(player(state, 0).fallen).toBeGreaterThan(0);
    run(state, 0.3);
    expect(player(state, 0).cell).toBe(m.homes[0]);
  });

  it("can end the match, and nobody falls below zero", () => {
    const state = start(2, 1);
    state.time = 2;
    put(state, 0, state.maze.holes[0] as number);
    expect(types(run(state, 1 / 60))).toContain("lost");
    expect(state.time).toBe(0);
  });
});

describe("keys and the door", () => {
  it("gives a key only to its owner", () => {
    const state = start(2, 1);
    put(state, 0, state.maze.keys[1] as number);
    run(state, 0.1);
    expect(player(state, 0).hasKey).toBe(false);
    put(state, 0, state.maze.keys[0] as number);
    expect(types(run(state, 1 / 60))).toEqual(["key"]);
    expect(noted(state, 0)).toMatch(/door/);
  });

  it("opens only when every key is there, and then waits for everybody", () => {
    const state = start(3, 1);
    const { exit } = state.maze;
    put(state, 0, exit);
    run(state, 0.1);
    expect(player(state, 0).brought, "without a key the door does nothing").toBe(false);
    for (const seat of [0, 1]) {
      player(state, seat).hasKey = true;
      put(state, seat, exit);
    }
    expect(types(run(state, 0.2)).sort()).toEqual(["brought", "brought"]);
    expect(noted(state, 0)).toMatch(/^1 key is/);
    expect(state.doorOpen).toBe(false);
    // Whoever brought a key may walk away and guide.
    put(state, 0, state.maze.homes[0] as number);
    player(state, 2).hasKey = true;
    put(state, 2, exit);
    expect(types(run(state, 0.1))).toEqual(["brought", "open", "through", "through"]);
    expect(state.phase).toBe("play");
    expect(game.controls(state, 1, "en")).toHaveProperty("picture");
    put(state, 0, exit);
    expect(types(run(state, 0.1))).toContain("clear");
    expect(state.phase).toBe("rest");
  });
});

describe("the clock", () => {
  it("stands still while people look, and what is left helps in the next maze", () => {
    const state = game.create(people(2, 1)) as State;
    run(state, 2);
    expect(state.time).toBe(75);
    run(state, 2.1);
    run(state, 10);
    const left = state.time;
    expect(left).toBeLessThan(65.2);
    mazeNo(state, 1);
    expect(state.time).toBeCloseTo(left + 85, 0);
    mazeNo(state, 2);
    expect(state.time).toBeCloseTo(left + 85 + 95, 0);
  });

  it("loses the match for everybody at zero", () => {
    const state = start(2, 1);
    state.time = 0.5;
    const events = run(state, 0.6);
    expect(types(events)).toContain("lost");
    run(state, RULES.end);
    expect(game.outcome?.(state)).toMatchObject({ won: false, stars: 0 });
  });

  it("gives the maze to those who are through in the last step", () => {
    const state = start(2, 1, "quick");
    state.time = 1 / 60;
    for (const p of state.players) p.through = true;
    run(state, RULES.end + 0.1);
    expect(game.outcome?.(state)).toMatchObject({ won: true, stars: 1 });
  });
});

describe("bots", () => {
  it("get out more often the better they are, and never step into a hole", () => {
    const won = (skill: "easy" | "normal" | "hard") => {
      let count = 0;
      for (let seed = 1; seed <= 40; seed++) {
        const { outcome, events } = playMatch(game, { setup: setup(4, seed), skill });
        if (outcome?.won) count++;
        expect(events.get("fall")).toBeUndefined();
      }
      return count;
    };
    const [easy, normal, hard] = [won("easy"), won("normal"), won("hard")];
    expect(normal).toBeGreaterThan(easy);
    expect(hard).toBeGreaterThan(normal);
  });
});
