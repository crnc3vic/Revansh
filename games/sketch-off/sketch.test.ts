import {
  type Action,
  createRng,
  type GameEvent,
  type Input,
  input,
  isRude,
  LANGS,
  type Lang,
  MAX_INK,
  NO_INPUT,
  rand,
  type Skill,
  STEP,
} from "@gamerr/kit";
import { answersIn, DOODLES, type Doodle, wordIn } from "@gamerr/kit/doodles";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import game from "./index.ts";
import {
  clue,
  create,
  drawId,
  guessers,
  guessId,
  type Player,
  result,
  type Side,
  type State,
  secret,
  shown,
  step,
  voteId,
} from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";
import { judgeId, others, paintId, type Show } from "./sim/show.ts";
import { isRight, plain } from "./sim/words.ts";

/** Plays one step in which some seats do something. Returns what happened. */
function act(state: State, actions: Record<number, Action[]> = {}): GameEvent[] {
  const events: GameEvent[] = [];
  const inputs: Input[] = Array.from({ length: 8 }, (_, seat) =>
    actions[seat] ? input({ actions: actions[seat] }) : NO_INPUT,
  );
  step(state, inputs, (e) => events.push(e));
  return events;
}

function until(state: State, phase: State["phase"], limit = 120): void {
  for (let i = 0; i < limit / STEP && state.phase !== phase; i++) act(state);
  expect(state.phase).toBe(phase);
}

function drawing(count: number, seed = 1, length: "quick" | "full" = "full"): State {
  const state = create(setup(count, seed, length));
  until(state, "draw");
  return state;
}

const say = (state: State, value: string): Action[] => [{ type: "text", id: guessId(state), value }];
const answer = (state: State) => say(state, secret(state).word);
const pick = (state: State, value: Side): Action[] => [{ type: "choice", id: voteId(state), value }];
const stroke = (state: State, points: number[]): Action[] => [{ type: "stroke", id: drawId(state), points }];
const of = (state: State, seat: number) => state.players.find((p) => p.seat === seat) as Player;
const bench = (state: State) => guessers(state).map((p) => p.seat);

describe("points", () => {
  it("pay every right guess, and early ones more", () => {
    const state = drawing(6);
    const [a, b, c, d] = bench(state) as [number, number, number, number];
    for (const [seat, side] of [
      [a, 0],
      [b, 0],
      [c, 1],
    ] as const) {
      act(state, { [seat]: answer(state) });
      act(state, { [seat]: pick(state, side) });
    }
    until(state, "reveal");
    expect([a, b, c, d].map((s) => of(state, s).score)).toEqual([5, 4, 3, 0]);
    expect(state.pages.map((p) => of(state, p.seat).score)).toEqual([4, 2]);
  });

  it.each([
    [0, 1],
    [1, 0],
  ])("are equal for two right guesses in the same step (%i, %i)", (i, k) => {
    const state = drawing(5);
    const seats = bench(state);
    act(state, { [seats[i] as number]: answer(state), [seats[k] as number]: answer(state) });
    act(state, { [seats[2] as number]: answer(state) });
    expect(seats.map((s) => of(state, s).order)).toEqual([1, 1, 3]);
  });

  it("count double in the final round", () => {
    const state = create(setup(6, 1));
    until(state, "reveal");
    while (state.round < state.rounds - 1) act(state);
    until(state, "draw");
    const [a] = bench(state) as [number];
    const before = of(state, a).score;
    act(state, { [a]: answer(state) });
    act(state, { [a]: pick(state, 1) });
    until(state, "reveal");
    expect(of(state, a).score - before).toBe((RULES.guess + (RULES.early[0] as number)) * RULES.finalRound);
  });

  it("go to no artist when a guesser does not vote", () => {
    const state = drawing(4);
    act(state, { [bench(state)[0] as number]: answer(state) });
    until(state, "reveal");
    expect(state.pages.map((p) => of(state, p.seat).score)).toEqual([0, 0]);
  });

  it("cannot be taken twice", () => {
    const state = drawing(4);
    const [a] = bench(state) as [number];
    act(state, { [a]: [...answer(state), ...answer(state)] });
    act(state, { [a]: [...pick(state, 0), ...pick(state, 1)] });
    act(state, { [a]: pick(state, 1) });
    expect(state.pages.map((p) => p.fans.length)).toEqual([1, 0]);
  });
});

