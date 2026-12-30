import {
  type Action,
  clamp,
  createRng,
  type Emit,
  giveAwards,
  type Input,
  lerp,
  type MatchSetup,
  NO_INPUT,
  type Result,
  type Rng,
  randInt,
  randRange,
  rank,
  STEP,
  shuffle,
} from "@gamerr/kit";
import { ROUNDS, RULES } from "./rules.ts";

/** -1 left, 0 stay, 1 right, as people see it on the TV. */
export type Side = -1 | 0 | 1;
export type Phase = "line" | "choose" | "roll" | "after" | "over";
/** What knocked a pin over. */
export type Fall = "clash" | "ball" | "domino";
/** The headline of a ball, as a key in the texts. */
export type Call = "clear" | "stand" | "domino" | "clash" | "down";

/** The seat of a pin that nobody plays. */
export const WOOD = -1;

export interface Pin {
  seat: number;
  /** 0 is the front row. */
  row: number;
  /** The spot where it stands, and after the hop the one where it landed. */
  x: number;
  /** Where it stood before the hop. */
  from: number;
  /** Secret until the hop. Null while nothing is chosen. */
  pick: Side | null;
  fell: Fall | null;
  /** Seconds since it was knocked over. */
  down: number;
  /** The way in which it falls: to the right, and to the back. */
  toX: number;
  toZ: number;
  /** The ball passed it by a hair. */
  close: boolean;
}

export interface Shot {
  /** Where the ball crosses the front row. */
  x: number;
  /** How far it swings out to the left half way. */
  swing: number;
  /** To the front row. */
  seconds: number;
  /** The clock ran out, so the ball rolls by itself. */
  lazy: boolean;
}

export interface Player {
  seat: number;
  name: string;
  score: number;
  /** Points from the last ball. */
  gained: number;
  /** Where the own balls crossed the front row, for everybody to remember. */
  aims: number[];
  /** Drawn at the start. Decides what nothing else can. */
  lot: number;
  /** Pins and distance to the middle pin in the play-off. */
  extra: { pins: number; off: number } | null;
  felled: number;
  stood: number;
  clashes: number;
  swaps: number;
  closes: number;
  stays: number;
  dominoes: number;
  empty: number;
}

export interface State {
  rng: Rng;
  players: Player[];
  phase: Phase;
  /** Seconds since the phase began. */
  t: number;
  /** Seconds since everybody has chosen, or 0. */
  ready: number;
  freeze: number;
  rounds: number;
  round: number;
  /** Seats that bowl in this round, in order. */
  order: number[];
  turn: number;
  /** Counts all balls. Question ids on the phones contain it. */
  ball: number;
  pins: Pin[];
  shot: Shot | null;
  hopped: boolean;
  /** Pins that the ball has knocked over, with those that they took along. */
  felled: number;
  call: Call;
  /** Seats in the play-off, or null before it. */
  tied: number[] | null;
}

export const bowlerOf = (state: Readonly<State>): number => state.order[state.turn] as number;
export const isDouble = (state: Readonly<State>): boolean =>
  !state.tied && state.rounds > 1 && state.round === state.rounds - 1;
export const bowlId = (state: Readonly<State>): string => `bowl-${state.ball}`;
export const stepId = (state: Readonly<State>): string => `step-${state.ball}`;
export const isPlayed = (pin: Readonly<Pin>): boolean => pin.seat !== WOOD;

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const lots = shuffle(
    rng,
    setup.seats.map((_, i) => i),
  );
  const state: State = {
    rng,
    players: setup.seats.map(({ id, name }, i) => ({
      seat: id,
      name,
      score: 0,
      gained: 0,
      aims: [],
      lot: lots[i] as number,
      extra: null,
      felled: 0,
      stood: 0,
      clashes: 0,
      swaps: 0,
      closes: 0,
      stays: 0,
      dominoes: 0,
      empty: 0,
    })),
    phase: "line",
    t: 0,
    ready: 0,
    freeze: 0,
    rounds: ROUNDS[setup.length][setup.seats.length] ?? 1,
    round: 0,
    order: shuffle(
      rng,
      setup.seats.map((s) => s.id),
    ),
    turn: 0,
    ball: 0,
    pins: [],
    shot: null,
    hopped: false,
    felled: 0,
    call: "stand",
    tied: null,
  };
  setUp(state);
  return state;
}

