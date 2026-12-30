import { type Action, createRng, type Input, input, NO_INPUT, type Skill } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import game from "./index.ts";
import {
  bowlerOf,
  bowlId,
  create,
  type Pin,
  type Player,
  pathX,
  result,
  type State,
  shoot,
  spots,
  step,
  stepId,
  swapped,
  WOOD,
} from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";

const nothing = () => {};
const player = (state: State, seat: number) => state.players.find((p) => p.seat === seat) as Player;
const only = (seat: number, action: Action): Input[] => {
  const all = Array.from({ length: 8 }, () => NO_INPUT);
  all[seat] = input({ actions: [action] });
  return all;
};
const until = (state: State, done: () => boolean) => {
  for (let i = 0; i < 3000 && !done(); i++) step(state, [], nothing);
  expect(done()).toBe(true);
};

/** A rack that a test needs: seat, row, spot and step of every pin. Seat 0 bowls. */
function rack(places: [seat: number, row: number, x: number, pick: Pin["pick"]][], count = 4): State {
  const state = create(setup(count, 1, "full"));
  state.order = [0, ...state.order.filter((s) => s !== 0)];
  state.turn = 0;
  state.pins = places.map(([seat, row, x, pick]) => ({
    seat,
    row,
    x,
    from: x,
    pick,
    fell: null,
    down: 0,
    toX: 0,
    toZ: 0,
    close: false,
  }));
  until(state, () => state.phase === "choose");
  return state;
}
/** Bowls so that the ball crosses the front row at `x`, and waits for the points. */
function bowlAt(state: State, x: number, curve = 0): void {
  step(
    state,
    only(bowlerOf(state), { type: "flick", id: bowlId(state), angle: x / RULES.aim, speed: 4, curve }),
    nothing,
  );
  until(state, () => state.phase === "after");
}
const fates = (state: State) => state.pins.map((p) => p.fell);

describe("the hop", () => {
  it("knocks over everybody who lands on one spot, for no points, whichever way round they are listed", () => {
    for (const turned of [false, true]) {
      const two: [number, number, number, Pin["pick"]][] = [
        [1, 0, -1, 1],
        [2, 0, 1, -1],
      ];
      const state = rack([...(turned ? two.reverse() : two), [3, 0, 2, 0]]);
      bowlAt(state, -3);
      expect(fates(state)).toEqual(["clash", "clash", null]);
      expect([1, 2, 3].map((s) => player(state, s).score)).toEqual([0, 0, RULES.standPoints]);
      expect(player(state, 0).score, "a clash is not the work of the bowler").toBe(0);
    }
  });

  it("knocks over whoever stays as well, and a wooden pin", () => {
    const state = rack([
      [1, 0, 0, 1],
      [2, 0, 1, 0],
      [3, 1, 1.5, -1],
      [WOOD, 1, 0.5, null],
    ]);
    bowlAt(state, -3);
    expect(fates(state)).toEqual(["clash", "clash", "clash", "clash"]);
  });

  it("lets two pins that change places pass each other", () => {
    const state = rack([
      [1, 0, 0, 1],
      [2, 0, 1, -1],
    ]);
    bowlAt(state, -3);
    expect(fates(state)).toEqual([null, null]);
    expect(state.pins.map((p) => p.x)).toEqual([1, 0]);
    expect(state.pins.every((p) => swapped(state.pins, p))).toBe(true);
    expect(player(state, 1).score).toBe(RULES.standPoints);
  });

  it("does not mix the rows", () => {
    const state = rack([
      [1, 0, 0, 1],
      [2, 1, 0.5, 0],
    ]);
    bowlAt(state, -3);
    expect(fates(state)).toEqual([null, null]);
  });

  it("happens half way, for all at once, and shows nothing before", () => {
    const state = rack([
      [1, 0, -1, -1],
      [2, 0, 1, 1],
    ]);
    step(state, only(0, { type: "flick", id: bowlId(state), angle: 0, speed: 1, curve: 0 }), nothing);
    until(state, () => state.phase === "roll");
    until(state, () => state.t > RULES.slowRoll * 0.48);
    expect(state.pins.map((p) => p.x)).toEqual([-1, 1]);
    until(state, () => state.t > RULES.slowRoll * 0.52);
    expect(state.pins.map((p) => p.x)).toEqual([-2, 2]);
  });
});

