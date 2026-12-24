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
  randRange,
  rank,
  STEP,
  shuffle,
} from "@gamerr/kit";
import { bot } from "../bots.ts";
import { RULES } from "./rules.ts";

/** 0 is the owls, on the left. 1 is the roosters, on the right. */
export type Team = 0 | 1;
export const TEAM_IDS = ["owls", "roosters"] as const;

export interface Figure {
  /** Index in `figures`. */
  id: number;
  /** Null for a clockwork stand-in. */
  seat: number | null;
  team: Team;
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** Where the figure looks. 0 is right on the screen, and it grows clockwise as seen from above. */
  angle: number;
  /** 0 to 1 while the player holds a shot, or null. */
  charge: number | null;
  /** Seconds left of a lunge, and until the next one. */
  lunge: number;
  lungeWait: number;
  stagger: number;
  safe: number;
  /** Seconds until this figure can take the puck again. */
  letGo: number;
  /** Seconds in which an early press still counts. */
  early: number;
  stats: {
    goals: number;
    assists: number;
    saves: number;
    steals: number;
    ownGoals: number;
    held: number;
    lunges: number;
  };
}

export interface Puck {
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** Figure that carries it, or -1. */
  owner: number;
  /** Seconds since anything touched it. */
  idle: number;
  /** Seconds that the owner has carried it. */
  held: number;
}

interface Touch {
  figure: number;
  at: number;
}

export interface State {
  rng: Rng;
  /** Never changes. Bots mix it into their moods. */
  seed: number;
  length: MatchSetup["length"];
  phase: "ready" | "play" | "goal" | "break" | "over";
  /** Seconds left in every phase except "play". */
  wait: number;
  /** Seconds of play in the whole match. */
  time: number;
  /** Seconds left in this set. Stays at 0 in overtime. */
  clock: number;
  overtime: boolean;
  set: number;
  setsWon: [number, number];
  goals: [number, number];
  /** Half the opening of each team's own gate now. */
  gates: [number, number];
  figures: Figure[];
  puck: Puck;
  /** Last figures that touched the puck, newest first. */
  touches: Touch[];
  /** Team that shot last, while its shot is on the way. */
  shot: Team | null;
}

export const setsToPlay = (s: Readonly<State>) => (s.length === "quick" ? 1 : RULES.sets);
/** Direction in which a team attacks. */
export const forward = (team: Team) => (team === 0 ? 1 : -1);
const other = (team: Team): Team => (team === 0 ? 1 : 0);
const teamSize = (s: Readonly<State>) => s.figures.length / 2;

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  // People first, then bots, dealt in turn. So people are spread evenly, whatever their seat.
  const people = shuffle(
    rng,
    setup.seats.filter((s) => !s.bot),
  );
  const bots = shuffle(
    rng,
    setup.seats.filter((s) => s.bot),
  );
  const teams: (number | null)[][] = [[], []];
  const first = randRange(rng, 0, 1) < 0.5 ? 0 : 1;
  [...people, ...bots].forEach((s, i) => {
    teams[(i + first) % 2]?.push(s.id);
  });
  const size = Math.max(2, ...teams.map((t) => t.length));
  for (const t of teams) while (t.length < size) t.push(null);
  const figures = teams.flatMap((seats, team) =>
    seats.map((seat, i) => newFigure(team * size + i, seat, team as Team)),
  );
  const state: State = {
    rng,
    seed: setup.seed,
    length: setup.length,
    phase: "ready",
    wait: 0,
    time: 0,
    clock: 0,
    overtime: false,
    set: 0,
    setsWon: [0, 0],
    goals: [0, 0],
    gates: [0, 0],
    figures,
    puck: { x: 0, z: 0, vx: 0, vz: 0, owner: -1, idle: 0, held: 0 },
    touches: [],
    shot: null,
  };
  startSet(state);
  return state;
}

