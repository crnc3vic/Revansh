import { createRng, type GameEvent, type Input, input, NO_INPUT, plainText, rand, randInt, STEP } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import game from "./index.ts";
import { FACTS, factOf, factsIn, pickFacts } from "./sim/facts.ts";
import {
  type Card,
  choicesFor,
  create,
  factNow,
  type Player,
  pointId,
  result,
  type State,
  shown,
  step,
  suspectsFor,
  voteId,
  writeId,
} from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";
import { isTruth, tidy } from "./sim/text.ts";
import type { Text } from "./text/en.ts";
import { texts } from "./text/index.ts";

const CROATIAN = factsIn("hr");

const people = (count: number, seed = 1, length: "quick" | "full" = "full") => {
  const all = setup(count, seed, length);
  return { ...all, seats: all.seats.map((s) => ({ ...s, bot: false })) };
};

/** A match of people that stands at the start of Write. */
function writing(count = 4, options = {}): State {
  const state = create({ ...people(count), ...options });
  run(state, "write");
  return state;
}

/** Lets time pass until a part begins. */
function run(state: State, phase: State["phase"]): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < 60 * 200 && state.phase !== phase; i++) step(state, [], (e) => events.push(e));
  expect(state.phase).toBe(phase);
  return events;
}

const wait = (state: State, seconds: number) => {
  for (let i = 0; i < Math.round(seconds / STEP); i++) step(state, [], () => {});
};
const at = (state: State, seat: number) => state.players.find((p) => p.seat === seat) as Player;
const say = (state: State, seat: number, value: string, draft = false) =>
  one(state, seat, { type: "text", id: writeId(state, at(state, seat)), value, ...(draft ? { draft: true } : {}) });
const one = (state: State, seat: number, action: Input["actions"][number]) => {
  const inputs: Input[] = [];
  inputs[seat] = input({ actions: [action] });
  step(state, inputs, () => {});
};

/** Puts a match at the start of Vote with these answers. Card 0 is the truth. */
function voting(authors: number[][], count = 4): State {
  const state = writing(count);
  state.players.forEach((p, i) => {
    p.lie = `LIE ${i}`;
  });
  run(state, "vote");
  state.cards = [
    { text: "TRUTH", truth: true, authors: [] },
    ...authors.map((a, i): Card => ({ text: `LIE ${i}`, truth: false, authors: a })),
  ];
  return state;
}
const vote = (state: State, seat: number, card: number) =>
  one(state, seat, { type: "choice", id: voteId(state), value: choicesFor(state, seat).indexOf(card) });
const point = (state: State, seat: number, who: number) =>
  one(state, seat, { type: "choice", id: pointId(state), value: suspectsFor(state, seat).indexOf(who) });
const scores = (state: State) => state.players.map((p) => p.score);

