import {
  type Action,
  clamp,
  createRng,
  type Emit,
  giveAwards,
  type Input,
  type MatchSetup,
  mix,
  type Result,
  type Rng,
  rand,
  randInt,
  rank,
  STEP,
} from "@gamerr/kit";
import { type Ball, isBusy, isUp, movePins, type Pin, placePin, rack } from "./pins.ts";
import { PINS, RULES } from "./rules.ts";

export interface Roll extends Ball {
  /** Where the ball arrives, and how far it swings out on the way there. */
  target: number;
  bulge: number;
  speed: number;
  /** Seconds since the ball reached the pins. */
  after: number;
}

export type Call = "strike" | "spare" | "open";

/** A key in the `advice` texts. */
export type Advice =
  "tooSlow" | "curveRight" | "curveLeft" | "tooFarRight" | "tooFarLeft" | "split" | "middle" | "aimRight" | "aimLeft";

export interface Player {
  seat: number;
  name: string;
  score: number;
  /** Shows how each frame went. */
  frames: { call: Call; points: number }[];
  /** `aim` waits for a flick. `sweep` clears the fallen pins. `done` has finished this frame. */
  stage: "aim" | "roll" | "sweep" | "done";
  /** Seconds left in `aim` or `sweep`. */
  clock: number;
  /** 0 for the first ball of a frame, 1 for the second. */
  ball: number;
  pins: Pin[];
  roll: Roll | null;
  spins: number;
  /** The rival picked for the next frame, or -1. A secret until the lanes bend. */
  pick: number;
  /** Seats that bend this lane now. */
  benders: number[];
  /** Led alone when this frame began, which also bends the lane. */
  crowned: boolean;
  /** Sideways move of the middle of the lane. Positive is to the right. */
  bend: number;
  /** What to change, for the phone. */
  advice: Advice | null;
  /** Roll-off only: distance from the middle of the pin. */
  distance: number | null;
  strikes: number;
  spares: number;
  gutters: number;
  given: number;
  taken: number;
  /** Strikes and spares on a bent lane. */
  tamed: number;
  /** Frames that ended with one pin up. */
  nearly: number;
}

export interface State {
  rng: Rng;
  /** Settles what play could not, so that no seat has an advantage. */
  lot: number;
  /** `between` is the time after a frame, when lanes are picked. */
  phase: "bowl" | "between" | "rolloff" | "over";
  frames: number;
  frame: number;
  /** Seconds left in `between`, or after the last ball of a roll-off. */
  clock: number;
  /** All lanes of a frame bend to the same side, so neighbours never touch. */
  side: -1 | 1;
  players: Player[];
}

export const find = (state: Readonly<State>, seat: number) => state.players.find((p) => p.seat === seat);
export const isLast = (state: Readonly<State>) => state.frame === state.frames - 1;
export const times = (state: Readonly<State>) => (isLast(state) ? RULES.lastTimes : 1);
export const throwId = (state: Readonly<State>, p: Readonly<Player>) => `${state.phase}-${state.frame}-${p.ball}`;
export const pickId = (state: Readonly<State>) => `bend-${state.frame}`;
const topScore = (state: Readonly<State>) => Math.max(...state.players.map((p) => p.score));
export const inRolloff = (state: Readonly<State>, p: Readonly<Player>) => p.score === topScore(state);

/** The seat that leads alone, or -1. */
export function leader(state: Readonly<State>): number {
  const best = state.players.filter((p) => inRolloff(state, p));
  return best.length === 1 && state.players.length > 1 ? (best[0] as Player).seat : -1;
}

/** Players who can be picked, in the order of the buttons. */
export const rivals = (state: Readonly<State>, seat: number) => state.players.filter((p) => p.seat !== seat);

export const canPick = (state: Readonly<State>, p: Readonly<Player>) =>
  (state.phase === "bowl" || state.phase === "between") &&
  p.stage === "done" &&
  p.spins > 0 &&
  p.pick === -1 &&
  !isLast(state) &&
  state.players.length > 1;

