import { createRng, type GameEvent, type Input, input, LANGS, NO_INPUT } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import game from "./index.ts";
import {
  choicesFor,
  create,
  type Duel,
  duelNow,
  type Entry,
  inDecider,
  playerAt,
  result,
  type State,
  shown,
  step,
  taskOf,
  voteId,
} from "./sim/index.ts";
import { pairsIn } from "./sim/pairs.ts";
import { packLang, packOf } from "./sim/prompts.ts";
import { RULES } from "./sim/rules.ts";

const people = (count: number, seed = 1, length: "quick" | "full" = "full") => {
  const all = setup(count, seed, length);
  return { ...all, seats: all.seats.map((s) => ({ ...s, bot: false })) };
};

function run(state: State, until: State["phase"], audience: readonly number[] = []): GameEvent[] {
  const events: GameEvent[] = [];
  const inputs: Input[] = [];
  for (const seat of audience) inputs[seat] = NO_INPUT;
  for (let i = 0; i < 60 * 200 && state.phase !== until; i++) step(state, inputs, (e) => events.push(e));
  expect(state.phase).toBe(until);
  return events;
}

/** A match of people at the start of Write. */
function writing(count = 4, options = {}): State {
  const state = create({ ...people(count), ...options });
  run(state, "write");
  return state;
}

const one = (state: State, seat: number, action: Input["actions"][number]) => {
  const inputs: Input[] = [];
  inputs[seat] = input({ actions: [action] });
  step(state, inputs, () => {});
};
const task = (state: State, seat: number) => taskOf(state, seat) as NonNullable<ReturnType<typeof taskOf>>;
const say = (state: State, seat: number, value: string, draft = false) =>
  one(state, seat, { type: "text", id: task(state, seat).id, value, ...(draft ? { draft: true } : {}) });
const reheat = (state: State, seat: number) => one(state, seat, { type: "card", id: task(state, seat).id, card: "" });
const score = (state: State, seat: number) => playerAt(state, seat)?.score;

/** Puts these answers into the first duel, null for none, and goes to the vote or to its result. */
function meet(
  state: State,
  answers: (string | null)[],
  until: "vote" | "result" = "vote",
  audience: number[] = [],
): Duel {
  const duel = state.duels[0] as Duel;
  duel.entries.forEach((e, i) => {
    const answer = answers[i];
    e.lines = answer ? [answer] : [];
  });
  run(state, until, audience);
  return duel;
}

const voters = (state: State) => state.players.map((p) => p.seat).filter((s) => choicesFor(state, s).length > 0);
/** Votes for the entry, seen from the seat's own list of choices. */
const vote = (state: State, seat: number, entry: number) =>
  one(state, seat, { type: "choice", id: voteId(state), value: choicesFor(state, seat).indexOf(entry) });

describe("who meets whom", () => {
  it("gives everybody two prompts with one rival each, and new rivals where it can", () => {
    for (const count of [3, 4, 5, 6, 7, 8])
      for (let seed = 1; seed < 8; seed++) {
        const state = create(people(count, seed));
        const first = state.duels.map((d) => d.entries.map((e) => e.seat));
        expect(first).toHaveLength(count);
        for (const { seat } of state.players) expect(first.flat().filter((s) => s === seat)).toHaveLength(2);
        for (const group of first) expect(new Set(group).size).toBe(2);
        run(state, "scores");
        run(state, "write");
        const again = state.duels.map((d) => d.entries.map((e) => e.seat));
        const met = first.flatMap(pairsIn);
        const repeated = again.flatMap(pairsIn).filter((p) => met.includes(p));
        if (count >= 6) expect(repeated).toHaveLength(0);
        expect(again).toHaveLength(count);
      }
  });

  it("ends with one prompt for all, with three answers and a different ready set for each", () => {
    for (const count of [3, 4, 7, 8]) {
      const state = create(people(count));
      state.round = 1;
      run(state, "scores");
      run(state, "write");
      expect(state.duels).toHaveLength(1);
      const { entries, lines } = duelNow(state);
      expect(lines).toBe(3);
      expect(entries.map((e) => e.seat).sort()).toEqual(state.players.map((p) => p.seat));
      expect(new Set(entries.map((e) => [...e.ready].sort().join("/"))).size).toBe(count);
      for (const e of entries) expect(new Set(e.ready).size).toBe(3);
    }
  });

  it("plays as many duel rounds as the host wants, with double time if asked", () => {
    const state = create({ ...people(4), options: { duels: "3", time: "long" } });
    expect(state.rounds).toBe(4);
    run(state, "write");
    expect(state.clock).toBeCloseTo(180, 0);
  });

  it("never asks players about themselves", () => {
    for (let seed = 1; seed < 40; seed++) {
      const state = create(people(5, seed));
      for (const duel of state.duels) {
        expect(duel.prompt).not.toContain("{name}");
        for (const e of duel.entries) expect(duel.prompt).not.toContain(`${playerAt(state, e.seat)?.name} `);
      }
    }
  });
});

