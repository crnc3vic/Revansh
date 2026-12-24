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
  rank,
  STEP,
  shuffle,
} from "@gamerr/kit";
import { LAGOONS, type Lagoon, RULES } from "./rules.ts";

/** One piece of a trail. Pieces with neighbouring numbers in one trail are joined. */
export interface Light {
  n: number;
  x: number;
  z: number;
  /** Direction of travel of the boat that laid it. */
  angle: number;
  /** Seat whose colour it has now. */
  owner: number;
  /** Round clock when it was laid. Claiming it does not make it last longer. */
  born: number;
  /** Round clock from which it can hurt. */
  solidFrom: number;
}

export interface Boat {
  seat: number;
  x: number;
  z: number;
  /** Heading. 0 is right on the screen, and it grows clockwise as seen from above. */
  angle: number;
  speed: number;
  /** What the player asks for, and how far the boat has followed. -1 is left. */
  helm: number;
  steer: number;
  /** False once it has sunk. The player rides on as a ghost. */
  afloat: boolean;
  /** 0 to 1. Fuel for a burst. From `shieldNeeds` up it also saves the boat from one touch of light. */
  glow: number;
  /** Seconds left in which light cannot hurt, after a shield broke. */
  safe: number;
  bursting: boolean;
  scraping: boolean;
  /** Seconds until another bump is heard. */
  bumped: number;
  /** Round clock when it sank, or 0 while afloat. */
  sankAt: number;
  /** Seconds spent beside a rival's light, up to `claimSeconds`. */
  beside: number;
  claiming: boolean;
  trail: Light[];
  laid: number;
  score: number;
  /** Points of this round. */
  gained: number;
  stats: {
    saves: number;
    snags: number;
    haunts: number;
    claimed: number;
    afloat: number;
    burst: number;
    scraped: number;
  };
}

export interface State {
  seats: number[];
  length: MatchSetup["length"];
  rng: Rng;
  /** Index into LAGOONS for each round. */
  order: number[];
  round: number;
  phase: "ready" | "ride" | "end" | "table" | "over";
  /** Seconds left in every phase but `ride`. */
  wait: number;
  /** Seconds since the start of the round. */
  clock: number;
  steps: number;
  /** Seat that leads alone, or null. */
  crown: number | null;
  /** Deciders played so far, and who takes part in the current one. */
  deciders: number;
  finalists: number[] | null;
  champion: number | null;
  boats: Boat[];
}

export const rounds = (s: Readonly<State>) => (s.length === "quick" ? RULES.roundsQuick : RULES.rounds);
export const lagoonOf = (s: Readonly<State>): Lagoon => LAGOONS[s.order[s.round % s.order.length] as number] as Lagoon;
export const isLastRound = (s: Readonly<State>) => s.round === rounds(s) - 1;
const pays = (s: Readonly<State>) => (s.finalists ? 0 : isLastRound(s) ? RULES.lastRoundPays : 1);

const mistIn = (s: Readonly<State>) => (s.finalists ? RULES.deciderMistUntil : RULES.mistUntil);
/** Near the end light can no longer be claimed. Otherwise a crowd would keep saving itself. */
export const isLastLight = (s: Readonly<State>) => s.clock >= mistIn(s);

/** Share of the lagoon that is free of mist. */
export function openWater(s: Readonly<State>): number {
  const from = s.finalists ? RULES.deciderFrom : 1;
  const start = s.finalists ? RULES.deciderMistFrom : RULES.mistFrom;
  const end = mistIn(s);
  const t = clamp((s.clock - start) / (end - start), 0, 1);
  const last = clamp((s.clock - end) / RULES.mistLastSeconds, 0, 1);
  return from + (RULES.mistLeaves - from) * t + (RULES.mistEnds - RULES.mistLeaves) * last;
}

/** The lagoon is a rounded box. Below 1 is inside, for a box of the given share of its size. */
export function reach(x: number, z: number, share: number, margin = 0): number {
  const a = Math.abs(x) / (RULES.halfWidth * share - margin);
  const b = Math.abs(z) / (RULES.halfDepth * share - margin);
  return Math.cbrt(a * a * a + b * b * b);
}

