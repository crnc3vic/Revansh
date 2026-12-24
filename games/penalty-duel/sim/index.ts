import {
  type Action,
  clamp,
  createRng,
  damp,
  type Emit,
  giveAwards,
  type Input,
  lerp,
  type MatchSetup,
  NO_INPUT,
  type Result,
  type Rng,
  rand,
  randInt,
  randRange,
  rank,
  STEP,
  shuffle,
} from "@gamerr/kit";
import { ROUNDS, RULES } from "./rules.ts";

/** -1 left, 0 middle, 1 right, as people see it on the TV. */
export type Side = -1 | 0 | 1;
export type Phase = "tip" | "aim" | "run" | "fly" | "after" | "over";
export type Outcome = "in" | "post" | "over" | "wide";

export interface Dive {
  /** Seconds since the keeper took off. */
  t: number;
  /** Where the gloves go. */
  x: number;
  y: number;
}

export interface Player {
  seat: number;
  score: number;
  /** Distance by which own shots passed the keepers, minus the distance by which others passed this one. */
  margin: number;
  x: number;
  vx: number;
  dive: Dive | null;
  /** What this keeper heard. Only their own phone may show it. */
  tip: Side | null;
  /** What the last ball did to this keeper. */
  fate: "saved" | "beaten" | null;
  /** Points from the last ball. */
  gained: number;
  saves: number;
  beaten: number;
  fooled: number;
  honest: number;
  misses: number;
  dives: number;
}

export interface Shot {
  /** Where the ball crosses the line. */
  x: number;
  y: number;
  curve: number;
  seconds: number;
  /** The clock ran out, so the ball just rolls. */
  auto: boolean;
}

export interface Ball {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

export interface State {
  rng: Rng;
  players: Player[];
  phase: Phase;
  /** Seconds since the phase began. */
  t: number;
  rounds: number;
  round: number;
  /** Seats that kick in this round, in order. */
  order: number[];
  turn: number;
  /** Counts all kicks. Question ids on the phones contain it. */
  kick: number;
  /** A new number for every kick. Gives bots their mood. */
  mood: number;
  /** What the shooter told the keepers. */
  told: Side;
  shot: Shot | null;
  outcome: Outcome | null;
  ball: Ball;
  /** Seats still in sudden death, or null before it. */
  tied: number[] | null;
}

export const sideOf = (x: number): Side => (x < -RULES.side ? -1 : x > RULES.side ? 1 : 0);
/** The key of a side in the texts. */
export const sideKey = (side: Side): "left" | "middle" | "right" => (side < 0 ? "left" : side > 0 ? "right" : "middle");
export const shooterOf = (state: Readonly<State>): number => state.order[state.turn] as number;
export const isDouble = (state: Readonly<State>): boolean =>
  !state.tied && state.rounds > 1 && state.round === state.rounds - 1;

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const seats = setup.seats.map((s) => s.id);
  const state: State = {
    rng,
    players: seats.map((seat) => ({
      seat,
      score: 0,
      margin: 0,
      x: 0,
      vx: 0,
      dive: null,
      tip: null,
      fate: null,
      gained: 0,
      saves: 0,
      beaten: 0,
      fooled: 0,
      honest: 0,
      misses: 0,
      dives: 0,
    })),
    phase: "tip",
    t: 0,
    rounds: ROUNDS[setup.length][seats.length] ?? 3,
    round: 0,
    order: shuffle(rng, seats),
    turn: 0,
    kick: 0,
    mood: 0,
    told: 0,
    shot: null,
    outcome: null,
    ball: spot(),
    tied: null,
  };
  setUp(state);
  return state;
}

const spot = (): Ball => ({ x: 0, y: RULES.ball, z: RULES.distance, vx: 0, vy: 0, vz: 0 });

