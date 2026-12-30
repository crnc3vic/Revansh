import { type Input, input, type Lang, NO_INPUT, type Side, type Skill, STEP } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { expect, it } from "vitest";
import game from "./index.ts";
import { MARK_COLORS } from "./phone.ts";
import {
  BOILER,
  checkClue,
  clueId,
  create,
  giverOf,
  guessersOf,
  guessId,
  leftOf,
  type Mark,
  numberId,
  PLAN_ID,
  result,
  type State,
  shown,
  sideOf,
  step,
} from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";

const people = (count: number, seed = 1, lang: Lang = "en") => {
  const all = setup(count, seed, "full");
  return { ...all, lang, seats: all.seats.map((s) => ({ ...s, bot: false })) };
};

/** Runs until the test on the state holds. */
function run(state: State, until: (s: State) => boolean, inputs: Input[] = []): void {
  for (let i = 0; i < 120 / STEP && !until(state); i++) step(state, inputs, () => {});
  expect(until(state), `still in ${state.phase}`).toBe(true);
}

const send = (state: State, seat: number, action: Input["actions"][number]) => {
  const inputs: Input[] = [];
  inputs[seat] = input({ actions: [action] });
  for (const g of state.guests) inputs[g.seat] ??= NO_INPUT;
  step(state, inputs, () => {});
};
const tap = (state: State, seat: number, tile: number) =>
  send(state, seat, { type: "card", id: guessId(state), card: tile < 0 ? "" : (state.tiles[tile]?.id as string) });

/** A match in which the first clue has been given. */
function guessing(count = 4, number = 2): State {
  const state = create(people(count));
  run(state, (s) => s.phase === "clue");
  const { seat } = giverOf(state, state.side);
  send(state, seat, { type: "text", id: clueId(state), value: "Xylograph" });
  send(state, seat, { type: "choice", id: numberId(state), value: number - 1 });
  expect(state.phase).toBe("guess");
  return state;
}
const find = (state: State, mark: Mark) => state.tiles.findIndex((t) => t.mark === mark && !t.open);
const other = (side: Side): Side => (side === 0 ? 1 : 0);
/** Everybody in the team wants this one. */
const agree = (state: State, tile: number) => {
  for (const seat of guessersOf(state, state.side)) tap(state, seat, tile);
  run(state, (s) => s.phase !== "guess");
};

it("deals 25 different words: 9, 8, 7 and one boiler", () => {
  for (const lang of ["en", "hr", "cs"] as const) {
    const state = create(people(4, 3, lang));
    expect(state.tiles).toHaveLength(25);
    expect(new Set(state.tiles.map((t) => t.word)).size).toBe(25);
    const count = (mark: Mark) => state.tiles.filter((t) => t.mark === mark).length;
    expect([count(state.side), count(other(state.side)), count(2), count(BOILER)]).toEqual([9, 8, 7, 1]);
  }
});

it("never tells a guesser, a helper or the wrong moment what a closed word is worth", () => {
  const colors = new RegExp(MARK_COLORS.join("|"), "i");
  const seen = { givers: 0, others: 0 };
  for (const lang of ["en", "hr", "cs"] as const)
    playMatch(game, {
      setup: { ...setup(8, 4, "full"), lang },
      audience: [9],
      eachStep: ({ state, steps }) => {
        if (steps % 20 !== 0) return;
        for (let seat = 0; seat < 10; seat++) {
          const text = JSON.stringify(game.controls(state, seat, lang));
          if (state.players.find((p) => p.seat === seat)?.giver) seen.givers += Number(colors.test(text));
          else {
            seen.others++;
            expect(text).not.toMatch(colors);
            expect(text).not.toMatch(/"(yours|theirs|boiler|nobody's|vaša|njihova|kotao|ničija)"/i);
          }
        }
      },
    });
  expect(seen.givers).toBeGreaterThan(50);
  expect(seen.others).toBeGreaterThan(1000);
});

it("refuses clues that are not one word, or too close to a closed word", () => {
  const state = create(people(4));
  Object.assign(state.tiles[0] as object, { word: "sunflower" });
  for (const clue of ["sun", "Sunflowers", "two words", "7", "🦊", "x", "shit"])
    expect(checkClue(state, clue), clue).not.toBeNull();
  expect(checkClue(state, "sun")).toEqual({ why: "close", word: "sunflower" });
  (state.tiles[0] as { open: boolean }).open = true;
  expect(checkClue(state, "sunflower"), "an open word is free again").toBeNull();

  const hr = create(people(4, 1, "hr"));
  Object.assign(hr.tiles[0] as object, { word: "kuća" });
  for (const clue of ["kuće", "KUCAMA", "kućica"]) expect(checkClue(hr, clue), clue).toMatchObject({ why: "close" });
});

it("keeps a refused clue from the board and lets the giver try again", () => {
  const state = create(people(4));
  run(state, (s) => s.phase === "clue");
  const { seat } = giverOf(state, state.side);
  send(state, seat, { type: "text", id: clueId(state), value: state.tiles[3]?.word as string });
  expect(state.word).toBeNull();
  expect(game.controls(state, seat, "en")).toMatchObject({ kind: "text", title: expect.stringMatching(/Too close/) });
  send(state, seat, { type: "text", id: clueId(state), value: "Xylograph" });
  expect(game.controls(state, seat, "en")).toMatchObject({ kind: "choices" });
});

