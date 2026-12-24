import {
  chosen,
  clamp,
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
import { type Body, moveBody, newBody, type Shelf } from "./body.ts";
import {
  AIM,
  type Cells,
  cellAt,
  cellsOf,
  fits,
  HAZARDS,
  HELPERS,
  KINDS,
  type Kind,
  mothAt,
  type Piece,
  pegRange,
  pegsAt,
  shelfAt,
  sizeOf,
  under,
} from "./pieces.ts";
import { type Box, ROOMS, type Room, roomAt, touches } from "./rooms.ts";
import { HIGH, MORE_HAZARDS, OPTIONS, PULL, ROUNDS, RULES, TIMES, WIDE } from "./rules.ts";

export type Phase = "pick" | "place" | "set" | "race" | "tally" | "over";
/** `run` can still finish, `limp` is out but may slide, `home` is in the drawer. */
export type Status = "run" | "limp" | "home";
export type Reason = "finish" | "first" | "second" | "third" | "only" | "caught" | "button" | "comeback" | "slide";
/** How a round ended: too easy, too hard, or with points. */
export type Verdict = "easy" | "hard" | "scored";
export type Cause = "pit" | "moth" | "cactus" | "iron" | "pegs" | "dryer";

export interface Gain {
  reason: Reason;
  points: number;
}

export interface Player {
  seat: number;
  score: number;
  body: Body;
  status: Status;
  /** Seconds until a sock that fell comes back limp. */
  away: number;
  /** Id of the button that this sock carries, or -1. */
  button: number;
  /** Order of arrival in this round, from 1, or 0. Equal when they arrive in the same step. */
  arrived: number;
  slid: boolean;
  /** Seats of others that this player's things caught in this round. */
  caught: number[];
  /** Rounds in a row without reaching the drawer. */
  fails: number;
  gains: Gain[];
  /** False for those who cannot win a duel. They run along limp. */
  plays: boolean;

  // Building
  cx: number;
  cy: number;
  turn: number;
  /** What this player holds and has not put down yet. */
  holds: Kind | null;
  done: boolean;
  /** The cell where it would go, and whether it may. */
  gx: number;
  gy: number;
  fits: boolean;
  /** `stamp` and turn that `fits` was worked out for. */
  seen: number;

  // For the awards
  finishes: number;
  catches: number;
  own: number;
  slides: number;
  buttons: number;
  drops: number;
  wallJumps: number;
}

export interface Offer {
  kind: Kind;
  x: number;
  y: number;
  /** Seat that took it, or -1. */
  by: number;
}

export interface Ball {
  id: number;
  from: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
}

/** What an iron does: 0 waits, 1 trembles, 2 falls, 3 rests, 4 goes back up. */
export interface Iron {
  id: number;
  phase: 0 | 1 | 2 | 3 | 4;
  /** How far it hangs below its hook. */
  down: number;
  speed: number;
  wait: number;
}

export interface State {
  seed: number;
  rng: Rng;
  rounds: number;
  round: number;
  /** Points that end the match, or null when only the rounds count. */
  target: number | null;
  times: { pick: number; place: number; race: number };
  /** Added to the share of hazards in every pile. */
  moreHazards: number;
  pull: number;
  room: number;
  flip: boolean;
  phase: Phase;
  clock: number;
  /** Seconds since the race began. */
  time: number;
  players: Player[];
  offers: Offer[];
  pieces: Piece[];
  irons: Iron[];
  balls: Ball[];
  nextId: number;
  /** Counts changes of the room. */
  stamp: number;
  verdict: Verdict | null;
  /** The last run between those who are level. */
  duel: boolean;
  champion: number | null;
}

export const roomOf = (state: Readonly<State>): Room => roomAt(state.room, state.flip);

/** Worked out from the state alone, and kept until the room changes. */
interface Known {
  stamp: number;
  cells: Cells;
  ranges: Map<number, number>;
  drops: Map<number, number>;
}
const known = new WeakMap<Readonly<State>, Known>();

export function layout(state: Readonly<State>): Known {
  let k = known.get(state);
  if (k?.stamp !== state.stamp) {
    const room = roomOf(state);
    const cells = cellsOf(room, state.pieces);
    k = { stamp: state.stamp, cells, ranges: new Map(), drops: new Map() };
    for (const p of state.pieces) {
      if (p.kind === "pegs") k.ranges.set(p.id, pegRange(p, cells, room));
      if (p.kind === "iron") k.drops.set(p.id, dropOf(p, cells));
    }
    known.set(state, k);
  }
  return k;
}

/** How far an iron can fall. */
function dropOf(p: Piece, cells: Cells): number {
  let n = 0;
  while (p.y - n - 1 >= -2 && cellAt(cells, p.x, p.y - n - 1) === 0 && cellAt(cells, p.x + 1, p.y - n - 1) === 0) n++;
  return n;
}

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const { target, time, things, gravity } = chosen(OPTIONS, setup.options);
  // Not the room of the last matches, as long as there is another one.
  const seen = setup.seen ?? [];
  const ago = ROOMS.map((r) => seen.lastIndexOf(r.id));
  const fresh = ROOMS.map((_, i) => i).filter((i) => ago[i] === Math.min(...ago));
  const state: State = {
    seed: setup.seed,
    rng,
    rounds: setup.length === "quick" ? RULES.quickRounds : ROUNDS[target],
    round: 0,
    target: setup.length === "quick" ? null : Number(target),
    times: TIMES[time],
    moreHazards: MORE_HAZARDS[things],
    pull: PULL[gravity],
    room: fresh[randInt(rng, fresh.length)] as number,
    flip: rand(rng) < 0.5,
    phase: "pick",
    clock: TIMES[time].pick,
    time: 0,
    offers: [],
    pieces: [],
    irons: [],
    balls: [],
    nextId: 1,
    stamp: 1,
    verdict: null,
    duel: false,
    champion: null,
    players: setup.seats.map(({ id }) => ({
      seat: id,
      score: 0,
      body: newBody(0, 0, 1, PULL[gravity]),
      status: "run",
      away: 0,
      button: -1,
      arrived: 0,
      slid: false,
      caught: [],
      fails: 0,
      gains: [],
      plays: true,
      cx: 0,
      cy: 0,
      turn: 0,
      holds: null,
      done: false,
      gx: 0,
      gy: 0,
      fits: false,
      seen: -1,
      finishes: 0,
      catches: 0,
      own: 0,
      slides: 0,
      buttons: 0,
      drops: 0,
      wallJumps: 0,
    })),
  };
  startPick(state);
  return state;
}

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  const before = state.clock;
  state.clock -= STEP;
  const ticking = state.phase === "pick" || state.phase === "place" || state.phase === "race";
  if (ticking && before <= 5 && before > 0 && Math.ceil(before) !== Math.ceil(state.clock))
    emit({ type: "tick", power: Math.ceil(state.clock) / 5 });
  switch (state.phase) {
    case "pick":
      pick(state, inputs, emit);
      break;
    case "place":
      place(state, inputs, emit);
      break;
    case "set":
      if (state.clock <= 0) {
        state.phase = "race";
        state.clock = state.duel ? RULES.duelSeconds : state.times.race;
        emit({ type: "go" });
      }
      break;
    case "race":
      race(state, inputs, emit);
      break;
    case "tally":
      settle(state);
      if (state.clock <= 0) nextRound(state, emit);
      break;
    case "over":
      settle(state);
      break;
  }
}

