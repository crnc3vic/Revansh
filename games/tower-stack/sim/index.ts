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
import { type Body, overlaps, simulate } from "./physics.ts";
import { BELT, PIECES, type Piece } from "./pieces.ts";
import { RULES } from "./rules.ts";
import { DECK, deckCorners, decks, GAP, SCALES, type SiteId, shuntAt } from "./sites.ts";

export type Phase = "ready" | "play" | "settle" | "payout" | "over";

export interface Block extends Body {
  seat: number;
  piece: number;
  /** "air" until it first touches the tower, "lost" once it has touched the platform. */
  where: "air" | "tower" | "lost";
  /** Seconds on the tower. It pays for the first time at `firmSeconds`. */
  stood: number;
  /** Seconds since it was lost. */
  gone: number;
}

export interface Player {
  seat: number;
  /** Points from finished rounds. */
  score: number;
  /** The same before rounding. Decides a tie. */
  exact: number;
  /** What the pieces that stand now are worth. */
  standing: number;
  x: number;
  vx: number;
  /** Row of the hook, 0 is the lowest. */
  row: number;
  /** Quarter turns, and the angle that follows them. */
  turn: number;
  angle: number;
  /** Place on the belt. Everyone gets the same pieces in the same order. */
  taken: number;
  /** Seconds until the next piece hangs on the hook. */
  wait: number;
  /** When the belt brings the next piece, in seconds of the round. */
  due: number;
  /** Seconds that the piece has been in hand. */
  held: number;
  /** Seconds that a press on Drop is still good for. */
  wants: number;
  stats: { bells: number; lost: number; wrecked: number; best: number; stood: number; dropped: number };
}

export interface State {
  rng: Rng;
  phase: Phase;
  /** Seconds left in the phase. */
  clock: number;
  /** Seconds since the round began to play. */
  time: number;
  steps: number;
  round: number;
  sites: SiteId[];
  quick: boolean;
  /** Half the width of the base. */
  half: number;
  bell: number;
  /** The piece that holds the bell line, and for how long. */
  ringing: { id: number; seconds: number } | null;
  /** How the last round ended. */
  rung: number | null;
  belt: number[];
  players: Player[];
  bases: Body[];
  blocks: Block[];
  memory: number[];
  nextId: number;
  /** Height of the lowest row of hooks. */
  lift: number;
  /** Top of the tower in columns of `COLUMN`, from `-edge` to `edge`. Below 0 is nothing. */
  skyline: number[];
  edge: number;
  lastLanding: { seat: number; time: number };
  recentLosses: number[];
}

export const COLUMN = 0.4;
const FLOOR_ID = 1000;
const NOTHING = -9;

export const pieceOf = (state: Readonly<State>, p: Readonly<Player>): Piece =>
  PIECES[state.belt[p.taken % state.belt.length] as number] as Piece;
export const upcoming = (state: Readonly<State>, p: Readonly<Player>): Piece =>
  PIECES[state.belt[(p.taken + 1) % state.belt.length] as number] as Piece;

export const siteOf = (state: Readonly<State>): SiteId => state.sites[state.round] as SiteId;
export const hookY = (state: Readonly<State>, p: Readonly<Player>): number => state.lift + p.row * RULES.hookRow;
/** What a standing piece pays. */
export const worth = (block: Readonly<Block>): number => Math.max(1, Math.round(block.y));
export const rows = (players: number): number => Math.min(4, Math.ceil(players / 2));
/** How far a hook can go to each side. */
export const reach = (state: Readonly<State>): number =>
  state.half + (siteOf(state) === "carts" ? GAP / 2 : 0) + RULES.hookOver;

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const quick = setup.length === "quick";
  const others = shuffle<SiteId>(
    rng,
    quick ? ["trolley", "carts", "shunter", "scales"] : ["carts", "shunter", "scales"],
  );
  const half = RULES.base + (setup.seats.length - 2) * RULES.basePerPlayer;
  const state: State = {
    rng,
    phase: "ready",
    clock: 0,
    time: 0,
    steps: 0,
    round: 0,
    sites: quick ? others.slice(0, 1) : (["trolley", ...others].slice(0, RULES.rounds) as SiteId[]),
    quick,
    half,
    bell: 0,
    ringing: null,
    rung: null,
    belt: [],
    // A random order, so that rows and places do not depend on the seat.
    players: shuffle(rng, setup.seats).map(({ id }) => ({
      seat: id,
      score: 0,
      exact: 0,
      standing: 0,
      x: 0,
      vx: 0,
      row: 0,
      turn: 0,
      angle: 0,
      taken: 0,
      wait: 0,
      due: 0,
      held: 0,
      wants: 0,
      stats: { bells: 0, lost: 0, wrecked: 0, best: 0, stood: 0, dropped: 0 },
    })),
    bases: [],
    blocks: [],
    memory: [],
    nextId: 1,
    lift: 0,
    skyline: [],
    edge: 0,
    lastLanding: { seat: -1, time: -9 },
    recentLosses: [],
  };
  startRound(state);
  return state;
}

