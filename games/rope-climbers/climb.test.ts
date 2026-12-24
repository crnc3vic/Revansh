import { createRng, type Input, input, NO_INPUT, STEP } from "@gamerr/kit";
import { monkeyInput, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import game from "./index.ts";
import { create, type Goat, goal, holdsFor, mountain, outcome, type State, step, wind } from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";
import { buildMountain, mountainOf, SECTIONS } from "./sim/sections.ts";

const nothing = () => {};

/** A herd at the start of these sections, with the seats in order along the rope. */
function herd(count: number, sections: string[], seed = 1): State {
  const state = create(setup(count, seed));
  state.sections = sections;
  const m = mountainOf(sections);
  state.loose = m.planks.map(() => 0);
  state.bells = m.bells.map(() => false);
  state.goats.sort((a, b) => a.seat - b.seat);
  return state;
}

const goat = (state: State, i: number) => state.goats[i] as Goat;

function put(g: Goat, x: number, y: number, on: number | null = -1): void {
  Object.assign(g, { x, y, vx: 0, vy: 0, on, stoodAt: y, air: on === null ? 1 : 0 });
}

function run(state: State, seconds: number, act: (seat: number, state: State) => Input = () => NO_INPUT): string[] {
  const events: string[] = [];
  for (let i = 0; i < seconds / STEP && !state.over; i++) {
    const inputs = Array.from({ length: state.goats.length }, (_, seat) => act(seat, state));
    step(state, inputs, (e) => events.push(e.type));
  }
  return events;
}

/** First gap of the section with the widest gaps. */
function gapOf(state: State) {
  const { rocks } = mountain(state);
  const i = rocks.findIndex((r, k) => (rocks[k + 1]?.x0 ?? r.x1) > r.x1 + 1);
  const [a, b] = [rocks[i], rocks[i + 1]] as [(typeof rocks)[0], (typeof rocks)[0]];
  return { from: a.x1, to: b.x0, top: a.top, far: b.top };
}

const leap = (g: Goat, edge: number) => {
  const go = g.on !== null && g.x > edge - 0.5 && g.x < edge + 0.5;
  return input({ x: 1, a: go || g.rising, pressedA: go });
};

describe("the rope", () => {
  it("does not let one goat cross a wide gap while the other stands still", () => {
    const state = herd(2, ["bigGap"]);
    const { from, to, top } = gapOf(state);
    put(goat(state, 0), from - 3, top);
    put(goat(state, 1), from - 3, top);
    run(state, 0.8, (seat, s) => (seat === 0 ? leap(goat(s, 0), from) : input({ b: true })));
    expect(goat(state, 0).x).toBeLessThan(to);
    expect(goat(state, 0).y).toBeLessThan(top + 1.5);
  });

  it("lets two goats cross it together", () => {
    const state = herd(2, ["bigGap"]);
    const { from, to, top, far } = gapOf(state);
    put(goat(state, 0), from - 2.5, top);
    put(goat(state, 1), from - 3.3, top);
    run(state, 1.4, (seat, s) => (goat(s, seat).x > to + 0.5 ? NO_INPUT : leap(goat(s, seat), from)));
    for (const g of state.goats) {
      expect(g.x).toBeGreaterThan(to - 0.5);
      expect(g.y).toBeGreaterThanOrEqual(far);
    }
  });

  it("holds one dangling goat without any help, and never stretches far", () => {
    const state = herd(2, ["bigGap"]);
    const { from, top } = gapOf(state);
    put(goat(state, 0), from - 0.6, top);
    put(goat(state, 1), from + 0.6, top - 2, null);
    run(state, 3);
    expect(goat(state, 0).y).toBe(top);
    expect(goat(state, 1).hanging).toBe(true);
    expect(state.phase).toBe("climb");
    expect(state.ropes[0]?.stretch).toBeLessThan(0.6);
  });

  it("drags a goat off when two hang from it, unless it digs in", () => {
    const after = [NO_INPUT, input({ b: true })].map((first) => {
      const state = herd(3, ["bigGap"]);
      const { from, top } = gapOf(state);
      put(goat(state, 0), from - 1, top);
      put(goat(state, 1), from + 0.6, top - 1.5, null);
      put(goat(state, 2), from + 0.6, top - 4.5, null);
      run(state, 2, (seat) => (seat === 0 ? first : NO_INPUT));
      return { x: goat(state, 0).x - from, fallen: state.falls };
    });
    expect((after[0]?.x ?? 0) > 0 || after[0]?.fallen === 1).toBe(true);
    expect(after[1]?.x).toBeCloseTo(-1);
  });

  it("hauls a goat up over the edge when the other digs in", () => {
    const state = herd(2, ["bigGap"]);
    const { from, top } = gapOf(state);
    put(goat(state, 0), from - 1.4, top);
    put(goat(state, 1), from + 0.6, top - 2.6, null);
    run(state, 3, (seat) => (seat === 0 ? input({ b: true }) : NO_INPUT));
    expect(goat(state, 1).y).toBe(top);
    expect(goat(state, 0).stats.hauled).toBeGreaterThan(0);
  });

  it("lets a dangling goat kick itself up, but not fly away without a hold", () => {
    const state = herd(2, ["bigGap"]);
    const { from, top } = gapOf(state);
    put(goat(state, 0), from - 1, top);
    put(goat(state, 1), from + 1, top - 2.4, null);
    const tap = (seat: number, s: State) => {
      const press = seat === 1 && Math.round(s.time * 60) % 30 === 0;
      return input({ x: seat === 1 ? -1 : 0, a: press, pressedA: press });
    };
    expect(run(state, 4, tap)).toContain("kick");
    expect(goat(state, 1).y).toBeGreaterThanOrEqual(top);

    put(goat(state, 0), from + 2, top - 1, null);
    put(goat(state, 1), from + 2, top - 3, null);
    expect(run(state, 0.8, tap)).not.toContain("kick");
  });

  it("stays whole and calm whatever people press", () => {
    for (const { id } of SECTIONS) {
      const state = herd(8, [id], 3);
      const rng = createRng(5);
      const last: Input[] = Array.from({ length: 8 }, () => NO_INPUT);
      run(state, 20, (seat, s) => {
        for (const r of s.ropes) expect(r.stretch, id).toBeLessThan(6);
        for (const g of s.goats) expect(Math.hypot(g.vx, g.vy), id).toBeLessThan(45);
        const next = monkeyInput(game.controls(s, seat, "en"), rng, last[seat] as Input);
        last[seat] = next;
        return next;
      });
    }
  });
});

describe("mistakes", () => {
  it("makes a goat dizzy in thorns, and a nudge wakes it early", () => {
    const wakes = [1.1, 3].map((distance) => {
      const state = herd(2, ["brambles"]);
      const y = goat(state, 0).y;
      put(goat(state, 0), 4, y);
      put(goat(state, 1), 4 - distance, y);
      goat(state, 0).dizzy = RULES.dizzySeconds;
      let seconds = 0;
      while (goat(state, 0).dizzy > 0) {
        step(state, [], nothing);
        seconds += STEP;
      }
      return { seconds, woken: goat(state, 1).stats.woken };
    });
    expect(wakes[0]?.seconds).toBeCloseTo(RULES.dizzyLeast, 1);
    expect(wakes[0]?.woken).toBe(1);
    expect(wakes[1]?.seconds).toBeCloseTo(RULES.dizzySeconds, 1);
    expect(wakes[1]?.woken).toBe(0);
  });

  it("hits a goat that walks into thorns once, and not again at once", () => {
    const state = herd(2, ["brambles"]);
    const thorns = mountain(state).thorns[0] as { x0: number; y: number };
    for (const i of [0, 1]) put(goat(state, i), thorns.x0 - 1 - i, thorns.y);
    const events = run(state, 1, (seat) => input({ x: seat === 0 ? 1 : 0 }));
    expect(events.filter((e) => e === "dizzy")).toHaveLength(1);
  });

  it.each([0, 1])("blames the first goat that slipped, here seat %i, and gives it the bell", (guilty) => {
    const state = herd(2, ["bigGap"]);
    const { from, top } = gapOf(state);
    put(goat(state, guilty), from + 2, top - 1, null);
    put(goat(state, 1 - guilty), from + 2.5, top + 0.5, null);
    for (const g of state.goats) g.stoodAt = top;
    const events = run(state, 2.2);
    expect(events).toContain("fallen");
    expect(state.blame).toBe(guilty);
    expect(goat(state, guilty).stats.blamed).toBe(1);
    expect(goat(state, 1 - guilty).stats.blamed).toBe(0);
  });

  it("brings the herd back to its flag, and calls the eagle after three falls", () => {
    const state = herd(2, ["bigGap", "steps"]);
    const { from, top } = gapOf(state);
    for (let fall = 1; fall <= RULES.fallsBeforeEagle; fall++) {
      expect(state.flag).toBe(0);
      for (const g of state.goats) put(g, from + 2, top - 1, null);
      run(state, RULES.lostAfter + RULES.fallPause + 0.3);
      expect(state.phase).toBe("climb");
    }
    expect(state.flag).toBe(1);
    expect(state.eagles).toBe(1);
    const flag = mountain(state).flags[1] as { x: number };
    for (const g of state.goats) expect(Math.abs(g.x - flag.x)).toBeLessThan(4);
  });

  it("does not count a fall while somebody still stands", () => {
    const state = herd(3, ["bigGap"]);
    const { from, top } = gapOf(state);
    put(goat(state, 0), from - 1, top);
    put(goat(state, 1), from + 1, top - 2, null);
    put(goat(state, 2), from - 2, top);
    run(state, 5);
    expect(state.falls).toBe(0);
  });
});

describe("the mountain", () => {
  it("drops loose stone after a while and brings it back", () => {
    const state = herd(2, ["looseStones"]);
    const p = mountain(state).planks[0] as { x0: number; y: number };
    put(goat(state, 0), p.x0 + 1, p.y, 0);
    put(goat(state, 1), p.x0 - 2.4, p.y);
    const events = run(state, holdsFor(state) + 0.2);
    expect(events).toContain("crack");
    expect(events).toContain("crumble");
    expect(goat(state, 0).on).toBeNull();
    run(state, RULES.crumbleBack + 0.1);
    expect(state.loose[0]).toBe(0);
  });

  it("blows back everyone who does not dig in", () => {
    const state = herd(2, ["windyPass"]);
    const pass = mountain(state).passes[0] as { x0: number; x1: number; phase: number };
    const y = goat(state, 0).y;
    put(goat(state, 0), pass.x0 + 4, y);
    put(goat(state, 1), pass.x0 + 5.5, y);
    while (wind(pass, state.time) !== 1) state.time += STEP;
    run(state, 0.4, (seat) => input({ b: seat === 1 }));
    expect(goat(state, 0).x).toBeLessThan(pass.x0 + 3.5);
    expect(goat(state, 1).x).toBeCloseTo(pass.x0 + 5.5, 1);
  });

  it("throws goats from hay onto the ledge above", () => {
    const state = herd(2, ["haystack"]);
    const hay = mountain(state).hay[0] as { x: number; y: number };
    put(goat(state, 0), hay.x, hay.y);
    put(goat(state, 1), hay.x - 0.3, hay.y);
    run(state, 1.2, (_, s) => input({ x: goat(s, 0).y > hay.y + 4 ? 1 : 0.2 }));
    expect(goat(state, 0).y).toBeCloseTo(hay.y + 4);
  });

  it("has every bell in reach of a jump or of a goat on the rope, and never inside rock", () => {
    for (const { id } of SECTIONS) {
      const m = buildMountain([id]);
      for (const bell of m.bells) {
        const inside = m.rocks.some((r) => bell.x > r.x0 && bell.x < r.x1 && bell.y < r.top + 0.3);
        expect(inside, `${id}: bell in rock at ${bell.x}`).toBe(false);
        const near = m.route.some((s) => {
          const away = Math.max(0, s.x0 - bell.x, bell.x - s.x1);
          const above = bell.y - s.y;
          const bounce = m.hay.some((h) => Math.abs(h.x - bell.x) < 4) ? 5.5 : 0;
          const lift = m.planks[s.plank]?.dy ?? 0;
          return above >= 0
            ? away < 3 && above < Math.max(bounce, 3.6 + lift)
            : Math.hypot(away, above) < RULES.rope + 0.6;
        });
        expect(near, `${id}: bell out of reach at ${bell.x}`).toBe(true);
      }
    }
  });

  it.each(SECTIONS.map((s) => s.id))("can be climbed by bots: %s", (id) => {
    for (const count of [2, 4, 8]) {
      for (let seed = 1; seed <= 4; seed++) {
        const state = herd(count, [id], seed);
        state.clock = state.total = 100;
        const rng = createRng(seed);
        run(state, 104, (seat, s) => (seat < count ? game.bot(s, seat, "normal", rng) : NO_INPUT));
        expect(state.phase, `${count} goats, seed ${seed}`).toBe("won");
      }
    }
  });
});

describe("the last cable car", () => {
  const arrive = (late: boolean) => {
    const state = herd(2, ["steps"]);
    const m = mountain(state);
    const y = m.flags.at(-1)?.y as number;
    state.flag = m.flags.length - 1;
    put(goat(state, 0), goal(m) + 3, y);
    put(goat(state, 1), goal(m) + (late ? -0.4 : 1), y);
    return state;
  };

  it("waits for the last goat", () => {
    const state = arrive(true);
    run(state, 0.5);
    expect(state.phase).toBe("climb");
    run(state, 0.5, () => input({ x: 1 }));
    expect(state.phase).toBe("won");
  });

  it("still takes a herd that arrives in the very last step", () => {
    const state = arrive(false);
    state.clock = STEP / 2;
    run(state, 0.1);
    expect(state.phase).toBe("won");
  });

  it("leaves without them when the clock ends", () => {
    const state = arrive(true);
    state.clock = 0.1;
    run(state, 0.2 + RULES.endPause);
    expect(outcome(state)).toEqual({ won: false, stars: 0, id: "missed" });
  });

  it("gives one star for arriving, one for bells and one for being early", () => {
    for (const [bells, early, stars] of [
      [false, false, 1],
      [true, false, 2],
      [false, true, 2],
      [true, true, 3],
    ] as const) {
      const state = arrive(false);
      state.bells.fill(bells);
      state.clock = state.total * (early ? 0.5 : 0.1);
      run(state, 0.2 + RULES.endPause);
      expect(outcome(state)?.stars).toBe(stars);
    }
  });
});