export const isSolid = (s: Readonly<State>, light: Readonly<Light>) =>
  s.clock >= light.solidFrom && s.clock < light.born + RULES.lightSeconds;

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const seats = setup.seats.map((s) => s.id);
  const state: State = {
    seats,
    length: setup.length,
    rng,
    order: shuffle(
      rng,
      LAGOONS.map((_, i) => i),
    ),
    round: 0,
    phase: "ready",
    wait: 0,
    clock: 0,
    steps: 0,
    crown: null,
    deciders: 0,
    finalists: null,
    champion: null,
    boats: seats.map(
      (seat): Boat => ({
        seat,
        x: 0,
        z: 0,
        angle: 0,
        speed: 0,
        helm: 0,
        steer: 0,
        afloat: true,
        glow: 0,
        safe: 0,
        bursting: false,
        scraping: false,
        bumped: 0,
        sankAt: 0,
        beside: 0,
        claiming: false,
        trail: [],
        laid: 0,
        score: 0,
        gained: 0,
        stats: { saves: 0, snags: 0, haunts: 0, claimed: 0, afloat: 0, burst: 0, scraped: 0 },
      }),
    ),
  };
  lineUp(state);
  return state;
}

/** Puts the boats in a ring around the middle, in an order drawn by lot. */
function lineUp(state: State): void {
  const { rng, finalists } = state;
  state.phase = "ready";
  state.wait = state.round === 0 ? 1.4 : RULES.readySeconds;
  state.clock = 0;
  state.steps = 0;
  const best = Math.max(...state.boats.map((b) => b.score));
  const leaders = state.boats.filter((b) => b.score === best);
  state.crown = best > 0 && leaders.length === 1 && !finalists ? (leaders[0] as Boat).seat : null;
  const share = openWater(state);
  const turn = rand(rng) * Math.PI * 2;
  const way = rand(rng) < 0.5 ? 1 : -1;
  const place = (list: Boat[], radius: number) =>
    shuffle(rng, list).forEach((boat, i) => {
      const a = turn + (i / list.length) * Math.PI * 2;
      // The same share of the way to the shore in every direction.
      const far = radius / reach(Math.cos(a), Math.sin(a), 1);
      boat.x = Math.cos(a) * far;
      boat.z = Math.sin(a) * far;
      for (const rock of lagoonOf(state).rocks) pushOut(boat, rock.x, rock.z, rock.r + 3);
      // Everyone starts across the ring, so nobody faces a wall or a rival's nose.
      boat.angle = Math.atan2(boat.z, boat.x) + (Math.PI / 2) * way;
    });
  for (const boat of state.boats) {
    boat.afloat = finalists === null || finalists.includes(boat.seat);
    boat.speed = boat.helm = boat.steer = boat.beside = boat.laid = boat.gained = boat.safe = 0;
    boat.bumped = boat.sankAt = 0;
    boat.glow = RULES.glowStart;
    boat.bursting = boat.scraping = boat.claiming = false;
    boat.trail = [];
  }
  place(
    state.boats.filter((b) => b.afloat),
    0.68 * share,
  );
  place(
    state.boats.filter((b) => !b.afloat),
    0.9,
  );
}

function pushOut(boat: Boat, x: number, z: number, r: number): void {
  const d = Math.hypot(boat.x - x, boat.z - z);
  if (d >= r) return;
  const [nx, nz] = d > 0.001 ? [(boat.x - x) / d, (boat.z - z) / d] : [1, 0];
  boat.x = x + nx * r;
  boat.z = z + nz * r;
}

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  switch (state.phase) {
    case "over":
      return;
    case "ready":
      state.wait -= STEP;
      // Boats already turn on the spot, so everyone finds their own before it starts.
      for (const boat of state.boats) turn(boat, inputs[boat.seat] ?? NO_INPUT, 1);
      if (state.wait > 0) return;
      state.phase = "ride";
      emit({ type: "go" });
      return;
    case "ride":
      ride(state, inputs, emit);
      return;
    case "end":
      state.wait -= STEP;
      for (const boat of state.boats) sail(state, boat, inputs[boat.seat] ?? NO_INPUT, RULES.endPace);
      if (state.wait > 0) return;
      state.phase = "table";
      state.wait = RULES.tableSeconds;
      emit({ type: "table" });
      return;
    case "table":
      state.wait -= STEP;
      if (state.wait <= 0) next(state, emit);
  }
}

