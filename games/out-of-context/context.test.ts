import { type Action, type GameEvent, type Input, input, LANGS, STEP } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import game from "./index.ts";
import { CARD_IDS, cardOf, pickCards } from "./sim/cards.ts";
import {
  authorNow,
  create,
  DUEL_ID,
  fallback,
  guessId,
  type Player,
  playerAt,
  result,
  type State,
  shown,
  step,
  writeId,
} from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";
import { copies, tidy } from "./sim/text.ts";

const people = (count: number, seed = 1, length: "quick" | "full" = "full") => {
  const all = setup(count, seed, length);
  return { ...all, seats: all.seats.map((s) => ({ ...s, bot: false })) };
};

const send = (state: State, all: [seat: number, action: Action][]): GameEvent[] => {
  const inputs: Input[] = [];
  for (const [seat, action] of all) inputs[seat] = input({ actions: [action] });
  const events: GameEvent[] = [];
  step(state, inputs, (e) => events.push(e));
  return events;
};
const wait = (state: State, seconds: number) => {
  for (let i = 0; i < Math.round(seconds / STEP); i++) step(state, [], () => {});
};
/** Lets time pass until something is true. */
const until = (state: State, done: () => boolean) => {
  for (let i = 0; i < 60 * 300 && !done(); i++) step(state, [], () => {});
  expect(done()).toBe(true);
};
const at = (state: State, seat: number) => playerAt(state, seat) as Player;
const say = (state: State, seat: number, value: string, draft = false) =>
  send(state, [
    [seat, { type: "text", id: writeId(state, at(state, seat)), value, ...(draft ? { draft: true } : {}) }],
  ]);
const borrow = (state: State, seat: number) =>
  send(state, [[seat, { type: "card", id: writeId(state, at(state, seat)), card: "" }]]);

function writing(count = 4, options = {}): State {
  const state = create({ ...people(count), ...options });
  until(state, () => state.phase === "write");
  return state;
}

/** The first answer is up, and everybody wrote it without help. */
function guessing(count = 4): State {
  const state = writing(count);
  for (const p of state.players) say(state, p.seat, `Answer ${p.seat}`);
  until(state, () => state.phase === "guess");
  return state;
}

/** The first `right` others tap the right question and the rest a wrong one. Then the points are paid. */
function guess(state: State, right: number): Player {
  const author = authorNow(state);
  const others = state.players.filter((p) => p !== author);
  send(
    state,
    others.map((p, i) => [
      p.seat,
      { type: "choice", id: guessId(state), value: i < right ? author.asked : (author.asked + 1) % 3 },
    ]),
  );
  until(state, () => state.paid);
  return author;
}

describe("points", () => {
  it("pays the author for everybody who was wrong when somebody was right", () => {
    const state = guessing();
    const author = guess(state, 1);
    expect(state.verdict).toBe("fooled");
    expect(author.score).toBe(2 * RULES.fooled);
    const others = state.players.filter((p) => p !== author).map((p) => p.score);
    expect(others).toEqual([RULES.right, 0, 0]);
  });

  it("pays the author nothing when everybody was right: too easy", () => {
    const state = guessing();
    const author = guess(state, 3);
    expect(state.verdict).toBe("tooEasy");
    expect(author.score).toBe(0);
    expect(state.players.filter((p) => p !== author).every((p) => p.score === RULES.right)).toBe(true);
  });

  it("pays nobody when nobody was right: too far out", () => {
    const state = guessing();
    guess(state, 0);
    expect(state.verdict).toBe("tooFar");
    expect(state.players.map((p) => p.score)).toEqual([0, 0, 0, 0]);
  });

  it("counts whoever does not guess as wrong", () => {
    const state = guessing();
    const author = authorNow(state);
    const other = state.players.find((p) => p !== author) as Player;
    send(state, [[other.seat, { type: "choice", id: guessId(state), value: author.asked }]]);
    until(state, () => state.paid);
    expect(author.score).toBe(2 * RULES.fooled);
  });

  it("pays half for an answer that the game lent", () => {
    const state = writing();
    for (const p of state.players) borrow(state, p.seat);
    until(state, () => state.phase === "guess");
    const author = guess(state, 1);
    expect(author.lent).toBe(true);
    expect(author.score).toBe((2 * RULES.fooled) / 2);
  });

  it("counts double in the last round of a full match only", () => {
    const state = guessing();
    state.times = 2;
    const author = guess(state, 1);
    expect(author.score).toBe(4 * RULES.fooled);
    const last = create(people(4));
    until(last, () => last.round === last.rounds - 1);
    expect(last.times).toBe(RULES.lastCounts);
    expect(create(people(4, 1, "quick")).times).toBe(1);
  });

  it("does not let the author guess, nor anybody twice", () => {
    const state = guessing();
    const author = authorNow(state);
    const other = state.players.find((p) => p !== author) as Player;
    send(state, [[author.seat, { type: "choice", id: guessId(state), value: 0 }]]);
    send(state, [[other.seat, { type: "choice", id: guessId(state), value: 1 }]]);
    send(state, [[other.seat, { type: "choice", id: guessId(state), value: 2 }]]);
    expect(author.guess).toBeNull();
    expect(other.guess).toBe(1);
  });
});