describe("writing", () => {
  it("refuses the truth and its near misses, and keeps the lie from before", () => {
    const state = writing();
    say(state, 0, "a green moustache");
    expect(at(state, 0).lie).toBe("GREEN MOUSTACHE");
    say(state, 0, factNow(state).right);
    expect(at(state, 0)).toMatchObject({ refused: "true", lie: "GREEN MOUSTACHE" });
    expect(JSON.stringify(game.controls(state, 0, "en"))).toContain("Too close");
    for (const seat of [1, 2, 3]) expect(JSON.stringify(game.controls(state, seat, "en"))).not.toContain("Too close");
  });

  it("stops rude words only while the filter is on", () => {
    const strict = writing();
    say(strict, 0, "shit");
    expect(at(strict, 0)).toMatchObject({ refused: "rude", lie: null });
    const loose = writing(4, { filter: false });
    say(loose, 0, "shit");
    expect(at(loose, 0)).toMatchObject({ refused: null, lie: "SHIT" });
  });

  it("ignores an answer to an old question", () => {
    const state = writing();
    one(state, 0, { type: "text", id: "w9-0", value: "late" });
    expect(at(state, 0).lie).toBeNull();
  });

  it("limits how often one player can try", () => {
    const state = writing();
    for (let i = 0; i < 20; i++) say(state, 0, `try number ${i}`);
    expect(at(state, 0).lie).toBe(`TRY NUMBER ${RULES.sends - 1}`);
    expect(game.controls(state, 0, "en").kind).toBe("wait");
  });

  it("uses what was typed when the clock ends, unless it is rude or true", () => {
    const state = writing();
    say(state, 0, "a paper hat", true);
    say(state, 1, "fuck", true);
    say(state, 2, factNow(state).right, true);
    run(state, "vote");
    expect(at(state, 0)).toMatchObject({ lie: "PAPER HAT", borrowed: false });
    for (const seat of [1, 2, 3]) expect(at(state, seat).lie).toBeNull();
    expect(state.cards).toHaveLength(RULES.answers);
    expect(state.cards.filter((c) => c.truth)).toHaveLength(1);
  });

  it("still takes a lie that arrives just after zero", () => {
    const state = writing();
    wait(state, RULES.write + RULES.grace / 2);
    expect(state.clock).toBeLessThan(0);
    say(state, 3, "just in time");
    run(state, "vote");
    expect(at(state, 3)).toMatchObject({ lie: "JUST IN TIME", borrowed: false });
  });

  it("puts the same lie by two players on one card that belongs to both", () => {
    const state = writing();
    say(state, 0, "Čačak!");
    say(state, 2, "cacak");
    run(state, "vote");
    const card = state.cards.findIndex((c) => c.authors.includes(0));
    expect(state.cards[card]?.authors).toEqual([0, 2]);
    for (const seat of [0, 2]) expect(choicesFor(state, seat)).not.toContain(card);
  });

  it("survives all players with the same lie", () => {
    const state = writing(3);
    for (const seat of [0, 1, 2]) say(state, seat, "same thing");
    run(state, "vote");
    expect(state.cards).toHaveLength(RULES.answers);
    for (const seat of [0, 1, 2]) vote(state, seat, choicesFor(state, seat)[0] as number);
    run(state, "scores");
  });

  it("lends a lie that nobody else has, once", () => {
    const state = writing();
    const lend = (seat: number) => one(state, seat, { type: "card", id: writeId(state, at(state, seat)), card: "" });
    expect(game.controls(state, 0, "en")).toHaveProperty("button", "Lie for me");
    for (const seat of [0, 1, 2, 3]) lend(seat);
    expect(new Set(state.players.map((p) => p.lie)).size).toBe(4);
    for (const p of state.players) expect(p).toMatchObject({ borrowed: true, borrows: 1 });
    const lent = at(state, 0).lie;
    expect(game.controls(state, 0, "en")).not.toHaveProperty("button");
    lend(0);
    expect(at(state, 0).lie).toBe(lent);
    say(state, 0, "my own words");
    expect(at(state, 0)).toMatchObject({ lie: "MY OWN WORDS", borrowed: false });
  });
});

describe("clocks", () => {
  it("does not keep fast writers waiting for more than 20 seconds", () => {
    const state = writing();
    for (const seat of [0, 1, 2]) say(state, seat, `lie of ${seat}`);
    expect(state.clock).toBeLessThanOrEqual(RULES.lastWriter);
  });

  it("does not hurry a person who plays only with bots", () => {
    const all = setup(4, 1, "full");
    const state = create({ ...all, seats: all.seats.map((s) => ({ ...s, bot: s.id > 0 })) });
    run(state, "write");
    for (const seat of [1, 2, 3]) say(state, seat, `lie of ${seat}`);
    expect(state.clock).toBeGreaterThan(RULES.lastWriter);
  });

  it("counts a vote just after zero, and none after the end", () => {
    const state = voting([[0], [1], [2], [3]]);
    wait(state, RULES.vote + RULES.grace / 2);
    vote(state, 1, 0);
    run(state, "truth");
    vote(state, 2, 0);
    expect(at(state, 2).vote).toBeNull();
    run(state, "scores");
    expect(at(state, 1).score).toBe(RULES.truth);
  });

  it("counts a finger just after zero", () => {
    const state = voting([[0], [1], [2], [3]]);
    state.pointing = true;
    vote(state, 1, 1);
    run(state, "point");
    wait(state, RULES.point + RULES.grace / 2);
    const [writer] = (state.cards[state.big] as Card).authors as [number];
    const other = (writer + 1) % 4;
    point(state, other, writer);
    run(state, "scores");
    expect(at(state, other).score).toBe(RULES.spotted);
  });
});

