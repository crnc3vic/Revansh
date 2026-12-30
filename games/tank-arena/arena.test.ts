import { createRng, input, NO_INPUT, STEP } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import { LEVELS, play } from "./bots.ts";
import game from "./index.ts";
import { cast, type Hit, inside } from "./sim/geometry.ts";
import { create, crown, result, type Shell, type State, step, type Tank, things } from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";
import { HALF_X, HALF_Z, LIGHTS, YARDS } from "./sim/yards.ts";

const nothing = () => {};
const at = <T>(list: readonly T[], i: number) => list[i] as T;

/** A match in its first round on Pier One, where the lanes along the top and the bottom are free. */
function fighting(count: number, seed = 1): State {
  const state = create(setup(count, seed));
  while (state.phase === "intro") step(state, [], nothing);
  state.nextCrate = 999;
  state.order[0] = 0;
  state.tanks.forEach((t, i) => {
    put(t, -20 + i * 5, 10);
  });
  return state;
}

function put(tank: Tank, x: number, z: number, gun = 0): void {
  Object.assign(tank, { x, z, vx: 0, vz: 0, hull: gun, gun });
}

const shell = (state: State, part: Partial<Shell>): Shell => {
  const id = state.nextId++;
  const s: Shell = {
    id,
    seat: 0,
    shot: id,
    x: 0,
    z: 0,
    dx: 1,
    dz: 0,
    age: 1,
    bounces: 0,
    kind: null,
    drill: "no",
    ...part,
  };
  state.shells.push(s);
  return s;
};

function run(state: State, seconds: number, inputs = [NO_INPUT]): string[] {
  const events: string[] = [];
  for (let i = 0; i < seconds / STEP; i++) step(state, inputs, (e) => events.push(e.type));
  return events;
}

describe.each([...YARDS, LIGHTS])("yard $id", (yard) => {
  const world = { blocks: yard.blocks, cubes: [] };

  it("is the same when turned by 180 degrees", () => {
    for (let x = -HALF_X + 0.5; x < HALF_X; x++)
      for (let z = -HALF_Z + 0.5; z < HALF_Z; z++) expect(inside(world, x, z, 0)).toBe(inside(world, -x, -z, 0));
  });

  it("lets a tank reach every free place", () => {
    const free = (x: number, z: number) =>
      Math.abs(x) <= HALF_X - 1.3 && Math.abs(z) <= HALF_Z - 1.3 && !inside(world, x, z, RULES.tankRadius);
    const seen = new Set<string>();
    const first = at(yard.open, 0);
    const queue: [number, number][] = [[first.x, first.z]];
    while (queue.length > 0) {
      const [x, z] = queue.pop() as [number, number];
      const key = `${x},${z}`;
      if (seen.has(key) || !free(x, z)) continue;
      seen.add(key);
      queue.push([x + 0.5, z], [x - 0.5, z], [x, z + 0.5], [x, z - 0.5]);
    }
    for (const p of [...yard.open, ...yard.starts]) expect(seen.has(`${p.x},${p.z}`), `${p.x},${p.z}`).toBe(true);
  });
});

it("has eight starts on every yard", () => {
  for (const yard of YARDS) expect(yard.starts.length, yard.id).toBeGreaterThanOrEqual(8);
});