function startRound(state: State): void {
  const { players, rng, half, round } = state;
  const site = siteOf(state);
  state.phase = "ready";
  state.clock = RULES.readySeconds;
  state.time = 0;
  const line = state.quick ? RULES.bellQuick : (RULES.bell[round] as number);
  state.bell =
    line + Math.max(0, players.length - 4) * RULES.bellPerPlayer - (site === "scales" ? RULES.bellScales : 0);
  state.ringing = null;
  state.rung = null;
  state.belt = [...shuffle(rng, BELT), ...shuffle(rng, BELT), ...shuffle(rng, BELT)];
  state.blocks = [];
  state.memory = [];
  state.nextId = 1;
  state.lift = RULES.hookGap;
  state.lastLanding = { seat: -1, time: -9 };
  state.recentLosses = [];
  state.bases = decks(site, half).map((deck, i) => ({
    ...still(FLOOR_ID + 1 + i, deckCorners(deck.half)),
    x: deck.x,
    y: -DECK / 2,
    grip: RULES.firmGrip,
    group: 1,
    ...(site === "scales" ? { ii: 1 / SCALES.inertia, spring: SCALES.stiffness * half } : {}),
  }));
  state.edge = reach(state);
  const count = rows(players.length);
  players.forEach((p, i) => {
    const place = (i + round) % players.length;
    p.row = place % count;
    // Everyone starts over the base, spread out.
    p.x = ((place + 0.5) / players.length - 0.5) * 2 * (half + 2.5);
    p.vx = 0;
    p.turn = p.angle = p.taken = p.wait = p.due = p.held = p.wants = 0;
    p.standing = 0;
  });
  measure(state);
}

const still = (id: number, corners: Body["corners"]): Body => ({
  id,
  corners,
  radius: Math.max(...corners.map(([x, y]) => Math.hypot(x, y))),
  x: 0,
  y: 0,
  angle: 0,
  vx: 0,
  vy: 0,
  spin: 0,
  im: 0,
  ii: 0,
  group: 0,
  grip: 0,
  spring: 0,
});

const FLOOR: Body = {
  ...still(FLOOR_ID, [
    [-60, -1],
    [60, -1],
    [60, 1],
    [-60, 1],
  ]),
  y: RULES.floor - 1,
};

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  if (state.phase === "over") return;
  state.steps++;
  const before = Math.ceil(state.clock);
  state.clock -= STEP;
  if (state.phase === "payout") {
    if (state.clock <= 0) {
      if (state.round + 1 >= state.sites.length) state.phase = "over";
      else {
        state.round++;
        startRound(state);
        emit({ type: "round" });
      }
    }
    return;
  }
  const playing = state.phase === "play";
  if (state.phase !== "settle") for (const p of state.players) steer(state, p, inputs[p.seat] ?? NO_INPUT, emit);
  if (playing) drop(state, emit);
  if (state.phase !== "ready") move(state, emit);
  if (state.steps % 4 === 0) measure(state);
  if (playing) watchBell(state, emit);
  const now = Math.ceil(state.clock);
  if (state.phase === "play" && now !== before && now <= 10 && now > 0) emit({ type: "tick", power: 1 - now / 10 });
  if (state.clock > 0) return;
  if (state.phase === "ready") {
    state.phase = "play";
    state.clock = RULES.playSeconds;
    emit({ type: "go" });
  } else if (state.phase === "play") {
    state.phase = "settle";
    state.clock = RULES.settleSeconds;
    emit({ type: "closed" });
  } else if (state.phase === "settle") pay(state, null, emit);
}

