import {
  angleTo,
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
import { RULES } from "./rules.ts";
import { ROAD_HALF, TRACKS, type Track, VERGE } from "./tracks.ts";

export interface Car {
  seat: number;
  x: number;
  z: number;
  /** Heading. 0 is right on the screen, and it grows clockwise as seen from above. */
  angle: number;
  vx: number;
  vz: number;
  steer: number;
  drifting: boolean;
  /** 0 to 1. A release turns it into a boost. */
  charge: number;
  boost: number;
  /** 0 to 1. Grows behind another car. */
  slipstream: number;
  offRoad: boolean;
  /** Nearest point of the track. */
  at: number;
  /** Units driven past the start line in this race. */
  progress: number;
  best: number;
  sinceBest: number;
  /** Seconds left of the hop back onto the road. */
  hop: number;
  lapStart: number;
  /** Place in this race once the car is home, else 0. */
  place: number;
  score: number;
  lastPlace: number;
  stats: { bumps: number; boosts: number; slipstream: number; mud: number; fastestLap: number; hops: number };
}

export interface State {
  seats: number[];
  length: MatchSetup["length"];
  rng: Rng;
  /** Index into TRACKS for each race. */
  order: number[];
  race: number;
  phase: "grid" | "race" | "table" | "over";
  /** Seconds left in the grid and table phases, and seconds since the start in a race. */
  clock: number;
  /** Seconds left after the winner is home, or null. */
  closing: number | null;
  finished: number;
  cars: Car[];
}

export const races = (s: Readonly<State>) => (s.length === "quick" ? 1 : RULES.races);
export const laps = (s: Readonly<State>) => (s.length === "quick" ? RULES.lapsQuick : RULES.laps);
export const trackOf = (s: Readonly<State>): Track => TRACKS[s.order[s.race] as number] as Track;

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const seats = setup.seats.map((s) => s.id);
  const order = shuffle(
    rng,
    TRACKS.map((_, i) => i),
  );
  const cars = seats.map(
    (seat): Car => ({
      seat,
      x: 0,
      z: 0,
      angle: 0,
      vx: 0,
      vz: 0,
      steer: 0,
      drifting: false,
      charge: 0,
      boost: 0,
      slipstream: 0,
      offRoad: false,
      at: 0,
      progress: 0,
      best: 0,
      sinceBest: 0,
      hop: 0,
      lapStart: 0,
      place: 0,
      score: 0,
      lastPlace: 0,
      stats: { bumps: 0, boosts: 0, slipstream: 0, mud: 0, fastestLap: 0, hops: 0 },
    }),
  );
  const state: State = {
    seats,
    length: setup.length,
    rng,
    order,
    race: 0,
    phase: "grid",
    clock: 0,
    closing: null,
    finished: 0,
    cars,
  };
  lineUp(state);
  return state;
}