describe("shells", () => {
  const hit: Hit = { distance: 0, nx: 0, nz: 0, cube: -1, fence: false };

  it("leave a wall at the angle at which they arrive", () => {
    const state = fighting(2);
    const s = shell(state, { x: 0, z: -8, dx: Math.SQRT1_2, dz: -Math.SQRT1_2 });
    run(state, 0.5);
    expect(s.bounces).toBe(1);
    expect(s.dx).toBeCloseTo(Math.SQRT1_2);
    expect(s.dz).toBeCloseTo(Math.SQRT1_2);
  });

  it("turn a corner on a ramp", () => {
    const ramp = at(YARDS, 0).blocks.find((b) => b.cx === -1 && b.cz === -1);
    expect(ramp).toBeDefined();
    if (!ramp) return;
    expect(cast({ blocks: [ramp], cubes: [] }, ramp.x0 - 5, ramp.mz, 1, 0, 0, 20, hit)).toBe(true);
    expect(hit.distance).toBeCloseTo(6);
    expect(hit.nx).toBeCloseTo(-Math.SQRT1_2);
    expect(hit.nz).toBeCloseTo(-Math.SQRT1_2);
  });

  it("never end up inside a wall or outside the yard", () => {
    playMatch(game, {
      setup: setup(8, 3, "full"),
      eachStep: ({ state }) => {
        for (const s of state.shells) {
          expect(Math.abs(s.x)).toBeLessThanOrEqual(HALF_X);
          expect(Math.abs(s.z)).toBeLessThanOrEqual(HALF_Z);
          if (s.drill !== "in") expect(inside({ blocks: things(state).blocks, cubes: [] }, s.x, s.z, 0)).toBe(false);
        }
      },
    });
  });

  it("break after two bounces, or five in the rush", () => {
    for (const [clock, bounces] of [
      [40, RULES.bounces],
      [10, RULES.rushBounces],
    ] as const) {
      const state = fighting(2);
      for (const t of state.tanks) t.status = "out";
      state.clock = clock;
      shell(state, { x: 0, z: -9, dx: 0.1, dz: -Math.sqrt(0.99) });
      const events = run(state, 8);
      expect(events.filter((e) => e === "bounce").length).toBe(bounces);
      expect(events).toContain("fizzle");
    }
  });

  it("destroy each other when they meet, but not those of the same player", () => {
    const state = fighting(2);
    shell(state, { seat: 0, x: -3, z: -10 });
    shell(state, { seat: 1, x: 3, z: -10, dx: -1 });
    expect(run(state, 0.4)).toContain("clash");
    expect(state.shells.length).toBe(0);
    shell(state, { seat: 0, x: -3, z: -10 });
    shell(state, { seat: 0, x: 3, z: -10, dx: -1 });
    run(state, 0.4);
    expect(state.shells.length).toBe(2);
  });
});

describe("special shells", () => {
  it("splitter: three shells after the first bounce, and only once", () => {
    const state = fighting(2);
    for (const t of state.tanks) t.status = "out";
    shell(state, { x: 0, z: -9, dx: 0.2, dz: -Math.sqrt(0.96), kind: "splitter" });
    const events = run(state, 0.5);
    expect(state.shells.length).toBe(3);
    expect([...events, ...run(state, 3)].filter((e) => e === "split").length).toBe(1);
  });

  it("splitter: also three when it only grazes the wall", () => {
    const state = fighting(2);
    for (const t of state.tanks) t.status = "out";
    shell(state, { x: 0, z: -12.5, dx: Math.sqrt(0.99), dz: -0.1, kind: "splitter" });
    run(state, 0.3);
    expect(state.shells.length).toBe(3);
  });

  it("drill: passes one wall and bounces off the next", () => {
    const state = fighting(2);
    for (const t of state.tanks) t.status = "out";
    const wall = at(things(state).blocks, 0);
    const s = shell(state, { x: wall.x0 - 3, z: wall.mz, kind: "drill", drill: "ready" });
    run(state, (wall.x1 - wall.x0 + 5) / RULES.shellSpeed);
    expect(s.x).toBeGreaterThan(wall.x1);
    expect(s.drill).toBe("no");
    expect(s.bounces).toBe(0);
  });

  it("tells only its owner which shell is loaded", () => {
    const state = fighting(2);
    at(state.tanks, 0).special = "drill";
    expect(JSON.stringify(game.controls(state, 0, "en"))).toContain("Drill");
    expect(JSON.stringify(game.controls(state, 1, "en"))).not.toContain("Drill");
  });

  it("are used by one shot", () => {
    const state = fighting(2);
    const tank = at(state.tanks, 0);
    tank.special = "superball";
    run(state, STEP, [input({ a: true })]);
    run(state, STEP, [NO_INPUT]);
    expect(at(state.shells, 0).kind).toBe("superball");
    expect(tank.special).toBeNull();
  });
});

