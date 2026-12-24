import { type GameEvent, type Input, input, NO_INPUT, STEP } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import game from "./index.ts";
import { moveBody, newBody } from "./sim/body.ts";
import { create, type Player, roomOf, type State, step } from "./sim/index.ts";
import { type Cells, cellsOf, fits, KINDS, type Kind, open, type Piece } from "./sim/pieces.ts";
import { ROOMS, roomAt } from "./sim/rooms.ts";
import { findRoute, placeAt } from "./sim/route.ts";
import { HIGH, PULL, ROUNDS, RULES, TIMES, WIDE } from "./sim/rules.ts";

const steps = (seconds: number) => Math.round(seconds / STEP);
const thing = (kind: Kind, x: number, y: number, more: Partial<Piece> = {}): Piece => ({
  id: 900,
  kind,
  x,
  y,
  turn: 0,
  owner: 1,
  round: 0,
  caught: 0,
  ...more,
});

/** A match at the first step of a race in the first room, with these things in it. */
function racing(count: number, pieces: Piece[] = []): State {
  const state = create({ ...setup(count, 3, "full") });
  state.room = 0;
  state.flip = false;
  state.pieces = pieces;
  state.stamp++;
  for (const p of state.players) {
    p.holds = "cactus";
    p.done = true;
  }
  state.phase = "place";
  // First the step that sees everyone done, then the wait at the start.
  for (let i = 0; i < steps(RULES.setSeconds) + 2; i++) step(state, [], () => {});
  expect(state.phase).toBe("race");
  return state;
}

function go(state: State, seconds: number, inputs: Input[] = []): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < steps(seconds); i++) step(state, inputs, (e) => events.push(e));
  return events;
}

const at = (state: State, seat: number) => state.players[seat] as Player;
const putInDrawer = (state: State, seat: number) => {
  const [x, y] = roomOf(state).drawer;
  at(state, seat).body = newBody(x + 1, y, 1);
};
const drop = (state: State, seat: number) => {
  at(state, seat).body.y = RULES.floorLine - 1;
};
const gains = (state: State, seat: number) =>
  Object.fromEntries(at(state, seat).gains.map((g) => [g.reason, g.points]));
const untilTally = (state: State) => {
  for (let i = 0; i < steps(40) && state.phase === "race"; i++) step(state, [], () => {});
  expect(state.phase).toBe("tally");
};

describe("running and jumping", () => {
  const floor = (...boxes: [number, number, number, number][]): Cells => {
    const cells = new Uint8Array(WIDE * HIGH);
    for (const [x, y, w, h] of boxes)
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) cells[j * WIDE + i] = 1;
    return cells;
  };
  /** Runs right from x = 2 and presses Jump in the step after passing `from`, `late` steps too late. */
  const leap = (cells: Cells, from: number, late: number, hold: number) => {
    const b = newBody(2, 2, 1);
    let since = -1;
    let high = 0;
    for (let n = 0; n < 200; n++) {
      if (since >= 0 || b.x > from) since++;
      moveBody(b, cells, [], 1, since === late, since >= late && since < late + hold);
      high = Math.max(high, b.y);
      if (since > late && b.ground) break;
      if (b.y < 0) break;
    }
    return { ...b, high };
  };

  it("clears a gap of five cells", () => {
    expect(leap(floor([0, 0, 8, 2], [13, 0, 8, 2]), 7.7, 0, 60)).toMatchObject({ ground: true, y: 2 });
  });

  it("still jumps up to 0.12 seconds after leaving an edge, and not much later", () => {
    const cells = floor([0, 0, 8, 2], [12, 0, 8, 2]);
    const edge = 8 + RULES.halfWidth;
    expect(leap(cells, edge, 5, 60).y).toBe(2);
    expect(leap(cells, edge, 14, 60).y).toBeLessThan(0);
  });

  it("remembers a press that comes a little before landing", () => {
    const cells = floor([0, 0, 20, 2]);
    const b = newBody(5, 2.5, 1);
    b.ground = false;
    b.vy = -4;
    const happened = Array.from({ length: 20 }, (_, n) => moveBody(b, cells, [], 0, n === 0, true));
    expect(happened).toContain("jump");
  });

  it("jumps higher when Jump is held, and never less than a cell", () => {
    const cells = floor([0, 0, 30, 2]);
    const tap = leap(cells, 5, 0, 1).high - 2;
    const held = leap(cells, 5, 0, 60).high - 2;
    expect(tap).toBeGreaterThan(1.05);
    expect(tap).toBeLessThan(2);
    expect(held).toBeGreaterThan(3);
  });

  it("jumps off walls, and can climb a single one", () => {
    const cells = floor([0, 0, 10, 2], [10, 0, 2, 11]);
    const b = newBody(9, 2, 1);
    let jumps = 0;
    for (let n = 0; n < 240 && !(b.ground && b.y > 10); n++) {
      const kick = n === 0 || (b.wall === 1 && b.vy < 2);
      if (moveBody(b, cells, [], 1, kick, true) === "wallJump") jumps++;
    }
    expect(jumps).toBeGreaterThan(1);
    expect(b.y).toBe(11);
  });

  it("pulls feet up that miss an edge by a third of a cell", () => {
    const cells = floor([0, 0, 8, 2], [9, 0, 8, 4]);
    const b = newBody(8.6, 3.7, 1);
    b.ground = false;
    b.vx = 8;
    for (let n = 0; n < 6; n++) moveBody(b, cells, [], 1, false, false);
    expect(b).toMatchObject({ ground: true, y: 4 });
  });
});