describe("writing", () => {
  it("refuses three words of the own question, on that phone only", () => {
    const state = writing();
    const [me, other] = state.players as [Player, Player];
    me.questions[me.asked] = "What is under your bed?";
    const before = game.controls(state, other.seat, "en");
    const events = say(state, me.seat, "Dust is under your bed");
    expect(events).toContainEqual({ type: "refused", seat: me.seat, buzz: [me.seat] });
    expect(me.answer).toBeNull();
    expect(game.controls(state, me.seat, "en")).toMatchObject({ kind: "text", title: expect.stringMatching(/close/) });
    expect(game.controls(state, other.seat, "en")).toEqual(before);
    say(state, me.seat, "Dust under the bed");
    expect(me.answer).toBe("Dust under the bed");
  });

  it("compares words without capitals and accents, and counts each of them once", () => {
    expect(copies("ŠTO JE POD KREVETOM", "Što je pod tvojim krevetom?")).toBe(true);
    expect(copies("you you you", "What do you eat?")).toBe(false);
  });

  it("refuses rude words unless the host allows them", () => {
    const state = writing();
    say(state, 0, "Pure shit");
    expect(at(state, 0)).toMatchObject({ answer: null, refused: "rude" });
    const free = writing(4, { filter: false });
    say(free, 0, "Pure shit");
    expect(at(free, 0).answer).toBe("Pure shit");
  });

  it("takes what was typed when the time runs out, and lends an answer to whoever typed nothing", () => {
    const state = writing();
    say(state, 0, "half a sand", true);
    say(state, 1, "bullshit", true);
    until(state, () => state.phase === "guess");
    expect(at(state, 0)).toMatchObject({ answer: "Half a sand", lent: false });
    for (const seat of [1, 2]) {
      expect(at(state, seat).lent).toBe(true);
      expect(at(state, seat).answer).toBe(at(state, seat).ready);
    }
  });

  it("does not keep the others waiting for one person", () => {
    const state = writing();
    for (const seat of [0, 1, 2]) say(state, seat, "Fine");
    expect(state.clock).toBeLessThanOrEqual(RULES.lastWriter);
    say(state, 3, "Fine");
    wait(state, RULES.allDone + 0.1);
    expect(state.phase).toBe("guess");
  });

  it("shows answers without quotation marks of their own", () => {
    expect(tidy("  „hladna   pizza.“ ", "hr")).toBe("Hladna pizza");
    expect(tidy("čaj?", "cs")).toBe("Čaj?");
    expect([...tidy("x".repeat(99), "en")]).toHaveLength(RULES.maxLength);
  });
});

describe("secrets", () => {
  it("shows a player's own question on no other phone while people write", () => {
    const state = writing(8);
    for (const me of state.players)
      for (const other of state.players) {
        const phone = JSON.stringify(game.controls(state, other.seat, "en"));
        for (const question of me.questions) expect(phone.includes(question)).toBe(me === other);
      }
  });

  it("gives the right question away on no phone before the reveal", () => {
    const state = guessing();
    const author = authorNow(state);
    const phones = () => state.players.map((p) => game.controls(state, p.seat, "en"));
    const before = phones();
    author.asked = (author.asked + 1) % 3;
    expect(phones()).toEqual(before);
    state.phase = "reveal";
    const waiting = phones();
    author.asked = (author.asked + 1) % 3;
    expect(phones()).toEqual(waiting);
  });

  it("puts the questions in an order that says nothing", () => {
    const places = [0, 0, 0];
    for (let seed = 1; seed <= 400; seed++)
      for (const p of create(people(3, seed)).players) places[p.asked] = (places[p.asked] as number) + 1;
    for (const n of places) expect(n / 1200).toBeCloseTo(1 / 3, 1);
  });
});

