import { createRng, type Input, input, type Lang, type MatchSetup, type Skill, STEP } from "@gamerr/kit";
import { ITEMS, TOPIC_IDS, type Words, wordsOf } from "@gamerr/kit/questions";
import { measureFairness, playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import game from "./index.ts";
import {
  answerId,
  callId,
  create,
  NOBODY,
  type Player,
  type Question,
  result,
  type State,
  stakes,
  step,
  targets,
  UNDECIDED,
} from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";

const nothing = () => {};
const choose = (id: string, value: number): Input => input({ actions: [{ type: "choice", id, value }] });

function until(state: State, done: () => boolean, inputs: Input[] = []): void {
  for (let i = 0; i < 60 / STEP && !done(); i++) step(state, inputs, nothing);
  expect(done()).toBe(true);
}

/** A show in which the first question has just been opened for answers. */
function answering(count: number, options: Partial<MatchSetup> = {}): State {
  const state = create({ ...setup(count), ...options });
  until(state, () => state.phase === "answer");
  return state;
}

const right = (state: State) => (state.question as Question).right;
const wrong = (state: State) => (right(state) + 1) % 4;
const at = (state: State, seat: number) => state.players.find((p) => p.seat === seat) as Player;

/** Everyone answers, then everyone calls. A call is a seat or NOBODY. */
function round(state: State, answers: boolean[], calls: number[]): void {
  step(
    state,
    answers.map((ok) => choose(answerId(state), ok ? right(state) : wrong(state))),
    nothing,
  );
  until(state, () => state.phase === "call" && state.t > RULES.settle);
  step(
    state,
    calls.map((call, seat) => choose(callId(state), call === NOBODY ? 0 : targets(state, seat).indexOf(call) + 1)),
    nothing,
  );
  expect(state.phase).toBe("reveal");
}

describe("points", () => {
  it("come for a right answer, whatever its speed", () => {
    const state = answering(2);
    step(state, [choose(answerId(state), right(state))], nothing);
    for (let i = 0; i < 300; i++) step(state, [], nothing);
    step(state, [input({}), choose(answerId(state), right(state))], nothing);
    until(state, () => state.phase === "reveal");
    const { right: worth } = stakes(state);
    expect(state.players.map((p) => p.score)).toEqual([RULES.start + worth, RULES.start + worth]);
  });

  it("come for a good call, and take nothing from the rival", () => {
    const state = answering(3);
    round(state, [false, false, true], [1, NOBODY, 1]);
    const { good, right: worth } = stakes(state);
    expect(state.players.map((p) => p.score)).toEqual([RULES.start + good, RULES.start, RULES.start + good + worth]);
  });

  it("go to the rival after a bad call", () => {
    const state = answering(3);
    round(state, [true, false, false], [NOBODY, 0, 0]);
    const { bad, right: worth } = stakes(state);
    expect(state.players.map((p) => p.score)).toEqual([
      RULES.start + worth + 2 * bad,
      RULES.start - bad,
      RULES.start - bad,
    ]);
  });

  it("are the same when the seats are the other way round", () => {
    const one = answering(2);
    round(one, [true, false], [1, 0]);
    const two = answering(2);
    round(two, [false, true], [1, 0]);
    expect(one.players.map((p) => p.score)).toEqual(two.players.map((p) => p.score).reverse());
  });

  it("never fall below zero, and nobody receives more than was paid", () => {
    const state = answering(2);
    at(state, 1).score = 20;
    round(state, [true, false], [NOBODY, 0]);
    expect(at(state, 1).score).toBe(0);
    expect(at(state, 0).won.doubts).toBe(20);
  });

  it("count double in the last question", () => {
    const state = answering(2);
    const single = stakes(state);
    state.round = 1;
    expect(stakes(state)).toEqual({ right: single.right * 2, good: single.good * 2, bad: single.bad * 2 });
  });
});

describe("answers and calls", () => {
  it("count once, and only for the question on the board", () => {
    const state = answering(2);
    step(state, [choose("answer-99", 0)], nothing);
    step(state, [choose(answerId(state), 9)], nothing);
    expect(at(state, 0).answer).toBeNull();
    step(state, [choose(answerId(state), 2)], nothing);
    step(state, [choose(answerId(state), 1)], nothing);
    expect(at(state, 0).answer).toBe(2);
  });

  it("do not let a double tap make a call", () => {
    const state = answering(2);
    step(state, [choose(answerId(state), 2)], nothing);
    step(state, [choose(callId(state), 1)], nothing);
    expect(at(state, 0).call).toBe(UNDECIDED);
  });

  it("do not let a double tap of the last player make a call either", () => {
    const state = answering(2);
    for (let i = 0; i < 60; i++) step(state, [choose(answerId(state), 0)], nothing);
    step(state, [input({}), choose(answerId(state), 2)], nothing);
    expect(state.phase).toBe("call");
    expect(game.controls(state, 1, "en")).toMatchObject({ id: answerId(state), picked: 2 });
    step(state, [input({}), choose(callId(state), 1)], nothing);
    expect(at(state, 1).call).toBe(UNDECIDED);
  });

  it("let a player without an answer still make a call", () => {
    const state = answering(2);
    until(state, () => state.phase === "call" && state.t > RULES.settle);
    step(state, [choose(callId(state), 1), choose(callId(state), 0)], nothing);
    expect(state.phase).toBe("reveal");
    expect(at(state, 0).won.call).toBe(stakes(state).good);
  });

  it("stay secret until the TV shows them", () => {
    const state = answering(3);
    const id = answerId(state);
    const before = JSON.stringify(game.controls(state, 1, "en"));
    step(state, [choose(id, right(state))], nothing);
    expect(JSON.stringify(game.controls(state, 1, "en"))).toBe(before);
    expect(before).not.toContain('"right"');
    // The phone of a bad guesser must not give the answer away before the board does.
    round(answeringAgain(state), [false, false, false], [NOBODY, NOBODY, NOBODY]);
    expect(JSON.stringify(game.controls(state, 0, "en"))).not.toContain(state.question?.options[right(state)]);
  });

  const answeringAgain = (state: State): State => {
    for (const p of state.players) p.answer = null;
    return state;
  };
});

describe("a tie", () => {
  function duel(count: number): State {
    const state = answering(count, { length: "quick" });
    state.round = 1;
    state.index = 0;
    round(
      state,
      state.players.map(() => false),
      state.players.map(() => NOBODY),
    );
    for (const p of state.players) p.score = p.seat < 2 ? 500 : 100;
    until(state, () => state.duel.length > 0 && state.phase === "answer");
    return state;
  }

  it.each([0, 1])("is won by seat %i when that seat is right first", (first) => {
    const state = duel(3);
    expect(state.duel).toEqual([0, 1]);
    const other = 1 - first;
    const inputs: Input[] = [];
    inputs[first] = choose(answerId(state), right(state));
    step(state, inputs, nothing);
    const late: Input[] = [];
    late[other] = choose(answerId(state), right(state));
    step(state, late, nothing);
    until(state, () => state.phase === "over");
    expect(result(state)?.[0]?.seat).toBe(first);
  });

  it("does not let the others answer, but lets them back a favourite", () => {
    const state = duel(3);
    step(state, [input({}), input({}), choose(answerId(state), right(state))], nothing);
    expect(state.phase).toBe("answer");
    step(state, [input({}), input({}), choose(callId(state), 1)], nothing);
    expect(at(state, 2).call).toBe(0);
  });

  it("ends by lot when nobody ever knows", () => {
    const state = duel(2);
    until(state, () => state.phase === "over" || state.duels === RULES.duelsAtMost);
    for (let i = 0; i < 40 / STEP; i++) step(state, [], nothing);
    expect(state.phase).toBe("over");
    expect(state.duels).toBe(RULES.duelsAtMost);
  });
});

describe("languages", () => {
  const options = (state: State, lang: Lang) => {
    const layout = game.controls(state, 0, lang);
    return layout.kind === "choices" ? layout.options.map((o) => (typeof o === "string" ? o : o.text)) : [];
  };

  it.each([
    ["en", "hr"],
    ["hr", "en"],
    ["cs", "en"],
    ["cs", "hr"],
    ["en", "cs"],
    ["hr", "cs"],
  ] as const)("show the same answers at the same places on a TV in %s and a phone in %s", (tv, phone) => {
    for (let seed = 1; seed <= 30; seed++) {
      const state = answering(2, { seed, lang: tv });
      const { id, text, options: onTv } = state.question as Question;
      for (const [lang, shown] of [
        [tv, onTv],
        [tv, options(state, tv)],
        [phone, options(state, phone)],
      ] as const) {
        const words = wordsOf(id, lang) as Words;
        expect(shown[right(state)]).toBe(words.right);
        expect([...shown].sort()).toEqual([words.right, ...words.wrong].sort());
      }
      // The wrong answers keep their places too.
      const place = (lang: Lang, shown: readonly string[]) =>
        shown.map((option) => (wordsOf(id, lang) as Words).wrong.indexOf(option));
      expect(place(phone, options(state, phone))).toEqual(place(tv, onTv));
      expect(text).toBe(wordsOf(id, tv)?.text);
    }
  });

  it("fall back to the TV when a question has no translation", () => {
    const state = answering(2);
    (state.question as Question).id = "not-translated";
    expect(options(state, "hr")).toEqual(state.question?.options);
  });

  it.each(["hr", "cs"] as const)("play a whole match in %s", (lang) => {
    let shown: string[] = [];
    const { result } = playMatch(game, {
      setup: { ...setup(4, 5, "full"), lang },
      eachStep: ({ state }) => {
        shown = state.shown;
        if (state.question) expect(state.question.text).toBe(wordsOf(state.question.id, lang)?.text);
      },
    });
    expect(result).not.toBeNull();
    expect(shown.length).toBeGreaterThanOrEqual(13);
  });

  it("tell players with the same name apart in the reader's language", () => {
    const seats = [0, 1].map((id) => ({ id, name: "Ana", bot: false }));
    const state = answering(2, { seats });
    step(state, [choose(answerId(state), 0)], nothing);
    for (let i = 0; i <= RULES.settle / STEP; i++) step(state, [], nothing);
    expect(options(state, "en")).toEqual(["Nobody", "Ana (Blue)"]);
    expect(options(state, "hr")).toEqual(["Nitko", "Ana (Plava)"]);
  });
});

describe("the show", () => {
  it("lets a player in last place pick the topic, and keeps to it", () => {
    const state = create(setup(4, 3, "full"));
    until(state, () => state.phase === "reveal");
    state.round = 0;
    state.index = 3;
    state.players.forEach((p, i) => {
      p.score = i === 2 ? 50 : 300;
    });
    until(state, () => state.phase === "pick");
    expect(state.picker).toBe(2);
    const topic = state.offer[1];
    step(state, [input({}), input({}), choose("pick-1", 1)], nothing);
    until(state, () => state.phase === "answer");
    expect(state.question?.topic).toBe(topic);
  });

  it.each(TOPIC_IDS)("asks only about %s when the host chose it, and nobody picks topics", (topic) => {
    const asked = new Set<string>();
    const { result } = playMatch(game, {
      setup: { ...setup(4, 9, "full"), options: { topic } },
      eachStep: ({ state }) => {
        expect(state.phase).not.toBe("pick");
        if (state.question) asked.add(state.question.topic);
      },
    });
    expect(result).not.toBeNull();
    expect([...asked]).toEqual([topic]);
  });

  it.each(TOPIC_IDS)("has a full Czech match for %s", (topic) => {
    const { result } = playMatch(game, {
      setup: { ...setup(4, 9, "full"), lang: "cs", options: { topic } },
      eachStep: ({ state }) => {
        if (!state.question) return;
        expect(state.question.topic).toBe(topic);
        expect(state.question.text).toBe(wordsOf(state.question.id, "cs")?.text);
      },
    });
    expect(result).not.toBeNull();
  });

  it("asks nothing twice, also not in the next matches", () => {
    let seen: string[] = [];
    for (let n = 0; n < 8; n++) {
      let shown: string[] = [];
      playMatch(game, {
        setup: { ...setup(4, 50 + n, "full"), seen },
        eachStep: (match) => {
          shown = match.state.shown;
        },
      });
      expect(new Set(shown).size).toBe(shown.length);
      expect(shown.filter((id) => seen.includes(id))).toEqual([]);
      seen = [...seen, ...shown];
    }
  });

  it("takes turns between single questions and series, and uses a series once", () => {
    for (let seed = 1; seed <= 10; seed++) {
      let shown: string[] = [];
      playMatch(game, {
        setup: setup(4, seed, "full"),
        eachStep: ({ state }) => {
          shown = state.shown;
        },
      });
      const series = shown.map((id) => ITEMS.find((item) => item.id === id)?.series);
      const used = series.filter((name) => name !== undefined);
      expect(new Set(used).size).toBe(used.length);
      expect(series.slice(1).every((name, i) => !name !== !series[i])).toBe(true);
    }
  });

  it("starts again with the oldest questions when all have been seen", () => {
    const seen = ITEMS.map((i) => i.id);
    const state = create({ ...setup(2), seen });
    expect(ITEMS[state.deck.places[0] as number]?.id).toBe(seen[0]);
  });

  it("is won more often by those who know more, but not always", () => {
    let wins = 0;
    const matches = 200;
    for (let seed = 0; seed < matches; seed++) {
      const all = setup(4, seed, "full");
      const skilled = seed % 4;
      const rng = createRng(seed);
      const { result } = playMatch(game, {
        setup: { ...all, seats: all.seats.map((s) => ({ ...s, bot: s.id !== skilled })) },
        skill: "easy",
        human: (match, seat) => game.bot(match.state, seat, "hard" as Skill, rng),
      });
      if (result?.[0]?.seat === skilled) wins++;
    }
    expect(wins / matches).toBeGreaterThan(0.45);
    expect(wins / matches).toBeLessThan(0.85);
  });

  it("lasts three to eight minutes", () => {
    const { seconds } = measureFairness(game, 4, 100, "full");
    expect(seconds.median).toBeGreaterThan(180);
    expect(seconds.median).toBeLessThan(480);
  });
});