function steer(state: State, p: Player, input: Input, emit: Emit): void {
  p.vx += (clamp(input.x, -1, 1) * RULES.hookSpeed - p.vx) * damp(RULES.hookGrip, STEP);
  const x = p.x + p.vx * STEP;
  p.x = clamp(x, -state.edge, state.edge);
  if (p.x !== x) p.vx = 0;
  p.wants = Math.max(0, p.wants - STEP);
  if (p.wait > 0) {
    p.wait -= STEP;
    if (p.wait <= 0) {
      p.wait = 0;
      p.held = 0;
      emit({ type: "deal", seat: p.seat, x: p.x });
    }
  } else p.held += STEP;
  if (input.pressedA && p.wait === 0) {
    p.turn++;
    emit({ type: "turn", seat: p.seat, x: p.x });
  }
  p.angle = Math.min(p.turn * (Math.PI / 2), p.angle + RULES.turnSpeed * STEP);
  if (input.pressedB) p.wants = p.wait === 0 ? RULES.waitForWay : RULES.buffer;
}

function drop(state: State, emit: Emit): void {
  // Everybody is asked first, in an order that changes, so that no seat gets the free way more often.
  const { players } = state;
  const beat = RULES.nextBase + players.length * RULES.nextPerPlayer;
  for (let i = 0; i < players.length; i++) {
    const p = players[(i + state.steps) % players.length] as Player;
    if (p.wants <= 0 || p.wait > 0) continue;
    const index = state.belt[p.taken % state.belt.length] as number;
    const piece = PIECES[index] as Piece;
    const block: Block = {
      id: state.nextId,
      seat: p.seat,
      piece: index,
      where: "air",
      stood: 0,
      gone: 0,
      corners: piece.corners,
      radius: piece.radius,
      x: p.x,
      y: hookY(state, p),
      angle: (p.turn % 4) * (Math.PI / 2),
      vx: 0,
      vy: -RULES.fallSpeed * 0.3,
      spin: 0,
      im: 1 / piece.mass,
      ii: 1 / piece.inertia,
      group: 1,
      grip: 0,
      spring: 0,
    };
    if (state.blocks.some((other) => other.where === "air" && overlaps(block, other))) continue;
    state.nextId = (state.nextId % (FLOOR_ID - 1)) + 1;
    state.blocks.push(block);
    p.wants = 0;
    p.due = Math.max(p.due, state.time - beat * RULES.nextStored) + beat;
    p.wait = Math.max(RULES.nextSoonest, p.due - state.time);
    p.turn = p.angle = 0;
    p.taken++;
    p.stats.dropped++;
    emit({ type: "drop", seat: p.seat, x: block.x, y: block.y });
  }
}

function move(state: State, emit: Emit): void {
  state.time += STEP;
  const site = siteOf(state);
  const from = state.time - STEP;
  RULES.trains.forEach((at, i) => {
    if (from < at - RULES.trainWarning && state.time >= at - RULES.trainWarning) emit({ type: "warning" });
    if (from < at && state.time >= at) emit({ type: "train", power: (i + 1) / RULES.trains.length });
  });
  // The Shunter stops with the clock, so that the last seconds are only about the tower.
  const roll = site === "shunter" && state.phase === "play" ? shuntAt(state.time) - shuntAt(from) : 0;
  const pace = (roll + shakeAt(state.time) - shakeAt(from)) / STEP;
  for (const base of state.bases) base.vx = pace;
  const { blocks } = state;
  const landed: { block: Block; speed: number }[] = [];
  const speeds = blocks.map((b) => Math.hypot(b.vx, b.vy));
  const world = { bodies: [FLOOR, ...state.bases, ...blocks], memory: state.memory };
  simulate(world, STEP, RULES, (a, b) => {
    // The later body is always a piece.
    const piece = b as Block;
    if (a === FLOOR) {
      if (piece.where !== "lost") lose(state, piece, emit);
      return;
    }
    const other = "where" in a ? (a as Block) : null;
    if (piece.where === "air" && (!other || other.where === "tower")) land(piece);
    else if (other?.where === "air" && piece.where === "tower") land(other);
  });
  function land(block: Block): void {
    block.where = "tower";
    landed.push({ block, speed: speeds[blocks.indexOf(block)] as number });
  }
  const base = state.bases[0] as Body;
  if (site === "scales") {
    const tilt = clamp(base.angle, -SCALES.tilt, SCALES.tilt);
    if (tilt !== base.angle) {
      base.angle = tilt;
      base.spin = 0;
    }
  }
  for (const { block, speed } of landed) {
    if (block.where !== "tower") continue;
    state.lastLanding = { seat: block.seat, time: state.time };
    emit({
      type: "land",
      seat: block.seat,
      x: block.x,
      y: block.y,
      power: clamp((speed / RULES.fallSpeed) * Math.sqrt(1 / block.im / 5), 0, 1),
      buzz: [block.seat],
    });
  }
  let removed = false;
  for (const block of blocks) {
    if (block.where === "tower") {
      const before = block.stood;
      block.stood += STEP;
      if (before < RULES.firmSeconds && block.stood >= RULES.firmSeconds) firm(state, block, emit);
    } else if (block.where === "lost") {
      block.gone += STEP;
      if (block.gone > RULES.lostSeconds) removed = true;
    }
  }
  if (removed) state.blocks = blocks.filter((b) => b.gone <= RULES.lostSeconds);
}

