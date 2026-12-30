import { type Action, type GameEvent, type Input, input } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import game from "./index.ts";
import {
  create,
  GUESSES,
  type Guess,
  othersOf,
  type Player,
  playerAt,
  result,
  type State,
  shown,
  step,
  taskOf,
  writeId,
  writerOf,
} from "./sim/index.ts";
import { QUESTIONS } from "./sim/questions.ts";
import { RULES } from "./sim/rules.ts";
import { guessesAt, landed, landsAt, payAt } from "./timing.ts";

const people = (count: number, seed = 1, length: "quick" | "full" = "full") => {
  const all = setup(count, seed, length);
  return { ...all, seats: all.seats.map((s) => ({ ...s, bot: false })) };
};

function run(state: State, until: State["phase"]): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < 60 * 120 && state.phase !== until; i++) step(state, [], (e) => events.push(e));
  expect(state.phase).toBe(until);
  return events;
}

const at = (state: State, seat: number) => playerAt(state, seat) as Player;
function send(state: State, seat: number, action: Action): GameEvent[] {
  const events: GameEvent[] = [];
  const inputs: Input[] = [];
  inputs[seat] = input({ actions: [action] });
  step(state, inputs, (e) => events.push(e));
  return events;
}
const choose = (state: State, seat: number, value: number) =>
  send(state, seat, { type: "choice", id: taskOf(state, at(state, seat))?.id ?? "", value });
const vote = (state: State, seat: number, target: number) => choose(state, seat, othersOf(state, seat).indexOf(target));

/** A match at the start of the vote. */
function voting(count = 4, options = {}): State {
  const state = create({ ...people(count), ...options });
  run(state, "vote");
  return state;
}

/** Everybody gives these two votes and this guess. */
function round(state: State, votes: [number, number][], guesses: Guess[], tips: number[] = []): void {
  votes.forEach((two, seat) => {
    for (const target of two) vote(state, seat, target);
    choose(state, seat, GUESSES.indexOf(guesses[seat] as Guess));
    if (tips[seat] !== undefined) choose(state, seat, tips[seat]);
  });
  run(state, "reveal");
}

const scores = (state: State) => state.players.map((p) => p.score);

describe("voting", () => {
  it("asks for two votes and then for a guess", () => {
    const state = voting();
    expect(taskOf(state, at(state, 0))?.kind).toBe("vote");
    vote(state, 0, 1);
    expect(taskOf(state, at(state, 0))?.kind).toBe("vote");
    vote(state, 0, 1);
    expect(taskOf(state, at(state, 0))?.kind).toBe("guess");
    choose(state, 0, 2);
    expect(at(state, 0)).toMatchObject({ votes: [1, 1], guess: "none" });
    expect(taskOf(state, at(state, 0))).toBeNull();
  });

  it("offers everybody but oneself", () => {
    const state = voting(5);
    for (const { seat } of state.players) {
      const layout = game.controls(state, seat, "en");
      const seats = layout.kind === "choices" ? layout.options.map((o) => (typeof o === "string" ? -1 : o.seat)) : [];
      expect(seats).toHaveLength(4);
      expect(seats).not.toContain(seat);
    }
  });

  it("takes a tap only once, and no answer that does not exist", () => {
    const state = voting();
    const id = taskOf(state, at(state, 0))?.id as string;
    vote(state, 0, 2);
    // The same tap again, from a slow phone, is not the second vote.
    send(state, 0, { type: "choice", id, value: 0 });
    expect(at(state, 0).votes).toEqual([2]);
    choose(state, 0, 9);
    choose(state, 0, -1);
    expect(at(state, 0).votes).toEqual([2]);
  });

  it("never tells the TV or another phone who voted for whom", () => {
    const state = voting();
    for (const event of vote(state, 0, 3)) expect(event.seat).toBeUndefined();
    for (const event of vote(state, 0, 3)) expect(event.seat).toBeUndefined();
    const before = JSON.stringify(game.controls(state, 1, "en"));
    vote(state, 2, 1);
    expect(JSON.stringify(game.controls(state, 1, "en"))).toBe(before);
  });

  it("is over soon after the last answer, and does not wait long for one person", () => {
    const state = voting();
    for (const seat of [0, 1, 2]) {
      for (const target of othersOf(state, seat).slice(0, 2)) vote(state, seat, target);
      choose(state, seat, 0);
    }
    step(state, [], () => {});
    expect(state.clock).toBeLessThanOrEqual(RULES.lastVoter);
    for (const target of [0, 1]) vote(state, 3, target);
    choose(state, 3, 0);
    for (let i = 0; i < 60; i++) step(state, [], () => {});
    expect(state.phase).toBe("reveal");
  });

  it("goes on without votes when nobody answers", () => {
    const state = voting();
    run(state, "reveal");
    expect(state.landings).toEqual([]);
    expect(scores(state)).toEqual([0, 0, 0, 0]);
    expect(state.players.map((p) => p.truth)).toEqual(["none", "none", "none", "none"]);
  });
});