describe("the decider", () => {
  function tie(state = guessing()): State {
    state.round = state.rounds - 1;
    state.turn = state.order.length - 1;
    state.phase = "reveal";
    state.paid = state.marked = true;
    state.players.forEach((p, i) => {
      p.score = i < 3 ? 10 : 4;
    });
    state.clock = 0;
    step(state, [], () => {});
    expect(state.phase).toBe("duel");
    return state;
  }
  const tap = (state: State, off = 0): Action => ({
    type: "choice",
    id: DUEL_ID,
    value: ((state.duel.card?.asked ?? 0) + off) % 3,
  });

  it("goes to the first right tap, and a wrong one is out", () => {
    const state = tie();
    send(state, [[0, tap(state)]]);
    expect(state.duel.winner, "nobody can tap while they read").toBeNull();
    wait(state, RULES.duelRead);
    send(state, [
      [0, tap(state, 1)],
      [3, tap(state)],
    ]);
    expect(state.duel).toMatchObject({ out: [0], winner: null });
    send(state, [[0, tap(state)]]);
    expect(state.duel.winner).toBeNull();
    send(state, [[2, tap(state)]]);
    until(state, () => state.phase === "over");
    expect(result(state)?.[0]).toMatchObject({ seat: 2, place: 1 });
  });

  it("falls to whoever fooled more people when nobody is right, and then to the lot", () => {
    const state = tie();
    at(state, 1).fooled = 2;
    expect(fallback(state)).toEqual({ seat: 1, why: "fooled" });
    until(state, () => state.phase === "over");
    expect(result(state)?.[0]?.seat).toBe(1);
    const equal = tie();
    for (const p of equal.players) p.fooled = 0;
    const said = fallback(equal);
    expect(said.why).toBe("lot");
    until(equal, () => equal.phase === "over");
    const lots = equal.players.slice(0, 3).map((p) => p.lot);
    expect(at(equal, result(equal)?.[0]?.seat as number).lot).toBe(Math.max(...lots));
    expect(result(equal)?.[0]?.seat, "the TV names the one who wins").toBe(said.seat);
  });

  it("decides two right taps in one step by the lot, whatever the seats", () => {
    for (const lots of [
      [2, 1],
      [1, 2],
    ] as const) {
      const state = tie();
      [at(state, 0).lot, at(state, 1).lot] = lots;
      wait(state, RULES.duelRead);
      send(state, [
        [0, tap(state)],
        [1, tap(state)],
      ]);
      expect(state.duel.winner).toBe(lots[0] > lots[1] ? 0 : 1);
    }
  });
});

describe("cards", () => {
  it("never come twice in a match, and seen ones wait", () => {
    for (const count of [3, 4, 5, 8]) {
      const { deck, rounds } = create(people(count));
      expect(new Set(deck).size).toBe(rounds * count + 1);
    }
    const seen = CARD_IDS.slice(0, 40);
    const { deck } = create({ ...people(3), seen });
    expect(deck.slice(0, 8).some((id) => seen.includes(id))).toBe(false);
    expect(deck.slice(8), "then the oldest").toEqual(seen.slice(0, 2));
  });

  it("are remembered once a round has shown them", () => {
    const state = create(people(4));
    expect(shown(state)).toEqual(state.deck.slice(0, 4));
  });

  it("are enough, in every language", () => {
    expect(CARD_IDS.length).toBeGreaterThanOrEqual(45);
    for (const lang of LANGS) for (const id of CARD_IDS) expect(cardOf(id, lang).questions).toHaveLength(3);
    expect(pickCards({ s: 1 }, 17, CARD_IDS)).toHaveLength(17);
  });
});

it("keeps eight people below eight minutes, even when nobody touches a phone", () => {
  const { seconds } = playMatch(game, { setup: people(8) });
  expect(seconds).toBeLessThan(480);
});

it("rewards the better guesser", () => {
  let won = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const all = setup(4, seed, "full");
    const strong = seed % 4;
    const { result: end } = playMatch(game, {
      setup: { ...all, seats: all.seats.map((s) => ({ ...s, bot: s.id !== strong })) },
      skill: "easy",
      human: (match, seat) => game.bot(match.state, seat, "hard", match.state.rng),
    });
    if (end?.[0]?.seat === strong) won++;
  }
  expect(won / 200).toBeGreaterThan(0.33);
});