/**
 * The spots of a rack: the smaller half in front. The back row is shifted by half a spot. With equal rows a lot
 * decides to which side.
 */
export function spots(count: number, shift: 0 | 1): { row: number; x: number }[] {
  const front = count >> 1;
  const row = (n: number, z: number, middle: number) =>
    Array.from({ length: n }, (_, i) => ({ row: z, x: i - (n - 1) / 2 + middle }));
  const equal = front * 2 === count;
  return [...row(front, 0, equal ? (shift - 0.5) / 2 : 0), ...row(count - front, 1, equal ? (0.5 - shift) / 2 : 0)];
}

/** The free spots at the two ends of a row, and all between them. */
export function rowSpots(pins: readonly Pin[], row: number): number[] {
  const xs = pins.filter((p) => p.row === row).map((p) => p.from);
  if (xs.length === 0) return [];
  const low = Math.min(...xs) - 1;
  return Array.from({ length: Math.max(...xs) - low + 2 }, (_, i) => low + i);
}

function setUp(state: State): void {
  const { rng } = state;
  state.phase = "line";
  state.t = state.ready = state.freeze = state.felled = 0;
  state.ball++;
  state.shot = null;
  state.hopped = false;
  state.call = "stand";
  for (const p of state.players) p.gained = 0;
  const bowler = bowlerOf(state);
  const seats = state.tied ? [] : state.players.map((p) => p.seat).filter((seat) => seat !== bowler);
  const count = state.tied ? RULES.fullRack : Math.max(RULES.rack, seats.length);
  while (seats.length < count) seats.push(WOOD);
  const places = spots(count, randInt(rng, 2) as 0 | 1);
  state.pins = shuffle(rng, seats).map((seat, i) => {
    const { row, x } = places[i] as { row: number; x: number };
    return { seat, row, x, from: x, pick: null, fell: null, down: 0, toX: 0, toZ: 0, close: false };
  });
}

const go = (state: State, phase: Phase) => {
  state.phase = phase;
  state.t = 0;
};

const find = (input: Input, type: Action["type"], id: string) =>
  input.actions.find((a) => a.type === type && a.id === id);

const playerAt = (state: State, seat: number): Player => state.players.find((p) => p.seat === seat) as Player;

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  if (state.phase === "over") return;
  if (state.freeze > 0) {
    state.freeze -= STEP;
    return;
  }
  state.t += STEP;
  for (const pin of state.pins) if (pin.fell) pin.down += STEP;

  switch (state.phase) {
    case "line":
      if (state.t >= RULES.lineSeconds) go(state, "choose");
      return;
    case "choose":
      choose(state, inputs, emit);
      return;
    case "roll":
      roll(state, emit);
      return;
    case "after":
      if (state.t >= RULES.afterSeconds) nextBall(state, emit);
      return;
  }
}

function choose(state: State, inputs: readonly Input[], emit: Emit): void {
  const bowler = bowlerOf(state);
  for (const pin of state.pins) {
    if (!isPlayed(pin) || pin.pick !== null) continue;
    const answer = find(inputs[pin.seat] ?? NO_INPUT, "choice", stepId(state));
    if (answer?.type !== "choice" || ![0, 1, 2].includes(answer.value)) continue;
    pin.pick = (answer.value - 1) as Side;
    emit({ type: "chosen", seat: pin.seat });
  }
  if (!state.shot) {
    const flick = find(inputs[bowler] ?? NO_INPUT, "flick", bowlId(state));
    if (flick?.type === "flick") {
      state.shot = shoot(flick.angle, flick.speed, flick.curve);
      emit({ type: "chosen", seat: bowler });
    }
  }
  if (state.shot && state.pins.every((p) => !isPlayed(p) || p.pick !== null)) state.ready += STEP;
  if (state.ready < RULES.readySeconds && state.t < RULES.chooseSeconds) return;
  const { lazyWidth, lazyRoll } = RULES;
  state.shot ??= { x: randRange(state.rng, -lazyWidth, lazyWidth), swing: 0, seconds: lazyRoll, lazy: true };
  go(state, "roll");
  emit({ type: "roll", seat: bowler, power: state.shot.lazy ? 0.2 : 0.7, buzz: state.players.map((p) => p.seat) });
}

