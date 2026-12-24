import { type Action, createRng, type Input, input, NO_INPUT, type Skill, STEP } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import game from "./index.ts";
import { create, type Phase, type Player, result, type State, shooterOf, sideOf, step } from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";

const nothing = () => {};
const inputs = (seat: number, one: Input): Input[] => {
  const all = Array.from({ length: 8 }, () => NO_INPUT);
  all[seat] = one;
  return all;
};
const act = (state: State, action: Action) =>
  step(state, inputs(shooterOf(state), input({ actions: [action] })), nothing);
const tell = (state: State, value: number) => act(state, { type: "choice", id: `tip-${state.kick}`, value });
const flick = (state: State, x: number, speed = 4) =>
  act(state, { type: "flick", id: `kick-${state.kick}`, angle: x / RULES.aim, speed, curve: 0 });
const until = (state: State, phase: Phase, held: Input[] = []) => {
  for (let i = 0; i < 2000 && state.phase !== phase; i++) step(state, held, nothing);
  expect(state.phase).toBe(phase);
};
const keepers = (state: State) => state.players.filter((p) => p.seat !== shooterOf(state));
const kicker = (state: State) => state.players.find((p) => p.seat === shooterOf(state)) as Player;

/** A kick that is just about to be judged, with every keeper on the far left. */
function kickPast(state: State, x: number, speed = 4): void {
  tell(state, 0);
  flick(state, x, speed);
  until(state, "fly");
  for (const p of keepers(state)) p.x = -RULES.walk;
  until(state, "after");
}

describe("points", () => {
  it("pays the kicker for every beaten keeper, and nobody else", () => {
    const state = create(setup(4, 1, "full"));
    kickPast(state, 3.4);
    expect(kicker(state).score).toBe(3);
    expect(keepers(state).map((p) => p.score)).toEqual([0, 0, 0]);
  });

  it("lets one keeper save without helping the others", () => {
    const state = create(setup(4, 1, "full"));
    tell(state, 1);
    flick(state, 1.5);
    until(state, "fly");
    keepers(state).forEach((p, i) => {
      p.x = i === 1 ? 1.5 : -1.7;
    });
    until(state, "after");
    expect(keepers(state).map((p) => p.fate)).toEqual(["beaten", "saved", "beaten"]);
    expect(keepers(state).map((p) => p.score)).toEqual([0, RULES.savePoints, 0]);
    expect(kicker(state).score).toBe(2);
  });

  it("pays nothing for a miss", () => {
    for (const [x, speed, outcome] of [
      [6, 4, "wide"],
      [2, 10, "over"],
      [RULES.halfWidth, 4, "post"],
    ] as const) {
      const state = create(setup(3, 1, "full"));
      kickPast(state, x, speed);
      expect(state.outcome).toBe(outcome);
      expect(state.players.every((p) => p.score === 0 && p.fate === null)).toBe(true);
    }
  });

  it("doubles the last round", () => {
    const state = create(setup(4, 1, "full"));
    state.round = state.rounds - 1;
    kickPast(state, 3.4);
    expect(kicker(state).score).toBe(6);
  });
});

describe("the tip", () => {
  it("is what the kicker said, except for about one keeper in five", () => {
    let truth = 0;
    let all = 0;
    for (let seed = 0; seed < 300; seed++) {
      const state = create(setup(8, seed));
      tell(state, 0);
      flick(state, 3);
      for (const p of keepers(state)) {
        expect([-1, 1]).toContain(p.tip);
        if (p.tip === 1) truth++;
        all++;
      }
    }
    expect(truth / all).toBeGreaterThan(RULES.leak - 0.04);
    expect(truth / all).toBeLessThan(RULES.leak + 0.04);
  });

  it("appears on no phone but its owner's", () => {
    const state = create(setup(3, 1));
    tell(state, 0);
    flick(state, 3);
    const [a, b] = keepers(state) as [Player, Player];
    a.tip = -1;
    b.tip = 1;
    expect(JSON.stringify(game.controls(state, a.seat, "en"))).toContain("LEFT");
    expect(JSON.stringify(game.controls(state, a.seat, "en"))).not.toContain("RIGHT");
    expect(JSON.stringify(game.controls(state, b.seat, "en"))).not.toContain("LEFT");
    expect(JSON.stringify(game.controls(state, shooterOf(state), "en"))).not.toMatch(/LEFT|RIGHT/);
  });
});

