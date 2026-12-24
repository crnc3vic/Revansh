import { type Action, createRng, type Input, input, NO_INPUT } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import { type BotSkill, curveFor, play, SKILL } from "./bots.ts";
import game from "./index.ts";
import { aim, canPick, create, leader, type Player, pickId, rivals, type State, step, throwId } from "./sim/index.ts";
import { isUp, placePin, rack, spotAt } from "./sim/pins.ts";
import { PINS, RULES } from "./sim/rules.ts";

const player = (state: State, seat: number) => state.players.find((p) => p.seat === seat) as Player;
const act = (action: Action) => input({ actions: [action] });

/** The flick that arrives at `target` and swings out by `swing` on the way. */
const flick = (state: State, seat: number, target: number, swing = 0) =>
  act({
    type: "flick",
    id: throwId(state, player(state, seat)),
    angle: target / RULES.aimGain,
    speed: 2.6,
    curve: curveFor(swing),
  });

function run(state: State, seconds: number, first: Input[] = []): string[] {
  const events: string[] = [];
  for (let i = 0; i < Math.round(seconds * 60); i++)
    step(state, i === 0 ? first : [], (e) => events.push(`${e.type} ${e.seat ?? ""} ${e.text ?? ""}`.trim()));
  return events;
}

/** Leaves only these pins, for a ball down the middle to take or miss. */
const stand = (p: Player, ...spots: number[]) => {
  p.pins = spots.map(placePin);
};

/** Everyone has finished the frame. */
const close = (state: State) => {
  for (const p of state.players) p.stage = "done";
};

describe("rolling", () => {
  it("follows the line that the finger drew", () => {
    expect(aim({ angle: 0, speed: 2, curve: 0 })).toMatchObject({ target: 0, bulge: 0 });
    expect(aim({ angle: 0.1, speed: 2, curve: 0 }).target).toBeGreaterThan(0);
    // A flick that ends turning right has swung out to the left.
    expect(aim({ angle: 0, speed: 2, curve: 1 }).bulge).toBeCloseTo(-RULES.curveGain);
    expect(aim({ angle: 0, speed: 2, curve: RULES.curveFree / 2 }).bulge).toBe(0);
  });

  it("is no faster for a wild flick than for a quick one", () => {
    expect(aim({ angle: 0, speed: 10, curve: 0 }).speed).toBe(RULES.fastBall);
    expect(aim({ angle: 0, speed: 0, curve: 0 }).speed).toBe(RULES.slowBall);
  });

  it("drops a straight ball into the gutter of a lane that bends, and lets a curved one through", () => {
    for (const side of [-1, 1]) {
      const down = [0, side].map((swing) => {
        const state = create(setup(1));
        player(state, 0).bend = side * 0.8;
        run(state, 4, [flick(state, 0, 0, swing * 0.8)]);
        return 10 - player(state, 0).pins.length;
      });
      expect(down[0]).toBe(0);
      expect(down[1]).toBeGreaterThan(5);
    }
  });

  it("treats left and right alike", () => {
    // Mirrored balls knock down mirrored pins.
    const mirror = (spot: number) => rack().findIndex((p) => p.z === spotAt(spot).z && p.x === -spotAt(spot).x);
    for (const x of [0.05, 0.21, 0.4]) {
      const left = [x, -x].map((target) => {
        const state = create(setup(1));
        run(state, 3.5, [flick(state, 0, target)]);
        return player(state, 0).pins.map((p) => p.spot);
      });
      const [a, b] = left as [number[], number[]];
      expect(a.map(mirror).sort()).toEqual([...b].sort());
    }
  });

  it("ignores a second flick while the ball rolls", () => {
    const state = create(setup(1));
    run(state, 0.5, [flick(state, 0, 0.1)]);
    const { target } = player(state, 0).roll as { target: number };
    run(state, 0.1, [flick(state, 0, -0.5)]);
    expect(player(state, 0).roll?.target).toBe(target);
  });

  it("never leaves a pin half fallen", () => {
    const rng = createRng(4);
    for (let i = 0; i < 60; i++) {
      const state = create(setup(1));
      run(state, 5, [play(state, 0, { ...SKILL.easy, pause: 1e-9 }, rng), NO_INPUT]);
      expect(player(state, 0).pins.every((p) => isUp(p) && p.x === spotAt(p.spot).x)).toBe(true);
    }
  });
});