/** Turns a flick into a ball. The same flick always gives the same one. */
export function shoot(angle: number, speed: number, curve: number): Shot {
  const { slowFinger, fastFinger, slowRoll, fastRoll, curveFree, widest } = RULES;
  const bent = Math.max(0, Math.abs(clamp(curve, -1, 1)) - curveFree) / (1 - curveFree);
  return {
    x: clamp(angle * RULES.aim, -widest, widest),
    swing: Math.sign(curve) * bent * RULES.bend,
    seconds: lerp(slowRoll, fastRoll, clamp((speed - slowFinger) / (fastFinger - slowFinger), 0, 1)),
    lazy: false,
  };
}

/** The ball at a distance from the line. A bent one swings out, comes back, and goes on in that direction. */
export function pathX(shot: Readonly<Shot>, z: number): number {
  const u = z / RULES.length;
  return shot.x * u - shot.swing * 4 * u * (1 - u);
}

/** How far the ball has come `seconds` after it left. */
export const ballZ = (shot: Readonly<Shot>, seconds: number): number => (RULES.length * seconds) / shot.seconds;

export const hopTime = (shot: Readonly<Shot>): number => shot.seconds * RULES.hopAt;

function roll(state: State, emit: Emit): void {
  const shot = state.shot as Shot;
  const hop = hopTime(shot);
  if (!state.hopped && state.t >= hop) {
    state.hopped = true;
    for (const pin of state.pins) pin.x = pin.from + (pin.pick ?? 0);
    emit({ type: "hop", power: 0.5, buzz: state.pins.filter(isPlayed).map((p) => p.seat) });
  }
  if (state.t - STEP < hop + RULES.hopSeconds && state.t >= hop + RULES.hopSeconds) clash(state, emit);

  const z = ballZ(shot, state.t);
  const x = pathX(shot, z);
  // Everything is read first, so the order of the pins does not matter.
  const hits: { pin: Pin; by: Fall; toX: number; toZ: number }[] = [];
  for (const pin of state.pins) {
    if (pin.fell) continue;
    const dx = pin.x - x;
    const dz = RULES.length + pin.row * RULES.rowGap - z;
    const far = Math.hypot(dx, dz);
    if (far < RULES.reach) hits.push({ pin, by: "ball", toX: dx / far, toZ: dz / far });
    else if (far < RULES.close) pin.close = true;
  }
  for (const front of state.pins) {
    if (front.fell !== "ball" || front.row !== 0 || front.toZ < RULES.backwards) continue;
    if (front.down < RULES.dominoSeconds) continue;
    const behind = state.pins.find((p) => p.row === 1 && !p.fell && isBehind(front, p));
    if (behind && !hits.some((h) => h.pin === behind))
      hits.push({ pin: behind, by: "domino", toX: front.toX, toZ: front.toZ });
  }
  const bowler = playerAt(state, bowlerOf(state));
  for (const { pin, by, toX, toZ } of hits) {
    if (state.felled === 0) state.freeze = RULES.freezeSeconds;
    state.felled++;
    Object.assign(pin, { fell: by, toX, toZ, close: false });
    if (by === "domino") bowler.dominoes++;
    emit({
      type: by,
      seat: pin.seat,
      x: pin.x,
      power: 0.8,
      buzz: isPlayed(pin) ? [pin.seat, bowler.seat] : [bowler.seat],
    });
  }
  if (z >= RULES.pier) {
    score(state, emit);
    go(state, "after");
  }
}

/** Whether a pin of the back row stands where this one falls. */
const isBehind = (front: Pin, back: Pin): boolean =>
  Math.abs((back.x - front.x) * front.toZ - RULES.rowGap * front.toX) < RULES.domino;

/** Everybody has landed. Two or more on one spot knock each other over. */
function clash(state: State, emit: Emit): void {
  const { pins } = state;
  const shared = pins.filter((p) => pins.some((q) => q !== p && q.row === p.row && q.x === p.x));
  for (const pin of shared) {
    const mates = shared.filter((q) => q.row === pin.row && q.x === pin.x);
    // Each falls back to where it came from. Whoever stayed is pushed over to the back.
    pin.toX = Math.sign(pin.from - pin.x);
    pin.toZ = pin.toX === 0 ? 1 : 0.25;
    pin.fell = "clash";
    if (pin === mates[0])
      emit({
        type: "clash",
        seat: pin.seat,
        x: pin.x,
        power: mates.length / 3,
        buzz: mates.filter(isPlayed).map((p) => p.seat),
      });
  }
}

