import {
  angleTo,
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
  rank,
  STEP,
  shuffle,
} from "@gamerr/kit";
import {
  CRACKED,
  GONE,
  NEXT,
  PLANS,
  planFloor,
  SPOTS,
  type Spot,
  sizeFor,
  standFloor,
  standRadius,
  startSpots,
  tileAt,
  WHOLE,
} from "./floor.ts";
import { RULES } from "./rules.ts";

/** Where a player is. "hop" is the jump onto the floor. */
export type Mode = "dry" | "fall" | "wet" | "hop";

export interface Player {
  seat: number;
  mode: Mode;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Where the hippo looks, in radians. */
  dir: number;
  /** 0 to 1 while charging, otherwise -1. */
  charge: number;
  /** Seconds left of a press that came a little early. */
  tap: number;
  /** Seconds until the next charge can start. */
  rest: number;
  /** Seconds left in which this player's hits count as shoves. */
  dash: number;
  stun: number;
  /** Seconds that the middle has been over water. */
  over: number;
  /** Seconds left in the current fall, swim or hop. */
  timer: number;
  /** Seconds left in which nobody can touch this player. */
  safe: number;
  hop: { x: number; y: number; toX: number; toY: number; time: number };
  hitBy: number;
  hitFor: number;
  score: number;
  stands: number;
  shoves: number;
  falls: number;
  broke: number;
  crowns: number;
  leaps: number;
}

export type Phase = "ready" | "open" | "gather" | "last" | "won" | "table" | "end";

export interface State {
  rng: Rng;
  quick: boolean;
  phase: Phase;
  /** Seconds left in this phase. */
  clock: number;
  round: number;
  /** Index in PLANS for each round. */
  order: number[];
  players: Player[];
  /** Condition of each place in the grid. */
  tiles: number[];
  /** Seconds until a tile falls, or 0 when it holds. */
  shaking: number[];
  /** Goes up with every new floor. */
  floor: number;
  floorSize: number;
  /** Tiles in the order in which the last stand takes them. */
  crumble: number[];
  /** Seats that play the last stand. */
  stand: number[];
  /** Winner of the last stand just played, or -1. */
  lastDry: number;
  /** True while tied players settle the match. */
  decider: boolean;
  champion: number;
  freeze: number;
  freezeRest: number;
}

export const rounds = (state: Readonly<State>): number => (state.quick ? 1 : RULES.rounds);

/** Seat of the only player with the most points, or -1. */
export function crown(state: Readonly<State>): number {
  let best = 0;
  let seat = -1;
  for (const p of state.players) {
    if (p.score > best) {
      best = p.score;
      seat = p.seat;
    } else if (p.score === best) seat = -1;
  }
  return seat;
}

export const isPlaying = (state: Readonly<State>): boolean => state.phase === "open" || state.phase === "last";

/** How much of the pool the TV shows: smaller floors are seen from nearer. The view uses it for its camera. */
export function pictureSize(state: Readonly<State>): number {
  const last = state.phase === "gather" || state.phase === "last" || state.phase === "won";
  return last
    ? clamp(standRadius(state.stand.length) / 11 + 0.04, 0.72, 0.9)
    : 0.05 + sizeFor(state.players.length) * 0.88;
}

/** Swimmers stay where the TV shows them. */
function keepInPicture(state: Readonly<State>, p: Player): void {
  const size = pictureSize(state);
  const x = size * 21.9 - 0.6;
  const y = size * 13.3 - 1.6;
  p.x = clamp(p.x, -x, x);
  p.y = clamp(p.y, -y, y);
}

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const state: State = {
    rng,
    quick: setup.length === "quick",
    phase: "ready",
    clock: 0,
    round: -1,
    order: shuffle(
      rng,
      PLANS.map((_, i) => i),
    ),
    players: setup.seats.map(({ id }) => ({
      seat: id,
      mode: "dry",
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      dir: 0,
      charge: -1,
      tap: 0,
      rest: 0,
      dash: 0,
      stun: 0,
      over: 0,
      timer: 0,
      safe: 0,
      hop: { x: 0, y: 0, toX: 0, toY: 0, time: 1 },
      hitBy: -1,
      hitFor: 0,
      score: 0,
      stands: 0,
      shoves: 0,
      falls: 0,
      broke: 0,
      crowns: 0,
      leaps: 0,
    })),
    tiles: [],
    shaking: [],
    floor: 0,
    floorSize: 0,
    crumble: [],
    stand: [],
    lastDry: -1,
    decider: false,
    champion: -1,
    freeze: 0,
    freezeRest: 0,
  };
  nextRound(state);
  return state;
}

