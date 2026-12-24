import {
  createRng,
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
} from "@gamerr/kit";
import { BAG, type Item, isTrick, RULES, type Trick } from "./rules.ts";
import {
  at,
  BOX,
  COLS,
  DIRS,
  FLOOR,
  fallTime,
  GONE,
  inside,
  layTable,
  MID_C,
  MID_R,
  RIBBON,
  ROWS,
  SPAWNS,
  TABLES,
  type Table,
  WALL,
} from "./tables.ts";

export interface Player {
  seat: number;
  /** Position in squares. At least one of the two is always a whole number. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Index into `DIRS`. */
  dir: number;
  alive: boolean;
  /** Seconds until the return, while knocked out in open play. */
  wait: number;
  /** Not coming back this round. */
  out: boolean;
  shield: number;
  /** Seconds left in the air, and where the hop started. */
  hop: number;
  hopX: number;
  hopY: number;
  /** Seconds for which a press of Drop still counts. */
  wantsDrop: number;
  /** The same for Trick. */
  wantsTrick: number;
  reach: number;
  charges: number;
  feet: number;
  trick: Trick | null;
  /** The first entry is what the next parcel gives. Only this player may know it. */
  bag: Item[];
  score: number;
  /** Decides equal scores. Set by the decider. */
  tiebreak: number;
  stats: {
    knockouts: number;
    downs: number;
    own: number;
    boxes: number;
    parcels: number;
    steals: number;
    walked: number;
  };
}

export interface Charge {
  /** Whose fire it will be. Another player's fire can change it. */
  owner: number;
  /** Who dropped it, for counting how many a player has out. */
  by: number;
  c: number;
  r: number;
  reach: number;
  fuse: number;
  age: number;
  /** Lit by other fire. */
  lit: boolean;
  /** How many squares it burns to the right, down, left and up. */
  arms: number[];
}

export interface Blast {
  owner: number;
  c: number;
  r: number;
  arms: number[];
  /** Seconds left. */
  time: number;
}

export type Phase = "ready" | "play" | "lights" | "won" | "table" | "over";

export interface State {
  rng: Rng;
  /** A whole number that differs between matches and never changes in one. */
  salt: number;
  quick: boolean;
  phase: Phase;
  /** Seconds since the phase began. */
  clock: number;
  freeze: number;
  round: number;
  /** Order of the tables. */
  order: number[];
  /** Only these seats play the decider. */
  decider: number[] | null;
  cells: number[];
  players: Player[];
  charges: Charge[];
  blasts: Blast[];
  parcels: { c: number; r: number }[];
  /** Seconds until each square burns, or `SAFE`. */
  danger: number[];
  /** For how long that danger could be seen. */
  dangerAge: number[];
  /** Last one standing in the round that just ended. */
  standing: number | null;
}

export const SAFE = 99;

export const rounds = (state: Readonly<State>) => (state.quick ? 1 : RULES.rounds);
export const tableOf = (state: Readonly<State>) => TABLES[state.order[state.round % TABLES.length] as number] as Table;
export const playSeconds = (state: Readonly<State>) => (state.quick ? RULES.playSecondsQuick : RULES.playSeconds);
export const isDouble = (state: Readonly<State>) =>
  !state.decider && rounds(state) > 1 && state.round === rounds(state) - 1;
export const speedOf = (p: Readonly<Player>) => RULES.speed + p.feet * RULES.speedStep;

