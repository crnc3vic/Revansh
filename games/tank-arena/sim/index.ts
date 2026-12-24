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
  rand,
  randInt,
  rank,
  STEP,
  shuffle,
  TAU,
} from "@gamerr/kit";
import { type Cube, cast, type Hit, inside, pushOut, type Things } from "./geometry.ts";
import { KINDS, type Kind, RULES } from "./rules.ts";
import { CELL, HALF_X, HALF_Z, LIGHTS, YARDS, type Yard } from "./yards.ts";

export interface Tank {
  seat: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** Heading. 0 is right on the screen, and it grows clockwise as seen from above. */
  hull: number;
  gun: number;
  /** On the ground, hanging from the crane, or out of the decider. */
  status: "on" | "crane" | "out";
  /** Seconds until the crane lets go. */
  back: number;
  /** Seconds in which nothing can hurt it. Ends once a shell is loaded. */
  safe: number;
  aiming: boolean;
  aimFor: number;
  /** Seconds left in which a release still fires. */
  wants: number;
  ammo: number;
  /** 0 to 1, progress of the next shell. */
  reload: number;
  special: Kind | null;
  /** What the next crates hold, in this player's own order. */
  bag: Kind[];
  score: number;
  shots: number;
  stats: { hits: number; banks: number; own: number; lost: number; clashes: number; crates: number; crowns: number };
}

export interface Shell {
  id: number;
  seat: number;
  /** Shells of one splitter share this and do not destroy each other. */
  shot: number;
  x: number;
  z: number;
  dx: number;
  dz: number;
  age: number;
  bounces: number;
  kind: Kind | null;
  /** For a drill: still whole, inside a wall, or used up. */
  drill: "ready" | "in" | "no";
}

export interface Crate {
  id: number;
  x: number;
  z: number;
  /** Seconds until it is on the ground. */
  fall: number;
}

export interface State {
  length: MatchSetup["length"];
  rng: Rng;
  /** Index into YARDS for each round. */
  order: number[];
  round: number;
  phase: "intro" | "fight" | "table" | "over";
  /** Seconds left in the phase. In the decider: seconds since its start. */
  clock: number;
  /** Seats that play the decider, or null before it. */
  finalists: number[] | null;
  winner: number | null;
  tanks: Tank[];
  shells: Shell[];
  cubes: Cube[];
  crates: Crate[];
  nextCrate: number;
  nextId: number;
  /** Order for the places that are level in everything else. */
  lots: number[];
  /** Different in every match, so that no seat's bot has the same habits each time. */
  salt: number;
}

export const rounds = (s: Readonly<State>) => (s.length === "quick" ? 1 : RULES.rounds);
export const yardOf = (s: Readonly<State>): Yard =>
  s.finalists ? LIGHTS : (YARDS[s.order[s.round % s.order.length] as number] as Yard);
export const isRush = (s: Readonly<State>) => s.phase === "fight" && !s.finalists && s.clock <= RULES.rushSeconds;
export const things = (s: Readonly<State>): Things => ({ blocks: yardOf(s).blocks, cubes: s.cubes });

/** Radius of the light in the decider. */
export const light = (s: Readonly<State>) =>
  s.phase === "fight"
    ? RULES.lightRadius * clamp(1 - (s.clock - RULES.deciderHold) / (RULES.deciderSeconds - RULES.deciderHold), 0, 1)
    : RULES.lightRadius;

/** The player who leads alone, or null. */
export function crown(s: Readonly<State>): number | null {
  let best: Tank | null = null;
  let level = false;
  for (const t of s.tanks) {
    if (!best || t.score > best.score) {
      best = t;
      level = false;
    } else if (t.score === best.score) level = true;
  }
  return best && best.score > 0 && !level && !s.finalists ? best.seat : null;
}

