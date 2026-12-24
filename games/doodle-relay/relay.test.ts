import { type Action, type Input, input, MAX_MESSAGE_BYTES, STEP } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import game from "./index.ts";
import {
  choicesFor,
  create,
  isMistake,
  letterOf,
  NOTHING,
  type Phase,
  type State,
  shown,
  step,
  textBefore,
  voteId,
} from "./sim/index.ts";
import { PENS, RULES } from "./sim/rules.ts";
import { pickWords, WORDS } from "./sim/words.ts";

const start = (count: number, length: "quick" | "full" = "full"): State => create(setup(count, 3, length));

function act(state: State, actions: Record<number, Action[]> = {}): void {
  const inputs: Input[] = [];
  for (const [seat, list] of Object.entries(actions)) inputs[Number(seat)] = input({ actions: list });
  step(state, inputs, () => {});
}

function until(state: State, phase: Phase, seconds = 400): void {
  for (let i = 0; i < seconds / STEP && state.phase !== phase; i++) act(state);
  expect(state.phase).toBe(phase);
}

/** Everybody draws a line or guesses, and what they guess comes from `say`. */
function workThrough(state: State, say: (seat: number, step: number) => string): void {
  while (state.phase !== "show") {
    const id = `s${state.step}`;
    const doing: Record<number, Action[]> = {};
    for (const { seat } of state.players)
      doing[seat] =
        state.phase === "draw"
          ? [
              { type: "stroke", id, points: [0.1, 0.1, 0.9, 0.9], color: 2 },
              { type: "card", id, card: "" },
            ]
          : [{ type: "text", id, value: say(seat, state.step) }];
    act(state, doing);
    const before = state.step;
    while (state.step === before && (state.phase as Phase) !== "show") act(state);
  }
}

describe("letters", () => {
  it.each([4, 5, 6, 7, 8])("with %i players nobody gets the same letter twice", (n) => {
    const state = start(n);
    expect(state.steps).toBe(n % 2 === 0 ? n : n - 1);
    workThrough(state, () => "boat");
    for (const letter of state.letters) {
      expect(letter.entries).toHaveLength(state.steps);
      expect(new Set(letter.entries.map((e) => e.seat)).size).toBe(state.steps);
      expect(letter.entries.map((e) => e.page !== null)).toEqual(letter.entries.map((_, i) => i % 2 === 0));
    }
  });

  it("start with different words, new ones first", () => {
    const state = start(8);
    expect(new Set(state.letters.map((l) => l.word)).size).toBe(8);
    const seen = WORDS.map((w) => w.id).slice(4);
    expect(pickWords({ s: 1 }, [false, false, false, false], seen).sort().join()).toBe(
      WORDS.slice(0, 4)
        .map((w) => w.id)
        .sort()
        .join(),
    );
    expect(shown(state)).toHaveLength(8);
  });
});

describe("the clock", () => {
  it("takes the lines and the words that are there when time is up", () => {
    const state = start(4);
    const seat = state.players[0]?.seat as number;
    act(state, { [seat]: [{ type: "stroke", id: "s0", points: [0, 0, 1, 1] }] });
    const drawn = letterOf(state, seat);
    until(state, "guess");
    expect(drawn.entries[0]?.page?.strokes).toHaveLength(1);
    act(state, { [seat]: [{ type: "text", id: "s1", value: "half a wo", draft: true }] });
    const guessed = letterOf(state, seat);
    until(state, "draw");
    expect(guessed.entries[1]?.text).toBe("half a wo");
    expect(state.letters.filter((l) => l.entries[1]?.text === NOTHING)).toHaveLength(3);
  });

  it("goes on as soon as everybody is done, and hurries the last one", () => {
    const state = start(4);
    const seats = state.players.map((p) => p.seat);
    const send = (some: number[]) =>
      act(
        state,
        Object.fromEntries(
          some.map((s) => [
            s,
            [
              { type: "stroke", id: "s0", points: [0, 0, 1, 1] },
              { type: "card", id: "s0", card: "" },
            ] as Action[],
          ]),
        ),
      );
    send(seats.slice(0, 3));
    expect(state.clock).toBeLessThanOrEqual(RULES.hurry);
    send(seats.slice(3));
    expect(state.phase).toBe("post");
  });

  it("does not take an empty page as done", () => {
    const state = start(4);
    act(state, { 0: [{ type: "card", id: "s0", card: "" }] });
    expect(state.players.some((p) => p.done)).toBe(false);
  });
});