/** Puts the cars on the grid. The first grid is drawn by lot. After that the leader starts last. */
function lineUp(state: State): void {
  const track = trackOf(state);
  const drawn = shuffle(state.rng, state.cars);
  const grid = state.race === 0 ? drawn : drawn.sort((a, b) => a.score - b.score);
  grid.forEach((car, slot) => {
    const back = 3 + slot * 2.6;
    const at = Math.round(track.length - back) % track.length;
    const side = slot % 2 === 0 ? -2.2 : 2.2;
    const angle = track.angle[at] as number;
    car.x = (track.x[at] as number) - Math.sin(angle) * side;
    car.z = (track.z[at] as number) + Math.cos(angle) * side;
    car.angle = angle;
    car.at = at;
    car.progress = car.best = at - track.length;
    car.vx =
      car.vz =
      car.steer =
      car.charge =
      car.boost =
      car.slipstream =
      car.sinceBest =
      car.hop =
      car.lapStart =
      car.place =
        0;
    car.drifting = car.offRoad = false;
  });
  state.phase = "grid";
  state.clock = state.race === 0 ? 0.6 : RULES.gridSeconds;
  state.closing = null;
  state.finished = 0;
}

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  if (state.phase === "over") return;
  if (state.phase === "grid") {
    state.clock -= STEP;
    if (state.clock <= 0) {
      state.phase = "race";
      state.clock = 0;
      emit({ type: "go" });
    }
    return;
  }
  if (state.phase === "table") {
    state.clock -= STEP;
    if (state.clock > 0) return;
    if (state.race + 1 >= races(state)) {
      state.phase = "over";
      return;
    }
    state.race++;
    lineUp(state);
    emit({ type: "grid" });
    return;
  }

  state.clock += STEP;
  const track = trackOf(state);
  // Everyone reads the same positions, so no seat gains from moving first.
  const pulls = state.cars.map((car) => (car.hop > 0 ? 0 : slipstream(state, car)));
  state.cars.forEach((car, i) => {
    // A car that is home rolls on by itself.
    const input = car.place > 0 ? NO_INPUT : (inputs[car.seat] ?? NO_INPUT);
    drive(car, input, pulls[i] as number, track, emit);
  });
  collide(state, emit);
  const arrivals: { car: Car; early: number }[] = [];
  for (const car of state.cars) {
    const early = follow(state, car, track, emit);
    if (early !== null) arrivals.push({ car, early });
  }
  // In a photo finish the car that is further over the line wins, not the lower seat.
  arrivals.sort((a, b) => b.early - a.early);
  for (const { car } of arrivals) {
    car.place = ++state.finished;
    if (car.place === 1) state.closing = RULES.finishSeconds;
    emit({ type: "finish", seat: car.seat, x: car.x, z: car.z, power: car.place === 1 ? 1 : 0.5, buzz: [car.seat] });
  }
  if (state.closing !== null) state.closing -= STEP;
  const over =
    state.finished === state.cars.length ||
    (state.closing !== null && state.closing <= 0) ||
    state.clock > RULES.raceLimitSeconds;
  if (over) endRace(state, emit);
}

/** How strongly a car is pulled along by the car in front, 0 or 1. */
function slipstream(state: State, car: Car): number {
  const speed = Math.hypot(car.vx, car.vz);
  if (speed < RULES.topSpeed * 0.6) return 0;
  for (const other of state.cars) {
    if (other === car || other.hop > 0) continue;
    const dx = other.x - car.x;
    const dz = other.z - car.z;
    const ahead = dx * Math.cos(car.angle) + dz * Math.sin(car.angle);
    const side = Math.abs(dz * Math.cos(car.angle) - dx * Math.sin(car.angle));
    const sameWay = Math.cos(other.angle - car.angle) > 0.8;
    if (sameWay && ahead > 2 && ahead < RULES.slipstreamRange && side < 1.2 + ahead * 0.08) return 1;
  }
  return 0;
}

