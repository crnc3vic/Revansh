import {
  clamp,
  createRng,
  type Emit,
  giveAwards,
  type Input,
  type MatchSetup,
  NO_INPUT,
  type Outcome,
  type Result,
  type Rng,
  randInt,
  rank,
  STEP,
  shuffle,
} from "@gamerr/kit";
import { assignDuties, type Duty } from "./crew.ts";
import { moveGoat } from "./goat.ts";
import { shine } from "./light.ts";
import { PLANS } from "./maps.ts";
import {
  at,
  BOARDS,
  CELLS,
  COLS,
  cellOf,
  DOOR,
  type ItemKind,
  LIFT,
  type Mine,
  mineOf,
  PIT,
  ROCK,
  type Spot,
  sees,
  spotOf,
  VENT,
} from "./mine.ts";
import { type Badger, type Mole, type Moth, moveMonsters } from "./monsters.ts";
import { RULES } from "./rules.ts";

export interface Player extends Spot {
  seat: number;
  vx: number;
  vy: number;
  /** Direction of the eyes in radians: 0 is right, a quarter turn is down the map. */
  face: number;
  /** Index into `items`, or -1. */
  item: number;
  /** Seconds left on the floor, or 0. */
  down: number;
  /** Progress of being helped up, in seconds. */
  helped: number;
  safe: number;
  wantsUse: number;
  wantsTake: number;
  /** Seconds until the whistle, rope or horn works again. */
  cool: number;
  /** Seconds left in which this player's phone tells what the ear trumpet hears. */
  hears: number;
  /** Being pulled by a rope. */
  pull: { fromX: number; fromY: number; toX: number; toY: number; left: number } | null;
  /** The last safe square, for whoever falls through boards. */
  lastX: number;
  lastY: number;
  duty: Duty;
  stats: {
    helps: number;
    held: number;
    led: number;
    lit: number;
    falls: number;
    found: number;
    noise: number;
    bait: number;
  };
}

export interface Item extends Spot {
  kind: ItemKind;
  face: number;
  /** Seat of the carrier, or -1. */
  holder: number;
  /** Lamps only. */
  on: boolean;
  /** Seconds that a moth still sits on it. */
  covered: number;
  /** Bells: seconds of ringing left. */
  rings: number;
  thrower: number;
  fly: { fromX: number; fromY: number; toX: number; toY: number; left: number } | null;
}

export interface Goat extends Spot {
  vx: number;
  vy: number;
  face: number;
  mode: "tied" | "free" | "bolt" | "home";
  /** Seconds of untying so far. */
  untied: number;
  bolt: number;
  /** The seat that whistled last, and for how long it still counts. */
  caller: number;
  called: number;
  /** Seconds that the goat has been standing in the dark. */
  scared: number;
  bleat: number;
  /** The seat it walks behind, or -1. */
  follows: number;
  safe: number;
}

export interface Noise extends Spot {
  radius: number;
  seat: number;
  /** A bell or a whistle also brings badgers. */
  loud: boolean;
}

export type Phase = "brief" | "play" | "saved" | "lost" | "over";
export type Loss = "oil" | "down";

export interface State {
  rng: Rng;
  quick: boolean;
  /** Steps since the match began. */
  tick: number;
  phase: Phase;
  /** Seconds since the phase began. */
  clock: number;
  depth: number;
  /** Which mine is played at each depth, and how it is mirrored. */
  mines: { plan: number; flip: number }[];
  /** Counts every start of a mine. */
  attempt: number;
  retries: number;
  /** Stars of the mines that were done. */
  stars: number[];
  loss: Loss | null;
  oil: number;
  fullOil: number;
  players: Player[];
  items: Item[];
  goat: Goat;
  badgers: Badger[];
  moles: Mole[];
  moths: Moth[];
  /** How far each door is open, 0 to 1, and whether something stands on each plate. */
  doors: number[];
  plates: boolean[];
  /** Broken boards by square: seconds until they fall, 0 when gone. */
  cracks: Record<number, number>;
  /** Brightness of each square, 0 to 1. */
  light: number[];
  /** 1 where somebody has already shone. */
  seen: number[];
  /** Seconds for which the horn shows everything that moves. */
  shown: number;
  noises: Noise[];
  /** Seconds until the lift leaves, or -1. */
  leaves: number;
  /** Seats that were not in the lift when it left. */
  left: number[];
}