/** The one player with the best score, if there is just one. */
export function leader(state: Readonly<State>): Player | null {
  let best: Player | null = null;
  let shared = false;
  for (const p of state.players) {
    if (!best || p.score > best.score) {
      best = p;
      shared = false;
    } else if (p.score === best.score) shared = true;
  }
  return best && !shared && best.score > 0 ? best : null;
}

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  // In random order, so that nothing that runs through this list can favour a seat.
  const players = shuffle(rng, setup.seats).map(
    ({ id }): Player => ({
      seat: id,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      dir: 1,
      alive: false,
      wait: 0,
      out: false,
      shield: 0,
      hop: 0,
      hopX: 0,
      hopY: 0,
      wantsDrop: 0,
      wantsTrick: 0,
      reach: RULES.reach,
      charges: RULES.charges,
      feet: 0,
      trick: null,
      bag: [],
      score: 0,
      tiebreak: 0,
      stats: { knockouts: 0, downs: 0, own: 0, boxes: 0, parcels: 0, steals: 0, walked: 0 },
    }),
  );
  const state: State = {
    rng,
    salt: randInt(rng, 1e6),
    quick: setup.length === "quick",
    phase: "ready",
    clock: 0,
    freeze: 0,
    round: 0,
    order: shuffle(
      rng,
      TABLES.map((_, i) => i),
    ),
    decider: null,
    cells: [],
    players,
    charges: [],
    blasts: [],
    parcels: [],
    danger: [],
    dangerAge: [],
    standing: null,
  };
  startRound(state);
  return state;
}

function startRound(state: State): void {
  const { rng, decider } = state;
  state.phase = "ready";
  state.clock = 0;
  state.standing = null;
  state.charges = [];
  state.blasts = [];
  state.parcels = [];
  state.cells = layTable(tableOf(state), rng, !decider);
  state.danger = state.cells.map(() => SAFE);
  state.dangerAge = state.cells.map(() => 0);
  const playing = state.players.filter((p) => !decider || decider.includes(p.seat));
  // With up to four players everyone gets a corner.
  const spots = shuffle(rng, SPAWNS.slice(0, playing.length <= 2 ? 2 : playing.length <= 4 ? 4 : 8));
  for (const p of state.players) {
    const taking = playing.includes(p);
    Object.assign(p, {
      out: !taking,
      alive: false,
      wait: 0,
      hop: 0,
      wantsDrop: 0,
      wantsTrick: 0,
      vx: 0,
      vy: 0,
      reach: RULES.reach,
      charges: RULES.charges,
      feet: 0,
      trick: null,
      bag: shuffle(rng, BAG),
    });
    if (taking) enter(p, spots.pop() as readonly [number, number], 0);
  }
}

function enter(p: Player, [c, r]: readonly [number, number], shield: number): void {
  Object.assign(p, { x: c, y: r, vx: 0, vy: 0, alive: true, wait: 0, shield, dir: r > MID_R ? 3 : 1 });
}

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  // Presses count even while everything stands still.
  for (const p of state.players) {
    const { pressedA, pressedB } = inputs[p.seat] ?? NO_INPUT;
    p.wantsDrop = pressedA ? RULES.buffer : Math.max(0, p.wantsDrop - STEP);
    p.wantsTrick = pressedB ? RULES.buffer : Math.max(0, p.wantsTrick - STEP);
  }
  if (state.freeze > 0) {
    state.freeze -= STEP;
    return;
  }
  state.clock += STEP;
  switch (state.phase) {
    case "ready":
      if (state.clock < RULES.readySeconds) return;
      begin(state, state.decider ? "lights" : "play");
      emit({ type: state.decider ? "lights" : "go" });
      return;
    case "play":
      simulate(state, inputs, emit);
      if (state.clock >= playSeconds(state)) lightsOut(state, emit);
      return;
    case "lights":
      simulate(state, inputs, emit);
      return;
    case "won":
      coolDown(state);
      if (state.clock < RULES.wonSeconds) return;
      begin(state, state.decider ? "over" : "table");
      emit({ type: "table" });
      return;
    case "table":
      if (state.clock >= RULES.tableSeconds) nextRound(state);
      return;
  }
}

function begin(state: State, phase: Phase): void {
  state.phase = phase;
  state.clock = 0;
}

/** Players with the best score, if more than one shares it. */
export function tiedAtTop(state: Readonly<State>): number[] {
  const best = Math.max(...state.players.map((p) => p.score));
  const top = state.players.filter((p) => p.score === best).map((p) => p.seat);
  return top.length > 1 ? top : [];
}

function nextRound(state: State): void {
  if (state.round + 1 < rounds(state)) {
    state.round++;
    startRound(state);
    return;
  }
  const tied = tiedAtTop(state);
  if (tied.length === 0) {
    begin(state, "over");
    return;
  }
  state.decider = tied;
  state.round++;
  startRound(state);
}