// ---- Picking

const shareOfHazards = (state: State) =>
  state.verdict === "easy" ? 0.85 : state.verdict === "hard" ? 0.12 : state.verdict === null ? 0.65 : 0.55;

function startPick(state: State): void {
  state.phase = "pick";
  state.clock = state.times.pick;
  const { rng, players } = state;
  const count = Math.min(10, players.length + 2);
  const kinds: Kind[] = [];
  const few = (k: Kind) => kinds.filter((o) => o === k).length < (count > 6 ? 2 : 1);
  // Scissors once there is something to cut, and one more pair for a room that is full or was too hard.
  if (state.pieces.length > 3) kinds.push("scissors");
  if (state.pieces.length > 12 || (state.pieces.length > 3 && state.verdict === "hard")) kinds.push("scissors");
  const share = clamp(shareOfHazards(state) + state.moreHazards, 0, 1);
  // There is always something of both.
  const forced: (readonly Kind[])[] = [HAZARDS, HELPERS];
  while (kinds.length < count) {
    const from = forced.pop() ?? (rand(rng) < share ? HAZARDS : HELPERS);
    const kind = from[randInt(rng, from.length)] as Kind;
    if (few(kind)) kinds.push(kind);
  }
  const mixed = shuffle(rng, kinds);
  const upper = Math.ceil(count / 2);
  state.offers = mixed.map((kind, i) => {
    const row = i < upper ? 0 : 1;
    const inRow = row === 0 ? upper : count - upper;
    const at = row === 0 ? i : i - upper;
    return { kind, x: WIDE / 2 + (at - (inRow - 1) / 2) * 5, y: row === 0 ? 9.6 : 5.6, by: -1 };
  });
  shuffle(rng, players).forEach((p, i) => {
    p.cx = WIDE / 2 + (i - (players.length - 1) / 2) * 2.4;
    p.cy = 2.2;
    p.holds = null;
    p.done = false;
    p.turn = 0;
    p.gains = [];
  });
}

