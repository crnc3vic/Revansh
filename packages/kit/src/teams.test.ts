import { expect, it } from "vitest";
import type { Seat } from "./game.ts";
import { createRng } from "./random.ts";
import { splitTeams, teamsReady } from "./teams.ts";

const seats = (people: number, bots: number): Seat[] =>
  Array.from({ length: people + bots }, (_, id) => ({ id, name: `P${id}`, bot: id >= people }));
const count = (all: readonly Seat[], side: number) => all.filter((s) => s.team === side).length;

it("splits every group evenly, and the people in it as well", () => {
  for (let people = 1; people <= 8; people++)
    for (let bots = 0; people + bots <= 8; bots++)
      for (let seed = 0; seed < 20; seed++) {
        const all = splitTeams(createRng(seed), seats(people, bots));
        expect(Math.abs(count(all, 0) - count(all, 1))).toBeLessThanOrEqual(1);
        const persons = all.filter((s) => !s.bot);
        expect(Math.abs(count(persons, 0) - count(persons, 1))).toBeLessThanOrEqual(1);
      }
});

it("puts everybody into either team equally often", () => {
  const first = [0, 0, 0, 0, 0];
  for (let seed = 0; seed < 2000; seed++)
    for (const s of splitTeams(createRng(seed), seats(5, 0))) if (s.team === 0) (first[s.id] as number)++;
  for (const n of first) expect(n / 2000).toBeCloseTo(0.5, 1);
});

it("leaves chosen teams alone, and knows when one is too small", () => {
  const chosen = seats(4, 0).map((s): Seat => ({ ...s, team: s.id === 0 ? 1 : 0 }));
  expect(splitTeams(createRng(1), chosen)).toEqual(chosen);
  expect(teamsReady(chosen)).toBe(false);
  expect(teamsReady(splitTeams(createRng(1), seats(4, 0)))).toBe(true);
});