describe("a round", () => {
  it("ends as soon as everyone has guessed and voted", () => {
    const state = drawing(4);
    const seats = bench(state);
    act(state, Object.fromEntries(seats.map((s) => [s, answer(state)])));
    act(state, Object.fromEntries(seats.map((s) => [s, pick(state, 0)])));
    expect(state.phase).toBe("reveal");
  });

  it("leaves little time after the first right guess", () => {
    const state = drawing(4);
    const events = act(state, { [bench(state)[0] as number]: answer(state) });
    expect(events.map((e) => e.type)).toContain("hurry");
    expect(state.left).toBeLessThanOrEqual(RULES.lastCallSeconds);
    expect(RULES.lastCallSeconds).toBeLessThanOrEqual(20);
  });

  it("lets a guesser who was right at the last moment still vote", () => {
    const state = drawing(4);
    const [a] = bench(state) as [number];
    while (state.left > STEP * 1.5) act(state);
    act(state, { [a]: answer(state) });
    until(state, "votes", 1);
    act(state, { [a]: pick(state, 1) });
    expect(state.phase).toBe("reveal");
    expect(state.pages[1].fans).toEqual([a]);
  });

  it("takes no guess from an artist, and no line from a guesser", () => {
    const state = drawing(4);
    const artist = state.pages[0].seat;
    act(state, { [artist]: answer(state), [bench(state)[0] as number]: stroke(state, [0.1, 0.1, 0.2, 0.2]) });
    expect(of(state, artist).solvedAt).toBeNull();
    expect(state.pages.map((p) => p.ink)).toEqual([0, 0]);
  });

  it("ignores answers from an earlier round", () => {
    const state = drawing(4);
    act(state, { [bench(state)[0] as number]: [{ type: "text", id: "guess9", value: secret(state).word }] });
    expect(state.players.every((p) => p.solvedAt === null)).toBe(true);
  });

  it("shows more letters with time, never the first letter first, and never all", () => {
    for (let seed = 1; seed < 30; seed++) {
      const state = drawing(5, seed);
      const count = () => clue(state).filter((c) => c !== null && c !== " ").length;
      expect(count()).toBe(0);
      while (count() === 0) act(state);
      expect(clue(state)[0]).toBeNull();
      while (state.phase === "draw" && state.left > 0.1) act(state);
      expect(count()).toBeLessThan(secret(state).word.replace(" ", "").length);
    }
  });
});

describe("a page", () => {
  it("joins the pieces of one line and starts a new one elsewhere", () => {
    const state = drawing(4);
    const { seat } = state.pages[0];
    act(state, { [seat]: stroke(state, [0.1, 0.1, 0.2, 0.2]) });
    act(state, { [seat]: stroke(state, [0.2, 0.2, 0.3, 0.3]) });
    act(state, { [seat]: stroke(state, [0.8, 0.8]) });
    expect(state.pages[0].strokes).toEqual([
      [0.1, 0.1, 0.2, 0.2, 0.3, 0.3],
      [0.8, 0.8],
    ]);
  });

  it("can be wiped", () => {
    const state = drawing(4);
    const { seat } = state.pages[1];
    act(state, { [seat]: stroke(state, [0.1, 0.1, 0.2, 0.2]) });
    act(state, { [seat]: stroke(state, []) });
    expect(state.pages[1]).toMatchObject({ strokes: [], ink: 0, clears: 1 });
  });

  it("stops growing before it gets too heavy for a TV", () => {
    const state = drawing(4);
    const { seat } = state.pages[0];
    const rng = createRng(1);
    for (let i = 0; i < 300; i++) {
      const points = Array.from({ length: 128 }, () => rand(rng));
      act(state, { [seat]: stroke(state, points) });
    }
    expect(state.pages[0].ink).toBeLessThan(MAX_INK + 256);
  });
});