function moveCursor(p: Player, i: Input): void {
  const size = Math.min(1, Math.hypot(i.x, i.y));
  const pace = RULES.cursorSlow * size + (RULES.cursorFast - RULES.cursorSlow) * size ** 3;
  p.cx = clamp(p.cx + i.x * pace * STEP, 0.5, WIDE - 0.5);
  p.cy = clamp(p.cy + i.y * pace * STEP, 0.5, HIGH - 0.5);
}

/** The thing that this player's hand is over, or -1. */
export function reach(state: Readonly<State>, p: Readonly<Player>): number {
  let best = -1;
  let least: number = RULES.grab;
  state.offers.forEach((o, i) => {
    const d = Math.hypot(o.x - p.cx, o.y - p.cy);
    if (o.by < 0 && d < least) [best, least] = [i, d];
  });
  return best;
}

/** In a race for the same thing, whoever is behind gets it. */
const byNeed = (state: State, players: Player[]) =>
  players.length < 2 ? players : shuffle(state.rng, players).sort((a, b) => a.score - b.score);

function pick(state: State, inputs: readonly Input[], emit: Emit): void {
  const { players } = state;
  const wanting = players.filter((p) => {
    if (p.holds) return false;
    const i = inputs[p.seat] ?? NO_INPUT;
    moveCursor(p, i);
    return i.pressedA;
  });
  const take = (p: Player, index: number) => {
    const o = state.offers[index];
    if (!o) return;
    o.by = p.seat;
    p.holds = o.kind;
    emit({ type: "take", seat: p.seat, x: o.x, y: o.y, text: o.kind, buzz: [p.seat] });
  };
  const wishes = byNeed(state, wanting).map((p) => ({ p, index: reach(state, p) }));
  for (const { p, index } of wishes) if ((state.offers[index]?.by ?? 0) < 0) take(p, index);
  if (state.clock <= 0) {
    for (const p of byNeed(state, players)) {
      if (p.holds) continue;
      const free = state.offers.map((_, i) => i).filter((i) => (state.offers[i] as Offer).by < 0);
      const far = (i: number) => Math.hypot((state.offers[i] as Offer).x - p.cx, (state.offers[i] as Offer).y - p.cy);
      take(
        p,
        free.reduce((a, b) => (far(b) < far(a) ? b : a)),
      );
    }
  }
  if (players.every((p) => p.holds)) startPlace(state, emit);
}

// ---- Placing

function startPlace(state: State, emit: Emit): void {
  state.phase = "place";
  state.clock = state.times.place;
  const n = state.players.length;
  shuffle(state.rng, state.players).forEach((p, i) => {
    p.cx = WIDE / 2 + (i - (n - 1) / 2) * 3;
    p.cy = i % 2 === 0 ? 7.5 : 10;
    p.seen = -1;
    aim(state, p);
  });
  emit({ type: "place" });
}

/** Works out where the held thing would go. */
function aim(state: State, p: Player): void {
  if (!p.holds) return;
  const [w, h] = sizeOf(p.holds, p.turn);
  const gx = clamp(Math.round(p.cx - w / 2), 0, WIDE - w);
  const gy = clamp(Math.round(p.cy - h / 2), 0, HIGH - h);
  const seen = state.stamp * 8 + p.turn;
  if (gx === p.gx && gy === p.gy && seen === p.seen) return;
  p.gx = gx;
  p.gy = gy;
  p.seen = seen;
  p.fits = fits(roomOf(state), state.pieces, asPiece(p));
}

