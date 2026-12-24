import { type GameEvent, type Input, input, NO_INPUT } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import game from "./index.ts";
import { create, goal, held, type Kind, type Plot, rectOf, STAGE, type State, step, type Thing } from "./sim/index.ts";
import { gap, MAPS } from "./sim/maps.ts";
import { distance, openCells } from "./sim/paths.ts";
import { RULES } from "./sim/rules.ts";

/** A quiet day: no weather and nothing that breaks. */
function quiet(crabs = 2, map = 0): State {
  const s = create(setup(crabs, 1, "full"));
  s.map = map;
  s.phase = "work";
  s.clock = 60;
  s.hazards = [];
  for (const p of s.plots) p.stage = STAGE.walls;
  s.crabs.forEach((c, i) => {
    Object.assign(c, { x: -2 + i * 4, z: 5.6, angle: 0 });
  });
  return s;
}

function run(s: State, seconds: number, inputs: Partial<Record<number, Partial<Input>>> = {}): GameEvent[] {
  const events: GameEvent[] = [];
  const steps = Math.max(1, Math.round(seconds * 60));
  for (let i = 0; i < steps; i++) {
    const all = s.crabs.map((c) => {
      const mine = inputs[c.seat];
      if (!mine) return NO_INPUT;
      // A press lasts for one step, a held button for all.
      return input(i === 0 ? mine : { ...mine, pressedA: false, pressedB: false, actions: [] });
    });
    step(s, all, (e) => events.push(e));
  }
  return events;
}

const seen = (events: GameEvent[], type: string) => events.filter((e) => e.type === type).length;

let id = 900;
function put(s: State, kind: Kind, x: number, z: number, sign = -1): Thing {
  const t: Thing = { id: id++, kind, sign, x, z, vx: 0, vz: 0, angle: 0, age: 0, by: [], fly: null, goat: null };
  if (kind === "goat") t.goat = { rest: 0, eat: 0, stay: 20, leaving: -1 };
  s.things.push(t);
  return t;
}

function give(s: State, crab: number, kind: Kind, sign = -1): Thing {
  const c = s.crabs[crab]!;
  const t = put(s, kind, c.x, c.z, sign);
  t.by = [crab];
  c.hold = t.id;
  return t;
}

/** In front of a plot and looking at it. */
function stand(s: State, crab: number, p: Plot, side = 0): void {
  const r = rectOf(s, p);
  Object.assign(s.crabs[crab]!, { x: r.x + side, z: r.z + r.d + 1, vx: 0, vz: 0, angle: -Math.PI / 2 });
}

const PRESS = { a: true, pressedA: true };

describe("maps", () => {
  it.each(MAPS.map((m) => [m.id, m] as const))("%s: a crab can reach everything from everywhere", (_, map) => {
    const goals = [...map.plots, ...map.stands, map.saw, map.sawOut, ...map.pipes, ...map.gates];
    for (const goal of [...goals, { x: map.pier, z: -6 }])
      for (const { x, z } of openCells(map))
        expect(distance(map, x, z, goal), `from ${x}, ${z} to ${JSON.stringify(goal)}`).toBeLessThan(200);
    expect(gap(map.plots[0]!, map.starts.x, map.starts.z)).toBeGreaterThan(RULES.crab);
  });
});