function drive(car: Car, input: Input, pull: number, track: Track, emit: Emit): void {
  if (car.hop > 0) {
    car.hop -= STEP;
    return;
  }
  const { stats } = car;
  car.steer += (input.x - car.steer) * damp(18, STEP);
  const cos = Math.cos(car.angle);
  const sin = Math.sin(car.angle);
  let forward = car.vx * cos + car.vz * sin;
  let sideways = car.vz * cos - car.vx * sin;

  const drifting = input.a && forward > RULES.topSpeed * 0.35;
  if (drifting && Math.abs(car.steer) > 0.25) car.charge = Math.min(1, car.charge + STEP / RULES.chargeSeconds);
  if (!drifting && car.charge > 0) {
    if (car.charge >= RULES.minCharge) {
      car.boost = Math.max(car.boost, car.charge * RULES.boostSeconds);
      stats.boosts++;
      emit({ type: "boost", seat: car.seat, x: car.x, z: car.z, power: car.charge, buzz: [car.seat] });
    }
    car.charge = 0;
  }
  car.drifting = drifting;
  car.boost = Math.max(0, car.boost - STEP);
  car.slipstream = clamp(car.slipstream + (pull > 0 ? STEP / RULES.slipstreamSeconds : -STEP * 1.5), 0, 1);
  if (car.slipstream > 0.5) stats.slipstream += STEP;
  if (car.offRoad) stats.mud += STEP;

  let top: number = RULES.topSpeed;
  if (car.boost > 0) top *= RULES.boostSpeed;
  else if (drifting) top *= RULES.driftSpeed;
  top *= 1 + (RULES.slipstreamSpeed - 1) * car.slipstream;
  if (car.offRoad && car.boost <= 0) top *= RULES.vergeSpeed;
  if (car.place > 0) top *= 0.45;
  forward += (top - forward) * damp(forward > top ? 3 : RULES.acceleration, STEP);
  sideways *= 1 - damp(drifting ? RULES.driftGrip : RULES.grip, STEP);

  // A finished car follows the road.
  const steer =
    car.place > 0
      ? clamp(angleTo(car.angle, track.angle[(car.at + 5) % track.length] as number) * 2, -1, 1)
      : car.steer;
  car.angle += steer * (drifting ? RULES.driftTurn : RULES.turn) * clamp(forward / 9, -1, 1) * STEP;
  car.vx = cos * forward - sin * sideways;
  car.vz = sin * forward + cos * sideways;
  car.x += car.vx * STEP;
  car.z += car.vz * STEP;
}

function collide(state: State, emit: Emit): void {
  const { cars } = state;
  const reach = RULES.carRadius * 2;
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i] as Car;
      const b = cars[j] as Car;
      if (a.hop > 0 || b.hop > 0) continue;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const distance = Math.hypot(dx, dz);
      if (distance >= reach) continue;
      const nx = distance > 0.001 ? dx / distance : 1;
      const nz = distance > 0.001 ? dz / distance : 0;
      const push = (reach - distance) / 2;
      a.x -= nx * push;
      a.z -= nz * push;
      b.x += nx * push;
      b.z += nz * push;
      const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
      if (closing <= 0) continue;
      const impulse = (closing * (1 + RULES.bounce)) / 2;
      a.vx -= nx * impulse;
      a.vz -= nz * impulse;
      b.vx += nx * impulse;
      b.vz += nz * impulse;
      if (closing < 4) continue;
      a.stats.bumps++;
      b.stats.bumps++;
      emit({
        type: "bump",
        seat: a.seat,
        x: (a.x + b.x) / 2,
        z: (a.z + b.z) / 2,
        power: clamp(closing / 20, 0.2, 1),
        buzz: [a.seat, b.seat],
      });
    }
  }
}

/**
 * Finds a car's place on the track, keeps it inside the walls and counts laps.
 * Returns how far the car is past the line when it finishes in this step, else null.
 */
