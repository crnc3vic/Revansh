import {
  angleTo,
  clamp,
  createRng,
  damp,
  type Emit,
  giveAwards,
  type Input,
  type MatchSetup,
  mix,
  type Outcome,
  type Result,
  type Rng,
  randInt,
  randRange,
  rank,
  STEP,
  shuffle,
} from "@gamerr/kit";
import { type BlockMap, FIELD, gap, inWater, keepOut, MAPS, type Rect, type Stand } from "./maps.ts";
import { standNear, wayTo } from "./paths.ts";
import { RULES } from "./rules.ts";

export type Kind = keyof typeof RULES.carry;

/** A finished house has stage 5. */
export const STAGE = { rubble: 0, walls: 1, frame: 2, roof: 3, door: 4, done: 5 } as const;

export interface Crab {
  seat: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  angle: number;
  /** Id of the thing in its claws, or -1. */
  hold: number;
  stun: number;
  dash: number;
  dashWait: number;
  /** Seconds in which the last press may still find something. */
  press: number;
  /** A tap counts as a short hold. */
  tap: number;
  work: "" | "hammer" | "saw" | "pipe";
  /** Seconds since this crab last did something for the team. */
  idle: number;
  did: Record<Deed, number>;
}

const DEEDS = ["stone", "wood", "tiles", "door", "hammer", "throw", "fire", "pipe", "goat", "pair", "lost"] as const;
export type Deed = (typeof DEEDS)[number];

export interface Plot {
  /** Index in the map's plots. */
  slot: number;
  /** Two floors: more stone and more tiles. */
  tall: boolean;
  stage: number;
  /** Parts of this stage that are in place. */
  have: number;
  /** 0 to 1. */
  work: number;
  /** The family's door, 0 to 2. */
  sign: number;
  /** Only this seat's phone shows the wish. */
  owner: number;
  /** Everyone can see the wish. */
  told: boolean;
  waited: number;
  /** Seconds until the fire takes the next part, or -1. */
  fire: number;
  burns: number;
}

export interface Thing {
  id: number;
  kind: Kind;
  sign: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** Beams and goats. */
  angle: number;
  age: number;
  /** Indexes of the crabs that carry it. Two at most, and only for a beam. */
  by: number[];
  fly: Flight | null;
  goat: Goat | null;
}

export interface Flight {
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  t: number;
  time: number;
  /** Index of the crab it is meant for, or -1. */
  crab: number;
  /** Index of the plot it is meant for, or -1. */
  plot: number;
  thrower: number;
}

export interface Goat {
  rest: number;
  eat: number;
  stay: number;
  /** Index of the gate it leaves by, or -1. */
  leaving: number;
}

export interface Hazard {
  kind: "gust" | "goat" | "pipe" | "bolt";
  /** Seconds after the start of the day. */
  at: number;
  /** Direction for a gust, gate or pipe number for the others. The bolt picks its plot at the warning. */
  a: number;
  warned: boolean;
  done: boolean;
}

export interface State {
  rng: Rng;
  quick: boolean;
  day: number;
  /** Families per day. */
  families: number[];
  map: number;
  phase: "intro" | "work" | "dock" | "over";
  /** Seconds left in this phase. */
  clock: number;
  /** Seconds of work so far today. */
  now: number;
  steps: number;
  crabs: Crab[];
  plots: Plot[];
  things: Thing[];
  nextId: number;
  saw: { log: boolean; cut: number };
  pipes: { x: number; z: number; age: number; fix: number }[];
  gust: { x: number; z: number; left: number; lifted: boolean } | null;
  hazards: Hazard[];
  /** Families that found a home on the days before. */
  homes: number;
}

export const mapOf = (s: Readonly<State>): BlockMap => MAPS[s.map]!;
export const rectOf = (s: Readonly<State>, p: Readonly<Plot>): Rect => mapOf(s).plots[p.slot]!;
export const families = (s: Readonly<State>): number => s.families.reduce((a, b) => a + b, 0);
/** Time to build on this day. A bigger team works faster, so it gets less. */
export const workSeconds = (s: Readonly<State>): number =>
  RULES.workSeconds[(MAPS[s.map] as BlockMap).id] *
  (s.quick ? RULES.quick : 1) *
  (RULES.rush[s.crabs.length - 1] as number);

/** Families that need a home for this many stars. */
export const goal = (s: Readonly<State>, stars: number): number =>
  Math.ceil(families(s) * (RULES.stars[stars - 1] as number));
export const housed = (s: Readonly<State>): number =>
  s.homes + s.plots.filter((p) => p.stage === STAGE.done).length * (s.phase === "over" ? 0 : 1);

export function needs(p: Readonly<Plot>): { kind: Kind; count: number } | null {
  switch (p.stage) {
    case STAGE.walls:
      return { kind: "stone", count: p.tall ? 4 : 3 };
    case STAGE.frame:
      return { kind: "beam", count: 1 };
    case STAGE.roof:
      return { kind: "tiles", count: p.tall ? 3 : 2 };
    case STAGE.door:
      return { kind: "door", count: 1 };
    default:
      return null;
  }
}

/** All parts are there, and somebody has to hammer. */
export const ready = (p: Readonly<Plot>): boolean =>
  p.stage >= STAGE.walls && p.stage <= STAGE.roof && p.have >= (needs(p)?.count ?? 9);