/** Two pins that changed places passed each other. */
export const swapped = (pins: readonly Pin[], pin: Pin): boolean =>
  pin.x !== pin.from && pins.some((q) => q.row === pin.row && q.x === pin.from && q.from === pin.x);

function score(state: State, emit: Emit): void {
  const shot = state.shot as Shot;
  const bowler = playerAt(state, bowlerOf(state));
  bowler.aims.push(shot.x);
  bowler.felled += state.felled;
  if (state.felled === 0) bowler.empty++;
  const clear = state.felled > 0 && state.pins.every((p) => p.fell);
  const clashed = state.pins.some((p) => p.fell === "clash");
  state.call = clear
    ? "clear"
    : state.felled === 0
      ? clashed
        ? "clash"
        : "stand"
      : state.pins.some((p) => p.fell === "domino")
        ? "domino"
        : "down";
  if (state.tied) bowler.extra = { pins: state.felled, off: Math.abs(shot.x) };
  else {
    const times = isDouble(state) ? RULES.lastTimes : 1;
    const pay = (p: Player, points: number) => {
      p.gained = points * times;
      p.score += p.gained;
    };
    pay(bowler, state.felled * RULES.bowlPoints + (clear ? RULES.clearPoints : 0));
    for (const pin of state.pins) {
      if (!isPlayed(pin)) continue;
      const p = playerAt(state, pin.seat);
      if (pin.fell === "clash") p.clashes++;
      if (pin.pick === 0) p.stays++;
      if (swapped(state.pins, pin)) p.swaps++;
      if (pin.fell) continue;
      p.stood++;
      if (pin.close) p.closes++;
      pay(p, RULES.standPoints);
    }
  }
  emit({ type: "score", seat: bowler.seat, text: state.call, power: state.felled / state.pins.length });
}

function nextBall(state: State, emit: Emit): void {
  if (state.turn + 1 < state.order.length) {
    state.turn++;
    setUp(state);
    return;
  }
  const last = bowlerOf(state);
  const seats = state.players.map((p) => p.seat);
  if (state.tied) {
    state.phase = "over";
    return;
  }
  if (state.round + 1 < state.rounds) {
    state.round++;
    state.order = shuffle(state.rng, seats);
    // Nobody bowls twice in a row.
    if (state.order[0] === last) state.order.push(state.order.shift() as number);
    if (isDouble(state)) emit({ type: "double" });
  } else {
    const best = Math.max(...state.players.map((p) => p.score));
    const tied = state.players.filter((p) => p.score === best).map((p) => p.seat);
    if (tied.length === 1) {
      state.phase = "over";
      return;
    }
    state.tied = tied;
    state.order = shuffle(state.rng, tied);
    emit({ type: "playoff" });
  }
  state.turn = 0;
  setUp(state);
}

/** Pins in the play-off, then the distance to the middle pin, then the lot. */
const tiebreak = ({ extra, lot }: Player): number =>
  extra ? extra.pins * 100 - Math.round(extra.off * 1000) / 1000 + lot * 1e-5 : 0;

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over") return null;
  const of = (seat: number) => state.players.find((p) => p.seat === seat) as Player;
  const awards = giveAwards(
    state.players.map((p) => p.seat),
    [
      { id: "wreckingBall", value: (s) => of(s).felled },
      { id: "stillStanding", value: (s) => of(s).stood },
      { id: "personalSpace", value: (s) => of(s).clashes },
      { id: "closeShave", value: (s) => of(s).closes },
      { id: "dominoEffect", value: (s) => of(s).dominoes },
      { id: "dancePartner", value: (s) => of(s).swaps },
      { id: "scaredFish", value: (s) => of(s).empty },
      { id: "nailedDown", value: (s) => of(s).stays },
    ],
    "goodSport",
  );
  return rank(
    state.players.map((p) => ({
      seat: p.seat,
      score: p.score,
      tiebreak: tiebreak(p),
      award: awards.get(p.seat) as string,
    })),
  );
}