describe("the rooms", () => {
  const every = ROOMS.flatMap((r, i) =>
    Object.entries(PULL).flatMap(([gravity, pull]) => [
      [`${r.id}, gravity ${gravity}`, i, false, pull] as const,
      [`${r.id}, gravity ${gravity}, turned round`, i, true, pull] as const,
    ]),
  );
  it.each(every)("%s can be finished while it is bare", (_, index, flip, pull) => {
    const room = roomAt(index, flip);
    const search = findRoute(room, [], cellsOf(room, []), pull);
    let next = search.next();
    while (!next.done) next = search.next();
    const { left } = next.value;
    const start = placeAt(Math.round(room.start.x + room.start.w / 2), room.start.y);
    expect(left.get(start)).toBeLessThan(6);
  });
});

describe("what the host can change", () => {
  const start = (options: Record<string, string>) => create({ ...setup(4, 3, "full"), options });

  it("sets the target with its rounds, and the clocks", () => {
    expect(start({})).toMatchObject({ target: 24, rounds: 7, clock: TIMES.usual.pick, pull: 1 });
    expect(start({ target: "40", time: "long" })).toMatchObject({ target: 40, rounds: 10, clock: TIMES.long.pick });
    expect(start({ target: "a million" }).target).toBe(24);
  });

  it("offers more traps, or more help", () => {
    const traps = (things: string) => {
      let n = 0;
      for (let seed = 1; seed <= 40; seed++)
        n += create({ ...setup(4, seed, "full"), options: { things } }).offers.filter(
          (o) => KINDS[o.kind].hurts,
        ).length;
      return n;
    };
    expect(traps("help")).toBeLessThan(traps("mixed") * 0.75);
    expect(traps("traps")).toBeGreaterThan(traps("mixed") * 1.2);
  });

  it("makes jumps higher on the moon", () => {
    const high = (gravity: string) => {
      const state = start({ gravity });
      for (const p of state.players) Object.assign(p, { holds: "cactus", done: true });
      state.phase = "place";
      go(state, RULES.setSeconds + 0.1);
      const from = at(state, 0).body.y;
      let top = from;
      for (let i = 0; i < steps(1); i++) {
        step(state, [input({ a: true, pressedA: i === 0 })], () => {});
        top = Math.max(top, at(state, 0).body.y);
      }
      return top - from;
    };
    expect(high("moon")).toBeGreaterThan(high("usual") + 1);
    expect(high("heavy")).toBeLessThan(high("usual") - 0.3);
    expect(high("heavy")).toBeGreaterThan(2.2);
  });
});

