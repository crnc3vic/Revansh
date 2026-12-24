import { type GameEvent, type Input, input, NO_INPUT } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import game from "./index.ts";
import { boardGone, mine, openDoors, outcome, type Player, type State, step } from "./sim/index.ts";
import { PLANS } from "./sim/maps.ts";
import { ALL_OPEN, at, BOARDS, cellOf, type Mine, mineOf, PIT, type Spot, spotOf, wayTo } from "./sim/mine.ts";
import { RULES } from "./sim/rules.ts";

const planOf = (key: string) => PLANS.findIndex((p) => p.key === key);

/** A match that has just started in this mine, without monsters. */
function inMine(key: string, players = 2, length: "quick" | "full" = "full"): State {
  for (let seed = 1; seed < 400; seed++) {
    const state = game.create(setup(players, seed, length)) as State;
    const first = state.mines[0];
    if (first?.plan !== planOf(key) || first.flip !== 0) continue;
    return begin(state);
  }
  throw new Error(`No seed starts in ${key}`);
}

function begin(state: State): State {
  while (state.phase === "brief") step(state, [], () => {});
  state.badgers = [];
  state.moles = [];
  state.moths = [];
  return state;
}

const player = (state: State, seat: number) => state.players.find((p) => p.seat === seat) as Player;
const put = (p: Spot, x: number, y: number) => Object.assign(p, { x, y });

function run(state: State, seconds: number, inputs: Partial<Record<number, Input>> = {}): GameEvent[] {
  const events: GameEvent[] = [];
  const all = Array.from({ length: 8 }, (_, seat) => inputs[seat] ?? NO_INPUT);
  for (let n = 0; n < Math.round(seconds * 60); n++) step(state, all, (e) => events.push(e));
  return events;
}

const press = (state: State, seat: number, part: Partial<Input>) => {
  const events: GameEvent[] = [];
  step(state, Object.assign([], { [seat]: input(part) }), (e) => events.push(e));
  return events;
};

describe("every mine", () => {
  it.each(PLANS.flatMap((p, plan) => [0, 1, 2, 3].map((flip) => [p.key, plan, flip] as const)))(
    "%s can be done, mirrored %#",
    (_, plan, flip) => {
      const m: Mine = mineOf(plan, flip);
      expect(PLANS[plan]?.rows.every((row) => row.length === 27)).toBe(true);
      expect(PLANS[plan]?.rows.length).toBe(15);
      const lift = cellOf(m.home);
      expect(wayTo(m, cellOf(m.pen), ALL_OPEN)[lift]).toBeGreaterThan(15);
      expect(wayTo(m, cellOf(m.pen), 0)[lift], "doors keep the goat in").toBe(-1);
      expect(m.zone[cellOf(m.pen)]).toBe(m.doors.length);
      m.doors.forEach((door, n) => {
        const sides = door.plates.map((k) => m.zone[(m.plates[k] as Mine["plates"][number]).i]);
        expect([...sides].sort()).toEqual([n, n + 1]);
      });
      for (const round of m.rounds) {
        expect(round.length).toBe(4);
        for (const corner of round) expect(wayTo(m, cellOf(corner), 0)[cellOf(round[0] as Spot)]).toBeGreaterThan(-1);
      }
      expect(m.items.filter((i) => i.kind === "lamp").length).toBe(2);
    },
  );

  it("is brought to an end by bots", () => {
    const done = new Set<string>();
    for (let seed = 1; seed <= 30 && done.size < PLANS.length; seed++) {
      playMatch(game, {
        setup: setup(4, seed, "full"),
        eachStep: ({ state }) => {
          if (state.phase === "saved") done.add(mine(state).key);
        },
      });
    }
    expect([...done].sort()).toEqual(PLANS.map((p) => p.key).sort());
  });
});