function lay(state: State, tiles: number[]): void {
  state.tiles = tiles;
  state.shaking = tiles.map(() => 0);
  state.floor++;
  state.floorSize = tiles.filter((t) => t !== GONE).length;
}

/** Start places, dealt out by lot. */
const deal = (state: State, count: number): Spot[] =>
  shuffle(state.rng, startSpots(state.tiles, count, rand(state.rng) * Math.PI * 2));

function settle(p: Player): void {
  p.vx = p.vy = p.tap = p.rest = p.dash = p.stun = p.over = p.timer = p.safe = p.hitFor = 0;
  p.charge = p.hitBy = -1;
}

function nextRound(state: State): void {
  state.round++;
  state.phase = "ready";
  state.clock = RULES.readyTime;
  state.lastDry = -1;
  lay(state, planFloor(PLANS[state.order[state.round] as number] as (typeof PLANS)[0], sizeFor(state.players.length)));
  const spots = deal(state, state.players.length);
  state.players.forEach((p, i) => {
    settle(p);
    p.mode = "dry";
    Object.assign(p, spots[i]);
    p.dir = Math.atan2(-p.y, -p.x);
  });
}

/** Brings `stand` onto a fresh round floor. Everyone else is in the water. */
function gather(state: State, stand: number[], emit: Emit): void {
  state.phase = "gather";
  state.clock = RULES.gatherTime;
  state.stand = stand;
  state.lastDry = -1;
  lay(state, standFloor(stand.length));
  const loose = SPOTS.map((s, i) => ({ i, d: Math.hypot(s.x, s.y) + rand(state.rng) * 1.3 }));
  state.crumble = loose
    .filter(({ i }) => state.tiles[i] !== GONE)
    .sort((a, b) => b.d - a.d)
    .map(({ i }) => i);
  const spots = deal(state, stand.length);
  let k = 0;
  for (const p of state.players) {
    const from = { x: p.x, y: p.y };
    settle(p);
    const spot = stand.includes(p.seat) ? (spots[k++] as Spot) : null;
    if (spot) startHop(p, from, spot, RULES.gatherTime * 0.6);
    else {
      p.mode = "wet";
      // Nobody watches from under the floor.
      const a = Math.atan2(p.y, p.x || 1);
      const out = Math.max(Math.hypot(p.x, p.y), 11);
      p.x = Math.cos(a) * out;
      p.y = Math.sin(a) * out;
      keepInPicture(state, p);
    }
  }
  emit({ type: "gather", buzz: stand });
}

function startHop(p: Player, from: Spot, to: Spot, time: number): void {
  p.mode = "hop";
  p.hop = { x: from.x, y: from.y, toX: to.x, toY: to.y, time };
  p.timer = time;
  p.vx = p.vy = 0;
}

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  // A press during a freeze must not be lost.
  for (const p of state.players) {
    const { pressedA } = inputs[p.seat] ?? NO_INPUT;
    p.tap = pressedA ? RULES.buffer : Math.max(0, p.tap - STEP);
  }
  if (state.freeze > 0) {
    state.freeze = Math.max(0, state.freeze - STEP);
    for (const p of state.players) if (p.tap > 0) p.tap = RULES.buffer;
    return;
  }
  state.freezeRest = Math.max(0, state.freezeRest - STEP);
  state.clock = Math.max(0, state.clock - STEP);
  if (state.phase === "table" || state.phase === "end") {
    if (state.phase === "table" && state.clock === 0) {
      nextRound(state);
      emit({ type: "round" });
    }
    return;
  }

  for (const p of state.players) move(state, p, inputs[p.seat] ?? NO_INPUT, emit);
  collide(state, emit);
  wearFloor(state, emit);
  const before = state.players.filter((p) => p.mode === "dry");
  // Taken before anyone scores, so that two who fall in the same step are worth the same.
  const leader = crown(state);
  for (const p of state.players) water(state, p, leader, emit);

  switch (state.phase) {
    case "ready":
      if (state.clock > 0) return;
      state.phase = "open";
      state.clock = state.quick ? RULES.openSecondsQuick : RULES.openSeconds;
      emit({ type: "go" });
      return;
    case "open": {
      const left = state.tiles.reduce((sum, t) => sum + (t === GONE ? 0 : 1), 0);
      if (state.clock > 0 && left >= state.floorSize * RULES.leastFloor) return;
      gather(
        state,
        state.players.map((p) => p.seat),
        emit,
      );
      return;
    }
    case "gather":
      if (state.clock > 0) return;
      state.phase = "last";
      state.clock = RULES.crumbleTime;
      emit({ type: "go" });
      return;
    case "last":
      finishStand(state, before, emit);
      return;
    case "won":
      if (state.clock === 0) afterStand(state, emit);
  }
}

