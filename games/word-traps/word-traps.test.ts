import { type Action, createRng, type Input, input, type Lang, type MatchSetup, NO_INPUT, shuffle } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import game from "./index.ts";
import {
  activeSeat,
  type Card,
  create,
  duelId,
  letterId,
  letters,
  mainId,
  playerAt,
  result,
  ruleId,
  type State,
  step,
  suspects,
  trapOf,
  whoId,
  wordId,
} from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";
import { EASY, easyTraps, isSolvable, keep, offerAgain, table } from "./sim/solve.ts";
import { breaks, type RuleId, rulesFor } from "./sim/traps.ts";
import { CATEGORIES, isWord, meant, WORD_LANGS } from "./sim/words.ts";

const [ANA, BEN, CORA] = [0, 1, 2];

/** One step in which these seats send these actions. */
function send(state: State, ...sent: [seat: number, ...actions: Action[]][]): void {
  const inputs: Input[] = state.players.map(() => NO_INPUT);
  for (const [seat, ...actions] of sent) inputs[seat] = input({ actions });
  step(state, inputs, () => {});
}

const until = (state: State, phase: State["phase"]) => {
  for (let i = 0; state.phase !== phase; i++) {
    if (i > 60 * 600) throw new Error(`never reached ${phase}, still in ${state.phase}`);
    send(state);
  }
};

/** Ana has "no E", Ben has "no double letter", and Cora one that no word here breaks. `first` begins. */
function match(
  first = CORA,
  traps: RuleId[] = ["L01", "D01", "A02"],
  length: MatchSetup["length"] = "full",
  lang: Lang = "en",
): State {
  const state = create({ ...setup(3, 1, length), seats: people(3), lang });
  state.categories = ["kitchen", "animals", "food"];
  until(state, "ready");
  deal(state, traps);
  state.order = [first, first, (first + 1) % 3, (first + 2) % 3, (first + 1) % 3, (first + 2) % 3];
  until(state, "turn");
  return state;
}

const deal = (state: State, traps: RuleId[]) => {
  state.traps = traps.map((rule, owner) => ({ owner, rule, caught: [], cracked: null, points: 0 }));
};

const people = (count: number) => setup(count).seats.map((s) => ({ ...s, bot: false }));

const typed = (state: State, value: string, draft?: true): Action => ({
  type: "text",
  id: wordId(state),
  value,
  ...(draft ? { draft } : {}),
});
const play = (state: State, value: string) => send(state, [activeSeat(state) as number, typed(state, value)]);
const tap = (state: State, card: string): Action => ({ type: "card", id: mainId(state), card });

function accuse(state: State, by: number, owner: number, rule: RuleId): Action[] {
  const me = playerAt(state, by) as State["players"][number];
  return [
    tap(state, "accuse"),
    { type: "choice", id: whoId(state, me), value: suspects(state, me).indexOf(owner) },
    { type: "card", id: ruleId(state, owner), card: rule },
    { type: "card", id: ruleId(state, owner), card: "" },
  ];
}

const score = (state: State, seat: number) => playerAt(state, seat)?.score;

/** Plays a word of the active player and goes to the verdict. */
const judged = (state: State, word: string) => {
  play(state, word);
  expect(state.phase).toBe("bet");
  until(state, "verdict");
};