/** A piece that has stood for a moment pays for the first time. */
function firm(state: State, block: Block, emit: Emit): void {
  const owner = state.players.find((p) => p.seat === block.seat) as Player;
  const points = worth(block);
  block.grip = RULES.firmGrip;
  owner.score += points;
  owner.exact += Math.max(0, block.y);
  emit({ type: "firm", seat: block.seat, x: block.x, y: block.y, text: `+${points}` });
}

/** Sideways place of the base while a train passes. The strength swells and fades. */
export function shakeAt(time: number): number {
  for (let i = 0; i < RULES.trains.length; i++) {
    const t = time - (RULES.trains[i] as number);
    if (t <= 0 || t >= RULES.trainSeconds) continue;
    const swell = Math.sin((t / RULES.trainSeconds) * Math.PI);
    return Math.sin(t * RULES.trainHertz * Math.PI * 2) * swell * (RULES.trainShake[i] as number);
  }
  return 0;
}

function lose(state: State, block: Block, emit: Emit): void {
  const stood = block.where === "tower";
  block.where = "lost";
  // It still meets the platform, and nothing else.
  block.group = 2;
  const find = (seat: number) => state.players.find((p) => p.seat === seat);
  const owner = find(block.seat);
  if (owner) owner.stats.lost++;
  emit({ type: "lost", seat: block.seat, x: block.x, y: RULES.floor, buzz: [block.seat] });
  if (!stood) return;
  const { lastLanding, time } = state;
  if (lastLanding.seat !== block.seat && time - lastLanding.time < 3) {
    const culprit = find(lastLanding.seat);
    if (culprit) culprit.stats.wrecked++;
  }
  state.recentLosses = [...state.recentLosses.filter((t) => time - t < RULES.toppleSeconds), time];
  if (state.recentLosses.length === RULES.toppleCount)
    emit({ type: "topple", seat: lastLanding.seat, x: block.x, y: 0, power: 1 });
}

/** Outline of the tower, value of what stands, and height of the hooks. */
function measure(state: State): void {
  const { edge, skyline, players } = state;
  const columns = Math.ceil((edge * 2) / COLUMN);
  skyline.length = columns;
  skyline.fill(NOTHING);
  let top = 0;
  for (const base of state.bases) raise(state, base);
  for (const p of players) p.standing = 0;
  for (const block of state.blocks) {
    if (block.where !== "tower") continue;
    top = Math.max(top, raise(state, block));
    const owner = players.find((p) => p.seat === block.seat);
    if (owner) owner.standing += worth(block);
  }
  state.lift += (Math.max(top + RULES.hookGap, RULES.hookGap) - state.lift) * damp(RULES.liftRate, STEP * 4);
}

