import {
  clamp,
  createRng,
  damp,
  type Emit,
  giveAwards,
  type Input,
  type MatchSetup,
  NO_INPUT,
  type Result,
  type Rng,
  rank,
  STEP,
  shuffle,
} from "@gamerr/kit";
import { placeObstacles, ROADS, type Road, sample, VERGE } from "./roads.ts";
import { RULES } from "./rules.ts";

/**
 * Everything is measured along the road: `s` is the way from the start line, `d` the distance to the
 * right of the middle, and `angle` is relative to the road. So a slipstream follows a bend by itself.
 */
export interface Kart {
  seat: number;
  s: number;
  d: number;
  /** Height above the road. */
  y: number;
  vy: number;
  speed: number;
  /** Where the nose points, relative to the road. */
  angle: number;
  /** Where the kart really goes. It follows the nose. */
  course: number;
  /** Sideways speed from bumps. It fades. */
  shove: number;
  steer: number;
  braking: boolean;
  /** Pieces of scarf. The part after the point is the piece that grows. */
  scarf: number;
  /** Seconds of boost left. */
  boost: number;
  /** 0 without slipstream, 1 behind a kart, 2 behind a kart that boosts. */
  air: 0 | 1 | 2;
  hopRest: number;
  /** Seconds since Hop was pressed. */
  hopAsked: number;
  shield: number;
  /** Seconds until this kart can make bump noises again. Karts in a pack touch all the time. */
  bumpRest: number;
  /** Seconds left on the balloon. */
  lift: number;
  onVerge: boolean;
  /** Next gate to pass. */
  gate: number;
  /** Place in the finish of this stage, else 0. */
  place: number;
  lastPlace: number;
  score: number;
  stats: {
    gates: number;
    steals: number;
    air: number;
    front: number;
    hops: number;
    obstacles: number;
    lifts: number;
    boosts: number;
  };
}

export interface Obstacle {
  s: number;
  d: number;
  hit: boolean;
}

export interface State {
  length: MatchSetup["length"];
  rng: Rng;
  /** Index into ROADS for each stage. */
  order: number[];
  stage: number;
  phase: "grid" | "race" | "table" | "over";
  /** Seconds left in the grid and table phases, and seconds since the start in a race. */
  clock: number;
  /** Seconds left after the winner is home, or null. */
  closing: number | null;
  /** How many karts have passed each gate. */
  passed: number[];
  obstacles: Obstacle[];
  karts: Kart[];
}

export const stages = (s: Readonly<State>) => (s.length === "quick" ? 1 : RULES.stages);
export const roadOf = (s: Readonly<State>): Road => ROADS[s.order[s.stage] as number] as Road;
export const pieces = (kart: Readonly<Kart>) => Math.floor(kart.scarf + 1e-6);

/** What a gate pays, by order of passing. */
export function gatePoints(state: Readonly<State>, gate: number): readonly number[] {
  if (gate === roadOf(state).gates.length - 1)
    return state.stage + 1 >= stages(state) && stages(state) > 1 ? RULES.lastFinishPoints : RULES.finishPoints;
  return RULES.gatePoints.slice(0, Math.ceil(state.karts.length / 2));
}

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const state: State = {
    length: setup.length,
    rng,
    order: shuffle(
      rng,
      ROADS.map((_, i) => i),
    ),
    stage: 0,
    phase: "grid",
    clock: 0,
    closing: null,
    passed: [],
    obstacles: [],
    karts: setup.seats.map(({ id }) => ({
      ...fresh(),
      seat: id,
      lastPlace: 0,
      score: 0,
      stats: { gates: 0, steals: 0, air: 0, front: 0, hops: 0, obstacles: 0, lifts: 0, boosts: 0 },
    })),
  };
  lineUp(state);
  return state;
}

const fresh = () => ({
  s: 0,
  d: 0,
  y: 0,
  vy: 0,
  speed: 0,
  angle: 0,
  course: 0,
  shove: 0,
  steer: 0,
  braking: false,
  scarf: 0,
  boost: 0,
  air: 0 as const,
  hopRest: 0,
  hopAsked: 9,
  shield: 0,
  bumpRest: 0,
  lift: 0,
  onVerge: false,
  gate: 0,
  place: 0,
});