function lightsOut(state: State, emit: Emit): void {
  begin(state, "lights");
  state.cells.forEach((kind, i) => {
    if (kind === BOX || kind === RIBBON) state.cells[i] = FLOOR;
  });
  for (const p of state.players) if (!p.alive) comeBack(state, p, emit);
  emit({ type: "lights" });
}

function simulate(state: State, inputs: readonly Input[], emit: Emit): void {
  for (const p of state.players) {
    if (p.alive) {
      p.shield = Math.max(0, p.shield - STEP);
      move(state, p, inputs[p.seat] ?? NO_INPUT);
    } else if (!p.out) {
      p.wait -= STEP;
      if (p.wait <= 0) comeBack(state, p, emit);
    }
  }
  useTricks(state, emit);
  dropCharges(state, emit);
  burn(state, emit);
  const hit = hits(state, emit);
  const fell = state.phase === "lights" ? fall(state, emit) : [];
  openParcels(state, emit);
  foresee(state);
  if (state.phase === "lights") finishRound(state, [...hit, ...fell], emit);
}

// Moving

const isCharge = (state: Readonly<State>, c: number, r: number) => state.charges.some((b) => b.c === c && b.r === r);

/** Whether someone can walk onto a square. */
export const isOpen = (state: Readonly<State>, c: number, r: number) =>
  inside(c, r) && state.cells[at(c, r)] === FLOOR && !isCharge(state, c, r);

function move(state: State, p: Player, { x, y }: Input): void {
  const fromX = p.x;
  const fromY = p.y;
  if (p.hop > 0) {
    p.hop = Math.max(0, p.hop - STEP);
    const [dx, dy] = DIRS[p.dir] as readonly [number, number];
    const done = 1 - p.hop / RULES.hopSeconds;
    p.x = p.hop === 0 ? Math.round(p.hopX) + dx * 2 : p.hopX + (Math.round(p.hopX) + dx * 2 - p.hopX) * done;
    p.y = p.hop === 0 ? Math.round(p.hopY) + dy * 2 : p.hopY + (Math.round(p.hopY) + dy * 2 - p.hopY) * done;
  } else {
    const across = Math.abs(x) > Math.abs(y);
    // The stronger direction first. When it is blocked, the weaker one may still lead somewhere.
    for (const sideways of [across, !across]) {
      // Up on the stick is positive, but rows count downwards.
      const push = sideways ? x : -y;
      if (Math.abs(push) > 0.3 && walk(state, p, sideways, Math.sign(push))) break;
    }
  }
  p.vx = (p.x - fromX) / STEP;
  p.vy = (p.y - fromY) / STEP;
  p.stats.walked += Math.abs(p.x - fromX) + Math.abs(p.y - fromY);
}

/** Moves along rails between the middles of squares. Returns false when the way is blocked. */
function walk(state: State, p: Player, sideways: boolean, sign: number): boolean {
  const open = (main: number, line: number) => (sideways ? isOpen(state, main, line) : isOpen(state, line, main));
  const main = sideways ? p.x : p.y;
  const cross = sideways ? p.y : p.x;
  const here = Math.round(main);
  const near = Math.round(cross);
  p.dir = sideways ? (sign > 0 ? 0 : 2) : sign > 0 ? 1 : 3;
  const other = cross === near ? near : cross > near ? near + 1 : near - 1;
  for (const line of other === near ? [near] : [near, other]) {
    if (line !== near && !open(here, line)) continue;
    const free = open(here + sign, line);
    if (!free && (line !== near || sign * (here - main) <= 0)) continue;
    let left = speedOf(p) * STEP;
    const toLine = Math.min(left, Math.abs(line - cross));
    const newCross = Math.abs(line - cross) <= left ? line : cross + Math.sign(line - cross) * toLine;
    left -= toLine;
    const newMain = free ? main + sign * left : here - sign * Math.max(0, sign * (here - main) - left);
    p.x = sideways ? newMain : newCross;
    p.y = sideways ? newCross : newMain;
    return true;
  }
  return false;
}