describe("building", () => {
  const room = roomAt(0, false);

  it("keeps things out of the start, the drawer, blocks and each other", () => {
    expect(fits(room, [], thing("cactus", 2, 2))).toBe(false);
    expect(fits(room, [], thing("cactus", 29, 5))).toBe(false);
    expect(fits(room, [], thing("cactus", 10, 1))).toBe(false);
    expect(fits(room, [], thing("cactus", 10, 3))).toBe(true);
    expect(fits(room, [thing("basket", 10, 3)], thing("cactus", 11, 4))).toBe(false);
  });

  it("never lets anyone close the way", () => {
    // A wall of boards at x = 13, one cell from the ceiling to the pit at a time.
    const wall = [
      thing("board", 13, 0, { turn: 1 }),
      thing("board", 13, 4, { turn: 1 }),
      thing("board", 13, 8, { turn: 1 }),
    ];
    expect(open(room, wall)).toBe(true);
    expect(fits(room, wall, thing("cactus", 13, 12))).toBe(false);
    expect(fits(room, wall, thing("pegs", 13, 12))).toBe(false);
    // A moth does not close it, because it flies away again.
    expect(fits(room, wall, thing("moth", 13, 12))).toBe(true);
  });

  it("keeps a way open in whole matches between bots", () => {
    for (let seed = 1; seed <= 6; seed++)
      playMatch(game, {
        setup: setup(8, seed, "full"),
        eachStep: ({ state }) => {
          if (state.phase === "set" && state.clock === RULES.setSeconds)
            expect(open(roomOf(state), state.pieces)).toBe(true);
        },
      });
  });

  it("gives a thing that two grab at once to whoever is behind", () => {
    for (const behind of [0, 1]) {
      const state = create(setup(2, 5, "full"));
      const offer = state.offers[0]!;
      for (const p of state.players) {
        p.cx = offer.x;
        p.cy = offer.y;
        p.score = p.seat === behind ? 1 : 4;
      }
      step(state, [input({ pressedA: true }), input({ pressedA: true })], () => {});
      expect(offer.by).toBe(behind);
      expect(at(state, 1 - behind).holds).toBeNull();
    }
  });

  it("hands out and puts down everything when nobody touches a phone", () => {
    const state = create(setup(8, 2, "full"));
    go(state, TIMES.usual.pick + 0.1);
    expect(state.phase).toBe("place");
    expect(state.players.every((p) => p.holds)).toBe(true);
    go(state, TIMES.usual.place + 0.1);
    expect(state.phase).toBe("set");
    expect(state.pieces.length).toBeGreaterThanOrEqual(7);
  });

  it("cuts a thing out with scissors", () => {
    const state = create(setup(2, 2, "full"));
    state.room = 0;
    state.flip = false;
    state.pieces = [thing("cactus", 10, 3)];
    state.stamp++;
    state.phase = "place";
    state.clock = 9;
    Object.assign(at(state, 0), { holds: "scissors", cx: 10.5, cy: 3.5 });
    at(state, 1).done = true;
    step(state, [input({ pressedA: true })], () => {});
    expect(state.pieces).toEqual([]);
  });
});