/** The first grid is drawn by lot. After that the leader starts in front, where there is no slipstream. */
function lineUp(state: State): void {
  const road = roadOf(state);
  const drawn = shuffle(state.rng, state.karts);
  if (state.stage > 0) drawn.sort((a, b) => b.score - a.score || a.lastPlace - b.lastPlace);
  drawn.forEach((kart, slot) => {
    Object.assign(kart, fresh(), { s: -4 - slot * 3.2, d: slot % 2 === 0 ? -3 : 3 });
  });
  state.phase = "grid";
  state.clock = state.stage === 0 ? 0.8 : RULES.gridSeconds;
  state.closing = null;
  state.passed = road.gates.map(() => 0);
  state.obstacles = placeObstacles(road, state.rng).map((o) => ({ ...o, hit: false }));
}

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  if (state.phase === "over") return;
  if (state.phase === "grid") {
    state.clock -= STEP;
    if (state.clock > 0) return;
    state.phase = "race";
    state.clock = 0;
    emit({ type: "go" });
    return;
  }
  if (state.phase === "table") {
    state.clock -= STEP;
    if (state.clock > 0) return;
    if (state.stage + 1 >= stages(state)) {
      state.phase = "over";
      return;
    }
    state.stage++;
    lineUp(state);
    emit({ type: "grid" });
    return;
  }

  state.clock += STEP;
  const road = roadOf(state);
  const { karts } = state;
  // Everyone reads the same moment, so no seat gains from moving first.
  const air = karts.map((kart) => slipstream(karts, kart));
  const before = karts.map((kart) => kart.s);
  const front = leader(state);
  if (front.gate < road.gates.length) front.stats.front += STEP;
  karts.forEach((kart, i) => {
    if (kart.lift > 0) hang(kart, front, emit);
    else drive(road, kart, inputs[kart.seat] ?? NO_INPUT, air[i] as 0 | 1 | 2, emit);
  });
  touch(karts, emit);
  for (const kart of karts) {
    stayOnRoad(road, kart, emit);
    hitObstacles(state, kart, emit);
  }
  passGates(state, road, before, emit);
  dropBehind(state, emit);

  if (state.closing !== null) state.closing -= STEP;
  const home = karts.every((k) => k.place > 0);
  if (home || (state.closing !== null && state.closing <= 0) || state.clock > RULES.stageLimitSeconds)
    endStage(state, road, emit);
}

/** The kart that is furthest along and not on the balloon. */
export function leader(state: Readonly<State>): Kart {
  return state.karts.reduce((a, b) => (a.lift > 0 || (b.lift <= 0 && b.s > a.s) ? b : a));
}

function slipstream(karts: readonly Kart[], kart: Kart): 0 | 1 | 2 {
  if (kart.y > 0 || kart.lift > 0 || kart.speed < RULES.topSpeed * 0.4) return 0;
  let best: 0 | 1 | 2 = 0;
  for (const other of karts) {
    if (other === kart || other.lift > 0 || other.y > RULES.clearHeight) continue;
    const gap = other.s - kart.s;
    const tow = other.boost > 0;
    if (gap < 2.5 || gap > (tow ? RULES.towLength : RULES.slipstreamLength)) continue;
    if (Math.abs(other.d - kart.d) > RULES.slipstreamHalf + gap * 0.03) continue;
    if (tow) return 2;
    best = 1;
  }
  return best;
}

