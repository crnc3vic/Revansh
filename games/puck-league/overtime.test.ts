import { createRng, type GameEvent, type Input, input, NO_INPUT, randRange, STEP } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import game from "./index.ts";
import { create, type Figure, forward, type State, step, type Team } from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";

const GATE = RULES.gate[0];

/** Four people in play, with everyone parked in a corner far from the action. */
function table(seed = 1, count = 4): State {
  const all = setup(count, seed, "full");
  const state = create({ ...all, seats: all.seats.map((s) => ({ ...s, bot: false })) });
  while (state.phase === "ready") step(state, [], () => {});
  state.figures.forEach((f, i) => {
    put(f, forward(f.team) * -12, i % 2 === 0 ? -10.5 : 10.5);
  });
  state.puck.x = 0;
  return state;
}

const put = (f: Figure, x: number, z: number, angle = f.angle) => Object.assign(f, { x, z, angle, vx: 0, vz: 0 });

function run(state: State, seconds: number, inputs: (Input | undefined)[] = []): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < Math.round(seconds / STEP); i++) step(state, inputs as Input[], (e) => events.push(e));
  return events;
}

/** Input for one figure, in the seat that it has. */
const only = (f: Figure, part: Partial<Input>) => {
  const all: Input[] = [];
  all[f.seat as number] = input(part);
  return all;
};
const of = (state: State, team: Team, i = 0) => state.figures.filter((f) => f.team === team)[i] as Figure;
const give = (state: State, f: Figure) => {
  Object.assign(state.puck, { x: f.x + Math.cos(f.angle) * 1.7, z: f.z + Math.sin(f.angle) * 1.7, vx: 0, vz: 0 });
  state.puck.owner = f.id;
};

/** Sends the puck over the goal line of the other team. */
function score(state: State, team: Team): GameEvent[] {
  const dir = forward(team);
  Object.assign(state.puck, { x: dir * (RULES.halfX - 1), z: 0, vx: dir * 30, vz: 0, owner: -1 });
  return run(state, 0.2);
}

describe("gates", () => {
  it.each([0, 1] as const)("opens the scoring team's own gate, and not the other one (team %i)", (team) => {
    const state = table();
    score(state, team);
    expect(state.goals[team]).toBe(1);
    run(state, RULES.goalSeconds);
    expect(state.gates[team]).toBeCloseTo(GATE + RULES.gatePerGoal);
    expect(state.gates[team === 0 ? 1 : 0]).toBeCloseTo(GATE);
  });

  it("lets a shot in through the wider part, which was wall before", () => {
    for (const goals of [0, 1]) {
      const state = table();
      state.goals = [0, goals];
      run(state, 1);
      Object.assign(state.puck, { x: 18, z: GATE + 0.5, vx: 30, vz: 0 });
      run(state, 0.3);
      expect(state.goals[0]).toBe(goals);
    }
  });

  it("closes both for the next set", () => {
    const state = table();
    state.goals = [RULES.goalsToWin - 1, 0];
    score(state, 0);
    while (state.phase !== "play") run(state, STEP);
    expect(state.set).toBe(1);
    expect(state.gates).toEqual([GATE, GATE]);
    expect(state.goals).toEqual([0, 0]);
  });
});

describe("a set", () => {
  it("goes to the leader when the clock runs out", () => {
    const state = table();
    state.goals = [1, 2];
    state.clock = 0.01;
    run(state, 0.1);
    expect(state.phase).toBe("break");
    expect(state.setsWon).toEqual([0, 1]);
  });

  it("goes into overtime when it is level, both gates open, and the next goal wins", () => {
    const state = table();
    state.goals = [1, 1];
    run(state, 1);
    state.clock = 0.01;
    expect(run(state, 0.1).map((e) => e.type)).toContain("overtime");
    expect(state.phase).toBe("ready");
    run(state, RULES.overtimeSeconds);
    const before = [...state.gates];
    run(state, 2);
    expect(state.gates[0]).toBeGreaterThan(before[0] as number);
    expect(state.gates[0]).toBe(state.gates[1]);
    score(state, 1);
    run(state, RULES.goalSeconds + 0.1);
    expect(state.setsWon).toEqual([0, 1]);
  });

  it("gives the puck to the team that conceded", () => {
    const state = table();
    score(state, 0);
    while (state.phase !== "ready") run(state, STEP);
    expect(state.puck.x).toBeGreaterThan(0);
  });
});