export const depths = (state: Readonly<State>) => (state.quick ? 1 : RULES.depths);
export const mine = (state: Readonly<State>): Mine => {
  const { plan, flip } = state.mines[state.depth] as State["mines"][number];
  return mineOf(plan, flip);
};
/** A bit for each door that can be walked through. */
export const openDoors = (state: Readonly<State>) =>
  state.doors.reduce((bits, d, n) => bits | (d > 0.6 ? 1 << n : 0), 0);
export const standing = (p: Readonly<Player>) => p.down === 0;
export const inLift = (m: Mine, p: Spot) => m.kind[cellOf(p)] === LIFT;
export const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);

/** Where a vent is in its rhythm: above 0 while it blows, from -1 to 0 while it hisses, else -1. */
export function steam(state: Readonly<State>, i: number): number {
  const { every, on, warn } = RULES.vent;
  // Neighbours blow together, so that a group of vents can be read as one.
  const beat = (state.tick * STEP + (Math.floor((i % COLS) / 3) % 2) * (every / 2)) % every;
  if (beat < on) return 1;
  return beat > every - warn ? (beat - every) / warn : -1;
}

export const boardGone = (state: Readonly<State>, i: number) => state.cracks[i] === 0;

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const quick = setup.length === "quick";
  const choose = (from: number, to = from) => {
    const plans = PLANS.flatMap((p, n) => (p.depth >= from && p.depth <= to ? [n] : []));
    return { plan: plans[randInt(rng, plans.length)] as number, flip: randInt(rng, 4) };
  };
  const players = shuffle(rng, setup.seats).map(
    ({ id }): Player => ({
      seat: id,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      face: 0,
      item: -1,
      down: 0,
      helped: 0,
      safe: 0,
      wantsUse: 0,
      wantsTake: 0,
      cool: 0,
      hears: 0,
      pull: null,
      lastX: 0,
      lastY: 0,
      duty: { do: "wait", x: 0, y: 0 },
      stats: { helps: 0, held: 0, led: 0, lit: 0, falls: 0, found: 0, noise: 0, bait: 0 },
    }),
  );
  const state: State = {
    rng,
    quick,
    tick: 0,
    phase: "brief",
    clock: 0,
    depth: 0,
    // A quick match skips the gentle first mine.
    mines: quick ? [choose(2, 3)] : [choose(1), choose(2), choose(3)],
    attempt: 0,
    retries: quick ? 0 : RULES.retries,
    stars: [],
    loss: null,
    oil: 0,
    fullOil: 0,
    players,
    items: [],
    goat: {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      face: 0,
      mode: "tied",
      untied: 0,
      bolt: 0,
      caller: -1,
      called: 0,
      scared: 0,
      bleat: 0,
      follows: -1,
      safe: 0,
    },
    badgers: [],
    moles: [],
    moths: [],
    doors: [],
    plates: [],
    cracks: {},
    light: [],
    seen: [],
    shown: 0,
    noises: [],
    leaves: -1,
    left: [],
  };
  enterMine(state);
  return state;
}