function next(state: State, emit: Emit): void {
  if (state.round + 1 < rounds(state)) {
    state.round++;
    lineUp(state);
    emit({ type: "round" });
    return;
  }
  const best = Math.max(...state.boats.map((b) => b.score));
  // After a decider without a winner, only those who lasted longest ride again.
  const lasted = (b: Boat) => (b.afloat ? Number.MAX_VALUE : b.sankAt);
  const last = state.boats.filter((b) => (state.finalists ? state.finalists.includes(b.seat) : b.score === best));
  const longest = Math.max(...last.map(lasted));
  const level = last.filter((b) => !state.finalists || lasted(b) === longest).map((b) => b.seat);
  if (level.length === 1) state.champion = level[0] as number;
  if (state.champion === null && state.deciders === RULES.deciders)
    // Only when nobody could be separated in three deciders, which takes phones that nobody touches.
    state.champion = shuffle(state.rng, level)[0] as number;
  if (state.champion !== null) {
    state.phase = "over";
    return;
  }
  state.deciders++;
  state.round++;
  state.finalists = level;
  lineUp(state);
  emit({ type: "decider" });
}

function turn(boat: Boat, input: Input, pace: number): void {
  boat.helm = input.x;
  boat.steer += (boat.helm - boat.steer) * damp(18, STEP);
  boat.angle += boat.steer * RULES.turn * pace * STEP;
}

/** Moves one boat. It reads nothing about the others, so the order does not matter. */
function sail(state: State, boat: Boat, input: Input, pace: number): void {
  turn(boat, input, pace);
  const wants = input.a && boat.glow > 0 && (boat.bursting || boat.glow >= RULES.burstNeeds);
  boat.bursting = wants;
  if (wants) boat.glow = Math.max(0, boat.glow - (STEP * pace) / RULES.burstSeconds);
  const cruise = boat.afloat ? RULES.speed : RULES.ghostSpeed;
  const top = boat.bursting ? RULES.burstSpeed : boat.scraping ? RULES.scrapeSpeed : cruise;
  boat.speed += (top - boat.speed) * damp(RULES.acceleration, STEP);
  boat.x += Math.cos(boat.angle) * boat.speed * pace * STEP;
  boat.z += Math.sin(boat.angle) * boat.speed * pace * STEP;
  boat.scraping = false;
  const share = boat.afloat ? openWater(state) : 1;
  const out = reach(boat.x, boat.z, share, RULES.boatRadius);
  if (out > 1) {
    boat.x /= out;
    boat.z /= out;
    const a = RULES.halfWidth * share - RULES.boatRadius;
    const b = RULES.halfDepth * share - RULES.boatRadius;
    slide(boat, -(boat.x * Math.abs(boat.x)) / a ** 3, -(boat.z * Math.abs(boat.z)) / b ** 3);
  }
  if (!boat.afloat) return;
  for (const rock of lagoonOf(state).rocks) {
    const dx = boat.x - rock.x;
    const dz = boat.z - rock.z;
    if (Math.hypot(dx, dz) >= rock.r + RULES.boatRadius) continue;
    pushOut(boat, rock.x, rock.z, rock.r + RULES.boatRadius);
    slide(boat, dx, dz);
  }
}

/** Turns a boat along a wall. `nx, nz` points away from the wall. */
function slide(boat: Boat, nx: number, nz: number): void {
  boat.scraping = true;
  const away = angleTo(Math.atan2(nz, nx), boat.angle);
  const along = Math.PI / 2 - 0.12;
  if (Math.abs(away) <= along) return;
  const goal = Math.atan2(nz, nx) + (away < 0 ? -along : along);
  const left = angleTo(boat.angle, goal);
  boat.angle += Math.sign(left) * Math.min(Math.abs(left), RULES.shoreTurn * STEP);
}