const newFigure = (id: number, seat: number | null, team: Team): Figure => ({
  id,
  seat,
  team,
  x: 0,
  z: 0,
  vx: 0,
  vz: 0,
  angle: 0,
  charge: null,
  lunge: 0,
  lungeWait: 0,
  stagger: 0,
  safe: 0,
  letGo: 0,
  early: 0,
  stats: { goals: 0, assists: 0, saves: 0, steals: 0, ownGoals: 0, held: 0, lunges: 0 },
});

function startSet(state: State): void {
  state.goals = [0, 0];
  state.clock = RULES.setSeconds;
  state.overtime = false;
  const gate = RULES.gate[clamp(teamSize(state) - 2, 0, 2)] as number;
  state.gates = [gate, gate];
  lineUp(state, null);
}

/** Puts everyone in place. `gift` gets the puck on its own side. */
function lineUp(state: State, gift: Team | null): void {
  const size = teamSize(state);
  for (const team of [0, 1] as const) {
    const side = -forward(team);
    const order = shuffle(
      state.rng,
      state.figures.filter((f) => f.team === team),
    );
    order.forEach((f, i) => {
      f.x = side * (i === size - 1 ? 17 : 9);
      f.z = i === size - 1 ? 0 : (i - (size - 2) / 2) * 6;
      f.angle = team === 0 ? 0 : Math.PI;
      f.vx = f.vz = f.lunge = f.lungeWait = f.stagger = f.safe = f.letGo = f.early = 0;
      f.charge = null;
    });
  }
  state.puck = { x: gift === null ? 0 : -forward(gift) * 5, z: 0, vx: 0, vz: 0, owner: -1, idle: 0, held: 0 };
  state.touches = [];
  state.shot = null;
  state.phase = "ready";
  state.wait = RULES.readySeconds;
}

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  if (state.phase === "over") return;
  if (state.phase !== "play") {
    state.wait -= STEP;
    if (state.phase === "goal" || state.phase === "break") {
      // Everyone may run around and cheer.
      moveFigures(state, readInputs(state, inputs), emit);
      movePuck(state, emit);
    }
    slideGates(state);
    if (state.wait <= 0) nextPhase(state, emit);
    return;
  }

  state.time += STEP;
  const now = readInputs(state, inputs);
  if (state.overtime) {
    for (const t of [0, 1] as const)
      state.gates[t] = Math.min(RULES.gateMax, state.gates[t] + RULES.gateOvertime * STEP);
  }
  slideGates(state);
  press(state, now, emit);
  moveFigures(state, now, emit);
  movePuck(state, emit);
  takePuck(state, emit);
  if (state.phase !== "play") return;

  state.puck.idle += STEP;
  if (state.puck.idle > RULES.thumpAfter || state.puck.held > RULES.holdSeconds) thump(state, emit);
  if (state.overtime) return;
  const before = state.clock;
  state.clock = Math.max(0, state.clock - STEP);
  if (state.clock < 10 && Math.ceil(state.clock) < Math.ceil(before) && state.clock > 0) emit({ type: "tick" });
  if (state.clock > 0) return;
  if (state.goals[0] === state.goals[1]) {
    state.overtime = true;
    lineUp(state, null);
    state.wait = RULES.overtimeSeconds;
    emit({ type: "overtime" });
  } else endSet(state, emit);
}

/** Stand-ins get their input here, from the same bot that plays an empty seat. */
function readInputs(state: State, inputs: readonly Input[]): Input[] {
  return state.figures.map((f) =>
    f.seat === null ? bot(state, f, "normal", state.rng) : (inputs[f.seat] ?? NO_INPUT),
  );
}

function nextPhase(state: State, emit: Emit): void {
  if (state.phase === "ready") {
    state.phase = "play";
    emit({ type: "go" });
  } else if (state.phase === "goal") {
    const best = Math.max(...state.goals);
    if (state.overtime || best >= RULES.goalsToWin) endSet(state, emit);
    else lineUp(state, state.puck.x < 0 ? 0 : 1);
  } else if (Math.max(...state.setsWon) > setsToPlay(state) / 2) {
    state.phase = "over";
  } else {
    state.set++;
    startSet(state);
    emit({ type: "set" });
  }
}