describe("the example of the spec: Ana has no E, Ben has no double letter", () => {
  it.each<[string, State["ending"], number, RuleId[]]>([
    ["pan", "clean", 0, []],
    ["spoon", "trapped", 1, ["D01"]],
    ["kettle", "trapped", 2, ["L01", "D01"]],
  ])("Cora types %s", (word, ending, count, caught) => {
    const state = match();
    judged(state, word);
    expect([state.ending, state.count]).toEqual([ending, count]);
    expect(score(state, CORA)).toBe(ending === "clean" ? 100 : 0);
    expect(state.traps.filter((t) => t.points === 50).map((t) => t.rule)).toEqual(caught);
    // Hidden until the reveal.
    expect([score(state, ANA), score(state, BEN)]).toEqual([0, 0]);
  });

  it("does not hold Ana to her own trap", () => {
    const state = match(ANA);
    judged(state, "kettle");
    expect(state.count).toBe(1);
    expect(state.traps.map((t) => t.points)).toEqual([0, 50, 0]);
  });

  it("stops a trap that Cora cracks", () => {
    const state = match();
    judged(state, "spoon");
    send(state, [CORA, ...accuse(state, CORA, ANA, "L01")]);
    expect(trapOf(state, ANA)?.cracked?.by).toBe(CORA);
    expect(score(state, CORA)).toBe(200);
    until(state, "turn");
    judged(state, "kettle");
    expect(state.count).toBe(1);
    expect(trapOf(state, ANA)?.points).toBe(0);
  });

  it("takes 50 points for the wrong rule, and never more than there are", () => {
    const state = match();
    judged(state, "pan");
    send(state, [CORA, ...accuse(state, CORA, BEN, "L01")]);
    expect(trapOf(state, BEN)?.cracked).toBeNull();
    expect(score(state, CORA)).toBe(50);
    send(state, [ANA, ...accuse(state, ANA, BEN, "D02")]);
    expect(score(state, ANA)).toBe(0);
  });
});

describe("accusations", () => {
  it("allow one in a turn and three in a round", () => {
    const state = match();
    const wrong: RuleId[] = ["L02", "L03", "L04", "L05"];
    for (const [i, rule] of wrong.entries()) {
      send(state, [BEN, ...accuse(state, BEN, ANA, rule)]);
      send(state, [BEN, ...accuse(state, BEN, ANA, "L01")]);
      expect(playerAt(state, BEN)?.accusations).toBe(Math.max(0, 2 - i));
      until(state, "verdict");
      until(state, "turn");
    }
    expect(trapOf(state, ANA)?.cracked).toBeNull();
  });

  it("cost the slower of two nothing", () => {
    for (let seed = 0; seed < 8; seed++) {
      const state = match();
      state.rng = createRng(seed);
      send(state, [BEN, ...accuse(state, BEN, ANA, "L01")], [CORA, ...accuse(state, CORA, ANA, "L01")]);
      expect([score(state, BEN), score(state, CORA)].sort()).toEqual([0, 200]);
      expect([BEN, CORA].map((s) => playerAt(state, s)?.accusations).sort()).toEqual([2, 3]);
    }
  });

  it("let either of two win when they arrive in the same step", () => {
    const winners = new Set<number | undefined>();
    for (let seed = 0; seed < 20; seed++) {
      const state = match();
      state.rng = createRng(seed);
      send(state, [BEN, ...accuse(state, BEN, ANA, "L01")], [CORA, ...accuse(state, CORA, ANA, "L01")]);
      winners.add(trapOf(state, ANA)?.cracked?.by);
    }
    expect(winners.size).toBe(2);
  });

  it("during the bets change the verdict", () => {
    const state = match();
    play(state, "spoon");
    send(state, [ANA, ...accuse(state, ANA, BEN, "D01")]);
    until(state, "verdict");
    expect(state.ending).toBe("clean");
  });

  it("ask for the very rule, not for one with the same effect", () => {
    const state = match(CORA, ["E01", "D01", "A02"]);
    send(state, [CORA, ...accuse(state, CORA, ANA, "E02")]);
    expect(trapOf(state, ANA)?.cracked).toBeNull();
  });
});