export const wants = (p: Readonly<Plot>, kind: Kind): boolean => {
  const n = needs(p);
  return n !== null && n.kind === kind && p.have < n.count;
};

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const count = setup.seats.length;
  const quick = setup.length === "quick";
  const base = RULES.plots[clamp(count, 1, 8) - 1] as number;
  const s: State = {
    rng,
    quick,
    day: 0,
    families: quick ? [base] : [base, base, base],
    map: 0,
    phase: "intro",
    clock: RULES.introSeconds,
    now: 0,
    steps: 0,
    crabs: setup.seats.map(({ id }) => ({
      seat: id,
      x: 0,
      z: 0,
      vx: 0,
      vz: 0,
      angle: -Math.PI / 2,
      hold: -1,
      stun: 0,
      dash: 0,
      dashWait: 0,
      press: 0,
      tap: 0,
      work: "",
      idle: 0,
      did: Object.fromEntries(DEEDS.map((d) => [d, 0])) as Record<Deed, number>,
    })),
    plots: [],
    things: [],
    nextId: 1,
    saw: { log: false, cut: 0 },
    pipes: [],
    gust: null,
    hazards: [],
    homes: 0,
  };
  startDay(s, quick ? randInt(rng, MAPS.length) : 0);
  return s;
}

/** When trouble comes, in seconds of a day of `planSeconds`. A shorter day gets the same trouble sooner. */
const PLANS: Record<"quick" | 0 | 1 | 2, [Hazard["kind"], number][]> = {
  quick: [
    ["pipe", 16],
    ["goat", 27],
    ["gust", 42],
    ["bolt", 60],
    ["goat", 76],
  ],
  0: [
    ["pipe", 20],
    ["goat", 32],
    ["pipe", 56],
    ["goat", 68],
  ],
  1: [
    ["goat", 16],
    ["gust", 28],
    ["pipe", 40],
    ["gust", 54],
    ["goat", 62],
    ["gust", 78],
  ],
  2: [
    ["gust", 16],
    ["goat", 24],
    ["bolt", 34],
    ["pipe", 42],
    ["bolt", 52],
    ["gust", 62],
    ["goat", 68],
    ["bolt", 76],
  ],
};

function startDay(s: State, map: number): void {
  const { rng } = s;
  s.map = map;
  s.phase = "intro";
  s.clock = RULES.introSeconds;
  s.now = 0;
  s.things = [];
  s.saw = { log: false, cut: 0 };
  s.pipes = [];
  s.gust = null;
  const m = mapOf(s);
  const count = s.families[s.day] as number;
  const share = RULES.tall[Math.min(2, s.day + (s.crabs.length >= RULES.crowd ? 1 : 0))] as number;
  const tall = Math.round(count * share);
  const owners = shuffle(
    rng,
    s.crabs.map((c) => c.seat),
  );
  const rubble = s.day > 0 ? 2 : 1;
  s.plots = Array.from({ length: count }, (_, i) => ({
    slot: i,
    tall: i < tall,
    stage: i < rubble ? STAGE.rubble : STAGE.walls,
    have: 0,
    work: 0,
    sign: randInt(rng, 3),
    owner: owners[i % owners.length] as number,
    told: false,
    waited: 0,
    fire: -1,
    burns: 0,
  }));
  const spots = shuffle(
    rng,
    s.crabs.map((_, i) => i),
  );
  s.crabs.forEach((c, i) => {
    const n = spots[i] as number;
    c.x = m.starts.x + ((n % 4) - 1.5) * 2.2;
    c.z = m.starts.z + (n < 4 ? -1 : 1.2);
    keepOut(m, c, RULES.crab);
    Object.assign(c, { vx: 0, vz: 0, angle: Math.PI / 2, hold: -1, stun: 0, dash: 0, dashWait: 0, press: 0, tap: 0 });
    c.work = "";
    c.idle = 0;
  });
  const pipes = shuffle(
    rng,
    m.pipes.map((_, i) => i),
  );
  s.hazards = PLANS[s.quick ? "quick" : (s.day as 0 | 1 | 2)].map(([kind, at], i) => ({
    kind,
    at: (at + randRange(rng, -3, 3)) * (workSeconds(s) / RULES.planSeconds),
    a:
      kind === "gust"
        ? randRange(rng, -0.6, 0.6)
        : kind === "goat"
          ? randInt(rng, m.gates.length)
          : (pipes[i % pipes.length] as number),
    warned: false,
    done: false,
  }));
}

export function step(s: State, inputs: readonly Input[], emit: Emit): void {
  if (s.phase === "over") return;
  s.steps++;
  s.clock = Math.max(0, s.clock - STEP);
  if (s.phase === "intro") {
    if (s.clock > 0) return;
    s.phase = "work";
    s.clock = workSeconds(s);
    emit({ type: "go" });
    return;
  }
  if (s.phase === "dock") {
    for (const c of s.crabs) c.vx = c.vz = 0;
    if (s.clock > 0) return;
    if (s.day + 1 < s.families.length) {
      s.homes = housed(s);
      s.day++;
      startDay(s, s.day);
      emit({ type: "day" });
    } else {
      s.homes = housed(s);
      s.phase = "over";
    }
    return;
  }

  s.now += STEP;
  hazards(s, emit);
  for (const c of s.crabs) {
    c.stun = Math.max(0, c.stun - STEP);
    c.dash = Math.max(0, c.dash - STEP);
    c.dashWait = Math.max(0, c.dashWait - STEP);
    c.tap = Math.max(0, c.tap - STEP);
    c.idle += STEP;
  }
  move(s, inputs, emit);
  // Whoever is first in the list must not win every tie, so the first place goes round.
  for (let k = 0; k < s.crabs.length; k++) {
    const i = (k + s.steps) % s.crabs.length;
    act(s, i, inputs[s.crabs[i]!.seat] as Input, emit);
  }
  labour(s, inputs, emit);
  moveThings(s, emit);
  fires(s, emit);
  for (const p of s.plots) {
    if (p.stage !== STAGE.door || p.told) continue;
    p.waited += STEP;
    if (p.waited > RULES.wishPatience) tell(s, p, emit);
  }
  if (Math.abs(s.clock - Math.round(s.clock)) < STEP / 2 && s.clock <= 10.01 && s.clock > 0.5) emit({ type: "tick" });
  const all = s.plots.every((p) => p.stage === STAGE.done);
  if (s.clock > 0 && !all) return;
  s.phase = "dock";
  s.clock = RULES.dockSeconds;
  s.gust = null;
  emit({ type: "dock", power: s.plots.filter((p) => p.stage === STAGE.done).length / s.plots.length });
}