function endSet(state: State, emit: Emit): void {
  const winner: Team = state.goals[0] > state.goals[1] ? 0 : 1;
  state.setsWon[winner]++;
  state.phase = "break";
  state.wait = RULES.breakSeconds;
  release(state);
  emit({
    type: "setover",
    text: TEAM_IDS[winner],
    power: Math.max(...state.setsWon) > setsToPlay(state) / 2 ? 1 : 0.6,
    buzz: seatsOf(state, winner),
  });
}

const seatsOf = (state: State, team: Team) =>
  state.figures.flatMap((f) => (f.team === team && f.seat !== null ? [f.seat] : []));

const seatPart = (f: Figure) => (f.seat === null ? {} : { seat: f.seat, buzz: [f.seat] });

/** Half the opening that a team's gate should have after its goals. Overtime opens it further. */
function slideGates(state: State): void {
  if (state.overtime) return;
  const start = RULES.gate[clamp(teamSize(state) - 2, 0, 2)] as number;
  for (const t of [0, 1] as const) {
    const target = Math.min(RULES.gateMax, start + state.goals[t] * RULES.gatePerGoal);
    state.gates[t] = Math.min(target, state.gates[t] + RULES.gateSlide * STEP);
  }
}

function release(state: State): void {
  const holder = state.figures[state.puck.owner];
  if (holder) holder.charge = null;
  state.puck.owner = -1;
  state.puck.held = 0;
}

/** Stick direction, or where the figure looks when the stick is at rest. */
function aim(f: Figure, input: Input): number {
  return Math.hypot(input.x, input.y) > 0.25 ? Math.atan2(-input.y, input.x) : f.angle;
}

const gapToPuck = (f: Figure, p: Puck) => Math.hypot(p.x - f.x, p.z - f.z) - RULES.figure - RULES.puck;

/** Shots and lunges. Everyone's choice is read first, and the one nearest to the puck gets it. */
function press(state: State, now: readonly Input[], emit: Emit): void {
  const { puck, figures } = state;
  for (const f of figures) {
    f.letGo = Math.max(0, f.letGo - STEP);
    f.lungeWait = Math.max(0, f.lungeWait - STEP);
    f.early = (now[f.id] as Input).pressedA ? RULES.buffer : Math.max(0, f.early - STEP);
  }
  const holder = figures[puck.owner];
  if (holder) {
    const input = now[holder.id] as Input;
    if (holder.charge === null) {
      if (holder.early > 0) {
        holder.charge = 0;
        holder.early = 0;
      }
    } else if (input.a) {
      holder.charge = Math.min(1, holder.charge + STEP / RULES.chargeSeconds);
    }
    if (holder.charge !== null && !input.a) {
      const speed = RULES.passSpeed + (RULES.shotSpeed - RULES.passSpeed) * holder.charge;
      hit(state, holder, aim(holder, input), speed, emit);
    }
  } else {
    const ready = figures
      .filter((f) => f.early > 0 && f.stagger <= 0 && f.letGo <= 0 && gapToPuck(f, puck) < RULES.pressReach)
      .sort((a, b) => gapToPuck(a, puck) - gapToPuck(b, puck));
    const first = ready[0];
    if (first) {
      first.early = 0;
      noteSave(state, first, emit);
      hit(state, first, aim(first, now[first.id] as Input), RULES.volleySpeed, emit);
    }
  }
  for (const f of figures) {
    if (f.early <= 0 || f.id === puck.owner || f.stagger > 0 || f.lungeWait > 0 || f.letGo > 0) continue;
    const a = aim(f, now[f.id] as Input);
    f.early = 0;
    f.angle = a;
    f.vx = Math.cos(a) * RULES.lungeSpeed;
    f.vz = Math.sin(a) * RULES.lungeSpeed;
    f.lunge = RULES.lungeSeconds;
    f.lungeWait = RULES.lungeEvery;
    f.stats.lunges++;
    emit({ type: "lunge", ...(f.seat === null ? {} : { seat: f.seat }), x: f.x, z: f.z });
  }
}