describe("a word", () => {
  it.each([
    ["unknown", "spooon"],
    ["letters", "tin can"],
    ["letters", "it"],
    ["letters", "kettle5"],
    ["rude", "shit"],
  ])("is refused as %s: %s, and the clock goes on", (why, word) => {
    const state = match();
    const { clock } = state;
    play(state, word);
    expect([state.phase, state.refused]).toEqual(["turn", why]);
    expect(state.clock).toBeLessThan(clock);
    judged(state, "Pan ");
    expect(state.word).toBe("pan");
  });

  it("counts once in a round", () => {
    const state = match();
    judged(state, "pan");
    until(state, "turn");
    play(state, "pan");
    expect(state.refused).toBe("used");
  });

  it("that was only typed counts when the time ends, if it is one", () => {
    for (const [draft, ending] of [
      ["pan", "clean"],
      ["paaan", "timeout"],
    ]) {
      const state = match();
      send(state, [CORA, typed(state, draft as string, true)]);
      until(state, "verdict");
      expect(state.ending).toBe(ending);
    }
  });

  it("is void when more than half of the others object", () => {
    const state = match();
    play(state, "kettle");
    send(state, [ANA, tap(state, "object"), tap(state, "trapped")], [BEN, tap(state, "object"), tap(state, "trapped")]);
    until(state, "verdict");
    expect(state.ending).toBe("void");
    expect(state.players.map((p) => p.score)).toEqual([0, 0, 0]);
    expect(state.traps.map((t) => t.points)).toEqual([0, 0, 0]);
    until(state, "turn");
    play(state, "kettle");
    expect(state.refused).toBe("used");
  });

  it("stands when only half of them object", () => {
    const state = match();
    play(state, "pan");
    send(state, [ANA, tap(state, "object")]);
    until(state, "verdict");
    expect(state.ending).toBe("clean");
  });

  it("pays 20 for a right bet and nothing for a wrong one", () => {
    const state = match();
    play(state, "pan");
    send(state, [ANA, tap(state, "clean")], [BEN, tap(state, "trapped")]);
    until(state, "verdict");
    expect([score(state, ANA), score(state, BEN)]).toEqual([20, 0]);
  });
});

describe("sabotage", () => {
  const sabotage = (state: State, seat: number, card: Card) => send(state, [seat, tap(state, card)]);

  it("takes one card for each turn, and each card once in a match", () => {
    const state = match();
    sabotage(state, ANA, "rush");
    sabotage(state, BEN, "blackout");
    expect(state.sabotage).toEqual({ seat: ANA, card: "rush", letter: null });
    expect(state.clock).toBeLessThanOrEqual(RULES.rush);
    expect(playerAt(state, ANA)?.cards).toEqual(["jinx", "blackout"]);
    expect(playerAt(state, BEN)?.cards).toHaveLength(3);
  });

  it("comes too late once the player types, and is not for oneself", () => {
    const state = match();
    sabotage(state, CORA, "rush");
    send(state, [CORA, typed(state, "p", true)]);
    sabotage(state, ANA, "rush");
    expect(state.sabotage).toBeNull();
  });

  it("can be played during a verdict against the next player", () => {
    const state = match();
    judged(state, "pan");
    sabotage(state, ANA, "blackout");
    expect(state.sabotage).toBeNull();
    until(state, "turn");
    expect(state.sabotage?.card).toBe("blackout");
  });

  it("asks for a first letter with a jinx, and only for one with clean words", () => {
    const state = match(CORA, ["L01", "D01", "A02"]);
    expect(letters(state)).toContain("k");
    expect(letters(state, true)).not.toContain("k");
    const letter = (card: string): Action => ({ type: "card", id: letterId(state), card });
    send(state, [ANA, tap(state, "jinx"), letter("k")]);
    expect(state.sabotage).toBeNull();
    expect(playerAt(state, ANA)?.cards).toContain("jinx");
    // One try for each turn, so that nobody reads the traps from the letters.
    send(state, [ANA, tap(state, "jinx"), letter("p")]);
    expect(state.sabotage).toBeNull();
    send(state, [BEN, tap(state, "jinx"), letter("p")]);
    expect(state.sabotage?.letter).toBe("p");
    play(state, "fork");
    expect(state.refused).toBe("jinx");
    play(state, "pan");
    expect(state.phase).toBe("bet");
  });

  it("can be switched off", () => {
    const state = create({ ...setup(3), options: { cards: "off" } });
    until(state, "turn");
    sabotage(state, state.order.find((s) => s !== activeSeat(state)) as number, "rush");
    expect(state.sabotage).toBeNull();
  });
});