describe("writing", () => {
  it("shows both prompts one after another, then lets the player rest", () => {
    const state = writing();
    const first = task(state, 0);
    expect(game.controls(state, 0, "en")).toMatchObject({ kind: "text", word: first.duel.prompt, id: first.id });
    say(state, 0, "one");
    expect(task(state, 0).duel).not.toBe(first.duel);
    // The same tap again, from a slow phone, does not answer the second prompt.
    one(state, 0, { type: "text", id: first.id, value: "one" });
    expect(task(state, 0).entry.lines).toEqual([]);
    say(state, 0, "two");
    expect(taskOf(state, 0)).toBeNull();
    expect(game.controls(state, 0, "en").kind).toBe("wait");
  });

  it("refuses rude words only while the filter is on, and says so on that phone", () => {
    const strict = writing();
    say(strict, 0, "shit");
    expect(task(strict, 0).entry).toMatchObject({ refused: "rude", lines: [] });
    expect(JSON.stringify(game.controls(strict, 0, "en"))).toContain("friendly");
    const loose = writing(4, { filter: false });
    say(loose, 0, "shit");
    expect(loose.duels.flatMap((d) => d.entries).find((e) => e.lines[0] === "Shit")?.seat).toBe(0);
  });

  it("takes what was typed when time is up, unless it is rude", () => {
    const state = writing();
    const [a, b] = [task(state, 0).entry, task(state, 1).entry];
    say(state, 0, "half a jok", true);
    say(state, 1, "fuck", true);
    run(state, "read");
    expect(a.text).toBe("Half a jok");
    expect(b.text).toBe("");
  });

  it("fills in a joke of the game for half of the points", () => {
    const state = writing();
    const { entry, duel } = task(state, 0);
    reheat(state, 0);
    expect(entry).toMatchObject({ reheated: true, lines: entry.ready });
    expect(duel.entries.map((e) => e.ready[0]).filter((r, i, all) => all.indexOf(r) !== i)).toEqual([]);
  });

  it("keeps lines of the player when only the rest of a set is reheated", () => {
    const state = create(people(4));
    state.round = 1;
    run(state, "scores");
    run(state, "write");
    const { entry } = task(state, 2);
    say(state, 2, "mine");
    reheat(state, 2);
    expect(entry.lines).toEqual(["Mine", ...entry.ready.slice(1)]);
    expect(entry.reheated).toBe(true);
  });

  it("leaves a half-written joke alone while its writer is away", () => {
    const state = writing();
    say(state, 0, "my own great jo", true);
    const { entry } = task(state, 0);
    const other = state.duels.flatMap((d) => d.entries).find((e) => e.seat === 0 && e !== entry) as Entry;
    const rng = createRng(1);
    while (state.phase === "write") {
      const inputs: Input[] = [];
      inputs[0] = game.bot(state, 0, "normal", rng);
      step(state, inputs, () => {});
    }
    expect(entry).toMatchObject({ text: "My own great jo", reheated: false });
    expect(other).toMatchObject({ reheated: true, lines: other.ready });
  });

  it("does not keep fast writers waiting, but does not hurry a person who plays with bots", () => {
    const state = writing();
    for (const seat of [0, 1, 2]) for (const _ of [0, 1]) say(state, seat, "x");
    expect(state.clock).toBeLessThanOrEqual(RULES.lastWriter);
    const all = setup(4, 1, "full");
    const alone = create({ ...all, seats: all.seats.map((s) => ({ ...s, bot: s.id > 0 })) });
    run(alone, "write");
    for (const seat of [1, 2, 3]) for (const _ of [0, 1]) say(alone, seat, "x");
    expect(alone.clock).toBeGreaterThan(RULES.lastWriter);
  });
});

