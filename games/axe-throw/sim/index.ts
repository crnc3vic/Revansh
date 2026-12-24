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
  randInt,
  randRange,
  rank,
  STEP,
  TAU,
} from "@gamerr/kit";
import { RULES } from "./rules.ts";
import { type Disc, OLD_OAK, TARGETS, type Target } from "./targets.ts";

/** An axe that sticks in the wood. `u` and `v` are fixed to the slice, so they turn with it. */
export interface Axe {
  id: number;
  seat: number;
  disc: number;
  u: number;
  v: number;
}

export interface Flight {
  /** Seconds since the throw. */
  t: number;
  /** Where it will land on the wall. */
  x: number;
  y: number;
  /** Only for the picture. */
  curve: number;
}

/** A key in the `advice` texts. */
export type Advice = "tooHigh" | "tooLow" | "tooFarRight" | "tooFarLeft";

export interface Landing {
  x: number;
  y: number;
  /** 0 for a miss. */
  points: number;
  /** What to change, after a miss. */
  advice: Advice | null;
}

export interface Player {
  seat: number;
  score: number;
  flight: Flight | null;
  reload: number;
  throws: number;
  /** Forgotten when a bell rings. */
  last: Landing | null;
  /** Play-off only: distance from the middle. */
  distance: number | null;
  knocks: number;
  lost: number;
  bulls: number;
  knots: number;
  hits: number;
  bestBell: number;
}

export interface Knot {
  disc: number;
  u: number;
  v: number;
}

export interface State {
  rng: Rng;
  /** Settles what play could not, so that no seat has an advantage. */
  lot: number;
  phase: "throw" | "table" | "playoff" | "over";
  /** True from the start of a play-off on. */
  playoff: boolean;
  /** Indexes into TARGETS. */
  order: number[];
  round: number;
  /** Seconds on this target. Moves the slices. */
  time: number;
  /** Seconds left in this phase, or until the next bell. */
  clock: number;
  bell: number;
  knot: Knot;
  axes: Axe[];
  nextAxe: number;
  players: Player[];
}

export const targetNumber = (state: Readonly<State>): number =>
  state.playoff ? OLD_OAK : (state.order[state.round] as number);
export const targetOf = (state: Readonly<State>): Target => TARGETS[targetNumber(state)] as Target;
export const isFinale = (state: Readonly<State>) => state.order.length > 1 && state.round === state.order.length - 1;
export const discsAt = (state: Readonly<State>, time: number): Disc[] => targetOf(state).at(time);
export const find = (state: Readonly<State>, seat: number) => state.players.find((p) => p.seat === seat);
export const inPlayoff = (state: Readonly<State>, player: Player) => player.score === topScore(state);
export const throwId = (state: Readonly<State>, player: Player) => `${state.phase}-${state.round}-${player.throws}`;

/** The seat that leads alone, or -1. Its axes sit loose and carry a bounty. */
export function crown(state: Readonly<State>): number {
  const top = topScore(state);
  const best = state.players.filter((p) => p.score === top);
  return best.length === 1 && state.players.length > 1 ? (best[0] as Player).seat : -1;
}

const topScore = (state: Readonly<State>) => Math.max(...state.players.map((p) => p.score));

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  // One of the three that hold everybody, so a quick match is not always the same.
  const order = setup.length === "quick" ? [randInt(rng, 3)] : TARGETS.map((_, i) => i);
  const state: State = {
    rng,
    lot: randInt(rng, 2 ** 31),
    phase: "throw",
    playoff: false,
    order,
    round: 0,
    time: 0,
    clock: RULES.firstBell,
    bell: 0,
    knot: { disc: 0, u: 0, v: 0 },
    axes: [],
    nextAxe: 1,
    players: setup.seats.map(({ id }) => ({
      seat: id,
      score: 0,
      flight: null,
      reload: 0,
      throws: 0,
      last: null,
      distance: null,
      knocks: 0,
      lost: 0,
      bulls: 0,
      knots: 0,
      hits: 0,
      bestBell: 0,
    })),
  };
  growKnot(state);
  return state;
}

function growKnot(state: State): void {
  const disc = randInt(state.rng, discsAt(state, 0).length);
  const far = targetOf(state).radius * randRange(state.rng, RULES.knotFrom, RULES.knotTo);
  const angle = randRange(state.rng, 0, TAU);
  state.knot = { disc, u: Math.cos(angle) * far, v: Math.sin(angle) * far };
}

/** Where a point that is fixed to a slice is on the wall. */
export function onWall(disc: Disc, u: number, v: number): { x: number; y: number } {
  const c = Math.cos(disc.angle);
  const s = Math.sin(disc.angle);
  return { x: disc.x + u * c - v * s, y: disc.y + u * s + v * c };
}