const asPiece = (p: Readonly<Player>) => ({ kind: p.holds as Kind, x: p.gx, y: p.gy, turn: p.turn });

function place(state: State, inputs: readonly Input[], emit: Emit): void {
  const pressing: Player[] = [];
  for (const p of state.players) {
    if (p.done || !p.holds) continue;
    const i = inputs[p.seat] ?? NO_INPUT;
    moveCursor(p, i);
    if (i.pressedB && KINDS[p.holds].turns > 1) {
      p.turn = (p.turn + 1) % KINDS[p.holds].turns;
      emit({ type: "turn", seat: p.seat, x: p.cx, y: p.cy });
    }
    aim(state, p);
    if (i.pressedA) pressing.push(p);
  }
  const late = state.clock <= 0;
  const order = late ? state.players.filter((p) => !p.done) : pressing;
  if (order.length > 0) {
    for (const p of byNeed(state, order)) {
      // The one before may have taken the spot.
      aim(state, p);
      if (late && !p.fits) nearest(state, p);
      if (p.fits) putDown(state, p, emit);
      else if (late) {
        p.done = true;
        emit({ type: "lost", seat: p.seat, x: p.cx, y: p.cy });
      } else emit({ type: "refused", seat: p.seat, x: p.cx, y: p.cy, buzz: [p.seat] });
    }
  }
  const left = state.players.filter((p) => !p.done).length;
  if (left === 0) startSet(state, emit);
  // The others do not wait long for the last one.
  else if (left === 1) state.clock = Math.min(state.clock, RULES.lastPlace);
}

/** The free spot next to the hand, for those who ran out of time. */
function nearest(state: State, p: Player): void {
  const room = roomOf(state);
  const [w, h] = sizeOf(p.holds as Kind, p.turn);
  const [x0, y0] = [p.gx, p.gy];
  const spots: [number, number, number][] = [];
  for (let y = 0; y <= HIGH - h; y++)
    for (let x = 0; x <= WIDE - w; x++) spots.push([x, y, Math.hypot(x - x0, y - y0)]);
  spots.sort((a, b) => a[2] - b[2]);
  for (const [x, y] of spots) {
    if (!fits(room, state.pieces, { ...asPiece(p), x, y })) continue;
    p.gx = x;
    p.gy = y;
    p.fits = true;
    return;
  }
}

function putDown(state: State, p: Player, emit: Emit): void {
  const spot = asPiece(p);
  const [w, h] = sizeOf(spot.kind, spot.turn);
  const at = { seat: p.seat, x: p.gx + w / 2, y: p.gy + h / 2, text: spot.kind, buzz: [p.seat] };
  p.done = true;
  if (spot.kind === "scissors") {
    const cut = under(state.pieces, p.gx, p.gy);
    if (cut) state.pieces.splice(state.pieces.indexOf(cut), 1);
    emit({ ...at, type: "cut" });
  } else {
    state.pieces.push({ ...spot, id: state.nextId++, owner: p.seat, round: state.round, caught: 0 });
    emit({ ...at, type: "put" });
  }
  state.stamp++;
}

// ---- Running

function startSet(state: State, emit: Emit): void {
  state.phase = "set";
  state.clock = RULES.setSeconds;
  state.time = 0;
  state.balls = [];
  state.irons = state.pieces
    .filter((p) => p.kind === "iron")
    .map((p) => ({ id: p.id, phase: 0, down: 0, speed: 0, wait: 0 }));
  const { start } = roomOf(state);
  const n = state.players.length;
  shuffle(state.rng, state.players).forEach((p, i) => {
    const x = start.x + (n === 1 ? 0.5 : i / (n - 1)) * start.w;
    p.body = newBody(x, start.y, state.flip ? -1 : 1, state.pull);
    p.status = p.plays ? "run" : "limp";
    p.body.limp = !p.plays;
    p.away = 0;
    p.button = -1;
    p.arrived = 0;
    p.slid = false;
    p.caught = [];
    p.gains = [];
  });
  emit({ type: "set" });
}