function tell(s: State, p: Plot, emit: Emit): void {
  p.told = true;
  const r = rectOf(s, p);
  emit({ type: "wish", x: r.x, z: r.z, seat: p.owner });
}

const thing = (s: Readonly<State>, id: number): Thing | undefined => s.things.find((t) => t.id === id);
export const held = (s: Readonly<State>, c: Readonly<Crab>): Thing | undefined =>
  c.hold < 0 ? undefined : thing(s, c.hold);

// ---- Moving -------------------------------------------------------------------------------------------------

function move(s: State, inputs: readonly Input[], emit: Emit): void {
  const m = mapOf(s);
  const g = s.gust;
  s.crabs.forEach((c) => {
    const input = inputs[c.seat] as Input;
    const load = held(s, c);
    const size = Math.hypot(input.x, input.y);
    const sx = size > 1 ? input.x / size : input.x;
    // Up on the stick is away from the viewer.
    const sz = -(size > 1 ? input.y / size : input.y);
    const pace = !load
      ? 1
      : load.kind === "beam"
        ? load.by.length > 1
          ? RULES.beamTogether
          : RULES.beamAlone
        : RULES.carry[load.kind].pace;
    if (size > 0.15 && c.stun <= 0) {
      const want = Math.atan2(sz, sx);
      c.angle += angleTo(c.angle, want) * damp(22, STEP);
    }
    if (input.pressedB && c.stun <= 0) {
      if (load && load.kind !== "beam") toss(s, c, load, emit);
      else if (!load && c.dashWait <= 0) {
        c.dash = RULES.dashSeconds;
        c.dashWait = RULES.dashEvery;
        c.vx = Math.cos(c.angle) * RULES.dashSpeed;
        c.vz = Math.sin(c.angle) * RULES.dashSpeed;
        emit({ type: "dash", seat: c.seat, x: c.x, z: c.z });
      }
    }
    if (c.dash <= 0) {
      const wet = s.pipes.some((p) => Math.hypot(p.x - c.x, p.z - c.z) < puddle(p));
      const rate = damp(wet ? RULES.slippery : RULES.acceleration, STEP);
      const speed = c.stun > 0 ? 0 : RULES.speed * pace;
      c.vx += (sx * speed - c.vx) * rate;
      c.vz += (sz * speed - c.vz) * rate;
    }
    if (g) {
      const push = load ? RULES.gustCarry * (load.kind === "stone" || load.kind === "rock" ? 0.2 : 1) : RULES.gustPush;
      c.vx += g.x * push * STEP;
      c.vz += g.z * push * STEP;
    }
    c.x += c.vx * STEP;
    c.z += c.vz * STEP;
  });
  bump(s, emit);
  for (const t of s.things) {
    if (t.by.length !== 2) continue;
    const a = s.crabs[t.by[0]!]!;
    const b = s.crabs[t.by[1]!]!;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const d = Math.hypot(dx, dz) || 0.01;
    const off = clamp((d - RULES.beamLength) / 2, -0.12, 0.12);
    a.x += (dx / d) * off;
    a.z += (dz / d) * off;
    b.x -= (dx / d) * off;
    b.z -= (dz / d) * off;
  }
  for (const c of s.crabs) keepOut(m, c, RULES.crab);
  for (const t of s.things) {
    const a = s.crabs[t.by[0] ?? -1];
    if (!a) continue;
    if (t.kind !== "beam") {
      t.x = a.x;
      t.z = a.z;
      t.angle = a.angle;
      continue;
    }
    const b = s.crabs[t.by[1] ?? -1];
    if (b) {
      t.angle = Math.atan2(b.z - a.z, b.x - a.x);
      t.x = (a.x + b.x) / 2;
      t.z = (a.z + b.z) / 2;
      if (Math.hypot(b.x - a.x, b.z - a.z) > RULES.beamLength * 1.7) release(s, t, t.by[1]!);
      continue;
    }
    // One crab drags it, and the far end follows.
    const farX = t.x + Math.cos(t.angle) * RULES.beamLength * 0.5;
    const farZ = t.z + Math.sin(t.angle) * RULES.beamLength * 0.5;
    t.angle = Math.atan2(farZ - a.z, farX - a.x);
    t.x = a.x + Math.cos(t.angle) * RULES.beamLength * 0.5;
    t.z = a.z + Math.sin(t.angle) * RULES.beamLength * 0.5;
  }
}

/** Wet circle around a burst pipe. */
export const puddle = (p: { age: number }): number => Math.min(RULES.puddleMax, 1.2 + p.age * RULES.puddleGrow);

function bump(s: State, emit: Emit): void {
  const { crabs } = s;
  const push = crabs.map(() => ({ x: 0, z: 0 }));
  const hit: [Crab, Crab][] = [];
  for (let i = 0; i < crabs.length; i++)
    for (let j = i + 1; j < crabs.length; j++) {
      const a = crabs[i]!;
      const b = crabs[j]!;
      let dx = b.x - a.x;
      let dz = b.z - a.z;
      let d = Math.hypot(dx, dz);
      if (d >= RULES.crab * 2) continue;
      if (d < 0.01) {
        dx = i % 2 ? 0.01 : -0.01;
        dz = 0.01;
        d = Math.hypot(dx, dz);
      }
      const half = (RULES.crab * 2 - d) / 2;
      push[i]!.x -= (dx / d) * half;
      push[i]!.z -= (dz / d) * half;
      push[j]!.x += (dx / d) * half;
      push[j]!.z += (dz / d) * half;
      if (a.dash > 0) hit.push([a, b]);
      if (b.dash > 0) hit.push([b, a]);
    }
  crabs.forEach((c, i) => {
    c.x += push[i]!.x;
    c.z += push[i]!.z;
  });
  for (const [a, b] of hit) {
    a.dash = 0;
    if (b.stun <= 0) knock(s, b, a.vx, a.vz, emit);
  }
}