describe("points", () => {
  it("follows the example of the rules: a truth and two believers are 2000 points", () => {
    const state = voting([[0], [1], [2]], 3);
    vote(state, 0, 0);
    vote(state, 1, 1);
    vote(state, 2, 1);
    run(state, "scores");
    expect(scores(state)).toEqual([2000, 0, 0]);
  });

  it("pays every writer of a lie in full, and less for a lie from the game", () => {
    const state = voting([[0, 1], [2], [3]]);
    at(state, 1).borrowed = true;
    vote(state, 2, 1);
    vote(state, 3, 1);
    run(state, "scores");
    expect(scores(state)).toEqual([2 * RULES.believed, 2 * RULES.borrowed, 0, 0]);
  });

  it("shows believed lies only, fewest believers first, and the truth last", () => {
    const state = voting([[0], [1], [2], [3], [4]], 5);
    vote(state, 0, 3);
    vote(state, 1, 3);
    vote(state, 2, 4);
    vote(state, 3, 0);
    run(state, "lie");
    expect(state.order).toEqual([4, 3]);
    expect(at(state, 3).score).toBe(0);
    run(state, "truth");
    expect(scores(state)).toEqual([0, 0, 2 * RULES.believed, RULES.believed, 0]);
  });

  it("pays fingers when players point: for the right one, and to the writer for the wrong ones", () => {
    const state = voting([[0], [1], [2], [3]]);
    state.pointing = true;
    vote(state, 1, 1);
    vote(state, 2, 1);
    vote(state, 3, 2);
    run(state, "point");
    expect(state.big).toBe(1);
    point(state, 0, 2);
    point(state, 1, 0);
    point(state, 2, 1);
    point(state, 3, 2);
    run(state, "scores");
    expect(scores(state)).toEqual([2 * RULES.believed + 2 * RULES.escaped, RULES.believed + RULES.spotted, 0, 0]);
  });

  it("pays nobody for a lie of the game", () => {
    const state = voting([[0], [1], [2], [3], []]);
    for (const seat of [0, 1, 2, 3]) vote(state, seat, 5);
    run(state, "scores");
    expect(scores(state)).toEqual([0, 0, 0, 0]);
  });

  it("counts the last question double", () => {
    const state = voting([[0], [1], [2], [3]]);
    state.round = state.rounds - 1;
    vote(state, 0, 0);
    run(state, "scores");
    expect(at(state, 0).score).toBe(RULES.truth * RULES.lastCounts);
  });
});