describe("votes and points", () => {
  it("lets everybody but the writers vote, once, and never says who voted", () => {
    const state = writing(5);
    const duel = meet(state, ["a", "b"]);
    const writers = duel.entries.map((e) => e.seat);
    expect(voters(state).sort()).toEqual([0, 1, 2, 3, 4].filter((s) => !writers.includes(s)));
    for (const seat of writers) {
      expect(game.controls(state, seat, "en").kind).toBe("wait");
      one(state, seat, { type: "choice", id: voteId(state), value: 0 });
    }
    expect(duel.entries.flatMap((e) => e.votes)).toEqual([]);
    const [first] = voters(state) as [number];
    vote(state, first, 1);
    vote(state, first, 0);
    expect(duel.entries.map((e) => e.votes)).toEqual([[], [first]]);
  });

  it("pays 10 for a percent and 100 for the win", () => {
    const state = writing(6);
    const duel = meet(state, ["a", "b"]);
    const [p, q, r, s] = voters(state) as [number, number, number, number];
    for (const seat of [p, q, r]) vote(state, seat, 0);
    vote(state, s, 1);
    run(state, "result");
    expect(duel).toMatchObject({
      ending: "won",
      entries: [
        { percent: 75, points: 850 },
        { percent: 25, points: 250 },
      ],
    });
    expect(score(state, (duel.entries[0] as Entry).seat)).toBe(850);
  });

  it("pays 250 instead of 100 for every vote, but one vote alone is no sweep", () => {
    const state = writing(4);
    const duel = meet(state, ["a", "b"]);
    for (const seat of voters(state)) vote(state, seat, 1);
    run(state, "result");
    expect(duel).toMatchObject({ ending: "sweep", entries: [{ points: 0 }, { points: 1250 }] });
    const small = writing(3);
    const only = meet(small, ["a", "b"]);
    for (const seat of voters(small)) vote(small, seat, 1);
    run(small, "result");
    expect(only).toMatchObject({ ending: "won", entries: [{ points: 0 }, { points: 1100 }] });
  });

  it("splits a tie without a bonus, and halves what was reheated", () => {
    const state = writing(4);
    (state.duels[0] as Duel).entries[0]!.reheated = true;
    const duel = meet(state, ["a", "b"]);
    voters(state).forEach((seat, i) => {
      vote(state, seat, i);
    });
    run(state, "result");
    expect(duel).toMatchObject({ ending: "tied", entries: [{ points: 250 }, { points: 500 }] });
  });

  it("pays nothing for the same joke, and does not ask for votes", () => {
    const state = writing(4);
    const duel = meet(state, ["The Čevap!", "cevaps"], "result");
    expect(duel).toMatchObject({ ending: "same", open: [], entries: [{ points: 0 }, { points: 0 }] });
  });

  it("gives everything to the only answer, and nothing when there is none", () => {
    const state = writing(4);
    expect(meet(state, [null, "b"], "result")).toMatchObject({
      ending: "alone",
      entries: [{ points: 0 }, { points: 1000 }],
    });
    expect(meet(writing(4), [null, null], "result")).toMatchObject({ ending: "nobody" });
  });

  it("pays 850 for three of four votes and the win", () => {
    const state = writing(6);
    const duel = meet(state, ["a", "b"]);
    voters(state).forEach((seat, i) => void vote(state, seat, i < 3 ? 0 : 1));
    run(state, "result");
    expect(duel.entries.map((e) => e.points)).toEqual([850, 250]);
  });

  it("counts later duels double, and pays only for votes in the last round", () => {
    for (const [round, points] of [
      [0, 1250],
      [1, 2500],
      [2, 2000],
    ] as const) {
      const state = writing(4);
      state.round = round;
      const duel = meet(state, ["a", "b"]);
      for (const seat of voters(state)) vote(state, seat, 0);
      run(state, "result");
      expect(duel.entries[0]?.points).toBe(points);
    }
  });

  it("lets everybody vote in the last round, but never for themselves", () => {
    const state = create(people(3));
    state.round = 1;
    run(state, "scores");
    run(state, "write");
    for (const seat of [0, 1, 2]) for (const line of ["a", "b", "c"]) say(state, seat, `${line}${seat}`);
    run(state, "vote");
    for (const seat of [0, 1, 2]) {
      const choices = choicesFor(state, seat);
      expect(choices).toHaveLength(2);
      expect(choices.map((i) => duelNow(state).entries[i]?.seat)).not.toContain(seat);
    }
  });
});