describe("points", () => {
  it("1,000 for everybody on the way of a letter that arrives, with accents and articles forgiven", () => {
    const state = start(5);
    const first = state.letters[0] as State["letters"][number];
    workThrough(state, (seat) => (letterOf(state, seat) === first ? `The ${first.text.toUpperCase()}!` : "nonsense"));
    expect(state.letters.map((l) => l.delivered)).toEqual([true, false, false, false, false]);
    const helpers = first.entries.map((e) => e.seat);
    for (const p of state.players) expect(p.score).toBe(helpers.includes(p.seat) ? RULES.delivered : 0);
  });

  it("500 for a vote for a drawing and 250 for a vote for a mistake, never for your own", () => {
    const state = start(4);
    workThrough(state, (seat, s) => `odd thing ${seat}${s}`);
    until(state, "voteDrawing");
    for (const vote of [0, 1] as const) {
      for (const { seat } of state.players)
        for (const i of choicesFor(state, vote, seat)) {
          const b = state.ballots[vote][i];
          expect(state.letters[b?.letter ?? 0]?.entries[b?.entry ?? 0]?.seat).not.toBe(seat);
        }
      act(
        state,
        Object.fromEntries(state.players.map((p) => [p.seat, [{ type: "choice", id: voteId(state), value: 0 }]])),
      );
      until(state, vote === 0 ? "voteMistake" : "results");
    }
    expect(state.players.reduce((sum, p) => sum + p.score, 0)).toBe(4 * RULES.drawingVote + 4 * RULES.mistakeVote);
    for (const p of state.players)
      expect(p.score).toBe(p.drawingVotes * RULES.drawingVote + p.mistakeVotes * RULES.mistakeVote);
  });

  it("a right guess is no mistake, and neither is no guess", () => {
    const state = start(4);
    const letter = state.letters[0] as State["letters"][number];
    workThrough(state, (seat, s) => (letterOf(state, seat) === letter && s === 1 ? letter.text : "wrong"));
    expect(isMistake(state, letter, 1)).toBe(false);
    expect(isMistake(state, letter, 3)).toBe(true);
    (letter.entries[3] as { text: string }).text = NOTHING;
    expect(isMistake(state, letter, 3)).toBe(false);
  });
});

describe("secrets", () => {
  it("shows a guesser the drawing of their own letter and no words", () => {
    const state = start(4);
    until(state, "guess");
    for (const { seat } of state.players) {
      const layout = game.controls(state, seat, "en");
      expect(layout.kind).toBe("text");
      expect(JSON.stringify(layout)).not.toContain(textBefore(letterOf(state, seat), 0));
    }
  });

  it("refuses rude guesses and keeps rude drafts off the TV", () => {
    const state = start(4);
    until(state, "guess");
    act(state, { 0: [{ type: "text", id: "s1", value: "shit" }] });
    expect(state.players.find((p) => p.seat === 0)).toMatchObject({ done: false, refused: true });
    act(state, { 0: [{ type: "text", id: "s1", value: "shit", draft: true }] });
    const letter = letterOf(state, 0);
    until(state, "draw");
    expect(letter.entries[1]?.text).toBe(NOTHING);
  });
});

it("keeps every phone screen small enough for one message, also with full pages", () => {
  const state = start(8);
  for (let i = 0; i < 400; i++)
    act(state, {
      0: [{ type: "stroke", id: "s0", points: Array.from({ length: 40 }, (_, k) => ((i * 7 + k * 13) % 97) / 97) }],
    });
  until(state, "guess");
  for (const { seat } of state.players)
    expect(JSON.stringify(game.controls(state, seat, "hr")).length).toBeLessThan(MAX_MESSAGE_BYTES - 1000);
});

it("has at least 500 words, and a colour for six pens", () => {
  expect(WORDS.length).toBeGreaterThanOrEqual(500);
  expect(PENS).toHaveLength(6);
});

it("better bots deliver more letters", () => {
  const delivered = (skill: "easy" | "hard") => {
    let sum = 0;
    for (let seed = 0; seed < 12; seed++)
      playMatch(game, {
        setup: setup(4, seed),
        skill,
        eachStep: ({ state }) => {
          if (state.phase === "over") sum += state.letters.filter((l) => l.delivered).length;
        },
      });
    return sum;
  };
  expect(delivered("hard")).toBeGreaterThan(delivered("easy") * 2);
});