describe("secrets", () => {
  it.each(LANGS)("reach only the two artists before the reveal, with a TV in %s", (tv) => {
    playMatch(game, {
      setup: { ...setup(6, 3), lang: tv },
      eachStep: ({ state }) => {
        if (state.phase === "reveal" || state.phase === "done") return;
        const artists = state.pages.map((p) => p.seat);
        for (const { seat } of state.players) {
          for (const phone of LANGS) {
            const text = ` ${plain(JSON.stringify(game.controls(state, seat, phone)))} `;
            const knows = (lang: Lang) => text.includes(` ${plain(wordIn(secret(state), lang))} `);
            if (state.phase === "draw" && artists.includes(seat)) expect(knows(phone)).toBe(true);
            else expect(LANGS.some(knows)).toBe(false);
          }
        }
      },
    });
  });

  it("stay hidden when a wrong guess contains the word in the other language", () => {
    const state = drawing(4);
    const [a] = bench(state) as [number];
    state.words[state.round] = DOODLES.findIndex((w) => w.id === "house");
    for (const guess of ["to je neka kuća", "dvije velike kuće", "kucica u cvijecu"]) {
      act(state, { [a]: say(state, guess) });
      expect(of(state, a).solvedAt, guess).toBeNull();
      expect(of(state, a).guess?.text, guess).toBe("•••");
    }
  });

  it("stay hidden when a wrong guess contains the word", () => {
    const state = drawing(4);
    const [a] = bench(state) as [number];
    act(state, { [a]: say(state, `is it one ${secret(state).word}`) });
    expect(of(state, a).solvedAt).toBeNull();
    expect(of(state, a).guess?.text).toBe("•••");
  });

  it("stay hidden when a wrong guess contains a synonym or a plural", () => {
    const state = drawing(4);
    const [a] = bench(state) as [number];
    for (const [word, guess] of [
      ["bicycle", "is it a bike"],
      ["house", "are those two houses"],
      ["ice cream", "maybe some icecream there"],
    ] as const) {
      state.words[state.round] = DOODLES.findIndex((w) => w.word === word);
      act(state, { [a]: say(state, guess) });
      expect(of(state, a).solvedAt, guess).toBeNull();
      expect(of(state, a).guess?.text, guess).toBe("•••");
    }
  });

  it("are not hinted at by hiding a harmless guess that only resembles the other language", () => {
    const state = drawing(4);
    const [a] = bench(state) as [number];
    for (const [word, guess] of [
      ["pineapple", "banana"],
      ["whale", "kite"],
    ] as const) {
      state.words[state.round] = DOODLES.findIndex((w) => w.id === word);
      act(state, { [a]: say(state, guess) });
      expect(of(state, a).guess?.text).toBe(guess);
    }
  });

  it("keep an artist's and a guesser's screen unchanged while the round runs", () => {
    const state = drawing(4);
    const seats = [state.pages[0].seat, bench(state)[0] as number];
    const before = seats.map((s) => JSON.stringify(game.controls(state, s, "en")));
    act(state, { [bench(state)[1] as number]: answer(state) });
    for (let i = 0; i < 300; i++) act(state, { [seats[1] as number]: i === 9 ? say(state, "nothing") : [] });
    expect(seats.map((s) => JSON.stringify(game.controls(state, s, "en")))).toEqual(before);
  });
});

describe("a match", () => {
  it.each([3, 4, 5, 6, 7, 8])("lets all of %i players draw equally often", (count) => {
    for (const length of ["quick", "full"] as const) {
      const state = create(setup(count, 4, length));
      const turns = state.players.map((p) => state.artists.flat().filter((s) => s === p.seat).length);
      expect(new Set(turns).size).toBe(1);
      for (const [a, b] of state.artists) expect(a).not.toBe(b);
    }
  });

  it.each([0, 1] as const)("plays off a tie, and page %i can win it", (side) => {
    const state = create(setup(4, 2, "quick"));
    while (!state.decider) act(state);
    until(state, "draw");
    const [a] = bench(state) as [number];
    act(state, { [a]: answer(state) });
    act(state, { [a]: pick(state, side) });
    until(state, "done");
    expect(result(state)?.[0]?.seat).toBe(state.pages[side].seat);
    expect(of(state, a).score).toBe(0);
  });

  it("brings new words before old ones, and never one twice", () => {
    const first = create(setup(8, 1));
    const seen = DOODLES.filter((w) => w.word !== "sun" && w.level === 1).map((w) => w.word);
    const state = create({ ...setup(8, 1), seen });
    expect(secret(state).word).toBe("sun");
    expect(new Set(first.words).size).toBe(first.words.length);
    expect(shown(first)).toEqual([]);
    until(first, "draw");
    expect(shown(first)).toEqual([secret(first).word]);
  });

  it("is won more often by the better player", () => {
    let wins = 0;
    const matches = 60;
    for (let seed = 0; seed < matches; seed++) {
      const all = setup(4, seed, "full");
      const skilled = seed % 4;
      const rng = createRng(seed);
      const { result: end } = playMatch(game, {
        setup: { ...all, seats: all.seats.map((s) => ({ ...s, bot: s.id !== skilled })) },
        skill: "easy",
        human: (match, seat) => game.bot(match.state, seat, "hard" as Skill, rng),
      });
      if (end?.[0]?.seat === skilled) wins++;
    }
    // Pure chance would give 25%.
    expect(wins / matches).toBeGreaterThan(0.45);
  });
});