/** How far a curve that swings out by 1 in the middle has moved at `z`. The lane and the ball share it. */
export function bow(z: number): number {
  const u = clamp(z / RULES.length, 0, 1);
  return 4 * u * (1 - u);
}

/** The same flick always rolls the same way: the ball draws the line that the finger drew. */
export function aim(flick: { angle: number; speed: number; curve: number }): {
  target: number;
  bulge: number;
  speed: number;
} {
  const bent = Math.max(0, Math.abs(flick.curve) - RULES.curveFree) / (1 - RULES.curveFree);
  const share =
    Math.log(Math.max(0.01, flick.speed) / RULES.slowFinger) / Math.log(RULES.fastFinger / RULES.slowFinger);
  return {
    target: clamp(flick.angle * RULES.aimGain, -3, 3),
    // A flick that ends turning right has swung out to the left.
    bulge: bent === 0 ? 0 : -Math.sign(flick.curve) * bent * RULES.curveGain,
    speed: RULES.slowBall + (RULES.fastBall - RULES.slowBall) * clamp(share, 0, 1),
  };
}

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  return {
    rng,
    lot: randInt(rng, 2 ** 31),
    phase: "bowl",
    frames: setup.length === "quick" ? RULES.quickFrames : RULES.frames,
    frame: 0,
    clock: 0,
    side: rand(rng) < 0.5 ? -1 : 1,
    players: setup.seats.map(({ id, name }) => ({
      seat: id,
      name,
      score: 0,
      frames: [],
      stage: "aim",
      clock: RULES.openingClock,
      ball: 0,
      pins: rack(),
      roll: null,
      spins: 0,
      pick: -1,
      benders: [],
      crowned: false,
      bend: 0,
      advice: null,
      distance: null,
      strikes: 0,
      spares: 0,
      gutters: 0,
      given: 0,
      taken: 0,
      tamed: 0,
      nearly: 0,
    })),
  };
}

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  if (state.phase === "over") return;
  for (const p of state.players) {
    const actions = inputs[p.seat]?.actions ?? [];
    choose(state, p, actions);
    if (p.stage === "aim") waitForFlick(state, p, actions, emit);
    else if (p.stage === "roll") roll(state, p, emit);
    else if (p.stage === "sweep") {
      p.clock -= STEP;
      if (p.clock <= 0) Object.assign(p, { stage: "aim", clock: RULES.secondClock });
    }
  }
  if (state.players.some((p) => p.stage !== "done")) return;
  if (state.phase === "bowl") {
    state.phase = "between";
    state.clock = state.players.some((p) => canPick(state, p)) ? RULES.pickSeconds : RULES.restSeconds;
    return;
  }
  state.clock -= STEP;
  // Nobody waits for a pick that has been made.
  if (state.phase === "between" && !state.players.some((p) => canPick(state, p)))
    state.clock = Math.min(state.clock, RULES.restSeconds);
  if (state.clock > 0) return;
  if (state.phase === "rolloff") state.phase = "over";
  else if (isLast(state)) finish(state, emit);
  else nextFrame(state, emit);
}

function choose(state: State, p: Player, actions: readonly Action[]): void {
  if (!canPick(state, p)) return;
  const choice = actions.find((a) => a.type === "choice" && a.id === pickId(state));
  const rival = choice?.type === "choice" ? rivals(state, p.seat)[choice.value] : undefined;
  if (!rival) return;
  p.pick = rival.seat;
  p.spins--;
  p.given++;
}