describe("points", () => {
  it("pays three for the most and for none, and one for some", () => {
    const state = voting();
    // Seat 1 gets five, seat 0 two, seat 2 one, seat 3 none.
    round(
      state,
      [
        [1, 1],
        [0, 0],
        [1, 1],
        [1, 2],
      ],
      ["some", "most", "some", "none"],
    );
    expect(state.players.map((p) => p.got)).toEqual([2, 5, 1, 0]);
    expect(scores(state)).toEqual([1, 3, 1, 3]);
  });

  it("pays nothing for a wrong guess", () => {
    const state = voting();
    round(
      state,
      [
        [1, 1],
        [0, 0],
        [1, 1],
        [1, 2],
      ],
      ["most", "some", "none", "some"],
    );
    expect(scores(state)).toEqual([0, 0, 0, 0]);
  });

  it("counts a shared first place as the most, for each of them", () => {
    const state = voting();
    round(
      state,
      [
        [1, 1],
        [0, 0],
        [0, 1],
        [0, 1],
      ],
      ["most", "most", "none", "some"],
    );
    expect(state.players.map((p) => p.got)).toEqual([4, 4, 0, 0]);
    expect(scores(state)).toEqual([3, 3, 3, 0]);
  });

  it("asks only in the last round who gets the most, and pays for the right name", () => {
    const state = voting(4, { length: "quick" });
    const votes: [number, number][] = [
      [1, 1],
      [0, 0],
      [1, 1],
      [1, 2],
    ];
    const wrong: Guess[] = ["most", "none", "none", "some"];
    for (let i = 1; i < RULES.quickRounds; i++) {
      round(state, votes, wrong);
      run(state, "vote");
    }
    // Oneself can be the answer, and seat 2 is wrong.
    round(state, votes, wrong, [1, 1, 0, 1]);
    expect(scores(state)).toEqual([3, 3, 0, 3]);
    run(state, "over");
  });

  it("pays nobody for a name when there was no vote", () => {
    const state = voting(3, { length: "quick" });
    state.round = state.rounds - 1;
    for (const p of state.players) p.tip = 0;
    run(state, "reveal");
    expect(scores(state)).toEqual([0, 0, 0]);
  });

  it("breaks a tie by right guesses, then by votes", () => {
    const state = voting(3);
    state.phase = "over";
    const set = (seat: number, part: Partial<Player>) => Object.assign(at(state, seat), part);
    set(0, { score: 3, right: 1, total: 9 });
    set(1, { score: 3, right: 3, total: 1 });
    set(2, { score: 3, right: 1, total: 10 });
    expect(result(state)?.map((r) => r.seat)).toEqual([1, 2, 0]);
  });
});

describe("the show", () => {
  it("lets every pigeon land before the guesses, and the points come last", () => {
    for (const votes of [0, 1, 6, 16]) {
      expect(landed(votes, 0)).toBe(0);
      for (let i = 0; i < votes; i++) expect(landed(votes, landsAt(votes, i))).toBe(i + 1);
      expect(landed(votes, guessesAt(votes))).toBe(votes);
      expect(payAt(votes)).toBeGreaterThan(guessesAt(votes));
      expect(payAt(votes)).toBeLessThan(9);
    }
  });

  it("keeps the result off the phones until the TV has shown it", () => {
    const state = voting();
    for (const seat of [0, 1, 2, 3]) {
      for (const target of othersOf(state, seat).slice(0, 2)) vote(state, seat, target);
      choose(state, seat, 1);
    }
    run(state, "reveal");
    const secret = game.controls(state, 0, "en");
    while (state.age < payAt(state.landings.length) - 0.05) {
      expect(game.controls(state, 0, "en")).toEqual(secret);
      step(state, [], () => {});
    }
    for (let i = 0; i < 10; i++) step(state, [], () => {});
    expect(game.controls(state, 0, "en")).not.toEqual(secret);
  });
});

describe("questions from the list", () => {
  it("never come twice in a match, and new ones come before those that were seen", () => {
    const old = QUESTIONS.slice(0, QUESTIONS.length - 6).map((q) => q.id);
    const state = create({ ...people(3), seen: old });
    while (state.phase !== "over") step(state, [], () => {});
    const used = shown(state);
    expect(used).toHaveLength(8);
    expect(new Set(used).size).toBe(8);
    expect(used.slice(0, 6).some((id) => old.includes(id))).toBe(false);
    // Then the ones that were seen longest ago.
    expect(used.slice(6)).toEqual(old.slice(0, 2));
  });

  it("are shown to each phone in its own language", () => {
    const state = voting();
    const { question } = state;
    const { en, hr } = QUESTIONS.find((q) => question && "id" in question && q.id === question.id) ?? {};
    expect(game.controls(state, 0, "en")).toMatchObject({ word: en });
    expect(game.controls(state, 0, "hr")).toMatchObject({ word: hr });
  });

  it("are as many as the host wants", () => {
    expect(create({ ...people(4), options: { rounds: "12" } }).rounds).toBe(12);
    expect(create({ ...people(4), options: { rounds: "12" }, length: "quick" }).rounds).toBe(RULES.quickRounds);
  });
});