/** Everything falls out of the claws. */
function knock(s: State, c: Crab, vx: number, vz: number, emit: Emit): void {
  const load = held(s, c);
  if (load) release(s, load, s.crabs.indexOf(c));
  c.stun = RULES.stunSeconds;
  c.vx = vx * 0.6;
  c.vz = vz * 0.6;
  emit({ type: "knock", seat: c.seat, x: c.x, z: c.z, power: 0.6, buzz: [c.seat] });
}

/** One crab lets go. */
function release(s: State, t: Thing, crab: number): void {
  const c = s.crabs[crab]!;
  c.hold = -1;
  if (t.by[0] === crab && t.kind === "beam") t.angle += Math.PI;
  t.by = t.by.filter((i) => i !== crab);
  if (t.by.length > 0) return;
  t.age = 0;
  t.vx = t.vz = 0;
  if (t.kind !== "beam") {
    t.x = c.x + Math.cos(c.angle) * 1.3;
    t.z = c.z + Math.sin(c.angle) * 1.3;
  }
  keepOut(mapOf(s), t, 0.5);
}

// ---- The A button --------------------------------------------------------------------------------------------

function newThing(s: State, kind: Kind, x: number, z: number, sign = -1): Thing {
  const t: Thing = {
    id: s.nextId++,
    kind,
    sign,
    x,
    z,
    vx: 0,
    vz: 0,
    angle: 0,
    age: 0,
    by: [],
    fly: null,
    goat: null,
  };
  s.things.push(t);
  return t;
}

const remove = (s: State, t: Thing): void => {
  for (const i of t.by) s.crabs[i]!.hold = -1;
  s.things = s.things.filter((o) => o !== t);
};

/** Smaller is better: near, and in front of the crab. */
function score(c: Readonly<Crab>, x: number, z: number, d: number): number {
  return d - 0.5 * Math.cos(angleTo(c.angle, Math.atan2(z - c.z, x - c.x)));
}

function rectScore(c: Readonly<Crab>, r: Rect): number {
  const x = clamp(c.x, r.x - r.w, r.x + r.w);
  const z = clamp(c.z, r.z - r.d, r.z + r.d);
  return score(c, x, z, gap(r, c.x, c.z));
}

export type Job = { kind: "hammer"; plot: Plot } | { kind: "saw" } | { kind: "pipe"; pipe: State["pipes"][0] };

/** The work that is in reach of this crab, and how well it is placed. */
export function jobFor(s: Readonly<State>, c: Readonly<Crab>): { job: Job; score: number } | null {
  let best: { job: Job; score: number } | null = null;
  const offer = (job: Job, value: number) => {
    if (!best || value < best.score) best = { job, score: value };
  };
  const m = mapOf(s);
  for (const plot of s.plots)
    if (ready(plot) && gap(rectOf(s, plot), c.x, c.z) < RULES.reach)
      offer({ kind: "hammer", plot }, rectScore(c, rectOf(s, plot)));
  if (s.saw.log && gap(m.saw, c.x, c.z) < RULES.reach) offer({ kind: "saw" }, rectScore(c, m.saw));
  for (const pipe of s.pipes) {
    const d = Math.hypot(pipe.x - c.x, pipe.z - c.z);
    if (d < RULES.pickReach) offer({ kind: "pipe", pipe }, score(c, pipe.x, pipe.z, d - 0.9));
  }
  return best;
}

function act(s: State, i: number, input: Input, emit: Emit): void {
  const c = s.crabs[i]!;
  for (const a of input.actions) {
    if (a.type !== "choice" || a.id !== "tell") continue;
    const p = s.plots[a.value];
    if (p && p.owner === c.seat && !p.told && (p.stage === STAGE.roof || p.stage === STAGE.door)) tell(s, p, emit);
  }
  if (input.pressedA) {
    c.press = RULES.buffer;
    c.tap = 0.2;
  }
  if (c.press <= 0 || c.stun > 0) return;
  c.press -= STEP;
  const load = held(s, c);
  if (load) {
    if (put(s, i, load, emit)) c.press = 0;
    else if (c.press <= 0) {
      release(s, load, i);
      emit({ type: "drop", seat: c.seat, x: c.x, z: c.z, text: load.kind });
    }
  } else if (grab(s, i, emit)) c.press = 0;
}

/** What the A button would do for a crab with empty claws. The picture marks it. */
export type Target =
  | { kind: "thing"; thing: Thing }
  | { kind: "stand"; stand: Stand }
  | { kind: "rubble"; plot: Plot }
  | { kind: "job"; job: Job };

export function target(s: Readonly<State>, c: Readonly<Crab>): Target | null {
  let best = Infinity;
  let found: Target | null = null;
  const offer = (value: number, what: Target) => {
    if (value >= best) return;
    best = value;
    found = what;
  };
  for (const t of s.things) {
    if (t.fly) continue;
    if (t.kind === "beam") {
      const reach = beamGap(t, c);
      if (t.by.length < 2 && reach < RULES.pickReach)
        offer(score(c, t.x, t.z, reach - 0.9), { kind: "thing", thing: t });
      continue;
    }
    if (t.by.length > 0) continue;
    const d = Math.hypot(t.x - c.x, t.z - c.z);
    // A goat never stands still, so it is easier to catch.
    if (d < RULES.pickReach + (t.goat ? 0.5 : 0))
      offer(score(c, t.x, t.z, d - 0.9) - (t.goat ? 0.6 : 0), { kind: "thing", thing: t });
  }
  for (const stand of mapOf(s).stands)
    if (gap(stand, c.x, c.z) < RULES.reach) offer(rectScore(c, stand), { kind: "stand", stand });
  for (const plot of s.plots)
    if (plot.stage === STAGE.rubble && gap(rectOf(s, plot), c.x, c.z) < RULES.reach)
      offer(rectScore(c, rectOf(s, plot)), { kind: "rubble", plot });
  const job = jobFor(s, c);
  return job && job.score <= best + 0.5 ? { kind: "job", job: job.job } : found;
}