/** The same flick always lands on the same spot. */
export function aim(angle: number, speed: number): { x: number; y: number } {
  return {
    x: clamp(angle * RULES.aimGain, -RULES.wallX, RULES.wallX),
    y: clamp(Math.log(Math.max(0.05, speed) / RULES.middleSpeed) * RULES.liftGain, RULES.wallBottom, RULES.wallTop),
  };
}

/** Points that a spot on a slice pays at each bell, before the finale doubles them. */
export function worth(state: Readonly<State>, spot: { disc: number; u: number; v: number }): number {
  const { knot } = state;
  if (!state.playoff && spot.disc === knot.disc && Math.hypot(spot.u - knot.u, spot.v - knot.v) <= RULES.knotRadius)
    return RULES.knotPoints;
  const share = Math.hypot(spot.u, spot.v) / targetOf(state).radius;
  return (RULES.rings.find((ring) => share <= ring.to) as { points: number }).points;
}

export const axesEach = (state: Readonly<State>) =>
  state.players.length >= RULES.crowd ? RULES.crowdAxes : RULES.axes;

/** The axe that comes back when its owner throws once more, or undefined while there is a spare. */
export function weakest(state: Readonly<State>, seat: number): Axe | undefined {
  const mine = state.axes.filter((a) => a.seat === seat);
  if (mine.length < axesEach(state)) return undefined;
  return mine.reduce((low, a) => (worth(state, a) < worth(state, low) ? a : low));
}

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  if (state.phase === "over") return;
  state.time += STEP;
  state.clock -= STEP;
  if (state.phase === "table") {
    if (state.clock <= 0) afterTable(state, emit);
    return;
  }
  for (const p of state.players) {
    p.reload = Math.max(0, p.reload - STEP);
    if (state.phase === "playoff" && (p.distance !== null || !inPlayoff(state, p))) continue;
    const id = throwId(state, p);
    const flick = inputs[p.seat]?.actions.find(
      (a): a is Extract<Action, { type: "flick" }> => a.type === "flick" && a.id === id,
    );
    if (flick && !p.flight && p.reload === 0 && state.clock > 0) launch(state, p, flick, emit);
  }
  land(state, emit);
  if (state.phase === "playoff") {
    const waiting = state.players.some((p) => inPlayoff(state, p) && p.distance === null);
    if (!waiting && state.clock > RULES.endSeconds) state.clock = RULES.endSeconds;
    // An axe that left the hand in time still counts.
    if (state.clock <= 0 && state.players.every((p) => !p.flight)) state.phase = "over";
  } else if (state.clock <= 0) ring(state, emit);
}

function launch(state: State, p: Player, flick: { angle: number; speed: number; curve: number }, emit: Emit): void {
  const back = weakest(state, p.seat);
  if (back) state.axes = state.axes.filter((a) => a !== back);
  p.flight = { t: 0, ...aim(flick.angle, flick.speed), curve: flick.curve };
  p.reload = RULES.reloadSeconds;
  p.throws++;
  emit({ type: "throw", seat: p.seat, x: p.flight.x, y: p.flight.y });
}

