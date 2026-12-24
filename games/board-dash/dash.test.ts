import { createRng, type Input, input, NO_INPUT, type Rng, type Skill, STEP } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import game from "./index.ts";
import { layPath } from "./sim/board.ts";
import { cardId, create, dieId, type Phase, type Player, type State, step } from "./sim/index.ts";
import { ALL_CARDS, type Card, RULES } from "./sim/rules.ts";

const silent = () => {};
const at = (state: State, i: number) => state.players[i] as Player;

function until(state: State, phase: Phase, limit = 60): void {
  for (let i = 0; i < limit / STEP && state.phase !== phase; i++) step(state, [], silent);
  expect(state.phase).toBe(phase);
}

/** A match in which everyone is about to choose. All stones are plain, and nobody holds a card. */
function table(places: number[], dice: number[]): State {
  const state = create(setup(places.length, 3, "full"));
  until(state, "choose");
  state.path.fill("plain");
  state.dice = dice;
  state.players.forEach((p, i) => {
    p.pos = places[i] as number;
    p.hand = [];
  });
  return state;
}

/** Everyone chooses in the same step, and the round is played to its end. */
function play(state: State, choices: { die: number; card?: Card }[]): void {
  choices.forEach(({ die, card }, i) => {
    const p = at(state, i);
    p.die = state.dice.indexOf(die);
    p.card = card ?? null;
    if (card) p.hand.push(card);
    p.ready = true;
  });
  until(state, "show");
  while (!["roll", "duel", "over"].includes(state.phase)) step(state, [], silent);
}

const places = (state: State) => state.players.map((p) => p.pos);
const tap = (id: string, value: number): Input => input({ actions: [{ type: "choice", id, value }] });

describe("dice", () => {
  it("gives the whole die to a player alone, and shares it otherwise", () => {
    const state = table([10, 20, 30], [2, 5, 6]);
    play(state, [{ die: 5 }, { die: 6 }, { die: 6 }]);
    expect(places(state)).toEqual([15, 23, 33]);
  });

  it("always moves a frog by at least one step", () => {
    const state = table([10, 20, 30], [1, 5, 6]);
    play(state, [{ die: 1 }, { die: 1 }, { die: 1 }]);
    expect(places(state)).toEqual([11, 21, 31]);
  });

  it("lays out different values, and more dice for more players", () => {
    for (let count = 2; count <= 6; count++)
      expect(new Set(create(setup(count, count)).dice).size).toBe(RULES.dice[count]);
  });

  it("gives the smallest die to whoever does not choose", () => {
    const state = table([10, 20], [2, 5, 6]);
    until(state, "roll");
    expect(places(state)).toEqual([11, 21]);
  });
});

describe("cards", () => {
  it("Flip uses the underside", () => {
    const state = table([10, 30], [1, 5, 6]);
    play(state, [{ die: 1, card: "flip" }, { die: 5 }]);
    expect(places(state)).toEqual([16, 35]);
  });

  it("Elbows keeps a shared die, and two of them share it", () => {
    const one = table([10, 20, 30], [1, 5, 6]);
    play(one, [{ die: 6, card: "elbows" }, { die: 6 }, { die: 6 }]);
    expect(places(one)).toEqual([16, 20, 30]);
    const two = table([10, 20, 30], [1, 5, 6]);
    play(two, [{ die: 6, card: "elbows" }, { die: 6 }, { die: 6, card: "elbows" }]);
    expect(places(two)).toEqual([13, 20, 33]);
  });

  it("Leap adds steps after sharing", () => {
    const state = table([10, 30], [1, 5, 6]);
    play(state, [{ die: 6, card: "leap" }, { die: 6 }]);
    expect(places(state)).toEqual([16, 33]);
  });

  it("Tongue takes the stone of the next frog, but not of one too far ahead", () => {
    const near = table([10, 16], [1, 5, 6]);
    play(near, [{ die: 1, card: "tongue" }, { die: 5 }]);
    expect(places(near)).toEqual([21, 21 - RULES.knock]);
    const far = table([10, 30], [1, 5, 6]);
    play(far, [{ die: 1, card: "tongue" }, { die: 5 }]);
    expect(places(far)).toEqual([11, 35]);
  });

  it("Sticky feet stops a push and a slippery stone", () => {
    const push = table([10, 14], [1, 5, 6]);
    play(push, [{ die: 5 }, { die: 1, card: "sticky" }]);
    expect(places(push)).toEqual([15, 15]);
    const slip = table([10, 30], [1, 5, 6]);
    slip.path[15] = "slime";
    play(slip, [{ die: 5, card: "sticky" }, { die: 6 }]);
    expect(places(slip)).toEqual([15, 36]);
  });

  it("is gone after use", () => {
    const state = table([10, 14], [1, 5, 6]);
    play(state, [{ die: 5, card: "leap" }, { die: 1 }]);
    expect(at(state, 0).hand).toEqual([]);
  });
});