function enterMine(state: State): void {
  const m = mine(state);
  const count = state.players.length;
  const plan = PLANS[(state.mines[state.depth] as State["mines"][number]).plan] as (typeof PLANS)[number];
  state.phase = "brief";
  state.clock = 0;
  state.attempt++;
  state.loss = null;
  state.fullOil = (RULES.oil[plan.depth - 1] as number) + Math.max(0, 4 - count) * RULES.oilPerMissing;
  state.oil = state.fullOil;
  state.leaves = -1;
  state.left = [];
  state.shown = 0;
  state.noises = [];
  state.cracks = {};
  state.doors = m.doors.map(() => 0);
  state.plates = m.plates.map(() => false);
  state.light = Array.from({ length: CELLS }, () => 0);
  state.seen = Array.from({ length: CELLS }, () => 0);
  state.items = m.items.map(({ kind, x, y }) => ({
    kind,
    x,
    y,
    face: Math.atan2(7 - y, 13 - x),
    holder: -1,
    on: kind === "lamp",
    covered: 0,
    rings: 0,
    thrower: -1,
    fly: null,
  }));
  Object.assign(state.goat, {
    ...m.pen,
    vx: 0,
    vy: 0,
    face: 0,
    mode: "tied",
    untied: 0,
    bolt: 0,
    caller: -1,
    called: 0,
    scared: 0,
    bleat: 0,
    follows: -1,
    safe: 0,
  });
  // Two people cannot watch two badgers and a mole.
  const posts = m.rounds.map((_, n) => ({ round: n, from: 0 })).slice(0, count < 3 ? 1 : 2);
  if (count >= RULES.crowd && posts.length === 1) posts.push({ round: 0, from: 2 });
  state.badgers = posts.map(({ round, from }) => ({
    ...(m.rounds[round]?.[from] as Spot),
    round,
    leg: (from + 1) % (m.rounds[round] as Spot[]).length,
    face: 0,
    mode: "walk",
    time: 0,
    notice: 0,
    prey: -1,
    goalX: 0,
    goalY: 0,
    vx: 0,
    vy: 0,
  }));
  state.moles = m.moles.map((p) => ({ ...p, mode: "dig", time: 0, goalX: p.x, goalY: p.y, bait: -1, vx: 0, vy: 0 }));
  state.moths = m.moths.map((p) => ({ ...p, homeX: p.x, homeY: p.y, mode: "fly", time: 0, item: -1, vx: 0, vy: 0 }));
  state.players.forEach((p, n) => {
    const turn = (n / count) * Math.PI * 2;
    Object.assign(p, {
      x: m.home.x + Math.cos(turn) * (count > 1 ? 0.8 : 0),
      y: m.home.y + Math.sin(turn) * (count > 1 ? 0.35 : 0),
      vx: 0,
      vy: 0,
      face: Math.atan2(7 - m.home.y, 13 - m.home.x),
      item: -1,
      down: 0,
      helped: 0,
      safe: 0,
      wantsUse: 0,
      wantsTake: 0,
      cool: 0,
      hears: 0,
      pull: null,
      duty: { do: "wait", x: m.home.x, y: m.home.y },
    });
    p.lastX = p.x;
    p.lastY = p.y;
  });
  shine(state, m);
}

function begin(state: State, phase: Phase): void {
  state.phase = phase;
  state.clock = 0;
}

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  if (state.phase === "over") return;
  state.tick++;
  state.clock += STEP;
  switch (state.phase) {
    case "brief":
      if (state.clock - STEP < RULES.lightsOn && state.clock >= RULES.lightsOn) emit({ type: "dark" });
      if (state.clock >= RULES.briefSeconds) {
        begin(state, "play");
        emit({ type: "go" });
      }
      return;
    case "play":
      play(state, inputs, emit);
      return;
    case "saved":
      if (state.clock < RULES.endSeconds) return;
      if (state.depth + 1 >= depths(state)) begin(state, "over");
      else {
        state.depth++;
        enterMine(state);
      }
      return;
    case "lost":
      if (state.clock < RULES.endSeconds) return;
      if (state.retries === 0) begin(state, "over");
      else {
        state.retries--;
        enterMine(state);
      }
      return;
  }
}