function move(state: State, p: Player, input: Input, emit: Emit): void {
  p.rest = Math.max(0, p.rest - STEP);
  p.dash = Math.max(0, p.dash - STEP);
  p.stun = Math.max(0, p.stun - STEP);
  p.safe = Math.max(0, p.safe - STEP);
  p.hitFor = Math.max(0, p.hitFor - STEP);
  if (p.hitFor === 0) p.hitBy = -1;
  let { x, y } = input;
  const push = Math.hypot(x, y);
  if (push > 1) {
    x /= push;
    y /= push;
  }
  const active = isPlaying(state) || state.phase === "won";
  if (p.mode === "hop") {
    p.timer = Math.max(0, p.timer - STEP);
    const t = 1 - p.timer / p.hop.time;
    p.x = lerp(p.hop.x, p.hop.toX, t);
    p.y = lerp(p.hop.y, p.hop.toY, t);
    if (p.timer > 0) return;
    p.mode = "dry";
    p.over = 0;
    p.safe = state.phase === "open" ? RULES.safeTime : 0;
    emit({ type: "land", seat: p.seat, x: p.x, y: p.y });
    return;
  }
  if (p.mode === "fall") {
    p.x += p.vx * STEP;
    p.y += p.vy * STEP;
    p.vx *= 0.94;
    p.vy *= 0.94;
    keepInPicture(state, p);
    return;
  }
  if (push > 0.2) p.dir += angleTo(p.dir, Math.atan2(y, x)) * damp(16, STEP);
  if (p.mode === "wet") {
    const grip = damp(RULES.swimGrip, STEP);
    p.vx += (x * RULES.swim - p.vx) * grip;
    p.vy += (y * RULES.swim - p.vy) * grip;
    p.x += p.vx * STEP;
    p.y += p.vy * STEP;
    keepInPicture(state, p);
    return;
  }
  // The winner of a stand has nothing left to prove, and must not slide in while the TV cheers.
  if (!active || p.seat === state.lastDry) return;

  if (p.charge >= 0) {
    p.charge = Math.min(1, p.charge + STEP / RULES.chargeTime);
    if (!input.a) {
      // The stick aims. Without it the hippo goes where it looks.
      const a = push > 0.25 ? Math.atan2(y, x) : p.dir;
      const speed = lerp(RULES.tapSpeed, RULES.fullSpeed, p.charge);
      p.dir = a;
      p.vx = Math.cos(a) * speed;
      p.vy = Math.sin(a) * speed;
      p.dash = RULES.dashTime;
      p.rest = RULES.rest;
      p.stun = 0;
      emit({ type: "launch", seat: p.seat, x: p.x, y: p.y, power: p.charge });
      p.charge = -1;
    }
  } else if (p.rest === 0 && (input.a || p.tap > 0)) {
    p.charge = 0;
    p.tap = 0;
    p.safe = 0;
  }
  const walk = RULES.walk * (p.stun > 0 ? RULES.stunWalk : p.charge >= 0 ? RULES.chargeWalk : 1);
  const grip = damp(p.dash > 0 ? RULES.dashGrip : p.stun > 0 ? RULES.stunGrip : RULES.grip, STEP);
  p.vx += (x * walk - p.vx) * grip;
  p.vy += (y * walk - p.vy) * grip;
  const from = { x: p.x, y: p.y };
  p.x += p.vx * STEP;
  p.y += p.vy * STEP;
  keepOn(state, p, from);
}