describe("audience", () => {
  it("votes like the players", () => {
    const state = writing(3);
    const duel = meet(state, ["a", "b"], "vote", [8, 9]);
    const [player] = voters(state) as [number];
    expect(game.controls(state, 8, "en")).toMatchObject({ kind: "choices", options: ["a", "b"] });
    const inputs: Input[] = [];
    inputs[8] = inputs[9] = input({ actions: [{ type: "choice", id: voteId(state), value: 0 }] });
    inputs[player] = input({ actions: [{ type: "choice", id: voteId(state), value: 1 }] });
    step(state, inputs, () => {});
    run(state, "result", [8, 9]);
    expect(duel).toMatchObject({
      entries: [
        { percent: 67, points: 770 },
        { percent: 33, points: 330 },
      ],
    });
    expect(playerAt(state, (duel.entries[0] as Entry).seat)?.fromAudience).toBe(2);
  });

  it("does not hold up the match when it does not vote", () => {
    const state = writing(4);
    meet(state, ["a", "b"], "vote", [8]);
    for (const seat of voters(state)) vote(state, seat, 0);
    const inputs: Input[] = [];
    inputs[8] = NO_INPUT;
    step(state, inputs, () => {});
    expect(state.clock).toBeLessThanOrEqual(RULES.audience);
  });
});

describe("the end", () => {
  it("writes a tie at the top out, and the vote decides", () => {
    const state = create(people(4, 3, "quick"));
    run(state, "write");
    run(state, "result");
    state.at = state.duels.length - 1;
    for (const p of state.players) p.score = p.seat < 2 ? 500 : 0;
    run(state, "intro");
    expect(inDecider(state)).toBe(true);
    run(state, "write");
    say(state, 0, "a");
    say(state, 1, "b");
    expect(game.controls(state, 2, "en").kind).toBe("wait");
    run(state, "vote");
    const winner = duelNow(state).entries.findIndex((e) => e.seat === 1);
    for (const seat of [2, 3]) vote(state, seat, winner);
    run(state, "over");
    expect(result(state)?.find((r) => r.place === 1)?.seat).toBe(1);
    expect(score(state, 1)).toBe(500);
  });

  it("gives everybody in a large decider a different ready answer", () => {
    const state = create(people(6, 3, "quick"));
    run(state, "write");
    run(state, "result");
    state.at = state.duels.length - 1;
    for (const p of state.players) p.score = 500;
    run(state, "write");
    const ready = duelNow(state).entries.map((e) => e.ready[0]);
    expect(ready).toHaveLength(6);
    expect(new Set(ready).size).toBe(6);
    expect(ready).not.toContain(undefined);
  });

  it("ends when nobody touches a phone, also with a tie of all players", () => {
    for (const count of [3, 8]) {
      const state = create(people(count));
      for (let i = 0; i < 60 * 900 && !result(state); i++) step(state, [], () => {});
      expect(result(state)).not.toBeNull();
    }
  });

  it("takes less than ten minutes with bots", () => {
    for (const count of [3, 5, 8]) {
      const { seconds } = playMatch(game, { setup: setup(count, 2, "full") });
      expect(seconds).toBeGreaterThan(120);
      expect(seconds).toBeLessThan(600);
    }
  });

  it("does not repeat prompts, in a match or in the next one", () => {
    const play = (seed: number, seen: string[]) => {
      let last: State | undefined;
      playMatch(game, {
        setup: { ...setup(8, seed, "full"), seen },
        eachStep: (match) => {
          last = match.state as State;
        },
      });
      return shown(last as State);
    };
    const used = play(5, []);
    expect(new Set(used).size).toBe(used.length);
    expect(play(6, used).filter((id) => used.includes(id))).toEqual([]);
  });
});

it.each(LANGS)("the pack for a TV in %s is long enough", (lang) => {
  const { prompts, sets } = packOf(packLang(lang));
  expect(prompts.length).toBeGreaterThanOrEqual(100);
  expect(sets.length).toBeGreaterThanOrEqual(20);
});