describe("when everybody draws", () => {
  const showing = (count: number, options?: Record<string, string>): State => {
    const state = create({ ...setup(count, 3, "full"), ...(options ? { options } : {}) });
    until(state, "call", 600);
    return state;
  };

  it("comes as often as the host chose, never in a quick match, and never as the last round", () => {
    const shows = (value: string, length: "quick" | "full" = "full") =>
      create({ ...setup(6, 1, length), options: { shows: value } });
    expect(shows("0").showsAfter).toEqual([]);
    expect(shows("1").showsAfter).toEqual([3]);
    expect(shows("3").showsAfter).toHaveLength(3);
    expect(shows("3", "quick").showsAfter).toEqual([]);
    for (const n of [3, 4, 5, 6, 7, 8]) {
      const state = create({ ...setup(n, 1, "full"), options: { shows: "3" } });
      expect(new Set(state.showsAfter).size).toBe(3);
      expect(Math.max(...state.showsAfter)).toBeLessThan(state.rounds);
      expect(new Set([...state.words, ...state.showWords.flat()]).size).toBe(state.words.length + 6);
    }
  });

  it("gives everybody a page, a vote for somebody else, and points for votes", () => {
    const state = showing(4);
    const before = state.players.map((p) => p.score);
    const { round } = state;
    until(state, "paint");
    const show = state.show as Show;
    const line = [{ type: "stroke" as const, id: paintId(show), points: [0.1, 0.1, 0.5, 0.5] }];
    act(state, { 0: line, 1: line, 2: line, 3: line });
    expect(show.sheets.every((s) => s.strokes.length === 1)).toBe(true);
    until(state, "judge");
    const votes = state.players.map((p) => {
      const value = others(show, p.seat).findIndex((s) => s.seat === (p.seat === 0 ? 1 : 0));
      const vote: Action[] = [{ type: "choice", id: judgeId(show), value }];
      return [p.seat, vote] as const;
    });
    act(state, Object.fromEntries(votes));
    expect(state.phase).toBe("prizes");
    expect(state.players.map((p, i) => p.score - (before[i] as number))).toEqual([6, 2, 0, 0]);
    until(state, "ready");
    expect(state.round).toBe(round + 1);
  });

  it("goes on without those who do not vote, and takes only one vote from each", () => {
    const state = showing(5);
    until(state, "judge");
    const show = state.show as Show;
    const vote = [{ type: "choice" as const, id: judgeId(show), value: 0 }];
    act(state, { 2: vote });
    act(state, { 2: vote });
    expect(show.sheets.flatMap((s) => s.fans)).toEqual([2]);
    act(state, { 3: [{ type: "choice", id: judgeId(show), value: 7 }] });
    until(state, "prizes");
    expect(show.sheets.flatMap((s) => s.fans)).toEqual([2]);
  });
});