/** Nobody walks off the floor, only along its edge. A launch and a hit still carry over it. */
function keepOn(state: Readonly<State>, p: Player, from: Spot): void {
  if (p.dash > 0 || p.stun > 0 || Math.hypot(p.vx, p.vy) > RULES.edgeSpeed) return;
  if (isFloor(state, p.x, p.y) || !isFloor(state, from.x, from.y)) return;
  if (isFloor(state, p.x, from.y)) {
    p.y = from.y;
    p.vy = 0;
  } else if (isFloor(state, from.x, p.y)) {
    p.x = from.x;
    p.vx = 0;
  } else {
    p.x = from.x;
    p.y = from.y;
    p.vx = p.vy = 0;
  }
}

/** Works out every hit from the same moment, then applies them together, so that no seat goes first. */
function collide(state: State, emit: Emit): void {
  const { players } = state;
  const change = players.map(() => ({ x: 0, y: 0, vx: 0, vy: 0, stun: 0, by: -1, hard: 0 }));
  const hits: { x: number; y: number; power: number; by: Player[] }[] = [];
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i] as Player;
      const b = players[j] as Player;
      if (a.mode !== b.mode || (a.mode !== "dry" && a.mode !== "wet") || a.safe > 0 || b.safe > 0) continue;
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      let d = Math.hypot(dx, dy);
      if (d >= RULES.radius * 2) continue;
      if (d < 0.001) {
        const turn = rand(state.rng) * Math.PI * 2;
        dx = Math.cos(turn);
        dy = Math.sin(turn);
        d = 1;
      }
      const nx = dx / d;
      const ny = dy / d;
      const ca = change[i] as (typeof change)[0];
      const cb = change[j] as (typeof change)[0];
      const apart = (RULES.radius * 2 - Math.hypot(b.x - a.x, b.y - a.y)) / 2;
      ca.x -= nx * apart;
      ca.y -= ny * apart;
      cb.x += nx * apart;
      cb.y += ny * apart;
      const towardsB = a.vx * nx + a.vy * ny;
      const towardsA = -(b.vx * nx + b.vy * ny);
      const closing = towardsB + towardsA;
      if (closing <= 0) continue;
      const shove = a.mode === "dry" && (a.dash > 0 || b.dash > 0);
      const power = Math.min(1, closing / RULES.fullSpeed);
      const impulse = ((1 + RULES.bounce) / 2) * closing;
      const onB = impulse * (a.dash > 0 && b.dash === 0 ? RULES.punch : 1);
      const onA = impulse * (b.dash > 0 && a.dash === 0 ? RULES.punch : 1);
      ca.vx -= nx * onA;
      ca.vy -= ny * onA;
      cb.vx += nx * onB;
      cb.vy += ny * onB;
      if (a.mode === "wet") continue;
      // Whoever drove into the other gets the credit for a later splash. In a head-on clash both do.
      if (towardsB > 1.5 && towardsB > cb.hard) Object.assign(cb, { by: a.seat, hard: towardsB });
      if (towardsA > 1.5 && towardsA > ca.hard) Object.assign(ca, { by: b.seat, hard: towardsA });
      if (towardsB > towardsA * 0.5) cb.stun = Math.max(cb.stun, power);
      if (towardsA > towardsB * 0.5) ca.stun = Math.max(ca.stun, power);
      const x = (a.x + b.x) / 2;
      const y = (a.y + b.y) / 2;
      if (shove) hits.push({ x, y, power, by: [a, b].filter((p) => p.dash > 0) });
      if (closing > 3)
        emit({
          type: shove ? "hit" : "bump",
          x,
          y,
          power,
          seat: towardsB >= towardsA ? a.seat : b.seat,
          ...(shove ? { buzz: [a.seat, b.seat] } : {}),
        });
    }
  }
  players.forEach((p, i) => {
    const c = change[i] as (typeof change)[0];
    p.x += c.x;
    p.y += c.y;
    p.vx += c.vx;
    p.vy += c.vy;
    if (c.stun > 0) {
      p.stun = Math.max(p.stun, c.stun * RULES.stunTime);
      p.dash = 0;
      if (c.stun >= RULES.cancelPower && p.charge >= 0) p.charge = -1;
    }
    if (c.by >= 0) {
      p.hitBy = c.by;
      p.hitFor = RULES.creditTime;
    }
  });
  if (!isPlaying(state)) return;
  for (const { x, y, power, by } of hits) {
    for (const p of by) if (power >= RULES.breakPower) p.dash = 0;
    if (power >= RULES.breakPower && state.freezeRest === 0) {
      state.freeze = RULES.freeze;
      state.freezeRest = RULES.freezeEvery;
    }
    const broken = damage(state, x, y, power, emit);
    for (const p of by) p.broke += broken;
  }
}

