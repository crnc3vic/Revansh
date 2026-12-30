import { type Input, input, type Lang, NO_INPUT, STEP } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { expect, it } from "vitest";
import game from "./index.ts";
import { cards } from "./sim/cards.ts";
import {
  cardId,
  create,
  foulId,
  GOT,
  hardest,
  leftOf,
  membersOf,
  result,
  SKIP,
  type State,
  stageId,
  starOf,
  step,
  writeId,
} from "./sim/index.ts";

const people = (count: number, seed = 1, lang: Lang = "en", options = {}) => {
  const all = setup(count, seed, "full");
  return { ...all, lang, options, seats: all.seats.map((s) => ({ ...s, bot: false })) };
};
function run(state: State, until: (s: State) => boolean): void {
  for (let i = 0; i < 1200 / STEP && !until(state); i++) step(state, [], () => {});
  expect(until(state), `still in ${state.phase}`).toBe(true);
}
const send = (state: State, seat: number, action: Input["actions"][number]) => {
  const inputs: Input[] = [];
  for (const g of state.guests) inputs[g.seat] = NO_INPUT;
  inputs[seat] = input({ actions: [action] });
  step(state, inputs, () => {});
};
const write = (state: State, seat: number, value: string) =>
  send(state, seat, { type: "text", id: writeId(state, seat), value });
const choose = (state: State, value: number) => {
  send(state, starOf(state), { type: "choice", id: cardId(state), value });
};
const start = (state: State) => {
  run(state, (s) => s.phase === "ready");
  send(state, starOf(state), { type: "card", id: stageId(state), card: "" });
  expect(state.phase).toBe("play");
};
const playing = (count = 4) => {
  const state = create(people(count, 1, "en", { cards: "ready" }));
  start(state);
  return state;
};
const others = (state: State) => membersOf(state, state.side === 0 ? 1 : 0);
const text = (state: State, card: number | null | undefined) => state.papers[card as number]?.text as string;

it("has more than 300 cards in each language", () => {
  for (const lang of ["en", "hr", "cs"] as const) {
    expect(cards(lang).length).toBeGreaterThanOrEqual(300);
  }
});

it("mixes the cards of the players with the pack, without doubles and rude ones", () => {
  const state = create(people(4));
  run(state, (s) => s.phase === "write");
  write(state, 0, "My aunt Ruth");
  write(state, 1, "my aunt ruth!");
  write(state, 2, "shit");
  expect(state.written).toHaveLength(2);
  send(state, 3, { type: "text", id: writeId(state, 3), value: "A flat tyre", draft: true });
  run(state, (s) => s.phase === "act");
  expect(state.papers).toHaveLength(24);
  expect(state.papers.filter((p) => !p.id).map((p) => p.text)).toEqual(["My aunt Ruth", "A flat tyre"]);
});

it("goes on as soon as everybody has written three cards", () => {
  const state = create(people(8));
  run(state, (s) => s.phase === "write");
  for (let seat = 0; seat < 8; seat++) for (const n of ["one", "two", "three"]) write(state, seat, `${n} by ${seat}`);
  expect(state.phase).toBe("act");
  expect(state.papers).toHaveLength(24);
  expect(state.papers.every((p) => !p.id)).toBe(true);
});

it("shows the card to nobody but the player on stage", () => {
  let checked = 0;
  playMatch(game, {
    setup: setup(6, 3, "full"),
    audience: [9],
    eachStep: ({ state, steps }) => {
      if (steps % 10 !== 0 || state.phase !== "play") return;
      const secret = text(state, state.card);
      expect(JSON.stringify(game.controls(state, starOf(state), "en"))).toContain(secret);
      for (const seat of [0, 1, 2, 3, 4, 5, 9]) {
        if (seat === starOf(state)) continue;
        expect(JSON.stringify(game.controls(state, seat, "en"))).not.toContain(`: ${secret}"`);
        checked++;
      }
    },
  });
  expect(checked).toBeGreaterThan(500);
});

it("counts a card, and brings a skipped one back in the same act", () => {
  const state = playing();
  const first = state.card as number;
  choose(state, SKIP);
  expect(state.card).not.toBe(first);
  expect(state.pool).toContain(first);
  expect(state.score).toEqual([0, 0]);
  choose(state, GOT);
  expect(state.score[state.side]).toBe(1);
  expect(leftOf(state)).toBe(23);
  for (let i = 0; i < 40 && state.card !== first; i++) choose(state, SKIP);
  expect(state.card).toBe(first);
});

it("counts the first tap however quick it is, and not a second one for the same card", () => {
  const state = playing();
  const tap: Input["actions"][number] = { type: "choice", id: cardId(state), value: GOT };
  send(state, starOf(state), tap);
  send(state, starOf(state), tap);
  expect(state.score[state.side]).toBe(1);
});

it("plays the same cards in all three acts", () => {
  const state = create(people(4, 2, "en", { cards: "ready" }));
  const acts: string[][] = [[], [], []];
  while (state.phase !== "curtain") {
    if (state.phase === "ready") start(state);
    if (state.phase === "play") {
      acts[state.act]?.push(text(state, state.card));
      choose(state, GOT);
    } else step(state, [], () => {});
  }
  for (const act of acts) expect([...act].sort()).toEqual([...(acts[0] as string[])].sort());
  expect(acts[0]).toHaveLength(24);
  expect(state.score[0] + state.score[1]).toBe(72);
  expect(hardest(state)).toHaveLength(3);
});

it("puts the open card back when the time is up, and the other team is next", () => {
  const state = playing();
  const { side } = state;
  run(state, (s) => s.phase === "bow");
  expect(state.card).toBeNull();
  expect(state.pool).toHaveLength(24);
  run(state, (s) => s.phase === "ready");
  expect(state.side).not.toBe(side);
});

it("takes the last point back when most of the other team call a foul", () => {
  const state = playing(8);
  const [a, b, c] = others(state) as [number, number, number];
  const foul = (seat: number) => send(state, seat, { type: "card", id: foulId(state), card: "" });
  foul(a);
  expect(state.whistles, "nothing to complain about yet").toEqual([]);
  const card = state.card as number;
  choose(state, GOT);
  foul(starOf(state));
  foul(a);
  foul(a);
  foul(b);
  expect(state.score[state.side]).toBe(1);
  foul(c);
  expect(state.score[state.side]).toBe(0);
  expect(state.pool).toContain(card);
});

it("ends the turn of a player who has left, without points", () => {
  const { result: places } = playMatch(game, {
    setup: people(4, 1, "en", { cards: "ready" }),
    eachStep: (match) => {
      for (const seat of [0, 1, 2, 3]) match.botSeats.add(seat);
    },
  });
  expect(places?.map((p) => p.score)).toEqual([0, 0, 0, 0]);
});

it("puts everybody on stage", () => {
  const state = create(people(8, 1, "en", { cards: "ready" }));
  const stars = new Set<number>();
  while (state.phase !== "over") {
    if (state.phase === "play") stars.add(starOf(state));
    if (state.phase === "play" && state.age > 1 && state.won.length === 0) choose(state, GOT);
    else step(state, [], () => {});
  }
  expect(stars.size).toBe(8);
  expect(result(state)?.filter((r) => r.team?.won)).toHaveLength(4);
});