export function bounceLimit(s: Readonly<State>, kind: Kind | null): number {
  if (kind === "superball") return RULES.superBounces;
  return isRush(s) ? RULES.rushBounces : RULES.bounces;
}

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const seats = setup.seats.map((s) => s.id);
  const order = shuffle(
    rng,
    YARDS.map((_, i) => i),
  );
  const state: State = {
    length: setup.length,
    rng,
    order,
    round: 0,
    phase: "intro",
    clock: 0,
    finalists: null,
    winner: null,
    tanks: seats.map(
      (seat): Tank => ({
        seat,
        x: 0,
        z: 0,
        vx: 0,
        vz: 0,
        hull: 0,
        gun: 0,
        status: "on",
        back: 0,
        safe: 0,
        aiming: false,
        aimFor: 0,
        wants: 0,
        ammo: RULES.ammo,
        reload: 0,
        special: null,
        bag: [],
        score: 0,
        shots: 0,
        stats: { hits: 0, banks: 0, own: 0, lost: 0, clashes: 0, crates: 0, crowns: 0 },
      }),
    ),
    shells: [],
    cubes: [],
    crates: [],
    nextCrate: 0,
    nextId: 1,
    lots: shuffle(rng, seats),
    salt: randInt(rng, 2 ** 31),
  };
  lineUp(state);
  return state;
}

function lineUp(state: State): void {
  const { rng, finalists } = state;
  state.phase = "intro";
  state.clock = finalists ? RULES.deciderIntro : state.round === 0 ? RULES.firstIntroSeconds : RULES.introSeconds;
  state.shells = [];
  state.cubes = [];
  state.crates = [];
  state.nextCrate = RULES.crateFirst;
  const playing = state.tanks.filter((t) => !finalists || finalists.includes(t.seat));
  const turn = rand(rng) * TAU;
  const places = finalists
    ? finalists.map((_, i) => {
        const a = turn + (i / finalists.length) * TAU;
        return { x: Math.cos(a) * 7, z: Math.sin(a) * 7 };
      })
    : spread(yardOf(state).starts, playing.length, rng);
  shuffle(rng, places).forEach((place, i) => {
    settle(playing[i] as Tank, place.x, place.z);
    (playing[i] as Tank).status = "on";
  });
  for (const t of state.tanks) if (!playing.includes(t)) t.status = "out";
}

/** Picks start places that lie well apart: each opposite the one before. */
function spread(starts: Yard["starts"], count: number, rng: Rng): Yard["starts"] {
  const left = shuffle(rng, starts);
  const taken = [left.pop() as { x: number; z: number }];
  while (taken.length < count) {
    const room = (p: { x: number; z: number }) => Math.min(...taken.map((q) => Math.hypot(p.x - q.x, p.z - q.z)));
    left.sort((a, b) => room(a) - room(b));
    taken.push(left.pop() as { x: number; z: number });
  }
  return taken;
}

function settle(tank: Tank, x: number, z: number): void {
  tank.x = x;
  tank.z = z;
  tank.hull = tank.gun = Math.atan2(-z, -x);
  tank.vx = tank.vz = tank.back = tank.safe = tank.aimFor = tank.wants = tank.reload = 0;
  tank.aiming = false;
  tank.special = null;
  tank.ammo = RULES.ammo;
}

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  if (state.phase === "over") return;
  if (state.phase === "intro") {
    state.clock -= STEP;
    if (state.clock > 0) return;
    state.phase = "fight";
    state.clock = state.finalists ? 0 : state.length === "quick" ? RULES.quickSeconds : RULES.roundSeconds;
    emit({ type: "go" });
    return;
  }
  if (state.phase === "table") {
    state.clock -= STEP;
    if (state.clock > 0) return;
    if (state.round + 1 >= rounds(state)) {
      state.phase = "over";
      return;
    }
    state.round++;
    lineUp(state);
    emit({ type: "round" });
    return;
  }

  const rushed = isRush(state);
  state.clock += state.finalists ? STEP : -STEP;
  if (!rushed && isRush(state)) emit({ type: "rush" });
  const world = things(state);
  for (const tank of state.tanks) {
    const input = inputs[tank.seat] ?? NO_INPUT;
    if (tank.status === "crane") swing(state, world, tank, input, emit);
    else if (tank.status === "on") drive(state, tank, input, emit);
  }
  separate(state, world);
  fly(state, world, emit);
  clash(state, emit);
  const hits = strike(state, emit);
  if (state.finalists) {
    closeLight(state, hits, emit);
    return;
  }
  crates(state, world, emit);
  if (state.clock <= 0) endRound(state, emit);
}