export function shelvesAt(state: Readonly<State>, time: number): Shelf[] {
  return state.pieces
    .filter((p) => p.kind === "shelf")
    .map((p) => {
      const [x, y] = shelfAt(p, time);
      const [nx, ny] = shelfAt(p, time + STEP);
      return { x, y, vx: (nx - x) / STEP, vy: (ny - y) / STEP };
    });
}

const overlap = (b: Readonly<Body>, x: number, y: number, w: number, h: number, mercy: number = RULES.mercy) =>
  b.x + RULES.halfWidth - mercy > x &&
  b.x - RULES.halfWidth + mercy < x + w &&
  b.y + RULES.height - mercy > y &&
  b.y + mercy < y + h;

const near = (b: Readonly<Body>, x: number, y: number, r: number) => {
  const dx = Math.max(Math.abs(b.x - x) - RULES.halfWidth + RULES.mercy, 0);
  const dy = Math.max(Math.abs(b.y + RULES.height / 2 - y) - RULES.height / 2 + RULES.mercy, 0);
  return dx * dx + dy * dy < r * r;
};

/** The hazard that touches this body at this time, or null. Bots look ahead with it as well. */
export function danger(state: Readonly<State>, b: Readonly<Body>, time: number): Piece | null {
  const { ranges } = layout(state);
  for (const p of state.pieces) {
    switch (p.kind) {
      case "cactus":
        if (overlap(b, p.x + 0.14, p.y, 0.72, 0.86)) return p;
        break;
      case "moth": {
        const [x, y] = mothAt(p, time);
        if (near(b, x, y, RULES.mothRadius)) return p;
        break;
      }
      case "pegs": {
        const [dx, dy] = AIM[p.turn] as readonly [number, number];
        const range = ranges.get(p.id) ?? 0;
        const cx = p.x + 0.5;
        const cy = p.y + 0.5;
        // Quick no for everyone who is not in the line of fire.
        if (dy === 0 ? Math.abs(b.y + 0.47 - cy) > 0.8 : Math.abs(b.x - cx) > 0.8) break;
        for (const d of pegsAt(p, time, range)) if (near(b, cx + dx * d, cy + dy * d, 0.2)) return p;
        break;
      }
      case "iron": {
        const iron = state.irons.find((i) => i.id === p.id);
        if (overlap(b, p.x + 0.15, p.y - (iron?.down ?? 0), 1.7, 0.9)) return p;
        break;
      }
    }
  }
  const ahead = time - state.time;
  for (const ball of state.balls)
    if (near(b, ball.x + ball.vx * ahead, ball.y, RULES.ballRadius))
      return state.pieces.find((p) => p.id === ball.from) ?? null;
  return null;
}

function race(state: State, inputs: readonly Input[], emit: Emit): void {
  const { players } = state;
  const { cells } = layout(state);
  const shelves = shelvesAt(state, state.time);
  state.time += STEP;
  moveThings(state, cells, emit);

  for (const p of players) {
    const i = inputs[p.seat] ?? NO_INPUT;
    if (p.status === "home") {
      if (i.pressedA) emit({ type: "cheer", seat: p.seat, x: p.body.x, y: p.body.y });
      continue;
    }
    if (p.away > 0) {
      p.away -= STEP;
      if (p.away <= 0) backToStart(state, p, emit);
      continue;
    }
    const b = p.body;
    const speed = -b.vy;
    const happened = moveBody(b, cells, shelves, i.x, i.pressedA, i.a);
    if (happened === "wallJump") p.wallJumps++;
    if (happened && (happened !== "land" || speed > 5))
      emit({ type: happened, seat: p.seat, x: b.x, y: b.y, power: clamp(speed / 19, 0, 1) });
    if (p.button < 0 && p.status === "run") pickUp(state, p, emit);
  }

  // Everyone who is hit in this step is found first, so that no seat is served earlier.
  const hit = players.flatMap((p): { p: Player; by: Piece | null }[] => {
    if (p.status === "home" || p.away > 0) return [];
    if (p.body.y < RULES.floorLine) return [{ p, by: null }];
    const by = p.status === "run" || p.body.lock <= 0 ? danger(state, p.body, state.time) : null;
    return by ? [{ p, by }] : [];
  });
  for (const { p, by } of hit) knock(state, p, by, emit);
  arrive(state, emit);
  close(state, emit);
}