describe("points", () => {
  it("gives nothing when everybody arrives", () => {
    const state = racing(3);
    for (const p of state.players) putInDrawer(state, p.seat);
    untilTally(state);
    expect(state.verdict).toBe("easy");
    expect(state.players.map((p) => p.score)).toEqual([0, 0, 0]);
  });

  it("gives nothing when nobody arrives, not even for traps", () => {
    const state = racing(2, [thing("cactus", 10, 3, { owner: 1 })]);
    at(state, 0).body = newBody(10.5, 3, 1);
    go(state, STEP);
    expect(at(state, 1).caught).toEqual([0]);
    drop(state, 1);
    untilTally(state);
    expect(state.verdict).toBe("hard");
    expect(state.players.map((p) => p.score)).toEqual([0, 0]);
  });

  it("pays for the order, and more for the only one", () => {
    const state = racing(4);
    putInDrawer(state, 2);
    go(state, 0.1);
    putInDrawer(state, 0);
    drop(state, 1);
    drop(state, 3);
    untilTally(state);
    expect(gains(state, 2)).toEqual({ finish: 3, first: 3 });
    expect(gains(state, 0)).toEqual({ finish: 3, second: 2 });
    expect(gains(state, 1)).toEqual({});

    const alone = racing(3);
    putInDrawer(alone, 1);
    drop(alone, 0);
    drop(alone, 2);
    untilTally(alone);
    expect(gains(alone, 1)).toEqual({ finish: 3, first: 3, only: 2 });
  });

  it("treats two who arrive in the same step alike", () => {
    const state = racing(3);
    putInDrawer(state, 0);
    putInDrawer(state, 1);
    drop(state, 2);
    untilTally(state);
    expect(gains(state, 0)).toEqual(gains(state, 1));
    expect(gains(state, 0)).toEqual({ finish: 3, first: 3 });
  });

  it("pays the owner of a trap, but not for being caught in one's own", () => {
    const state = racing(3, [thing("cactus", 10, 3, { owner: 1 })]);
    putInDrawer(state, 2);
    at(state, 0).body = newBody(10.5, 3, 1);
    at(state, 1).body = newBody(10.5, 3, 1);
    untilTally(state);
    expect(gains(state, 1)).toEqual({ caught: 2 });
    expect(gains(state, 0)).toEqual({});
  });

  it("pays for a button that is carried home, once", () => {
    const state = racing(2, [thing("button", 10, 3)]);
    at(state, 0).body = newBody(10.5, 3, 1);
    go(state, STEP);
    expect(at(state, 0).button).toBe(900);
    putInDrawer(state, 0);
    drop(state, 1);
    untilTally(state);
    expect(gains(state, 0)).toMatchObject({ button: 2 });
    expect(state.pieces).toEqual([]);
  });

  it("leaves the button in the room when its carrier is caught", () => {
    const state = racing(2, [thing("button", 10, 3)]);
    at(state, 0).body = newBody(10.5, 3, 1);
    go(state, STEP);
    drop(state, 0);
    go(state, STEP);
    expect(at(state, 0).button).toBe(-1);
    at(state, 1).body = newBody(10.5, 3, 1);
    go(state, STEP);
    expect(at(state, 1).button).toBe(900);
  });

  it("pays a comeback after two rounds without the drawer", () => {
    const state = racing(2);
    at(state, 0).fails = 2;
    putInDrawer(state, 0);
    drop(state, 1);
    untilTally(state);
    expect(gains(state, 0)).toMatchObject({ comeback: 2 });
    expect(at(state, 0).fails).toBe(0);
    expect(at(state, 1).fails).toBe(1);
  });

  it("pays a limp sock that slides in, and does not count it as arrived", () => {
    const state = racing(3, [thing("cactus", 10, 3, { owner: 2 })]);
    at(state, 1).body = newBody(10.5, 3, 1);
    go(state, STEP);
    expect(at(state, 1).status).toBe("limp");
    putInDrawer(state, 0);
    putInDrawer(state, 1);
    drop(state, 2);
    untilTally(state);
    expect(state.verdict).toBe("scored");
    expect(gains(state, 1)).toEqual({ slide: 1 });
    expect(gains(state, 0)).toMatchObject({ only: 2 });
  });
});

