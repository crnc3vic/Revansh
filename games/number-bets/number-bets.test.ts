import { type Action, createRng, input, LANGS, NO_INPUT, STEP } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import game from "./index.ts";
import { controls } from "./phone.ts";
import {
  amounts,
  betId,
  create,
  duelId,
  gainOf,
  guessId,
  oddsOf,
  type Player,
  playerAt,
  questionNow,
  type State,
  shown,
  step,
} from "./sim/index.ts";
import { pickQuestions, QUESTIONS, questionOf } from "./sim/questions.ts";
import { RULES } from "./sim/rules.ts";

const NAMES = ["Ana", "Ben", "Cleo", "Dora", "Ema", "Filip", "Gita", "Hana"];
const people = (count: number, seed = 1) => ({
  seats: NAMES.slice(0, count).map((name, id) => ({ id, name, bot: false })),
  seed,
  length: "full" as const,
});
const player = (state: State, seat: number) => playerAt(state, seat) as Player;

function act(state: State, seat: number, action: Action): void {
  step(
    state,
    Array.from({ length: 8 }, (_, i) => (i === seat ? input({ actions: [action] }) : NO_INPUT)),
    () => {},
  );
}

function wait(state: State, phase: State["phase"]): void {
  for (let i = 0; i < 60 * 90 && state.phase !== phase; i++) step(state, [], () => {});
  expect(state.phase).toBe(phase);
}

const tell = (state: State, seat: number, n: number) =>
  act(state, seat, { type: "text", id: guessId(state, player(state, seat)), value: String(n) });

const put = (state: State, seat: number, value: number) =>
  act(state, seat, { type: "choice", id: betId(state, player(state, seat)), value });

/** Three players, and the answers around the truth: 40, 80 and 130 percent of it. */
function guesses(seed = 1, parts = [0.4, 0.8, 1.3]): State {
  const state = create(people(parts.length, seed));
  wait(state, "guess");
  parts.forEach((part, seat) => {
    tell(state, seat, Math.round(1000 * part));
  });
  // Any question will do. Its answer is put to 1000 by moving the fields.
  wait(state, "bet");
  const { answer } = questionNow(state);
  for (const f of state.fields) if (f.value !== null) f.value = Math.round((f.value / 1000) * answer * 1000) / 1000;
  return state;
}

describe("the fields", () => {
  it("sorts the guesses, joins equal ones and puts “too high” first", () => {
    const state = create(people(4));
    wait(state, "guess");
    [500, 20, 500, 7].forEach((n, seat) => {
      tell(state, seat, n);
    });
    wait(state, "bet");
    expect(state.fields.map((f) => f.value)).toEqual([null, 7, 20, 500]);
    expect(state.fields[3]?.authors).toEqual([0, 2]);
  });

  it("pays 2 to 1 in the middle and 1 more for each step, up to 5", () => {
    const all = (n: number) => Array.from({ length: n }, (_, i) => oddsOf(i, n));
    expect(all(1)).toEqual([2]);
    expect(all(3)).toEqual([3, 2, 3]);
    expect(all(4)).toEqual([3, 2, 2, 3]);
    expect(all(7)).toEqual([5, 4, 3, 2, 3, 4, 5]);
    expect(all(8)).toEqual([5, 4, 3, 2, 2, 3, 4, 5]);
  });

  it("never lets a guess above the truth win", () => {
    const state = guesses();
    wait(state, "dive");
    expect(state.won).toBe(2);
  });

  it("lets “too high” win when every guess is above the truth", () => {
    const state = guesses(2, [1.1, 2, 3]);
    wait(state, "dive");
    expect(state.won).toBe(0);
    expect(state.fields[0]?.odds).toBe(6);
  });

  it("lets an exact guess win", () => {
    const state = guesses(3, [0.5, 1, 2]);
    wait(state, "dive");
    expect(state.won).toBe(2);
  });
});