describe("the goat", () => {
  /** An untied goat in the middle of the long corridor of the front hall, and somebody four steps ahead. */
  function corridor() {
    const state = inMine("frontHall");
    state.goat.mode = "free";
    put(state.goat, 5, 8);
    put(player(state, 0), 9, 8);
    put(player(state, 1), 14, 13);
    return state;
  }

  it("stays where it is in the dark, and complains", () => {
    const state = corridor();
    const events = run(state, 4);
    expect(state.goat.x).toBeCloseTo(5, 1);
    expect(events.some((e) => e.type === "bleat")).toBe(true);
  });

  it("follows as soon as a lamp lights the way", () => {
    const state = corridor();
    Object.assign(state.items[0] as object, { x: 3, y: 8, face: 0 });
    run(state, 2);
    expect(state.goat.x).toBeGreaterThan(7);
  });

  it("is untied by waiting beside it", () => {
    const state = inMine("frontHall");
    const { pen } = mine(state);
    put(player(state, 0), pen.x - 1, pen.y);
    run(state, RULES.goat.untie - 0.2);
    expect(state.goat.mode).toBe("tied");
    expect(run(state, 0.4).some((e) => e.type === "free")).toBe(true);
  });

  it("follows whoever whistled last", () => {
    const state = corridor();
    for (const item of state.items) Object.assign(item, { x: 1, y: 8, face: 0 });
    put(player(state, 0), 6.5, 8);
    put(player(state, 1), 2, 8);
    put(state.goat, 4.5, 8);
    press(state, 1, { pressedA: true, a: true });
    run(state, 0.5);
    expect(state.goat.follows).toBe(1);
    expect(state.goat.x).toBeLessThan(4.5);
  });
});

describe("doors and plates", () => {
  const plate = (state: State) => spotOf((mine(state).plates[0] as Mine["plates"][number]).i);

  it("are open only while somebody stands on a plate", () => {
    const state = inMine("frontHall");
    const { x, y } = plate(state);
    put(player(state, 0), x, y);
    run(state, 0.5);
    expect(openDoors(state)).toBe(1);
    put(player(state, 0), x, y + 2);
    run(state, 1);
    expect(openDoors(state)).toBe(0);
  });

  it("are held by the heavy bell, but not by a lamp", () => {
    const state = inMine("frontHall");
    const spot = plate(state);
    const lamp = state.items.find((i) => i.kind === "lamp") as Spot;
    const bell = state.items.find((i) => i.kind === "bell") as Spot;
    put(lamp, spot.x, spot.y);
    run(state, 0.5);
    expect(openDoors(state)).toBe(0);
    put(bell, spot.x, spot.y);
    run(state, 0.5);
    expect(openDoors(state)).toBe(1);
  });

  it("never shut on somebody", () => {
    const state = inMine("frontHall");
    const door = mine(state).doors[0] as Spot;
    state.doors[0] = 1;
    put(player(state, 0), door.x, door.y);
    run(state, 2);
    expect(state.doors[0]).toBe(1);
  });
});

describe("the phone", () => {
  it("names what the first button does, and dims it while it rests", () => {
    const state = inMine("frontHall");
    const me = player(state, 0);
    me.item = -1;
    expect(game.controls(state, 0, "en")).toMatchObject({ a: "Whistle", aOff: false, b: "Take" });
    press(state, 0, { pressedA: true });
    expect(game.controls(state, 0, "en")).toMatchObject({ a: "Whistle", aOff: true });
    me.item = state.items.findIndex((i) => i.kind === "lamp");
    expect(game.controls(state, 0, "en")).toMatchObject({ a: "Light", aOff: false, b: "Put down" });
  });
});