/** A tank on the crane. Its player steers the hook. */
function swing(state: State, world: Things, tank: Tank, input: Input, emit: Emit): void {
  const tilt = Math.min(1, Math.hypot(input.x, input.y));
  if (tilt > RULES.deadZone) {
    tank.x = clamp(tank.x + input.x * RULES.craneSpeed * STEP, -HALF_X + 1.5, HALF_X - 1.5);
    tank.z = clamp(tank.z - input.y * RULES.craneSpeed * STEP, -HALF_Z + 1.5, HALF_Z - 1.5);
  }
  tank.back -= STEP;
  if (tank.back > 0) return;
  const place = freePlace(state, world, tank);
  settle(tank, place.x, place.z);
  tank.status = "on";
  tank.safe = RULES.safeSeconds;
  // The gun is empty at first, so landing beside someone is no free shot.
  tank.ammo = 0;
  emit({ type: "land", seat: tank.seat, x: tank.x, z: tank.z, buzz: [tank.seat] });
}

/** The nearest place to the hook that is free. */
function freePlace(state: State, world: Things, tank: Tank): { x: number; z: number } {
  for (let ring = 0; ring < 40; ring++) {
    const count = ring === 0 ? 1 : 6 + ring * 3;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU;
      const x = tank.x + Math.cos(a) * ring * 0.6;
      const z = tank.z + Math.sin(a) * ring * 0.6;
      const r = RULES.tankRadius;
      if (Math.abs(x) > HALF_X - r || Math.abs(z) > HALF_Z - r || inside(world, x, z, r)) continue;
      const near = state.tanks.some((t) => t !== tank && t.status === "on" && Math.hypot(t.x - x, t.z - z) < r * 2);
      if (!near) return { x, z };
    }
  }
  return { x: tank.x, z: tank.z };
}

function drive(state: State, tank: Tank, input: Input, emit: Emit): void {
  tank.safe = Math.max(0, tank.safe - STEP);
  if (tank.ammo < RULES.ammo) {
    tank.reload += STEP / (RULES.reloadSeconds * (isRush(state) ? RULES.rushReload : 1));
    if (tank.reload >= 1) {
      tank.ammo++;
      tank.reload = 0;
      emit({ type: "loaded", seat: tank.seat, x: tank.x, z: tank.z });
    }
  }
  // Nobody can shoot and be safe at the same time.
  if (tank.ammo > 0) tank.safe = 0;

  const tilt = Math.min(1, Math.hypot(input.x, input.y));
  const wanted = tilt > RULES.deadZone ? Math.atan2(-input.y, input.x) : null;
  let speed = 0;
  if (input.a) {
    if (!tank.aiming) tank.aimFor = 0;
    tank.aiming = true;
    tank.aimFor += STEP;
    if (wanted !== null) {
      const turn = angleTo(tank.gun, wanted);
      const rate = Math.min(RULES.gunTurn, Math.abs(turn) * RULES.gunEase);
      tank.gun += Math.sign(turn) * Math.min(Math.abs(turn), rate * STEP);
    }
  } else {
    if (tank.aiming) tank.wants = RULES.fireBuffer;
    tank.aiming = false;
    if (wanted !== null) {
      const turn = angleTo(tank.hull, wanted);
      tank.hull += turn * damp(RULES.turn, STEP);
      speed = RULES.topSpeed * tilt * Math.max(0, Math.cos(turn));
    }
  }
  if (tank.wants > 0) {
    if (tank.ammo > 0) fire(state, tank, emit);
    else {
      tank.wants -= STEP;
      if (tank.wants <= 0) emit({ type: "empty", seat: tank.seat, x: tank.x, z: tank.z });
    }
  } else if (!tank.aiming) tank.gun += angleTo(tank.gun, tank.hull) * damp(14, STEP);

  const pull = damp(RULES.grip, STEP);
  tank.vx += (Math.cos(tank.hull) * speed - tank.vx) * pull;
  tank.vz += (Math.sin(tank.hull) * speed - tank.vz) * pull;
  tank.x += tank.vx * STEP;
  tank.z += tank.vz * STEP;
}