function play(state: State, inputs: readonly Input[], emit: Emit): void {
  const m = mine(state);
  state.noises = [];
  state.shown = Math.max(0, state.shown - STEP);
  for (const p of state.players) {
    const input = inputs[p.seat] ?? NO_INPUT;
    p.wantsUse = input.pressedA ? RULES.buffer : Math.max(0, p.wantsUse - STEP);
    p.wantsTake = input.pressedB ? RULES.buffer : Math.max(0, p.wantsTake - STEP);
    p.cool = Math.max(0, p.cool - STEP);
    p.hears = Math.max(0, p.hears - STEP);
    p.safe = Math.max(0, p.safe - STEP);
    walk(state, m, p, input);
  }
  keepApart(state, m);
  carry(state, emit);
  takeAndDrop(state, m, emit);
  for (const p of state.players) if (p.wantsUse > 0 && standing(p) && !p.pull) use(state, m, p, emit);
  tendItems(state, emit);
  pressPlates(state, m, emit);
  floorHazards(state, m, emit);
  if (state.tick % 6 === 0) shine(state, m);
  moveGoat(state, m, emit);
  moveMonsters(state, m, emit);
  helpUp(state, emit);
  if (state.tick % 12 === 1) assignDuties(state, m);

  state.oil = Math.max(0, state.oil - STEP);
  if (state.goat.mode === "home") {
    waitForAll(state, m, emit);
    return;
  }
  const allDown = state.players.every((p) => !standing(p));
  if (!allDown && state.oil > 0) return;
  state.loss = allDown ? "down" : "oil";
  begin(state, "lost");
  emit({ type: "lost", buzz: state.players.map((p) => p.seat) });
}

/** The goat is in the lift. It leaves when everyone is there, or when it has waited long enough. */
function waitForAll(state: State, m: Mine, emit: Emit): void {
  const missing = state.players.filter((p) => !inLift(m, p));
  if (state.leaves < 0) {
    state.leaves = RULES.liftWaits;
    emit({ type: "goatHome", ...m.home });
  }
  const before = Math.ceil(state.leaves);
  state.leaves = missing.length === 0 ? Math.min(state.leaves, 0.6) - STEP : state.leaves - STEP;
  if (missing.length > 0 && Math.ceil(state.leaves) < before) emit({ type: "tick" });
  if (state.leaves > 0) return;
  state.left = missing.map((p) => p.seat);
  state.stars.push(1 + (missing.length === 0 ? 1 : 0) + (state.oil >= state.fullOil * RULES.thrifty ? 1 : 0));
  begin(state, "saved");
  emit({ type: "saved", buzz: state.players.map((p) => p.seat) });
}

// Walking

/** What stops a walker: rock, pits, broken boards and closed doors. */
function solid(state: Readonly<State>, m: Mine, x: number, y: number): boolean {
  const i = at(x, y);
  const kind = m.kind[i];
  if (kind === ROCK || kind === PIT) return true;
  if (kind === BOARDS) return boardGone(state, i);
  return kind === DOOR && (state.doors[m.doors.findIndex((d) => d.x === x && d.y === y)] as number) < 0.6;
}

function walk(state: State, m: Mine, p: Player, { x, y }: Input): void {
  if (p.pull) {
    const { fromX, fromY, toX, toY } = p.pull;
    p.pull.left -= STEP;
    const t = clamp(1 - p.pull.left / RULES.rope.pull, 0, 1);
    p.x = fromX + (toX - fromX) * t;
    p.y = fromY + (toY - fromY) * t;
    p.vx = p.vy = 0;
    if (t >= 1) p.pull = null;
    return;
  }
  const tilt = Math.min(1, Math.hypot(x, y));
  const top = p.down > 0 ? RULES.crawl : p.item >= 0 ? RULES.carry : RULES.run;
  const pace = clamp(STEP / RULES.start, 0, 1);
  const wantX = tilt < 0.12 ? 0 : x * top;
  const wantY = tilt < 0.12 ? 0 : -y * top;
  p.vx += (wantX - p.vx) * pace;
  p.vy += (wantY - p.vy) * pace;
  if (tilt >= 0.12) p.face = Math.atan2(-y, x);
  const fromX = p.x;
  const fromY = p.y;
  slide(state, m, p, p.vx * STEP, p.vy * STEP);
  const moved = Math.hypot(p.x - fromX, p.y - fromY) / STEP;
  if (p.down === 0 && moved > top * RULES.quiet + 0.1) {
    p.stats.noise += STEP;
    // Boots are heard in beats, not all the time.
    if (state.tick % 20 === p.seat)
      state.noises.push({ x: p.x, y: p.y, radius: RULES.stepNoise, seat: p.seat, loud: false });
  }
}

