import { createRng, type GameEvent, type Input, input, NO_INPUT } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import { flickFor, speedFor } from "./bots.ts";
import game from "./index.ts";
import { isClear, wayLeft } from "./sim/guide.ts";
import { HOLES, type Hole, isOpen, PLAYOFF, sliderAt, teeSpot } from "./sim/holes.ts";
import { create, holeOf, type Player, puttId, type State, step, turnFor } from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";

const OPEN = 0;

/** A match on an open part of the first hole, with every ball at rest where the test wants it. */
function onHole(count: number, spots: readonly (readonly [number, number])[] = [], hole = OPEN, full = false): State {
  const state = create(setup(count, 1, full ? "full" : "quick"));
  state.order = [hole, 1];
  while (state.phase === "intro") step(state, [], () => {});
  spots.forEach(([x, z], i) => {
    Object.assign(player(state, i), { x, z, from: { x, z }, ready: false });
  });
  step(state, [], () => {});
  return state;
}

const player = (state: State, i: number) => state.players[i] as Player;

const flick = (state: State, i: number, angle: number, speed: number): Input =>
  input({ actions: [{ type: "flick", id: puttId(state, player(state, i)), angle, speed, curve: 0 }] });

function run(state: State, seconds: number, first: Input[] = []): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < seconds * 60; i++) step(state, i === 0 ? first : [], (e) => events.push(e));
  return events;
}

const count = (events: GameEvent[], type: string) => events.filter((e) => e.type === type).length;

describe.each([...HOLES, PLAYOFF].map((hole) => ({ id: hole.id, hole })))("hole $id", ({ hole }) => {
  it("has room for eight balls on the tee, and a way to the cup from each", () => {
    for (const wide of [4, 1]) {
      const balls = wide === 1 ? 2 : 8;
      for (let i = 0; i < balls; i++) {
        const spot = teeSpot(hole, i, balls, wide);
        expect(isOpen(hole, spot.x, spot.z, 0), `tee ${i}`).toBe(true);
        expect(wayLeft(hole, spot)).toBeLessThan(120);
      }
    }
  });

  it("keeps the cup, the golden button and the ends of pockets clear", () => {
    const spots = [hole.cup, ...(hole.gold ? [hole.gold] : []), ...hole.pockets.flatMap((p) => [p.from, p.to])];
    for (const { x, z } of spots) expect(isOpen(hole, x, z, 0), `${x}, ${z}`).toBe(true);
  });

  it("leaves room for a ball beside everything that moves", () => {
    const gap = RULES.ball * 2;
    const free = (x: number, z: number, r: number) =>
      Array.from({ length: 16 }, (_, k) => (k / 16) * Math.PI * 2).every((a) =>
        isOpen(hole, x + Math.cos(a) * (r + gap / 2), z + Math.sin(a) * (r + gap / 2), 0),
      );
    for (const s of hole.spinners) expect(free(s.x, s.z, s.half + RULES.spinnerHalfWidth)).toBe(true);
    for (const s of hole.sliders)
      for (const t of [0, 0.25, 0.5]) {
        const { x, z } = sliderAt(s, s.seconds * t);
        // A spool may close one side, but never both.
        const sides = [-1, 1].filter((k) => isOpen(hole, x, z + k * (s.r + gap / 2), 0));
        expect(sides.length).toBeGreaterThan(0);
      }
  });
});

describe("a putt", () => {
  it("rolls as far as the finger speed says, along the arrow", () => {
    const state = onHole(1, [[-14, 4.4]]);
    const me = player(state, 0);
    Object.assign(me, { aim: 0, ready: true });
    run(state, 3, [flick(state, 0, 0, speedFor(9))]);
    expect(me.x).toBeCloseTo(-5, 0);
    expect(me.z).toBeCloseTo(4.4, 1);
  });

  it("goes to the right of the arrow for a flick to the right", () => {
    const state = onHole(1, [[-14, 0]]);
    Object.assign(player(state, 0), { aim: 0, ready: true });
    run(state, 0.5, [flick(state, 0, 0.6, 3)]);
    // The arrow points right on the TV, so right of it is down, which is +z.
    expect(player(state, 0).z).toBeGreaterThan(0.5);
  });

  it("has a reverse that bots can use", () => {
    for (const turn of [-1.4, -0.3, 0, 0.1, 1]) expect(turnFor(flickFor(turn))).toBeCloseTo(turn, 6);
  });

  it("does not count while the ball rolls, unless it is only a moment early", () => {
    const state = onHole(1, [[-14, 4.4]]);
    run(state, 0.2, [flick(state, 0, 0, 3)]);
    run(state, 0.5, [flick(state, 0, 0, 3)]);
    expect(player(state, 0).putts).toBe(1);
    while (Math.hypot(player(state, 0).vx, player(state, 0).vz) > 1) step(state, [], () => {});
    run(state, 0.3, [flick(state, 0, 0, 3)]);
    expect(player(state, 0).putts).toBe(2);
  });
});

