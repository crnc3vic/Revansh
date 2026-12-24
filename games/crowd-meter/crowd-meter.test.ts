import { type Action, createRng, input, LANGS, NO_INPUT, STEP } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import game from "./index.ts";
import { controls } from "./phone.ts";
import {
  active,
  create,
  guessPoints,
  type Player,
  questionNow,
  type State,
  shown,
  sideId,
  sidePoints,
  slideId,
  step,
} from "./sim/index.ts";
import { pickQuestions, QUESTIONS, questionOf } from "./sim/questions.ts";

const NAMES = ["Ana", "Ben", "Cleo", "Dora", "Ema", "Filip", "Gita", "Hana"];
const people = (count: number, seed = 1) => ({
  seats: NAMES.slice(0, count).map((name, id) => ({ id, name, bot: false })),
  seed,
  length: "full" as const,
});
const others = (state: State) => state.players.filter((p) => p !== active(state));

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

const set = (state: State, seat: number, value: number) =>
  act(state, seat, { type: "slide", id: slideId(state), value });
const lock = (state: State, seat: number) => act(state, seat, { type: "card", id: slideId(state), card: "" });
const say = (state: State, seat: number, value: number) =>
  act(state, seat, { type: "choice", id: sideId(state), value });

/** A match in which the first player has locked this guess. */
function guessed(value: number, count = 3, seed = 1): State {
  const state = create(people(count, seed));
  wait(state, "guess");
  set(state, active(state).seat, value);
  lock(state, active(state).seat);
  wait(state, "challenge");
  return state;
}

describe("the points", () => {
  it("gives 520 for a guess of 60 when the truth is 72", () => {
    expect(guessPoints(60, 72)).toBe(520);
  });

  it("gives 1000 for the exact number and nothing from 25 points away", () => {
    expect([guessPoints(40, 40), guessPoints(40, 64), guessPoints(40, 65), guessPoints(90, 10)]).toEqual([
      1000, 40, 0, 0,
    ]);
  });

  it("gives 200 for the right direction, and 400 for “much” when it is more than 15 away", () => {
    // The truth is 12 above, so "much higher" is wrong.
    expect([0, 1, 2, 3].map((side) => sidePoints(side as 0, 60, 72))).toEqual([0, 0, 200, 0]);
    expect([0, 1, 2, 3].map((side) => sidePoints(side as 0, 60, 75))).toEqual([0, 0, 200, 0]);
    expect([0, 1, 2, 3].map((side) => sidePoints(side as 0, 60, 76))).toEqual([0, 0, 200, 400]);
    expect([0, 1, 2, 3].map((side) => sidePoints(side as 0, 60, 20))).toEqual([400, 200, 0, 0]);
    expect([0, 1, 2, 3].map((side) => sidePoints(side as 0, 60, 60))).toEqual([0, 0, 0, 0]);
  });

  it("reach the players when the needle has stopped, and not before", () => {
    const state = guessed(1);
    const { percent } = questionNow(state);
    const [a, b] = others(state) as [Player, Player];
    say(state, a.seat, 2);
    say(state, b.seat, 1);
    wait(state, "reveal");
    expect(state.players.every((p) => p.score === 0)).toBe(true);
    wait(state, "scores");
    expect(a.score).toBe(percent > 1 ? 200 : 0);
    expect(b.score).toBe(0);
    expect(active(state).score).toBe(guessPoints(1, percent));
  });
});