/** Moves a round body through square walls, and helps it round corners. */
export function slide(state: Readonly<State>, m: Mine, p: Spot, dx: number, dy: number): void {
  const r = RULES.size;
  const blocked = (x: number, y: number) =>
    solid(state, m, Math.round(x - r), Math.round(y - r)) ||
    solid(state, m, Math.round(x + r), Math.round(y - r)) ||
    solid(state, m, Math.round(x - r), Math.round(y + r)) ||
    solid(state, m, Math.round(x + r), Math.round(y + r));
  // Whoever is already inside, such as in a closing door, may walk out.
  const stuck = blocked(p.x, p.y);
  const free = (x: number, y: number) =>
    stuck ? !solid(state, m, Math.round(x), Math.round(y)) || far({ x, y }, p) < 1e-9 : !blocked(x, y);
  const freeX = free(p.x + dx, p.y);
  if (freeX) p.x += dx;
  const freeY = free(p.x, p.y + dy);
  if (freeY) p.y += dy;
  // Pushing against a corner: drift towards the opening.
  const nudge = 0.7;
  if (!freeX && Math.abs(dx) > Math.abs(dy)) {
    const middle = Math.round(p.y);
    if (!solid(state, m, Math.round(p.x) + Math.sign(dx), middle)) {
      const move = clamp(middle - p.y, -Math.abs(dx) * nudge, Math.abs(dx) * nudge);
      if (free(p.x, p.y + move)) p.y += move;
    }
  }
  if (!freeY && Math.abs(dy) > Math.abs(dx)) {
    const middle = Math.round(p.x);
    if (!solid(state, m, middle, Math.round(p.y) + Math.sign(dy))) {
      const move = clamp(middle - p.x, -Math.abs(dy) * nudge, Math.abs(dy) * nudge);
      if (free(p.x + move, p.y)) p.x += move;
    }
  }
}

/** People push each other gently and never block a corridor. */
function keepApart(state: State, m: Mine): void {
  const pushes = state.players.map((p) => {
    let x = 0;
    let y = 0;
    for (const q of state.players) {
      if (q === p || q.pull || p.pull) continue;
      const d = far(p, q);
      if (d >= 0.55 || d < 1e-6) continue;
      x += ((p.x - q.x) / d) * (0.55 - d);
      y += ((p.y - q.y) / d) * (0.55 - d);
    }
    return { x, y };
  });
  state.players.forEach((p, n) => {
    const push = pushes[n] as { x: number; y: number };
    if (push.x !== 0 || push.y !== 0)
      slide(state, m, p, clamp(push.x * 0.12, -0.05, 0.05), clamp(push.y * 0.12, -0.05, 0.05));
  });
}

// Things

function carry(state: State, emit: Emit): void {
  for (const item of state.items) {
    const holder = state.players.find((p) => p.seat === item.holder);
    if (holder) {
      item.x = holder.x;
      item.y = holder.y;
      item.face = holder.face;
    }
    if (item.fly) {
      const { fromX, fromY, toX, toY } = item.fly;
      item.fly.left -= STEP;
      const t = clamp(1 - item.fly.left / RULES.bell.fly, 0, 1);
      item.x = fromX + (toX - fromX) * t;
      item.y = fromY + (toY - fromY) * t;
      if (t >= 1) {
        item.fly = null;
        item.rings = RULES.bell.rings;
        emit({ type: "ring", x: item.x, z: item.y, power: 1 });
      }
    }
  }
}

function putDown(state: State, p: Player): void {
  const item = state.items[p.item];
  p.item = -1;
  if (!item) return;
  item.holder = -1;
  // In a pull over a pit nothing may be lost.
  const { x, y } = spotOf(cellOf(p));
  if (mine(state).kind[at(x, y)] === PIT) return;
  item.x = p.x;
  item.y = p.y;
}

/** The nearest thing that somebody could take from where they stand, or -1. */
export function inReach(state: Readonly<State>, p: Readonly<Spot>): number {
  let best = -1;
  let least: number = RULES.reach;
  state.items.forEach((item, n) => {
    if (item.holder >= 0 || item.fly || far(item, p) >= least) return;
    least = far(item, p);
    best = n;
  });
  return best;
}