// Tricks

/** Where a hop would land, or null when there is no free square. */
export function hopTarget(state: Readonly<State>, p: Readonly<Player>, dir = p.dir): [number, number] | null {
  const [dx, dy] = DIRS[dir] as readonly [number, number];
  const c = Math.round(p.x) + dx * 2;
  const r = Math.round(p.y) + dy * 2;
  return isOpen(state, c, r) ? [c, r] : null;
}

function useTricks(state: State, emit: Emit): void {
  const snuffs: Player[] = [];
  for (const p of state.players) {
    if (p.wantsTrick === 0 || !p.alive || p.hop > 0) continue;
    p.wantsTrick = 0;
    const own = state.charges.filter((b) => b.owner === p.seat);
    const works =
      p.trick === "hop" ? hopTarget(state, p) !== null : p.trick === "spark" ? own.length > 0 : p.trick === "snuff";
    if (!works || !p.trick) {
      emit({ type: "nope", seat: p.seat, x: p.x - MID_C, z: p.y - MID_R });
      continue;
    }
    if (p.trick === "hop") Object.assign(p, { hop: RULES.hopSeconds, hopX: p.x, hopY: p.y });
    if (p.trick === "spark") for (const b of own) b.fuse = 0;
    if (p.trick === "snuff") snuffs.push(p);
    emit({ type: p.trick, seat: p.seat, x: p.x - MID_C, z: p.y - MID_R, buzz: [p.seat] });
    p.trick = null;
  }
  // Last, so that a snuff beats a spark in the same step whatever the seats.
  if (snuffs.length > 0)
    state.charges = state.charges.filter((b) =>
      snuffs.every((p) => Math.hypot(b.c - p.x, b.r - p.y) > RULES.snuffRange),
    );
}

// Charges and fire

/** How far fire runs in each direction. It stops at walls, and at the first box or charge. */
export function reachOf(state: Readonly<State>, c: number, r: number, reach: number): number[] {
  return DIRS.map(([dx, dy]) => {
    for (let n = 1; n <= reach; n++) {
      const x = c + dx * n;
      const y = r + dy * n;
      const kind = inside(x, y) ? state.cells[at(x, y)] : WALL;
      if (kind === WALL || kind === GONE) return n - 1;
      if (kind !== FLOOR || isCharge(state, x, y)) return n;
    }
    return reach;
  });
}

export function covers(fire: Pick<Blast, "c" | "r" | "arms">, c: number, r: number): boolean {
  const dx = c - fire.c;
  const dy = r - fire.r;
  if (dy === 0) return dx >= 0 ? dx <= (fire.arms[0] as number) : -dx <= (fire.arms[2] as number);
  if (dx === 0) return dy > 0 ? dy <= (fire.arms[1] as number) : -dy <= (fire.arms[3] as number);
  return false;
}

export function squares(fire: Pick<Blast, "c" | "r" | "arms">): [number, number][] {
  const list: [number, number][] = [[fire.c, fire.r]];
  DIRS.forEach(([dx, dy], i) => {
    for (let n = 1; n <= (fire.arms[i] as number); n++) list.push([fire.c + dx * n, fire.r + dy * n]);
  });
  return list;
}

export const chargesOut = (state: Readonly<State>, seat: number) =>
  state.charges.reduce((n, b) => n + (b.by === seat ? 1 : 0), 0);

function dropCharges(state: State, emit: Emit): void {
  const wants = state.players
    .filter((p) => p.alive && p.hop === 0 && p.wantsDrop > 0 && chargesOut(state, p.seat) < p.charges)
    .map((p) => ({ p, off: Math.abs(p.x - Math.round(p.x)) + Math.abs(p.y - Math.round(p.y)), lot: 0 }));
  if (wants.length > 1) {
    // Two players on one square: the one nearer to its middle gets it, and a draw decides the rest.
    for (const w of wants) w.lot = rand(state.rng);
    wants.sort((a, b) => a.off - b.off || a.lot - b.lot);
  }
  for (const { p } of wants) {
    const c = Math.round(p.x);
    const r = Math.round(p.y);
    if (!isOpen(state, c, r)) continue;
    p.wantsDrop = 0;
    state.charges.push({
      owner: p.seat,
      by: p.seat,
      c,
      r,
      reach: p.reach,
      fuse: RULES.fuse,
      age: 0,
      lit: false,
      arms: [0, 0, 0, 0],
    });
    emit({ type: "drop", seat: p.seat, x: c - MID_C, z: r - MID_R });
  }
}