describe("scoring", () => {
  const frame = (last: boolean, ...shots: [number[], number][]) => {
    const state = create(setup(2));
    if (last) state.frame = state.frames - 1;
    const p = player(state, 0);
    shots.forEach(([pins, target], i) => {
      if (i === 0) stand(p, ...pins);
      run(state, 5, [flick(state, 0, target)]);
    });
    return p;
  };

  it("pays a strike", () => {
    const p = frame(false, [[0], 0]);
    expect(p).toMatchObject({ score: RULES.strike, stage: "done", spins: 1, strikes: 1 });
  });

  it("pays a spare", () => {
    const p = frame(false, [[6], 0], [[6], spotAt(6).x]);
    expect(p).toMatchObject({ score: RULES.spare, stage: "done", spins: 1, spares: 1 });
  });

  it("pays one for each pin when some are left, and no spin", () => {
    const p = frame(false, [[6, 9], spotAt(6).x], [[], -3]);
    expect(p).toMatchObject({ score: 9, stage: "done", spins: 0, nearly: 1 });
  });

  it("pays double in the last frame", () => {
    expect(frame(true, [[0], 0]).score).toBe(RULES.strike * RULES.lastTimes);
  });

  it("holds no more than the most spins", () => {
    const state = create(setup(2));
    const p = player(state, 0);
    p.spins = RULES.spins;
    stand(p, 0);
    run(state, 4, [flick(state, 0, 0)]);
    expect(p.spins).toBe(RULES.spins);
  });
});

describe("clocks", () => {
  it("counts a flick in the last step", () => {
    const state = create(setup(1));
    player(state, 0).clock = 0.001;
    run(state, 1 / 60, [flick(state, 0, 0)]);
    expect(player(state, 0).stage).toBe("roll");
  });

  it("gives up a ball that is not thrown, and still offers the second", () => {
    const state = create(setup(1));
    expect(run(state, RULES.openingClock + 0.1)).toContain("late 0");
    expect(player(state, 0)).toMatchObject({ ball: 1, stage: "sweep" });
    run(state, 1, []);
    run(state, 5, [flick(state, 0, 0)]);
    expect(player(state, 0).frames).toHaveLength(1);
  });

  it.each([0, 1])("lets nobody wait more than 20 seconds for a slow rival, frame %i", (number) => {
    const state = create(setup(2, 1, "full"));
    state.frame = number;
    if (number > 0) for (const p of state.players) p.clock = RULES.firstClock;
    const [quick, slow] = [player(state, 0), player(state, 1)];
    stand(quick, 0);
    let waited = 0;
    for (let i = 0; i < 60 * 60 && state.frame === number; i++) {
      // The slow one always throws the slowest ball in the last moment, leaves a pin for later, and does not pick.
      const target = slow.ball === 0 ? 0.3 : (slow.pins[0]?.x ?? 0);
      const late = act({
        type: "flick",
        id: throwId(state, slow),
        angle: target / RULES.aimGain,
        speed: 0,
        curve: 0,
      });
      const inputs = [
        i === 60 ? flick(state, 0, 0) : NO_INPUT,
        slow.stage === "aim" && slow.clock < 0.05 ? late : NO_INPUT,
      ];
      step(state, inputs, () => {});
      if (quick.stage === "done") waited++;
    }
    expect(state.frame).toBe(number + 1);
    expect(slow.gutters).toBe(0);
    expect(waited / 60).toBeLessThan(20);
  });

  it("tells a player with a split to take one side", () => {
    const state = create(setup(1));
    const p = player(state, 0);
    p.pins = [placePin(0), placePin(6), placePin(9)];
    run(state, 3.5, [flick(state, 0, 0)]);
    expect(p.pins.map((pin) => pin.spot)).toEqual([6, 9]);
    expect(p.advice).toMatch(/split/i);
  });
});