function grab(s: State, i: number, emit: Emit): boolean {
  const c = s.crabs[i]!;
  const what = target(s, c);
  if (!what) return false;
  // Work goes on for as long as the button is down.
  if (what.kind === "job") return true;
  let t: Thing;
  if (what.kind === "stand") t = newThing(s, what.stand.gives, c.x, c.z, what.stand.sign);
  else if (what.kind === "rubble") {
    const { x, z } = rectOf(s, what.plot);
    what.plot.stage = STAGE.walls;
    emit({ type: "clear", x, z });
    t = newThing(s, "rock", c.x, c.z);
  } else {
    t = what.thing;
    if (t.kind === "beam" && t.by.length > 0) c.did.pair++;
    // The nearer end comes into the claws.
    else if (t.kind === "beam" && (t.x - c.x) * Math.cos(t.angle) + (t.z - c.z) * Math.sin(t.angle) < 0)
      t.angle += Math.PI;
  }
  t.by.push(i);
  t.vx = t.vz = 0;
  c.hold = t.id;
  c.tap = 0;
  c.idle = 0;
  if (t.goat) {
    t.goat.rest = 0;
    t.goat.eat = 0;
    c.did.goat++;
  }
  emit({ type: t.goat ? "goatgrab" : "grab", seat: c.seat, x: c.x, z: c.z, text: t.kind });
  return true;
}

export function beamGap(t: Readonly<Thing>, c: { x: number; z: number }): number {
  const ux = Math.cos(t.angle);
  const uz = Math.sin(t.angle);
  const along = clamp((c.x - t.x) * ux + (c.z - t.z) * uz, -RULES.beamLength / 2, RULES.beamLength / 2);
  return Math.hypot(c.x - t.x - ux * along, c.z - t.z - uz * along);
}

/** Puts a load where it belongs, if that is in reach. */
function put(s: State, i: number, t: Thing, emit: Emit): boolean {
  const c = s.crabs[i]!;
  const m = mapOf(s);
  let plot: Plot | null = null;
  let best = Infinity;
  for (const p of s.plots) {
    const r = rectOf(s, p);
    if (gap(r, c.x, c.z) >= RULES.reach + (t.kind === "beam" ? 0.6 : 0)) continue;
    if (!(t.kind === "bucket" ? p.fire >= 0 : wants(p, t.kind))) continue;
    const value = rectScore(c, r);
    if (value < best) {
      best = value;
      plot = p;
    }
  }
  if (plot) {
    if (t.kind === "bucket") {
      const { x, z } = rectOf(s, plot);
      remove(s, t);
      splash(s, x, z, i, emit);
      return true;
    }
    return deliver(s, plot, t, i, emit);
  }
  if (t.kind === "log" && !s.saw.log && gap(m.saw, c.x, c.z) < RULES.reach) {
    remove(s, t);
    loadSaw(s, c, emit);
    return true;
  }
  return false;
}

function loadSaw(s: State, c: Crab | undefined, emit: Emit): void {
  s.saw = { log: true, cut: 0 };
  if (c) {
    c.did.wood++;
    c.idle = 0;
  }
  const { x, z } = mapOf(s).saw;
  emit({ type: "place", x, z, text: "log", ...(c ? { seat: c.seat } : {}) });
}

/** True when the house took it. A wrong door stays with whoever brought it. */
function deliver(s: State, p: Plot, t: Thing, crab: number, emit: Emit): boolean {
  const { x, z } = rectOf(s, p);
  const c = s.crabs[crab];
  if (t.kind === "door" && t.sign !== p.sign) {
    emit({ type: "wrong", x, z, ...(c ? { seat: c.seat, buzz: [c.seat] } : {}) });
    return true;
  }
  const carriers = t.by.length > 0 ? [...t.by] : [crab];
  for (const i of carriers) {
    const who = s.crabs[i];
    if (!who) continue;
    who.did[t.kind === "beam" ? "wood" : (t.kind as Deed)]++;
    who.idle = 0;
  }
  remove(s, t);
  p.have++;
  emit({ type: "place", x, z, text: t.kind, ...(c ? { seat: c.seat } : {}) });
  if (p.stage === STAGE.door) finish(s, p, emit);
  return true;
}

function finish(s: State, p: Plot, emit: Emit): void {
  p.stage = STAGE.done;
  p.have = 0;
  p.work = 0;
  const { x, z } = rectOf(s, p);
  emit({ type: "house", x, z, power: 1, buzz: s.crabs.map((c) => c.seat) });
}

// ---- Throwing ------------------------------------------------------------------------------------------------