function follow(state: State, car: Car, track: Track, emit: Emit): number | null {
  let at = car.at;
  let nearest = Number.POSITIVE_INFINITY;
  for (let k = -6; k <= 6; k++) {
    const i = (car.at + k + track.length) % track.length;
    const d = (car.x - (track.x[i] as number)) ** 2 + (car.z - (track.z[i] as number)) ** 2;
    if (d < nearest) {
      nearest = d;
      at = i;
    }
  }
  let moved = at - car.at;
  if (moved > track.length / 2) moved -= track.length;
  if (moved < -track.length / 2) moved += track.length;
  const before = car.progress;
  car.at = at;
  car.progress += moved;

  const angle = track.angle[at] as number;
  const nx = -Math.sin(angle);
  const nz = Math.cos(angle);
  const dx = car.x - (track.x[at] as number);
  const dz = car.z - (track.z[at] as number);
  const side = dx * nx + dz * nz;
  car.offRoad = Math.abs(side) > ROAD_HALF;
  const limit = ROAD_HALF + VERGE;
  if (Math.abs(side) > limit) {
    const sign = Math.sign(side);
    car.x -= nx * (side - sign * limit);
    car.z -= nz * (side - sign * limit);
    const out = (car.vx * nx + car.vz * nz) * sign;
    if (out > 0) {
      car.vx -= nx * sign * out * 1.4;
      car.vz -= nz * sign * out * 1.4;
      if (out > 6)
        emit({ type: "wall", seat: car.seat, x: car.x, z: car.z, power: clamp(out / 20, 0.2, 1), buzz: [car.seat] });
    }
  }

  if (car.place > 0) return null;
  if (car.progress > car.best) {
    if (car.progress >= car.best + 1) car.sinceBest = 0;
    car.best = car.progress;
  } else {
    car.sinceBest += STEP;
  }
  if (car.sinceBest > RULES.stuckSeconds) {
    car.sinceBest = 0;
    car.hop = RULES.hopSeconds;
    car.x = track.x[at] as number;
    car.z = track.z[at] as number;
    car.angle = angle;
    car.vx = car.vz = car.charge = car.boost = 0;
    car.stats.hops++;
    emit({ type: "hop", seat: car.seat, x: car.x, z: car.z, buzz: [car.seat] });
  }

  const lapBefore = Math.floor(before / track.length);
  const lapNow = Math.floor(car.progress / track.length);
  if (lapNow <= lapBefore || lapNow <= 0 || car.progress < car.best) return null;
  const time = state.clock - car.lapStart;
  car.lapStart = state.clock;
  if (car.stats.fastestLap === 0 || time < car.stats.fastestLap) car.stats.fastestLap = time;
  if (lapNow < laps(state)) {
    emit({ type: "lap", seat: car.seat, power: lapNow === laps(state) - 1 ? 1 : 0.4 });
    return null;
  }
  return dx * Math.cos(angle) + dz * Math.sin(angle) + car.progress - laps(state) * track.length;
}

/** Cars in race order: those at home first, then by distance. */
export function running(state: Readonly<State>): Car[] {
  const track = trackOf(state);
  const exact = (c: Car) => {
    const a = track.angle[c.at] as number;
    return (
      c.progress + (c.x - (track.x[c.at] as number)) * Math.cos(a) + (c.z - (track.z[c.at] as number)) * Math.sin(a)
    );
  };
  return [...state.cars].sort((a, b) => (a.place || 99) - (b.place || 99) || exact(b) - exact(a));
}

function endRace(state: State, emit: Emit): void {
  const last = state.race + 1 >= races(state);
  const points = last ? RULES.lastRacePoints : RULES.points;
  running(state).forEach((car, i) => {
    car.place = car.lastPlace = i + 1;
    car.score += points[i] ?? 0;
  });
  state.phase = "table";
  state.clock = last ? 2.5 : RULES.tableSeconds;
  emit({ type: "table" });
}

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over") return null;
  const stats = new Map(state.cars.map((c) => [c.seat, c.stats]));
  const of = (seat: number) => stats.get(seat) as Car["stats"];
  const slowest = Math.max(...state.cars.map((c) => c.stats.fastestLap));
  const awards = giveAwards(
    state.seats,
    [
      { id: "fastestLap", value: (s) => (of(s).fastestLap > 0 ? (slowest - of(s).fastestLap) ** 2 : 0) },
      { id: "mostBumps", value: (s) => of(s).bumps },
      { id: "driftRoyalty", value: (s) => of(s).boosts },
      { id: "bestTailgater", value: (s) => of(s).slipstream },
      { id: "tookTheScenicRoute", value: (s) => of(s).mud },
      { id: "mostRescued", value: (s) => of(s).hops },
    ],
    "cleanDriver",
  );
  return rank(
    // Level on points: whoever did better in the last race.
    state.cars.map((c) => ({
      seat: c.seat,
      score: c.score,
      tiebreak: -c.lastPlace,
      award: awards.get(c.seat) as string,
    })),
  );
}