function moveThings(state: State, cells: Cells, emit: Emit): void {
  const { drops } = layout(state);
  for (const iron of state.irons) {
    const p = state.pieces.find((q) => q.id === iron.id) as Piece;
    const depth = drops.get(p.id) ?? 0;
    switch (iron.phase) {
      case 0:
        if (
          state.players.some(
            ({ body: b, status, away }) =>
              status !== "home" &&
              away <= 0 &&
              b.x > p.x - 0.25 &&
              b.x < p.x + 2.25 &&
              b.y < p.y &&
              b.y > p.y - depth - 0.5,
          )
        ) {
          iron.phase = 1;
          iron.wait = RULES.ironWarn;
          emit({ type: "tremble", x: p.x + 1, y: p.y });
        }
        break;
      case 1:
        iron.wait -= STEP;
        if (iron.wait <= 0) iron.phase = 2;
        break;
      case 2:
        iron.speed += RULES.ironFall * STEP;
        iron.down = Math.min(depth, iron.down + iron.speed * STEP);
        if (iron.down >= depth) {
          iron.phase = 3;
          iron.speed = 0;
          iron.wait = RULES.ironRest;
          emit({ type: "slam", x: p.x + 1, y: p.y - depth });
        }
        break;
      case 3:
        iron.wait -= STEP;
        if (iron.wait <= 0) iron.phase = 4;
        break;
      case 4:
        iron.down -= RULES.ironRise * STEP;
        if (iron.down <= 0) {
          iron.down = 0;
          iron.phase = 0;
        }
        break;
    }
  }
  const { keep } = roomOf(state);
  for (const p of state.pieces) {
    if (p.kind === "pegs") {
      const first = RULES.pegFirst + (p.id % 4) * 0.2;
      const shots = (t: number) => Math.floor((t - first) / RULES.pegEvery);
      if (state.time > first && shots(state.time) !== shots(state.time - STEP))
        emit({ type: "shoot", x: p.x + 0.5, y: p.y + 0.5 });
    }
    if (p.kind !== "dryer") continue;
    const first = RULES.ballFirst + (p.id % 4) * 0.3;
    const count = (t: number) => Math.floor((t - first) / RULES.ballEvery);
    if (state.time < first || count(state.time) === count(state.time - STEP) || state.balls.length >= RULES.ballsMost)
      continue;
    const dir = p.turn === 0 ? 1 : -1;
    const x = p.x + 1 + dir * (1 + RULES.ballRadius);
    if (cellAt(cells, x + dir * RULES.ballRadius * 0.9, p.y + 0.5) !== 0) continue;
    state.balls.push({ id: state.nextId++, from: p.id, x, y: p.y + 0.55, vx: dir * RULES.ballSpeed, vy: 0, age: 0 });
    emit({ type: "roll", x, y: p.y + 0.5 });
  }
  const r = RULES.ballRadius;
  for (const ball of state.balls) {
    ball.age += STEP;
    ball.vy = Math.max(ball.vy - 30 * STEP, -18);
    const nx = ball.x + ball.vx * STEP;
    if (cellAt(cells, nx + Math.sign(ball.vx) * r, ball.y) !== 0) ball.vx = -ball.vx;
    else ball.x = nx;
    ball.y += ball.vy * STEP;
    const ground = Math.max(cellAt(cells, ball.x - r * 0.5, ball.y - r), cellAt(cells, ball.x + r * 0.5, ball.y - r));
    if (ground !== 0 && ball.vy <= 0) {
      ball.y = Math.floor(ball.y - r) + 1 + r;
      ball.vy = ground === 2 ? 15 : ball.vy < -6 ? -ball.vy * 0.35 : 0;
    }
  }
  state.balls = state.balls.filter(
    (ball) =>
      ball.age < RULES.ballSeconds &&
      ball.y > RULES.floorLine &&
      // Not into the room of those who wait, nor into the drawer.
      !keep.some((k) => touches(k, [ball.x - r, ball.y - r + 0.05, r * 2, r * 2])),
  );
}

const buttonBox = (p: Piece): Box => [p.x, p.y, 1, 1];

