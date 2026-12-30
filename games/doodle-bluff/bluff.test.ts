import {
  type Action,
  createRng,
  type GameEvent,
  type Input,
  inLang,
  input,
  MAX_SEATS,
  type MatchSetup,
  NO_INPUT,
  STEP,
} from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import game from "./index.ts";
import {
  artistOf,
  type Card,
  choicesFor,
  create,
  drawId,
  duelId,
  fallen,
  offersNow,
  type Phase,
  type Player,
  payAt,
  pickId,
  playerAt,
  result,
  type State,
  secret,
  step,
  voteId,
  writeId,
  writers,
} from "./sim/index.ts";
import { PROMPTS, pickPrompts } from "./sim/prompts.ts";
import { RULES } from "./sim/rules.ts";
import { saysTruth, tidy } from "./sim/titles.ts";

type Acts = Record<number, Action[]>;

const people = (count: number, more: Partial<MatchSetup> = {}): State => {
  const s = setup(count, 3, "full");
  return create({ ...s, seats: s.seats.map((x) => ({ ...x, bot: false })), ...more });
};

/** One step with these actions. Returns the events. */
function act(state: State, acts: Acts = {}): GameEvent[] {
  const inputs: Input[] = Array.from({ length: MAX_SEATS }, (_, i) =>
    acts[i] ? input({ actions: acts[i] as Action[] }) : NO_INPUT,
  );
  const events: GameEvent[] = [];
  step(state, inputs, (e) => events.push(e));
  return events;
}

function until(state: State, phase: Phase, limit = 90): void {
  for (let t = 0; state.phase !== phase; t += STEP) {
    if (t > limit) throw new Error(`stuck in ${state.phase}`);
    act(state);
  }
}

const say = (state: State, seat: number, value: string, draft = false): Acts => ({
  [seat]: [
    { type: "text", id: writeId(state, playerAt(state, seat) as Player), value, ...(draft ? { draft: true } : {}) },
  ],
});

const voteFor = (state: State, seat: number, match: (c: Card) => boolean): Action => ({
  type: "choice",
  id: voteId(state),
  value: choicesFor(state, seat).findIndex((i) => match(state.cards[i] as Card)),
});

const line = (state: State, ...points: number[]): Action => ({ type: "stroke", id: drawId(state), points });

/** Goes to the vote of the first drawing. Everyone has written "Lie <seat>". */
function voting(count: number, more: Partial<MatchSetup> = {}): State {
  const state = people(count, more);
  until(state, "draw");
  for (const p of writers(state)) act(state, say(state, p.seat, `Lie ${p.seat}`));
  until(state, "vote");
  return state;
}