describe("guesses", () => {
  const find = (word: string) => DOODLES.find((w) => w.word === word) as Doodle;

  it.each([
    ["Ice Cream", "ice cream"],
    ["icecream", "ice cream"],
    ["a house!", "house"],
    ["bike", "bicycle"],
    ["TV", "television"],
    ["tall ship", "boat"],
    ["cherry", "cherries"],
    ["baloon", "balloon"],
    ["elefant", "elephant"],
    ["umbrela", "umbrella"],
    ["SÓCK", "sock"],
  ])("accept %s for %s", (guess, word) => expect(isRight(guess, find(word))).toBe(true));

  it.each([
    ["mouse", "house"],
    ["hat", "cat"],
    ["clown", "crown"],
    ["", "sun"],
    ["🦊", "sun"],
    ["sun moon star house tree", "house"],
    ["star", "stairs"],
    ["house mouse", "house"],
    ["cat sun", "sun"],
    ["cat dog sun", "sun"],
    ["boot", "boat"],
    ["house", "horse"],
  ])("refuse %s for %s", (guess, word) =>
    expect(isRight(guess, DOODLES.find((w) => w.word === word) ?? { id: word, word, level: 1, doodle: "" })).toBe(
      false,
    ),
  );

  it.each([
    ["kuća", "house"],
    ["kuca", "house"],
    ["KUĆE", "house"],
    ["mala kuća", "house"],
    ["macka", "cat"],
    ["sismis", "bat"],
    ["zirafa", "giraffe"],
    ["grožđe", "grapes"],
    ["grozde", "grapes"],
    ["grozdje", "grapes"],
    ["djacka torba", "backpack"],
    ["dacka torba", "backpack"],
    ["cetkica za zube", "toothbrush"],
    ["morski pas", "shark"],
    ["helikpter", "helicopter"],
    ["mostovi", "bridge"],
  ])("accept the Croatian %s for %s", (guess, word) => expect(isRight(guess, find(word))).toBe(true));

  it.each([
    ["kite", "whale"],
    ["kit", "kite"],
    ["pješčani sat", "clock"],
    ["vlak smrti", "train"],
    ["svemirski brod", "boat"],
    ["srce", "sun"],
    ["majka", "cat"],
    ["vrana", "door"],
    ["staklo", "tree"],
    ["pile", "saw"],
    ["točke", "wheelbarrow"],
    ["mačevi", "cat"],
  ])("refuse %s for %s, across languages too", (guess, word) => expect(isRight(guess, find(word))).toBe(false));

  it("distinguishes Czech kočka from Croatian kocka before folding accents", () => {
    expect(isRight("KOČKA", find("cat"))).toBe(true);
    expect(isRight("KOČKA", find("dice"))).toBe(false);
    expect(isRight("kocka", find("dice"))).toBe(true);
    expect(isRight("kocka", find("cat"))).toBe(false);
    expect(isRight("zmrzlina", find("ice cream"))).toBe(true);
    expect(isRight("zirafa", find("giraffe"))).toBe(true);
  });

  it("never take the name of one thing for another, unless one language uses the same word for both", () => {
    const wrong: string[] = [];
    for (const lang of LANGS)
      for (const thing of DOODLES)
        for (const name of answersIn(thing, lang))
          for (const other of DOODLES) {
            if (other === thing || !isRight(name, other)) continue;
            const listed = answersIn(other, lang).some((a) => plain(a) === plain(name));
            if (!listed) wrong.push(`${name} (${thing.id}) for ${other.id}`);
          }
    expect(wrong).toEqual([]);
  });

  it("hide rude words and nothing else", () => {
    for (const text of ["fuck", "sh1t", "F U C K", "dick"]) expect(isRude(text), text).toBe(true);
    for (const w of DOODLES)
      for (const text of LANGS.flatMap((lang) => answersIn(w, lang))) expect(isRude(text), text).toBe(false);
    for (const text of ["glass", "peacock", "cockpit", "classic unto", "grass", "assembly", "scrape"])
      expect(isRude(text), text).toBe(false);
  });
});

it.each([
  [true, "•••"],
  [false, "dick"],
])("rude guesses with the filter %s show as %s", (filter, text) => {
  const state = create({ ...setup(4, 1), filter });
  until(state, "draw");
  const [a] = bench(state) as [number];
  act(state, { [a]: say(state, "dick") });
  expect(of(state, a).guess?.text).toBe(text);
});