describe("stones", () => {
  it("lets the longest jump keep a stone, whatever the seats", () => {
    const one = table([10, 14], [1, 5, 6]);
    play(one, [{ die: 5 }, { die: 1 }]);
    expect(places(one)).toEqual([15, 15 - RULES.knock]);
    const other = table([14, 10], [1, 5, 6]);
    play(other, [{ die: 1 }, { die: 5 }]);
    expect(places(other)).toEqual([15 - RULES.knock, 15]);
  });

  it("leaves two frogs together after the same jump", () => {
    const state = table([10, 10], [1, 4, 6]);
    play(state, [{ die: 4 }, { die: 4 }]);
    expect(places(state)).toEqual([12, 12]);
  });

  it("has lanterns, toadstools and slime", () => {
    const state = table([10, 20, 30], [4, 5, 6]);
    state.path[14] = "lantern";
    state.path[25] = "toadstool";
    state.path[36] = "slime";
    play(state, [{ die: 4 }, { die: 5 }, { die: 6 }]);
    expect(places(state)).toEqual([14, 25 + RULES.toadstool, 36 - RULES.slime]);
    expect(at(state, 0).lanterns).toBe(1);
  });

  it("has many of each kind, and none that leads to another moving stone", () => {
    for (let seed = 0; seed < 300; seed++) {
      const path = layPath(createRng(seed));
      const moving = (i: number) => path[i] === "toadstool" || path[i] === "slime";
      path.forEach((stone, i) => {
        if (stone === "toadstool") expect(moving(i + RULES.toadstool)).toBe(false);
        if (stone === "slime") expect(moving(i - RULES.slime)).toBe(false);
      });
      for (const kind of ["lantern", "toadstool", "slime"])
        expect(path.filter((s) => s === kind).length).toBeGreaterThanOrEqual(7);
    }
  });

  it("brings a card to the last frog when it is far behind, and to nobody else", () => {
    const state = table([10, 30, 31], [1, 5, 6]);
    play(state, [{ die: 1 }, { die: 5 }, { die: 6 }]);
    expect(state.players.map((p) => p.hand.length)).toEqual([1, 0, 0]);
    expect(ALL_CARDS).toContain(at(state, 0).gift);
    const close = table([30, 31], [1, 5, 6]);
    play(close, [{ die: 1 }, { die: 6 }]);
    expect(close.players.map((p) => p.hand.length)).toEqual([0, 0]);
  });
});

describe("the end", () => {
  const near = RULES.goal - 3;

  it("goes to whoever gets furthest onto the lily", () => {
    const state = table([near, near], [3, 5, 6]);
    play(state, [{ die: 3 }, { die: 6 }]);
    expect(state.winner).toBe(1);
    while (!game.result(state)) step(state, [], silent);
    expect(game.result(state)?.map((r) => r.seat)).toEqual([1, 0]);
  });

  it("goes to the frog in front when the sun comes up", () => {
    const state = table([20, 30], [1, 5, 6]);
    state.round = state.rounds - 1;
    play(state, [{ die: 6 }, { die: 5 }]);
    expect(state.winner).toBe(1);
  });

  function tie(): State {
    const state = table([near, near, 10], [1, 5, 6]);
    play(state, [{ die: 6 }, { die: 6 }, { die: 5 }]);
    expect(state.phase).toBe("duel");
    expect(state.duel.tied).toEqual([0, 1]);
    return state;
  }

  it("settles a tie with the best leap, with the seats both ways round", () => {
    for (const better of [0, 1]) {
      const state = tie();
      const good = state.duel.at - 0.05;
      const bad = state.duel.at + 0.2;
      while (state.phase === "duel") {
        const leap = (seat: number) => state.age >= (seat === better ? good : bad);
        step(state, [input({ pressedA: leap(0) }), input({ pressedA: leap(1) })], silent);
      }
      until(state, "over");
      expect(state.winner).toBe(better);
    }
  });

  it("counts only the first leap, and none from a player who is not tied", () => {
    const state = tie();
    const press = input({ pressedA: true });
    step(state, [press, NO_INPUT, press], silent);
    const first = state.duel.leaps[0];
    step(state, [press, NO_INPUT, press], silent);
    expect(state.duel.leaps).toEqual([first, null]);
  });

  it("still finds a winner when nobody leaps", () => {
    const state = tie();
    until(state, "over");
    expect([0, 1]).toContain(state.winner);
    expect(state.duel.round).toBe(RULES.duels);
  });
});