describe("the puck", () => {
  it("leaves as a catchable pass after a tap and as a hard shot after a hold", () => {
    const speeds = [1, 40].map((steps) => {
      const state = table();
      const f = of(state, 0);
      put(f, 0, 0, 0);
      give(state, f);
      run(state, STEP, only(f, { x: 1, a: true, pressedA: true }));
      run(state, steps * STEP, only(f, { x: 1, a: true }));
      run(state, STEP, only(f, { x: 1 }));
      expect(state.puck.owner).toBe(-1);
      return Math.hypot(state.puck.vx, state.puck.vz);
    });
    expect(speeds[0]).toBeLessThan(RULES.catchSpeed);
    expect(speeds[1]).toBeGreaterThan(RULES.catchSpeed);
  });

  it("goes hardest when a loose puck is hit first time, a little early or not", () => {
    const state = table();
    const f = of(state, 0);
    put(f, 0, 0, 0);
    Object.assign(state.puck, { x: 4.6, z: 0, vx: -20, vz: 0 });
    let fastest = 0;
    for (let i = 0; i < 12; i++) {
      run(state, STEP, only(f, { x: 0.3, pressedA: i === 5 }));
      if (state.puck.vx > 0) fastest = Math.max(fastest, state.puck.vx);
    }
    expect(fastest).toBeGreaterThan(RULES.shotSpeed);
  });

  it("goes to the nearer figure when two want it, whatever their order", () => {
    for (const nearer of [0, 1] as const) {
      const state = table();
      const [a, b] = [of(state, 0), of(state, 1)];
      put(a, nearer === 0 ? -1.9 : -2.1, 0);
      put(b, nearer === 1 ? 1.9 : 2.1, 0);
      run(state, STEP);
      expect(state.figures[state.puck.owner]?.team).toBe(nearer);
    }
  });

  it("cannot be held for ever", () => {
    const state = table();
    const f = of(state, 0);
    put(f, 0, 0, 0);
    give(state, f);
    expect(run(state, RULES.holdSeconds + 0.1).map((e) => e.type)).toContain("thump");
  });

  it("never leaves the table, however hard it is hit", () => {
    const rng = createRng(3);
    const state = table();
    for (let i = 0; i < 300; i++) {
      state.phase = "play";
      state.clock = 60;
      const a = randRange(rng, 0, Math.PI * 2);
      Object.assign(state.puck, { x: 0, z: 0, vx: Math.cos(a) * 60, vz: Math.sin(a) * 60, owner: -1 });
      run(state, 0.5);
      expect(Math.abs(state.puck.x)).toBeLessThan(RULES.halfX + 2);
      expect(Math.abs(state.puck.z)).toBeLessThan(RULES.halfZ);
    }
  });
});

describe("a lunge", () => {
  const duel = () => {
    const state = table();
    const [a, b] = [of(state, 0), of(state, 1)];
    put(a, -3.6, 0, 0);
    put(b, 0, 0, 0);
    give(state, b);
    return { state, a, b };
  };

  it("takes the puck off a carrier and counts as a steal", () => {
    const { state, a, b } = duel();
    const events = run(state, 0.2, only(a, { x: 1, pressedA: true })).map((e) => e.type);
    expect(events).toContain("tackle");
    expect(a.stats.steals).toBe(1);
    expect(b.stagger).toBeGreaterThan(0);
    expect(state.puck.owner).not.toBe(b.id);
  });

  it("cannot be used again at once, and cannot stagger the same rival twice in a row", () => {
    const { state, a, b } = duel();
    const press = only(a, { x: 1, pressedA: true });
    run(state, 0.6, press);
    expect(a.stats.lunges).toBe(1);
    run(state, 0.1);
    const safe = b.safe;
    expect(safe).toBeGreaterThan(0);
    put(a, b.x - 3, b.z, 0);
    a.lungeWait = 0;
    run(state, 0.15, press);
    expect(b.stagger).toBe(0);
  });

  it("does nothing to a teammate", () => {
    const state = table();
    const [a, b] = [of(state, 0, 0), of(state, 0, 1)];
    put(a, -3.6, 0, 0);
    put(b, 0, 0, 0);
    give(state, b);
    run(state, 0.2, only(a, { x: 1, pressedA: true }));
    expect(b.stagger).toBe(0);
    expect(state.puck.owner).toBe(b.id);
  });
});