describe("bending", () => {
  function between(count: number, ...spins: number[]): State {
    const state = create(setup(count, 1, "full"));
    close(state);
    spins.forEach((n, i) => {
      (state.players[i] as Player).spins = n;
    });
    // Equal scores, so nobody wears the crown.
    return state;
  }
  const choose = (state: State, seat: number, rival: number) =>
    act({ type: "choice", id: pickId(state), value: rivals(state, seat).findIndex((p) => p.seat === rival) });

  it("costs one spin and bends the lane for the next frame only", () => {
    const state = between(3, 2);
    run(state, 0.1, [choose(state, 0, 2)]);
    expect(player(state, 0)).toMatchObject({ spins: 1, pick: 2, given: 1 });
    run(state, RULES.pickSeconds);
    expect(state.frame).toBe(1);
    expect(Math.abs(player(state, 2).bend)).toBe(RULES.bends[1]);
    expect(player(state, 2).benders).toEqual([0]);
    expect(player(state, 1).bend).toBeCloseTo(0);
    close(state);
    player(state, 0).spins = 0;
    run(state, RULES.pickSeconds + 0.1);
    expect(player(state, 2).bend).toBeCloseTo(0);
  });

  it("bends further with each spin, up to the most", () => {
    const state = between(6, 1, 1, 1, 1);
    run(
      state,
      0.1,
      [0, 1, 2, 3].map((s) => choose(state, s, 5)),
    );
    run(state, RULES.pickSeconds);
    expect(Math.abs(player(state, 5).bend)).toBe(RULES.bends.at(-1));
    expect(player(state, 5).benders).toEqual([0, 1, 2, 3]);
  });

  it("bends every lane of a frame to the same side", () => {
    const state = between(4, 1, 1);
    run(state, 0.1, [choose(state, 0, 1), choose(state, 1, 0)]);
    run(state, RULES.pickSeconds);
    expect(player(state, 0).bend).toBe(player(state, 1).bend);
  });

  it("bends the lane of whoever leads alone", () => {
    const state = between(3);
    player(state, 1).score = 20;
    run(state, RULES.restSeconds + 0.1);
    expect(leader(state)).toBe(1);
    expect(state.players.map((p) => Math.abs(p.bend))).toEqual([0, RULES.bends[1], 0]);
    expect(player(state, 1).benders).toEqual([]);
  });

  it("can be used once a frame, and never without a spin", () => {
    const state = between(3, 2, 0);
    run(state, 0.1, [choose(state, 0, 2), choose(state, 1, 2)]);
    run(state, 0.1, [choose(state, 0, 1)]);
    expect(player(state, 0)).toMatchObject({ spins: 1, pick: 2 });
    expect(player(state, 1)).toMatchObject({ spins: 0, pick: -1 });
  });

  it("counts a pick in the last step, and keeps the spin of a player who does not pick", () => {
    const state = between(3, 1, 1);
    run(state, 0.1);
    state.clock = 0.001;
    run(state, 1 / 60, [choose(state, 0, 2)]);
    if (state.frame === 0) run(state, RULES.restSeconds);
    expect(player(state, 2).benders).toEqual([0]);
    expect(player(state, 1).spins).toBe(1);
  });

  it("is a secret until the lanes bend", () => {
    const state = between(3, 1);
    player(state, 0).frames.push({ call: "strike", points: RULES.strike });
    run(state, 0.1, [choose(state, 0, 2)]);
    const other = JSON.stringify([game.controls(state, 1, "en"), game.controls(state, 2, "en")]);
    expect(other).not.toMatch(/bend/);
    expect(JSON.stringify(game.controls(state, 0, "en"))).toMatch(/P3/);
  });

  it("is not offered after the last frame", () => {
    const state = between(2, 1);
    state.frame = state.frames - 1;
    expect(canPick(state, player(state, 0))).toBe(false);
  });
});

describe("the end", () => {
  function tied(): State {
    const state = create(setup(3));
    state.frame = state.frames - 1;
    player(state, 0).score = player(state, 1).score = 40;
    close(state);
    run(state, RULES.restSeconds + 0.1);
    expect(state.phase).toBe("rolloff");
    return state;
  }

  it.each([0, 1])("gives a tie to the ball closer to the pin, seat %i", (closer) => {
    const state = tied();
    const far = (seat: number) => (seat === closer ? 0.05 : 0.18);
    run(state, 8, [flick(state, 0, far(0)), flick(state, 1, -far(1)), flick(state, 2, 0)]);
    expect(player(state, closer).distance).toBeCloseTo(0.05, 2);
    expect(player(state, 2).distance).toBeNull();
    expect(game.result(state)?.map((r) => r.seat)).toEqual([closer, 1 - closer, 2]);
  });

  it("puts a gutter ball behind any ball that stays on the lane", () => {
    const state = tied();
    run(state, 8, [flick(state, 0, -3), flick(state, 1, 0.5)]);
    expect(game.result(state)?.[0]?.seat).toBe(1);
  });

  it("ends a roll-off in which nobody throws", () => {
    const state = tied();
    run(state, RULES.firstClock + RULES.endSeconds + 0.2);
    expect(game.result(state)?.map((r) => r.place)).toEqual([1, 2, 3]);
  });

  it("needs no roll-off for a clear winner", () => {
    const state = create(setup(2));
    state.frame = state.frames - 1;
    player(state, 1).score = 3;
    close(state);
    run(state, RULES.restSeconds + 0.1);
    expect(game.result(state)?.[0]?.seat).toBe(1);
  });
});

it("keeps the pins inside the lane box", () => {
  for (const pin of rack()) expect(Math.abs(pin.x) + PINS.radius).toBeLessThan(RULES.halfWidth);
});

describe("balance", () => {
  /** Share of 80 full matches that one special bot wins against three others. */
  const wins = (star: BotSkill, others: BotSkill) => {
    let count = 0;
    for (let i = 0; i < 80; i++) {
      const seat = i % 4;
      const all = setup(4, i + 1, "full");
      const rngs = all.seats.map((s) => createRng(i * 77 + s.id * 7919));
      const { result } = playMatch(game, {
        setup: { ...all, seats: all.seats.map((s) => ({ ...s, bot: false })) },
        human: (m, s) => play(m.state, s, s === seat ? star : others, rngs[s]!),
      });
      if (result?.[0]?.seat === seat) count++;
    }
    return count / 80;
  };

  it("lets a player with twice the aim win most matches, but not nearly all", () => {
    const { normal } = SKILL;
    const share = wins({ ...normal, sway: normal.sway / 2, warp: normal.warp / 2 }, normal);
    expect(share).toBeGreaterThan(0.45);
    expect(share).toBeLessThan(0.85);
  });

  it("gives a weak player little chance, as skill decides", () => {
    expect(wins(SKILL.easy, SKILL.normal)).toBeLessThan(0.2);
  });
});