function takeAndDrop(state: State, m: Mine, emit: Emit): void {
  const wants = state.players.filter((p) => p.wantsTake > 0 && standing(p) && !p.pull);
  if (wants.length === 0) return;
  // Everybody first says what they reach for. Whoever is nearest gets it.
  const claims = wants.map((p) => {
    const item = inReach(state, p);
    return { p, item, least: item < 0 ? RULES.reach : far(state.items[item] as Item, p) };
  });
  for (const { p, item: n, least } of claims) {
    if (claims.some((c) => c.p !== p && c.item === n && n >= 0 && c.least < least)) continue;
    const item = state.items[n];
    if (item && item.holder >= 0) continue;
    if (!item && p.item < 0) continue;
    p.wantsTake = 0;
    const had = p.item;
    if (had >= 0) putDown(state, p);
    if (item) {
      item.holder = p.seat;
      item.rings = 0;
      p.item = n;
      emit({ type: "take", seat: p.seat, x: p.x, z: p.y, text: item.kind, buzz: [p.seat] });
    } else {
      const dropped = state.items[had] as Item;
      if (m.kind[cellOf(dropped)] === BOARDS) {
        dropped.x = p.lastX;
        dropped.y = p.lastY;
      }
      emit({ type: "drop", seat: p.seat, x: p.x, z: p.y, text: dropped.kind });
    }
  }
}

function use(state: State, m: Mine, p: Player, emit: Emit): void {
  const item = state.items[p.item];
  if (item?.kind === "lamp") {
    p.wantsUse = 0;
    item.on = !item.on;
    emit({ type: item.on ? "lampOn" : "lampOff", seat: p.seat, x: p.x, z: p.y });
    return;
  }
  if (item?.kind === "bell") {
    p.wantsUse = 0;
    throwBell(state, m, p, item, emit);
    return;
  }
  if (p.cool > 0) return;
  p.wantsUse = 0;
  if (item?.kind === "rope") throwRope(state, m, p, emit);
  else if (item?.kind === "horn") {
    p.cool = RULES.horn.every;
    p.hears = RULES.horn.every;
    state.shown = RULES.horn.shows;
    for (let i = 0; i < CELLS; i++) if (far(spotOf(i), p) < RULES.horn.radius) state.seen[i] = 1;
    emit({ type: "listen", seat: p.seat, x: p.x, z: p.y });
  } else {
    p.cool = RULES.whistle.every;
    p.stats.bait++;
    state.noises.push({ x: p.x, y: p.y, radius: RULES.whistle.noise, seat: p.seat, loud: true });
    if (state.goat.mode === "free" && far(state.goat, p) < RULES.whistle.noise) {
      state.goat.caller = p.seat;
      state.goat.called = RULES.whistle.calls;
    }
    emit({ type: "whistle", seat: p.seat, x: p.x, z: p.y });
  }
}

function throwBell(state: State, m: Mine, p: Player, bell: Item, emit: Emit): void {
  const open = openDoors(state);
  let to: Spot = { x: p.x, y: p.y };
  for (let d = 0.5; d <= RULES.bell.throws; d += 0.25) {
    const spot = { x: p.x + Math.cos(p.face) * d, y: p.y + Math.sin(p.face) * d };
    if (!sees(m, open, p, spot) || m.kind[cellOf(spot)] === ROCK) break;
    const kind = m.kind[cellOf(spot)];
    if (kind !== PIT && kind !== BOARDS && kind !== DOOR) to = spot;
  }
  p.item = -1;
  bell.holder = -1;
  bell.thrower = p.seat;
  bell.fly = { fromX: p.x, fromY: p.y, toX: to.x, toY: to.y, left: RULES.bell.fly };
  emit({ type: "throw", seat: p.seat, x: p.x, z: p.y });
}