describe("secrets", () => {
  it("never tells a phone the truth or the writers before it is time", () => {
    const state = writing(5);
    for (const p of state.players) say(state, p.seat, `secret of ${p.seat}`);
    for (const { seat } of state.players)
      for (const other of state.players)
        if (other.seat !== seat)
          expect(JSON.stringify(game.controls(state, seat, "en"))).not.toContain(`SECRET OF ${other.seat}`);
    run(state, "vote");
    const [first] = state.players as [Player];
    const layout = game.controls(state, first.seat, "en");
    expect(JSON.stringify(layout)).not.toContain(first.lie);
    expect(Object.keys(layout).sort()).toEqual(["id", "kind", "look", "options", "title"]);
  });

  it("keeps results off the phones until the TV shows them", () => {
    const state = voting([[0], [1], [2], [3]]);
    for (const seat of [1, 2, 3]) vote(state, seat, seat === 1 ? 0 : 1);
    for (const [phase, seat] of [
      ["lie", 0],
      ["truth", 1],
    ] as const) {
      run(state, phase);
      for (const { seat } of state.players)
        expect(game.controls(state, seat, "en")).toEqual({ kind: "wait", title: "Look at the TV" });
      wait(state, 2);
      expect(JSON.stringify(game.controls(state, seat, "en"))).toContain("points");
    }
  });

  it("gives the writer the same screen as everybody else, except for the title", () => {
    const state = voting([[0], [1], [2], [3]]);
    state.pointing = true;
    vote(state, 1, 1);
    run(state, "point");
    const strip = (seat: number) => {
      const { title, options, ...rest } = game.controls(state, seat, "en") as { title: string; options: string[] };
      return { ...rest, count: options.length, long: title.length > 15 };
    };
    expect(strip(0)).toEqual(strip(1));
  });
});

describe("a tie at the top", () => {
  function tied(seats: number[]): State {
    const state = writing();
    state.round = state.rounds - 1;
    state.phase = "scores";
    state.clock = 0;
    for (const seat of seats) at(state, seat).score = 7;
    run(state, "duel");
    wait(state, RULES.duelRead);
    return state;
  }
  const tap = (state: State, taps: [number, boolean][]) => {
    const inputs: Input[] = [];
    for (const [seat, right] of taps)
      inputs[seat] = input({
        actions: [
          {
            type: "choice",
            id: `d${state.duel.count}`,
            value: state.cards.findIndex((c) => c.truth === right),
          },
        ],
      });
    step(state, inputs, () => {});
  };

  it("goes to the first right tap, and only tied players take part", () => {
    const state = tied([1, 2]);
    tap(state, [[0, true]]);
    expect(state.phase).toBe("duel");
    tap(state, [[1, false]]);
    tap(state, [[1, true]]);
    tap(state, [[2, true]]);
    run(state, "over");
    expect(result(state)?.[0]?.seat).toBe(2);
  });

  it("does not prefer a seat when two taps arrive in the same step", () => {
    for (const lots of [
      [1, 2],
      [2, 1],
    ]) {
      const state = tied([1, 2]);
      [at(state, 1).lot, at(state, 2).lot] = lots as [number, number];
      tap(state, [
        [1, true],
        [2, true],
      ]);
      run(state, "over");
      expect(result(state)?.[0]?.seat).toBe(lots[0] === 2 ? 1 : 2);
    }
  });

  it("plays one more fact when all are wrong, then ends", () => {
    const state = tied([0, 3]);
    tap(state, [
      [0, false],
      [3, false],
    ]);
    run(state, "duelEnd");
    run(state, "duel");
    expect(state.duel).toMatchObject({ count: 2, out: [] });
    run(state, "over");
    expect(result(state)?.filter((r) => r.place === 1)).toHaveLength(1);
    expect(new Set(shown(state)).size).toBe(state.rounds + 2);
  });
});