describe("the clock", () => {
  it.each([
    [-0.05, 6],
    [RULES.grace - 0.05, 6],
    [RULES.grace + 0.05, 1],
  ])("an answer %f s after zero moves the frog by %i", (late, steps) => {
    const state = table([10, 20, 30], [1, 5, 6]);
    while (state.phase === "choose" && state.clock > -late) step(state, [], silent);
    step(state, [tap(dieId(state), 2)], silent);
    until(state, "show");
    expect(at(state, 0).move?.steps).toBe(steps);
  });

  it("keeps the die when the time for a card runs out", () => {
    const state = table([10, 20, 30], [1, 5, 6]);
    at(state, 0).hand = ["leap"];
    step(state, [tap(dieId(state), 2)], silent);
    until(state, "show");
    expect(at(state, 0).move).toMatchObject({ steps: 6, card: null });
  });

  it("does not wait long for one missing player", () => {
    const state = table([10, 20], [1, 5, 6]);
    step(state, [tap(dieId(state), 2)], silent);
    expect(state.clock).toBeLessThanOrEqual(RULES.lastOne);
  });

  it("ignores old answers, second thoughts, and dice or cards that are not there", () => {
    const state = table([10, 20], [1, 5, 6]);
    at(state, 0).hand = ["leap"];
    step(state, [tap("die-99", 1)], silent);
    step(state, [tap(dieId(state), 7)], silent);
    step(state, [tap(cardId(state), 0)], silent);
    expect(at(state, 0).die).toBeNull();
    step(state, [tap(dieId(state), 1)], silent);
    step(state, [tap(dieId(state), 2)], silent);
    expect(at(state, 0).die).toBe(1);
    step(state, [tap(cardId(state), 5)], silent);
    expect(at(state, 0).ready).toBe(false);
  });
});

it("keeps a choice and the cards for their owner, and bots do not look", () => {
  const state = create(setup(4, 8));
  until(state, "choose");
  const other = structuredClone(state);
  at(other, 0).hand = ["tongue", "leap"];
  at(other, 0).die = 1;
  for (let i = 0; i < 9 / STEP; i += 30) {
    state.age = other.age = i * STEP;
    for (const seat of [1, 2, 3]) {
      expect(game.controls(other, seat, "en")).toEqual(game.controls(state, seat, "en"));
      const think = (s: State) => game.bot(s, seat, "hard", createRng(i));
      expect(think(other)).toEqual(think(state));
    }
  }
  expect(game.controls(other, 0, "en")).not.toEqual(game.controls(state, 0, "en"));
});

it("lets a hard bot beat three easy ones about half of the time", () => {
  const skills: Skill[] = ["hard", "easy", "easy", "easy"];
  let wins = 0;
  for (let m = 0; m < 200; m++) {
    const all = setup(4, 400 + m, "full");
    const rngs = skills.map((_, i) => createRng(m * 31 + i * 7919));
    const { result } = playMatch(game, {
      setup: { ...all, seats: all.seats.map((s) => ({ ...s, bot: false })) },
      human: ({ state }, seat) => game.bot(state, seat, skills[seat] as Skill, rngs[seat] as Rng),
    });
    if (result?.[0]?.seat === 0) wins++;
  }
  expect(wins / 200).toBeGreaterThan(0.38);
  expect(wins / 200).toBeLessThan(0.7);
});