/** Hurts the floor under a hit. Returns how many tiles will fall. */
function damage(state: State, x: number, y: number, power: number, emit: Emit): number {
  const i = tileAt(x, y);
  if (power < RULES.crackPower || i < 0 || state.tiles[i] === GONE || (state.shaking[i] as number) > 0) return 0;
  const hard = power >= RULES.breakPower;
  if (hard) {
    for (const j of NEXT[i] ?? []) {
      if (state.tiles[j] === WHOLE) state.tiles[j] = CRACKED;
    }
  }
  if (!hard && state.tiles[i] === WHOLE) {
    state.tiles[i] = CRACKED;
    emit({ type: "crack", x: (SPOTS[i] as Spot).x, y: (SPOTS[i] as Spot).y, power });
    return 0;
  }
  state.tiles[i] = CRACKED;
  state.shaking[i] = RULES.shakeTime;
  emit({ type: "break", x: (SPOTS[i] as Spot).x, y: (SPOTS[i] as Spot).y, power });
  return 1;
}

function wearFloor(state: State, emit: Emit): void {
  if (state.phase === "last") {
    const gone = 1 - state.clock / RULES.crumbleTime;
    // The last tiles have fallen by the time the clock ends.
    const due = Math.ceil((gone / (1 - RULES.crumbleShake / RULES.crumbleTime)) * state.crumble.length);
    for (let k = 0; k < Math.min(due, state.crumble.length); k++) {
      const i = state.crumble[k] as number;
      if (state.tiles[i] !== GONE && state.shaking[i] === 0) state.shaking[i] = RULES.crumbleShake;
    }
  }
  for (let i = 0; i < state.shaking.length; i++) {
    const left = state.shaking[i] as number;
    if (left <= 0) continue;
    state.shaking[i] = Math.max(0, left - STEP);
    if (state.shaking[i] !== 0) continue;
    state.tiles[i] = GONE;
    emit({ type: "drop", x: (SPOTS[i] as Spot).x, y: (SPOTS[i] as Spot).y });
  }
}

export function isFloor(state: Readonly<State>, x: number, y: number): boolean {
  const i = tileAt(x, y);
  return i >= 0 && state.tiles[i] !== GONE;
}

/** Falling in, swimming and climbing out. */
function water(state: State, p: Player, leader: number, emit: Emit): void {
  if (p.mode === "dry") {
    if (isFloor(state, p.x, p.y)) {
      if (p.over > 0.04 && Math.hypot(p.vx, p.vy) > RULES.walk * 1.3) {
        p.leaps++;
        emit({ type: "leap", seat: p.seat, x: p.x, y: p.y });
      }
      p.over = 0;
      return;
    }
    p.over += STEP;
    if (p.over < RULES.grace) return;
    p.mode = "fall";
    p.timer = RULES.fallTime;
    p.charge = -1;
    if (isPlaying(state)) score(state, p, leader === p.seat, emit);
    return;
  }
  if (p.mode === "fall") {
    p.timer = Math.max(0, p.timer - STEP);
    if (p.timer > 0) return;
    p.mode = "wet";
    p.timer = RULES.swimTime;
    p.hitBy = -1;
    p.hitFor = 0;
    emit({ type: "splash", seat: p.seat, x: p.x, y: p.y });
    return;
  }
  if (p.mode !== "wet" || state.phase !== "open") return;
  p.timer = Math.max(0, p.timer - STEP);
  if (p.timer > 0) return;
  const spot = shore(state, p);
  if (!spot) return;
  startHop(p, { x: p.x, y: p.y }, spot, RULES.climbTime);
  emit({ type: "climb", seat: p.seat, x: p.x, y: p.y, buzz: [p.seat] });
}