function waitForFlick(state: State, p: Player, actions: readonly Action[], emit: Emit): void {
  p.clock -= STEP;
  const id = throwId(state, p);
  const flick = actions.find((a): a is Extract<Action, { type: "flick" }> => a.type === "flick" && a.id === id);
  if (flick) {
    p.roll = { ...aim(flick), x: 0, z: 0, vx: 0, vz: 0, gutter: 0, after: 0 };
    p.roll.vz = p.roll.speed;
    p.stage = "roll";
    emit({ type: "roll", seat: p.seat, power: (p.roll.speed - RULES.slowBall) / (RULES.fastBall - RULES.slowBall) });
    return;
  }
  if (p.clock > 0) return;
  emit({ type: "late", seat: p.seat, buzz: [p.seat] });
  p.advice = "tooSlow";
  score(state, p, 0, emit);
}

/** Where the ball stops following its line and becomes a body among the pins. */
const FREE = RULES.length - PINS.ballRadius - PINS.radius - 0.06;

function roll(state: State, p: Player, emit: Emit): void {
  const ball = p.roll as Roll;
  if (ball.gutter === 0 && ball.z < FREE) {
    ball.z = Math.min(FREE, ball.z + ball.speed * STEP);
    const u = ball.z / RULES.length;
    ball.x = ball.target * u + ball.bulge * bow(ball.z);
    ball.vx = (ball.speed * (ball.target + ball.bulge * 4 * (1 - 2 * u))) / RULES.length;
    ball.vz = ball.speed;
    const off = ball.x - p.bend * bow(ball.z);
    if (Math.abs(off) <= RULES.halfWidth) return;
    ball.gutter = off > 0 ? 1 : -1;
    p.gutters++;
    p.advice = missAdvice(p, ball.gutter);
    emit({ type: "gutter", seat: p.seat, x: ball.x, z: ball.z, buzz: [p.seat] });
    return;
  }
  if (ball.gutter !== 0 && ball.z < FREE) {
    ball.z += ball.speed * STEP;
    ball.x = p.bend * bow(ball.z) + ball.gutter * GUTTER;
    return;
  }
  if (ball.after === 0 && state.phase === "rolloff")
    p.distance = ball.gutter === 0 ? Math.abs(ball.x + ball.vx * ((RULES.length - ball.z) / ball.vz)) : null;
  ball.after += STEP;
  if (ball.gutter !== 0) {
    ball.vx = 0;
    ball.vz = Math.max(ball.vz, RULES.slowBall);
    ball.x = ball.gutter * GUTTER;
  }
  let loudest = 0;
  let count = 0;
  movePins(ball, p.pins, (speed) => {
    loudest = Math.max(loudest, speed);
    count++;
  });
  if (count > 0)
    emit({ type: "hit", seat: p.seat, x: ball.x, z: ball.z, power: Math.min(1, (loudest / 8) * 0.6 + count * 0.1) });
  if (ball.after < PINS.settleSeconds && (ball.z < PINS.pit || isBusy(p.pins))) return;
  const before = p.pins.length;
  p.pins = p.pins.filter(isUp);
  // A ball that never reached the pins has its own advice already.
  if (ball.gutter === 0 || p.pins.length < before) p.advice = hitAdvice(p);
  p.roll = null;
  score(state, p, before - p.pins.length, emit);
}

/** Middle of the gutter, from the middle of the lane. */
export const GUTTER = RULES.halfWidth + 0.1;

function missAdvice(p: Player, side: number): Advice {
  if (p.bend !== 0 && Math.sign(p.bend) !== side) return p.bend > 0 ? "curveRight" : "curveLeft";
  return side > 0 ? "tooFarRight" : "tooFarLeft";
}

/** Points at what is left standing. */
function hitAdvice(p: Player): Advice | null {
  if (p.pins.length === 0) return null;
  const middle = p.pins.reduce((sum, pin) => sum + pin.x, 0) / p.pins.length;
  if (p.pins.every((pin) => Math.abs(pin.x - middle) > 0.2)) return "split";
  if (Math.abs(middle) < 0.12) return "middle";
  return middle > 0 ? "aimRight" : "aimLeft";
}