/** The rope catches whatever is nearest in front of you: a friend, the goat or a thing. Also over pits. */
function throwRope(state: State, m: Mine, p: Player, emit: Emit): void {
  p.cool = RULES.rope.every;
  const open = openDoors(state);
  const ahead = { x: Math.cos(p.face), y: Math.sin(p.face) };
  const reach = (q: Spot) => {
    const along = (q.x - p.x) * ahead.x + (q.y - p.y) * ahead.y;
    const aside = Math.abs((q.x - p.x) * ahead.y - (q.y - p.y) * ahead.x);
    return along > 1 && along < RULES.rope.length && aside < RULES.rope.wide && sees(m, open, p, q) ? along : 99;
  };
  const friends = state.players.filter((q) => q !== p && !q.pull).map((q) => ({ far: reach(q), q }));
  const friend = friends.sort((a, b) => a.far - b.far)[0];
  const things = state.items.filter((i) => i.holder < 0 && !i.fly).map((q) => ({ far: reach(q), q }));
  const thing = things.sort((a, b) => a.far - b.far)[0];
  const goat = state.goat.mode === "free" ? reach(state.goat) : 99;
  const least = Math.min(friend?.far ?? 99, thing?.far ?? 99, goat);
  const end = Math.min(least, RULES.rope.length);
  emit({ type: "rope", seat: p.seat, x: p.x, z: p.y, power: end, y: p.face });
  if (least === 99) return;
  const to = { toX: p.x + ahead.x * 0.6, toY: p.y + ahead.y * 0.6 };
  if (solid(state, m, Math.round(to.toX), Math.round(to.toY))) Object.assign(to, { toX: p.x, toY: p.y });
  // The goat never steps off rotten boards by herself, and things would fall with them.
  const onBoards = m.kind[cellOf({ x: to.toX, y: to.toY })] === BOARDS;
  const firm = onBoards ? { x: p.lastX, y: p.lastY } : { x: to.toX, y: to.toY };
  if (friend?.far === least) {
    friend.q.pull = { fromX: friend.q.x, fromY: friend.q.y, ...to, left: RULES.rope.pull };
    if (friend.q.down > 0) p.stats.helps++;
    emit({ type: "pulled", seat: friend.q.seat, x: friend.q.x, z: friend.q.y, buzz: [friend.q.seat] });
  } else if (thing?.far === least) {
    Object.assign(thing.q, firm);
  } else {
    Object.assign(state.goat, firm);
    state.goat.scared = 0;
    emit({ type: "bleat", x: state.goat.x, z: state.goat.y, power: 1 });
  }
}

function tendItems(state: State, emit: Emit): void {
  for (const item of state.items) {
    if (item.rings > 0) {
      const before = Math.ceil(item.rings * 2);
      item.rings = Math.max(0, item.rings - STEP);
      if (Math.ceil(item.rings * 2) < before) {
        state.noises.push({ x: item.x, y: item.y, radius: RULES.bell.noise, seat: item.thrower, loud: true });
        emit({ type: "ring", x: item.x, z: item.y, power: 0.5 });
      }
    }
    item.covered = Math.max(0, item.covered - STEP);
    if (item.kind === "lamp" && item.on && item.covered === 0) {
      const p = state.players.find((q) => q.seat === item.holder);
      if (p) p.stats.lit += STEP;
    }
  }
}

// Plates, doors and the floor

function pressPlates(state: State, m: Mine, emit: Emit): void {
  m.plates.forEach(({ i }, n) => {
    const spot = spotOf(i);
    const on = (p: Spot) => far(p, spot) < 0.62;
    // The bell is the only thing heavy enough.
    const bell = state.items.some((item) => item.kind === "bell" && item.holder < 0 && !item.fly && on(item));
    const holders = state.players.filter(on);
    const pressed = bell || holders.length > 0 || (state.goat.mode !== "tied" && on(state.goat));
    for (const p of holders) p.stats.held += STEP;
    if (pressed !== state.plates[n]) emit({ type: pressed ? "plateDown" : "plateUp", x: spot.x, z: spot.y });
    state.plates[n] = pressed;
  });
  m.doors.forEach((door, n) => {
    const held = door.plates.some((k) => state.plates[k]);
    const was = state.doors[n] as number;
    const inWay = [state.goat, ...state.players].some(
      (p) => Math.abs(p.x - door.x) < 0.8 && Math.abs(p.y - door.y) < 0.8,
    );
    const now = held
      ? Math.min(1, was + RULES.door.opens * STEP)
      : inWay
        ? was
        : Math.max(0, was - RULES.door.closes * STEP);
    if (held && was === 0) emit({ type: "doorOpens", x: door.x, z: door.y });
    if (!held && was > 0 && now === 0) emit({ type: "doorShuts", x: door.x, z: door.y });
    state.doors[n] = now;
  });
}