describe("things that hurt", () => {
  const caughtBy = (kind: Kind, x: number, y: number, more: Partial<Piece>, sx: number, sy: number, seconds = 6) => {
    const state = racing(2, [thing(kind, x, y, more)]);
    at(state, 0).body = newBody(sx, sy, 1);
    return go(state, seconds).some((e) => e.type === "out" && e.seat === 0 && e.text === kind);
  };
  it("a cactus", () => expect(caughtBy("cactus", 17, 2, {}, 17.5, 2)).toBe(true));
  it("a moth that comes by", () => expect(caughtBy("moth", 17, 2, {}, 18.4, 2)).toBe(true));
  it("pegs, in the line of fire only", () => {
    expect(caughtBy("pegs", 13, 3, {}, 17.5, 3)).toBe(false);
    expect(caughtBy("pegs", 13, 2, {}, 17.5, 2)).toBe(true);
  });
  it("a ball that rolls out of the dryer", () => expect(caughtBy("dryer", 14, 2, {}, 17.5, 2)).toBe(true));
  it("an iron, for those who stay below it", () => expect(caughtBy("iron", 17, 7, {}, 18, 2, 1)).toBe(true));
  it("not an iron that somebody runs under without a stop", () => {
    const state = racing(2, [thing("iron", 1, 7)]);
    // Below the start nothing may hang in a match. Here it only has to have a long floor.
    at(state, 0).body = newBody(0.4, 2, 1);
    const events = go(state, 0.6, [input({ x: 1 }), NO_INPUT]);
    expect(events.some((e) => e.type === "tremble")).toBe(true);
    expect(events.some((e) => e.type === "out" && e.seat === 0)).toBe(false);
  });
  it("covers every kind that is marked as such", () => {
    expect(
      Object.entries(KINDS)
        .filter(([, k]) => k.hurts)
        .map(([k]) => k),
    ).toEqual(["cactus", "iron", "pegs", "dryer", "moth"]);
  });
});

describe("the end", () => {
  const endWith = (scores: number[], round = 0) => {
    const state = racing(scores.length);
    state.round = round;
    for (const [i, s] of scores.entries()) at(state, i).score = s;
    for (const p of state.players) putInDrawer(state, p.seat);
    untilTally(state);
    go(state, RULES.tallySeconds + 0.05);
    return state;
  };

  it("ends at the target, or at the last round", () => {
    expect(endWith([24, 3]).champion).toBe(0);
    expect(endWith([4, 9], ROUNDS[24] - 1).champion).toBe(1);
    expect(endWith([4, 9]).phase).toBe("pick");
  });

  it("settles a tie by a run in the bare room, for those who are level", () => {
    const state = endWith([24, 2, 24]);
    expect(state.duel).toBe(true);
    expect(state.pieces).toEqual([]);
    expect(state.players.map((p) => p.status)).toEqual(["run", "limp", "run"]);
    while (state.phase === "set") step(state, [], () => {});
    putInDrawer(state, 1);
    go(state, 0.1);
    expect(state.phase).toBe("race");
    putInDrawer(state, 2);
    go(state, 0.1);
    expect(state.champion).toBe(2);
  });

  it("finds a winner of the tie even when nobody moves", () => {
    const state = endWith([24, 24]);
    go(state, RULES.setSeconds + RULES.duelSeconds + 0.2);
    expect(state.phase).toBe("over");
    expect([0, 1]).toContain(state.champion);
  });

  it("lets better bots win more often", () => {
    let won = 0;
    const matches = 40;
    for (let seed = 1; seed <= matches; seed++) {
      const { result } = playMatch(game, {
        setup: { ...setup(4, seed, "full"), seats: setup(4).seats.map((s) => ({ ...s, bot: s.id !== seed % 4 })) },
        skill: "easy",
        human: (match, seat) => game.bot(match.state, seat, "hard", { s: seed * 77 + match.steps }),
      });
      if (result?.[0]?.seat === seed % 4) won++;
    }
    // Chance alone gives a quarter.
    expect(won / matches).toBeGreaterThan(0.4);
  });

  it("never leaves anyone with nothing to do for 20 seconds", () => {
    let longest = 0;
    for (let seed = 1; seed <= 5; seed++) {
      const idle = new Map<number, number>();
      playMatch(game, {
        setup: setup(8, seed, "full"),
        eachStep: ({ state }) => {
          for (const p of state.players) {
            const busy =
              (state.phase === "pick" && !p.holds) ||
              (state.phase === "place" && !p.done) ||
              (state.phase === "race" && p.status !== "home");
            const waits = busy ? 0 : (idle.get(p.seat) ?? 0) + STEP;
            idle.set(p.seat, waits);
            longest = Math.max(longest, waits);
          }
        },
      });
    }
    expect(longest).toBeLessThan(20);
  });
});