describe("the ball", () => {
  it("saves a pin that steps away, and fells one that stays", () => {
    for (const pick of [-1, 0, 1] as const) {
      const state = rack([
        [1, 0, 0, pick],
        [2, 0, 3, 0],
      ]);
      bowlAt(state, 0);
      expect(state.pins[0]?.fell).toBe(pick === 0 ? "ball" : null);
      expect(player(state, 0).score).toBe(pick === 0 ? RULES.bowlPoints : 0);
    }
  });

  it("makes a pin that falls backwards take the one right behind it along", () => {
    const state = rack([
      [1, 0, 0, 0],
      [2, 1, 0.5, 0],
      [3, 1, -2.5, 0],
    ]);
    // Bent so that it leaves the back pin to the domino.
    bowlAt(state, -0.55, -0.6);
    expect(fates(state)).toEqual(["ball", "domino", null]);
    expect(player(state, 0).score).toBe(2 * RULES.bowlPoints);
    expect(player(state, 2).score).toBe(0);
  });

  it("does not make a pin that is pushed aside take anybody along", () => {
    const state = rack([
      [1, 0, 0, 0],
      [2, 1, 0.5, 0],
    ]);
    bowlAt(state, -0.7);
    expect(fates(state)).toEqual(["ball", null]);
  });

  it("pays more for the last pin that stands", () => {
    const state = rack([
      [1, 0, 0, 0],
      [2, 0, 2, 1],
      [3, 0, 4, -1],
    ]);
    bowlAt(state, 0);
    expect(state.call).toBe("clear");
    expect(player(state, 0).score).toBe(RULES.bowlPoints + RULES.clearPoints);
  });

  it("rolls the same way for the same flick, and bends back to where the finger pointed", () => {
    expect(shoot(0.2, 3, 0.7)).toEqual(shoot(0.2, 3, 0.7));
    const shot = shoot(0.2, 3, 0.7);
    expect(pathX(shot, RULES.length)).toBeCloseTo(0.2 * RULES.aim);
    expect(pathX(shot, RULES.length / 2)).toBeLessThan(0.1 * RULES.aim);
  });

  it("counts double in the last round only", () => {
    const state = rack([[1, 0, 0, 0]]);
    state.round = state.rounds - 1;
    bowlAt(state, 0.6);
    expect(player(state, 0).score).toBe(2 * (RULES.bowlPoints + RULES.clearPoints));
  });
});

describe("people who do nothing", () => {
  it("rolls a slow straight ball when nobody flicks, and leaves pins without a choice where they are", () => {
    const state = rack([
      [1, 0, -1, null],
      [2, 0, 1, null],
    ]);
    until(state, () => state.phase === "roll");
    expect(state.shot).toMatchObject({ lazy: true, swing: 0, seconds: RULES.lazyRoll });
    until(state, () => state.phase === "after");
    expect(state.pins.map((p) => p.x)).toEqual([-1, 1]);
  });

  it("does not wait for the clock when all have chosen", () => {
    const state = rack([[1, 0, 0, 0]]);
    bowlAt(state, 0);
    expect(state.phase).toBe("after");
    const slow = rack([[1, 0, 0, null]]);
    step(slow, only(0, { type: "flick", id: bowlId(slow), angle: 0, speed: 4, curve: 0 }), nothing);
    for (let i = 0; i < 120; i++) step(slow, [], nothing);
    expect(slow.phase).toBe("choose");
    step(slow, only(1, { type: "choice", id: "step-0", value: 0 }), nothing);
    expect(slow.pins[0]?.pick, "an old answer").toBeNull();
    step(slow, only(1, { type: "choice", id: stepId(slow), value: 0 }), nothing);
    step(slow, only(1, { type: "choice", id: stepId(slow), value: 2 }), nothing);
    expect(slow.pins[0]?.pick, "the first answer counts").toBe(-1);
  });
});

describe("secrets", () => {
  it("shows a choice only to its owner, and bots do not read it", () => {
    const at = (pick: Pin["pick"]) => {
      const state = rack([
        [1, 0, -1, pick],
        [2, 0, 0, null],
        [3, 0, 1, null],
      ]);
      state.t = 3;
      return state;
    };
    const [left, right] = [at(-1), at(1)];
    for (const seat of [0, 2, 3]) {
      expect(game.controls(left, seat, "en")).toEqual(game.controls(right, seat, "en"));
      for (let seed = 0; seed < 400; seed++)
        expect(game.bot(left, seat, "hard", createRng(seed))).toEqual(game.bot(right, seat, "hard", createRng(seed)));
    }
    expect(game.controls(left, 1, "en")).not.toEqual(game.controls(right, 1, "en"));
  });
});