function floorHazards(state: State, m: Mine, emit: Emit): void {
  for (const p of state.players) {
    if (p.pull) continue;
    const i = cellOf(p);
    const kind = m.kind[i];
    if (kind === BOARDS) {
      if (state.cracks[i] === undefined) {
        state.cracks[i] = RULES.boards;
        emit({ type: "crack", x: p.x, z: p.y });
      }
    } else {
      p.lastX = p.x;
      p.lastY = p.y;
    }
    if (kind === VENT && steam(state, i) > 0) knockDown(state, p, "steam", emit);
  }
  for (const key of Object.keys(state.cracks)) {
    const i = Number(key);
    const left = state.cracks[i] as number;
    if (left === 0) continue;
    state.cracks[i] = Math.max(0, left - STEP);
    if (state.cracks[i] > 0) continue;
    const spot = spotOf(i);
    emit({ type: "boardFalls", x: spot.x, z: spot.y });
    for (const p of state.players) {
      if (p.pull || cellOf(p) !== i) continue;
      p.x = p.lastX;
      p.y = p.lastY;
      p.safe = 0;
      knockDown(state, p, "fall", emit);
    }
  }
}

// Down and up again

export function knockDown(state: State, p: Player, by: string, emit: Emit): void {
  if (p.down > 0 || p.safe > 0 || p.pull) return;
  putDown(state, p);
  p.down = RULES.down;
  p.helped = 0;
  p.vx = p.vy = 0;
  p.stats.falls++;
  state.oil = Math.max(0, state.oil - RULES.spill);
  emit({ type: "down", seat: p.seat, x: p.x, z: p.y, text: by, buzz: [p.seat] });
}

function helpUp(state: State, emit: Emit): void {
  const helpers = state.players.filter((p) => standing(p) && !p.pull);
  for (const p of state.players) {
    if (p.down === 0) continue;
    const near = helpers.filter((q) => far(q, p) < RULES.helpReach);
    p.helped = near.length > 0 ? p.helped + STEP : Math.max(0, p.helped - STEP);
    p.down = Math.max(0, p.down - STEP);
    if (p.helped < RULES.helpSeconds && p.down > 0) continue;
    if (p.down > 0) for (const q of near) q.stats.helps++;
    p.down = 0;
    p.helped = 0;
    p.safe = RULES.safe;
    emit({ type: "up", seat: p.seat, x: p.x, z: p.y, buzz: [p.seat, ...near.map((q) => q.seat)] });
  }
}

// The end

/** Won when the goat came out of the last mine. The stars are the average of all mines. */
export function outcome(state: Readonly<State>): Outcome | null {
  if (state.phase !== "over") return null;
  if (state.stars.length < depths(state)) return { won: false, stars: 0, id: "lost" };
  const stars = Math.floor(state.stars.reduce((a, b) => a + b, 0) / state.stars.length) as 1 | 2 | 3;
  return { won: true, stars, id: state.left.length > 0 ? "someLeft" : "allOut" };
}

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over") return null;
  const stats = (seat: number) => (state.players.find((p) => p.seat === seat) as Player).stats;
  const awards = giveAwards(
    state.players.map((p) => p.seat),
    [
      { id: "helper", value: (s) => stats(s).helps },
      { id: "doorstop", value: (s) => stats(s).held },
      { id: "goatFriend", value: (s) => stats(s).led },
      { id: "lampBearer", value: (s) => stats(s).lit },
      { id: "badgerSnack", value: (s) => stats(s).falls },
      { id: "pathfinder", value: (s) => stats(s).found },
      { id: "loudBoots", value: (s) => stats(s).noise },
      { id: "whistler", value: (s) => stats(s).bait },
    ],
    "goodCompany",
  );
  // The screens show no scores for a team. The number only puts the most helpful first.
  return rank(
    state.players.map(({ seat, stats: s }) => ({
      seat,
      score: s.helps * 5 + Math.round(s.held / 3 + s.led / 2 + s.lit / 6 + s.found / 10),
      award: awards.get(seat) as string,
    })),
  );
}