function drive(road: Road, kart: Kart, given: Input, air: 0 | 1 | 2, emit: Emit): void {
  const { stats } = kart;
  // A kart that is home rolls on in its lane.
  const input = kart.place > 0 ? NO_INPUT : given;
  const at = { seat: kart.seat, x: kart.d };
  kart.steer += (input.x - kart.steer) * damp(20, STEP);
  kart.braking = input.y < -0.6;
  kart.shield = Math.max(0, kart.shield - STEP);
  kart.bumpRest = Math.max(0, kart.bumpRest - STEP);
  kart.boost = Math.max(0, kart.boost - STEP);
  kart.hopRest = Math.max(0, kart.hopRest - STEP);
  kart.hopAsked = input.pressedB ? 0 : kart.hopAsked + STEP;

  if (input.pressedA) {
    if (pieces(kart) > 0) {
      kart.scarf -= 1;
      kart.boost += RULES.boostSeconds;
      stats.boosts++;
      emit({ type: "boost", ...at, buzz: [kart.seat] });
    } else emit({ type: "empty", ...at });
  }

  kart.air = air;
  if (air > 0) {
    stats.air += STEP;
    const had = pieces(kart);
    const seconds = air === 2 ? RULES.towPieceSeconds : RULES.pieceSeconds;
    kart.scarf = Math.min(RULES.maxPieces, kart.scarf + STEP / seconds);
    if (pieces(kart) > had) emit({ type: "piece", ...at, power: pieces(kart) / RULES.maxPieces, buzz: [kart.seat] });
  }

  const grounded = kart.y <= 0;
  if (grounded) {
    if (kart.hopAsked < RULES.buffer && kart.hopRest <= 0) {
      kart.vy = RULES.hopSpeed;
      kart.y = 0.001;
      kart.hopAsked = 9;
      stats.hops++;
      emit({ type: "hop", ...at });
    }
    let top: number = RULES.topSpeed;
    if (kart.boost > 0) top *= RULES.boostSpeed;
    if (air > 0) top *= RULES.slipstreamSpeed;
    if (kart.braking) top *= RULES.brakeSpeed;
    if (kart.onVerge) top *= RULES.vergeSpeed;
    if (kart.place > 0) top *= 0.7;
    const rate = kart.boost > 0 && kart.speed < top ? 7 : kart.speed > top ? 2.6 : RULES.acceleration;
    kart.speed += (top - kart.speed) * damp(rate, STEP);
    const turn = kart.place > 0 ? 0 : kart.steer * RULES.turn * clamp(kart.speed / 15, 0, 1);
    kart.angle = clamp(kart.angle + turn * STEP, -RULES.maxAngle, RULES.maxAngle);
    kart.course += (kart.angle - kart.course) * damp(RULES.grip, STEP);
  } else {
    kart.vy -= RULES.gravity * STEP;
    kart.y += kart.vy * STEP;
    if (kart.y <= 0) {
      emit({ type: "land", ...at, power: clamp(-kart.vy / 24, 0, 1) });
      kart.y = kart.vy = 0;
      kart.hopRest = RULES.hopRest;
    }
  }

  // The road bends away under the kart. That is what makes a bend need steering.
  const bend = sample(road.bend, kart.s);
  const along = (kart.speed * Math.cos(kart.course) * STEP) / Math.max(0.5, 1 - kart.d * bend);
  if (kart.place > 0) {
    // A kart that is home follows the road.
    kart.angle *= 1 - damp(4, STEP);
    kart.course *= 1 - damp(4, STEP);
  } else {
    kart.angle -= bend * along;
    kart.course -= bend * along;
  }
  const from = kart.s;
  kart.s += along;
  kart.d += (kart.speed * Math.sin(kart.course) + kart.shove) * STEP;
  kart.shove *= 1 - damp(6, STEP);
  for (const leap of road.leaps) {
    if (from >= leap || kart.s < leap) continue;
    kart.y = Math.max(kart.y, 0.001);
    kart.vy = RULES.leapSpeed;
    kart.speed = Math.max(kart.speed, RULES.leapMinSpeed);
    emit({ type: "leap", ...at, buzz: [kart.seat] });
  }
}

/** Hangs below the balloon, on the way back to the pack. */
function hang(kart: Kart, front: Kart, emit: Emit): void {
  const share = STEP / kart.lift;
  kart.lift = Math.max(0, kart.lift - STEP);
  kart.s += (front.s - RULES.liftBehind - kart.s) * Math.min(1, share * 3);
  // Round the outside, so that the balloon hides nobody.
  const way = Math.sin(clamp(kart.lift / RULES.liftSeconds, 0, 1) * Math.PI);
  kart.d = (kart.d < 0 ? -1 : 1) * (4 + way * 9);
  kart.y = way * 3;
  if (kart.lift > 0) return;
  kart.s = front.s - RULES.liftBehind;
  Object.assign(kart, { y: 0, vy: 0, angle: 0, course: 0, shove: 0, boost: 0, speed: Math.max(front.speed, 30) });
  kart.shield = RULES.shieldSeconds;
  emit({ type: "drop", seat: kart.seat, x: kart.d, buzz: [kart.seat] });
}

const sideways = (kart: Kart) => kart.speed * Math.sin(kart.course) + kart.shove;