describe("the end of a round", () => {
  it("pays the hidden points, and 150 more for a trap that worked and was not cracked", () => {
    const state = match();
    judged(state, "kettle");
    send(state, [CORA, ...accuse(state, CORA, ANA, "L01")]);
    until(state, "reveal");
    // Ana's trap was cracked, Ben's was not, and Cora's caught nothing.
    expect(state.traps.map((t) => t.points)).toEqual([50, 200, 0]);
    expect([score(state, ANA), score(state, BEN), score(state, CORA)]).toEqual([50, 200, 200]);
  });

  it("begins the next one with whoever has the fewest points, and doubles the last", () => {
    const state = match();
    judged(state, "pan");
    until(state, "setup");
    expect(state.order.slice(0, 3).at(-1)).toBe(CORA);
    until(state, "scores");
    until(state, "setup");
    until(state, "ready");
    deal(state, ["L01", "D01", "A02"]);
    until(state, "turn");
    const seat = activeSeat(state) as number;
    const before = score(state, seat) as number;
    judged(state, "pig");
    expect(score(state, seat)).toBe(before + 200);
  });

  it("settles a tie with a race for a word that breaks none of three rules", () => {
    const state = match();
    state.round = 2;
    for (const p of state.players) p.score = p.seat === CORA ? 0 : 1000;
    until(state, "duel");
    expect(state.duel.tied).toEqual([ANA, BEN]);
    state.duel.rules = ["L01", "E03", "D01"];
    const answer = (seat: number, value: string) =>
      send(state, [seat, { type: "text", id: duelId(state, seat), value }]);
    for (let i = 0; i <= RULES.duelRead * 60; i++) send(state);
    answer(BEN, "kettle");
    expect(state.phase).toBe("duel");
    answer(CORA, "wall");
    answer(BEN, "music");
    until(state, "over");
    expect(result(state)?.map((r) => r.seat)[0]).toBe(BEN);
  });
});