function pickUp(state: State, p: Player, emit: Emit): void {
  const at = state.pieces.find(
    (q) =>
      q.kind === "button" &&
      overlap(p.body, ...(buttonBox(q) as [number, number, number, number]), 0) &&
      !state.players.some((o) => o.button === q.id),
  );
  if (!at) return;
  p.button = at.id;
  emit({ type: "button", seat: p.seat, x: at.x + 0.5, y: at.y + 0.5, buzz: [p.seat] });
}

/** Out of the race. The sock goes limp, but it can still flop on. */
function knock(state: State, p: Player, by: Piece | null, emit: Emit): void {
  const b = p.body;
  const was = p.status;
  if (was === "run") {
    p.button = -1;
    if (by) by.caught++;
    if (by && by.owner !== p.seat) {
      const owner = state.players.find((q) => q.seat === by.owner);
      owner?.caught.push(p.seat);
      if (owner) owner.catches++;
    } else if (by) p.own++;
    else p.drops++;
    emit({
      type: "out",
      seat: p.seat,
      x: b.x,
      y: Math.max(b.y, -1),
      text: by ? by.kind : "pit",
      power: by ? (by.owner === p.seat ? 0.5 : 1) : 0,
      buzz: by && by.owner !== p.seat ? [p.seat, by.owner] : [p.seat],
    });
  } else if (by) emit({ type: "flop", seat: p.seat, x: b.x, y: b.y });
  p.status = "limp";
  b.limp = true;
  if (!by) {
    p.away = RULES.limpBack;
    return;
  }
  // Thrown away from whatever it was. It cannot be hit again until the stick works again.
  const from = by.x + sizeOf(by.kind, by.turn)[0] / 2;
  const away = b.x === from ? -b.face : Math.sign(b.x - from);
  b.vx = away * 6;
  b.vy = 9;
  b.ground = false;
  b.coyote = b.want = b.wallTime = 0;
  b.rising = -1;
  b.lock = 0.45;
}

function backToStart(state: State, p: Player, emit: Emit): void {
  const { start } = roomOf(state);
  const x = start.x + rand(state.rng) * start.w;
  // In a duel a fall costs time and nothing else.
  const again = state.duel && p.plays;
  p.away = 0;
  p.status = again ? "run" : "limp";
  p.body = newBody(x, start.y + 2.5, state.flip ? -1 : 1, state.pull);
  p.body.ground = false;
  p.body.limp = !again;
  emit({ type: "back", seat: p.seat, x, y: start.y + 2.5 });
}

function arrive(state: State, emit: Emit): void {
  const [x, y, w, h] = roomOf(state).drawer;
  // In a duel only those who are level can end it. The others keep on flopping about.
  const there = state.players.filter(
    (p) => p.plays && p.status !== "home" && p.away <= 0 && overlap(p.body, x, y, w, h, 0),
  );
  if (there.length === 0) return;
  const next = state.players.filter((p) => p.arrived > 0).length + 1;
  for (const p of there) {
    const live = p.status === "run";
    p.status = "home";
    if (live) p.arrived = next;
    else p.slid = true;
    emit({
      type: live ? "home" : "slid",
      seat: p.seat,
      x: p.body.x,
      y: p.body.y,
      power: next === 1 ? 1 : 0.4,
      buzz: [p.seat],
    });
  }
  // Also for a limp one, or it would have to wait for those who dawdle.
  if (!state.duel && state.clock > RULES.closing) {
    state.clock = RULES.closing;
    emit({ type: "closing" });
  }
}

/** Ends the race when nothing more can happen. */
function close(state: State, emit: Emit): void {
  const { players } = state;
  if (state.duel) {
    const first = players.filter((p) => p.arrived === 1);
    if (first.length > 0) {
      finish(state, first[randInt(state.rng, first.length)] as Player, emit);
      return;
    }
    if (state.clock > 0) return;
    // Nobody made it. Whoever is nearest to the drawer wins, and after that the lot.
    const [x, y, w] = roomOf(state).drawer;
    const far = (p: Player) => (p.away > 0 ? 99 : Math.hypot(p.body.x - x - w / 2, p.body.y - y));
    const near = shuffle(
      state.rng,
      players.filter((p) => p.plays),
    ).reduce((a, b) => (far(b) < far(a) ? b : a));
    finish(state, near, emit);
    return;
  }
  const running = players.some((p) => p.status === "run");
  const limp = players.some((p) => p.status === "limp");
  const least = running ? Number.POSITIVE_INFINITY : limp ? RULES.lastSlide : 0.7;
  if (state.clock > least) state.clock = least;
  if (state.clock <= 0) tally(state, emit);
}