function fire(state: State, tank: Tank, emit: Emit): void {
  const kind = tank.special;
  tank.wants = 0;
  tank.ammo--;
  tank.shots++;
  tank.special = null;
  const id = state.nextId++;
  // It starts in the middle of the tank, so a gun that touches a wall cannot shoot through it.
  state.shells.push({
    id,
    seat: tank.seat,
    shot: id,
    x: tank.x,
    z: tank.z,
    dx: Math.cos(tank.gun),
    dz: Math.sin(tank.gun),
    age: 0,
    bounces: 0,
    kind,
    drill: kind === "drill" ? "ready" : "no",
  });
  emit({
    type: "fire",
    seat: tank.seat,
    x: tank.x + Math.cos(tank.gun) * 2,
    z: tank.z + Math.sin(tank.gun) * 2,
    power: kind ? 1 : 0.5,
    ...(kind ? { text: kind } : {}),
    buzz: [tank.seat],
  });
}

/** Keeps tanks out of walls and out of each other. */
function separate(state: State, world: Things): void {
  const { tanks } = state;
  const reach = RULES.tankRadius * 2;
  for (let round = 0; round < 2; round++) {
    for (let i = 0; i < tanks.length; i++) {
      const a = tanks[i] as Tank;
      if (a.status !== "on") continue;
      for (let j = i + 1; j < tanks.length; j++) {
        const b = tanks[j] as Tank;
        if (b.status !== "on") continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const distance = Math.hypot(dx, dz);
        if (distance >= reach) continue;
        const push = (reach - distance) / 2;
        const nx = distance > 0.001 ? dx / distance : 1;
        const nz = distance > 0.001 ? dz / distance : 0;
        a.x -= nx * push;
        a.z -= nz * push;
        b.x += nx * push;
        b.z += nz * push;
      }
    }
    for (const t of tanks) if (t.status === "on") pushOut(world, t, RULES.tankRadius);
  }
}

const hit: Hit = { distance: 0, nx: 0, nz: 0, cube: -1, fence: false };