describe("a dive", () => {
  /** Dives to the right, `early` seconds before the ball arrives. */
  const diveAt = (early: number) => {
    const state = create(setup(2, 1));
    tell(state, 0);
    flick(state, 3.5, 3);
    const [keeper] = keepers(state) as [Player];
    keeper.x = 1.2;
    const arrives = RULES.runSeconds + (state.shot?.seconds ?? 0);
    let time = 0;
    let done = false;
    while (state.phase !== "after") {
      time += STEP;
      const now: boolean = !done && time >= arrives - early;
      done ||= now;
      step(state, inputs(keeper.seat, input({ x: now ? 1 : 0, pressedA: now })), nothing);
    }
    return keeper.fate;
  };

  it("saves a corner at the right moment, and neither early nor late", () => {
    expect(diveAt(0.4)).toBe("saved");
    expect(diveAt(1.1)).toBe("beaten");
    expect(diveAt(0.03)).toBe("beaten");
  });

  it("cannot be repeated or steered before the keeper is up again", () => {
    const state = create(setup(2, 1));
    const [keeper] = keepers(state) as [Player];
    const held = inputs(keeper.seat, input({ x: 1, pressedA: true }));
    step(state, held, nothing);
    const target = keeper.dive?.x;
    for (let i = 0; i < 40; i++) step(state, held, nothing);
    expect(keeper.dives).toBe(1);
    expect(keeper.dive?.x).toBe(target);
  });

  it("does not depend on the seat", () => {
    for (const swap of [false, true]) {
      const state = create(setup(3, 1));
      tell(state, 0);
      flick(state, 0);
      until(state, "fly");
      const pair = keepers(state);
      if (swap) pair.reverse();
      (pair[0] as Player).x = 0;
      (pair[1] as Player).x = -1.7;
      until(state, "after");
      expect(pair.map((p) => p.fate)).toEqual(["saved", "beaten"]);
    }
  });
});

describe("clocks", () => {
  /** Leaves exactly one step of the running clock. */
  const lastStep = (state: State, seconds: number) => {
    state.t = seconds - STEP * 1.0001;
  };

  it("take a tip and a flick in their last step", () => {
    const state = create(setup(2, 1));
    lastStep(state, RULES.tipSeconds);
    tell(state, 2);
    expect(state.told).toBe(1);
    lastStep(state, RULES.aimSeconds);
    flick(state, -3);
    expect(state.shot?.auto).toBe(false);
    expect(sideOf(state.shot?.x ?? 0)).toBe(-1);
  });

  it("move on without the kicker", () => {
    const state = create(setup(2, 1));
    until(state, "aim");
    until(state, "run");
    expect(state.shot?.auto).toBe(true);
    expect(keepers(state).every((p) => p.tip !== null)).toBe(true);
  });

  it("ignore answers to an older kick", () => {
    const state = create(setup(2, 1));
    act(state, { type: "choice", id: "tip-0", value: 1 });
    expect(state.phase).toBe("tip");
  });
});

describe("a tie", () => {
  const tie = (): State => {
    const state = create(setup(4, 1));
    state.round = state.rounds - 1;
    state.turn = state.order.length - 1;
    state.players.forEach((p, i) => {
      p.score = i < 2 ? 9 : 1;
    });
    Object.assign(state, { phase: "after", t: RULES.afterSeconds });
    step(state, [], nothing);
    return state;
  };

  it("is played off by the tied players only", () => {
    const state = tie();
    expect(state.tied).toEqual([0, 1]);
    expect([...state.order].sort()).toEqual([0, 1]);
    kickPast(state, -1.7);
    expect(state.players.filter((p) => p.seat > 1).map((p) => p.fate)).toEqual(["saved", "saved"]);
    expect(state.players.filter((p) => p.seat > 1).map((p) => p.score)).toEqual([1, 1]);
  });

  it("goes to the wider margin in the end, whatever the seat", () => {
    for (const better of [0, 1]) {
      const state = tie();
      state.round = state.rounds + RULES.extraRounds - 1;
      state.turn = state.order.length - 1;
      state.players.forEach((p, i) => {
        p.margin = i === better ? 5 : 1;
      });
      Object.assign(state, { phase: "after", t: RULES.afterSeconds });
      step(state, [], nothing);
      expect(result(state)?.[0]?.seat).toBe(better);
    }
  });
});

describe("skill", () => {
  const share = (skill: Skill, others: Skill, matches: number) => {
    let wins = 0;
    for (let seed = 0; seed < matches; seed++) {
      const all = setup(4, seed, "full");
      const skilled = seed % 4;
      const rng = createRng(seed);
      const report = playMatch(game, {
        setup: { ...all, seats: all.seats.map((s) => ({ ...s, bot: s.id !== skilled })) },
        skill: others,
        human: (match, seat) => game.bot(match.state, seat, skill, rng),
      });
      if (report.result?.[0]?.seat === skilled) wins++;
    }
    return wins / matches;
  };

  it("wins most matches, but leaves the others a chance", () => {
    const wins = share("hard", "normal", 120);
    expect(wins).toBeGreaterThan(0.45);
    expect(wins).toBeLessThan(0.85);
  });
});