/** Where a throw would go now. The picture shows it as well. */
export function aim(s: Readonly<State>, c: Readonly<Crab>, kind: Kind): Omit<Flight, "t" | "time" | "thrower"> {
  const far = RULES.carry[kind].throw;
  const m = mapOf(s);
  let best = Infinity;
  let crab = -1;
  let plot = -1;
  let toX = c.x + Math.cos(c.angle) * far;
  let toZ = c.z + Math.sin(c.angle) * far;
  const offer = (x: number, z: number, set: () => void) => {
    const d = Math.hypot(x - c.x, z - c.z);
    const off = Math.abs(angleTo(c.angle, Math.atan2(z - c.z, x - c.x)));
    if (d > far + RULES.aimExtra || d < 2 || off > RULES.aimAngle) return;
    const value = off * 8 + d * 0.3;
    if (value >= best) return;
    best = value;
    toX = x;
    toZ = z;
    crab = plot = -1;
    set();
  };
  s.plots.forEach((p, i) => {
    const r = rectOf(s, p);
    if (kind === "bucket" ? p.fire >= 0 : wants(p, kind))
      offer(r.x, r.z, () => {
        plot = i;
      });
  });
  if (kind === "log" && !s.saw.log) offer(m.saw.x, m.saw.z, () => {});
  if (kind !== "goat" && kind !== "rock" && kind !== "bucket")
    s.crabs.forEach((o, i) => {
      if (o !== c && o.hold < 0 && o.stun <= 0)
        offer(o.x, o.z, () => {
          crab = i;
        });
    });
  return { fromX: c.x, fromZ: c.z, toX, toZ, crab, plot };
}

function toss(s: State, c: Crab, t: Thing, emit: Emit): void {
  const way = aim(s, c, t.kind);
  const i = s.crabs.indexOf(c);
  c.hold = -1;
  t.by = [];
  const d = Math.hypot(way.toX - c.x, way.toZ - c.z);
  t.fly = { ...way, t: 0, time: 0.18 + d / RULES.throwSpeed, thrower: i };
  t.age = 0;
  emit({ type: "throw", seat: c.seat, x: c.x, z: c.z, text: t.kind });
}

function land(s: State, t: Thing, emit: Emit): void {
  const f = t.fly as Flight;
  const m = mapOf(s);
  t.fly = null;
  t.age = 0;
  const thrower = s.crabs[f.thrower];
  if (t.kind === "bucket") {
    remove(s, t);
    splash(s, t.x, t.z, f.thrower, emit);
    return;
  }
  const friend = s.crabs[f.crab];
  if (friend && friend.hold < 0 && friend.stun <= 0 && Math.hypot(friend.x - t.x, friend.z - t.z) < RULES.catchReach) {
    t.by = [f.crab];
    friend.hold = t.id;
    friend.idle = 0;
    if (thrower) thrower.did.throw++;
    emit({ type: "catch", seat: friend.seat, x: t.x, z: t.z, buzz: [friend.seat] });
    return;
  }
  const plot = s.plots.find((p) => gap(rectOf(s, p), t.x, t.z) < 0.3 && wants(p, t.kind));
  if (plot) {
    if (thrower) thrower.did.throw++;
    const before = s.things.length;
    deliver(s, plot, t, f.thrower, emit);
    if (s.things.length < before) return;
  }
  if (t.kind === "log" && !s.saw.log && gap(m.saw, t.x, t.z) < 0.3) {
    remove(s, t);
    if (thrower) thrower.did.throw++;
    loadSaw(s, thrower, emit);
    return;
  }
  if (sink(s, t, emit)) return;
  if (t.kind === "tiles") {
    remove(s, t);
    if (thrower) thrower.did.lost++;
    emit({ type: "smash", x: t.x, z: t.z });
    return;
  }
  keepOut(m, t, t.goat ? 0.8 : 0.5);
  if (t.goat) {
    // It has had enough, and trots home.
    t.goat.leaving = nearestGate(m, t.x, t.z);
    t.goat.rest = 0.5;
  }
  emit({ type: "land", x: t.x, z: t.z, text: t.kind, power: t.kind === "rock" ? 0.8 : 0.3 });
}

/** True when it fell into the water. */
function sink(s: State, t: Thing, emit: Emit): boolean {
  if (!inWater(mapOf(s), t.x, t.z)) return false;
  emit({ type: "plunge", x: t.x, z: t.z, text: t.kind });
  remove(s, t);
  return true;
}

function splash(s: State, x: number, z: number, crab: number, emit: Emit): void {
  emit({ type: "splash", x, z });
  for (const p of s.plots) {
    if (p.fire < 0 || gap(rectOf(s, p), x, z) > RULES.splash) continue;
    p.fire = -1;
    const c = s.crabs[crab];
    if (c) {
      c.did.fire++;
      c.idle = 0;
    }
    emit({ type: "saved", x: rectOf(s, p).x, z: rectOf(s, p).z, ...(c ? { seat: c.seat } : {}) });
  }
}

// ---- Work ----------------------------------------------------------------------------------------------------

function labour(s: State, inputs: readonly Input[], emit: Emit): void {
  const crews = new Map<object, { job: Job; crabs: Crab[] }>();
  for (const c of s.crabs) {
    c.work = "";
    const on = (inputs[c.seat] as Input).a || c.tap > 0;
    if (!on || c.hold >= 0 || c.stun > 0 || c.press > 0) continue;
    const job = jobFor(s, c)?.job;
    if (!job) continue;
    c.work = job.kind;
    c.idle = 0;
    const key = job.kind === "hammer" ? job.plot : job.kind === "pipe" ? job.pipe : s.saw;
    const crew = crews.get(key);
    if (crew) crew.crabs.push(c);
    else crews.set(key, { job, crabs: [c] });
  }
  for (const { job, crabs } of crews.values()) {
    const force = STEP * (RULES.helpers[Math.min(3, crabs.length)] as number);
    if (job.kind === "saw") {
      s.saw.cut += force / RULES.sawWork;
      if (s.saw.cut < 1) continue;
      s.saw = { log: false, cut: 0 };
      const { sawOut } = mapOf(s);
      newThing(s, "beam", sawOut.x, sawOut.z);
      for (const c of crabs) c.did.wood++;
      emit({ type: "beam", x: sawOut.x, z: sawOut.z });
    } else if (job.kind === "pipe") {
      const { pipe } = job;
      pipe.fix += force / RULES.pipeWork;
      if (pipe.fix < 1) continue;
      s.pipes = s.pipes.filter((p) => p !== pipe);
      for (const c of crabs) c.did.pipe++;
      emit({ type: "fixed", x: pipe.x, z: pipe.z });
    } else {
      const p = job.plot;
      const time = [0, RULES.wallWork, RULES.frameWork, RULES.roofWork][p.stage] as number;
      p.work += force / time;
      for (const c of crabs) c.did.hammer += STEP;
      if (p.work < 1) continue;
      p.stage++;
      p.have = 0;
      p.work = 0;
      const { x, z } = rectOf(s, p);
      emit({ type: "stage", x, z, power: p.stage / 5 });
      // From now on the family's wish is on one phone.
      if (p.stage === STAGE.roof) emit({ type: "secret", x, z, seat: p.owner, power: 1, buzz: [p.owner] });
    }
  }
}