function coolDown(state: State): void {
  for (const b of state.blasts) b.time -= STEP;
  state.blasts = state.blasts.filter((b) => b.time > 0);
}

function burn(state: State, emit: Emit): void {
  coolDown(state);
  for (const b of state.charges) {
    b.fuse -= STEP;
    b.age += STEP;
    b.arms = reachOf(state, b.c, b.r, b.reach);
  }
  const going = state.charges.filter((b) => b.fuse <= 0);
  if (going.length === 0) return;
  state.charges = state.charges.filter((b) => b.fuse > 0);
  // Everything that goes off now sees the same table. Only then do boxes break and charges light.
  for (const { owner, c, r, arms } of going) {
    state.blasts.push({ owner, c, r, arms, time: RULES.fire });
    emit({
      type: "boom",
      seat: owner,
      x: c - MID_C,
      z: r - MID_R,
      power: Math.min(1, arms.reduce((a, b) => a + b) / 14),
    });
  }
  const broken = new Set<number>();
  for (const blast of going) {
    for (const [c, r] of squares(blast)) {
      const kind = state.cells[at(c, r)];
      if (kind !== BOX && kind !== RIBBON) continue;
      broken.add(at(c, r));
      const breaker = state.players.find((p) => p.seat === blast.owner);
      if (breaker) breaker.stats.boxes++;
    }
  }
  for (const i of broken) {
    const c = i % COLS;
    const r = Math.floor(i / COLS);
    if (state.cells[i] === RIBBON) state.parcels.push({ c, r });
    state.cells[i] = FLOOR;
    emit({ type: "break", x: c - MID_C, z: r - MID_R });
  }
  for (const b of state.charges) {
    if (b.lit) continue;
    const lighters = going
      .filter((g) => covers(g, b.c, b.r))
      .map((g) => ({ owner: g.owner, far: Math.abs(g.c - b.c) + Math.abs(g.r - b.r) }));
    if (lighters.length === 0) continue;
    b.lit = true;
    b.fuse = Math.min(b.fuse, RULES.chain);
    // The nearest fire takes the charge. When two are equally near, it stays with its owner.
    const near = Math.min(...lighters.map((l) => l.far));
    const takers = new Set(lighters.filter((l) => l.far === near).map((l) => l.owner));
    const [taker] = takers;
    if (takers.size !== 1 || taker === undefined || taker === b.owner) continue;
    b.owner = taker;
    const thief = state.players.find((p) => p.seat === taker);
    if (thief) thief.stats.steals++;
    emit({ type: "steal", seat: taker, x: b.c - MID_C, z: b.r - MID_R });
  }
}

/**
 * Whose fire reaches a player. Between two squares only one of them has to be free of fire, but
 * when both burn there is no gap to hide in.
 */
function burnedBy(state: Readonly<State>, p: Readonly<Player>): Set<number> {
  const on = (c: number, r: number) => state.blasts.filter((b) => covers(b, c, r)).map((b) => b.owner);
  const c = Math.round(p.x);
  const r = Math.round(p.y);
  if (Math.abs(p.x - c) <= RULES.hitSize && Math.abs(p.y - r) <= RULES.hitSize) return new Set(on(c, r));
  const one = on(Math.floor(p.x), Math.floor(p.y));
  const two = on(Math.ceil(p.x), Math.ceil(p.y));
  return new Set(one.length > 0 && two.length > 0 ? [...one, ...two] : []);
}