function hit(state: State, f: Figure, angle: number, speed: number, emit: Emit): void {
  const { puck } = state;
  // Start in front of the figure. Against a wall, movePuck brings it back onto the table.
  const front = RULES.figure + RULES.puck;
  puck.x = f.x + Math.cos(angle) * front;
  puck.z = f.z + Math.sin(angle) * front;
  puck.vx = Math.cos(angle) * speed;
  puck.vz = Math.sin(angle) * speed;
  release(state);
  puck.idle = 0;
  f.angle = angle;
  f.charge = null;
  f.letGo = RULES.letGo;
  touch(state, f);
  state.shot = f.team;
  emit({ type: "shoot", ...seatPart(f), x: puck.x, z: puck.z, power: clamp((speed - 15) / 26, 0.2, 1) });
}

function touch(state: State, f: Figure): void {
  if (state.touches[0]?.figure === f.id) state.touches[0].at = state.time;
  else state.touches = [{ figure: f.id, at: state.time }, ...state.touches.slice(0, 3)];
  state.puck.idle = 0;
}

/** Counts a save when the puck was on its way into this figure's gate. */
function noteSave(state: State, f: Figure, emit: Emit): void {
  const { puck } = state;
  if (state.shot !== other(f.team)) return;
  state.shot = null;
  const line = -forward(f.team) * RULES.halfX;
  const seconds = puck.vx === 0 ? -1 : (line - puck.x) / puck.vx;
  if (seconds < 0 || seconds > 0.9 || Math.hypot(puck.vx, puck.vz) < 14) return;
  if (Math.abs(puck.z + puck.vz * seconds) > state.gates[f.team]) return;
  f.stats.saves++;
  emit({ type: "save", ...seatPart(f), x: puck.x, z: puck.z });
}

function moveFigures(state: State, now: readonly Input[], emit: Emit): void {
  const { figures, puck } = state;
  for (const f of figures) {
    const input = now[f.id] as Input;
    f.safe = Math.max(0, f.safe - STEP);
    if (f.stagger > 0) {
      f.stagger = Math.max(0, f.stagger - STEP);
      slow(f, 5);
    } else if (f.lunge > 0) {
      f.lunge = Math.max(0, f.lunge - STEP);
    } else {
      const push = Math.min(1, Math.hypot(input.x, input.y));
      const a = Math.atan2(-input.y, input.x);
      const top = f.charge !== null ? RULES.chargeSpeed : f.id === puck.owner ? RULES.carrySpeed : RULES.speed;
      const speed = push > 0.12 ? push * top : 0;
      const k = damp(RULES.acceleration, STEP);
      f.vx += (Math.cos(a) * speed - f.vx) * k;
      f.vz += (Math.sin(a) * speed - f.vz) * k;
      if (push > 0.12) f.angle = a;
    }
    f.x += f.vx * STEP;
    f.z += f.vz * STEP;
  }
  bump(state, emit);
  for (const f of figures) keepInside(f, RULES.figure, 0);
}

function slow(b: { vx: number; vz: number }, rate: number): void {
  const k = 1 - damp(rate, STEP);
  b.vx *= k;
  b.vz *= k;
}