describe("the match", () => {
  it("lets everybody bowl equally often, and nobody twice in a row", () => {
    for (const count of [2, 3, 5, 8]) {
      const bowlers: number[] = [];
      let ball = 0;
      const { result } = playMatch(game, {
        setup: setup(count, 3, "full"),
        eachStep: ({ state }) => {
          if (state.ball === ball || state.tied) return;
          ball = state.ball;
          bowlers.push(bowlerOf(state));
        },
      });
      expect(result).not.toBeNull();
      const each = count === 2 ? 4 : count < 5 ? 3 : 2;
      for (let seat = 0; seat < count; seat++) expect(bowlers.filter((b) => b === seat)).toHaveLength(each);
      expect(bowlers.some((b, i) => b === bowlers[i + 1])).toBe(false);
    }
  });

  it("fills the rack with wooden pins, and keeps the ends of both rows free", () => {
    const wood = (count: number) => create(setup(count, 1)).pins.filter((p) => p.seat === WOOD).length;
    expect([2, 3, 4, 5, 6, 8].map(wood)).toEqual([4, 3, 2, 1, 0, 0]);
    for (const count of [5, 6, 7])
      for (const shift of [0, 1] as const) {
        const [front = [], back = []] = [0, 1].map((row) => spots(count, shift).filter((s) => s.row === row));
        expect(Math.abs((front[0]?.x ?? 0) - (back[0]?.x ?? 0)) % 1).toBe(0.5);
        for (const { x } of [...front, ...back]) expect(Math.abs(x) + 1).toBeLessThanOrEqual(2.5);
      }
  });

  /** Plays off a tie between seats 0 and 1 of three, with these two balls. */
  const playOff = (first: number, second: number) => {
    const state = create(setup(3, 4, "quick"));
    state.turn = state.order.length - 1;
    Object.assign(state, { phase: "after", t: RULES.afterSeconds });
    player(state, 0).score = player(state, 1).score = 5;
    step(state, [], nothing);
    expect(state.tied).toEqual([0, 1]);
    expect(state.pins.map((p) => p.seat)).toEqual(Array(RULES.fullRack).fill(WOOD));
    for (let i = 0; i < 2; i++) {
      until(state, () => state.phase === "choose");
      bowlAt(state, bowlerOf(state) === 0 ? first : second);
      if (i === 0) until(state, () => state.phase === "line");
    }
    until(state, () => state.phase === "over");
    expect(state.players.map((p) => p.score)).toEqual([5, 5, 0]);
    return state;
  };

  it("plays off a tie: most pins, then the ball nearer to the middle pin, then the lot", () => {
    expect(result(playOff(0, 3))?.[0]?.seat).toBe(0);
    expect(result(playOff(3, 0))?.[0]?.seat).toBe(1);
    expect(result(playOff(0.05, 0.02))?.[0]?.seat).toBe(1);
    expect(result(playOff(0.02, -0.05))?.[0]?.seat).toBe(0);
    const same = playOff(0.1, 0.1);
    for (const better of [0, 1]) {
      player(same, better).lot = 2;
      player(same, 1 - better).lot = 0;
      expect(result(same)?.[0]?.seat).toBe(better);
    }
  });

  it("is won more often by a better player, but not always", () => {
    let wins = 0;
    const matches = 200;
    const [good, weak]: Skill[] = ["hard", "easy"];
    for (let seed = 0; seed < matches; seed++) {
      const all = setup(4, seed, "full");
      const skilled = seed % 4;
      const rng = createRng(seed);
      const report = playMatch(game, {
        setup: { ...all, seats: all.seats.map((s) => ({ ...s, bot: s.id !== skilled })) },
        skill: weak as Skill,
        human: (match, seat) => game.bot(match.state, seat, good as Skill, rng),
      });
      if (report.result?.[0]?.seat === skilled) wins++;
    }
    expect(wins / matches).toBeGreaterThan(0.4);
    expect(wins / matches).toBeLessThan(0.8);
  });
});