/** Everyone but the shooter lines up in the goal, in a new order each time. */
function setUp(state: State): void {
  const { rng } = state;
  state.phase = "tip";
  state.t = 0;
  state.kick++;
  state.mood = randInt(rng, 2 ** 30);
  state.shot = null;
  state.outcome = null;
  state.ball = spot();
  // Drawn now, so that a shooter who does not answer still says something.
  state.told = (randInt(rng, 3) - 1) as Side;
  const shooter = shooterOf(state);
  const keepers = shuffle(
    rng,
    state.players.filter((p) => p.seat !== shooter),
  );
  for (const p of state.players) Object.assign(p, { x: 0, vx: 0, dive: null, tip: null, fate: null, gained: 0 });
  keepers.forEach((p, i) => {
    p.x = keepers.length === 1 ? 0 : lerp(-RULES.walk, RULES.walk, i / (keepers.length - 1));
  });
}

const go = (state: State, phase: Phase) => {
  state.phase = phase;
  state.t = 0;
};

const find = (input: Input, type: Action["type"], id: string) =>
  input.actions.find((a) => a.type === type && a.id === id);

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  if (state.phase === "over") return;
  state.t += STEP;
  const shooter = shooterOf(state);
  const input = inputs[shooter] ?? NO_INPUT;
  for (const p of state.players) if (p.seat !== shooter) keep(state, p, inputs[p.seat] ?? NO_INPUT, emit);

  switch (state.phase) {
    case "tip": {
      const answer = find(input, "choice", `tip-${state.kick}`);
      const good = answer?.type === "choice" && answer.value >= 0 && answer.value <= 2;
      if (good) state.told = (Math.floor(answer.value) - 1) as Side;
      if (!good && state.t < RULES.tipSeconds) return;
      go(state, "aim");
      return;
    }
    case "aim": {
      const flick = find(input, "flick", `kick-${state.kick}`);
      if (flick?.type === "flick") state.shot = shoot(flick.angle, flick.speed, flick.curve);
      else if (state.t >= RULES.aimSeconds)
        state.shot = { x: randRange(state.rng, -2, 2), y: RULES.lowest, curve: 0, seconds: 1, auto: true };
      else return;
      whisper(state, emit);
      go(state, "run");
      return;
    }
    case "run":
      if (state.t < RULES.runSeconds) return;
      go(state, "fly");
      emit({ type: "strike", seat: shooter, power: power(state.shot as Shot), buzz: [shooter] });
      return;
    case "fly": {
      const shot = state.shot as Shot;
      const u = Math.min(1, state.t / shot.seconds);
      const next = onPath(shot, u);
      const { ball } = state;
      // A step that ends early at the line would show the wrong speed, so keep the last full one.
      if (u < 1) {
        ball.vx = (next.x - ball.x) / STEP;
        ball.vy = (next.y - ball.y) / STEP;
        ball.vz = (next.z - ball.z) / STEP;
      }
      Object.assign(ball, next);
      if (u < 1) return;
      judge(state, emit);
      go(state, "after");
      return;
    }
    case "after":
      roll(state);
      if (state.t >= RULES.afterSeconds) nextKick(state, emit);
      return;
  }
}

/** How hard a shot is, 0 to 1. */
export const power = (shot: Shot): number =>
  clamp((RULES.slowFlight - shot.seconds) / (RULES.slowFlight - RULES.fastFlight), 0, 1);

/** Turns a flick into a shot. */
export function shoot(angle: number, speed: number, curve: number): Shot {
  const p = clamp((speed - RULES.softest) / (RULES.hardest - RULES.softest), 0, 1.4);
  return {
    x: clamp(angle * RULES.aim, -8, 8),
    y: RULES.lowest + (RULES.highest - RULES.lowest) * p ** 1.2,
    curve: clamp(curve, -1, 1),
    seconds: lerp(RULES.slowFlight, RULES.fastFlight, Math.min(1, p)),
    auto: false,
  };
}

/** The ball at a share `u` of its flight. A bent flick swings out first and comes back. */
export function onPath(shot: Shot, u: number): { x: number; y: number; z: number } {
  const arc = u * (1 - u);
  return {
    x: shot.x * u - shot.curve * RULES.bend * 2 * arc,
    y: lerp(RULES.ball, shot.y, u) + arc * (0.5 + shot.y * 0.5),
    z: RULES.distance * (1 - u),
  };
}