describe("a turn", () => {
  it("gives everybody two turns with up to five players, otherwise one", () => {
    for (const [count, turns] of [
      [3, 6],
      [5, 10],
      [6, 6],
      [8, 8],
    ] as const) {
      const { order } = create(people(count));
      expect(order).toHaveLength(turns);
      for (const { id } of people(count).seats) expect(order.filter((seat) => seat === id)).toHaveLength(turns / count);
    }
    expect(create({ ...people(6), options: { turns: "3" } }).order).toHaveLength(18);
  });

  it("goes on without points when the player never touches the slider", () => {
    const state = create(people(3));
    wait(state, "noGuess");
    wait(state, "guess");
    expect(state.turn).toBe(1);
    expect(state.players.map((p) => p.score)).toEqual([0, 0, 0]);
  });

  it("takes the needle as it stands when time runs out", () => {
    const state = create(people(3));
    wait(state, "guess");
    set(state, active(state).seat, 33);
    wait(state, "challenge");
    expect(active(state).value).toBe(33);
  });

  it("lets nobody but the active player end the guess, and nobody judge their own", () => {
    const state = create(people(3));
    wait(state, "guess");
    const [other] = others(state) as [Player];
    set(state, other.seat, 80);
    lock(state, other.seat);
    expect(other.locked).toBe(false);
    set(state, active(state).seat, 20);
    wait(state, "challenge");
    say(state, active(state).seat, 1);
    expect(active(state).side).toBe(null);
  });

  it("keeps the first answer, and doubles the time when the host asks for it", () => {
    const state = guessed(50);
    const [other] = others(state) as [Player];
    say(state, other.seat, 3);
    say(state, other.seat, 0);
    expect(other.side).toBe(3);
    const slow = create({ ...people(3), options: { time: "long" } });
    wait(slow, "guess");
    expect(slow.clock).toBeCloseTo(60, 0);
  });
});

describe("secrets", () => {
  it("tells no phone the truth or the answers of others before the needle stops", () => {
    // Two matches that differ only in the truth must look the same on every phone.
    const state = guessed(50, 4);
    const all = (s: State) => LANGS.map((lang) => s.players.map((p) => JSON.stringify(controls(s, p.seat, lang))));
    const [a, b] = others(state) as [Player, Player];
    const before = LANGS.map((lang) => JSON.stringify(controls(state, b.seat, lang)));
    say(state, a.seat, 3);
    expect(LANGS.map((lang) => JSON.stringify(controls(state, b.seat, lang)))).toEqual(before);
    wait(state, "reveal");
    const early = all(state);
    for (let i = 0; i < 4 / STEP; i++) step(state, [], () => {});
    expect(all(state)).toEqual(early);
  });
});

describe("the end", () => {
  it("decides a tie by the nearest answer to one more question", () => {
    const state = create({ ...people(3), length: "quick" });
    for (let i = 0; i < 60 * 400 && state.phase !== "duel"; i++) step(state, [], () => {});
    for (let i = 0; i < 3 / STEP; i++) step(state, [], () => {});
    const { percent } = questionNow(state);
    set(state, 0, percent > 50 ? percent - 9 : percent + 9);
    set(state, 1, percent > 50 ? percent - 3 : percent + 3);
    wait(state, "over");
    expect(game.result(state)?.[0]?.seat).toBe(1);
  });

  it("comes in less than ten minutes", () => {
    for (const seats of [3, 5, 8]) expect(playMatch(game, { setup: setup(seats, 4) }).seconds).toBeLessThan(600);
  });
});

describe("the questions", () => {
  it("are enough for many matches", () => expect(QUESTIONS.length).toBeGreaterThanOrEqual(200));

  it("mix topics, start with new ones and come back oldest first", () => {
    const topics = pickQuestions(createRng(3), 11, [], true).map((id) => questionOf(id).topic);
    expect(new Set(topics).size).toBe(11);
    const usable = QUESTIONS.filter((q) => q.family).map((q) => q.id);
    const picked = pickQuestions(createRng(5), 4, usable.slice(2), true);
    expect(new Set(picked.slice(0, 2))).toEqual(new Set(usable.slice(0, 2)));
  });

  it("leave out what is not for families while the filter is on", () => {
    const all = pickQuestions(createRng(1), 220, [], true);
    expect(all.every((id) => questionOf(id).family)).toBe(true);
    expect(QUESTIONS.some((q) => !q.family)).toBe(true);
  });

  it("are remembered", () => {
    const state = create(people(3));
    expect(shown(state)).toEqual([state.questions[0]]);
  });
});
