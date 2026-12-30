import { createRng, input, NO_INPUT, STEP } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import { play, SKILL } from "./bots.ts";
import game from "./index.ts";
import { type Boat, create, type Light, openWater, reach, type State, step } from "./sim/index.ts";
import { LAGOONS, RULES } from "./sim/rules.ts";

const nothing = () => {};

/** A round on open water with every boat far away from the others, sailing right. */
function riding(count: number): State {
  const state = create(setup(count, 1, "full"));
  while (state.phase === "ready") step(state, [], nothing);
  state.order = [LAGOONS.findIndex((l) => l.rocks.length === 0)];
  state.boats.forEach((boat, i) => {
    place(boat, -30, -14 + i * 9);
  });
  return state;
}

const boat = (state: State, seat: number) => state.boats[seat] as Boat;

function place(b: Boat, x: number, z: number, angle = 0): void {
  Object.assign(b, { x, z, angle, speed: RULES.speed, steer: 0 });
}

/** Lays a straight piece of light from (x, z) in the given direction. */
function lay(state: State, owner: number, x: number, z: number, angle: number, pieces = 30): Light[] {
  const by = boat(state, owner);
  const made = Array.from(
    { length: pieces },
    (_, i): Light => ({
      n: by.laid++,
      x: x + Math.cos(angle) * i * 0.75,
      z: z + Math.sin(angle) * i * 0.75,
      angle,
      owner,
      born: state.clock,
      solidFrom: state.clock,
    }),
  );
  by.laid++;
  by.trail.push(...made);
  return made;
}

function run(state: State, seconds: number, inputs = [NO_INPUT]): string[] {
  const events: string[] = [];
  for (let i = 0; i < seconds / STEP; i++) step(state, inputs, (e) => events.push(`${e.type} ${e.seat ?? ""}`));
  return events;
}

describe("light", () => {
  it("sinks a rival without a shield, and pays its owner and everyone afloat", () => {
    const state = riding(3);
    boat(state, 0).glow = 0;
    lay(state, 1, -25, -20, Math.PI / 2, 14);
    const events = run(state, 0.6);
    expect(events).toContain("sink 0");
    expect(state.boats.map((b) => b.score)).toEqual([0, RULES.snag + RULES.outlive, RULES.outlive]);
  });

  it("breaks a shield first, and only once", () => {
    const state = riding(3);
    boat(state, 0).glow = RULES.shieldNeeds;
    lay(state, 1, -25, -20, Math.PI / 2, 14);
    lay(state, 1, -12, -20, Math.PI / 2, 14);
    const events = run(state, 0.7);
    expect(events).toContain("shield 0");
    expect(boat(state, 0).afloat).toBe(true);
    expect(run(state, 1)).toContain("sink 0");
  });

  it("never hurts its owner", () => {
    const state = riding(3);
    boat(state, 0).glow = 0;
    lay(state, 0, -25, -20, Math.PI / 2, 14);
    run(state, 0.8);
    expect(boat(state, 0).afloat).toBe(true);
  });

  it("is harmless once it has faded", () => {
    const state = riding(3);
    boat(state, 0).glow = 0;
    state.clock = RULES.lightSeconds;
    for (const light of lay(state, 1, -25, -20, Math.PI / 2, 14)) light.born = light.solidFrom = 0;
    run(state, 0.6);
    expect(boat(state, 0).afloat).toBe(true);
  });

  it("goes out in the mist", () => {
    const state = riding(2);
    state.clock = RULES.mistUntil - 1;
    lay(state, 1, -40, 0, 0, 10);
    run(state, 0.1);
    for (const { x, z } of boat(state, 1).trail) expect(reach(x, z, openWater(state))).toBeLessThan(1.05);
  });

  it("sinks two boats in the same step whatever their seats, and neither outlives the other", () => {
    const state = riding(3);
    for (const seat of [0, 1]) boat(state, seat).glow = 0;
    place(boat(state, 0), -30, -10);
    place(boat(state, 1), -30, 10);
    place(boat(state, 2), 30, 0);
    lay(state, 2, -25, -20, Math.PI / 2, 54);
    run(state, 0.6);
    expect(state.boats.map((b) => b.afloat)).toEqual([false, false, true]);
    expect(state.boats.map((b) => b.score)).toEqual([0, 0, 2 * (RULES.snag + RULES.outlive)]);
    expect(state.phase).toBe("end");
  });
});

