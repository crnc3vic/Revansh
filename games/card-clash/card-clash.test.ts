import { type Input, input, type Skill } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import game from "./index.ts";
import {
  copiesOf,
  create,
  dealId,
  hourOf,
  isStanding,
  type Player,
  playerAt,
  result,
  type State,
  step,
} from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";

const CUCKOO = RULES.hours * RULES.copies;

/** A deal in play with the hand on 12, where every seat holds just these cards. */
function table(hands: number[][], length: "quick" | "full" = "full"): State {
  const state = create(setup(hands.length, 1, length));
  while (state.phase === "intro") step(state, [], () => {});
  state.hour = 12;
  hands.forEach((hand, i) => {
    (state.players[i] as Player).hand = [...hand];
  });
  return state;
}

/** Card number `copy` of an hour, for groups below the crowd size. */
const card = (hour: number, copy = 0) => (hour - 1) * RULES.copies + copy;
const player = (state: State, seat: number) => playerAt(state, seat) as Player;

function tap(state: State, taps: Record<number, number | string>): string[] {
  const inputs: Input[] = [];
  for (const [seat, c] of Object.entries(taps))
    inputs[Number(seat)] = input({ actions: [{ type: "card", id: dealId(state), card: String(c) }] });
  const events: string[] = [];
  step(state, inputs, (e) => events.push(e.type));
  return events;
}

/** Runs until the clock has struck once. */
function strike(state: State): string[] {
  const events: string[] = [];
  const { turn } = state;
  for (let i = 0; i < 600 && state.turn === turn; i++) step(state, [], (e) => events.push(e.type));
  return events;
}

describe("the clock", () => {
  it("takes a ready card at the strike and moves its hand there", () => {
    const state = table([[card(2), card(8)], [card(9)]]);
    tap(state, { 0: card(2) });
    expect(state.table).toHaveLength(0);
    strike(state);
    expect(state.hour).toBe(2);
    expect(state.table.map((t) => t.seat)).toEqual([0]);
    expect(player(state, 0).hand).toEqual([card(8)]);
  });

  it("leaves a card in the hand until it is in reach", () => {
    const state = table([[card(5), card(8)], [card(9)]]);
    tap(state, { 0: card(5) });
    strike(state);
    expect(state.hour).toBe(1);
    expect(player(state, 0).ready).toBe(card(5));
    strike(state);
    strike(state);
    expect(state.hour).toBe(5);
  });

  it("lets the nearest card go first, whichever seat holds it", () => {
    for (const near of [0, 1]) {
      const hands = [
        [card(3), card(9)],
        [card(3, 1), card(9, 1)],
      ];
      hands[near] = [card(1), card(9, 2)];
      const state = table(hands);
      tap(state, { 0: hands[0]![0]!, 1: hands[1]![0]! });
      strike(state);
      expect(state.table.map((t) => t.seat)).toEqual([near]);
    }
  });

  it("takes equal cards together", () => {
    const state = table([
      [card(2), card(9)],
      [card(2, 1), card(9, 1)],
    ]);
    tap(state, { 0: card(2), 1: card(2, 1) });
    strike(state);
    expect(state.table).toHaveLength(2);
  });

  it("forgets a ready card at the second tap", () => {
    const state = table([[card(2), card(8)], [card(9)]]);
    tap(state, { 0: card(2) });
    tap(state, { 0: card(2) });
    expect(player(state, 0).ready).toBeNull();
  });

  it("ignores cards of others, unknown cards and taps from an old deal", () => {
    const state = table([[card(2)], [card(1)]]);
    tap(state, { 0: card(1) });
    tap(state, { 0: "no-such-card" });
    tap(state, { 0: "" });
    step(state, [input({ actions: [{ type: "card", id: "deal-9", card: String(card(2)) }] })], () => {});
    expect(player(state, 0).ready).toBeNull();
  });
});