function ride(state: State, inputs: readonly Input[], emit: Emit): void {
  state.clock += STEP;
  state.steps++;
  const { boats } = state;
  for (const boat of boats) {
    const before = boat.bursting;
    const scraped = boat.scraping;
    sail(state, boat, inputs[boat.seat] ?? NO_INPUT, 1);
    boat.safe = Math.max(0, boat.safe - STEP);
    boat.bumped = Math.max(0, boat.bumped - STEP);
    if (boat.afloat) boat.stats.afloat += STEP;
    if (boat.bursting) boat.stats.burst += STEP;
    if (boat.scraping) boat.stats.scraped += STEP;
    if (boat.bursting && !before) emit({ type: "burst", seat: boat.seat, x: boat.x, z: boat.z, buzz: [boat.seat] });
    if (boat.scraping && !scraped && boat.afloat) emit({ type: "scrape", seat: boat.seat, x: boat.x, z: boat.z });
  }

  bump(state, emit);

  // Everyone reads the same light and positions. Only then does anything change.
  const hit = findHits(state);
  const sunk = new Map([...hit].filter(([boat]) => boat.glow < RULES.shieldNeeds));
  claim(state, emit);
  if (isLastLight(state) && state.clock - STEP < mistIn(state)) emit({ type: "last-light" });
  if (state.steps % RULES.layEvery === 0) {
    // Mist puts light out.
    const open = openWater(state);
    for (const boat of boats) {
      if (boat.trail.length > 0)
        boat.trail = boat.trail.filter(
          (l) => state.clock < l.born + RULES.lightSeconds + RULES.fadeSeconds && reach(l.x, l.z, open) < 1.04,
        );
      if (!boat.afloat || sunk.has(boat)) continue;
      boat.trail.push({
        n: boat.laid++,
        x: boat.x,
        z: boat.z,
        angle: boat.angle,
        owner: boat.seat,
        born: state.clock,
        solidFrom: state.clock,
      });
    }
  }
  for (const boat of hit.keys()) {
    if (sunk.has(boat)) continue;
    boat.glow = 0;
    boat.safe = RULES.safeSeconds;
    boat.stats.saves++;
    emit({ type: "shield", seat: boat.seat, x: boat.x, z: boat.z, buzz: [boat.seat] });
  }
  if (sunk.size > 0) sink(state, sunk, emit);
  if (boats.filter((b) => b.afloat).length <= 1 || state.clock >= RULES.roundLimitSeconds) endRound(state, emit);
}

/** Boats that touch a rival's light in this step, each with the owner of the light. */
function findHits(state: State): Map<Boat, Boat> {
  const hits = new Map<Boat, Boat>();
  const { boats } = state;
  for (const boat of boats) {
    if (!boat.afloat || boat.safe > 0) continue;
    let nearest: number = RULES.hitRadius;
    let owner = -1;
    for (const other of boats) {
      for (const light of other.trail) {
        if (light.owner === boat.seat) continue;
        const dx = light.x - boat.x;
        const dz = light.z - boat.z;
        if (dx > nearest || dx < -nearest || dz > nearest || dz < -nearest) continue;
        const d = Math.hypot(dx, dz);
        if (d >= nearest || !isSolid(state, light)) continue;
        nearest = d;
        owner = light.owner;
      }
    }
    if (owner >= 0) hits.set(boat, boats.find((b) => b.seat === owner) as Boat);
  }
  return hits;
}

/** Boats that touch bounce apart and lose speed. Only light sinks a boat. */
function bump(state: State, emit: Emit): void {
  const { boats } = state;
  const moves = boats.map(() => ({ x: 0, z: 0 }));
  for (let i = 0; i < boats.length; i++) {
    for (let j = i + 1; j < boats.length; j++) {
      const a = boats[i] as Boat;
      const b = boats[j] as Boat;
      if (!a.afloat || !b.afloat) continue;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const d = Math.hypot(dx, dz);
      if (d >= RULES.bumpRadius) continue;
      const nx = d > 0.001 ? dx / d : 1;
      const nz = d > 0.001 ? dz / d : 0;
      const push = (RULES.bumpRadius - d) / 2;
      for (const [k, sign] of [
        [i, -1],
        [j, 1],
      ] as const) {
        const move = moves[k] as { x: number; z: number };
        move.x += nx * push * sign;
        move.z += nz * push * sign;
        const boat = boats[k] as Boat;
        // Turn away from the other boat.
        boat.angle += clamp(angleTo(boat.angle, Math.atan2(nz * sign, nx * sign)), -1, 1) * RULES.bumpTurn;
        boat.speed *= RULES.bumpKeeps;
      }
      const heard = a.bumped > 0 && b.bumped > 0;
      a.bumped = b.bumped = RULES.bumpQuiet;
      if (!heard) emit({ type: "bump", x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, power: 0.5, buzz: [a.seat, b.seat] });
    }
  }
  boats.forEach((boat, i) => {
    boat.x += (moves[i] as { x: number }).x;
    boat.z += (moves[i] as { z: number }).z;
  });
}