/** Knocks out everyone who stands in fire. Returns their seats. */
function hits(state: State, emit: Emit): number[] {
  if (state.blasts.length === 0) return [];
  const factor = isDouble(state) ? RULES.lastRoundFactor : 1;
  const crowned = leader(state);
  const down: { p: Player; by: Set<number> }[] = [];
  for (const p of state.players) {
    if (!p.alive || p.shield > 0 || p.hop > 0) continue;
    const by = burnedBy(state, p);
    if (by.size > 0) down.push({ p, by });
  }
  for (const { p, by } of down) {
    const rivals = state.players.filter((q) => q !== p && by.has(q.seat));
    const worth = (p === crowned ? RULES.leaderKnockout : RULES.knockout) * factor;
    for (const rival of rivals) {
      rival.stats.knockouts++;
      if (!state.decider) rival.score += worth;
    }
    if (rivals.length === 0) {
      p.stats.own++;
    }
    knockOut(state, p);
    emit({
      type: "knockout",
      seat: p.seat,
      x: p.x - MID_C,
      z: p.y - MID_R,
      power: rivals.length === 0 ? 0 : worth,
      buzz: [p.seat, ...rivals.map((q) => q.seat)],
      text: rivals.map((q) => q.seat).join(),
    });
  }
  // After all points, so that the order of the list cannot decide whether a loss stops at 0.
  for (const { p, by } of down)
    if (!state.decider && by.size === 1 && by.has(p.seat)) p.score = Math.max(0, p.score - RULES.ownGoal * factor);
  if (down.length > 0) state.freeze = RULES.freeze;
  return down.map(({ p }) => p.seat);
}

function knockOut(state: State, p: Player): void {
  p.alive = false;
  p.vx = p.vy = 0;
  p.hop = 0;
  p.stats.downs++;
  p.trick = null;
  p.reach = Math.max(RULES.reach, p.reach - 1);
  p.charges = Math.max(RULES.charges, p.charges - 1);
  p.feet = Math.max(0, p.feet - 1);
  p.out = state.phase === "lights";
  p.wait = p.out ? 0 : RULES.returnAfter;
}

/** Returns at the free start square that is farthest from everyone else. */
function comeBack(state: State, p: Player, emit: Emit): void {
  let best = SPAWNS[0] as readonly [number, number];
  let most = Number.NEGATIVE_INFINITY;
  for (const spot of SPAWNS) {
    const [c, r] = spot;
    let room = rand(state.rng) + (isOpen(state, c, r) && state.danger[at(c, r)] === SAFE ? 100 : 0);
    room += Math.min(30, ...state.players.filter((q) => q.alive).map((q) => Math.abs(q.x - c) + Math.abs(q.y - r)));
    if (room <= most) continue;
    most = room;
    best = spot;
  }
  enter(p, best, RULES.shield);
  emit({ type: "return", seat: p.seat, x: p.x - MID_C, z: p.y - MID_R, buzz: [p.seat] });
}

// Parcels

function openParcels(state: State, emit: Emit): void {
  state.parcels = state.parcels.filter(({ c, r }) => {
    if (state.cells[at(c, r)] === GONE) return false;
    const near = state.players
      .filter((p) => p.alive && p.hop === 0)
      .map((p) => ({ p, far: Math.hypot(p.x - c, p.y - r) }))
      .filter(({ far }) => far < RULES.grabSize);
    if (near.length === 0) return true;
    const best = Math.min(...near.map((n) => n.far));
    const first = near.filter((n) => n.far === best);
    const { p } = first[first.length > 1 ? Math.floor(rand(state.rng) * first.length) : 0] as { p: Player };
    const item = p.bag.shift() as Item;
    if (p.bag.length === 0) p.bag = shuffle(state.rng, BAG);
    if (isTrick(item)) p.trick = item;
    if (item === "reach") p.reach = Math.min(RULES.maxReach, p.reach + 1);
    if (item === "charge") p.charges = Math.min(RULES.maxCharges, p.charges + 1);
    if (item === "feet") p.feet = Math.min(RULES.maxFeet, p.feet + 1);
    p.stats.parcels++;
    emit({ type: "parcel", seat: p.seat, x: c - MID_C, z: r - MID_R, buzz: [p.seat] });
    return false;
  });
}

// Lights out