describe("things", () => {
  it("go to whoever is nearer, whatever the seats", () => {
    for (const near of [0, 1]) {
      const state = inMine("frontHall");
      const lamp = state.items[0] as Spot;
      put(player(state, near), lamp.x + 0.2, lamp.y);
      put(player(state, 1 - near), lamp.x - 0.7, lamp.y);
      // Out of reach of the other lamp.
      put(state.items[1] as Spot, 14, 13);
      const both = input({ pressedB: true, b: true });
      step(state, [both, both], () => {});
      expect(state.items[0]?.holder).toBe(near);
      expect(player(state, 1 - near).item).toBe(-1);
    }
  });

  it("are swapped in one press, and nobody carries two", () => {
    const state = inMine("frontHall");
    const me = player(state, 0);
    put(me, 2, 3);
    press(state, 0, { pressedB: true });
    const first = me.item;
    put(state.items.find((_, n) => n !== first) as Spot, 2.2, 3);
    run(state, 0.2);
    press(state, 0, { pressedB: true });
    expect(me.item).not.toBe(first);
    expect(state.items.filter((i) => i.holder === 0).length).toBe(1);
  });

  it("a rope brings a friend over a pit", () => {
    const state = inMine("oldCrossing", 2, "quick");
    const m = mine(state);
    expect(m.kind[at(13, 10)]).toBe(PIT);
    const rope = state.items.findIndex((i) => i.kind === "rope");
    const me = player(state, 0);
    Object.assign(me, { x: 10, y: 10, face: 0, item: rope });
    Object.assign(state.items[rope] as object, { holder: 0 });
    put(player(state, 1), 15, 10);
    // The pit is five wide and the rope five and a half long.
    press(state, 0, { pressedA: true });
    run(state, 0.6);
    expect(player(state, 1).x).toBeLessThan(11);
  });

  it("a rope never leaves the goat on rotten boards, where she would stay for good", () => {
    const state = inMine("oldCrossing", 2, "quick");
    const rope = state.items.findIndex((i) => i.kind === "rope");
    const me = player(state, 0);
    put(me, 10, 11);
    run(state, 0.1);
    Object.assign(me, { x: 11, y: 11, face: 0, item: rope });
    Object.assign(state.items[rope] as object, { holder: 0 });
    expect(mine(state).kind[at(11, 11)]).toBe(BOARDS);
    Object.assign(state.goat, { mode: "free", x: 16, y: 11 });
    press(state, 0, { pressedA: true });
    expect(state.goat.x).toBeLessThan(11);
    expect(mine(state).kind[cellOf(state.goat)]).not.toBe(BOARDS);
  });

  it("a whistle does not make the ear trumpet speak", () => {
    const state = inMine("oldCrossing", 2, "quick");
    press(state, 0, { pressedA: true });
    const horn = state.items.findIndex((i) => i.kind === "horn");
    Object.assign(player(state, 0), { item: horn });
    expect(JSON.stringify(game.controls(state, 0, "en"))).not.toMatch(/Goat/);
  });

  it("an ear trumpet tells only the one who holds it where the goat is", () => {
    const state = inMine("oldCrossing", 2, "quick");
    const horn = state.items.findIndex((i) => i.kind === "horn");
    Object.assign(player(state, 0), { item: horn });
    Object.assign(state.items[horn] as object, { holder: 0 });
    state.badgers = [
      { ...state.goat, round: 0, leg: 0, mode: "walk", time: 0, notice: 0, prey: -1, goalX: 0, goalY: 0 },
    ];
    press(state, 0, { pressedA: true });
    expect(JSON.stringify(game.controls(state, 0, "en"))).toMatch(/Goat .\s?\d+/);
    expect(JSON.stringify(game.controls(state, 1, "en"))).not.toMatch(/Goat/);
  });
});

describe("monsters", () => {
  function withMole() {
    const state = inMine("frontHall");
    state.moles = [{ x: 9, y: 11, vx: 0, vy: 0, mode: "dig", time: 0, goalX: 9, goalY: 11, bait: -1 }];
    put(player(state, 0), 9, 8);
    put(player(state, 1), 1, 1);
    return state;
  }

  it("the mole hears boots, but not soft steps", () => {
    const soft = withMole();
    run(soft, 0.8, { 0: input({ x: RULES.quiet - 0.05 }) });
    expect(soft.moles[0]?.bait).toBe(-1);
    const loud = withMole();
    run(loud, 0.8, { 0: input({ x: 1 }) });
    expect(loud.moles[0]?.bait).toBe(0);
  });

  it("the mole goes for a bell instead of people", () => {
    const state = withMole();
    const bell = state.items.find((i) => i.kind === "bell");
    Object.assign(bell as object, { x: 13, y: 12, rings: 4 });
    run(state, 5);
    expect(player(state, 0).down).toBe(0);
    expect(Math.hypot((state.moles[0] as Spot).x - 13, (state.moles[0] as Spot).y - 12)).toBeLessThan(0.3);
  });

  it("a badger sees a lamp bearer from farther away than somebody in the dark", () => {
    for (const lamp of [false, true]) {
      const state = inMine("frontHall");
      const me = player(state, 0);
      put(me, 10, 8);
      put(player(state, 1), 1, 1);
      for (const item of state.items) put(item, 14, 13);
      if (lamp) {
        me.item = 0;
        (state.items[0] as { holder: number }).holder = 0;
      }
      state.badgers = [
        {
          x: 14,
          y: 8,
          vx: 0,
          vy: 0,
          face: Math.PI,
          round: 0,
          leg: 0,
          mode: "look",
          time: 0,
          notice: 0,
          prey: -1,
          goalX: 0,
          goalY: 0,
        },
      ];
      run(state, 0.8);
      expect(state.badgers[0]?.mode === "chase").toBe(lamp);
    }
  });

  it("a moth puts a lamp out until somebody whistles", () => {
    const state = inMine("frontHall");
    const lamp = state.items[0] as State["items"][number];
    put(player(state, 0), lamp.x + 1, lamp.y);
    state.moths = [{ x: lamp.x, y: lamp.y, vx: 0, vy: 0, homeX: 20, homeY: 5, mode: "fly", time: 0, item: -1 }];
    run(state, 0.1);
    expect(lamp.covered).toBeGreaterThan(0);
    press(state, 0, { pressedA: true });
    expect(lamp.covered).toBe(0);
    expect(state.moths[0]?.mode).toBe("away");
  });
});