describe("the chips", () => {
  it("pays free chips, the own guess and money from the bank as the table says", () => {
    const state = guesses();
    // Fields: too high, 40%, 80% (wins, pays 2), 130%.
    player(state, 0).bank = 1000;
    player(state, 1).bank = 1000;
    player(state, 2).bank = 1000;
    // Ana: one chip right, one wrong, and 500 of her own on the right one.
    put(state, 0, 2);
    put(state, 0, 1);
    expect(amounts(state, player(state, 0))).toEqual([0, 100, 200, 500]);
    put(state, 0, 3);
    // Ben wrote the winning guess and puts both chips and nothing else on it.
    put(state, 1, 2);
    put(state, 1, 2);
    put(state, 1, 0);
    // Cleo is wrong with everything.
    put(state, 2, 3);
    put(state, 2, 3);
    put(state, 2, 3);
    wait(state, "scores");
    expect(player(state, 0).bank).toBe(1000 + 100 * 2 + 500 * 2);
    expect(player(state, 1).bank).toBe(1000 + 200 * 2 + RULES.ownGuess);
    expect(player(state, 2).bank).toBe(1000 - 500);
  });

  it("never takes anything for a free chip", () => {
    const state = guesses();
    put(state, 0, 3);
    put(state, 0, 0);
    wait(state, "scores");
    expect(player(state, 0).bank).toBe(0);
    expect(gainOf(state, { field: 1, free: 2, own: 0 }) + 0).toBe(0);
  });

  it("never lets a bank fall below zero, with money on both fields", () => {
    const state = guesses();
    player(state, 0).bank = 1000;
    state.rounds = 1;
    put(state, 0, 1);
    put(state, 0, 3);
    expect(amounts(state, player(state, 0))).toEqual([0, 200, 500, 1000]);
    put(state, 0, 2);
    expect(amounts(state, player(state, 0))).toEqual([0, 100, 200, 500]);
    put(state, 0, 3);
    wait(state, "dive");
    for (let i = 0; i < 8 / STEP; i++) step(state, [], () => {});
    expect(player(state, 0).bank).toBe(0);
  });

  it("lets a player bet who did not guess", () => {
    const state = create(people(3));
    wait(state, "guess");
    tell(state, 0, 1);
    wait(state, "bet");
    put(state, 2, 1);
    expect(player(state, 2).bets).toEqual([{ field: 1, free: 1, own: 0 }]);
  });

  it("ignores a tap that was meant for the chip before", () => {
    const state = guesses();
    const old = betId(state, player(state, 0));
    put(state, 0, 1);
    act(state, 0, { type: "choice", id: old, value: 3 });
    expect(player(state, 0).bets).toEqual([{ field: 1, free: 1, own: 0 }]);
  });
});

describe("the match", () => {
  it("skips a question that nobody answers", () => {
    const state = create(people(3));
    wait(state, "skipped");
    wait(state, "guess");
    expect(state.round).toBe(1);
  });

  it("takes what was typed when time runs out, and refuses what is no number", () => {
    const state = create(people(3));
    wait(state, "guess");
    act(state, 0, { type: "text", id: guessId(state, player(state, 0)), value: "42", draft: true });
    act(state, 1, { type: "text", id: guessId(state, player(state, 1)), value: "-5" });
    act(state, 1, { type: "text", id: guessId(state, player(state, 1)), value: "1e9" });
    wait(state, "bet");
    expect(state.players.map((p) => p.guess)).toEqual([42, null, null]);
  });

  it("decides a tie by the nearest guess, on either side", () => {
    const state = create({ ...people(3), length: "quick" });
    for (let i = 0; i < 60 * 200 && state.phase !== "duel"; i++) step(state, [], () => {});
    for (let i = 0; i < 60 * 3; i++) step(state, [], () => {});
    const { answer } = questionNow(state);
    act(state, 0, { type: "text", id: duelId, value: String(answer * 2 + 5) });
    act(state, 1, { type: "text", id: duelId, value: String(answer + 1) });
    wait(state, "duelEnd");
    expect(state.duel.winner).toBe(1);
    wait(state, "over");
    expect(game.result(state)?.[0]?.seat).toBe(1);
  });

  it("shows no phone the answer or the bets of others before the submarine stops", () => {
    const state = guesses();
    put(state, 0, 2);
    const secret = (seat: number) => LANGS.map((lang) => JSON.stringify(controls(state, seat, lang)));
    const before = secret(1);
    put(state, 2, 1);
    put(state, 2, 1);
    expect(secret(1)).toEqual(before);
    wait(state, "dive");
    const early = secret(1);
    for (let i = 0; i < 3 / STEP; i++) step(state, [], () => {});
    expect(secret(1)).toEqual(early);
  });

  it("lasts less than ten minutes", () => {
    for (const seats of [3, 8]) {
      const { seconds } = playMatch(game, { setup: setup(seats, 4) });
      expect(seconds).toBeLessThan(600);
    }
  });
});

describe("the questions", () => {
  it("last for 25 full matches, and come back oldest first", () => {
    expect(QUESTIONS.length).toBeGreaterThanOrEqual(25 * 8);
    const all = QUESTIONS.map((q) => q.id);
    const seen = all.slice(2);
    const picked = pickQuestions(createRng(5), 4, seen, true);
    expect(new Set(picked.slice(0, 2))).toEqual(new Set(all.slice(0, 2)));
    expect(picked).toHaveLength(4);
  });

  it("mixes topics and never asks two from the same page when others are left", () => {
    for (let seed = 0; seed < 30; seed++) {
      const pages = pickQuestions(createRng(seed), 8, [], true).map((id) => questionOf(id).source);
      expect(new Set(pages).size).toBe(8);
    }
  });

  it("remembers what was shown", () => {
    const state = create(people(3));
    expect(shown(state)).toEqual([state.questions[0]]);
  });
});