describe("knocking", () => {
  /** Seat 0 has just played a 2. */
  function played(...rivals: number[][]): State {
    const state = table([[card(2), card(8), card(9)], ...rivals]);
    tap(state, { 0: card(2) });
    strike(state);
    return state;
  }

  it("sends a card home at once, for everyone to see", () => {
    const state = played([card(2, 1), card(6)]);
    expect(tap(state, { 1: card(2, 1) })).toContain("knocked");
    expect(player(state, 0).hand).toEqual([card(2), card(8), card(9)]);
    expect(player(state, 0).seen).toEqual([card(2)]);
    expect(state.table.map((t) => t.seat)).toEqual([1]);
  });

  it("does not let the same card knock straight back, but its twin may", () => {
    const state = played([card(2, 1), card(6)]);
    player(state, 0).hand.push(card(2, 2));
    tap(state, { 1: card(2, 1) });
    tap(state, { 0: card(2) });
    expect(state.table.map((t) => t.seat)).toEqual([1]);
    tap(state, { 0: card(2, 2) });
    expect(state.table.map((t) => t.seat)).toEqual([0]);
  });

  it("counts two knocks in the same step", () => {
    const state = played([card(2, 1), card(6)], [card(2, 2), card(7)]);
    tap(state, { 1: card(2, 1), 2: card(2, 2) });
    expect(state.table.map((t) => t.seat)).toEqual([1, 2]);
    expect(player(state, 0).hand).toHaveLength(3);
  });

  it("works with a cuckoo at any hour", () => {
    const state = played([CUCKOO, card(6)]);
    expect(hourOf(state, CUCKOO)).toBe(0);
    tap(state, { 1: CUCKOO });
    expect(state.table).toEqual([{ card: CUCKOO, seat: 1, hour: 2 }]);
  });

  it("is lost to a player who tries every card", () => {
    const state = played([card(6), card(7), card(8, 1), card(2, 1)]);
    for (const c of [card(6), card(7), card(2, 1)]) tap(state, { 1: c });
    expect(state.table.map((t) => t.seat)).toEqual([0]);
    strike(state);
    expect(player(state, 1).guesses).toBe(0);
  });

  it("still works after getting another card ready", () => {
    const state = played([card(6), card(7), card(2, 1)]);
    for (const c of [card(6), card(2, 1)]) tap(state, { 1: c });
    expect(state.table.map((t) => t.seat)).toEqual([1]);
  });

  it("shows a cuckoo that was knocked back", () => {
    const state = table([
      [CUCKOO, card(9)],
      [card(12), card(6)],
    ]);
    tap(state, { 0: CUCKOO });
    strike(state);
    tap(state, { 1: card(12) });
    expect(player(state, 0).seen).toEqual([CUCKOO]);
  });

  it("never hits a player's own card", () => {
    const state = played([card(6), card(7)]);
    player(state, 0).hand.push(card(2, 1));
    tap(state, { 0: card(2, 1) });
    expect(state.table).toHaveLength(1);
    expect(player(state, 0).ready).toBe(card(2, 1));
  });

  it("is too late after the strike", () => {
    const state = played([card(2, 1), card(6)]);
    strike(state);
    tap(state, { 1: card(2, 1) });
    expect(player(state, 0).hand).toHaveLength(2);
  });
});