it("opens a word only when more than half of the team want it for a moment", () => {
  const state = guessing(8);
  const [a, b] = guessersOf(state, state.side) as [number, number, number];
  const tile = find(state, state.side);
  tap(state, a, tile);
  for (let i = 0; i < 200; i++) step(state, [], () => {});
  expect(state.tiles[tile]?.open).toBe(false);
  tap(state, b, tile);
  step(state, [], () => {});
  tap(state, b, tile);
  for (let i = 0; i < 200; i++) step(state, [], () => {});
  expect(state.tiles[tile]?.open, "a vote can be taken back in time").toBe(false);
  tap(state, b, tile);
  run(state, (s) => s.phase === "open");
  expect(state.tiles[tile]?.open).toBe(true);
});

it("goes on after a right word, and stops at the number plus one", () => {
  const state = guessing(4, 1);
  const { side } = state;
  const [seat] = guessersOf(state, side) as [number];
  tap(state, seat, -1);
  expect(state.votes, "the first word must be opened").toEqual([]);
  agree(state, find(state, side));
  run(state, (s) => s.phase === "guess");
  agree(state, find(state, side));
  expect(state.ending).toBe("full");
  run(state, (s) => s.phase === "clue");
  expect(state.side).toBe(other(side));
  expect(leftOf(state, side)).toBe(7);
});

it("lets a team stop after its first word", () => {
  const state = guessing();
  agree(state, find(state, state.side));
  run(state, (s) => s.phase === "guess");
  agree(state, -1);
  expect(state).toMatchObject({ phase: "turn", ending: "stop" });
});

it("ends the turn on a wrong word, which counts for its owner", () => {
  const state = guessing();
  const { side } = state;
  agree(state, find(state, other(side)));
  expect(state.ending).toBe("wrong");
  expect(leftOf(state, other(side))).toBe(7);
  run(state, (s) => s.phase === "clue");
  expect(state.side).toBe(other(side));
});

it("ends the match at once when the boiler opens, and the other team wins", () => {
  const state = guessing();
  const { side } = state;
  agree(state, find(state, BOILER));
  run(state, (s) => s.phase === "over");
  const places = result(state);
  expect(state.winner).toBe(other(side));
  expect(sideOf(state, places?.[0]?.seat as number)).toBe(other(side));
  expect(places?.filter((r) => r.team?.won)).toHaveLength(2);
});

it("lets a team win with its last word, also when the others open it", () => {
  const state = guessing();
  const { side } = state;
  const last = find(state, other(side));
  state.tiles.forEach((t, i) => {
    if (t.mark === other(side) && i !== last) t.open = true;
  });
  agree(state, last);
  expect(state).toMatchObject({ winner: other(side), how: "all" });
});

it("opens the word with the most votes when time is up, and none after a tie", () => {
  const vote = (tiles: number[]) => {
    const state = guessing(8);
    guessersOf(state, state.side).forEach((seat, i) => {
      if (tiles[i] !== undefined) tap(state, seat, tiles[i]);
    });
    state.clock = 0.01;
    run(state, (s) => s.phase !== "guess");
    return state;
  };
  expect(vote([4])).toMatchObject({ phase: "open", last: 4 });
  expect(vote([4, 5])).toMatchObject({ phase: "turn", ending: "late" });
  expect(vote([])).toMatchObject({ phase: "turn", ending: "late" });
});

it("ends the turn without a clue, and takes the number 1 for a clue without a number", () => {
  const silent = create(people(4));
  run(silent, (s) => s.phase === "clue");
  run(silent, (s) => s.phase === "turn");
  expect(silent.ending).toBe("silent");

  const state = create(people(4));
  run(state, (s) => s.phase === "clue");
  send(state, giverOf(state, state.side).seat, { type: "text", id: clueId(state), value: "Xylograph" });
  run(state, (s) => s.phase === "guess");
  expect(state.clues).toMatchObject([{ word: "Xylograph", number: 1 }]);
});

it("shortens the wait when most of the waiting players blow the whistle", () => {
  const state = create(people(4));
  run(state, (s) => s.phase === "clue");
  const waiting = state.players.filter((p) => p !== giverOf(state, state.side)).map((p) => p.seat);
  const push = (seat: number) => send(state, seat, { type: "card", id: PLAN_ID, card: "" });
  push(waiting[0] as number);
  push(waiting[0] as number);
  expect(state.clock).toBeGreaterThan(80);
  push(waiting[1] as number);
  expect(state.clock).toBeLessThanOrEqual(RULES.hurried);
});

it("lets phones without a seat help the smaller team, and counts only those that are there", () => {
  const state = guessing(5);
  const inputs: Input[] = [];
  inputs[9] = NO_INPUT;
  step(state, inputs, () => {});
  const side = sideOf(state, 9) as Side;
  expect(guessersOf(state, side).length).toBeLessThanOrEqual(guessersOf(state, other(side)).length);
  expect(game.controls(state, 9, "en").kind).toBe("hand");
  step(state, [], () => {});
  expect(state.guests).toEqual([]);
});

it("changes the clue giver from match to match, and brings new words", () => {
  const first = create(people(4));
  const seen = shown(first);
  const teams = first.players.map((p) => ({ id: p.seat, name: p.name, bot: false, team: p.side }));
  const next = create({ ...people(4, 2), seats: teams, seen });
  const givers = (s: State) => s.players.filter((p) => p.giver).map((p) => p.seat);
  for (const seat of givers(next)) expect(givers(first)).not.toContain(seat);
  for (const tile of next.tiles) expect(seen).not.toContain(tile.id);
});

it("rewards the better team", () => {
  let won = 0;
  const skills: Skill[] = ["hard", "easy"];
  for (let seed = 0; seed < 40; seed++) {
    const { result: places } = playMatch(
      {
        ...game,
        bot: (state, seat, _, rng) => game.bot(state, seat, skills[sideOf(state, seat) as Side] as Skill, rng),
      },
      { setup: setup(4, seed, "full") },
    );
    if (places?.[0]?.team?.id === "early") won++;
  }
  expect(won).toBeGreaterThan(24);
});