describe("drawing and writing", () => {
  it("lets only the artist choose, and shows the secret to nobody else", () => {
    const state = people(4);
    const artist = artistOf(state) as number;
    const other = (writers(state)[0] as Player).seat;
    act(state, { [other]: [{ type: "choice", id: pickId(state), value: 1 }] });
    expect(state.phase).toBe("pick");
    const second = offersNow(state)[1];
    act(state, { [artist]: [{ type: "choice", id: pickId(state), value: 1 }] });
    expect(state.phase).toBe("draw");
    expect(secret(state).id).toBe(second);
    for (const lang of ["en", "hr"] as const) {
      const words = inLang(secret(state).words, lang).text;
      for (const p of state.players) {
        const screen = JSON.stringify(game.controls(state, p.seat, lang));
        expect(screen.toLowerCase().includes(words.toLowerCase())).toBe(p.seat === artist);
      }
    }
  });

  it("puts lines on the wall from the artist only", () => {
    const state = people(4);
    until(state, "draw");
    const artist = artistOf(state) as number;
    const other = (writers(state)[0] as Player).seat;
    act(state, { [other]: [line(state, 0.1, 0.1, 0.2, 0.2)] });
    expect(state.page.strokes).toHaveLength(0);
    act(state, { [artist]: [line(state, 0.1, 0.1, 0.2, 0.2), line(state, 0.2, 0.2, 0.3, 0.3)] });
    expect(state.page.strokes).toEqual([[0.1, 0.1, 0.2, 0.2, 0.3, 0.3]]);
    act(state, { [artist]: [line(state)] });
    expect(state.page.strokes).toHaveLength(0);
  });

  it("refuses the truth, rude words and empty titles on that phone only", () => {
    const state = people(4);
    until(state, "draw");
    const [a, b] = writers(state) as [Player, Player];
    act(state, say(state, a.seat, `The ${secret(state).words.en.text}!`));
    expect(a).toMatchObject({ refused: "true", title: null, sends: 1 });
    act(state, say(state, a.seat, inLang(secret(state).words, "hr").text));
    expect(a.refused).toBe("true");
    act(state, say(state, a.seat, "shit happens"));
    expect(a.refused).toBe("rude");
    act(state, say(state, a.seat, "..."));
    expect(a.refused).toBe("empty");
    expect(b.refused).toBeNull();
    act(state, say(state, a.seat, "“the grand Opening.”"));
    expect(a).toMatchObject({ refused: null, title: "GRAND OPENING" });
    expect(game.controls(state, a.seat, "en").kind, "five titles are enough").toBe("wait");
  });

  it("allows rude titles when the host switches the filter off", () => {
    const state = people(4, { filter: false });
    until(state, "draw");
    const [a] = writers(state) as [Player];
    act(state, say(state, a.seat, "shit happens"));
    expect(a.title).toBe("SHIT HAPPENS");
  });

  it("uses what was typed when the clock ends, and writes for those who wrote nothing", () => {
    const state = people(4);
    until(state, "draw");
    const [a, b, c] = writers(state) as [Player, Player, Player];
    act(state, say(state, a.seat, "half a tho", true));
    act(state, say(state, b.seat, secret(state).words.en.text, true));
    until(state, "vote");
    expect(a).toMatchObject({ title: "HALF A THO", understudy: false });
    expect(b.understudy && c.understudy, "a draft of the truth does not count").toBe(true);
    expect(state.cards).toHaveLength(5);
    expect(state.cards.filter((card) => card.truth)).toHaveLength(1);
  });

  it("speaks the language of the TV on the wall, and of each phone in the hand", () => {
    const state = people(3, { lang: "hr" });
    until(state, "vote");
    const { words } = secret(state);
    expect(state.cards.find((c) => c.truth)?.text).toBe(tidy(inLang(words, "hr").text, "hr"));
    expect(game.controls(state, artistOf(state) as number, "en")).toMatchObject({
      word: words.en.text,
    });
  });
});