/** Tells every keeper a side. Most hear what the shooter said, a few hear the truth. */
function whisper(state: State, emit: Emit): void {
  const shooter = shooterOf(state);
  const real = sideOf((state.shot as Shot).x);
  const keepers = state.players.filter((p) => p.seat !== shooter);
  for (const p of keepers) p.tip = rand(state.rng) < RULES.leak ? real : state.told;
  emit({ type: "run", seat: shooter, power: 0.3, buzz: keepers.map((p) => p.seat) });
}

function keep(state: State, p: Player, input: Input, emit: Emit): void {
  if (p.dive) {
    p.dive.t += STEP;
    // Slides on a little, and gets up where the body landed.
    if (p.dive.t >= RULES.upAgain) p.dive = null;
    p.vx = 0;
    return;
  }
  if (state.phase === "after") {
    p.vx = 0;
    return;
  }
  if (input.pressedA) {
    // Diagonals reach the corners, although a round stick gives only 0.7 on each axis there.
    const sx = clamp(input.x * 1.3, -1, 1);
    const sy = clamp(input.y * 1.3, -1, 1);
    p.dive = { t: 0, x: p.x + sx * RULES.dive, y: 1.3 + sy * 0.95 };
    p.vx = 0;
    p.dives++;
    emit({ type: "dive", seat: p.seat, x: p.x, power: 0.2, buzz: [p.seat] });
    return;
  }
  p.vx += (input.x * RULES.walkSpeed - p.vx) * damp(18, STEP);
  const x = clamp(p.x + p.vx * STEP, -RULES.walk, RULES.walk);
  p.vx = (x - p.x) / STEP;
  p.x = x;
}

/** How far a dive is stretched out, 0 to 1. */
export function stretch(dive: Dive | null): number {
  if (!dive) return 0;
  if (dive.t < RULES.diveSeconds) return 1 - (1 - dive.t / RULES.diveSeconds) ** 2;
  if (dive.t < RULES.holdUntil) return 1;
  return clamp(1 - (dive.t - RULES.holdUntil) / (RULES.upAgain - RULES.holdUntil), 0, 1);
}

/** Hip and gloves of a keeper. Everything between them stops the ball. */
export function body(p: Readonly<Player>): { hipX: number; hipY: number; gloveX: number; gloveY: number } {
  const s = stretch(p.dive);
  if (!p.dive) return { hipX: p.x, hipY: 0.6, gloveX: p.x, gloveY: 1.35 };
  const gloveX = lerp(p.x, p.dive.x, s);
  const gloveY = lerp(1.35, p.dive.y, s);
  return { hipX: lerp(p.x, gloveX, 0.45), hipY: lerp(0.6, (0.6 + gloveY) / 2, s), gloveX, gloveY };
}

