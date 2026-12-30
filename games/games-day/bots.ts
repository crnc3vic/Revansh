import { angleTo, clamp, type Input, input, mix, NO_INPUT, type Rng, rand, type Skill, STEP } from "@gamerr/kit";
import type { Chase, Chaser } from "./sim/chase.ts";
import { beat, type Dash } from "./sim/dash.ts";
import type { Hammer } from "./sim/hammer.ts";
import type { State } from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";
import { flickId, type Stones } from "./sim/stones.ts";
import { strength, type Tower, topple } from "./sim/tower.ts";

const SKILL = {
  /** `late` is the usual timing error in seconds, `slip` the chance of a real mistake. */
  easy: { late: 0.11, slip: 0.32, aim: 2.5, react: 0.45, greed: 2 },
  normal: { late: 0.092, slip: 0.26, aim: 2.1, react: 0.4, greed: 2.5 },
  hard: { late: 0.062, slip: 0.15, aim: 1.4, react: 0.29, greed: 4.5 },
} as const;

type Level = (typeof SKILL)[Skill];

export function bot(state: Readonly<State>, seat: number, skill: Skill, rng: Rng): Input {
  const level = SKILL[skill];
  // A few hops in the warm-up look alive.
  if (state.phase === "intro") return rand(rng) < 0.004 ? input({ a: true, pressedA: true }) : NO_INPUT;
  if (state.phase !== "play") return NO_INPUT;
  const c = state.contest;
  const mood = (...keys: number[]) => mix(state.seed, seat, state.at, ...keys);
  switch (c.kind) {
    case "dash":
      return dash(c, seat, level, mood);
    case "hammer":
      return hammer(c, seat, level, mood);
    case "stones":
      return stones(c, seat, level, rng);
    case "tower":
      return tower(c, seat, level, mood);
    case "chase":
      return chase(c, seat, level, mood);
  }
}

/** Chance numbers that stay the same for one decision. */
type Mood = (...keys: number[]) => number;

/** A bell-shaped error around 0 with a spread of about 1. */
const error = (mood: Mood, ...keys: number[]) => (mood(...keys, 1) + mood(...keys, 2) + mood(...keys, 3) - 1.5) * 2;

function dash(s: Dash, seat: number, { late }: Level, mood: Mood): Input {
  const r = s.runners.find((q) => q.seat === seat);
  if (!r || r.home !== null || s.clock < 0) return NO_INPUT;
  const wait = r.foot === 0 ? 0.12 + mood(s.run) * 0.2 : beat(r.v) + error(mood, s.run, r.steps) * late;
  const now = r.foot === 0 ? s.clock : r.since;
  if (now < wait) return NO_INPUT;
  return r.foot === 1 ? input({ b: true, pressedB: true }) : input({ a: true, pressedA: true });
}

function hammer(s: Hammer, seat: number, { late, slip }: Level, mood: Mood): Input {
  const t = s.throwers.find((q) => q.seat === seat);
  if (!t) return NO_INPUT;
  if (t.mode !== "spin") return input({ a: t.mode === "ready" && t.wait === 0 });
  const goal = 1.4 + mood(t.throws, 7) * 2.6 + (mood(t.throws, 8) < slip ? 2 : 0);
  if (t.held < goal && s.clock > 0.7) return input({ a: true });
  const off = angleTo(error(mood, t.throws) * late * 1.6 * t.spin, t.angle);
  return input({ a: !(off >= 0 && off < t.spin * STEP * 1.5) });
}

function stones(s: Stones, seat: number, { aim }: Level, rng: Rng): Input {
  if (s.settling || s.thrown.includes(seat) || s.clock > RULES.stones.aimSeconds - 1.2) return NO_INPUT;
  if (rand(rng) > 0.02) return NO_INPUT;
  const wobble = () => (rand(rng) + rand(rng) + rand(rng) - 1.5) * 2 * aim;
  const R = RULES.stones;
  const wanted = (R.distance - R.shortest) / (R.longest - R.shortest);
  return input({
    actions: [
      {
        type: "flick",
        id: flickId(s),
        angle: wobble() * 0.13,
        speed: clamp(R.softFlick + (R.hardFlick - R.softFlick) * wanted + wobble() * 0.42, 0, 10),
        curve: wobble() * 0.2,
      },
    ],
  });
}

function tower(s: Tower, seat: number, { react, greed, slip }: Level, mood: Mood): Input {
  const t = s.stackers.find((q) => q.seat === seat);
  if (!t || t.down > 0) return NO_INPUT;
  // Sees the tower a little late and not quite right, and keeps a decision for a moment.
  const beatNow = Math.floor(s.clock / 0.12);
  const seen = t.lean - t.turn * react * 0.6 + error(mood, beatNow) * 0.05;
  const k = topple(t.tins);
  const x = clamp(-(seen * (k + 4.5) + t.turn * 3) / strength(t.tins), -1, 1);
  // Now and then it looks away for a moment, as people do.
  if (t.tins > 3 && mood(Math.floor(s.clock / 1.6), 11) < slip * 0.6) return NO_INPUT;
  const calm = Math.abs(t.lean) < 0.09 && Math.abs(t.turn) < 0.22;
  const limit = greed + Math.floor(mood(t.falls, 5) * 5);
  const patience = 1 + mood(t.tins, t.falls, 6) * 1.4;
  return input({ x, pressedA: calm && t.tins < limit && t.stood > patience });
}

function chase(s: Chase, seat: number, { late, slip }: Level, mood: Mood): Input {
  const c = s.chasers.find((q) => q.seat === seat) as Chaser;
  const o = s.course[c.next];
  if (!o || c.home !== null || c.v < 1) return NO_INPUT;
  const seconds = (o.x - c.x) / c.v;
  const wrong = error(mood, c.next) * late * 1.5 + (mood(c.next, 9) < slip ? 0.3 : 0);
  if (o.kind === "hurdle") {
    const jump = seconds < RULES.chase.airSeconds / 2 - wrong;
    return input({ pressedA: jump && c.air === null });
  }
  return input({ b: seconds < 0.22 - wrong });
}
