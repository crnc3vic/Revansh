import { type Action, createRng, type GameEvent, type Input, input, Match, NO_INPUT, type Skill } from "@gamerr/kit";
import { setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import game from "./index.ts";
import { canReach } from "./sim/fight.ts";
import { passable, plant } from "./sim/garden.ts";
import { cellAt, distance, grid } from "./sim/grid.ts";
import { askId, create, type Gnome, type Player, playerOf, result, type State, step } from "./sim/index.ts";
import { BUILDS, type Kind, RULES } from "./sim/rules.ts";

const run = (state: State, seconds: number, inputs: Input[] = []): GameEvent[] => {
  const events: GameEvent[] = [];
  for (let i = 0; i < Math.round(seconds * 60); i++) step(state, i === 0 ? inputs : [], (e) => events.push(e));
  return events;
};
const says = (...actions: Action[]): Input => input({ actions });
const card = (state: State, key: string): Action => ({ type: "card", id: askId(state), card: key });

/** An empty lawn with one bed in the middle and only the gnomes that the test puts there. */
function lawn(players = 2, gnomes: [seat: number, kind: Kind, q: number, r: number][] = []): State {
  const state = create({ ...setup(players, 3), seats: setup(players).seats.map((s) => ({ ...s, bot: false })) });
  run(state, RULES.intro + 0.1);
  expect(state.phase).toBe("plan");
  state.garden.ground.fill("lawn");
  state.garden.beds = state.garden.beds.slice(0, 1);
  for (const g of state.gnomes) g.at = g.from = -1;
  for (const [seat, kind, q, r] of gnomes) {
    const g = state.gnomes.find((o) => o.seat === seat && o.at < 0) as Gnome;
    g.kind = kind;
    g.health = BUILDS[kind].health;
    g.at = g.from = cell(state, q, r);
  }
  return state;
}
const cell = (state: State, q: number, r: number) => cellAt(grid(state.garden.radius), q, r);
const of = (state: State, seat: number, slot = 0) =>
  state.gnomes.find((g) => g.seat === seat && g.slot === slot) as Gnome;

/** Sends gnomes to cells and plays the round until its points are paid. */
function play(state: State, orders: [seat: number, slot: number, q: number, r: number][]): GameEvent[] {
  for (const [seat, slot, q, r] of orders) {
    const p = playerOf(state, seat);
    if (p) p.orders[slot] = cell(state, q, r);
  }
  for (const p of state.players) p.ready = true;
  const events: GameEvent[] = [];
  for (let i = 0; i < 900 && !(state.phase === "act" && state.beat === "score"); i++)
    step(state, [], (e) => events.push(e));
  expect(state.beat).toBe("score");
  return events;
}

describe("walking", () => {
  it("stops both when two equal gnomes want one hex, whoever is first in the list", () => {
    for (const [a, b] of [
      [0, 1],
      [1, 0],
    ] as const) {
      const state = lawn(2, [
        [a, "slinger", -1, 0],
        [b, "slinger", 1, 0],
      ]);
      const events = play(state, [
        [a, 0, 0, 0],
        [b, 0, 0, 0],
      ]);
      expect(events.filter((e) => e.type === "bump")).toHaveLength(2);
      expect(of(state, a).at).toBe(cell(state, -1, 0));
      expect(of(state, b).at).toBe(cell(state, 1, 0));
      expect(state.garden.beds[0]?.owner).toBe(-1);
    }
  });

  it("gives the hex to a pot", () => {
    const state = lawn(2, [
      [0, "slinger", -1, 0],
      [1, "pot", 1, 0],
    ]);
    play(state, [
      [0, 0, 0, 0],
      [1, 0, 0, 0],
    ]);
    expect(of(state, 1).at).toBe(cell(state, 0, 0));
    expect(state.garden.beds[0]?.owner).toBe(1);
  });

  it("lets nobody trade places with a rival, but with a friend", () => {
    const rivals = lawn(2, [
      [0, "hose", 0, 0],
      [1, "hose", 1, 0],
    ]);
    play(rivals, [
      [0, 0, 1, 0],
      [1, 0, 0, 0],
    ]);
    expect(rivals.gnomes.reduce((sum, g) => sum + g.bumps, 0)).toBe(2);
    const friends = lawn(2, [
      [0, "hose", 0, 0],
      [0, "hose", 1, 0],
    ]);
    play(friends, [
      [0, 0, 1, 0],
      [0, 1, 0, 0],
    ]);
    expect([of(friends, 0, 0).at, of(friends, 0, 1).at]).toEqual([cell(friends, 1, 0), cell(friends, 0, 0)]);
  });

  it("follows a rival who leaves, and stops behind one who stays", () => {
    const gnomes: [number, Kind, number, number][] = [
      [0, "slinger", -1, 0],
      [1, "slinger", 0, 0],
    ];
    const leaves = lawn(2, gnomes);
    play(leaves, [
      [0, 0, 0, 0],
      [1, 0, 1, 0],
    ]);
    expect(of(leaves, 0).at).toBe(cell(leaves, 0, 0));
    const stays = lawn(2, gnomes);
    play(stays, [[0, 0, 0, 0]]);
    expect(of(stays, 0).at).toBe(cell(stays, -1, 0));
  });

  it("waits behind a frog until it leaps, and stays if it cannot", () => {
    for (const blocked of [false, true]) {
      const state = lawn(2, [
        [0, "frog", 0, 0],
        [1, "slinger", -1, 0],
        ...(blocked ? ([[1, "pot", 2, 0]] as [number, Kind, number, number][]) : []),
      ]);
      play(state, [
        [0, 0, 2, 0],
        [1, 0, 0, 0],
      ]);
      expect(of(state, 0).at).toBe(cell(state, blocked ? 0 : 2, 0));
      expect(of(state, 1).at).toBe(cell(state, blocked ? -1 : 0, 0));
    }
  });

  it("ends a walk in a hedge, and stops nobody who leaps", () => {
    const state = lawn(2, [
      [0, "slinger", -2, 0],
      [0, "frog", -2, 1],
    ]);
    const { ground } = state.garden;
    ground[cell(state, -1, 0)] = "hedge";
    expect(canReach(state, of(state, 0, 0), cell(state, -1, 0))).toBe(true);
    expect(canReach(state, of(state, 0, 0), cell(state, 0, 0))).toBe(false);
    for (const [q, r] of [
      [-1, 1],
      [-1, 0],
      [-2, 2],
    ] as const)
      ground[cell(state, q, r)] = "pond";
    expect(canReach(state, of(state, 0, 1), cell(state, 0, 1))).toBe(true);
    expect(canReach(state, of(state, 0, 1), cell(state, -1, 1))).toBe(false);
  });
});

describe("water", () => {
  it("drowns a gnome that stands before a pond, and pays the hose", () => {
    const state = lawn(2, [
      [0, "hose", -2, 0],
      [1, "pot", 1, 0],
    ]);
    state.garden.ground[cell(state, 2, 0)] = "pond";
    play(state, []);
    expect(of(state, 1).at).toBe(-1);
    expect(playerOf(state, 0)).toMatchObject({ score: 1, splashes: 1 });
  });

  it("pushes one hex, and hurts who cannot move", () => {
    const state = lawn(2, [
      [0, "hose", -2, 0],
      [1, "pot", 0, 0],
    ]);
    play(state, []);
    expect(of(state, 1)).toMatchObject({ at: cell(state, 1, 0), health: 5 });
    const wall = lawn(2, [
      [0, "hose", -2, 0],
      [1, "pot", 0, 0],
    ]);
    wall.garden.ground[cell(wall, 1, 0)] = "stone";
    play(wall, []);
    expect(of(wall, 1)).toMatchObject({ at: cell(wall, 0, 0), health: 4 });
  });

  it("holds two gnomes that are pushed against each other", () => {
    const state = lawn(2, [
      [0, "hose", -2, 0],
      [1, "hose", 1, 0],
      [1, "pot", -1, 0],
      [0, "pot", 0, 0],
    ]);
    play(state, []);
    expect(of(state, 1, 1).at).toBe(cell(state, -1, 0));
    expect(of(state, 0, 1).at).toBe(cell(state, 0, 0));
  });

  it("does not go through a friend or a stone", () => {
    for (const block of ["friend", "stone"]) {
      const state = lawn(2, [
        [0, "hose", -2, 0],
        [1, "pot", 0, 0],
        ...(block === "friend" ? ([[0, "hose", -1, 0]] as [number, Kind, number, number][]) : []),
      ]);
      if (block === "stone") state.garden.ground[cell(state, -1, 0)] = "stone";
      else of(state, 0, 1).kind = "frog";
      const before = of(state, 1).at;
      play(state, []);
      expect(of(state, 1).at, block).toBe(before);
    }
  });
});

describe("hits", () => {
  it("land at the same time, so two gnomes can knock each other out", () => {
    const state = lawn(2, [
      [0, "pot", 0, 1],
      [1, "pot", 1, 1],
    ]);
    of(state, 0).health = of(state, 1).health = 2;
    play(state, []);
    expect([of(state, 0).at, of(state, 1).at]).toEqual([-1, -1]);
    expect(state.players.map((p) => p.score)).toEqual([1, 1]);
  });

  it("are stronger from two sides and weaker into a hedge", () => {
    const pincer = lawn(2, [
      [0, "frog", -1, 1],
      [0, "frog", 1, 1],
      [1, "pot", 0, 1],
    ]);
    of(pincer, 1).health = 9;
    play(pincer, []);
    expect(of(pincer, 1).health).toBe(9 - 2 * 2 - RULES.pincer);
    const shot = lawn(2, [
      [0, "slinger", -1, 1],
      [1, "pot", 1, 1],
    ]);
    shot.garden.ground[cell(shot, 1, 1)] = "hedge";
    play(shot, []);
    expect(of(shot, 1).health).toBe(BUILDS.pot.health - 1);
  });

  it("pay everyone who helped", () => {
    const state = lawn(3, [
      [0, "frog", 0, 1],
      [1, "frog", 1, 0],
      [2, "slinger", 1, 1],
    ]);
    of(state, 0).health = of(state, 1).health = 9;
    of(state, 2).health = 1;
    play(state, []);
    expect(state.players.map((p) => p.knockouts)).toEqual([1, 1, 0]);
  });
});

describe("points", () => {
  it("come from a bed also after its gnome has left, and double in the last round", () => {
    const state = lawn(2, [[0, "pot", 0, 0]]);
    play(state, []);
    expect(playerOf(state, 0)?.score).toBe(RULES.middleBed);
    run(state, RULES.score + 0.1);
    of(state, 0).at = cell(state, 1, 1);
    state.round = state.rounds;
    play(state, []);
    expect(playerOf(state, 0)?.score).toBe(RULES.middleBed * 3);
  });

  it("are stolen by a gnome on a rival's home, never more than there are", () => {
    const state = lawn(2, [[0, "pot", 0, 0]]);
    state.garden.beds = [];
    const rival = playerOf(state, 1) as Player;
    of(state, 0).at = (state.garden.homes[rival.home] as number[])[0] as number;
    rival.score = 1;
    play(state, []);
    expect(state.players.map((p) => p.score)).toEqual([1, 0]);
  });

  it("add a round while the first place is shared, and end after three", () => {
    const state = lawn(2);
    state.garden.beds = [];
    state.round = state.rounds;
    for (let i = 0; i < 60 * 400 && !result(state); i++) step(state, [], () => {});
    expect(state.rounds).toBe(RULES.rounds.quick + RULES.extraRounds);
    expect(result(state)?.map((r) => r.place)).toEqual([1, 2]);
  });
});

describe("coming back", () => {
  it("takes one round, as the gnome that the player picked", () => {
    const state = lawn(2, [
      [0, "pot", 0, 1],
      [1, "slinger", 1, 1],
    ]);
    const mine = of(state, 1);
    mine.health = 1;
    play(state, []);
    run(state, RULES.score + 0.1);
    expect(state.phase).toBe("plan");
    expect(mine.at).toBe(-1);
    step(state, [NO_INPUT, says(card(state, `${mine.slot}:2`))], () => {});
    play(state, []);
    run(state, RULES.score + 0.1);
    expect(mine).toMatchObject({ kind: "frog", health: BUILDS.frog.health });
    expect(mine.at).toBeGreaterThanOrEqual(0);
  });
});

describe("secrets", () => {
  const secretly = (votes: number[]) => {
    const all = setup(4, 5, "full");
    const state = create({ ...all, seats: all.seats.map((s, i) => ({ ...s, bot: i >= votes.length })) });
    run(state, RULES.intro + 0.1);
    expect(state.phase).toBe("vote");
    step(
      state,
      votes.map((value) => says({ type: "choice", id: askId(state), value })),
      () => {},
    );
    return state;
  };

  it("follow the vote of the people, and a tie means yes", () => {
    expect(secretly([1, 1, 0]).secrets).toBe(false);
    expect(secretly([1, 0]).secrets).toBe(true);
    expect(secretly([0]).phase).toBe("bench");
  });

  it("make everybody the mark of one other player", () => {
    const state = secretly([0]);
    const marks = state.players.map((p) => p.secret?.mark);
    expect(new Set(marks).size).toBe(4);
    for (const p of state.players) expect(p.secret?.mark).not.toBe(p.seat);
  });

  it("are shown to their owner only", () => {
    const state = secretly([0]);
    for (const p of state.players) p.name = `Name${p.seat}`;
    run(state, RULES.bench + 1);
    expect(state.phase).toBe("plan");
    for (const p of state.players) {
      const shown = JSON.stringify(game.controls(state, p.seat, "en"));
      for (const o of state.players) expect(shown.includes(o.name)).toBe(o.seat === p.secret?.mark);
    }
  });

  it("pay 4, or 2 when the mark guesses right, who then gets 2", () => {
    const state = secretly([0]);
    state.phase = "guess";
    state.clock = 1;
    const [a] = state.players;
    if (!a?.secret) throw new Error("no secret");
    for (const p of state.players) p.secret = { ...a.secret, kind: "grudge", mark: p.secret?.mark ?? 0, count: 2 };
    const mark = playerOf(state, a.secret.mark);
    if (!mark) throw new Error("no mark");
    mark.answer = state.players.filter((p) => p !== mark).indexOf(a);
    run(state, 1.1);
    expect(state.phase).toBe("reveal");
    const rest = state.players.filter((p) => p !== a && p !== mark);
    expect([a.score, mark.score, ...rest.map((p) => p.score)]).toEqual([2, 6, 4, 4]);
  });
});

describe("the phone", () => {
  it("drops orders that the rules do not allow, and old ones", () => {
    const state = lawn(2, [[0, "pot", 0, 0]]);
    const me = playerOf(state, 0);
    const far = card(state, `0:${cell(state, 3, 0)}`);
    const old = { ...card(state, `0:${cell(state, 1, 0)}`), id: "plan0" } as Action;
    step(state, [says(far, old, card(state, "9:1"), card(state, "g7"), card(state, "x"))], () => {});
    expect(me?.orders).toEqual([-1, -1, -1]);
    step(state, [says(card(state, `0:${cell(state, 1, 0)}`))], () => {});
    expect(me?.orders[0]).toBe(cell(state, 1, 0));
    expect(me?.slot).toBe(1);
  });

  it("never sends two gnomes of one player to the same hex", () => {
    const state = lawn(2, [
      [0, "pot", 0, 0],
      [0, "hose", 2, 0],
    ]);
    const to = cell(state, 1, 0);
    step(state, [says(card(state, `0:${to}`), card(state, `1:${to}`))], () => {});
    expect(playerOf(state, 0)?.orders.slice(0, 2)).toEqual([to, -1]);
  });

  it("does not show rivals what is planned", () => {
    const state = lawn(2, [
      [0, "pot", 0, 0],
      [1, "hose", 1, 0],
    ]);
    const before = JSON.stringify(game.controls(state, 1, "en"));
    step(state, [says(card(state, `0:${cell(state, 0, 1)}`))], () => {});
    expect(JSON.stringify(game.controls(state, 1, "en"))).toBe(before);
  });
});

describe("gardens", () => {
  it.each([2, 3, 4, 5, 6])("are the same from every home, with %i players", (players) => {
    for (let seed = 1; seed <= 40; seed++) {
      const { ground, beds, homes, radius } = plant(players, createRng(seed));
      const view = homes.map(([home]) =>
        JSON.stringify(
          ground
            .map((x, c) => `${distance(grid(radius), home, c)}${x}${beds.find((b) => b.cell === c)?.points ?? ""}`)
            .sort(),
        ),
      );
      expect(new Set(view).size, `seed ${seed}`).toBe(1);
      for (const cells of homes) for (const c of cells) expect(passable(ground[c])).toBe(true);
      for (const bed of beds) expect(bed.steps[(homes[0] as number[])[0] as number]).toBeLessThan(99);
    }
  });
});

it("rewards better planning", () => {
  let wins = 0;
  const matches = 120;
  for (let seed = 1; seed <= matches; seed++) {
    const strong = seed % 4;
    const levels = (seat: number): Skill => (seat === strong ? "hard" : "easy");
    const mixed = { ...game, bot: ((s, seat, _, rng) => game.bot(s, seat, levels(seat), rng)) as typeof game.bot };
    const match = new Match(mixed, setup(4, seed, "full"));
    while (!match.result)
      match.step(
        () => NO_INPUT,
        () => {},
      );
    if (match.result[0]?.seat === strong) wins++;
  }
  expect(wins / matches).toBeGreaterThan(0.42);
});
