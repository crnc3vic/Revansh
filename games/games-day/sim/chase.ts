import { clamp, damp, type Emit, type Input, lerp, NO_INPUT, type Rng, rand, randRange, STEP } from "@gamerr/kit";
import { RULES } from "./rules.ts";

const R = RULES.chase;

export interface Obstacle {
  x: number;
  kind: "hurdle" | "bar";
}

export interface Chaser {
  seat: number;
  lane: number;
  /** Seconds after the first toy at which this one may go. */
  delay: number;
  x: number;
  v: number;
  /** Seconds into the jump, or null on the ground. */
  air: number | null;
  /** Seconds since the duck began, or null when upright. */
  duck: number | null;
  /** Seconds that an early press still counts. */
  wantJump: number;
  stumble: number;
  boost: number;
  /** Index of the next obstacle. */
  next: number;
  /** Indexes of obstacles this toy knocked over, for the picture. */
  knocked: number[];
  clean: number;
  /** Crossing time, or null while running. */
  home: number | null;
  /** 1 for the winner. 0 while running. */
  place: number;
}

export interface Chase {
  kind: "chase";
  clock: number;
  length: number;
  course: Obstacle[];
  closing: number | null;
  chasers: Chaser[];
  /** Share of the course that each seat had done when the winner came home. */
  share: Record<number, number>;
}

export function startChase(entries: readonly { seat: number; start: number }[], quick: boolean, rng: Rng): Chase {
  const length = quick ? R.lengthQuick : R.length;
  const most = Math.max(...entries.map((e) => e.start));
  const course: Obstacle[] = [];
  let same = 0;
  for (let x: number = R.first; x < length - 8; ) {
    const last = course.at(-1)?.kind;
    let kind: Obstacle["kind"] = rand(rng) < 0.6 ? "hurdle" : "bar";
    // Never more than three of a kind in a row, or thumbs fall asleep.
    if (kind === last && ++same >= 3) kind = last === "bar" ? "hurdle" : "bar";
    if (kind !== last) same = 1;
    course.push({ x, kind });
    x += lerp(R.wide, R.tight, x / length) * randRange(rng, 0.9, 1.12);
  }
  return {
    kind: "chase",
    clock: 0,
    length,
    course,
    closing: null,
    share: {},
    chasers: entries.map(({ seat, start }, lane) => ({
      seat,
      lane,
      delay: Math.min(RULES.largestGap, most - start),
      x: 0,
      v: 0,
      air: null,
      duck: null,
      wantJump: 0,
      stumble: 0,
      boost: 0,
      next: 0,
      knocked: [],
      clean: 0,
      home: null,
      place: 0,
    })),
  };
}

export const height = (c: Chaser) => {
  if (c.air === null) return 0;
  const t = c.air / R.airSeconds;
  return R.jumpHeight * 4 * t * (1 - t);
};

export function stepChase(s: Chase, inputs: readonly Input[], emit: Emit): boolean {
  s.clock += STEP;
  const crossed: Chaser[] = [];
  for (const c of s.chasers) {
    if (c.home !== null) {
      c.v *= Math.exp(-1.6 * STEP);
      c.x += c.v * STEP;
      fly(c);
      c.duck = null;
      continue;
    }
    // A head start is exact, also when it ends between two steps.
    const time = clamp(s.clock - c.delay, 0, STEP);
    if (time === 0) continue;
    if (time < STEP || (s.clock <= STEP * 1.5 && c.delay === 0))
      emit({ type: "release", seat: c.seat, buzz: [c.seat] });
    steer(c, inputs[c.seat] ?? NO_INPUT, emit);
    const want =
      R.speed * (c.boost > 0 ? R.boostSpeed : 1) * (c.duck !== null ? R.duckSpeed : 1) * (c.stumble > 0 ? 0.4 : 1);
    c.v += (want - c.v) * damp(R.pick, time);
    c.boost = Math.max(0, c.boost - time);
    c.stumble = Math.max(0, c.stumble - time);
    c.x += c.v * time;
    const o = s.course[c.next];
    if (o && c.x >= o.x) meet(c, o, emit);
    if (c.x >= s.length) crossed.push(c);
  }
  for (const c of crossed) c.home = s.clock - (c.x - s.length) / c.v;
  const winnerWasHome = s.closing !== null;
  const homeBefore = s.chasers.filter((c) => c.place > 0).length;
  // Two toys can cross in the same step. The time between steps decides.
  crossed.sort((a, b) => (a.home as number) - (b.home as number));
  for (const [i, c] of crossed.entries()) {
    c.place = homeBefore + i + 1;
    emit({ type: "finish", seat: c.seat, power: c.place === 1 ? 1 : 0.3, buzz: [c.seat] });
  }
  if (crossed.length > 0 && !winnerWasHome) {
    s.closing = R.closingSeconds;
    for (const c of s.chasers) s.share[c.seat] = Math.min(1, c.x / s.length);
  } else if (s.closing !== null) s.closing -= STEP;
  return s.chasers.every((c) => c.home !== null) || (s.closing ?? 1) <= 0 || s.clock > R.limitSeconds;
}

function fly(c: Chaser): void {
  if (c.air === null) return;
  c.air += STEP;
  if (c.air >= R.airSeconds) c.air = null;
}

function steer(c: Chaser, input: Input, emit: Emit): void {
  c.wantJump = input.pressedA ? R.buffer : Math.max(0, c.wantJump - STEP);
  fly(c);
  if (c.duck !== null) {
    c.duck += STEP;
    if (!input.b && c.duck >= R.duckSeconds) c.duck = null;
  }
  if (c.air !== null || c.stumble > 0) return;
  if (c.wantJump > 0 && c.duck === null) {
    c.air = 0;
    c.wantJump = 0;
    emit({ type: "jump", seat: c.seat });
  } else if (input.b && c.duck === null) {
    c.duck = 0;
    emit({ type: "duck", seat: c.seat });
  }
}

function meet(c: Chaser, o: Obstacle, emit: Emit): void {
  const index = c.next++;
  const jump = c.air === null ? 0 : c.air / R.airSeconds;
  const over = o.kind === "hurdle" && height(c) > R.hurdleHeight;
  const under = o.kind === "bar" && c.duck !== null;
  if (!over && !under) {
    c.v = R.stumbleSpeed;
    c.stumble = R.stumbleSeconds;
    c.boost = 0;
    c.air = null;
    c.duck = null;
    c.knocked.push(index);
    emit({ type: "knock", seat: c.seat, x: o.x, power: 0.7, buzz: [c.seat] });
    return;
  }
  const clean = over ? Math.abs(jump - 0.5) < R.cleanJump : (c.duck as number) < R.cleanDuck;
  if (!clean) return;
  c.clean++;
  c.boost = R.boostSeconds;
  emit({ type: "clean", seat: c.seat, x: o.x, power: 0.5 });
}

/** Best first. `lot` breaks a tie that is left. */
export function orderChase(s: Chase, lot: (seat: number) => number): Chaser[] {
  return [...s.chasers].sort(
    (a, b) =>
      (a.home ?? Number.MAX_VALUE) - (b.home ?? Number.MAX_VALUE) ||
      b.x - a.x ||
      a.delay - b.delay ||
      lot(a.seat) - lot(b.seat),
  );
}