/** Turns rivals' light into the colour of whoever rides beside it. The nearest boat gets it. */
function claim(state: State, emit: Emit): void {
  const takes: { light: Light; boat: Boat }[] = [];
  const near = new Set<Boat>();
  for (const { trail } of isLastLight(state) ? [] : state.boats) {
    for (const light of trail) {
      let nearest: number = RULES.claimReach;
      let taker: Boat | null = null;
      for (const boat of state.boats) {
        if (boat.seat === light.owner) continue;
        const dx = light.x - boat.x;
        const dz = light.z - boat.z;
        if (dx > nearest || dx < -nearest || dz > nearest || dz < -nearest) continue;
        const d = Math.hypot(dx, dz);
        if (d >= nearest || Math.abs(Math.cos(light.angle - boat.angle)) < RULES.claimAlong) continue;
        if (!isSolid(state, light)) continue;
        nearest = d;
        taker = boat;
      }
      if (!taker) continue;
      near.add(taker);
      takes.push({ light, boat: taker });
    }
  }
  for (const boat of state.boats) {
    const was = boat.claiming;
    // Pieces of light come and go within a few steps, so leaving counts half.
    boat.beside = clamp(boat.beside + (near.has(boat) ? STEP : -STEP / 2), 0, RULES.claimSeconds);
    boat.claiming = boat.beside >= RULES.claimSeconds || (was && boat.beside > 0);
    if (boat.claiming && !was) emit({ type: "claim", seat: boat.seat, x: boat.x, z: boat.z, buzz: [boat.seat] });
  }
  for (const { light, boat } of takes) {
    if (!boat.claiming) continue;
    light.owner = boat.seat;
    light.solidFrom = state.clock + RULES.settleSeconds;
    boat.glow = Math.min(1, boat.glow + RULES.glowPerLight);
    boat.stats.claimed++;
  }
}

function sink(state: State, sunk: Map<Boat, Boat>, emit: Emit): void {
  const worth = pays(state);
  const pay = (boat: Boat, points: number) => {
    boat.score += points * worth;
    boat.gained += points * worth;
  };
  for (const boat of sunk.keys()) {
    boat.afloat = false;
    boat.sankAt = state.clock;
    boat.bursting = false;
  }
  for (const [boat, owner] of sunk) {
    for (const other of state.boats) if (other.afloat) pay(other, RULES.outlive);
    const bounty = boat.seat === state.crown ? RULES.crownBounty : 0;
    pay(owner, RULES.snag + bounty);
    owner.stats.snags++;
    if (!owner.afloat) owner.stats.haunts++;
    emit({
      type: "sink",
      seat: boat.seat,
      x: boat.x,
      z: boat.z,
      power: boat.seat === state.crown ? 1 : 0.6,
      buzz: [boat.seat],
    });
    emit({
      type: "snag",
      seat: owner.seat,
      x: boat.x,
      z: boat.z,
      text: worth > 0 ? `+${(RULES.snag + bounty) * worth}` : "",
      buzz: [owner.seat],
    });
  }
}

function endRound(state: State, emit: Emit): void {
  const left = state.boats.filter((b) => b.afloat);
  if (state.finalists && left.length === 1) state.champion = (left[0] as Boat).seat;
  state.phase = "end";
  state.wait = RULES.endSeconds;
  emit({ type: "end", ...(left.length === 1 ? { seat: (left[0] as Boat).seat } : {}) });
}

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over") return null;
  const of = (seat: number) => (state.boats.find((b) => b.seat === seat) as Boat).stats;
  const awards = giveAwards(
    state.seats,
    [
      { id: "bestTrap", value: (s) => of(s).snags - of(s).haunts },
      { id: "lightThief", value: (s) => of(s).claimed },
      { id: "scariestGhost", value: (s) => of(s).haunts },
      { id: "unsinkable", value: (s) => of(s).afloat },
      { id: "fullSteam", value: (s) => of(s).burst },
      { id: "nineLives", value: (s) => of(s).saves },
      { id: "shoreHugger", value: (s) => of(s).scraped },
    ],
    "calmCaptain",
  );
  return rank(
    // Below the winner, whoever set more traps comes first, and then whoever stayed afloat longer.
    state.boats.map((b) => ({
      seat: b.seat,
      score: b.score,
      tiebreak: (b.seat === state.champion ? 1e6 : 0) + b.stats.snags * 1000 + b.stats.afloat,
      award: awards.get(b.seat) as string,
    })),
  );
}
