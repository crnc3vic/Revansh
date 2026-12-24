import { type Action, createRng, type GameEvent, type Input, input, NO_INPUT, type Skill, STEP } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import game from "./index.ts";
import { type Chase, startChase, stepChase } from "./sim/chase.ts";
import { beat, type Dash, startDash, stepDash } from "./sim/dash.ts";
import { type Hammer, startHammer, stepHammer } from "./sim/hammer.ts";
import { award, create, prize, type State, step } from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";
import { flickId, marksStones, type Stones, stand, startStones, stepStones } from "./sim/stones.ts";
import { startTower, stepTower, type Tower } from "./sim/tower.ts";
import { texts } from "./text/index.ts";

const nothing = () => {};
const A = input({ a: true, pressedA: true });
const B = input({ b: true, pressedB: true });
const HOLD = input({ a: true });
const later = (seconds: number, act: () => void) => {
  for (let i = 0; i < Math.round(seconds / STEP); i++) act();
};
const at = <T>(list: readonly T[], i = 0): T => list[i] as T;

describe("prizes", () => {
  const finished = (bests: number[]): State => {
    const state = create(setup(bests.length));
    const contest = startHammer(
      state.players.map((p) => p.seat),
      1,
    );
    contest.throwers.forEach((t, i) => {
      t.best = bests[i] as number;
    });
    state.contest = contest;
    award(state);
    return state;
  };

  it("give the winner a full second and the last nothing", () => {
    expect(finished([10, 40, 30, 20]).players.map((p) => p.gain)).toEqual([0, 1, prize(1, 4), prize(2, 4)]);
    expect(prize(3, 4)).toBe(0);
  });

  it("are shared between equal marks", () => {
    const [a, b, c] = finished([30, 30, 10, 5]).players;
    expect(a?.gain).toBe(b?.gain);
    expect(a?.gain).toBeCloseTo((prize(0, 4) + prize(1, 4)) / 2);
    expect(c?.gain).toBeCloseTo(prize(2, 4));
  });

  it("need a mark", () => {
    expect(finished([0, 0, 0]).players.map((p) => p.gain)).toEqual([0, 0, 0]);
  });
});

describe("Tin Dash", () => {
  /** Runs once, stepping every `wait(speed)` seconds. */
  const run = (wait: (v: number, steps: number) => number, feet: Input[] = [A, B]): number => {
    const s: Dash = startDash([0]);
    const r = at(s.runners);
    let foot = 0;
    while (s.rest <= 0) {
      const go = s.clock >= 0 && (foot === 0 || r.since + STEP >= wait(r.v, r.steps));
      stepDash(s, [go ? at(feet, foot++ % feet.length) : NO_INPUT], nothing);
    }
    return r.best ?? 99;
  };

  it("is fastest on the beat, and hammering is slower", () => {
    const onBeat = run(beat);
    expect(onBeat).toBeLessThan(run(() => 0.05) - 1);
    expect(onBeat).toBeLessThan(run((v) => beat(v) + 0.1) - 1);
  });

  it("forgives steps that arrive unevenly over the network", () => {
    const uneven = run((v, steps) => beat(v) + (steps % 2 === 0 ? 0.035 : -0.035));
    expect(uneven - run(beat)).toBeLessThan(0.5);
  });

  it("punishes the same foot twice", () => {
    expect(run(beat, [A])).toBeGreaterThan(run(beat) + 3);
  });
});

describe("Hammer", () => {
  const spun = (seconds: number, angle: number): { s: Hammer; events: GameEvent[] } => {
    const s = startHammer([0], 1);
    const events: GameEvent[] = [];
    later(seconds, () => stepHammer(s, [HOLD], (e) => events.push(e)));
    at(s.throwers).angle = angle;
    later(2.5, () => stepHammer(s, [NO_INPUT], (e) => events.push(e)));
    return { s, events };
  };

  it("flies further after a longer spin", () => {
    expect(at(spun(3, 0).s.throwers).best).toBeGreaterThan(at(spun(1, 0).s.throwers).best + 8);
  });

  it("flies less far when it leaves at an angle, and not at all into the cage", () => {
    expect(at(spun(2, 0.6).s.throwers).best).toBeLessThan(at(spun(2, 0).s.throwers).best);
    const { s, events } = spun(2, 1.2);
    expect(at(s.throwers).best).toBe(0);
    expect(events.map((e) => e.type)).toContain("cage");
  });

  it("makes a greedy toy dizzy, once per hold", () => {
    const s = startHammer([0], 1);
    const events: string[] = [];
    later(RULES.hammer.dizzyAfter + 1, () => stepHammer(s, [HOLD], (e) => events.push(e.type)));
    expect(events.filter((e) => e === "dizzy")).toHaveLength(1);
    expect(at(s.throwers).throws).toBe(0);
  });

  it("counts a hammer that is in the air at the bell, and no throw after it", () => {
    const s = startHammer([0], 1);
    later(2, () => stepHammer(s, [HOLD], nothing));
    at(s.throwers).angle = 0;
    s.clock = STEP / 2;
    let steps = 0;
    while (!stepHammer(s, [HOLD], nothing) && steps < 600) steps++;
    expect(steps).toBeLessThan(200);
    expect(at(s.throwers)).toMatchObject({ throws: 1 });
    expect(at(s.throwers).best).toBeGreaterThan(20);
  });
});

