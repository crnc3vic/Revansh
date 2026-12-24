import { type Action, type Input, input, STEP } from "@gamerr/kit";
import { setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import game from "./index.ts";
import {
  answerId,
  answersIn,
  create,
  type Phase,
  type Player,
  playerAt,
  questionNumber,
  type Room,
  result,
  roomId,
  type State,
  step,
} from "./sim/index.ts";
import { PLANS, RULES } from "./sim/rules.ts";
import { SYMBOLS } from "./symbols.ts";

const start = (count = 4, seed = 3, length: "quick" | "full" = "full"): State => create(setup(count, seed, length));
const at = (state: State, seat: number) => playerAt(state, seat) as Player;

function act(state: State, actions: Record<number, Action[]> = {}): void {
  const inputs: Input[] = [];
  for (const [seat, list] of Object.entries(actions)) inputs[Number(seat)] = input({ actions: list });
  step(state, inputs, () => {});
}

function until(state: State, phase: Phase, seconds = 900): void {
  for (let i = 0; i < seconds / STEP && state.phase !== phase; i++) act(state);
  expect(state.phase).toBe(phase);
}

/** Answers the next question. Seats in `right` are right, all others are wrong. */
function answer(state: State, right: readonly number[]): void {
  until(state, "answer");
  const good = state.question.right;
  act(
    state,
    Object.fromEntries(
      state.players.map(({ seat }) => [
        seat,
        [{ type: "choice", id: answerId(state), value: right.includes(seat) ? good : (good + 1) % 4 } as Action],
      ]),
    ),
  );
  until(state, "right");
}

/** Leads these seats into this danger room. */
function enterRoom(state: State, room: Room, seats: readonly number[]): void {
  state.rooms = [room];
  answer(
    state,
    state.players.map((p) => p.seat).filter((s) => !seats.includes(s)),
  );
  until(state, room === "keys" ? "keys" : "remember");
}

const tap = (state: State, symbols: readonly number[]): Action[] =>
  symbols.map((s) => ({ type: "card", id: roomId(state), card: `${s}` }));

/** The corridor, with these seats alive and everybody on this step. */
function corridor(count: number, alive: readonly number[], steps: readonly number[]): State {
  const state = start(count);
  state.asked = PLANS.full.levels.length;
  state.corridorFrom = state.asked + 1;
  state.players.forEach((p, i) => {
    p.alive = alive.includes(p.seat);
    p.step = steps[i] as number;
  });
  state.phase = "corridor";
  state.clock = 0;
  return state;
}

describe("questions", () => {
  it("pay 500, and up to 500 for speed, less with every second", () => {
    const state = start();
    until(state, "answer");
    const value = state.question.right;
    act(state, { 0: [{ type: "choice", id: answerId(state), value }] });
    for (let i = 0; i < 7.5 / STEP; i++) act(state);
    act(state, { 1: [{ type: "choice", id: answerId(state), value }] });
    until(state, "right");
    expect(at(state, 0).score).toBeGreaterThan(995);
    expect(at(state, 1).score).toBeGreaterThan(740);
    expect(at(state, 1).score).toBeLessThan(760);
    expect(at(state, 2).score).toBe(0);
  });

  it("never tell a phone the right answer before time is up", () => {
    const state = start();
    for (; state.phase !== "right"; act(state)) {
      for (const { seat } of state.players) {
        const layout = game.controls(state, seat, "en");
        expect(["wait", "choices"]).toContain(layout.kind);
        if (layout.kind === "choices")
          expect(Object.keys(layout).sort()).toEqual(["id", "kind", "look", "options", "title"]);
        else expect(JSON.stringify(layout)).not.toContain(state.question.answers[state.question.right]);
      }
    }
  });

  it("have the same order of answers in both languages", () => {
    const state = start();
    expect(answersIn(state, "en")).toEqual(state.question.answers);
    expect(answersIn(state, "hr")).toHaveLength(4);
    expect(new Set(state.question.order).size).toBe(4);
  });

  it("send the living who were wrong or silent into the danger room, and nobody else", () => {
    const state = start();
    at(state, 3).alive = false;
    until(state, "answer");
    const good = state.question.right;
    act(state, {
      0: [{ type: "choice", id: answerId(state), value: good }],
      1: [{ type: "choice", id: answerId(state), value: (good + 1) % 4 }],
    });
    until(state, "door");
    expect(state.players.map((p) => p.inDanger)).toEqual([false, true, true, false]);
  });
});

describe("the danger room", () => {
  it("kills whoever takes the trap or no key", () => {
    const state = start();
    enterRoom(state, "keys", [0, 1, 2]);
    const id = roomId(state);
    act(state, {
      0: [{ type: "choice", id, value: state.trap }],
      1: [{ type: "choice", id, value: (state.trap + 1) % 5 }],
      3: [{ type: "choice", id, value: state.trap }],
    });
    until(state, "fate");
    expect(state.players.map((p) => p.alive)).toEqual([false, true, false, true]);
    expect(at(state, 3).gained).toBe(RULES.watcher);
  });

  it("kills the worst memory, and all of them in a tie", () => {
    const state = start();
    enterRoom(state, "memory", [0, 1, 2]);
    const [a, b, c, d, e] = state.symbols as [number, number, number, number, number];
    act(state, {
      0: tap(state, [a, b, c, d, e]),
      1: tap(state, [a, b, c, e, d]),
      2: tap(state, [a, b, d, c, e]),
    });
    until(state, "fate");
    expect(state.players.map((p) => p.alive)).toEqual([true, false, false, true]);
  });

  it("spares everybody when all remember everything, but not whoever does nothing", () => {
    const state = start();
    enterRoom(state, "memory", [0, 1]);
    act(state, { 0: tap(state, state.symbols), 1: tap(state, state.symbols) });
    until(state, "fate");
    expect(state.players.every((p) => p.alive)).toBe(true);
    const silent = start();
    enterRoom(silent, "memory", [0, 1]);
    act(silent, { 0: tap(silent, silent.symbols.slice(0, 1)) });
    until(silent, "fate");
    expect(silent.players.map((p) => p.alive)).toEqual([true, false, true, true]);
  });

  it("lets a player take symbols back, and never takes one twice", () => {
    const state = start();
    enterRoom(state, "memory", [0]);
    act(state, { 0: [...tap(state, [1, 1, 2]), { type: "card", id: roomId(state), card: "" }, ...tap(state, [3])] });
    expect(at(state, 0).recalled).toEqual([1, 3]);
  });

  it("does not tell the phones the trap or the symbols", () => {
    const state = start();
    enterRoom(state, "keys", [0, 1]);
    expect(game.controls(state, 0, "en")).toEqual({ ...game.controls({ ...state, trap: 1 }, 0, "en") });
    const memory = start();
    enterRoom(memory, "memory", [0, 1]);
    expect(game.controls(memory, 0, "en")).toEqual(game.controls({ ...memory, symbols: [0, 1, 2, 3, 4] }, 0, "en"));
    expect(SYMBOLS).toHaveLength(RULES.allSymbols);
  });

  it("opens the corridor once one guest is left", () => {
    const state = start();
    enterRoom(state, "keys", [0, 1, 2]);
    until(state, "corridor");
    expect(state.asked).toBe(1);
    expect(state.players.map((p) => p.step)).toEqual([2, 2, 2, 3]);
  });

  it("wakes the ghost with the most points when nobody is left", () => {
    const state = start();
    enterRoom(state, "keys", [0, 1, 2, 3]);
    at(state, 2).score = 700;
    until(state, "corridor");
    expect(state.players.map((p) => p.alive)).toEqual([false, false, true, false]);
  });
});

describe("the corridor", () => {
  it("gives a ghost that passes a living guest the life of the one furthest back", () => {
    const state = corridor(4, [0, 1], [5, 3, 3, 1]);
    answer(state, [2]);
    until(state, "walk");
    expect(state.players.map((p) => p.alive)).toEqual([true, false, true, false]);
    expect(at(state, 2).swapped).toBe(1);
    expect(state.players.map((p) => p.step)).toEqual([5, 3, 4, 1]);
  });

  it("changes nothing when a ghost only draws level", () => {
    const state = corridor(2, [0], [4, 3]);
    answer(state, [1]);
    until(state, "walk");
    expect(state.players.map((p) => p.alive)).toEqual([true, false]);
  });

  it("is won on the last step, by the higher score when two arrive together", () => {
    const state = corridor(4, [0, 1], [9, 9, 2, 2]);
    at(state, 1).score = 5000;
    answer(state, [0, 1]);
    until(state, "over");
    expect(result(state)?.[0]?.seat).toBe(1);
  });

  it("lets only the living win", () => {
    const state = corridor(2, [0], [9, 9]);
    answer(state, [1]);
    until(state, "walk");
    expect(at(state, 1).alive).toBe(true);
    expect(state.winner).toBe(1);
    for (let seed = 0; seed < 5; seed++) {
      const level = corridor(3, [0], [9, 9, 9]);
      at(level, 1).score = 90_000;
      answer(level, [0, 1]);
      until(level, "over");
      expect(result(level)?.[0]?.seat).toBe(0);
    }
  });

  it("ends after 15 questions with the living guest who is furthest", () => {
    const state = corridor(3, [0, 1], [3, 4, 2]);
    while (state.winner === null) {
      answer(state, []);
      until(state, "walk");
    }
    expect(questionNumber(state)).toBe(PLANS.full.most);
    expect(state.winner).toBe(1);
  });
});