function bump(state: State, emit: Emit): void {
  const { figures } = state;
  const reach = RULES.figure * 2;
  const lunging = figures.map((f) => f.lunge > 0);
  const hits: { by: Figure; on: Figure; nx: number; nz: number }[] = [];
  for (const a of figures) {
    for (const b of figures) {
      if (b.id <= a.id) continue;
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
      if (a.team !== b.team) {
        if (lunging[a.id]) hits.push({ by: a, on: b, nx, nz });
        if (lunging[b.id]) hits.push({ by: b, on: a, nx: -nx, nz: -nz });
      }
      const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
      if (closing <= 0) continue;
      a.vx -= nx * closing * 0.6;
      a.vz -= nz * closing * 0.6;
      b.vx += nx * closing * 0.6;
      b.vz += nz * closing * 0.6;
    }
  }
  if (state.phase !== "play") return;
  for (const { by, on, nx, nz } of hits) {
    by.lunge = 0;
    if (on.safe > 0) continue;
    const had = state.puck.owner === on.id;
    on.stagger = RULES.staggerSeconds;
    on.safe = RULES.staggerSeconds + RULES.safeSeconds;
    on.vx = nx * RULES.knock;
    on.vz = nz * RULES.knock;
    on.charge = null;
    if (had) {
      // The puck pops out sideways, so both have to go and get it.
      const side = randRange(state.rng, -1, 1);
      release(state);
      state.puck.vx = nx * 9 - nz * side * 11;
      state.puck.vz = nz * 9 + nx * side * 11;
      on.letGo = RULES.staggerSeconds;
      by.letGo = 0;
      by.stats.steals++;
      state.shot = null;
      touch(state, by);
    }
    emit({
      type: "tackle",
      ...(by.seat === null ? {} : { seat: by.seat }),
      x: (by.x + on.x) / 2,
      z: (by.z + on.z) / 2,
      power: had ? 1 : 0.5,
      buzz: [by.seat, on.seat].filter((s) => s !== null),
    });
  }
}

interface Body {
  x: number;
  z: number;
  vx: number;
  vz: number;
}

/** Keeps a round body on the table, which has rounded corners. Returns the speed of the impact. */
function keepInside(b: Body, radius: number, bounce: number): number {
  const { halfX, halfZ, corner } = RULES;
  const cx = halfX - corner;
  const cz = halfZ - corner;
  let nx = 0;
  let nz = 0;
  let deep = 0;
  if (Math.abs(b.x) > cx && Math.abs(b.z) > cz) {
    const dx = Math.abs(b.x) - cx;
    const dz = Math.abs(b.z) - cz;
    const d = Math.hypot(dx, dz);
    deep = d - (corner - radius);
    nx = (Math.sign(b.x) * dx) / d;
    nz = (Math.sign(b.z) * dz) / d;
  } else if (Math.abs(b.x) - halfX > Math.abs(b.z) - halfZ) {
    deep = Math.abs(b.x) + radius - halfX;
    nx = Math.sign(b.x);
  } else {
    deep = Math.abs(b.z) + radius - halfZ;
    nz = Math.sign(b.z);
  }
  if (deep <= 0) return 0;
  b.x -= nx * deep;
  b.z -= nz * deep;
  const out = b.vx * nx + b.vz * nz;
  if (out <= 0) return 0;
  b.vx -= nx * out * (1 + bounce);
  b.vz -= nz * out * (1 + bounce);
  return out;
}

function movePuck(state: State, emit: Emit): void {
  const { puck } = state;
  const holder = state.figures[puck.owner];
  if (holder) {
    const front = RULES.figure + RULES.puck * 0.9;
    const k = damp(26, STEP);
    puck.x += (holder.x + Math.cos(holder.angle) * front - puck.x) * k;
    puck.z += (holder.z + Math.sin(holder.angle) * front - puck.z) * k;
    puck.vx = holder.vx;
    puck.vz = holder.vz;
    // A carrier can walk the puck over the line.
    if (!crossed(state, emit)) keepPuckInside(state, emit);
    if (state.phase === "play") {
      holder.stats.held += STEP;
      puck.held += STEP;
      touch(state, holder);
    }
    return;
  }
  if (state.phase !== "play" && Math.abs(puck.x) > RULES.halfX) {
    // In the pocket behind a gate.
    slow(puck, 5);
    puck.x += puck.vx * STEP;
    puck.z += puck.vz * STEP;
    const side = Math.sign(puck.x) || 1;
    puck.x = side * clamp(Math.abs(puck.x), RULES.halfX + RULES.puck, RULES.halfX + 1.9);
    const room = state.gates[side < 0 ? 0 : 1] - RULES.puck;
    puck.z = clamp(puck.z, -room, room);
    return;
  }
  slow(puck, RULES.puckDrag);
  // Small steps, so a hard shot cannot pass through a figure or a post.
  const parts = Math.max(1, Math.ceil((Math.hypot(puck.vx, puck.vz) * STEP) / 0.3));
  for (let i = 0; i < parts; i++) {
    puck.x += (puck.vx * STEP) / parts;
    puck.z += (puck.vz * STEP) / parts;
    if (crossed(state, emit)) return;
    keepPuckInside(state, emit);
    bounceOffFigures(state, emit);
  }
}