function raise(state: State, body: Readonly<Body>): number {
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);
  const n = body.corners.length;
  let top = Number.NEGATIVE_INFINITY;
  const at = (i: number): [number, number] => {
    const [cx, cy] = body.corners[i % n] as readonly [number, number];
    return [body.x + cx * cos - cy * sin, body.y + cx * sin + cy * cos];
  };
  let [x1, y1] = at(0);
  for (let i = 1; i <= n; i++) {
    const [x2, y2] = at(i);
    top = Math.max(top, y2);
    // Upper edges run from right to left.
    if (x2 < x1 - 1e-6) {
      const from = Math.max(0, Math.ceil((x2 + state.edge) / COLUMN - 0.5));
      const to = Math.min(state.skyline.length - 1, Math.floor((x1 + state.edge) / COLUMN - 0.5));
      for (let c = from; c <= to; c++) {
        const x = (c + 0.5) * COLUMN - state.edge;
        const y = y1 + ((y2 - y1) * (x - x1)) / (x2 - x1);
        if (y > (state.skyline[c] as number)) state.skyline[c] = Math.round(y * 1000) / 1000;
      }
    }
    x1 = x2;
    y1 = y2;
  }
  return top;
}

export const topOf = (body: Readonly<Body>): number => {
  let top = Number.NEGATIVE_INFINITY;
  for (const [cx, cy] of body.corners)
    top = Math.max(top, body.y + cx * Math.sin(body.angle) + cy * Math.cos(body.angle));
  return top;
};

function watchBell(state: State, emit: Emit): void {
  const most = RULES.calm + carried(state);
  const holds = (b: Block) =>
    b.where === "tower" && Math.hypot(b.vx, b.vy) + Math.abs(b.spin) <= most && topOf(b) >= state.bell;
  const holding = state.blocks.filter(holds);
  // The first piece at the line keeps its claim, so a late drop on top of it cannot steal the bell.
  // Of several new ones the highest counts, not the first in the list.
  const first = holding.find((b) => b.id === state.ringing?.id);
  const best = first ?? holding.reduce<Block | null>((a, b) => (!a || topOf(b) > topOf(a) ? b : a), null);
  if (!best) {
    state.ringing = null;
    return;
  }
  const high = topOf(best);
  if (!state.ringing) emit({ type: "touch", seat: best.seat, x: best.x, y: high });
  state.ringing = { id: best.id, seconds: (first ? (state.ringing?.seconds ?? 0) : 0) + STEP };
  if (state.ringing.seconds < RULES.bellHold) return;
  const owner = state.players.find((p) => p.seat === best.seat) as Player;
  owner.stats.bells++;
  state.rung = owner.seat;
  emit({ type: "bell", seat: owner.seat, x: best.x, y: high, power: 1, buzz: state.players.map((p) => p.seat) });
  pay(state, owner, emit);
}

/** Speed that every piece has because the base itself moves. */
const carried = (state: Readonly<State>) => Math.abs(state.bases[0]?.vx ?? 0);

function pay(state: State, ringer: Player | null, emit: Emit): void {
  measure(state);
  state.phase = "payout";
  state.clock = RULES.payoutSeconds;
  for (const p of state.players) {
    for (const block of state.blocks) {
      if (block.seat !== p.seat || block.where !== "tower") continue;
      p.exact += Math.max(0, block.y);
      p.stats.stood++;
      p.stats.best = Math.max(p.stats.best, block.y);
    }
    const bonus = p === ringer ? RULES.bellBonus : 0;
    p.score += p.standing + bonus;
    p.exact += bonus;
  }
  emit({ type: "pay", text: ringer ? "bell" : "clock" });
}

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over") return null;
  const of = (seat: number) => (state.players.find((p) => p.seat === seat) as Player).stats;
  const awards = giveAwards(
    state.players.map((p) => p.seat),
    [
      { id: "bells", value: (s) => of(s).bells * 1.5 },
      { id: "highest", value: (s) => of(s).best ** 3 },
      { id: "wrecked", value: (s) => of(s).wrecked },
      { id: "steady", value: (s) => (of(s).stood / Math.max(1, of(s).dropped)) ** 3 },
      { id: "busy", value: (s) => of(s).dropped ** 3 },
      { id: "lost", value: (s) => of(s).lost },
      { id: "solid", value: (s) => of(s).stood ** 2 },
    ],
    "other",
  );
  return rank(
    state.players.map((p) => ({
      seat: p.seat,
      score: p.score,
      tiebreak: p.exact,
      award: awards.get(p.seat) as string,
    })),
  );
}