function fly(state: State, world: Things, emit: Emit): void {
  const extra: Shell[] = [];
  const r = RULES.shellRadius;
  state.shells = state.shells.filter((s) => {
    s.age += STEP;
    let left = RULES.shellSpeed * (s.kind === "superball" ? RULES.superSpeed : 1) * STEP;
    // Three surfaces in one step happen only in a tight corner.
    for (let i = 0; i < 3 && left > 0; i++) {
      if (s.drill === "in" && !inside(world, s.x, s.z, r)) s.drill = "no";
      const met = cast(world, s.x, s.z, s.dx, s.dz, r, left, hit, s.drill === "in");
      s.x += s.dx * hit.distance;
      s.z += s.dz * hit.distance;
      left -= hit.distance;
      if (!met) break;
      if (s.drill === "ready" && !hit.fence) {
        s.drill = "in";
        // A small step, so that it counts as inside from now on.
        s.x += s.dx * 0.01;
        s.z += s.dz * 0.01;
        emit({ type: "drill", seat: s.seat, x: s.x, z: s.z });
        continue;
      }
      if (hit.cube >= 0) dent(state, hit.cube, emit);
      if (s.bounces >= bounceLimit(state, s.kind)) {
        emit({ type: "fizzle", seat: s.seat, x: s.x, z: s.z });
        return false;
      }
      const into = s.dx * hit.nx + s.dz * hit.nz;
      s.dx -= 2 * into * hit.nx;
      s.dz -= 2 * into * hit.nz;
      s.bounces++;
      emit({ type: "bounce", seat: s.seat, x: s.x, z: s.z, power: Math.min(1, s.bounces / 4) });
      if (s.kind === "splitter" && s.bounces === 1) {
        s.kind = null;
        for (const side of [-1, 1]) {
          const a = Math.atan2(s.dz, s.dx) + side * RULES.splitAngle;
          let dx = Math.cos(a);
          let dz = Math.sin(a);
          // A part that would fly into the wall leaves close along it instead.
          const out = dx * hit.nx + dz * hit.nz;
          if (out < 0.05) {
            dx += (0.05 - out) * hit.nx;
            dz += (0.05 - out) * hit.nz;
            const length = Math.hypot(dx, dz);
            dx /= length;
            dz /= length;
          }
          extra.push({ ...s, id: state.nextId++, dx, dz });
        }
        emit({ type: "split", seat: s.seat, x: s.x, z: s.z });
      }
    }
    return s.age < RULES.shellSeconds;
  });
  state.shells.push(...extra);
  if (state.cubes.some((c) => c.hits <= 0)) state.cubes = state.cubes.filter((c) => c.hits > 0);
}

function dent(state: State, index: number, emit: Emit): void {
  const cube = state.cubes[index] as Cube;
  cube.hits--;
  emit({ type: cube.hits > 0 ? "dent" : "crumble", x: cube.x, z: cube.z, seat: cube.seat });
}

function clash(state: State, emit: Emit): void {
  const gone = new Set<Shell>();
  const { shells } = state;
  for (let i = 0; i < shells.length; i++) {
    for (let j = i + 1; j < shells.length; j++) {
      const a = shells[i] as Shell;
      const b = shells[j] as Shell;
      if (a.seat === b.seat || Math.hypot(a.x - b.x, a.z - b.z) > RULES.clashDistance) continue;
      gone.add(a).add(b);
      for (const s of [a, b]) tankOf(state, s.seat).stats.clashes++;
      emit({ type: "clash", x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });
    }
  }
  if (gone.size > 0) state.shells = shells.filter((s) => !gone.has(s));
}

const tankOf = (state: State, seat: number) => state.tanks.find((t) => t.seat === seat) as Tank;