describe("the traps", () => {
  const caught = (id: RuleId, before: string | null = null) =>
    ["a", "kettle", "spoon", "tree", "apron", "strength", "queue", "syrup"].filter((w) => breaks(id, w, before));

  it("know letters, places, lengths, doubles and vowels", () => {
    expect(caught("L01")).toEqual(["kettle", "tree", "strength", "queue"]);
    expect(caught("S01")).toEqual(["a", "apron"]);
    expect(caught("E03")).toEqual(["spoon", "apron"]);
    expect(caught("N01")).toEqual(["strength"]);
    expect(caught("N03")).toEqual(["spoon", "apron", "queue", "syrup"]);
    expect(caught("D01")).toEqual(["kettle", "spoon", "tree"]);
    expect(caught("D02")).toEqual(["kettle", "spoon", "tree", "strength", "queue"]);
    expect(caught("V01")).toEqual(["spoon", "tree", "queue"]);
    expect(caught("V02")).toEqual(["queue"]);
    // Y is a consonant.
    expect(caught("V03")).toEqual(["a", "strength", "syrup"]);
    expect(caught("C01")).toEqual(["kettle", "strength", "syrup"]);
    expect(caught("A02")).toEqual([]);
    expect(caught("A02", "pans")).toEqual(["spoon", "strength", "syrup"]);
  });

  it.each(WORD_LANGS)("are 24 for words in %s", (lang) => expect(rulesFor(lang)).toHaveLength(24));

  it.each(WORD_LANGS)("always leave ten words in %s for everybody after the setup", (lang) => {
    for (let seed = 1; seed <= 200; seed++) {
      const count = 3 + (seed % 6);
      const state = create({ ...setup(count, seed, "full"), lang });
      const seats = state.players.map((p) => p.seat);
      expect(new Set(state.players.flatMap((p) => p.offers)).size).toBe(count * 3);
      until(state, "ready");
      expect(new Set(state.traps.map((t) => t.rule)).size).toBe(count);
      const { words } = CATEGORIES.find((c) => c.id === state.categories[0]) as (typeof CATEGORIES)[number];
      expect(isSolvable(table(words[lang], lang), state.traps, seats), `seed ${seed}`).toBe(true);
    }
  });

  it("are chosen again by the owner of the newest one when too few words are left", () => {
    const rng = createRng(1);
    const words = table((CATEGORIES[0] as (typeof CATEGORIES)[number]).words.en);
    const picks = (["N01", "N02", "N04", "L01"] as RuleId[]).map((rule, owner) => ({ owner, rule }));
    const seats = [0, 1, 2, 3];
    // Six letters are not allowed, five have no E, and all others are too long, too short or even.
    const kept = keep(words, [...picks, { owner: 4, rule: "N03" }], [...seats, 4]);
    expect(kept.map((k) => k.owner)).not.toContain(4);
    const offers = offerAgain(rng, "en", words, kept, [4], ["N03"], [...seats, 4]);
    for (const rule of offers?.get(4) ?? []) expect(isSolvable(words, [...kept, { owner: 4, rule }], seats)).toBe(true);
  });

  it.each(WORD_LANGS)("have a way out that works in all categories in %s", (lang) => {
    const seats = EASY[lang].map((_, i) => i);
    expect(seats).toHaveLength(8);
    for (const c of CATEGORIES)
      expect(isSolvable(table(c.words[lang], lang), easyTraps(createRng(1), lang, seats), seats), c.id).toBe(true);
  });
});

describe("the words", () => {
  it("have 30 categories", () => expect(CATEGORIES.length).toBeGreaterThanOrEqual(30));

  it("restores Czech accents and counts Y and long vowels", () => {
    expect(meant("Lzice", "cs", [])).toBe("lžíce");
    expect(meant("Nuz", "cs", [])).toBe("nůž");
    expect(breaks("V02", "motýli", null, "cs")).toBe(true);
    expect(breaks("E01", "dobrý", null, "cs")).toBe(true);
    expect(breaks("M01", "čaj", null, "cs")).toBe(true);
  });
  it("accepts words from other Czech categories and rejects unknown strings", () => {
    expect(isWord("žirafa", "cs")).toBe(true);
    expect(isWord("ěščřž", "cs")).toBe(false);
    expect(meant("zirafa", "cs", ["lžíce"])).toBe("žirafa");
  });

  it("hold everyday English, in British and American spelling", () => {
    for (const w of ["colour", "color", "aubergine", "frisbee", "zebra", "aardvark", "zoos", "cafe"])
      expect(isWord(w, "en"), w).toBe(true);
    for (const w of ["spooon", "xqz", "a", "", "toString", "constructor2", "zz"])
      expect(isWord(w, "en"), w).toBe(false);
  });

  it("hold everyday Croatian in every form", () => {
    for (const w of ["žlica", "žlice", "đak", "ćevapi", "pjevam", "pečenje"]) expect(isWord(w, "hr"), w).toBe(true);
    for (const w of ["zlicaa", "kitchen", "nj", "", "toString"]) expect(isWord(w, "hr"), w).toBe(false);
  });

  it("are found when somebody leaves out the Croatian marks", () => {
    expect(meant("Zlica ", "hr", [])).toBe("žlica");
    expect(meant("cesnjak", "hr", [])).toBe("češnjak");
    // "kuca" is a word too, so the category decides.
    expect(meant("kuca", "hr", [])).toBe("kuca");
    expect(meant("kuca", "hr", ["ulica", "kuća"])).toBe("kuća");
    expect(meant("kuca", "hr", ["kuća", "kuca"])).toBe("kuca");
    // Half of the marks are enough, and a mark is never taken away.
    expect(meant("češnak", "hr", [])).toBe("češnak");
    expect(meant("česnjak", "hr", [])).toBe("češnjak");
    expect(meant("lonač", "hr", [])).toBe("lonač");
    expect(meant("Café", "en", [])).toBe("cafe");
  });
});