function fall(state: State, emit: Emit): number[] {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const i = at(c, r);
      if (state.cells[i] !== GONE && state.clock >= fallTime(c, r)) state.cells[i] = GONE;
    }
  }
  state.charges = state.charges.filter((b) => state.cells[at(b.c, b.r)] !== GONE);
  const fell = state.players.filter(
    (p) => p.alive && p.hop === 0 && state.cells[at(Math.round(p.x), Math.round(p.y))] === GONE,
  );
  for (const p of fell) {
    knockOut(state, p);
    emit({ type: "fell", seat: p.seat, x: p.x - MID_C, z: p.y - MID_R, buzz: [p.seat] });
  }
  return fell.map((p) => p.seat);
}

/** Ends the round when at most one player stands. `down` are the seats that went out in this step. */
function finishRound(state: State, down: readonly number[], emit: Emit): void {
  const standing = state.players.filter((p) => !p.out);
  if (standing.length > 1) return;
  let winner = standing[0] ?? null;
  if (!winner) {
    // Everyone left went out together: whoever was nearest to the middle held on longest.
    const last = state.players
      .filter((p) => down.includes(p.seat))
      .map((p) => ({ p, far: Math.abs(p.x - MID_C) + Math.abs(p.y - MID_R), lot: rand(state.rng) }))
      .sort((a, b) => a.far - b.far || a.lot - b.lot);
    const shared = last.length > 1 && last[0]?.far === last[1]?.far;
    // A round can go without the bonus, but the decider has to decide.
    if (!shared || state.decider) winner = last[0]?.p ?? null;
  }
  state.standing = winner?.seat ?? null;
  if (winner) {
    if (state.decider) winner.tiebreak = 1;
    else winner.score += RULES.lastStanding * (isDouble(state) ? RULES.lastRoundFactor : 1);
  }
  state.charges = [];
  begin(state, "won");
  emit({ type: "won", ...(winner ? { seat: winner.seat, x: winner.x - MID_C, z: winner.y - MID_R } : {}) });
}

/** Works out when each square will burn, including chains. Bots read it, and so does the return. */
function foresee(state: State): void {
  const { charges, danger, dangerAge } = state;
  danger.fill(SAFE);
  dangerAge.fill(0);
  if (charges.length > 0) {
    for (const b of charges) b.arms = reachOf(state, b.c, b.r, b.reach);
    const when = charges.map((b) => b.fuse);
    const links = charges.map((a, i) => charges.flatMap((b, j) => (i !== j && covers(a, b.c, b.r) ? [j] : [])));
    for (let again = true; again; ) {
      again = false;
      links.forEach((list, i) => {
        for (const j of list) {
          const lit = (when[i] as number) + RULES.chain;
          if (lit >= (when[j] as number)) continue;
          when[j] = lit;
          again = true;
        }
      });
    }
    charges.forEach((b, i) => {
      for (const [c, r] of squares(b)) {
        const k = at(c, r);
        danger[k] = Math.min(danger[k] as number, when[i] as number);
        dangerAge[k] = Math.max(dangerAge[k] as number, b.age);
      }
    });
  }
  for (const blast of state.blasts) {
    for (const [c, r] of squares(blast)) {
      danger[at(c, r)] = 0;
      dangerAge[at(c, r)] = SAFE;
    }
  }
}

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over") return null;
  const stats = (seat: number) => (state.players.find((p) => p.seat === seat) as Player).stats;
  const awards = giveAwards(
    state.players.map((p) => p.seat),
    [
      { id: "sharpestSpark", value: (s) => stats(s).knockouts },
      { id: "fuseThief", value: (s) => stats(s).steals },
      { id: "ownWorstEnemy", value: (s) => stats(s).own },
      { id: "boxBreaker", value: (s) => stats(s).boxes },
      { id: "parcelHoarder", value: (s) => stats(s).parcels },
      { id: "fireproof", value: (s) => 1 / (1 + stats(s).downs) },
      { id: "longestWalk", value: (s) => stats(s).walked },
    ],
    "goodSport",
  );
  return rank(
    state.players.map(({ seat, score, tiebreak }) => ({ seat, score, tiebreak, award: awards.get(seat) as string })),
  );
}