/** Distance from the ball to a keeper. */
export function gap(p: Readonly<Player>, x: number, y: number): number {
  const { hipX, hipY, gloveX, gloveY } = body(p);
  const dx = gloveX - hipX;
  const dy = gloveY - hipY;
  const along = clamp(((x - hipX) * dx + (y - hipY) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(x - hipX - dx * along, y - hipY - dy * along);
}

export function outcomeOf({ x, y }: { x: number; y: number }): Outcome {
  const { halfWidth, height, ball } = RULES;
  const out = Math.max(Math.abs(x) - halfWidth, y - height);
  if (Math.abs(out) <= ball * 0.6) return "post";
  if (out < 0) return "in";
  return y > height ? "over" : "wide";
}

/** The ball is at the line. Every keeper faces it alone, so nobody can spoil another one's save. */
function judge(state: State, emit: Emit): void {
  const shooter = state.players.find((p) => p.seat === shooterOf(state)) as Player;
  const { x, y } = state.shot as Shot;
  state.outcome = outcomeOf({ x, y });
  const keepers = state.players.filter((p) => p !== shooter);
  if (state.outcome !== "in") {
    shooter.misses++;
    emit({ type: state.outcome, seat: shooter.seat, x, y, power: 0.6, buzz: [shooter.seat] });
    deflect(state);
    return;
  }
  const real = sideOf(x);
  const times = isDouble(state) ? RULES.lastRound : 1;
  // In sudden death everyone plays, but only the tied players can score.
  const pay = (p: Player, points: number) => {
    if (state.tied && !state.tied.includes(p.seat)) return;
    p.gained += points * times;
    p.score += points * times;
  };
  for (const p of keepers) {
    const away = gap(p, x, y) - RULES.reach - RULES.ball;
    if (away <= 0) {
      p.fate = "saved";
      p.saves++;
      pay(p, RULES.savePoints);
      emit({ type: "save", seat: p.seat, x, y, power: 0.8, buzz: [p.seat] });
    } else {
      p.fate = "beaten";
      shooter.beaten++;
      if (p.tip !== real) shooter.fooled++;
      pay(shooter, RULES.goalPoints);
    }
    shooter.margin += away;
    p.margin -= away;
  }
  const beaten = keepers.filter((p) => p.fate === "beaten").length;
  if (beaten > 0 && state.told === real) shooter.honest++;
  emit({
    type: beaten === 0 ? "denied" : beaten === keepers.length ? "sweep" : "goal",
    seat: shooter.seat,
    x,
    y,
    power: beaten / keepers.length,
    buzz: [shooter.seat],
  });
  deflect(state);
}

/** Where the ball goes after the line. Only for the eye. */
function deflect(state: State): void {
  const { ball, outcome } = state;
  const goal = outcome === "in" && state.players.some((p) => p.fate === "beaten");
  if (outcome === "post" || (outcome === "in" && !goal)) {
    ball.vz = Math.abs(ball.vz) * 0.45;
    ball.vx = -ball.vx * 0.5;
    ball.vy = 2.5;
  } else if (goal) ball.vz *= 0.6;
}

function roll({ ball, outcome }: State): void {
  ball.vy -= 9.8 * STEP;
  ball.x += ball.vx * STEP;
  ball.y += ball.vy * STEP;
  ball.z += ball.vz * STEP;
  if (outcome === "in" && ball.z < -1.5) {
    ball.z = -1.5;
    ball.vx = ball.vz = 0;
  }
  if (ball.z < -7) {
    ball.z = -7;
    ball.vx = ball.vz = 0;
  }
  if (ball.y < RULES.ball) {
    ball.y = RULES.ball;
    ball.vy = Math.abs(ball.vy) * 0.5;
    ball.vx *= 0.8;
    ball.vz *= 0.8;
  }
}

function nextKick(state: State, emit: Emit): void {
  state.turn++;
  if (state.turn < state.order.length) {
    setUp(state);
    return;
  }
  state.round++;
  state.turn = 0;
  if (state.round >= state.rounds) {
    const best = Math.max(...state.players.map((p) => p.score));
    const tied = state.players.filter((p) => p.score === best).map((p) => p.seat);
    if (tied.length === 1 || state.round >= state.rounds + RULES.extraRounds) {
      state.phase = "over";
      return;
    }
    state.tied = tied;
    state.order = shuffle(state.rng, tied);
    emit({ type: "sudden" });
  } else {
    // The leader kicks last, so every round ends on the kick that matters most.
    state.order = shuffle(state.rng, state.players)
      .sort((a, b) => a.score - b.score)
      .map((p) => p.seat);
    if (isDouble(state)) emit({ type: "double" });
  }
  setUp(state);
}

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over") return null;
  const of = (seat: number) => state.players.find((p) => p.seat === seat) as Player;
  const awards = giveAwards(
    state.players.map((p) => p.seat),
    [
      { id: "safestHands", value: (s) => of(s).saves },
      { id: "sharpestBoot", value: (s) => of(s).beaten },
      { id: "bestLiar", value: (s) => of(s).fooled },
      { id: "honestAndDeadly", value: (s) => of(s).honest },
      { id: "rowZRegular", value: (s) => of(s).misses },
      { id: "muddiestShirt", value: (s) => of(s).dives },
    ],
    "goodSport",
  );
  return rank(
    state.players.map((p) => ({
      seat: p.seat,
      score: p.score,
      tiebreak: p.margin,
      award: awards.get(p.seat) as string,
    })),
  );
}
