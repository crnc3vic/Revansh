import { type Input, input, type Lang, NO_INPUT, plainText, STEP } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { expect, it } from "vitest";
import game from "./index.ts";
import {
  clueId,
  create,
  guesserOf,
  guessId,
  heardClues,
  isRight,
  outcome,
  type State,
  shown,
  step,
  writersOf,
} from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";

const people = (count: number, seed = 1, lang: Lang = "en") => {
  const all = setup(count, seed, "full");
  return { ...all, lang, seats: all.seats.map((s) => ({ ...s, bot: false })) };
};

function run(state: State, until: (s: State) => boolean): void {
  for (let i = 0; i < 120 / STEP && !until(state); i++) step(state, [], () => {});
  expect(until(state), `still in ${state.phase}`).toBe(true);
}
const send = (state: State, seat: number, action: Input["actions"][number]) => {
  const inputs: Input[] = [];
  for (const g of state.guests) inputs[g] = NO_INPUT;
  inputs[seat] = input({ actions: [action] });
  step(state, inputs, () => {});
};
const write = (state: State, seat: number, value: string) =>
  send(state, seat, { type: "text", id: clueId(state, seat), value });
const guess = (state: State, value: string) =>
  send(state, guesserOf(state), { type: "text", id: guessId(state), value });

function started(count = 4, word = "lighthouse", lang: Lang = "en"): State {
  const state = create(people(count, 1, lang));
  state.word = { id: "test", word };
  run(state, (s) => s.phase === "clue");
  return state;
}
/** Every writer has sent one of these, and the guesser may answer. */
function asked(clues = ["ship", "night", "coast"], word?: string): State {
  const state = started(4, word);
  writersOf(state).forEach((seat, i) => {
    write(state, seat, clues[i] as string);
  });
  run(state, (s) => s.phase === "guess");
  return state;
}

it("never shows the word to the guesser before the answer", () => {
  let moments = 0;
  for (const lang of ["en", "hr", "cs"] as const)
    playMatch(game, {
      setup: { ...setup(5, 3, "full"), lang },
      eachStep: ({ state, steps }) => {
        if (steps % 15 !== 0 || state.phase === "reveal" || state.phase === "over") return;
        const screen = JSON.stringify(game.controls(state, guesserOf(state), lang));
        expect(` ${plainText(screen)} `).not.toContain(` ${plainText(state.word.word)} `);
        moments++;
      },
    });
  expect(moments).toBeGreaterThan(500);
});

it("shows the guesser only the clues that are left, and never which were lost", () => {
  const state = asked(["ship", "SHIPS", "coast"]);
  const screen = JSON.stringify(game.controls(state, guesserOf(state), "en"));
  expect(screen).toContain("coast");
  expect(screen).not.toMatch(/ship/i);
});

it("cancels equal clues, all of them", () => {
  const state = asked(["Ship", "ship", "coast"]);
  expect(state.clues.map((c) => c.gone)).toEqual([true, true, false]);
  const hr = started(4, "svjetionik", "hr");
  const clues = ["barka", "barke", "noć"];
  writersOf(hr).forEach((seat, i) => {
    write(hr, seat, clues[i] as string);
  });
  expect(hr.clues.map((c) => c.gone)).toEqual([true, true, false]);
});

it("goes on without a guess when no clue is left", () => {
  const state = started();
  for (const seat of writersOf(state)) write(state, seat, "ship");
  run(state, (s) => s.phase === "reveal");
  expect(state.ending).toBe("silence");
});

it("refuses the secret word, more than one word and rude words, and lets the player try again", () => {
  const state = started();
  const [seat] = writersOf(state) as [number];
  for (const clue of ["light", "Lighthouses", "tall tower", "shit", "🦇"]) {
    write(state, seat, clue);
    expect(state.clues, clue).toHaveLength(0);
  }
  write(state, seat, "tower");
  expect(state.clues).toMatchObject([{ seat, text: "tower" }]);
});

it("lets two writers give two different clues each", () => {
  const state = started(3);
  const [a, b] = writersOf(state) as [number, number];
  write(state, a, "ship");
  write(state, a, "ship");
  expect(state.clues).toHaveLength(1);
  write(state, a, "night");
  write(state, b, "coast");
  expect(state.phase).toBe("clue");
  write(state, b, "tower");
  expect(state.phase).toBe("meet");
});

it("uses what was typed when the time is up", () => {
  const state = started();
  const [seat] = writersOf(state) as [number];
  send(state, seat, { type: "text", id: clueId(state, seat), value: "tower", draft: true });
  run(state, (s) => s.phase === "guess");
  expect(heardClues(state)).toMatchObject([{ seat, text: "tower" }]);
  send(state, guesserOf(state), { type: "text", id: guessId(state), value: "castle", draft: true });
  run(state, (s) => s.phase === "reveal");
  expect(state.ending, "an answer that nobody sent costs nothing").toBe("pass");
});

it("counts a found word, and loses only this word after a pass", () => {
  const found = asked();
  const before = found.deck.length;
  guess(found, "Lighthouses");
  expect(found).toMatchObject({ ending: "found", score: 1 });
  expect(found.deck).toHaveLength(before);
  const passed = asked();
  send(passed, guesserOf(passed), { type: "card", id: guessId(passed), card: "" });
  expect(passed).toMatchObject({ ending: "pass", score: 0 });
  expect(passed.deck).toHaveLength(before);
});

it("takes one more word after a wrong answer, or a point when none is left", () => {
  const state = asked();
  const before = state.deck.length;
  guess(state, "castle");
  expect(state.deck).toHaveLength(before - 1);
  expect(state.past).toMatchObject([{ word: "lighthouse" }, { extra: true }]);
  const last = asked();
  last.deck = [];
  last.score = 5;
  guess(last, "castle");
  expect(last.score).toBe(4);
  run(last, (s) => s.phase === "over");
});

it("forgives a slip of the thumb, but not another word", () => {
  const state = started();
  expect(isRight(state, "lighthose")).toBe(true);
  expect(isRight(state, "light")).toBe(false);
  state.word = { id: "test", word: "table" };
  expect(isRight(state, "cable")).toBe(true);
  state.word = { id: "test", word: "horse" };
  expect(isRight(state, "house")).toBe(false);
});

it("lets everybody guess in turn, and phones without a seat write", () => {
  const state = create(people(4));
  const seats = new Set<number>();
  const inputs: Input[] = [];
  inputs[9] = NO_INPUT;
  for (let i = 0; i < 900 / STEP && state.phase !== "over"; i++) {
    if (state.phase === "clue") seats.add(guesserOf(state));
    step(state, inputs, () => {});
  }
  expect(seats.size).toBe(4);
  expect(writersOf(state)).toContain(9);
  state.guests = Array.from({ length: 20 }, (_, i) => 8 + i);
  expect(writersOf(state)).toHaveLength(RULES.maxClues);
});

it("remembers the best result of the same people, and brings new words", () => {
  const first = create(people(4));
  first.score = 9;
  first.phase = "over";
  first.used = first.deck.map((w) => w.id);
  expect(outcome(first)).toMatchObject({ won: true, stars: 2 });
  const seen = shown(first);
  const next = create({ ...people(4, 2), seen });
  expect(next.best).toBe(9);
  for (const { id } of next.deck) expect(seen).not.toContain(id);
  const [a, ...rest] = people(4, 3).seats;
  const others = { ...people(4, 3), seats: [{ ...a, name: "Somebody else" } as (typeof rest)[number], ...rest] };
  expect(create({ ...others, seen }).best).toBeNull();
});