/** One player who is `better` times as good at everything as the others. */
function sharp(better: number, count: number, matches: number, length: "quick" | "full" = "full"): number {
  let won = 0;
  for (let seed = 1; seed <= matches; seed++) {
    const rng = createRng(seed * 77);
    const ace = seed % count;
    const { result: end } = playMatch(game, {
      setup: people(count, seed, length),
      human: ({ state }, seat) => {
        const me = at(state, seat);
        const good = seat === ace ? better : 1;
        if (state.age < 1 + rand(rng) * 2) return NO_INPUT;
        const pick = (id: string, value: number) => input({ actions: [{ type: "choice", id, value }] });
        if (state.phase === "write" && !me.lie)
          return input({ actions: [{ type: "text", id: writeId(state, me), value: `idea ${seat} of ${seed}` }] });
        if (state.phase === "vote" && me.vote === null) {
          const choices = choicesFor(state, seat);
          // Weights: how true each answer sounds to this player. The ace's lies sound better.
          const weights = choices.map((i) => {
            const card = state.cards[i] as Card;
            return card.truth ? 1.5 * good : card.authors.includes(ace) ? better : 1;
          });
          const ball = rand(rng) * weights.reduce((a, b) => a + b, 0);
          const value = weights.findIndex((_, i) => ball < weights.slice(0, i + 1).reduce((a, b) => a + b, 0));
          return pick(voteId(state), value);
        }
        if (state.phase === "point" && me.point === null) {
          const suspects = suspectsFor(state, seat);
          const writer = suspects.findIndex((s) => state.cards[state.big]?.authors.includes(s));
          const chance = good / suspects.length;
          return pick(pointId(state), writer >= 0 && rand(rng) < chance ? writer : randInt(rng, suspects.length));
        }
        if (state.phase === "duel") return pick(`d${state.duel.count}`, randInt(rng, 4));
        return NO_INPUT;
      },
    });
    if (end?.[0]?.seat === ace) won++;
  }
  return won / matches;
}

describe("balance", () => {
  it("lets a much better player win often, but not always", () => {
    const share = sharp(2, 4, 400);
    expect(share).toBeGreaterThan(0.5);
    expect(share).toBeLessThan(0.85);
  });

  it("gives equal players equal chances", () => {
    expect(sharp(1, 4, 400)).toBeGreaterThan(0.16);
    expect(sharp(1, 4, 400)).toBeLessThan(0.34);
  });
});

describe("answers", () => {
  const duck = FACTS.find((f) => f.right === "duck") as (typeof FACTS)[number];
  it("look alike however they were typed", () => {
    for (const raw of ["a Goose.", "GOOSE", " “goose” ", "the goose!!"]) expect(tidy(raw, duck)).toBe("GOOSE");
    expect(tidy("a", duck)).toBe("A");
    expect(tidy("...", duck)).toBe("");
    for (const blank of ["\u3164", "\u2800", "\u00ad", "\u200d\ufe0f"]) expect(tidy(blank, duck)).toBe("");
    expect(tidy("ß".repeat(30), duck).length).toBeLessThanOrEqual(RULES.maxLength);
  });
  it("count as the truth when they nearly are", () => {
    for (const text of ["duck", "Ducks", "wild duck", "dück"]) expect(isTruth(text, duck), text).toBe(true);
    for (const text of ["dusk", "goose", "luck"]) expect(isTruth(text, duck), text).toBe(false);
  });
});

it("does not let one lie test many guesses", () => {
  const duck = FACTS.find((f) => f.right === "duck") as (typeof FACTS)[number];
  expect(isTruth("COW PIG DUCK OWL FOX", duck)).toBe(false);
});

describe("the pack", () => {
  it("is enough for eight full matches without a repeat in each language", () => {
    for (const facts of [FACTS, CROATIAN, factsIn("cs")])
      expect(facts.length).toBeGreaterThanOrEqual(8 * (10 + RULES.duels));
  });

  it("brings new facts first, and the oldest ones when all have been seen", () => {
    const ids = FACTS.map((f) => f.id);
    const fresh = ids.slice(-3);
    const picked = pickFacts(createRng(4), 7, ids.slice(0, -3), "en");
    expect(picked.slice(0, 3).sort()).toEqual([...fresh].sort());
    expect(new Set(picked).size).toBe(7);
    expect(new Set(pickFacts(createRng(5), 7, ids, "en")).size).toBe(7);
    expect(pickFacts(createRng(5), 7, ids, "en").every((id) => ids.slice(0, 40).includes(id))).toBe(true);
    expect(new Set(pickFacts(createRng(6), 5, [], "en").map((id) => factOf(id, "en").topic)).size).toBe(5);
  });
});