/** Bumps and rams. Every pair is judged before anything changes hands. */
function touch(karts: Kart[], emit: Emit): void {
  const rams: { by: Kart; to: Kart }[] = [];
  const moves = karts.map(() => ({ s: 0, d: 0, speed: 0, shove: 0 }));
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i] as Kart;
      const b = karts[j] as Kart;
      if (a.lift > 0 || b.lift > 0 || a.place > 0 || b.place > 0) continue;
      const ds = b.s - a.s;
      const dd = b.d - a.d;
      const far = Math.hypot(ds / RULES.touchLength, dd / RULES.touchWidth);
      if (far >= 1) continue;
      const rear = ds > 0 ? a : b;
      const nose = ds > 0 ? b : a;
      if (Math.abs(a.y - b.y) > RULES.clearHeight) continue;
      const m = moves[i] as (typeof moves)[0];
      const n = moves[j] as (typeof moves)[0];
      const closing = rear.speed - nose.speed;
      const fromBehind = Math.abs(ds) > 1.6 && Math.abs(dd) < 2;
      if (fromBehind && closing > 3 && rear.boost > 0 && nose.boost <= 0 && nose.shield <= 0) {
        rams.push({ by: rear, to: nose });
        continue;
      }
      // Karts side by side push each other away. Karts in line push along the road.
      const share = (1 - far) / 2;
      const side = dd === 0 ? 0 : Math.sign(dd);
      const nearing = (sideways(a) - sideways(b)) * side;
      if (Math.abs(dd) / RULES.touchWidth > Math.abs(ds) / RULES.touchLength) {
        m.d -= side * share * RULES.touchWidth;
        n.d += side * share * RULES.touchWidth;
        // Only karts that come closer bounce. Riding side by side is not a bump.
        if (nearing > 0) {
          m.shove -= side * (2 + nearing * 0.6);
          n.shove += side * (2 + nearing * 0.6);
        }
      } else {
        const along = Math.sign(ds);
        m.s -= along * share * RULES.touchLength;
        n.s += along * share * RULES.touchLength;
        m.d -= side * 0.04;
        n.d += side * 0.04;
      }
      if (closing > 0) {
        (rear === a ? m : n).speed -= closing * 0.6;
        (rear === a ? n : m).speed += closing * 0.45;
      }
      const hard = Math.max(closing, nearing);
      if (hard < 5 || a.bumpRest > 0 || b.bumpRest > 0) continue;
      a.bumpRest = b.bumpRest = RULES.bumpRest;
      emit({ type: "bump", seat: rear.seat, x: rear.d, power: clamp(hard / 20, 0.2, 1) });
    }
  }
  karts.forEach((kart, i) => {
    const move = moves[i] as (typeof moves)[0];
    kart.s += move.s;
    kart.d += move.d;
    kart.speed = Math.max(0, kart.speed + move.speed);
    kart.shove = clamp(kart.shove + move.shove, -9, 9);
  });
  for (const { by, to } of rams) {
    if (to.shield > 0) continue;
    const loot = Math.min(1, pieces(to));
    to.scarf -= loot;
    by.scarf = Math.min(RULES.maxPieces, by.scarf + loot);
    to.speed *= RULES.ramSpeed;
    to.shield = RULES.shieldSeconds;
    // The victim is thrown out of the way, so that the attacker gets through.
    const side = Math.sign(to.d - by.d) || Math.sign(-to.d) || 1;
    to.shove = side * 16;
    by.stats.steals += loot;
    emit({ type: "ram", seat: by.seat, x: to.d, text: String(to.seat), power: loot, buzz: [by.seat, to.seat] });
  }
}

function stayOnRoad(road: Road, kart: Kart, emit: Emit): void {
  if (kart.lift > 0) return;
  const half = sample(road.half, kart.s);
  kart.onVerge = Math.abs(kart.d) > half;
  const limit = half + VERGE - 1;
  if (Math.abs(kart.d) <= limit) return;
  const side = Math.sign(kart.d);
  const out = kart.speed * Math.sin(kart.course) * side;
  kart.d = side * limit;
  kart.shove = Math.min(0, kart.shove * side) * side;
  // The wall turns the nose back along the road, so that nobody gets stuck on it.
  if (kart.angle * side > 0) kart.angle *= 1 - damp(9, STEP);
  if (kart.course * side > 0) kart.course = 0;
  if (out > 7) {
    kart.speed *= 0.85;
    kart.shove = -side * 6;
    emit({ type: "wall", seat: kart.seat, x: kart.d, power: clamp(out / 25, 0.2, 1), buzz: [kart.seat] });
  }
}