/** Finds every hit first and applies them together, so two tanks can wreck each other. */
function strike(state: State, emit: Emit): Tank[] {
  const reach = RULES.hitRadius + RULES.shellRadius;
  const found = new Map<Tank, { shell: Shell; distance: number }>();
  const spent = new Set<Shell>();
  for (const shell of state.shells) {
    let nearest: Tank | null = null;
    let best: number = reach;
    for (const t of state.tanks) {
      if (t.status !== "on" || (t.seat === shell.seat && shell.age < RULES.ownGrace)) continue;
      const distance = Math.hypot(t.x - shell.x, t.z - shell.z);
      if (distance >= best) continue;
      best = distance;
      nearest = t;
    }
    if (!nearest) continue;
    spent.add(shell);
    if (nearest.safe > 0) {
      emit({ type: "shield", seat: nearest.seat, x: shell.x, z: shell.z });
      continue;
    }
    const before = found.get(nearest);
    if (!before || best < before.distance) found.set(nearest, { shell, distance: best });
  }
  if (spent.size === 0) return [];
  state.shells = state.shells.filter((s) => !spent.has(s));
  const leader = crown(state);
  for (const [victim, { shell }] of found) {
    const by = tankOf(state, shell.seat);
    const banked = shell.bounces > 0;
    let points = 0;
    if (by === victim) {
      by.stats.own++;
      if (!state.finalists) points = -Math.min(by.score, RULES.ownPenalty);
    } else {
      by.stats.hits++;
      if (banked) by.stats.banks++;
      if (victim.seat === leader) by.stats.crowns++;
      if (!state.finalists)
        points = (banked ? RULES.bankPoints : RULES.directPoints) + (victim.seat === leader ? RULES.crownPoints : 0);
    }
    by.score += points;
    victim.stats.lost++;
    emit({
      type: "wreck",
      seat: victim.seat,
      x: victim.x,
      z: victim.z,
      power: banked ? 1 : 0.6,
      buzz: [victim.seat, by.seat],
    });
    if (points !== 0)
      emit({
        type: "points",
        seat: by.seat,
        x: victim.x,
        z: victim.z,
        power: banked ? 1 : 0.5,
        text: points > 0 ? `+${points}` : String(points),
      });
  }
  const victims = [...found.keys()];
  for (const victim of victims) {
    victim.status = state.finalists ? "out" : "crane";
    crush(state, victim);
  }
  // Only now does everyone know who is still on the ground.
  if (!state.finalists) for (const victim of victims) hang(state, victim);
  return victims;
}

/** The wreck becomes a cube of scrap on the nearest square. */
function crush(state: State, tank: Tank): void {
  const x = (Math.floor((tank.x + HALF_X) / CELL) + 0.5) * CELL - HALF_X;
  const z = (Math.floor((tank.z + HALF_Z) / CELL) + 0.5) * CELL - HALF_Z;
  if (inside(things(state), x, z, -0.1)) return;
  // No cube where it would wedge a neighbour against a wall.
  const reach = CELL / 2 + RULES.tankRadius;
  if (state.tanks.some((t) => t.status === "on" && Math.abs(t.x - x) < reach && Math.abs(t.z - z) < reach)) return;
  state.cubes.push({ id: state.nextId++, x, z, seat: tank.seat, hits: RULES.cubeHits });
  if (state.cubes.length > RULES.cubes) state.cubes.shift();
}

/** The crane starts over the free place that is furthest from every tank on the ground. */
function hang(state: State, tank: Tank): void {
  const { open } = yardOf(state);
  const place = roomiest(state, open);
  settle(tank, place.x, place.z);
  tank.back = RULES.craneSeconds;
}

function roomiest(state: State, places: Yard["open"]): { x: number; z: number } {
  let best = places[0] as { x: number; z: number };
  let most = -1;
  for (const p of places) {
    if (inside({ blocks: [], cubes: state.cubes }, p.x, p.z, RULES.tankRadius)) continue;
    let room = 99;
    for (const t of state.tanks) if (t.status !== "out") room = Math.min(room, Math.hypot(t.x - p.x, t.z - p.z));
    for (const c of state.crates) room = Math.min(room, 4 + Math.hypot(c.x - p.x, c.z - p.z));
    // The draw decides between places that are equally good.
    room += rand(state.rng) * 3;
    if (room > most) {
      most = room;
      best = p;
    }
  }
  return best;
}