// ---- Things on the ground and in the air --------------------------------------------------------------------

const EDIBLE: readonly Kind[] = ["door", "log", "tiles", "beam"];

function moveThings(s: State, emit: Emit): void {
  const m = mapOf(s);
  for (const t of [...s.things]) {
    t.age += STEP;
    if (t.fly) {
      const f = t.fly;
      const friend = s.crabs[f.crab];
      if (friend) {
        // Bends a little after a friend who keeps walking.
        const most = 7 * STEP;
        f.toX += clamp(friend.x - f.toX, -most, most);
        f.toZ += clamp(friend.z - f.toZ, -most, most);
      }
      f.t = Math.min(1, f.t + STEP / f.time);
      t.x = f.fromX + (f.toX - f.fromX) * f.t;
      t.z = f.fromZ + (f.toZ - f.fromZ) * f.t;
      if (f.t >= 1) land(s, t, emit);
      continue;
    }
    if (t.goat) {
      goatStep(s, t, t.goat, emit);
      continue;
    }
    if (t.by.length > 0) continue;
    const g = s.gust;
    if (g && t.kind !== "stone" && t.kind !== "rock") {
      t.vx += g.x * RULES.gustLoose * STEP * (t.kind === "beam" ? 0.4 : 1);
      t.vz += g.z * RULES.gustLoose * STEP * (t.kind === "beam" ? 0.4 : 1);
    }
    if (!g && t.vx === 0 && t.vz === 0) {
      // Behind a house nobody could ever pick it up, so it slides out.
      const near = standNear(m, t.x, t.z);
      const d = Math.hypot(near.x - t.x, near.z - t.z);
      if (d > 1.2) {
        t.x += ((near.x - t.x) / d) * 3 * STEP;
        t.z += ((near.z - t.z) / d) * 3 * STEP;
      }
      continue;
    }
    const slow = 1 - damp(g ? 0.8 : 5, STEP);
    t.vx = Math.abs(t.vx) < 0.05 ? 0 : t.vx * slow;
    t.vz = Math.abs(t.vz) < 0.05 ? 0 : t.vz * slow;
    t.x += t.vx * STEP;
    t.z += t.vz * STEP;
    if (sink(s, t, emit)) continue;
    // The sea side is open for things, so only the houses and stands stop them.
    const z = t.z;
    keepOut(m, t, 0.5);
    if (z < FIELD.back + 0.5) t.z = z;
  }
  const loose = s.things.filter((t) => t.by.length === 0 && !t.goat && !t.fly);
  if (loose.length > RULES.looseMax)
    remove(
      s,
      loose.reduce((a, b) => (b.age > a.age ? b : a)),
    );
}

function nearestGate(m: BlockMap, x: number, z: number): number {
  const far = m.gates.map((g) => Math.hypot(g.x - x, g.z - z));
  return far.indexOf(Math.min(...far));
}

function goatStep(s: State, t: Thing, g: Goat, emit: Emit): void {
  const m = mapOf(s);
  const holder = s.crabs[t.by[0] ?? -1];
  if (holder) {
    g.rest += STEP;
    // It kicks itself free.
    if (g.rest > 5) {
      g.rest = 0.8;
      knock(s, holder, -Math.cos(holder.angle) * 8, -Math.sin(holder.angle) * 8, emit);
    }
    return;
  }
  g.stay -= STEP;
  if (g.stay < 0 && g.leaving < 0) g.leaving = nearestGate(m, t.x, t.z);
  if (g.rest > 0) {
    g.rest -= STEP;
    return;
  }
  let target: { x: number; z: number } | null = null;
  if (g.leaving >= 0) {
    target = m.gates[g.leaving]!;
    if (Math.hypot(target.x - t.x, target.z - t.z) < 1.2) {
      remove(s, t);
      return;
    }
  } else {
    let least = Infinity;
    for (const o of s.things) {
      if (o.fly || o.by.length > 0 || !EDIBLE.includes(o.kind)) continue;
      const d = Math.hypot(o.x - t.x, o.z - t.z);
      if (d >= least) continue;
      least = d;
      target = o;
      if (d > 1.3) continue;
      g.eat += STEP;
      t.angle = Math.atan2(o.z - t.z, o.x - t.x);
      if (g.eat > RULES.goatEats) {
        g.eat = 0;
        g.rest = RULES.goatRest;
        emit({ type: "eaten", x: o.x, z: o.z, text: o.kind });
        remove(s, o);
      }
      return;
    }
    g.eat = 0;
    for (const c of s.crabs) {
      if (c.hold < 0 || c.stun > 0) continue;
      const d = Math.hypot(c.x - t.x, c.z - t.z);
      if (d < 1.7) {
        emit({ type: "butt", x: t.x, z: t.z });
        knock(s, c, Math.cos(t.angle) * 12, Math.sin(t.angle) * 12, emit);
        g.rest = RULES.goatRest;
        return;
      }
      // Something to eat is worth a longer way than somebody to butt.
      if (d + 5 >= least) continue;
      least = d + 5;
      target = c;
    }
  }
  if (!target) return;
  const way = wayTo(m, t.x, t.z, { x: target.x, z: target.z });
  if (!way) return;
  t.angle += angleTo(t.angle, Math.atan2(way.z, way.x)) * damp(8, STEP);
  t.x += way.x * RULES.goatSpeed * STEP;
  t.z += way.z * RULES.goatSpeed * STEP;
  keepOut(m, t, 0.8);
}