/** Whether the puck is in the opening of a gate, where there is no wall. */
function inGate(state: State): boolean {
  const { puck } = state;
  return (
    Math.abs(puck.x) + RULES.puck > RULES.halfX && Math.abs(puck.z) < state.gates[puck.x < 0 ? 0 : 1] - RULES.puck * 0.5
  );
}

function keepPuckInside(state: State, emit: Emit): void {
  if (inGate(state)) return;
  const { puck } = state;
  const speed = keepInside(puck, RULES.puck, RULES.puckBounce);
  if (speed > 7 && puck.owner < 0) emit({ type: "wall", x: puck.x, z: puck.z, power: clamp(speed / 36, 0.15, 1) });
}

function bounceOffFigures(state: State, emit: Emit): void {
  const { puck, figures } = state;
  const reach = RULES.figure + RULES.puck;
  let near: Figure | null = null;
  let nearest = reach;
  for (const f of figures) {
    if (f.letGo > 0) continue;
    const d = Math.hypot(puck.x - f.x, puck.z - f.z);
    if (d < nearest) {
      nearest = d;
      near = f;
    }
  }
  if (!near || state.phase !== "play") return;
  const nx = nearest > 0.001 ? (puck.x - near.x) / nearest : forward(near.team);
  const nz = nearest > 0.001 ? (puck.z - near.z) / nearest : 0;
  const closing = (near.vx - puck.vx) * nx + (near.vz - puck.vz) * nz;
  if (near.lunge > 0) {
    // A lunge into a loose puck strikes it along the lunge.
    noteSave(state, near, emit);
    hit(state, near, near.angle, RULES.volleySpeed, emit);
    return;
  }
  if (Math.hypot(puck.vx - near.vx, puck.vz - near.vz) < RULES.catchSpeed && near.stagger <= 0) return;
  noteSave(state, near, emit);
  puck.x = near.x + nx * reach;
  puck.z = near.z + nz * reach;
  if (closing <= 0) return;
  puck.vx += nx * closing * 1.45;
  puck.vz += nz * closing * 1.45;
  touch(state, near);
  emit({ type: "block", ...seatPart(near), x: puck.x, z: puck.z, power: clamp(closing / 36, 0.2, 1) });
}

/** The nearest free figure picks up a puck that is slow enough. */
function takePuck(state: State, emit: Emit): void {
  const { puck, figures } = state;
  if (puck.owner >= 0 || state.phase !== "play") return;
  let near: Figure | null = null;
  let nearest: number = RULES.reach;
  for (const f of figures) {
    if (f.letGo > 0 || f.stagger > 0 || f.lunge > 0) continue;
    if (Math.hypot(puck.vx - f.vx, puck.vz - f.vz) > RULES.catchSpeed) continue;
    const gap = gapToPuck(f, puck);
    if (gap < nearest) {
      nearest = gap;
      near = f;
    }
  }
  if (!near) return;
  noteSave(state, near, emit);
  const lost = figures[state.touches[0]?.figure ?? -1];
  puck.owner = near.id;
  puck.held = 0;
  near.charge = null;
  state.shot = null;
  touch(state, near);
  emit({
    type: "take",
    ...(near.seat === null ? {} : { seat: near.seat }),
    x: puck.x,
    z: puck.z,
    power: lost && lost.team !== near.team ? 1 : 0.4,
  });
}