describe("building", () => {
  it("goes through every stage and ends the day when all have a home", () => {
    const s = quiet();
    const [first, second] = s.plots as [Plot, Plot];
    second.stage = STAGE.done;
    stand(s, 0, first);
    const bring = (kind: Kind, sign = -1) => {
      give(s, 0, kind, sign);
      run(s, 1 / 60, { 0: PRESS });
    };
    for (let i = 0; i < 3; i++) bring("stone");
    expect(first).toMatchObject({ stage: STAGE.walls, have: 3 });
    run(s, RULES.wallWork + 0.1, { 0: { a: true } });
    expect(first.stage).toBe(STAGE.frame);
    bring("beam");
    run(s, RULES.frameWork + 0.1, { 0: { a: true } });
    bring("tiles");
    bring("tiles");
    run(s, RULES.roofWork + 0.1, { 0: { a: true } });
    expect(first.stage).toBe(STAGE.door);
    bring("door", first.sign);
    expect(first.stage).toBe(STAGE.done);
    expect(s.phase).toBe("dock");
  });

  it("takes nothing that it does not need yet", () => {
    const s = quiet();
    stand(s, 0, s.plots[0]!);
    give(s, 0, "tiles");
    run(s, 0.3, { 0: PRESS });
    expect(s.plots[0]).toMatchObject({ stage: STAGE.walls, have: 0 });
    expect(s.crabs[0]!.hold).toBe(-1);
    expect(s.things.map((t) => t.kind)).toEqual(["tiles"]);
  });

  it("goes faster with two crabs", () => {
    const time = (crabs: number[]) => {
      const s = quiet();
      const p = s.plots[0]!;
      p.have = 3;
      stand(s, 0, p, -1);
      stand(s, 1, p, 1);
      let steps = 0;
      while (p.stage === STAGE.walls && steps++ < 600)
        run(s, 1 / 60, Object.fromEntries(crabs.map((i) => [i, { a: true }])));
      return steps;
    };
    expect(time([0, 1])).toBeLessThan(time([0]) * 0.65);
  });

  it("refuses a wrong door and leaves it in the claws", () => {
    const s = quiet();
    const p = s.plots[0]!;
    p.stage = STAGE.door;
    stand(s, 0, p);
    give(s, 0, "door", (p.sign + 1) % 3);
    expect(seen(run(s, 1 / 60, { 0: PRESS }), "wrong")).toBe(1);
    expect(p.stage).toBe(STAGE.door);
    expect(held(s, s.crabs[0]!)?.kind).toBe("door");
  });

  it("needs the rubble gone first", () => {
    const s = quiet();
    const p = s.plots[0]!;
    p.stage = STAGE.rubble;
    stand(s, 0, p);
    run(s, 1 / 60, { 0: PRESS });
    expect(p.stage).toBe(STAGE.walls);
    expect(held(s, s.crabs[0]!)?.kind).toBe("rock");
  });

  it("saws a log into a beam", () => {
    const s = quiet();
    const { saw } = MAPS[0]!;
    Object.assign(s.crabs[0]!, { x: saw.x, z: saw.z - saw.d - 1, angle: Math.PI / 2 });
    give(s, 0, "log");
    run(s, RULES.sawWork + 0.2, { 0: PRESS });
    expect(s.things.map((t) => t.kind)).toEqual(["beam"]);
  });
});

describe("the phone", () => {
  it("names what each button does with full and with empty claws", () => {
    const s = quiet();
    expect(game.controls(s, 0, "en")).toMatchObject({ a: "Grab", b: "Dash" });
    give(s, 0, "stone");
    expect(game.controls(s, 0, "en")).toMatchObject({ a: "Put down", b: "Throw" });
    expect(game.controls(s, 0, "en")).not.toHaveProperty("bOff");
  });

  it("dims Throw for a beam, which nobody can throw", () => {
    const s = quiet();
    give(s, 0, "beam");
    expect(game.controls(s, 0, "en")).toMatchObject({ b: "Throw", bOff: true });
  });
});