describe("points", () => {
  it("counts a save only for a shot that was going in", () => {
    for (const [z, saves] of [
      [0, 1],
      [6, 0],
    ] as const) {
      const state = table();
      const keeper = of(state, 1);
      put(keeper, 19, z);
      state.shot = 0;
      Object.assign(state.puck, { x: 12, z, vx: 34, vz: 0 });
      run(state, 0.3);
      expect(keeper.stats.saves).toBe(saves);
    }
  });

  it("credits the shooter and the passer, also after a deflection", () => {
    const state = table();
    const [scorer, helper, rival] = [of(state, 0, 0), of(state, 0, 1), of(state, 1)];
    state.touches = [rival, scorer, helper].map((f) => ({ figure: f.id, at: state.time }));
    score(state, 0);
    expect(scorer.stats.goals).toBe(1);
    expect(helper.stats.assists).toBe(1);
    expect(rival.stats.ownGoals).toBe(0);
  });

  it("gives no assist for winning your own puck back", () => {
    const state = table();
    const [scorer, rival] = [of(state, 0), of(state, 1)];
    state.touches = [scorer, rival, scorer].map((f) => ({ figure: f.id, at: state.time }));
    score(state, 0);
    expect(scorer.stats).toMatchObject({ goals: 1, assists: 0 });
  });

  it("blames nobody when the table throws the puck in", () => {
    const state = table();
    const last = of(state, 1);
    state.touches = [{ figure: last.id, at: state.time }];
    state.puck.idle = RULES.thumpAfter;
    expect(run(state, STEP).map((e) => e.type)).toContain("thump");
    const goal = score(state, 0).find((e) => e.type === "goal");
    expect(goal?.text).toBe("table");
    expect(last.stats.ownGoals).toBe(0);
  });

  it("counts an own goal for the other team", () => {
    const state = table();
    const clumsy = of(state, 1);
    state.touches = [{ figure: clumsy.id, at: state.time }];
    score(state, 0);
    expect(state.goals).toEqual([1, 0]);
    expect(clumsy.stats.ownGoals).toBe(1);
  });
});

describe("teams", () => {
  it("spreads people over both teams, and fills an odd team with a stand-in", () => {
    for (let seed = 0; seed < 40; seed++) {
      const all = setup(4, seed);
      const two = create({ ...all, seats: all.seats.map((s, i) => ({ ...s, bot: i > 1 })) });
      expect(two.figures.find((f) => f.seat === 0)?.team).not.toBe(two.figures.find((f) => f.seat === 1)?.team);
      const five = create(setup(5, seed));
      expect(five.figures.length).toBe(6);
      expect(five.figures.filter((f) => f.seat === null).length).toBe(1);
    }
  });

  it("puts the whole winning team first, with its best player on top", () => {
    const { result } = playMatch(game, { setup: setup(6, 11, "full") });
    expect(result?.map((r) => r.team?.won)).toEqual([true, true, true, false, false, false]);
  });

  it("is won more often by the team with the better player", () => {
    let wins = 0;
    const matches = 40;
    for (let seed = 0; seed < matches; seed++) {
      const all = setup(4, seed);
      const skilled = seed % 4;
      const rng = createRng(seed);
      const { result } = playMatch(game, {
        setup: { ...all, seats: all.seats.map((s) => ({ ...s, bot: s.id !== skilled })) },
        skill: "easy",
        human: (match, seat) => (seat === skilled ? game.bot(match.state, seat, "hard", rng) : NO_INPUT),
      });
      if (result?.find((r) => r.seat === skilled)?.team?.won) wins++;
    }
    // Pure chance would give 50%.
    expect(wins / matches).toBeGreaterThan(0.75);
  });
});