describe("questions by the players", () => {
  const own = { options: { questions: "own" } };
  const write = (state: State, value: string, draft = false) =>
    send(state, writerOf(state) as number, {
      type: "text",
      id: writeId(state),
      value,
      ...(draft ? { draft: true } : {}),
    });

  it("are written by a different player in each round, until everybody had a turn", () => {
    const state = create({ ...people(4), ...own });
    const writers: (number | null)[] = [];
    for (let i = 0; i < 8; i++) {
      run(state, "write");
      writers.push(writerOf(state));
      write(state, `Who is number ${i}?`);
      expect(state.question).toEqual({ text: `Who is number ${i}?`, by: writers[i] });
      run(state, "reveal");
    }
    expect([...writers.slice(0, 4)].sort()).toEqual([0, 1, 2, 3]);
    expect(writers.slice(4)).toEqual(writers.slice(0, 4));
  });

  it("are typed on one phone, while the others see whose turn it is", () => {
    const state = create({ ...people(3), ...own });
    const writer = writerOf(state) as number;
    for (const { seat, name } of state.players) {
      const layout = game.controls(state, seat, "en");
      expect(layout.kind).toBe(seat === writer ? "text" : "wait");
      if (seat !== writer) expect(JSON.stringify(layout)).toContain(at(state, writer).name);
      expect(name).not.toBe("");
    }
    // Nobody else can answer for the writer.
    send(state, (writer + 1) % 3, { type: "text", id: writeId(state), value: "Who am I?" });
    expect(state.phase).toBe("write");
  });

  it("come from the list when the writer wants one, or lets the time run out", () => {
    const state = create({ ...people(3), ...own });
    send(state, writerOf(state) as number, { type: "card", id: writeId(state), card: "" });
    expect(state.question).toHaveProperty("id");
    run(state, "write");
    run(state, "read");
    expect(state.question).toHaveProperty("id");
    expect(shown(state)).toHaveLength(2);
  });

  it("count without Send when time is up", () => {
    const state = create({ ...people(3), ...own });
    write(state, "Who sings in the bath?", true);
    run(state, "read");
    expect(state.question).toMatchObject({ text: "Who sings in the bath?" });
  });

  it("are refused when they are rude or empty, and can be written again", () => {
    const state = create({ ...people(3), ...own });
    for (const [text, why] of [
      ["Who is full of shit?", "rude"],
      [" \u2800 ?", "empty"],
    ] as const) {
      const before = writeId(state);
      expect(write(state, text).map((e) => e.type)).toEqual(["refused"]);
      expect(state.refused).toBe(why);
      expect(writeId(state)).not.toBe(before);
      expect(state.phase).toBe("write");
    }
    write(state, "Who is always early?");
    expect(state.phase).toBe("read");
    const free = create({ ...people(3), ...own, filter: false });
    write(free, "Who is full of shit?");
    expect(free.phase).toBe("read");
  });

  it("are cut to what fits on the TV", () => {
    const state = create({ ...people(3), ...own });
    write(state, "x".repeat(500));
    const { question } = state;
    expect(question && "text" in question ? question.text.length : 0).toBe(RULES.maxLength);
  });

  it("are never asked of bots, and a match of bots takes the list", () => {
    const some = people(4);
    const mixed = { ...some, seats: some.seats.map((s) => ({ ...s, bot: s.id > 1 })) };
    for (let seed = 1; seed < 9; seed++) expect([...create({ ...mixed, seed, ...own }).writers].sort()).toEqual([0, 1]);
    expect(create({ ...setup(4), ...own }).phase).toBe("read");
  });

  it("do not keep everybody waiting when the writer has left", () => {
    const { result, seconds } = playMatch(game, {
      setup: { ...people(4), ...own },
      eachStep: (match) => {
        for (const { id } of match.setup.seats) match.botSeats.add(id);
      },
    });
    expect(result).not.toBeNull();
    expect(seconds).toBeLessThan(420);
  });
});

describe("bots", () => {
  it("win clearly more often when they are hard", () => {
    let won = 0;
    const matches = 200;
    for (let seed = 1; seed <= matches; seed++) {
      const strong = seed % 4;
      const { result } = playMatch(
        { ...game, bot: (s, seat, _, rng) => game.bot(s, seat, seat === strong ? "hard" : "easy", rng) },
        { setup: setup(4, seed, "full") },
      );
      if (result?.[0]?.seat === strong) won++;
    }
    expect(won / matches).toBeGreaterThan(0.4);
    expect(won / matches).toBeLessThan(0.95);
  });
});