/** The nearest tile that holds and has nobody on it. A tile with others around it counts as nearer than one on the edge. */
function shore(state: Readonly<State>, p: Player): Spot | null {
  let best: Spot | null = null;
  let nearest = Number.POSITIVE_INFINITY;
  for (let i = 0; i < SPOTS.length; i++) {
    if (state.tiles[i] === GONE || (state.shaking[i] as number) > 0) continue;
    const s = SPOTS[i] as Spot;
    const around = (NEXT[i] ?? []).filter((j) => state.tiles[j] !== GONE && state.shaking[j] === 0).length;
    const d = Math.hypot(s.x - p.x, s.y - p.y) + (6 - around) * 1.2;
    if (d >= nearest) continue;
    const taken = state.players.some((o) => {
      if (o === p || (o.mode !== "dry" && o.mode !== "hop")) return false;
      const at = o.mode === "hop" ? { x: o.hop.toX, y: o.hop.toY } : o;
      return Math.hypot(at.x - s.x, at.y - s.y) < RULES.radius * 1.6;
    });
    if (taken) continue;
    nearest = d;
    best = s;
  }
  return best;
}

function score(state: State, p: Player, royal: boolean, emit: Emit): void {
  p.falls++;
  const by = state.players.find((o) => o.seat === p.hitBy);
  if (!by) {
    emit({ type: "slip", seat: p.seat, x: p.x, y: p.y, buzz: [p.seat] });
    return;
  }
  // In the decider only the stand counts.
  const points = state.decider ? 0 : royal ? RULES.crownPoints : RULES.splashPoints;
  by.score += points;
  by.shoves++;
  if (royal) by.crowns++;
  emit({
    type: "point",
    seat: by.seat,
    x: p.x,
    y: p.y,
    power: royal ? 1 : 0.5,
    ...(points > 0 ? { text: `+${points}` } : {}),
    buzz: [by.seat, p.seat],
  });
}

function finishStand(state: State, before: readonly Player[], emit: Emit): void {
  const dry = state.players.filter((p) => p.mode === "dry");
  if (dry.length > 1) return;
  // When the last ones fall in the same step, whoever is nearer the middle was last.
  const last = dry[0] ?? [...before].sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0];
  if (!last) return;
  state.lastDry = last.seat;
  state.phase = "won";
  state.clock = RULES.wonTime;
  // The winner keeps the ground they stand on.
  state.shaking.fill(0);
  last.vx = last.vy = 0;
  last.charge = -1;
  last.safe = RULES.wonTime;
  if (last.mode === "dry" && !isFloor(state, last.x, last.y)) {
    const spot = shore(state, last);
    if (spot) startHop(last, { x: last.x, y: last.y }, spot, 0.3);
  }
  if (state.decider) state.champion = last.seat;
  else {
    last.stands++;
    const points = standPrize(state);
    last.score += points;
    emit({ type: "stand", seat: last.seat, x: last.x, y: last.y, text: `+${points}`, buzz: [last.seat] });
    return;
  }
  emit({ type: "stand", seat: last.seat, x: last.x, y: last.y, buzz: [last.seat] });
}

export const standPrize = (state: Readonly<State>): number =>
  !state.quick && state.round + 1 === RULES.rounds ? RULES.finalStandPoints : RULES.standPoints;

function afterStand(state: State, emit: Emit): void {
  if (!state.decider && state.round + 1 < rounds(state)) {
    state.phase = "table";
    state.clock = RULES.tableTime;
    emit({ type: "table" });
    return;
  }
  const best = Math.max(...state.players.map((p) => p.score));
  const tied = state.players.filter((p) => p.score === best).map((p) => p.seat);
  if (!state.decider && tied.length > 1) {
    state.decider = true;
    gather(state, tied, emit);
    return;
  }
  if (!state.decider) state.champion = tied[0] as number;
  state.phase = "end";
}

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "end") return null;
  const find = (seat: number) => state.players.find((p) => p.seat === seat) as Player;
  const most = Math.max(...state.players.map((p) => p.falls));
  const awards = giveAwards(
    state.players.map((p) => p.seat),
    [
      { id: "crownThief", value: (s) => find(s).crowns },
      { id: "lastOneDry", value: (s) => find(s).stands },
      { id: "biggestBelly", value: (s) => find(s).shoves },
      { id: "floorBreaker", value: (s) => find(s).broke },
      { id: "gapLeaper", value: (s) => find(s).leaps },
      { id: "keenestSwimmer", value: (s) => find(s).falls },
      { id: "driestFeet", value: (s) => most - find(s).falls },
    ],
    "cleanestHippo",
  );
  return rank(
    state.players.map((p) => ({
      seat: p.seat,
      score: p.score,
      tiebreak: (p.seat === state.champion ? 1000 : 0) + p.stands * 50 + p.shoves - p.falls * 0.01,
      award: awards.get(p.seat) as string,
    })),
  );
}