describe("stealing", () => {
  it("turns light that a boat rides beside, and fills its glow", () => {
    const state = riding(2);
    boat(state, 0).glow = 0;
    const wall = lay(state, 1, -30, -12, 0);
    run(state, 1);
    expect(wall.filter((l) => l.owner === 0).length).toBeGreaterThan(8);
    expect(boat(state, 0).glow).toBeGreaterThan(0.2);
  });

  it("does nothing for a boat that only crosses", () => {
    const state = riding(2);
    const wall = lay(state, 1, -25, -20, Math.PI / 2, 14);
    run(state, 1);
    expect(wall.every((l) => l.owner === 1)).toBe(true);
  });

  it("goes to the nearer of two boats, with the seats either way round", () => {
    for (const [near, far] of [
      [0, 1],
      [1, 0],
    ] as const) {
      const state = riding(3);
      place(boat(state, near), -30, -1.6);
      place(boat(state, far), -30, 2.6);
      place(boat(state, 2), 30, 15);
      const wall = lay(state, 2, -30, 0, 0);
      run(state, 0.6);
      const count = (seat: number) => wall.filter((l) => l.owner === seat).length;
      expect(count(near)).toBeGreaterThan(3);
      expect(count(far)).toBe(0);
      expect(boat(state, near).claiming).toBe(true);
      expect(boat(state, far).beside).toBe(0);
    }
  });

  it("still works for a ghost, whose trap pays", () => {
    const state = riding(3);
    boat(state, 0).afloat = false;
    lay(state, 1, -30, -12, 0);
    run(state, 0.8);
    const stolen = boat(state, 1).trail.find((l) => l.owner === 0) as Light;
    expect(stolen).toBeDefined();
    run(state, RULES.settleSeconds);
    place(boat(state, 1), stolen.x, stolen.z);
    boat(state, 1).glow = 0;
    const before = boat(state, 0).score;
    run(state, STEP * 2);
    expect(boat(state, 0).score - before).toBe(RULES.snag);
    expect(boat(state, 0).stats.haunts).toBe(1);
  });

  it("ends with the last light", () => {
    const state = riding(2);
    state.clock = RULES.mistUntil;
    for (const b of state.boats) place(b, -6, b.seat * 5);
    const wall = lay(state, 1, -6, 2, 0, 14);
    run(state, 0.5);
    expect(wall.every((l) => l.owner === 1)).toBe(true);
  });
});

describe("a round", () => {
  it("pays more for sinking the crown", () => {
    const state = riding(3);
    state.crown = 0;
    boat(state, 0).glow = 0;
    lay(state, 1, -25, -20, Math.PI / 2, 14);
    run(state, 0.6);
    expect(boat(state, 1).score).toBe(RULES.snag + RULES.crownBounty + RULES.outlive);
  });

  it("pays double at the end", () => {
    const state = riding(3);
    state.round = RULES.rounds - 1;
    boat(state, 0).glow = 0;
    lay(state, 1, -25, -20, Math.PI / 2, 14);
    run(state, 0.6);
    expect(boat(state, 1).score).toBe((RULES.snag + RULES.outlive) * RULES.lastRoundPays);
  });

  it("counts a sinking in the last step of the clock, and ends once", () => {
    const state = riding(3);
    state.clock = RULES.roundLimitSeconds - STEP * 1.5;
    state.boats.forEach((b, i) => {
      place(b, (i - 1) * 3, 0);
    });
    boat(state, 0).glow = 0;
    lay(state, 1, boat(state, 0).x + 0.25, 0, 0, 1);
    const events = run(state, STEP * 4);
    expect(events.filter((e) => e.startsWith("sink"))).toEqual(["sink 0"]);
    expect(events.filter((e) => e.startsWith("end"))).toHaveLength(1);
    expect(boat(state, 1).score).toBe(RULES.snag + RULES.outlive);
  });

  it("keeps every boat on the water, on every lagoon", () => {
    LAGOONS.forEach((lagoon, i) => {
      const state = create(setup(8, i + 1, "full"));
      state.order = [i];
      for (let k = 0; k < 40 / STEP && state.round === 0; k++) {
        step(state, [input({ x: 0.1, a: true })], nothing);
        for (const b of state.boats) {
          if (!b.afloat) continue;
          if (state.phase === "ride") expect(reach(b.x, b.z, openWater(state))).toBeLessThan(1.1);
          for (const rock of lagoon.rocks) expect(Math.hypot(b.x - rock.x, b.z - rock.z)).toBeGreaterThan(rock.r - 0.5);
        }
      }
    });
  });
});