/** Everyone who lands in this step is judged against the wood as it was before the step. */
function land(state: State, emit: Emit): void {
  const discs = discsAt(state, state.time);
  const before = state.axes;
  const crowned = crown(state);
  const knocked = new Set<Axe>();
  const arrived: Axe[] = [];
  for (const p of state.players) {
    if (!p.flight) continue;
    p.flight.t += STEP;
    if (p.flight.t < RULES.flightSeconds) continue;
    const { x, y } = p.flight;
    p.flight = null;
    const gaps = discs.map((d) => Math.hypot(x - d.x, y - d.y) - d.r);
    const disc = gaps.indexOf(Math.min(...gaps));
    const d = discs[disc] as Disc;
    if (state.phase === "playoff") p.distance = Math.hypot(x - d.x, y - d.y);
    if ((gaps[disc] as number) > RULES.rimForgive) {
      p.last = { x, y, points: 0, advice: advise(x - d.x, y - d.y) };
      emit({ type: "miss", seat: p.seat, x, y });
      continue;
    }
    const c = Math.cos(-d.angle);
    const s = Math.sin(-d.angle);
    const u = (x - d.x) * c - (y - d.y) * s;
    const v = (x - d.x) * s + (y - d.y) * c;
    const axe: Axe = { id: 0, seat: p.seat, disc, u, v };
    arrived.push(axe);
    const points = worth(state, axe);
    p.last = { x, y, points, advice: null };
    p.hits++;
    if (points === RULES.knotPoints) p.knots++;
    if (Math.hypot(u, v) <= d.r * RULES.rings[0].to) p.bulls++;
    let hit = 0;
    if (state.phase === "throw") {
      for (const other of before) {
        if (other.seat === p.seat || other.disc !== disc) continue;
        if (Math.hypot(other.u - u, other.v - v) > (other.seat === crowned ? RULES.crownRadius : RULES.knockRadius))
          continue;
        knocked.add(other);
        hit++;
        if (other.seat !== crowned) continue;
        p.score += RULES.bounty;
        emit({ type: "bounty", seat: p.seat, x, y, text: `+${RULES.bounty}` });
      }
    }
    p.knocks += hit;
    emit({ type: "stick", seat: p.seat, x, y, power: points / RULES.knotPoints, buzz: [p.seat] });
    if (hit > 0) emit({ type: "clash", seat: p.seat, x, y, power: Math.min(1, 0.4 + hit * 0.2) });
  }
  for (const axe of knocked) {
    const owner = find(state, axe.seat);
    if (owner) owner.lost++;
    emit({ type: "knocked", seat: axe.seat, ...onWall(discs[axe.disc] as Disc, axe.u, axe.v), buzz: [axe.seat] });
  }
  for (const axe of arrived) axe.id = state.nextAxe++;
  if (arrived.length > 0) state.axes = [...before.filter((a) => !knocked.has(a)), ...arrived];
}

function advise(dx: number, dy: number): Advice {
  if (Math.abs(dy) >= Math.abs(dx)) return dy > 0 ? "tooHigh" : "tooLow";
  return dx > 0 ? "tooFarRight" : "tooFarLeft";
}

function ring(state: State, emit: Emit): void {
  const times = isFinale(state) ? RULES.lastTimes : 1;
  const discs = discsAt(state, state.time);
  for (const p of state.players) {
    let sum = 0;
    for (const axe of state.axes) {
      if (axe.seat !== p.seat) continue;
      const points = worth(state, axe) * times;
      sum += points;
      emit({ type: "pay", seat: p.seat, ...onWall(discs[axe.disc] as Disc, axe.u, axe.v), text: `+${points}` });
    }
    p.score += sum;
    p.bestBell = Math.max(p.bestBell, sum);
    p.last = null;
  }
  state.bell++;
  emit({ type: "bell", power: state.bell / RULES.bells, buzz: state.players.map((p) => p.seat) });
  if (state.bell < RULES.bells) {
    state.clock = RULES.nextBell;
    growKnot(state);
    return;
  }
  state.phase = "table";
  state.clock = RULES.tableSeconds;
  for (const p of state.players) p.flight = null;
}

function afterTable(state: State, emit: Emit): void {
  if (state.round + 1 < state.order.length) {
    clear(state, "throw", RULES.firstBell);
    state.round++;
    growKnot(state);
    emit({ type: "target", text: targetOf(state).id });
    return;
  }
  const top = topScore(state);
  if (state.players.filter((p) => p.score === top).length < 2) {
    state.phase = "over";
    return;
  }
  clear(state, "playoff", RULES.playoffSeconds);
  state.playoff = true;
  emit({ type: "playoff" });
}

function clear(state: State, phase: State["phase"], clock: number): void {
  Object.assign(state, { phase, clock, time: 0, bell: 0, axes: [] });
  for (const p of state.players) Object.assign(p, { flight: null, reload: 0, last: null });
}

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over") return null;
  const of = (seat: number) => find(state, seat) as Player;
  const awards = giveAwards(
    state.players.map((p) => p.seat),
    [
      { id: "deadCentre", value: (s) => of(s).bulls },
      { id: "goldDigger", value: (s) => of(s).knots },
      { id: "lumberBully", value: (s) => of(s).knocks },
      { id: "everyonesTarget", value: (s) => of(s).lost },
      { id: "busiestArm", value: (s) => of(s).throws },
      { id: "bestSingleBell", value: (s) => of(s).bestBell },
      { id: "wallDecorator", value: (s) => of(s).throws - of(s).hits },
      { id: "steadyHand", value: (s) => of(s).hits },
    ],
    "goodSport",
  );
  return rank(
    state.players.map((p) => ({
      seat: p.seat,
      score: p.score,
      // The play-off first, then the best bell, then a lot drawn at the start.
      tiebreak: (p.distance === null ? 0 : 1000 - p.distance) * 1e6 + p.bestBell + mix(state.lot, p.seat),
      award: awards.get(p.seat) as string,
    })),
  );
}