describe("falling and getting up", () => {
  const knock = (state: State, seat: number) => {
    const p = player(state, seat);
    state.badgers = [
      {
        x: p.x,
        y: p.y,
        vx: 0,
        vy: 0,
        face: 0,
        round: 0,
        leg: 0,
        mode: "chase",
        time: 0,
        notice: 0,
        prey: seat,
        goalX: p.x,
        goalY: p.y,
      },
    ];
    run(state, 1 / 60);
    state.badgers = [];
  };

  it("costs oil, and a friend beside you gets you up", () => {
    const state = inMine("frontHall");
    put(player(state, 0), 8, 8);
    put(player(state, 1), 12, 8);
    const before = state.oil;
    knock(state, 0);
    expect(player(state, 0).down).toBeGreaterThan(0);
    expect(before - state.oil).toBeGreaterThanOrEqual(RULES.spill);
    put(player(state, 1), 8.8, 8);
    run(state, RULES.helpSeconds + 0.1);
    expect(player(state, 0).down).toBe(0);
    knock(state, 0);
    expect(player(state, 0).down, "safe just after getting up").toBe(0);
  });

  it("ends by itself, so nobody waits long", () => {
    const state = inMine("frontHall");
    put(player(state, 0), 8, 8);
    knock(state, 0);
    run(state, RULES.down + 0.1);
    expect(player(state, 0).down).toBe(0);
    expect(RULES.down).toBeLessThan(20);
  });

  it("boards carry one crossing", () => {
    const state = inMine("oldCrossing", 2, "quick");
    const m = mine(state);
    const i = m.kind.indexOf(BOARDS);
    const spot = spotOf(i);
    put(player(state, 0), spot.x, spot.y);
    run(state, RULES.boards + 0.1);
    expect(boardGone(state, i)).toBe(true);
    expect(player(state, 0).down).toBeGreaterThan(0);
    expect(m.kind[cellOf(player(state, 0))], "climbs out on firm ground").not.toBe(BOARDS);
  });
});

describe("winning and losing", () => {
  const bringHome = (state: State, seats: number[]) => {
    const { home } = mine(state);
    state.goat.mode = "free";
    put(state.goat, home.x, home.y);
    for (const p of state.players) put(p, seats.includes(p.seat) ? home.x : 14, seats.includes(p.seat) ? home.y : 13);
  };

  it("gives a star each for the goat, for everybody and for oil left", () => {
    const state = inMine("frontHall", 3);
    bringHome(state, [0, 1, 2]);
    run(state, 1);
    expect(state.stars).toEqual([3]);
    const late = inMine("frontHall", 3);
    late.oil = 20;
    bringHome(late, [0, 2]);
    run(late, RULES.liftWaits - 1);
    expect(late.phase).toBe("play");
    run(late, 1.2);
    expect(late.stars).toEqual([1]);
    expect(late.left).toEqual([1]);
  });

  it("is lost when the oil is gone or everybody is down, with one more try", () => {
    const state = inMine("frontHall");
    state.oil = 0.05;
    run(state, 0.2);
    expect([state.phase, state.loss]).toEqual(["lost", "oil"]);
    run(state, RULES.endSeconds + 0.1);
    begin(state);
    for (const p of state.players) p.down = 5;
    run(state, 0.1);
    expect([state.phase, state.loss]).toEqual(["lost", "down"]);
    run(state, RULES.endSeconds + 0.1);
    expect(outcome(state)).toEqual({ won: false, stars: 0, id: "lost" });
    expect(game.result(state)?.length).toBe(2);
  });

  it("is won by better players more often", () => {
    const wins = (skill: "easy" | "hard") => {
      let won = 0;
      for (let seed = 1; seed <= 40; seed++)
        if (playMatch(game, { setup: setup(3, seed, "full"), skill }).outcome?.won) won++;
      return won;
    };
    expect(wins("hard")).toBeGreaterThan(wins("easy") + 5);
  });
});