// ---- Counting

function tally(state: State, emit: Emit): void {
  const { players } = state;
  const home = players.filter((p) => p.arrived > 0);
  state.verdict = home.length === players.length ? "easy" : home.length === 0 ? "hard" : "scored";
  state.phase = "tally";
  state.clock = RULES.tallySeconds;
  if (state.verdict === "scored") {
    const places: Reason[] = ["first", "second", "third"];
    for (const p of players) {
      const add = (reason: Reason, points: number) => p.gains.push({ reason, points });
      if (p.arrived > 0) {
        add("finish", RULES.finish);
        const reason = places[p.arrived - 1];
        if (reason) add(reason, RULES.order[p.arrived - 1] as number);
        // Two in a small group: the only one is always the first as well.
        if (home.length === 1) add("only", RULES.only);
        if (p.button >= 0) {
          add("button", RULES.button);
          p.buttons++;
          state.pieces = state.pieces.filter((q) => q.id !== p.button);
        }
        if (p.fails >= RULES.failsForComeback) add("comeback", RULES.comeback);
        p.finishes++;
      } else if (p.slid) {
        add("slide", RULES.slide);
        p.slides++;
      }
      if (p.caught.length > 0) add("caught", RULES.caught * p.caught.length);
      p.score += p.gains.reduce((sum, g) => sum + g.points, 0);
    }
  }
  for (const p of players) {
    p.fails = p.arrived > 0 ? 0 : p.fails + 1;
    p.button = -1;
  }
  state.stamp++;
  emit({ type: "tally", text: state.verdict });
}

/** Socks land and lie still while points are counted. */
function settle(state: State): void {
  const { cells } = layout(state);
  const shelves = shelvesAt(state, state.time).map((s) => ({ ...s, vx: 0, vy: 0 }));
  for (const p of state.players)
    if (p.status !== "home" && p.away <= 0 && p.body.y > RULES.floorLine)
      moveBody(p.body, cells, shelves, 0, false, false);
}

function nextRound(state: State, emit: Emit): void {
  const best = Math.max(...state.players.map((p) => p.score));
  const level = state.players.filter((p) => p.score === best);
  if ((state.target !== null && best >= state.target) || state.round >= state.rounds - 1) {
    if (level.length === 1) {
      finish(state, level[0] as Player, emit);
      return;
    }
    // A tie is run out in the bare room.
    state.duel = true;
    state.pieces = [];
    state.stamp++;
    for (const p of state.players) p.plays = level.includes(p);
    emit({ type: "duel" });
    startSet(state, emit);
    return;
  }
  state.round++;
  startPick(state);
  emit({ type: "round" });
}

function finish(state: State, winner: Player, emit: Emit): void {
  state.champion = winner.seat;
  state.phase = "over";
  state.clock = 0;
  emit({ type: "win", seat: winner.seat, x: winner.body.x, y: winner.body.y });
}

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over" || state.clock > -RULES.overSeconds) return null;
  const by = (seat: number) => state.players.find((p) => p.seat === seat) as Player;
  const awards = giveAwards(
    state.players.map((p) => p.seat),
    [
      { id: "trapper", value: (s) => by(s).catches },
      { id: "ownGoal", value: (s) => by(s).own },
      { id: "slider", value: (s) => by(s).slides * 1.2 },
      { id: "tailor", value: (s) => by(s).buttons },
      { id: "climber", value: (s) => by(s).wallJumps },
      { id: "diver", value: (s) => by(s).drops },
      { id: "homebody", value: (s) => by(s).finishes },
    ],
    "lonely",
  );
  return rank(
    state.players.map((p) => ({
      seat: p.seat,
      score: p.score,
      tiebreak: p.seat === state.champion ? 1e6 : p.finishes * 100 + p.catches,
      award: awards.get(p.seat) as string,
    })),
  );
}