describe("the last card", () => {
  function standing(...rivals: number[][]): State {
    const state = table([[card(2)], ...rivals]);
    tap(state, { 0: card(2) });
    strike(state);
    expect(isStanding(state)).toBe(true);
    return state;
  }

  it("wins the deal when it stands", () => {
    const state = standing([card(5), card(6)], [card(7)]);
    expect(state.beat).toBeCloseTo(RULES.stand);
    strike(state);
    expect(state.phase).toBe("score");
    expect(state.winners).toEqual([0]);
    expect(state.players.map((p) => p.gained)).toEqual([2 + RULES.standPoints, 0, 1]);
  });

  it("comes back with another card when it is knocked", () => {
    const state = standing([card(2, 1), card(6)]);
    tap(state, { 1: card(2, 1) });
    expect(player(state, 0).hand).toHaveLength(1 + RULES.lastPenalty);
    expect(state.phase).toBe("play");
  });

  it("can be knocked by somebody else's last card, which must then stand itself", () => {
    const state = standing([card(2, 1)]);
    tap(state, { 1: card(2, 1) });
    expect(isStanding(state)).toBe(true);
    strike(state);
    expect(state.winners).toEqual([1]);
  });

  it("can be knocked in its very last step", () => {
    const state = standing([card(2, 1), card(6)]);
    while (state.beat > 1 / 60 + 1e-9) step(state, [], () => {});
    tap(state, { 1: card(2, 1) });
    expect(state.winners).toEqual([]);
    expect(state.phase).toBe("play");
  });

  it("finishes its count when the time of the deal runs out", () => {
    const state = standing([card(5), card(6)]);
    state.clock = 0.01;
    for (let i = 0; i < 60; i++) step(state, [], () => {});
    expect(state.phase).toBe("play");
    strike(state);
    expect(state.winners).toEqual([0]);
  });
});

describe("points", () => {
  it("go to everyone with fewer cards when time runs out", () => {
    const state = table([[card(1)], [card(2), card(3)], [card(4), card(5)]]);
    state.clock = 0.001;
    step(state, [], () => {});
    expect(state.phase).toBe("score");
    expect(state.players.map((p) => p.gained)).toEqual([2, 0, 0]);
  });

  it("count double in the last deal", () => {
    const state = table([[card(1)], [card(2), card(3)]]);
    state.deal = RULES.duelDeals - 1;
    state.clock = 0.001;
    step(state, [], () => {});
    expect(player(state, 0).gained).toBe(RULES.lastTimes);
  });

  it("never leave a tie: the tied play one more short deal", () => {
    const state = table([[card(1)], [card(2)], [card(4), card(5)]], "quick");
    state.clock = 0.001;
    step(state, [], () => {});
    while (state.phase === "score") step(state, [], () => {});
    expect(state.active).toEqual([0, 1]);
    expect(player(state, 0).hand).toHaveLength(RULES.playoffHand);
    expect(game.controls(state, 2, "en").kind).toBe("wait");
    while (state.phase === "intro") step(state, [], () => {});
    player(state, 1).hand = [card(8)];
    state.clock = 0.001;
    step(state, [], () => {});
    while (state.phase !== "over") step(state, [], () => {});
    expect(result(state)?.[0]?.seat).toBe(1);
  });
});

it("never loses or doubles a card", () => {
  for (const count of [2, 8]) {
    playMatch(game, {
      setup: setup(count, 3, "full"),
      eachStep: ({ state }) => {
        if (state.phase !== "play") return;
        const all = [
          ...state.draw,
          ...state.gone,
          ...state.table.map((t) => t.card),
          ...state.players.flatMap((p) => p.hand),
        ];
        const size = copiesOf(state) * RULES.hours + (count < RULES.crowd ? RULES.cuckoos : RULES.crowdCuckoos);
        if (all.length !== size || new Set(all).size !== size) throw new Error("the deck has changed");
      },
    });
  }
});

it("shows a hand only to its owner", () => {
  const state = table([[card(1), card(2)], [card(7)]]);
  const layout = JSON.stringify(game.controls(state, 1, "en"));
  expect(layout).toContain('"7"');
  expect(layout).not.toContain(`"key":"${card(1)}"`);
});

it("lets better play win more often, but not always", () => {
  const share = (one: Skill, rest: Skill) => {
    let wins = 0;
    for (let i = 0; i < 200; i++) {
      const base = setup(4, 5000 + i, "full");
      const seat = i % 4;
      const { result: r } = playMatch(game, {
        setup: { ...base, seats: base.seats.map((s) => ({ ...s, bot: s.id !== seat })) },
        skill: rest,
        human: (match) => game.bot(match.state, seat, one, { s: 1 }),
      });
      if (r?.[0]?.seat === seat) wins++;
    }
    return wins / 200;
  };
  const strong = share("hard", "normal");
  expect(strong).toBeGreaterThan(0.32);
  expect(strong).toBeLessThan(0.85);
});