describe("the wish", () => {
  const note = (s: State, seat: number) => JSON.stringify(game.controls(s, seat, "en"));

  it("is only on its owner's phone until somebody says it, and then on the TV as well", () => {
    const s = quiet(4);
    const p = s.plots[0]!;
    p.stage = STAGE.roof;
    for (const { seat } of s.crabs) expect(note(s, seat).includes("House 1 wants")).toBe(seat === p.owner);
    const other = s.crabs.find((c) => c.seat !== p.owner)!.seat;
    const tell = { actions: [{ type: "choice" as const, id: "tell", value: 0 }] };
    run(s, 1 / 60, { [other]: tell });
    expect(p.told).toBe(false);
    run(s, 1 / 60, { [p.owner]: tell });
    expect(p.told).toBe(true);
    expect(note(s, p.owner)).not.toContain("wants");
  });

  it("is called out when nobody says it for a while", () => {
    const s = quiet();
    s.plots[0]!.stage = STAGE.door;
    run(s, RULES.wishPatience - 0.5);
    expect(s.plots[0]!.told).toBe(false);
    run(s, 1);
    expect(s.plots[0]!.told).toBe(true);
  });
});

describe("carrying and throwing", () => {
  it("lets one crab drag a beam and two walk with it", () => {
    const walk = (two: boolean) => {
      const s = quiet();
      Object.assign(s.crabs[0]!, { x: -12, z: 5.6 });
      Object.assign(s.crabs[1]!, { x: -12 + RULES.beamLength, z: 5.6 });
      const t = give(s, 0, "beam");
      Object.assign(t, { x: -12 + RULES.beamLength / 2, z: 5.6 });
      if (two) run(s, 1 / 60, { 1: PRESS });
      const from = s.crabs[0]!.x;
      expect(t.by.length).toBe(two ? 2 : 1);
      run(s, 1, two ? { 0: { x: 1 }, 1: { x: 1 } } : { 0: { x: 1 } });
      return s.crabs[0]!.x - from;
    };
    expect(walk(true)).toBeGreaterThan(walk(false) * 1.7);
  });

  it("throws to a friend, who catches it", () => {
    const s = quiet();
    Object.assign(s.crabs[0]!, { x: -4, z: 5.6, angle: 0.2 });
    Object.assign(s.crabs[1]!, { x: 4, z: 5.6 });
    give(s, 0, "tiles");
    expect(seen(run(s, 1.2, { 0: { pressedB: true } }), "catch")).toBe(1);
    expect(held(s, s.crabs[1]!)?.kind).toBe("tiles");
  });

  it("counts a throw into a house, and breaks tiles that land on the ground", () => {
    const s = quiet();
    const p = s.plots[0]!;
    p.stage = STAGE.roof;
    Object.assign(s.crabs[0]!, { x: rectOf(s, p).x, z: 1.5, angle: -Math.PI / 2 });
    give(s, 0, "tiles");
    run(s, 1, { 0: { pressedB: true } });
    expect(p.have).toBe(1);
    Object.assign(s.crabs[0]!, { x: 0, z: 5.6, angle: Math.PI });
    give(s, 0, "tiles");
    expect(seen(run(s, 1, { 0: { pressedB: true } }), "smash")).toBe(1);
    expect(s.things).toEqual([]);
  });

  it.each([
    [0, 1],
    [1, 0],
  ])("gives one thing to one crab when two grab it in the same step (%i first)", (a, b) => {
    const s = quiet();
    s.steps = a;
    put(s, "stone", 0, 5.6);
    Object.assign(s.crabs[a]!, { x: -1.4, z: 5.6, angle: 0 });
    Object.assign(s.crabs[b]!, { x: 1.4, z: 5.6, angle: Math.PI });
    run(s, 1 / 60, { 0: PRESS, 1: PRESS });
    expect(s.crabs.filter((c) => c.hold >= 0).length).toBe(1);
  });

  it("knocks the load out of a crab that somebody runs into", () => {
    const s = quiet();
    Object.assign(s.crabs[0]!, { x: -2.5, z: 5.6, angle: 0 });
    Object.assign(s.crabs[1]!, { x: 0, z: 5.6 });
    give(s, 1, "stone");
    run(s, 0.3, { 0: { pressedB: true } });
    expect(s.crabs[1]!.hold).toBe(-1);
    expect(s.things.length).toBe(1);
  });
});