describe("the cup", () => {
  const { x, z } = (HOLES[OPEN] as Hole).cup;

  it("pays the first ball most, and gives the others ten seconds", () => {
    const state = onHole(3, [
      [x - 1.5, z],
      [-14, 4],
      [-14, -4],
    ]);
    const events = run(state, 1, [flick(state, 0, 0, speedFor(2))]);
    expect(player(state, 0).place).toBe(1);
    expect(player(state, 0).score).toBe(RULES.points[0] + RULES.ace);
    expect(count(events, "closing")).toBe(1);
    expect(state.clock).toBeLessThanOrEqual(RULES.closingSeconds);
  });

  it("pays everyone who needed the fewest putts, but nobody who is still out", () => {
    const state = onHole(4);
    [4, 3, 3, 1].forEach((putts, i) => {
      Object.assign(player(state, i), { putts, place: i < 3 ? i + 1 : 0, x: -14, z: 0 });
    });
    state.home = 3;
    state.clock = 0;
    run(state, 0.1);
    expect(state.players.map((p) => p.gained)).toEqual([0, RULES.fewest, RULES.fewest, 0]);
  });

  it.each([0, 1])("gives the place to the nearer ball when two arrive together, seat %i", (nearer) => {
    const state = onHole(2);
    player(state, nearer).x = x - 0.7;
    player(state, 1 - nearer).x = x + 0.8;
    for (const p of state.players) p.z = z + (p.seat === nearer ? -0.3 : 0.2);
    step(state, [], () => {});
    expect(player(state, nearer).place).toBe(1);
    expect(player(state, 1 - nearer).place).toBe(2);
  });

  it("lets a ball pass that is too fast", () => {
    const state = onHole(1, [[x - 2, z]]);
    Object.assign(player(state, 0), { vx: 20 });
    const events = run(state, 0.2);
    expect(count(events, "lip")).toBeGreaterThan(0);
    expect(player(state, 0).place).toBe(0);
  });
});

describe("the last second", () => {
  const { x, z } = (HOLES[OPEN] as Hole).cup;
  const late = () =>
    onHole(2, [
      [x - 6, z + 3],
      [-14, 4],
    ]);

  it("lets a ball drop that was putted in time", () => {
    const state = late();
    const me = player(state, 0);
    Object.assign(me, { ready: true, aim: Math.atan2(-3, 6) });
    state.clock = 0.05;
    run(state, 2, [flick(state, 0, 0, speedFor(7))]);
    expect(me.score).toBeGreaterThan(0);
  });

  it("takes no putt after the clock", () => {
    const state = late();
    // The second ball rolls on, so the hole is not over yet.
    Object.assign(player(state, 1), { vx: 14 });
    state.clock = 0.01;
    step(state, [], () => {});
    expect(state.phase).toBe("settle");
    run(state, 0.5, [flick(state, 0, 0, 3)]);
    expect(player(state, 0).putts).toBe(0);
  });

  it("ends the hole at once when nothing rolls", () => {
    const state = late();
    state.clock = 0.01;
    run(state, 0.1);
    expect(state.phase).toBe("beat");
  });
});

describe("on the way", () => {
  it("puts a ball from the tea back where it was hit", () => {
    const tea = HOLES.findIndex((h) => h.id === "teaBreak");
    const state = onHole(1, [[-14, -5.2]], tea);
    Object.assign(player(state, 0), { aim: 0, ready: true });
    const events = run(state, 3, [flick(state, 0, 0, 3)]);
    expect(count(events, "splash")).toBe(1);
    expect(player(state, 0).x).toBeCloseTo(-14, 5);
    expect(player(state, 0).ready).toBe(true);
  });

  it("sends a ball through the pocket", () => {
    const deep = HOLES.findIndex((h) => h.pockets.length > 0);
    const from = HOLES[deep]?.pockets[0]?.from as { x: number; z: number };
    const state = onHole(1, [[from.x, from.z]], deep);
    const before = wayLeft(holeOf(state), from);
    run(state, 2.5);
    expect(wayLeft(holeOf(state), player(state, 0))).toBeLessThan(before / 2);
  });

  it("pays the golden button once", () => {
    const gold = HOLES[OPEN]?.gold as { x: number; z: number };
    const state = onHole(2, [
      [gold.x - 1.4, gold.z],
      [gold.x + 1.0, gold.z],
    ]);
    run(state, 0.2);
    expect(state.players.map((p) => p.score)).toEqual([0, RULES.gold]);
  });

  it("carries a ball along a zip", () => {
    const zips = HOLES.findIndex((h) => h.zips.length > 0);
    const zip = HOLES[zips]?.zips[0] as { x: number; z: number };
    const state = onHole(1, [[zip.x, zip.z]], zips);
    run(state, 0.5);
    expect(player(state, 0).x).toBeGreaterThan(zip.x + 2);
  });

  it("swaps the speed of two balls that meet, whichever seat comes first", () => {
    for (const fast of [0, 1]) {
      const state = onHole(2, [
        [-10, 4.4],
        [-10, 4.4],
      ]);
      Object.assign(player(state, fast), { x: -12, vx: 12 });
      run(state, 0.5);
      expect(player(state, 1 - fast).x).toBeGreaterThan(-9);
      expect(player(state, fast).x).toBeLessThan(-10);
    }
  });
});