describe("the vote", () => {
  it("never offers people their own title, and joins equal ones", () => {
    const state = people(5);
    until(state, "draw");
    const [a, b, c] = writers(state) as [Player, Player, Player];
    act(state, { ...say(state, a.seat, "Čudo!"), ...say(state, b.seat, "cudo") });
    act(state, say(state, c.seat, "Something else"));
    until(state, "vote");
    const shared = state.cards.find((card) => card.authors.includes(a.seat));
    expect(shared?.authors.sort()).toEqual([a.seat, b.seat].sort());
    for (const p of [a, b])
      expect(choicesFor(state, p.seat).every((i) => !state.cards[i]?.authors.includes(p.seat))).toBe(true);
    act(state, { [c.seat]: [voteFor(state, c.seat, (card) => card === shared)] });
    until(state, "reveal");
    expect([a.gained, b.gained]).toEqual([RULES.believed, RULES.believed]);
  });

  it("gives the artist three more lines, in as many pieces as they like, and no clean page", () => {
    const state = people(4);
    until(state, "draw");
    const seat = artistOf(state) as number;
    act(state, { [seat]: [line(state, 0.1, 0.1, 0.2, 0.1)] });
    until(state, "vote");
    act(state, { [seat]: [line(state)] });
    expect(state.page.strokes).toHaveLength(1);
    expect(game.controls(state, seat, "en")).toMatchObject({ kind: "draw", keep: true });
    for (let i = 2; i < 7; i++)
      act(state, { [seat]: [line(state, 0.1, i / 10, 0.2, i / 10), line(state, 0.2, i / 10, 0.3, i / 10)] });
    expect(state.page.strokes).toHaveLength(1 + RULES.extraLines);
    expect(state.page.strokes.at(-1)).toHaveLength(6);
  });

  it("pays the finder, the liar and the artist", () => {
    const state = voting(4);
    const [a, b, c] = writers(state) as [Player, Player, Player];
    act(state, {
      [a.seat]: [voteFor(state, a.seat, (card) => card.truth)],
      [b.seat]: [voteFor(state, b.seat, (card) => card.authors.includes(a.seat))],
      [c.seat]: [voteFor(state, c.seat, (card) => card.authors.includes(a.seat))],
    });
    until(state, "reveal", 2);
    expect(a.score).toBe(RULES.truth + 2 * RULES.believed);
    expect([b.score, c.score]).toEqual([0, 0]);
    expect(playerAt(state, artistOf(state) as number)?.score).toBe(RULES.artist[4]);
  });

  it("does not care about the order of seats in one step", () => {
    const play = (flip: boolean) => {
      const state = voting(4);
      const order = flip ? [...writers(state)].reverse() : writers(state);
      for (const p of order) act(state, { [p.seat]: [voteFor(state, p.seat, (card) => card.truth)] });
      until(state, "reveal", 2);
      return state.players.map((p) => p.score);
    };
    expect(play(false)).toEqual(play(true));
  });

  it("pays half for a title that the game wrote, and nobody for its own", () => {
    const state = people(4);
    until(state, "vote");
    const [a, b, c] = writers(state) as [Player, Player, Player];
    act(state, {
      [b.seat]: [voteFor(state, b.seat, (card) => card.authors.includes(a.seat))],
      [c.seat]: [voteFor(state, c.seat, (card) => !card.truth && card.authors.length === 0)],
    });
    until(state, "reveal");
    expect(state.players.reduce((sum, p) => sum + p.score, 0)).toBe(RULES.understudy);
    expect(a.score).toBe(RULES.understudy);
  });

  it("takes one vote each, and none for an old question", () => {
    const state = voting(4);
    const [a] = writers(state) as [Player];
    act(state, { [a.seat]: [{ type: "choice", id: "v99", value: 0 }] });
    expect(a.vote).toBeNull();
    act(state, { [a.seat]: [{ type: "choice", id: voteId(state), value: 0 }] });
    const first = a.vote;
    act(state, { [a.seat]: [{ type: "choice", id: voteId(state), value: 1 }] });
    expect(a.vote).toBe(first);
  });

  it("does not let one person keep the others waiting", () => {
    const state = voting(4);
    for (const p of writers(state).slice(1)) act(state, { [p.seat]: [voteFor(state, p.seat, (c) => c.truth)] });
    act(state);
    expect(state.clock).toBeLessThanOrEqual(RULES.lastVoter);
  });
});

describe("the reveal", () => {
  it("drops believed lies first and the truth last, and phones wait for the TV", () => {
    const state = voting(5);
    const [a, b, c, d] = writers(state) as [Player, Player, Player, Player];
    act(state, {
      [a.seat]: [voteFor(state, a.seat, (card) => card.authors.includes(b.seat))],
      [b.seat]: [voteFor(state, b.seat, (card) => card.authors.includes(a.seat))],
      [c.seat]: [voteFor(state, c.seat, (card) => card.authors.includes(a.seat))],
      [d.seat]: [voteFor(state, d.seat, (card) => card.truth)],
    });
    until(state, "reveal", 2);
    const cards = state.order.map((i) => state.cards[i] as Card);
    expect(cards.map((card) => (card.truth ? "truth" : card.authors[0]))).toEqual([b.seat, a.seat, "truth"]);
    const events: string[] = [];
    while (state.phase === "reveal") {
      if (state.age < payAt(state) - 0.1)
        expect(game.controls(state, a.seat, "en")).toMatchObject({ title: "Look at the TV" });
      events.push(...act(state).map((e) => e.type));
      expect(fallen(state)).toBeLessThanOrEqual(3);
    }
    expect(events).toEqual(["lie", "lie", "truth", "pay", "round"]);
  });

  it("counts double for the last drawing", () => {
    const state = voting(4);
    state.round = 3;
    state.taken = Array(4).fill(state.taken[0]);
    const [a] = writers(state) as [Player];
    act(state, { [a.seat]: [voteFor(state, a.seat, (card) => card.truth)] });
    until(state, "reveal");
    expect(a.score).toBe(RULES.truth * RULES.lastCounts);
  });
});