describe("trouble", () => {
  it("burns a house back by three parts at most", () => {
    const s = quiet();
    const p = s.plots[0]!;
    Object.assign(p, { stage: STAGE.done, fire: RULES.burnEvery, burns: 0 });
    run(s, RULES.burnEvery * 5);
    expect(p).toMatchObject({ stage: STAGE.roof, have: 0, fire: -1 });
  });

  it("goes out with one bucket, carried or thrown", () => {
    for (const thrown of [false, true]) {
      const s = quiet();
      const p = s.plots[0]!;
      Object.assign(p, { stage: STAGE.roof, fire: 4 });
      stand(s, 0, p);
      if (thrown) s.crabs[0]!.z += 3;
      give(s, 0, "bucket");
      run(s, 1, { 0: thrown ? { pressedB: true } : PRESS });
      expect(p.fire, thrown ? "thrown" : "carried").toBe(-1);
    }
  });

  it("lifts loose tiles in the wind, but not a roof that is hammered down", () => {
    const s = quiet();
    Object.assign(s.plots[0]!, { stage: STAGE.roof, have: 1 });
    Object.assign(s.plots[1]!, { stage: STAGE.door });
    s.hazards = [{ kind: "gust", at: 0, a: 0, warned: true, done: false }];
    run(s, RULES.gustSeconds + 0.2);
    expect(s.plots[0]).toMatchObject({ stage: STAGE.roof, have: 0 });
    expect(s.plots[1]!.stage).toBe(STAGE.door);
    expect(s.gust).toBeNull();
  });

  it("has goats that eat what lies around, and that swim when thrown into the sea", () => {
    const s = quiet();
    put(s, "log", 4, 6);
    const t = put(s, "goat", 0, 6);
    expect(seen(run(s, 5), "eaten")).toBe(1);
    Object.assign(s.crabs[0]!, { x: 0, z: -6, angle: -Math.PI / 2 });
    t.by = [0];
    s.crabs[0]!.hold = t.id;
    run(s, 1, { 0: { pressedB: true } });
    expect(s.things).toEqual([]);
  });

  it("stops a burst pipe when somebody holds Grab on it", () => {
    const s = quiet();
    s.pipes = [{ x: 0, z: 5.6, age: 0, fix: 0 }];
    Object.assign(s.crabs[0]!, { x: 1, z: 5.6, angle: Math.PI });
    run(s, RULES.pipeWork + 0.1, { 0: { a: true } });
    expect(s.pipes).toEqual([]);
  });
});

describe("winning together", () => {
  it("gives stars for homes, and none below the first goal", () => {
    const s = quiet(4);
    s.phase = "over";
    const stars = [goal(s, 1) - 1, goal(s, 1), goal(s, 2), goal(s, 3)].map((homes) => {
      s.homes = homes;
      return game.outcome?.(s)?.stars;
    });
    expect(stars).toEqual([0, 1, 2, 3]);
    s.homes = goal(s, 1) - 1;
    expect(game.outcome?.(s)?.won).toBe(false);
  });

  it("counts a door that goes in during the last step", () => {
    const s = quiet();
    const p = s.plots[0]!;
    p.stage = STAGE.door;
    s.clock = 1 / 60;
    stand(s, 0, p);
    give(s, 0, "door", p.sign);
    run(s, 1 / 60, { 0: PRESS });
    expect(s.phase).toBe("dock");
    run(s, RULES.dockSeconds + 0.1);
    expect(s.homes).toBe(1);
  });

  it("goes better for a better team", () => {
    const homes = (skill: "easy" | "hard") => {
      let sum = 0;
      for (let seed = 1; seed <= 6; seed++)
        playMatch(game, {
          setup: setup(4, seed, "full"),
          skill,
          eachStep: (m) => {
            if (m.result) sum += m.state.homes;
          },
        });
      return sum;
    };
    expect(homes("hard")).toBeGreaterThan(homes("easy") * 1.2);
  });
});
