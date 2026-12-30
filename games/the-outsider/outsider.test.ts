import { type Action, type Input, inLang, input, MAX_MESSAGE_BYTES, STEP } from "@gamerr/kit";
import { setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import game from "./index.ts";
import {
  accused,
  create,
  drawer,
  lineId,
  others,
  outsider,
  type Phase,
  playerAt,
  result,
  type State,
  step,
  suspectId,
  turns,
  voteId,
  word,
} from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";
import { CATEGORIES, isWord, pickWords, WORDS, wordOf } from "./sim/words.ts";

const start = (count = 5, seed = 3, length: "quick" | "full" = "full"): State => create(setup(count, seed, length));

function act(state: State, actions: Record<number, Action[]> = {}): void {
  const inputs: Input[] = [];
  for (const [seat, list] of Object.entries(actions)) inputs[Number(seat)] = input({ actions: list });
  step(state, inputs, () => {});
}

function until(state: State, phase: Phase, seconds = 900): void {
  for (let i = 0; i < seconds / STEP && state.phase !== phase; i++) act(state);
  expect(state.phase).toBe(phase);
}

const line = (state: State, points = [0.1, 0.1, 0.5, 0.5]): Action[] => [
  { type: "stroke", id: lineId(state), points },
  { type: "card", id: lineId(state), card: "" },
];

/** Everybody votes for who `whom` says. */
function vote(state: State, whom: (seat: number) => number): void {
  until(state, "vote");
  act(
    state,
    Object.fromEntries(
      state.players.map(({ seat }) => [
        seat,
        [
          {
            type: "choice",
            id: voteId(state),
            value: others(state, seat).findIndex((p) => p.seat === whom(seat)),
          } as Action,
        ],
      ]),
    ),
  );
  until(state, "count");
}

/** All vote for the outsider, who votes for somebody else. */
const catchOut = (state: State) => {
  const hidden = outsider(state);
  const other = others(state, hidden)[0]?.seat as number;
  vote(state, (seat) => (seat === hidden ? other : hidden));
};

describe("the secret", () => {
  it.each(["en", "hr"] as const)("never reaches the outsider's phone before the reveal, in %s", (lang) => {
    for (let seed = 0; seed < 12; seed++) {
      const state = start(5, seed, "quick");
      // The word may be part of the category or of a text, so look for it as a whole answer.
      const name = inLang(wordOf(word(state)).names, lang)[0] as string;
      const leaks = (seat: number) => JSON.stringify(game.controls(state, seat, lang)).includes(name);
      const hidden = outsider(state);
      catchOutWatching(state, () => expect(leaks(hidden), `${name} in ${state.phase}`).toBe(false));
      expect(leaks(hidden)).toBe(true);
    }
  });

  function catchOutWatching(state: State, look: () => void): void {
    const hidden = outsider(state);
    while (state.phase !== "reveal") {
      look();
      const doing: Record<number, Action[]> = {};
      if (state.phase === "draw") doing[drawer(state) as number] = line(state);
      if (state.phase === "vote")
        for (const { seat } of state.players)
          doing[seat] = [
            {
              type: "choice",
              id: voteId(state),
              value: seat === hidden ? 0 : others(state, seat).findIndex((p) => p.seat === hidden),
            },
          ];
      act(state, doing);
    }
  }

  it("is on every other phone, with the same screen", () => {
    const state = start();
    const name = wordOf(word(state)).names.en[0] as string;
    for (const phase of ["secret", "draw", "talk"] as const) {
      until(state, phase);
      const kinds = new Map<string, Set<string>>();
      for (const { seat } of state.players) {
        const layout = game.controls(state, seat, "en");
        if (seat !== outsider(state)) expect(JSON.stringify(layout)).toContain(name);
        if (seat === drawer(state)) continue;
        kinds.set(phase, (kinds.get(phase) ?? new Set()).add(Object.keys(layout).sort().join()));
      }
      expect(kinds.get(phase)?.size).toBe(1);
    }
  });

  it("makes everybody the outsider once before anybody is it twice", () => {
    for (let seed = 0; seed < 10; seed++) expect(new Set(start(5, seed).outsiders).size).toBe(5);
    const long = create({ ...setup(4, 1, "full"), options: { rounds: "7" } });
    expect(new Set(long.outsiders.slice(0, 4)).size).toBe(4);
  });
});

describe("drawing", () => {
  it("takes one line, and only from the player whose turn it is", () => {
    const state = start();
    until(state, "draw");
    const seat = drawer(state) as number;
    const id = lineId(state);
    const other = others(state, seat)[0]?.seat as number;
    act(state, { [other]: [{ type: "stroke", id, points: [0, 0, 1, 1] }] });
    expect(state.page.strokes).toHaveLength(0);
    act(state, { [seat]: [{ type: "stroke", id, points: [0, 0, 0.5, 0.5] }] });
    act(state, { [seat]: [{ type: "stroke", id, points: [0.5, 0.5, 1, 1] }] });
    act(state, { [seat]: [{ type: "stroke", id, points: [0, 1, 1, 0] }] });
    expect(state.page.strokes).toEqual([[0, 0, 0.5, 0.5, 1, 1]]);
    expect(state.page.colors).toEqual([seat]);
    act(state, { [seat]: [{ type: "card", id, card: "" }] });
    expect(state.resting).toBe(true);
    for (let i = 0; i < (RULES.rest + 0.1) / STEP; i++) act(state);
    expect(state.turn).toBe(1);
    act(state, { [seat]: [{ type: "stroke", id, points: [0, 0, 1, 1] }] });
    expect(state.page.strokes).toHaveLength(1);
  });

  it("skips a turn without a line, and everybody has the same number of turns", () => {
    const state = start(4);
    const drew = [0, 0, 0, 0];
    let turn = -1;
    for (; state.phase !== "talk"; act(state)) {
      const seat = drawer(state);
      if (seat === null || state.turn === turn) continue;
      turn = state.turn;
      drew[seat] = (drew[seat] as number) + 1;
    }
    expect(state.page.strokes).toHaveLength(0);
    expect(drew).toEqual([2, 2, 2, 2]);
  });

  it("draws one lap in a large group", () => {
    expect(turns(start(6))).toBe(12);
    expect(turns(start(7))).toBe(7);
    expect(turns(start(6, 3, "quick"))).toBe(6);
  });

  it("fits into one message to a phone, also with the longest lines", () => {
    const state = start(6);
    while (state.phase !== "talk") {
      const points = Array.from({ length: 40 }, (_, k) => ((state.page.pieces * 7 + k * 13) % 97) / 97);
      const last = state.page.strokes.at(-1);
      if (state.page.strokes.length > state.before && last)
        points.splice(0, 2, last.at(-2) as number, last.at(-1) as number);
      act(
        state,
        state.phase === "draw" ? { [drawer(state) as number]: [{ type: "stroke", id: lineId(state), points }] } : {},
      );
      if (state.phase === "draw")
        expect(JSON.stringify(game.controls(state, drawer(state) as number, "hr")).length).toBeLessThan(
          MAX_MESSAGE_BYTES - 1000,
        );
    }
    expect(state.page.strokes).toHaveLength(12);
  });
});

describe("votes and points", () => {
  const points = (state: State) => {
    const hidden = outsider(state);
    return [playerAt(state, hidden)?.score, others(state, hidden).map((p) => p.score)];
  };

  it("3 for an outsider who does not have the most votes", () => {
    const state = start();
    const [a, b] = others(state, outsider(state)).map((p) => p.seat) as [number, number];
    vote(state, (seat) => (seat === a ? b : a));
    until(state, "reveal");
    expect(points(state)).toEqual([RULES.outsider, [0, 0, 0, 0]]);
  });

  it("3 for the outsider in a tie, and in a round without votes", () => {
    const state = start(4);
    const hidden = outsider(state);
    const [a, b] = others(state, hidden).map((p) => p.seat) as [number, number];
    vote(state, (seat) => (seat === a || seat === b ? hidden : a));
    expect(accused(state)).toBeNull();
    until(state, "reveal");
    expect(points(state)).toEqual([RULES.outsider, [0, 0, 0]]);
    const silent = start(4);
    until(silent, "reveal");
    expect(points(silent)).toEqual([RULES.outsider, [0, 0, 0]]);
  });

  it("1 for everybody else when the outsider is caught and does not know the word", () => {
    const state = start();
    catchOut(state);
    until(state, "guess");
    until(state, "reveal");
    expect(points(state)).toEqual([0, [1, 1, 1, 1]]);
  });

  it("3 for a caught outsider who names the word, also with a draft when time is up", () => {
    for (const draft of [false, true]) {
      const state = start();
      const hidden = outsider(state);
      catchOut(state);
      until(state, "guess");
      const value = (inLang(wordOf(word(state)).names, "hr")[0] as string).toUpperCase();
      act(state, { [hidden]: [{ type: "text", id: "g0", value, ...(draft ? { draft: true as const } : {}) }] });
      until(state, "reveal");
      expect(points(state)).toEqual([RULES.outsider, [0, 0, 0, 0]]);
    }
  });

  it("takes the suspicion as the vote when nobody taps in time", () => {
    const state = start();
    const hidden = outsider(state);
    until(state, "talk");
    act(
      state,
      Object.fromEntries(
        others(state, hidden).map((p) => [
          p.seat,
          [{ type: "card", id: suspectId(state), card: `${hidden}` } as Action],
        ]),
      ),
    );
    until(state, "count");
    expect(state.caught).toBe(true);
  });

  it("ends the talk when everybody is ready", () => {
    const state = start();
    until(state, "talk");
    const ready = (seats: number[]) =>
      act(
        state,
        Object.fromEntries(seats.map((s) => [s, [{ type: "card", id: suspectId(state), card: "" } as Action]])),
      );
    const seats = state.players.map((p) => p.seat);
    ready(seats.slice(0, 3));
    expect(state.clock).toBeLessThanOrEqual(RULES.talkEnds);
    ready(seats.slice(3));
    expect(state.phase).toBe("vote");
  });

  it("breaks a tie at the end by right votes", () => {
    const state = start(4);
    const [a, b] = others(state, outsider(state)).map((p) => p.seat) as [number, number];
    vote(state, (seat) => (seat === b ? outsider(state) : seat === a ? b : a));
    until(state, "over", 2000);
    for (const p of state.players) p.score = 3;
    expect(result(state)?.[0]?.seat).toBe(b);
  });
});

describe("words", () => {
  it("are at least 300, each different within its category and short, in both languages", () => {
    expect(WORDS.length).toBeGreaterThanOrEqual(300);
    expect(new Set(WORDS.map((w) => w.id)).size).toBe(WORDS.length);
    for (const lang of ["en", "hr"] as const)
      for (const category of CATEGORIES.keys()) {
        const names = WORDS.filter((w) => w.category === category).map((w) => inLang(w.names, lang)[0] as string);
        expect(names.length).toBeGreaterThanOrEqual(12);
        expect(new Set(names).size).toBe(names.length);
        for (const name of names) expect(name.length, name).toBeLessThanOrEqual(24);
      }
  });

  it("come from different categories, new ones first", () => {
    const picked = pickWords({ s: 1 }, 7, [], false).map((id) => wordOf(id).category);
    expect(new Set(picked).size).toBe(7);
    const fresh = WORDS.slice(0, 2).map((w) => w.id);
    const seen = WORDS.slice(2).map((w) => w.id);
    expect(fresh).toContain(pickWords({ s: 1 }, 1, seen, false)[0]);
  });

  it("forgive accents, articles and one wrong letter, but not another word", () => {
    const id = WORDS.find((w) => w.names.en[0] === "umbrella")?.id as string;
    expect(isWord("The Umbrela!", id)).toBe(true);
    expect(isWord("kišobran", id)).toBe(true);
    expect(isWord("kisobran", id)).toBe(true);
    expect(isWord("parasol", id)).toBe(false);
    for (const w of WORDS)
      for (const other of WORDS)
        if (w !== other && w.category === other.category)
          expect(isWord(other.names.en[0] as string, w.id), `${other.id} for ${w.id}`).toBe(false);
  });
});