describe("Croatian", () => {
  const about = (right: string) => CROATIAN.find((f) => f.right === right) as (typeof FACTS)[number];

  it.each([
    ["patka", ["PATKA", "patku", "patkama", "divlja patka", "divlju patku"], ["mačka", "guska", "patuljak"]],
    ["snjegović", ["snjegovic", "SNJEGOVICA", "snješko", "snjesko"], ["snijeg", "sladoled", "svjetionik"]],
    [
      "životinjsku mast",
      ["zivotinjska mast", "zivotinjskoj masti", "životinjske masti"],
      ["životinjsku krv", "maslac"],
    ],
    ["golubove", ["golubovima", "golubovi", "bijele golubove"], ["galebove", "sokolove", "jelene"]],
    ["starog kamina", ["stari kamin", "kaminom", "starog kamína"], ["starog kamiona", "starog krova", "kamena"]],
    ["slamu", ["slama", "slamom"], ["salamu", "slaninu", "slavu"]],
  ])("knows %s in every form, and lets honest lies pass", (right, truths, lies) => {
    for (const text of truths) expect(isTruth(tidy(text, about(right)), about(right)), text).toBe(true);
    for (const text of lies) expect(isTruth(tidy(text, about(right)), about(right)), text).toBe(false);
  });

  it("folds đ like the other letters", () => {
    expect(plainText("ĐUMBIR I ČEŠNJAK")).toBe(plainText("dumbir i cesnjak"));
    const ginger = { ...about("patka"), right: "đumbir" };
    expect(isTruth("DUMBIRA", ginger)).toBe(true);
  });

  it("keeps a first word that only looks like an English article", () => {
    expect(tidy("a možda žaba", about("patka"))).toBe("A MOŽDA ŽABA");
  });

  it("has one language for the facts and answers of a match, and the phone's own for the rest", () => {
    const state = writing(4, { lang: "hr" });
    const question = (lang: "en" | "hr") => (game.controls(state, 0, lang) as { word: string }).word;
    expect(question("en")).toBe(factOf(state.facts[0] as string, "hr").text.replace("____", "_____"));
    expect(question("hr")).toBe(question("en"));
    run(state, "vote");
    const [english, croatian] = (["en", "hr"] as const).map((lang) => game.controls(state, 0, lang)) as unknown as [
      { title: string; options: string[] },
      { title: string; options: string[] },
    ];
    expect(english.options).toEqual(croatian.options);
    expect(english.title).not.toBe(croatian.title);
    const { right, lies } = factNow(state);
    const known = [right, ...lies].map((text) => text.toUpperCase());
    for (const card of state.cards) expect(known).toContain(card.text);
  });

  it("gives the writer a title about as long as everybody else's", () => {
    const { blameSomeone, whoWrote } = game.texts.in("hr") as unknown as Text;
    expect(Math.abs(blameSomeone.length - whoWrote.length)).toBeLessThanOrEqual(1);
  });

  it("plays a whole match", () => {
    for (const length of ["quick", "full"] as const) {
      const languages = new Set<string>();
      const { result: end } = playMatch(game, {
        setup: { ...setup(5, 3, length), lang: "hr" },
        eachStep: ({ state }) => languages.add(state.lang),
      });
      expect(end).toHaveLength(5);
      expect([...languages]).toEqual(["hr"]);
    }
  });
});

it("lists the names of three liars like a sentence", () => {
  const names = ["Ana", "Ivo", "Petra"];
  expect(texts.in("en").fooledBy(names)).toBe("Ana, Ivo and Petra fooled you.");
  expect(texts.in("hr").fooledBy(names)).toBe("Tebe varaju Ana, Ivo i Petra.");
});