function hitObstacles(state: State, kart: Kart, emit: Emit): void {
  if (kart.lift > 0 || kart.y > RULES.clearHeight || kart.place > 0) return;
  for (const [i, obstacle] of state.obstacles.entries()) {
    if (obstacle.hit || Math.abs(obstacle.s - kart.s) > 2.6 || Math.abs(obstacle.d - kart.d) > 1.9) continue;
    obstacle.hit = true;
    kart.speed *= RULES.obstacleSpeed;
    kart.boost = 0;
    kart.stats.obstacles++;
    emit({ type: "crash", seat: kart.seat, x: obstacle.d, z: i, buzz: [kart.seat] });
  }
}

/** Pays everyone who passes a gate in this step. In a photo finish the kart that is further ahead comes first. */
function passGates(state: State, road: Road, before: number[], emit: Emit): void {
  const arrivals: { kart: Kart; gate: number; early: number }[] = [];
  state.karts.forEach((kart, i) => {
    const line = road.gates[kart.gate];
    if (line === undefined || kart.s < line) return;
    // How long ago in this step the nose crossed the line.
    const early = (kart.s - line) / Math.max(0.01, kart.s - (before[i] as number));
    // The balloon carries a kart past a gate, but nobody pays for that.
    if (kart.lift > 0 && kart.gate < road.gates.length - 1) kart.gate++;
    else if (kart.lift <= 0) arrivals.push({ kart, gate: kart.gate, early });
  });
  arrivals.sort((a, b) => b.early - a.early || b.kart.s - a.kart.s);
  for (const { kart, gate } of arrivals) {
    const order = state.passed[gate] as number;
    state.passed[gate] = order + 1;
    kart.gate++;
    const points = gatePoints(state, gate)[order] ?? 0;
    kart.score += points;
    if (order === 0) kart.stats.gates++;
    const finish = gate === road.gates.length - 1;
    if (finish) {
      kart.place = order + 1;
      if (order === 0) state.closing = RULES.finishSeconds;
    }
    emit({
      type: finish ? "finish" : "gate",
      seat: kart.seat,
      x: kart.d,
      power: order === 0 ? 1 : points > 0 ? 0.5 : 0,
      text: String(points),
      ...(points > 0 ? { buzz: [kart.seat] } : {}),
    });
  }
}

/** The picture has an end. Whoever falls out of it is carried back, for a piece of scarf. */
function dropBehind(state: State, emit: Emit): void {
  if (state.closing !== null) return;
  const front = leader(state);
  for (const kart of state.karts) {
    if (kart.lift > 0 || front.s - kart.s < RULES.leash) continue;
    kart.lift = RULES.liftSeconds;
    kart.scarf = Math.max(0, kart.scarf - 1);
    kart.boost = 0;
    kart.air = 0;
    kart.stats.lifts++;
    emit({ type: "lift", seat: kart.seat, x: kart.d, buzz: [kart.seat] });
  }
}

/** Karts in race order: those at home first, then by distance. */
export const running = (state: Readonly<State>): Kart[] =>
  [...state.karts].sort((a, b) => (a.place || 99) - (b.place || 99) || b.s - a.s);

function endStage(state: State, road: Road, emit: Emit): void {
  const points = gatePoints(state, road.gates.length - 1);
  running(state).forEach((kart, i) => {
    if (kart.place === 0) kart.score += points[i] ?? 0;
    kart.place = kart.lastPlace = i + 1;
  });
  state.phase = "table";
  state.clock = state.stage + 1 >= stages(state) ? 2.5 : RULES.tableSeconds;
  emit({ type: "table" });
}

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over") return null;
  const stats = new Map(state.karts.map((k) => [k.seat, k.stats]));
  const of = (seat: number) => stats.get(seat) as Kart["stats"];
  const awards = giveAwards(
    state.karts.map((k) => k.seat),
    [
      { id: "firstThrough", value: (s) => of(s).gates },
      { id: "scarfThief", value: (s) => of(s).steals },
      { id: "hangerOn", value: (s) => of(s).air },
      { id: "faceInTheWind", value: (s) => of(s).front },
      { id: "jumpingFlea", value: (s) => of(s).hops },
      { id: "demolition", value: (s) => of(s).obstacles },
      { id: "frequentFlyer", value: (s) => of(s).lifts },
      { id: "heavyThumb", value: (s) => of(s).boosts },
    ],
    "goodSport",
  );
  return rank(
    state.karts.map((k) => ({
      seat: k.seat,
      score: k.score,
      // Level on points: whoever was ahead in the last finish.
      tiebreak: -k.lastPlace,
      award: awards.get(k.seat) as string,
    })),
  );
}