describe("Stones", () => {
  const rng = createRng(1);
  const perfect =
    RULES.stones.softFlick +
    ((RULES.stones.distance - RULES.stones.shortest) / (RULES.stones.longest - RULES.stones.shortest)) *
      (RULES.stones.hardFlick - RULES.stones.softFlick);
  const flick = (s: Stones, part: Partial<Extract<Action, { type: "flick" }>> = {}) =>
    input({ actions: [{ type: "flick", id: flickId(s), angle: 0, speed: perfect, curve: 0, ...part }] });

  it("lets a straight flick of the right strength reach the middle from every place", () => {
    for (let place = 0; place < 8; place++) {
      const s = startStones([0, 1, 2, 3, 4, 5, 6, 7], rng);
      const seat = at(s.order, place);
      stepStones(s, Object.assign([], { [seat]: flick(s) }), rng, nothing);
      later(4, () => stepStones(s, [], rng, nothing));
      expect(Math.hypot(at(s.stones).x, at(s.stones).z)).toBeLessThan(0.5);
      expect(marksStones(s).find((m) => m.seat === seat)?.value).toBe(5);
    }
  });

  it("takes one flick for each stone, and no late answer to an old one", () => {
    const s = startStones([0, 1], rng);
    stepStones(s, [flick(s, { id: "stone-9" })], rng, nothing);
    expect(s.stones).toHaveLength(0);
    stepStones(s, [flick(s)], rng, nothing);
    stepStones(s, [flick(s)], rng, nothing);
    expect(s.stones).toHaveLength(1);
  });

  it("lets a stone knock a rival out of the middle", () => {
    const s = startStones([0, 1], rng);
    s.stones.push({ seat: 1, x: 0, z: 0, vx: 0, vz: 0, curve: 0 });
    stepStones(s, [flick(s, { speed: 4 })], rng, nothing);
    later(4, () => stepStones(s, [], rng, nothing));
    const rival = s.stones.find((t) => t.seat === 1);
    expect(rival ? Math.hypot(rival.x, rival.z) : 99).toBeGreaterThan(3);
  });

  it("treats two stones that meet in the middle alike", () => {
    const s = startStones([0, 1], rng);
    s.order = [0, 1];
    const both = [flick(s), flick(s)];
    stepStones(s, both, rng, nothing);
    later(4, () => stepStones(s, [], rng, nothing));
    const [a, b] = s.stones;
    expect(a?.x).toBeCloseTo(-(b?.x as number));
    expect(a?.z).toBeCloseTo(b?.z as number);
    expect(stand(s, 0).z).toBeCloseTo(stand(s, 1).z);
  });
});

describe("Tin Tower", () => {
  /** One step in which the tower stands perfectly still. */
  const still = (s: Tower, press: Input = NO_INPUT) => {
    const t = at(s.stackers);
    t.lean = t.turn = 0;
    stepTower(s, [press], nothing);
  };

  it("counts a tin only after it has stood for a second", () => {
    const s = startTower([0], 5);
    const t = at(s.stackers);
    later(1.1, () => still(s));
    stepTower(s, [A], nothing);
    expect(t).toMatchObject({ tins: 2, best: 1 });
    later(1.1, () => still(s));
    expect(t.best).toBe(2);
  });

  it("does not let anyone hammer the button", () => {
    const s = startTower([0], 5);
    later(4, () => still(s, A));
    expect(at(s.stackers).tins).toBeLessThanOrEqual(6);
  });

  it("falls when nobody holds it, and keeps the best", () => {
    const s = startTower([0], 5);
    const t = at(s.stackers);
    Object.assign(t, { tins: 7, best: 7, lean: 0.2 });
    later(1.2, () => stepTower(s, [], nothing));
    expect(t.falls).toBe(1);
    later(1.4, () => stepTower(s, [], nothing));
    expect(t).toMatchObject({ tins: 1, best: 7 });
  });
});