describe("a match", () => {
  /** Puts the match at the end of its last round with these scores. */
  function finished(scores: number[]): State {
    const state = create(setup(scores.length, 3, "quick"));
    state.round = RULES.roundsQuick - 1;
    state.phase = "table";
    state.wait = STEP / 2;
    scores.forEach((score, seat) => {
      boat(state, seat).score = score;
    });
    step(state, [], nothing);
    return state;
  }

  it("goes to the most points without a decider", () => {
    expect(game.result(finished([3, 9, 5]))?.map((r) => r.seat)).toEqual([1, 2, 0]);
  });

  it("settles a tie in a decider between those who are level", () => {
    const state = finished([4, 9, 9]);
    expect(state.finalists).toEqual([1, 2]);
    expect(boat(state, 0).afloat).toBe(false);
    while (state.phase !== "ride") step(state, [], nothing);
    boat(state, 1).glow = 0;
    const { x, z, angle } = boat(state, 1);
    lay(state, 0, x + Math.cos(angle) * 2, z + Math.sin(angle) * 2, angle, 3);
    while (!game.result(state)) step(state, [], nothing);
    expect(game.result(state)?.[0]).toMatchObject({ seat: 2, score: 9, place: 1 });
    expect(boat(state, 0).score, "a decider pays no points").toBe(4);
  });

  it("lets only those who lasted longest ride another decider", () => {
    const state = finished([9, 9, 9]);
    while (state.phase !== "ride") step(state, [], nothing);
    Object.assign(boat(state, 0), { afloat: false, sankAt: 3 });
    for (const seat of [1, 2]) Object.assign(boat(state, seat), { afloat: false, sankAt: 5 });
    Object.assign(state, { phase: "table", wait: STEP / 2 });
    step(state, [], nothing);
    expect(state.finalists).toEqual([1, 2]);
  });

  const winRate = (skill: (typeof SKILL)["hard"], others: "easy" | "normal", matches: number) => {
    let wins = 0;
    for (let seed = 0; seed < matches; seed++) {
      const all = setup(4, seed, "full");
      const seat = seed % 4;
      const rng = createRng(seed);
      const { result } = playMatch(game, {
        setup: { ...all, seats: all.seats.map((s) => ({ ...s, bot: s.id !== seat })) },
        skill: others,
        human: (match, id) => play(match.state, id, skill, rng),
      });
      if (result?.[0]?.seat === seat) wins++;
    }
    return wins / matches;
  };

  // Pure chance would give 25%.
  it("is won more often by better players, but not always", () => {
    const share = winRate(SKILL.hard, "normal", 40);
    expect(share).toBeGreaterThan(0.36);
    expect(share).toBeLessThan(0.85);
  });

  it("does not reward hiding", () => {
    expect(winRate({ ...SKILL.normal, nerve: 0 }, "normal", 40)).toBeLessThan(0.25);
  });
});