/** Scores when the middle of the puck is over a goal line. */
function crossed(state: State, emit: Emit): boolean {
  const { puck, figures } = state;
  if (state.phase !== "play" || Math.abs(puck.x) <= RULES.halfX || !inGate(state)) return false;
  const lost: Team = puck.x < 0 ? 0 : 1;
  const team = other(lost);
  release(state);
  state.goals[team]++;
  state.phase = "goal";
  state.wait = RULES.goalSeconds;
  const last = figures[state.touches[0]?.figure ?? -1];
  const own = last !== undefined && last.team === lost;
  // After a deflection by a defender, the last attacker still gets the goal.
  const attack = state.touches.filter(
    ({ figure, at }) => figures[figure]?.team === team && state.time - at < RULES.assistSeconds,
  );
  const scorer = figures[attack[0]?.figure ?? -1];
  // Losing the puck and winning it back is not a pass to yourself.
  const helper = figures[attack.find((t) => t.figure !== scorer?.id)?.figure ?? -1];
  if (scorer) scorer.stats.goals++;
  else if (own) last.stats.ownGoals++;
  if (scorer && helper) helper.stats.assists++;
  for (const f of figures) f.charge = null;
  emit({
    type: "goal",
    ...(scorer && scorer.seat !== null ? { seat: scorer.seat } : {}),
    x: puck.x,
    z: puck.z,
    power: 1,
    text: scorer ? "goal" : own ? "own" : "table",
    buzz: state.figures.flatMap((f) => (f.seat === null ? [] : [f.seat])),
  });
  return true;
}

/** The table throws a puck that sleeps, or that somebody will not let go of. */
function thump(state: State, emit: Emit): void {
  const { puck, rng } = state;
  const holder = state.figures[puck.owner];
  if (holder) holder.letGo = 0.5;
  release(state);
  const a = randRange(rng, -Math.PI, Math.PI);
  puck.vx = Math.cos(a) * RULES.thumpSpeed;
  puck.vz = Math.sin(a) * RULES.thumpSpeed;
  puck.idle = 0;
  state.shot = null;
  // What happens next is nobody's goal.
  state.touches = [];
  emit({ type: "thump", x: puck.x, z: puck.z });
}

export const pointsOf = ({ stats }: Readonly<Figure>) =>
  stats.goals * RULES.points.goal +
  stats.assists * RULES.points.assist +
  stats.saves * RULES.points.save +
  stats.steals * RULES.points.steal;

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over") return null;
  const seated = state.figures.filter((f) => f.seat !== null);
  const find = (seat: number) => seated.find((f) => f.seat === seat) as Figure;
  const awards = giveAwards(
    seated.map((f) => f.seat as number),
    [
      { id: "topScorer", value: (s) => find(s).stats.goals },
      { id: "brickWall", value: (s) => find(s).stats.saves },
      { id: "bestPasser", value: (s) => find(s).stats.assists },
      { id: "pickpocket", value: (s) => find(s).stats.steals },
      { id: "scoredForTheWrongSide", value: (s) => find(s).stats.ownGoals },
      { id: "neverSharesThePuck", value: (s) => find(s).stats.held },
      { id: "lungesAtEverything", value: (s) => find(s).stats.lunges },
    ],
    "goodCompany",
  );
  const score = state.length === "quick" ? state.goals : state.setsWon;
  const winner = state.setsWon[0] > state.setsWon[1] ? 0 : 1;
  // The winning team always has the higher score, so its players come first.
  return rank(
    seated.map((f) => ({
      seat: f.seat as number,
      score: score[f.team],
      tiebreak: pointsOf(f) + f.stats.held / 1000,
      award: awards.get(f.seat as number) as string,
      team: { id: TEAM_IDS[f.team], won: f.team === winner },
    })),
  );
}
