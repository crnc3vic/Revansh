import { clamp, type Emit, type Input, lerp, NO_INPUT, STEP } from "@gamerr/kit";
import { RULES } from "./rules.ts";
import type { Mark } from "./types.ts";

const R = RULES.dash;

export interface Runner {
  seat: number;
  lane: number;
  x: number;
  v: number;
  /** The foot that stepped last. 0 before the first step. */
  foot: 0 | 1 | 2;
  /** Seconds since the last step. */
  since: number;
  /** How well the last step was timed, 0 to 1. */
  timing: number;
  /** -1 the last step came too early, 1 too late, 0 good. */
  off: -1 | 0 | 1;
  steps: number;
  /** Time of this run, or null while running. */
  home: number | null;
  best: number | null;
  /** Furthest distance, for toys that never got home. */
  reach: number;
}

export interface Dash {
  kind: "dash";
  run: number;
  /** Seconds since "go". Negative while everyone waits. */
  clock: number;
  /** Seconds until the run ends for all, once someone is home. */
  closing: number | null;
  rest: number;
  runners: Runner[];
}

export function startDash(seats: readonly number[]): Dash {
  return {
    kind: "dash",
    run: 0,
    clock: -R.readySeconds,
    closing: null,
    rest: 0,
    runners: seats.map((seat, lane) => ({ ...ready, seat, lane, best: null, reach: 0 })),
  };
}

const ready = { x: 0, v: 0, foot: 0, since: 0, timing: 0, off: 0, steps: 0, home: null } as const;

/** Seconds between two steps at this speed. */
export const beat = (v: number) => lerp(R.slowBeat, R.fastBeat, clamp(v / R.fullSpeed, 0, 1));

export function stepDash(s: Dash, inputs: readonly Input[], emit: Emit): boolean {
  if (s.rest > 0) {
    s.rest -= STEP;
    for (const r of s.runners) coast(r);
    if (s.rest > 0) return false;
    if (s.run + 1 >= R.runs) return true;
    s.run++;
    s.clock = -R.readySeconds;
    s.closing = null;
    // The outer lanes swap with the inner ones, so nobody runs twice next to the same rival.
    for (const r of s.runners) Object.assign(r, ready, { lane: (r.lane * 3 + 1) % (s.runners.length + 1) });
    const order = [...s.runners].sort((a, b) => a.lane - b.lane || a.seat - b.seat);
    for (const [lane, r] of order.entries()) r.lane = lane;
    return false;
  }
  const before = s.clock;
  s.clock += STEP;
  if (s.clock < 0) return false;
  if (before < 0) emit({ type: "gun" });
  let first = false;
  for (const r of s.runners) {
    if (r.home !== null) {
      coast(r);
      continue;
    }
    const input = inputs[r.seat] ?? NO_INPUT;
    r.since += STEP;
    // Both thumbs in one step: the foot whose turn it is goes first.
    if (input.pressedA && input.pressedB) tread(r, r.foot === 1 ? 2 : 1, emit);
    else if (input.pressedA) tread(r, 1, emit);
    else if (input.pressedB) tread(r, 2, emit);
    r.v *= Math.exp(-R.drag * STEP);
    r.x += r.v * STEP;
    r.reach = Math.max(r.reach, Math.min(r.x, R.length));
    if (r.x < R.length) continue;
    r.home = s.clock - (r.x - R.length) / r.v;
    if (r.best === null || r.home < r.best) r.best = r.home;
    if (s.closing === null) first = true;
    emit({ type: "home", seat: r.seat, power: s.closing === null ? 1 : 0.4, buzz: [r.seat] });
  }
  if (first) s.closing = R.closingSeconds;
  else if (s.closing !== null) s.closing -= STEP;
  const over = s.runners.every((r) => r.home !== null) || (s.closing ?? 1) <= 0 || s.clock > R.runSeconds;
  if (over) s.rest = R.restSeconds;
  return false;
}

function tread(r: Runner, foot: 1 | 2, emit: Emit): void {
  if (foot === r.foot) {
    r.v *= R.trip;
    r.timing = 0;
    r.off = 0;
    emit({ type: "trip", seat: r.seat, power: 0.4, buzz: [r.seat] });
  } else {
    const error = r.foot === 0 ? 0 : r.since - beat(r.v);
    r.timing = 1 - clamp((Math.abs(error) - R.exact) / R.window, 0, 1);
    r.off = r.timing > 0.6 ? 0 : error < 0 ? -1 : 1;
    r.v += R.kick * lerp(R.leastKick, 1, r.timing);
    r.steps++;
    emit({ type: "tread", seat: r.seat, power: r.timing });
  }
  r.foot = foot;
  r.since = 0;
}

function coast(r: Runner): void {
  r.v *= Math.exp(-2.6 * STEP);
  r.x += r.v * STEP;
}

export function marksDash(s: Dash): Mark[] {
  return s.runners.map((r) => ({
    seat: r.seat,
    value: r.best !== null ? 1000 - r.best : r.reach,
    tie: 0,
    unit: r.best !== null ? "time" : r.reach > 0 ? "run" : "none",
    shown: r.best ?? Math.floor(r.reach),
  }));
}