describe("points", () => {
  const score = (bounces: number, prepare: (s: State) => void = nothing) => {
    const state = fighting(3);
    prepare(state);
    const before = at(state.tanks, 0).score;
    const victim = at(state.tanks, 1);
    shell(state, { x: victim.x - 2, z: victim.z, bounces });
    run(state, 0.2);
    expect(victim.status).toBe("crane");
    return at(state.tanks, 0).score - before;
  };

  it("are 1 for a direct hit, 2 for a bank, and one more for the sole leader", () => {
    expect(score(0)).toBe(RULES.directPoints);
    expect(score(1)).toBe(RULES.bankPoints);
    const lead = (s: State) => {
      at(s.tanks, 1).score = 5;
    };
    expect(score(1, lead)).toBe(RULES.bankPoints + RULES.crownPoints);
    const shared = (s: State) => {
      lead(s);
      at(s.tanks, 2).score = 5;
    };
    expect(score(1, shared)).toBe(RULES.bankPoints);
  });

  it("go down by one for your own shell, never below zero", () => {
    for (const [before, after] of [
      [0, 0],
      [3, 2],
    ]) {
      const state = fighting(2);
      const me = at(state.tanks, 0);
      me.score = before as number;
      shell(state, { x: me.x - 2, z: me.z, bounces: 1 });
      run(state, 0.2);
      expect(me.status).toBe("crane");
      expect(me.score).toBe(after);
    }
  });

  it("count for both when two tanks hit each other in the same step", () => {
    const state = fighting(2);
    const [a, b] = [at(state.tanks, 0), at(state.tanks, 1)];
    shell(state, { seat: 0, x: b.x, z: b.z });
    shell(state, { seat: 1, x: a.x, z: a.z });
    run(state, STEP);
    expect([a.score, b.score]).toEqual([1, 1]);
    expect([a.status, b.status]).toEqual(["crane", "crane"]);
  });

  it("go to the closer shell when two hit one tank, whatever the seats", () => {
    for (const closer of [0, 1]) {
      const state = fighting(3);
      const victim = at(state.tanks, 2);
      for (const seat of [0, 1])
        shell(state, { seat, x: victim.x, z: victim.z + (seat === 0 ? 1 : -1) * (seat === closer ? 0.6 : 0.9), dx: 1 });
      run(state, STEP);
      expect(at(state.tanks, closer).score).toBe(1);
      expect(at(state.tanks, 1 - closer).score).toBe(0);
    }
  });
});

describe("a tank", () => {
  it("fires on release, also after the shortest tap, and has two shells", () => {
    const state = fighting(2);
    for (let i = 0; i < 3; i++) {
      run(state, STEP, [input({ a: true })]);
      run(state, STEP, [NO_INPUT]);
    }
    expect(state.shells.length).toBe(RULES.ammo);
  });

  it("stands still and turns its gun while Fire is held", () => {
    const state = fighting(2);
    const tank = at(state.tanks, 0);
    const { x } = tank;
    run(state, 0.8, [input({ x: 0, y: 1, a: true })]);
    expect(tank.gun).toBeCloseTo(-Math.PI / 2, 1);
    expect(tank.x).toBeCloseTo(x);
    expect(tank.hull).toBe(0);
  });

  it("is safe after landing until its first shell is loaded", () => {
    const state = fighting(2);
    const tank = at(state.tanks, 1);
    Object.assign(tank, { safe: 1, ammo: 0 });
    shell(state, { x: tank.x, z: tank.z });
    expect(run(state, STEP)).toContain("shield");
    expect(tank.status).toBe("on");
    tank.ammo = 1;
    shell(state, { x: tank.x, z: tank.z });
    run(state, STEP);
    expect(tank.status).toBe("crane");
  });

  it("is never wedged in by the cube of a neighbour", () => {
    const state = fighting(3);
    const [victim, near] = [at(state.tanks, 1), at(state.tanks, 2)];
    // The square under the victim reaches under the other tank.
    put(victim, -15.9, victim.z);
    put(near, victim.x + 2.6, victim.z);
    shell(state, { x: victim.x - 1, z: victim.z });
    run(state, STEP);
    expect(victim.status).toBe("crane");
    expect(state.cubes.length).toBe(0);
  });

  it("comes back where its player steers the crane, with an empty gun", () => {
    const state = fighting(2);
    const tank = at(state.tanks, 0);
    Object.assign(tank, { status: "crane", back: 1, x: 0, z: 10 });
    run(state, 1 + STEP, [input({ x: 1 })]);
    expect(tank.status).toBe("on");
    expect(tank.x).toBeGreaterThan(14);
    expect(tank.ammo).toBe(0);
  });

  it("leaves a cube that bounces shells and crumbles after three", () => {
    const state = fighting(2);
    const victim = at(state.tanks, 1);
    shell(state, { x: victim.x, z: victim.z });
    run(state, STEP);
    const cube = at(state.cubes, 0);
    expect(cube).toMatchObject({ seat: 1, hits: 3 });
    victim.status = "out";
    for (let i = 0; i < 3; i++) shell(state, { seat: 1, x: cube.x + 4 + i, z: cube.z, dx: -1 });
    const events = run(state, 0.5);
    expect(events.filter((e) => e === "bounce").length).toBe(3);
    expect(events).toContain("crumble");
    expect(state.cubes.length).toBe(0);
  });
});