it("a bot that takes over leaves a real drawing alone and replaces a mere start", () => {
  for (const [count, left] of [
    [4, 0],
    [50, 100],
  ] as const) {
    const state = drawing(4);
    const { seat } = state.pages[0];
    const points = Array.from({ length: count }, (_, i) => [i / 60, (i % 2) / 2]).flat();
    act(state, { [seat]: stroke(state, points) });
    state.elapsed = 10;
    step(
      state,
      Array.from({ length: 8 }, (_, s) => (s === seat ? game.bot(state, s, "hard", createRng(1)) : NO_INPUT)),
      () => {},
    );
    expect(state.pages[0].ink).toBe(left);
  }
});

describe("the word pack", () => {
  it("has enough words of every level", () => {
    for (const level of [1, 2, 3]) expect(DOODLES.filter((w) => w.level === level).length).toBeGreaterThanOrEqual(30);
  });

  it("tells all Croatian words apart", () => {
    expect(new Set(DOODLES.map((w) => plain(wordIn(w, "hr")))).size).toBe(DOODLES.length);
  });

  it.each(LANGS)("has only answers in %s that fit the text field and are listed once", (lang) => {
    for (const w of DOODLES) {
      const answers = answersIn(w, lang);
      for (const a of answers) {
        expect([...a].length, a).toBeLessThanOrEqual(RULES.maxGuessLength);
        expect(isRight(a, w), a).toBe(true);
      }
      expect(new Set(answers.map((a) => a.toLowerCase())).size, w.id).toBe(answers.length);
    }
  });
});

it("bots recognise what people see, not what the match knows", () => {
  const state = drawing(5, 3);
  const seat = bench(state)[0] as number;
  const rng = () => createRng(5);
  state.elapsed = state.drawSeconds * 0.3;
  const same = { ...state, words: state.words.map((_, i) => state.words[(i + 1) % state.words.length] as number) };
  for (let i = 0; i < 600; i++) {
    state.elapsed += STEP;
    same.elapsed = state.elapsed;
    // Empty pages look like nothing, so there is nothing to say, whatever the word is.
    expect(game.bot(state, seat, "hard", rng())).toEqual(NO_INPUT);
    expect(game.bot(same, seat, "hard", rng())).toEqual(NO_INPUT);
  }
});

describe("languages", () => {
  const inCroatian = (seed: number) => create({ ...setup(4, seed), lang: "hr" });

  it("follow the TV in the clue, and each phone in the word", () => {
    const state = inCroatian(1);
    until(state, "draw");
    const word = wordIn(secret(state), "hr");
    state.elapsed = state.drawSeconds * 0.99;
    const letters = clue(state);
    expect(letters.length).toBe([...word].length);
    expect(letters.some((c) => c !== null && c !== " ")).toBe(true);
    for (const [i, c] of letters.entries()) if (c !== null) expect(c).toBe(word[i]);
    const artist = state.pages[0].seat;
    for (const lang of LANGS)
      expect(JSON.stringify(game.controls(state, artist, lang))).toContain(wordIn(secret(state), lang));
    until(state, "reveal");
    for (const lang of LANGS)
      expect(JSON.stringify(game.controls(state, artist, lang))).toContain(wordIn(secret(state), lang));
  });

  it("mix in one room: every guess counts, whatever the TV speaks", () => {
    for (const tv of LANGS) {
      const state = create({ ...setup(4, 1), lang: tv });
      until(state, "draw");
      const [a, b] = bench(state) as [number, number];
      act(state, { [a]: say(state, wordIn(secret(state), "en")), [b]: say(state, wordIn(secret(state), "hr")) });
      expect([of(state, a).order, of(state, b).order]).toEqual([1, 1]);
    }
  });

  it("let a whole match in Croatian end, with bots that guess in Croatian", () => {
    const croatian = new Set(DOODLES.map((w) => wordIn(w, "hr")));
    let solved = 0;
    for (const count of [3, 6, 8]) {
      const { result: end } = playMatch(game, {
        setup: { ...setup(count, 5), lang: "hr" },
        eachStep: ({ state }) => {
          for (const p of state.players) {
            if (p.guess && p.guess.text !== "•••") expect(croatian).toContain(p.guess.text);
            if (p.solvedAt !== null) solved++;
          }
        },
      });
      expect(end?.map((r) => r.place)).toEqual(Array.from({ length: count }, (_, i) => i + 1));
    }
    expect(solved).toBeGreaterThan(0);
  });
});