/** One ball is over: count it, then sweep for the second or close the frame. */
function score(state: State, p: Player, down: number, emit: Emit): void {
  if (state.phase === "rolloff") {
    p.stage = "done";
    state.clock = RULES.endSeconds;
    // Centimetres from the middle of the pin, or nothing for a ball in the gutter.
    emit({ type: "measured", seat: p.seat, text: p.distance === null ? "" : (p.distance * 100).toFixed(0) });
    return;
  }
  const clean = p.pins.length === 0;
  if (!clean && p.ball === 0) {
    p.ball = 1;
    p.stage = "sweep";
    p.clock = RULES.sweepSeconds;
    emit({ type: "first", seat: p.seat, text: String(down) });
    return;
  }
  const call: Call = !clean ? "open" : p.ball === 0 ? "strike" : "spare";
  const points =
    (call === "strike" ? RULES.strike : call === "spare" ? RULES.spare : 10 - p.pins.length) * times(state);
  p.score += points;
  p.frames.push({ call, points });
  p.stage = "done";
  if (call === "strike") p.strikes++;
  if (call === "spare") p.spares++;
  if (clean) {
    p.spins = Math.min(RULES.spins, p.spins + 1);
    if (p.bend !== 0) p.tamed++;
  }
  if (p.pins.length === 1) p.nearly++;
  emit({ type: call, seat: p.seat, text: `+${points}`, ...(clean ? { buzz: [p.seat] } : {}) });
}

function nextFrame(state: State, emit: Emit): void {
  state.frame++;
  state.phase = "bowl";
  state.side = rand(state.rng) < 0.5 ? -1 : 1;
  const crowned = leader(state);
  for (const p of state.players) {
    p.benders = state.players.filter((q) => q.pick === p.seat).map((q) => q.seat);
    p.taken += p.benders.length;
    p.crowned = p.seat === crowned;
    const bends = p.benders.length + (p.crowned ? RULES.crownBends : 0);
    p.bend = state.side * (RULES.bends[Math.min(bends, RULES.bends.length - 1)] as number);
    reset(p, rack(), RULES.firstClock);
    if (p.bend !== 0) emit({ type: "bend", seat: p.seat, power: bends / 3, buzz: [p.seat] });
  }
  for (const p of state.players) p.pick = -1;
  emit({ type: "frame" });
}

function reset(p: Player, pins: Pin[], clock: number): void {
  Object.assign(p, { stage: "aim", ball: 0, roll: null, advice: null, pins, clock });
}

function finish(state: State, emit: Emit): void {
  if (leader(state) !== -1 || state.players.length === 1) {
    state.phase = "over";
    return;
  }
  state.phase = "rolloff";
  for (const p of state.players) {
    Object.assign(p, { bend: 0, benders: [], crowned: false });
    if (inRolloff(state, p)) reset(p, [placePin(0)], RULES.firstClock);
  }
  emit({ type: "rolloff" });
}

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over") return null;
  const of = (seat: number) => find(state, seat) as Player;
  const awards = giveAwards(
    state.players.map((p) => p.seat),
    [
      { id: "strikeMachine", value: (s) => of(s).strikes },
      { id: "tidyFinisher", value: (s) => of(s).spares },
      { id: "laneBender", value: (s) => of(s).given },
      { id: "mostWanted", value: (s) => of(s).taken },
      { id: "unbendable", value: (s) => of(s).tamed },
      { id: "onePinShort", value: (s) => of(s).nearly },
      { id: "gutterPoet", value: (s) => of(s).gutters },
      { id: "honestPins", value: (s) => of(s).frames.filter((f) => f.call === "open").length },
    ],
    "goodSport",
  );
  return rank(
    state.players.map((p) => ({
      seat: p.seat,
      score: p.score,
      // The roll-off first, then a lot drawn at the start.
      tiebreak: (p.distance === null ? 0 : 1000 - p.distance) + mix(state.lot, p.seat) * 1e-6,
      award: awards.get(p.seat) as string,
    })),
  );
}