describe("the clock", () => {
  it("counts a hit in the last step, and none after it", () => {
    for (const [distance, points] of [
      [1.6, 1],
      [3.4, 0],
    ] as const) {
      const state = fighting(2);
      const victim = at(state.tanks, 1);
      at(state.tanks, 0).score = 2;
      shell(state, { x: victim.x - distance, z: victim.z });
      state.clock = STEP / 2;
      run(state, STEP);
      expect(state.phase).toBe("table");
      run(state, 1);
      expect(at(state.tanks, 0).score).toBe(2 + points);
    }
  });

  it("starts a decider between the leaders when the last hit makes them level", () => {
    const state = fighting(3);
    at(state.tanks, 0).score = 3;
    at(state.tanks, 1).score = 4;
    const victim = at(state.tanks, 2);
    shell(state, { x: victim.x - 1.6, z: victim.z });
    state.clock = STEP / 2;
    expect(run(state, STEP)).toContain("decider");
    expect(state.finalists).toEqual([0, 1]);
    expect(state.tanks.map((t) => t.status)).toEqual(["on", "on", "out"]);
    expect(crown(state)).toBeNull();
  });
});

describe("the decider", () => {
  function decider(): State {
    const state = fighting(3);
    state.clock = STEP / 2;
    run(state, STEP);
    while (state.phase === "intro") step(state, [], nothing);
    return state;
  }
  const winner = (state: State) => {
    run(state, 3);
    return result(state)?.[0]?.seat;
  };

  it("ends in time when nobody moves", () => {
    const state = decider();
    run(state, RULES.deciderSeconds + STEP);
    expect(state.winner).not.toBeNull();
    expect(winner(state)).toBe(state.winner);
  });

  it("gives a last step that takes everyone to the tank nearest to the middle", () => {
    for (const near of [0, 1, 2]) {
      const state = decider();
      state.tanks.forEach((t, i) => {
        put(t, i === near ? 2.9 : 0, i === near ? 0 : i === (near + 1) % 3 ? 3 : -3);
      });
      state.clock = RULES.deciderSeconds;
      run(state, STEP);
      expect(winner(state)).toBe(near);
    }
  });

  it("is won by the other one after a hit, and by nobody else when two hit each other", () => {
    const state = decider();
    const [a, b, c] = [at(state.tanks, 0), at(state.tanks, 1), at(state.tanks, 2)];
    put(a, -4, 0);
    put(b, 5, 0);
    c.status = "out";
    shell(state, { seat: 0, x: b.x, z: b.z });
    shell(state, { seat: 1, x: a.x, z: a.z });
    run(state, STEP);
    expect(winner(state)).toBe(0);
  });
});

it("is won more often by a better player, but not always", () => {
  let wins = 0;
  const matches = 60;
  for (let seed = 0; seed < matches; seed++) {
    const all = setup(4, seed);
    const skilled = seed % 4;
    const rng = createRng(seed);
    const twiceAsAccurate = { ...LEVELS.hard, miss: LEVELS.hard.miss / 2 };
    const { result: table } = playMatch(game, {
      setup: { ...all, seats: all.seats.map((s) => ({ ...s, bot: s.id !== skilled })) },
      skill: "hard",
      human: ({ state }, seat) => play(state, seat, twiceAsAccurate, rng),
    });
    if (table?.[0]?.seat === skilled) wins++;
  }
  // Pure chance would give 25%.
  expect(wins / matches).toBeGreaterThan(0.3);
  expect(wins / matches).toBeLessThan(0.8);
});