describe("a tie", () => {
  function tie(seats: number[]): State {
    const state = voting(5);
    until(state, "reveal");
    state.round = state.artists.length - 1;
    state.players.forEach((p) => {
      p.score = seats.includes(p.seat) ? 9 : 1;
    });
    until(state, "duel");
    return state;
  }
  const tap = (state: State, truth: boolean): Action => ({
    type: "choice",
    id: duelId(state),
    value: state.cards.findIndex((c) => c.truth === truth),
  });
  const open = (state: State) => {
    while (state.age < RULES.duelRead) act(state);
  };

  it("is won by the first right tap of a tied player", () => {
    const state = tie([1, 2, 3]);
    act(state, { 1: [tap(state, true)] });
    expect(state.duel.winner, "too early").toBeNull();
    open(state);
    act(state, { 0: [tap(state, true)], 1: [tap(state, false)] });
    expect(state.duel).toMatchObject({ out: [1], winner: null });
    act(state, { 1: [tap(state, true)], 2: [tap(state, true)] });
    expect(state.duel.winner).toBe(2);
    until(state, "over");
    expect(result(state)?.[0]?.seat).toBe(2);
  });

  it("is won by whoever is left when the others are wrong", () => {
    const state = tie([0, 4]);
    open(state);
    act(state, { 0: [tap(state, false)] });
    expect(state.duel.winner).toBe(4);
  });

  it("has one winner even when nobody ever taps", () => {
    const state = tie([0, 4]);
    until(state, "over");
    expect(state.duel.count).toBe(RULES.duels);
    expect(result(state)?.filter((r) => r.place === 1)).toHaveLength(1);
  });

  it("draws by itself", () => {
    const state = tie([0, 4]);
    open(state);
    expect(state.page.ink).toBeGreaterThan(20);
  });
});

describe("the match", () => {
  it("lets every bot write a title of its own", () => {
    playMatch(game, {
      setup: setup(8, 21, "full"),
      eachStep: ({ state }) => {
        if (state.phase === "vote") expect(state.cards).toHaveLength(8);
      },
    });
  });

  it("lets everyone draw equally often", () => {
    for (let n = 3; n <= 8; n++) {
      const { artists } = people(n);
      const turns = artists.map((a) => artists.filter((b) => a === b).length);
      expect(new Set(turns).size).toBe(1);
      expect(new Set(artists).size).toBe(n);
    }
  });

  it("is won more often by the better player", () => {
    let wins = 0;
    const matches = 120;
    for (let seed = 0; seed < matches; seed++) {
      const { result } = playMatch(
        { ...game, bot: (s, seat, _, rng) => game.bot(s, seat, seat === 1 ? "hard" : "easy", rng) },
        { setup: setup(4, seed) },
      );
      if (result?.[0]?.seat === 1) wins++;
    }
    expect(wins / matches).toBeGreaterThan(0.36);
  });

  it("does not repeat prompts while there are new ones", () => {
    const seen = PROMPTS.slice(0, 40).map((p) => p.id);
    expect(pickPrompts(createRng(1), 20, seen).filter((id) => seen.includes(id))).toEqual([]);
    const all = PROMPTS.map((p) => p.id);
    expect(pickPrompts(createRng(1), 5, all).sort()).toEqual(all.slice(0, 5).sort());
  });
});

describe("titles", () => {
  it("drops an article in English and keeps the same letter in Croatian", () => {
    expect(tidy("A big day", "en")).toBe("BIG DAY");
    expect(tidy("A što sad", "hr")).toBe("A ŠTO SAD");
  });

  it("knows when a title says the same as the secret", () => {
    const snail = PROMPTS.find((p) => p.id === "snail-late");
    if (!snail) throw new Error("missing");
    for (const same of [
      "snail late for work",
      "A late snail",
      "SNAILS LATE TO WORK AGAIN",
      "puž kasni na posao",
      "puz kasni",
      "snail late for wor",
    ])
      expect(saysTruth(tidy(same, "en"), snail), same).toBe(true);
    for (const other of ["snail", "late for school", "snail at the gym", "puž na moru", "работа"])
      expect(saysTruth(tidy(other, "en"), snail), other).toBe(false);
  });
});