it("plays Czech words on phones with different menu languages", () => {
  const state = match(CORA, ["M01", "V03", "A02"], "full", "cs");
  expect(game.controls(state, CORA, "en")).toMatchObject({ placeholder: "One Czech word" });
  expect(game.controls(state, CORA, "cs")).toMatchObject({ placeholder: "Jedno české slovo" });
  play(state, "spoon");
  expect(state.refused).toBe("unknown");
  judged(state, "nuz");
  expect([state.word, state.count]).toEqual(["nůž", 2]);
});

describe("a match in Croatian", () => {
  it("takes Croatian words and holds them to the Croatian rules", () => {
    const state = match(CORA, ["M01", "E04", "A02"], "full", "hr");
    play(state, "spoon");
    expect([state.phase, state.refused]).toEqual(["turn", "unknown"]);
    judged(state, "zlica");
    expect([state.word, state.count]).toEqual(["žlica", 2]);
  });

  it("does not count another case as a new word", () => {
    const state = match(CORA, ["M01", "E04", "A02"], "full", "hr");
    judged(state, "tanjur");
    until(state, "turn");
    play(state, "tanjura");
    expect(state.refused).toBe("used");
  });

  it("asks for Croatian words on a phone in English too", () => {
    const state = match(CORA, ["M01", "E04", "A02"], "full", "hr");
    expect(game.controls(state, CORA, "en")).toMatchObject({ placeholder: "One Croatian word" });
  });
});

describe("secrets", () => {
  /** Everything a phone shows, without the public list, on which all rules stand. */
  const phone = (state: State, seat: number) => {
    const layout = game.controls(state, seat, "en");
    return layout.kind === "hand" && layout.look === "words" ? "" : JSON.stringify(layout);
  };

  it("never reach another phone before a crack or the reveal", () => {
    const text = game.texts.in("en") as ReturnType<typeof game.texts.in> & { rules: Record<RuleId, string> };
    playMatch(game, {
      setup: setup(5, 3, "full"),
      eachStep: ({ state, steps }) => {
        if (steps % 20 !== 0 || ["duel", "duelEnd"].includes(state.phase)) return;
        for (const { seat } of state.players)
          for (const t of state.traps)
            if (t.owner !== seat && t.cracked === null)
              expect(phone(state, seat), `${seat} sees the trap of ${t.owner}`).not.toContain(
                `: ${text.rules[t.rule]}"`,
              );
      },
    });
  });

  it("do not change what the others see", () => {
    const look = (trap: RuleId) => {
      const state = match(CORA, [trap, "D01", "A02"]);
      const seen = [phone(state, CORA), phone(state, BEN)];
      judged(state, "pan");
      return [...seen, phone(state, CORA), phone(state, BEN)];
    };
    // "pan" breaks neither.
    expect(look("L01")).toEqual(look("L04"));
  });
});

it("rewards the better player", () => {
  let won = 0;
  const seats = [0, 1, 2, 3];
  for (let seed = 1; seed <= 60; seed++) {
    const strong = shuffle(createRng(seed), seats)[0] as number;
    const set = setup(4, seed, "full");
    const hard = createRng(seed * 7);
    const { result: end } = playMatch(game, {
      setup: { ...set, seats: set.seats.map((s) => ({ ...s, bot: s.id !== strong })) },
      skill: "easy",
      human: (m, seat) => game.bot(m.state, seat, "hard", hard),
    });
    if (end?.[0]?.seat === strong) won++;
  }
  expect(won / 60).toBeGreaterThan(0.35);
});