function crates(state: State, world: Things, emit: Emit): void {
  state.nextCrate -= STEP;
  if (state.nextCrate <= 0) {
    state.nextCrate = RULES.crateEvery;
    if (state.crates.length < RULES.crates) {
      const { x, z } = roomiest(state, yardOf(state).open);
      state.crates.push({ id: state.nextId++, x, z, fall: RULES.crateFall });
      emit({ type: "crate", x, z });
    }
  }
  if (state.crates.length === 0) return;
  state.crates = state.crates.filter((crate) => {
    if (crate.fall > 0) {
      crate.fall -= STEP;
      return true;
    }
    let taker: Tank | null = null;
    let best: number = RULES.crateReach;
    for (const t of state.tanks) {
      if (t.status !== "on" || t.special) continue;
      const distance = Math.hypot(t.x - crate.x, t.z - crate.z);
      if (distance >= best) continue;
      best = distance;
      taker = t;
    }
    // A cube can land on a crate.
    if (!taker) return !inside({ blocks: [], cubes: world.cubes }, crate.x, crate.z, 0);
    if (taker.bag.length === 0) taker.bag = shuffle(state.rng, KINDS);
    taker.special = taker.bag.pop() as Kind;
    taker.stats.crates++;
    taker.ammo = Math.max(1, taker.ammo);
    emit({ type: "take", seat: taker.seat, x: crate.x, z: crate.z, buzz: [taker.seat] });
    return false;
  });
}

function endRound(state: State, emit: Emit): void {
  state.shells = [];
  for (const t of state.tanks) t.aiming = false;
  const last = state.round + 1 >= rounds(state);
  if (last) {
    const best = Math.max(...state.tanks.map((t) => t.score));
    const level = state.tanks.filter((t) => t.score === best).map((t) => t.seat);
    if (level.length > 1) {
      state.finalists = level;
      lineUp(state);
      emit({ type: "decider" });
      return;
    }
    state.winner = level[0] as number;
  }
  state.phase = "table";
  state.clock = last ? 2 : RULES.tableSeconds;
  emit({ type: "table", ...(state.winner === null ? {} : { seat: state.winner }) });
}

/** The decider: whoever is outside the light is out. The last one in wins. */
function closeLight(state: State, wrecked: Tank[], emit: Emit): void {
  const r = light(state);
  const left = state.tanks.filter((t) => t.status === "on");
  const dark = left.filter((t) => Math.hypot(t.x, t.z) >= r);
  for (const t of dark) {
    t.status = "out";
    emit({ type: "dark", seat: t.seat, x: t.x, z: t.z, buzz: [t.seat] });
  }
  const still = left.filter((t) => t.status === "on");
  if (still.length > 1) return;
  // If the last ones go together, the one nearest to the middle wins, and then the draw.
  const last = still[0] ?? [...wrecked, ...dark].sort(nearer(state))[0];
  if (!last) return;
  state.winner = last.seat;
  state.phase = "table";
  state.clock = 2;
  state.shells = [];
  emit({ type: "table", seat: last.seat });
}

const nearer = (state: State) => (a: Tank, b: Tank) =>
  Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z) || state.lots.indexOf(a.seat) - state.lots.indexOf(b.seat);

/** Order of the table: points, then hits, then the draw. */
const tiebreak = (state: Readonly<State>, t: Tank) =>
  (t.seat === state.winner ? 1e6 : 0) + t.stats.hits * 10 - state.lots.indexOf(t.seat);

export const standing = (state: Readonly<State>): Tank[] =>
  [...state.tanks].sort((a, b) => b.score - a.score || tiebreak(state, b) - tiebreak(state, a));

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over") return null;
  const of = (seat: number) => (state.tanks.find((t) => t.seat === seat) as Tank).stats;
  const awards = giveAwards(
    state.tanks.map((t) => t.seat),
    [
      { id: "bankManager", value: (s) => of(s).banks },
      { id: "straightShooter", value: (s) => of(s).hits - of(s).banks },
      { id: "crownThief", value: (s) => of(s).crowns },
      { id: "ownWorstEnemy", value: (s) => of(s).own },
      { id: "shellStopper", value: (s) => of(s).clashes },
      { id: "crateCollector", value: (s) => of(s).crates },
      { id: "bestScrapSupplier", value: (s) => of(s).lost },
    ],
    "keptThePaintClean",
  );
  return rank(
    state.tanks.map((t) => ({
      seat: t.seat,
      score: t.score,
      tiebreak: tiebreak(state, t),
      award: awards.get(t.seat) as string,
    })),
  );
}