describe("the Chase", () => {
  const chase = (starts: number[], course: Chase["course"] = []): Chase => ({
    ...startChase(
      starts.map((start, seat) => ({ seat, start })),
      true,
      createRng(1),
    ),
    course,
  });

  it("turns seconds won into exactly that much head start", () => {
    const s = chase([1.234, 0]);
    let steps = 0;
    while (!stepChase(s, [], nothing) && steps < 6000) steps++;
    const [a, b] = s.chasers;
    expect((b?.home as number) - (a?.home as number)).toBeCloseTo(1.234, 2);
    expect(a?.place).toBe(1);
  });

  it("never starts anyone too far behind", () => {
    expect(chase([9, 0]).chasers[1]?.delay).toBe(RULES.largestGap);
  });

  it.each([
    ["hurdle", A, B],
    ["bar", B, A],
  ] as const)("a %s needs the right button", (kind, right, wrong) => {
    const meet = (press: Input) => {
      const s = chase([0], [{ x: 16, kind }]);
      const c = at(s.chasers);
      while (c.next === 0) stepChase(s, [16 - c.x < 0.3 * c.v ? press : NO_INPUT], nothing);
      return c;
    };
    expect(meet(right)).toMatchObject({ clean: 1, knocked: [] });
    expect(meet(wrong)).toMatchObject({ clean: 0, knocked: [0] });
    expect(meet(NO_INPUT).v).toBeLessThan(4);
  });

  it("gives a photo finish to the toy that is further ahead, whatever its seat", () => {
    for (const winner of [0, 1]) {
      const s = chase([0, 0]);
      s.clock = 20;
      for (const [i, c] of s.chasers.entries())
        Object.assign(c, { v: 8.2, x: s.length - 0.05 + (i === winner ? 0.02 : 0) });
      stepChase(s, [], nothing);
      expect(s.chasers.map((c) => c.place)).toEqual(winner === 0 ? [1, 2] : [2, 1]);
    }
  });

  it("ends soon after the winner is home", () => {
    const s = chase([0, 0]);
    Object.assign(at(s.chasers), { x: s.length - 0.01, v: 8 });
    let steps = 0;
    while (!stepChase(s, [], nothing)) steps++;
    expect(steps * STEP).toBeLessThan(RULES.chase.closingSeconds + 0.1);
  });
});

describe("a match", () => {
  it("holds every discipline once and ends with the Chase", () => {
    for (let seed = 1; seed < 20; seed++) {
      const { program } = create(setup(4, seed, "full"));
      expect([...program].sort()).toEqual(Object.keys(texts.in("en").events).sort());
      expect(program.at(-1)).toBe("chase");
    }
    expect(create(setup(4, 1, "quick")).program).toHaveLength(3);
  });

  it("explains each event in at most ten words", () => {
    for (const lang of texts.languages)
      for (const { rule } of Object.values(texts.in(lang).events))
        expect(rule.split(" ").length).toBeLessThanOrEqual(10);
  });

  it("ignores buttons before an event starts, apart from a hop", () => {
    const state = create(setup(2));
    const events: string[] = [];
    step(state, [A, NO_INPUT], (e) => events.push(e.type));
    expect(events).toEqual(["hop"]);
    expect(state.phase).toBe("intro");
  });

  it("is won more often by better players", () => {
    let wins = 0;
    const matches = 60;
    for (let seed = 0; seed < matches; seed++) {
      const all = setup(4, seed);
      const skilled = seed % 4;
      const rng = createRng(seed);
      const { result } = playMatch(game, {
        setup: { ...all, seats: all.seats.map((s) => ({ ...s, bot: s.id !== skilled })) },
        skill: "normal",
        human: (match, seat) => game.bot(match.state, seat, "hard" as Skill, rng),
      });
      if (result?.[0]?.seat === skilled) wins++;
    }
    // Pure chance would give 25%.
    expect(wins / matches).toBeGreaterThan(0.45);
  });
});
