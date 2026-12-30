import { type Input, input, type Lang, NO_INPUT, type Side, STEP } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { expect, it } from "vitest";
import game from "./index.ts";
import {
  betId,
  checkClue,
  clueId,
  create,
  dialId,
  giverOf,
  guessersOf,
  LEFT,
  membersOf,
  pointsFor,
  RIGHT,
  result,
  type State,
  step,
} from "./sim/index.ts";
import { pairs } from "./sim/pairs.ts";

const people = (count: number, seed = 1, lang: Lang = "en") => {
  const all = setup(count, seed, "full");
  return { ...all, lang, seats: all.seats.map((s) => ({ ...s, bot: false })) };
};
function run(state: State, until: (s: State) => boolean): void {
  for (let i = 0; i < 1200 / STEP && !until(state); i++) step(state, [], () => {});
  expect(until(state), `still in ${state.phase}`).toBe(true);
}
const send = (state: State, seat: number, action: Input["actions"][number]) => {
  const inputs: Input[] = [];
  for (const g of state.guests) inputs[g.seat] = NO_INPUT;
  inputs[seat] = input({ actions: [action] });
  step(state, inputs, () => {});
};
const others = (state: State) => membersOf(state, state.side === 0 ? 1 : 0);
const turnTo = (state: State, value: number) =>
  send(state, guessersOf(state)[0] as number, { type: "slide", id: dialId(state), value });
const lockAll = (state: State) => {
  for (const seat of guessersOf(state))
    if (state.phase === "dial") send(state, seat, { type: "card", id: dialId(state), card: "" });
};

function dialling(count = 4, target = 50): State {
  const state = create(people(count));
  run(state, (s) => s.phase === "clue");
  state.target = target;
  send(state, giverOf(state), { type: "text", id: clueId(state), value: "a warm bath" });
  expect(state.phase).toBe("dial");
  return state;
}
/** Plays the rest of a turn: where the needle goes and what the other team says. */
function finish(state: State, needle: number, bet?: number): void {
  if (needle !== state.needle) turnTo(state, needle);
  lockAll(state);
  expect(state.phase).toBe("bet");
  for (const seat of others(state))
    if (bet !== undefined) send(state, seat, { type: "choice", id: betId(state), value: bet });
  run(state, (s) => s.phase === "reveal");
}

it("has at least 300 pairs in each language", () => {
  for (const lang of ["en", "hr", "cs"] as const) expect(pairs(lang).length).toBeGreaterThanOrEqual(300);
});

it("gives the target to nobody but the clue giver before the reveal", () => {
  let givers = 0;
  let checked = 0;
  playMatch(game, {
    setup: setup(6, 3, "full"),
    audience: [9],
    eachStep: ({ state, steps }) => {
      if (steps % 10 !== 0 || state.phase === "reveal" || state.phase === "over") return;
      // Everybody but the giver gets the same screen, wherever the target is.
      const twin = { ...state, target: (state.target + 37) % 100 };
      for (const seat of [0, 1, 2, 3, 4, 5, 9]) {
        const same =
          JSON.stringify(game.controls(state, seat, "en")) === JSON.stringify(game.controls(twin, seat, "en"));
        if (seat === giverOf(state) && state.phase === "clue") {
          expect(same).toBe(false);
          givers++;
        } else expect(same).toBe(true);
        checked++;
      }
    },
  });
  expect(givers).toBeGreaterThan(20);
  expect(checked).toBeGreaterThan(1000);
});

it("pays by the distance", () => {
  expect([0, 4, 5, 10, 11, 17, 18, 60].map(pointsFor)).toEqual([4, 4, 3, 3, 2, 2, 0, 0]);
});

it("shows every guesser the needle in the next step", () => {
  const state = dialling(8);
  const [mover, ...rest] = guessersOf(state) as [number, ...number[]];
  send(state, mover, { type: "slide", id: dialId(state), value: 73 });
  for (const seat of rest) expect(game.controls(state, seat, "en")).toMatchObject({ kind: "slider", value: 73 });
});

it("locks when more than half agree, and a moved needle needs a new yes", () => {
  const state = dialling(8);
  const [a, b, c] = guessersOf(state) as [number, number, number];
  const lock = (seat: number) => send(state, seat, { type: "card", id: dialId(state), card: "" });
  lock(a);
  send(state, b, { type: "slide", id: dialId(state), value: 61 });
  expect(state.locks).toEqual([]);
  lock(a);
  expect(state.phase).toBe("dial");
  lock(c);
  expect(state.phase).toBe("bet");
});

it("pays the other team for the right side, but not against a perfect needle", () => {
  const right = dialling(4, 80);
  const { side } = right;
  finish(right, 65, RIGHT);
  expect(right.score[side]).toBe(2);
  expect(right.score[side === 0 ? 1 : 0]).toBe(1);

  const wrong = dialling(4, 80);
  finish(wrong, 65, LEFT);
  expect(wrong.score[wrong.side === 0 ? 1 : 0]).toBe(0);

  const perfect = dialling(4, 80);
  finish(perfect, 78, RIGHT);
  expect(perfect.score[perfect.side]).toBe(4);
  expect(perfect.score[perfect.side === 0 ? 1 : 0]).toBe(0);
});

it("does not bet when the team is split", () => {
  const state = dialling(4, 80);
  turnTo(state, 65);
  lockAll(state);
  others(state).forEach((seat, i) => {
    send(state, seat, { type: "choice", id: betId(state), value: i });
  });
  expect(state.shot).toMatchObject({ bet: null, won: false });
});

it("refuses numbers and rude words, and uses what was typed when the time is up", () => {
  const state = create(people(4));
  expect(checkClue(state, "72")).toBe("number");
  expect(checkClue(state, "about 72")).toBe("number");
  expect(checkClue(state, "  ")).toBe("empty");
  expect(checkClue(state, "shit")).toBe("rude");
  expect(checkClue(state, "my aunt's soup")).toBeNull();
  run(state, (s) => s.phase === "clue");
  send(state, giverOf(state), { type: "text", id: clueId(state), value: "my aunt's soup", draft: true });
  run(state, (s) => s.phase !== "clue");
  expect(state).toMatchObject({ phase: "dial", clue: "my aunt's soup" });
});

it("skips the turn when no clue comes, and lets everybody give one in turn", () => {
  const state = create(people(6));
  const givers = new Set<number>();
  run(state, (s) => {
    if (s.phase === "clue") givers.add(giverOf(s));
    return s.phase === "over";
  });
  expect(givers.size).toBe(6);
  expect(state.score).toEqual([0, 0]);
  expect(result(state)?.filter((r) => r.team?.won)).toHaveLength(3);
});

it("ends at 10 points, and goes on while both teams have the same", () => {
  const play = (mine: number, theirs: number) => {
    const state = dialling(4, 80);
    const { side } = state;
    state.score[side] = mine;
    state.score[side === 0 ? 1 : 0] = theirs;
    finish(state, 65, RIGHT);
    run(state, (s) => s.phase !== "reveal");
    return { state, side };
  };
  const won = play(8, 3);
  expect(won.state).toMatchObject({ phase: "over", winner: won.side });
  // Ten each in the same turn.
  expect(play(8, 9).state.phase).toBe("clue");
  const higher = play(9, 9);
  expect(higher.state).toMatchObject({ phase: "over", winner: higher.side });
  const behind = play(0, 9);
  expect(behind.state.winner).toBe((behind.side === 0 ? 1 : 0) as Side);
});