// ---- What goes wrong ----------------------------------------------------------------------------------------

function hazards(s: State, emit: Emit): void {
  const m = mapOf(s);
  for (const h of s.hazards) {
    if (h.done) continue;
    const warn = h.kind === "gust" || h.kind === "bolt" ? RULES.warnSeconds : 0;
    if (!h.warned && s.now >= h.at - warn) {
      h.warned = true;
      if (h.kind === "bolt") {
        // Lightning looks for wood, also in a house that is finished.
        const wood = s.plots.map((p, i) => ({ p, i })).filter(({ p }) => p.stage >= STAGE.roof && p.fire < 0);
        h.a = wood.length > 0 ? wood[randInt(s.rng, wood.length)]!.i : -1;
        h.done = h.a < 0;
      }
      if (warn > 0 && !h.done) {
        const p = h.kind === "bolt" ? s.plots[h.a] : undefined;
        const r = p && rectOf(s, p);
        emit({ type: "warn", text: h.kind, ...(r ? { x: r.x, z: r.z } : {}) });
      }
    }
    if (h.done || s.now < h.at) continue;
    h.done = true;
    if (h.kind === "gust") {
      const size = Math.hypot(h.a, 1);
      // From the mountain out to the sea.
      s.gust = { x: h.a / size, z: -1 / size, left: RULES.gustSeconds, lifted: false };
      emit({ type: "gust" });
    } else if (h.kind === "goat") {
      const at = m.gates[h.a]!;
      const t = newThing(s, "goat", at.x, at.z);
      t.goat = { rest: 0.6, eat: 0, stay: RULES.goatStays, leaving: -1 };
      t.angle = at.x < 0 ? 0 : Math.PI;
      emit({ type: "goat", x: at.x, z: at.z });
    } else if (h.kind === "pipe") {
      const at = m.pipes[h.a]!;
      if (s.pipes.some((p) => p.x === at.x && p.z === at.z)) continue;
      s.pipes.push({ ...at, age: 0, fix: 0 });
      emit({ type: "burst", x: at.x, z: at.z });
    } else {
      const p = s.plots[h.a]!;
      const { x, z } = rectOf(s, p);
      p.fire = RULES.burnEvery;
      p.burns = 0;
      emit({ type: "bolt", x, z, power: 1 });
    }
  }
  for (const p of s.pipes) p.age += STEP;
  const g = s.gust;
  if (!g) return;
  g.left -= STEP;
  if (!g.lifted && g.left < RULES.gustSeconds * 0.6) {
    g.lifted = true;
    for (const p of s.plots) {
      if (p.stage !== STAGE.roof || p.have === 0) continue;
      p.have--;
      p.work = 0;
      const { x, z } = rectOf(s, p);
      emit({ type: "lift", x, z });
    }
  }
  if (g.left <= 0) s.gust = null;
}

function fires(s: State, emit: Emit): void {
  for (const p of s.plots) {
    if (p.fire < 0) continue;
    p.fire -= STEP;
    if (p.fire > 0) continue;
    const { x, z } = rectOf(s, p);
    p.work = 0;
    if (p.have > 0) p.have--;
    else if (p.stage > STAGE.frame) {
      p.stage--;
      p.have = p.stage === STAGE.door ? 0 : (needs(p)?.count ?? 1) - 1;
    }
    p.burns++;
    p.fire = p.burns >= RULES.burnsAtMost ? -1 : RULES.burnEvery;
    emit({ type: "burnt", x, z });
  }
}

// ---- The end ------------------------------------------------------------------------------------------------

/** What the team reached. Null while the match runs. */
export function outcome(s: Readonly<State>): Outcome | null {
  if (s.phase !== "over") return null;
  const stars = ([3, 2, 1] as const).find((n) => s.homes >= goal(s, n)) ?? 0;
  return { won: stars > 0, stars, id: (["beach", "street", "village", "everyone"] as const)[stars] };
}

/** Points for helping. They order the awards, and nobody wins with them. */
const help = (c: Readonly<Crab>): number =>
  Math.round(
    c.did.stone * 2 +
      c.did.wood * 3 +
      c.did.tiles * 2 +
      c.did.door * 3 +
      c.did.hammer +
      c.did.throw +
      c.did.fire * 4 +
      c.did.pipe * 3 +
      c.did.goat * 2 +
      c.did.pair,
  );

export function result(s: Readonly<State>): Result | null {
  if (s.phase !== "over") return null;
  const by = (seat: number) => s.crabs.find((c) => c.seat === seat)!.did;
  const awards = giveAwards(
    s.crabs.map((c) => c.seat),
    [
      { id: "stone", value: (n) => by(n).stone },
      { id: "wood", value: (n) => by(n).wood },
      { id: "tiles", value: (n) => by(n).tiles },
      { id: "door", value: (n) => by(n).door },
      { id: "hammer", value: (n) => by(n).hammer },
      { id: "throw", value: (n) => by(n).throw },
      { id: "fire", value: (n) => by(n).fire },
      { id: "pipe", value: (n) => by(n).pipe },
      { id: "goat", value: (n) => by(n).goat },
      { id: "pair", value: (n) => by(n).pair },
      { id: "lost", value: (n) => by(n).lost * 0.8 },
    ],
    "sunshine",
  );
  return rank(
    s.crabs.map((c) => ({
      seat: c.seat,
      score: help(c),
      tiebreak: mix(s.rng.s, c.seat),
      award: awards.get(c.seat) as string,
    })),
  );
}