describe("the crown", () => {
  const chase = () => {
    const state = onHole(2, [
      [-10, 4.4],
      [-7, 4.4],
    ]);
    state.crown = 1;
    player(state, 1).score = 6;
    Object.assign(player(state, 0), { aim: 0, ready: true });
    return state;
  };

  it("loses one point to a rival who hits it, but only once on a hole", () => {
    const state = chase();
    run(state, 2.5, [flick(state, 0, 0, 3)]);
    expect(state.players.map((p) => p.score)).toEqual([1, 5]);
    Object.assign(player(state, 0), { x: -10, z: 4.4, vx: 0, vz: 0, aim: 0, ready: true });
    Object.assign(player(state, 1), { x: -7, z: 4.4, vx: 0, vz: 0 });
    run(state, 1, [flick(state, 0, 0, 3)]);
    expect(player(state, 1).score).toBe(5);
  });

  it("takes nothing when the leader does the hitting, before anyone else has putted", () => {
    const state = chase();
    Object.assign(player(state, 1), { aim: Math.PI, ready: true });
    run(state, 1, [NO_INPUT, flick(state, 1, 0, 3)]);
    expect(state.players.map((p) => p.score)).toEqual([0, 6]);
  });

  it("stands at the back of the tee", () => {
    const state = onHole(4);
    player(state, 2).score = 40;
    while (state.hole === 0) step(state, [], () => {});
    expect(state.crown).toBe(2);
    expect(Math.min(...state.players.map((p) => p.x))).toBe(player(state, 2).x);
  });
});

describe("a tie", () => {
  function tied(): State {
    const state = onHole(3);
    Object.assign(state, { hole: 1, phase: "table", clock: 0 });
    state.players.forEach((p, i) => {
      p.score = i === 1 ? 3 : 9;
    });
    step(state, [], () => {});
    while (state.phase === "intro") step(state, [], () => {});
    return state;
  }

  it("goes to a play-off between the tied players, and the first ball in wins", () => {
    const state = tied();
    expect(state.playoff).toEqual([0, 2]);
    Object.assign(player(state, 2), PLAYOFF.cup);
    while (!game.result(state)) step(state, [], () => {});
    expect(game.result(state)?.map((r) => r.seat)).toEqual([2, 0, 1]);
  });

  it("tells only the winner that they won, even when both balls drop together", () => {
    const state = tied();
    Object.assign(player(state, 0), { x: PLAYOFF.cup.x + 0.5, z: PLAYOFF.cup.z });
    Object.assign(player(state, 2), { x: PLAYOFF.cup.x - 0.75, z: PLAYOFF.cup.z });
    step(state, [], () => {});
    expect(state.phase).toBe("beat");
    expect([0, 2].map((seat) => game.controls(state, seat, "en"))).toMatchObject([
      { title: "You win!" },
      { title: "So close!" },
    ]);
  });

  it("goes to the nearest ball when nobody gets in", () => {
    const state = tied();
    Object.assign(player(state, 0), { x: 5, z: 3 });
    while (!game.result(state)) step(state, [], () => {});
    expect(game.result(state)?.[0]?.seat).toBe(0);
  });
});

it("never leaves a player without a putt for more than 20 seconds", () => {
  for (let seed = 1; seed <= 12; seed++) {
    const idle = Array.from({ length: 8 }, () => 0);
    let longest = 0;
    playMatch(game, {
      setup: setup(8, seed, "full"),
      skill: seed % 2 === 0 ? "easy" : "hard",
      eachStep: ({ state }) => {
        if (state.playoff) return;
        for (const p of state.players) {
          // Watching your own ball roll is part of the putt.
          const busy = p.ready || (p.place === 0 && Math.hypot(p.vx, p.vz) > 0);
          idle[p.seat] = busy ? 0 : (idle[p.seat] as number) + 1 / 60;
          longest = Math.max(longest, idle[p.seat] as number);
        }
      },
    });
    expect(longest).toBeLessThanOrEqual(20);
  }
});

it("is won more often by better players, but not always", () => {
  let wins = 0;
  const matches = 60;
  for (let seed = 0; seed < matches; seed++) {
    const all = setup(4, seed, "full");
    const skilled = seed % 4;
    const rng = createRng(seed);
    const { result } = playMatch(game, {
      setup: { ...all, seats: all.seats.map((s) => ({ ...s, bot: s.id !== skilled })) },
      human: (match, seat) => game.bot(match.state, seat, "hard", rng),
    });
    if (result?.[0]?.seat === skilled) wins++;
  }
  // Pure chance would give 25%.
  expect(wins / matches).toBeGreaterThan(0.42);
  expect(wins / matches).toBeLessThan(0.88);
});

it("points every arrow somewhere that a ball can go", () => {
  playMatch(game, {
    setup: setup(8, 3, "full"),
    eachStep: ({ state, steps }) => {
      if (steps % 20 !== 0) return;
      for (const p of state.players)
        if (p.ready && Math.hypot(p.vx, p.vz) === 0) expect(isClear(holeOf(state), p, p.goal)).toBe(true);
    },
  });
});
