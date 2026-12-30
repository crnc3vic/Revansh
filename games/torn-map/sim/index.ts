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
  rank,
  STEP,
} from "@gamerr/kit";
import {
  beside,
  cellAt,
  DIRS,
  type Maze,
  makeMaze,
  middle,
  open,
  wallEnds,
  wallOn,
  type Zone,
  zoneAt,
} from "./maze.ts";
import { RULES } from "./rules.ts";

export interface Player {
  seat: number;
  /** Was a person at the start, so this seat holds a piece of the map. In a match of bots everybody counts. */
  person: boolean;
  /** False while a bot plays for this seat. */
  here: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** The square under the feet, and the step in which it was entered. */
  cell: number;
  entered: number;
  hasKey: boolean;
  /** The key is in the lock. */
  brought: boolean;
  /** Out of this maze. */
  through: boolean;
  /** Seconds left in the hole, 0 when standing. */
  fallen: number;
  stats: {
    bumps: number;
    walked: number;
    falls: number;
    keys: number;
    firstKeys: number;
    firstOut: number;
    guided: number;
  };
}

export interface State {
  rng: Rng;
  /** Where the bots' moods come from. */
  salt: number;
  phase: "look" | "play" | "rest" | "won" | "lost" | "over";
  /** Seconds left of this phase, except for `play`, which ends with the maze or the clock. */
  wait: number;
  /** The one clock of the match. */
  time: number;
  tick: number;
  /** The place in `RULES.mazes` of each maze of this match. */
  plan: number[];
  depth: number;
  maze: Maze;
  /** For each place in `maze.walls` the step in which somebody last ran into it, or -1. */
  bumped: number[];
  /** The holes that somebody found, as places in `maze.holes`. */
  found: number[];
  /** All keys are in the door. */
  doorOpen: boolean;
  players: Player[];
}

/** Bots put this into every input, because the match is not told when one takes over from a phone. */
export const BOT_MARK = { type: "card", id: "bot", card: "" } as const;

export function create({ seats, seed, length }: MatchSetup): State {
  const people = seats.some((s) => !s.bot);
  const rng = createRng(seed);
  const plan = length === "quick" ? [RULES.quick] : RULES.mazes.map((_, i) => i);
  const state = {
    rng,
    salt: seed >>> 0,
    phase: "look",
    wait: RULES.look,
    time: 0,
    tick: 0,
    plan,
    depth: 0,
    bumped: [],
    found: [],
    doorOpen: false,
    players: seats.map(({ id, bot }) => ({
      seat: id,
      person: !people || !bot,
      here: !bot,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      cell: 0,
      entered: 0,
      hasKey: false,
      brought: false,
      through: false,
      fallen: 0,
      stats: { bumps: 0, walked: 0, falls: 0, keys: 0, firstKeys: 0, firstOut: 0, guided: 0 },
    })),
  } as Omit<State, "maze"> as State;
  enter(state);
  return state;
}

/** Whoever has the map of this zone now: its owner, or while that phone is away the next person who is there. */
export function holder(state: Pick<State, "players">, zone: Zone): number {
  const { players } = state;
  const at = players.findIndex((p) => p.seat === zone.seat);
  for (let i = 0; i < players.length; i++) {
    const p = players[(at + i) % players.length] as Player;
    if (p.person && p.here) return p.seat;
  }
  return zone.seat;
}

/** Builds the next maze and puts everybody into it. */
function enter(state: State): void {
  const { players, rng } = state;
  const { w, h, holes, seconds } = RULES.mazes[state.plan[state.depth] as number] as (typeof RULES.mazes)[number];
  state.maze = makeMaze(
    {
      w,
      h,
      holes,
      holders: players.filter((p) => p.person).map((p) => p.seat),
      players: players.map((p) => p.seat),
      held: (zone) => holder(state, zone),
    },
    rng,
  );
  state.time += seconds;
  state.phase = "look";
  state.wait = RULES.look;
  state.bumped = state.maze.walls.map(() => -1);
  state.found = [];
  state.doorOpen = false;
  players.forEach((p, i) => {
    p.hasKey = p.brought = p.through = false;
    p.fallen = 0;
    goHome(state, p, i);
  });
}

function goHome(state: State, p: Player, i: number): void {
  p.cell = state.maze.homes[i] as number;
  p.entered = state.tick;
  Object.assign(p, middle(state.maze, p.cell), { vx: 0, vy: 0 });
}

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  if (state.phase === "over") return;
  state.tick++;
  for (const p of state.players) p.here = !inputs[p.seat]?.actions.some((a) => "id" in a && a.id === BOT_MARK.id);
  if (state.phase !== "play") {
    state.wait -= STEP;
    if (state.wait > 0) return;
    if (state.phase === "look") {
      state.phase = "play";
      for (const p of state.players) p.entered = state.tick;
      emit({ type: "go" });
    } else if (state.phase === "rest") {
      state.depth++;
      enter(state);
      emit({ type: "maze" });
    } else state.phase = "over";
    return;
  }

  state.players.forEach((p, i) => {
    if (p.through) return;
    if (p.fallen > 0) climb(state, p, i, emit);
    else walk(state, p, i, inputs[p.seat] ?? NO_INPUT, emit);
  });
  crowd(state);
  door(state, emit);
  if (state.players.every((p) => p.through)) {
    const last = state.depth + 1 === state.plan.length;
    state.phase = last ? "won" : "rest";
    state.wait = last ? RULES.end : RULES.rest;
    emit({ type: last ? "won" : "clear", buzz: state.players.map((p) => p.seat) });
    return;
  }
  state.time = Math.max(0, state.time - STEP);
  if (state.time > 0) return;
  state.phase = "lost";
  state.wait = RULES.end;
  for (const p of state.players) p.vx = p.vy = 0;
  emit({ type: "lost", buzz: state.players.map((p) => p.seat) });
}

function climb(state: State, p: Player, i: number, emit: Emit): void {
  p.fallen -= STEP;
  if (p.fallen > 0) return;
  p.fallen = 0;
  goHome(state, p, i);
  emit({ type: "climb", seat: p.seat, x: p.x, z: p.y });
}

function walk(state: State, p: Player, i: number, { x, y }: Input, emit: Emit): void {
  const { maze: m } = state;
  const tilt = Math.min(1, Math.hypot(x, y));
  const turn = Math.atan2(-y, x);
  // The stick points up, and the squares count down.
  const want = { x: Math.cos(turn) * tilt, y: Math.sin(turn) * tilt };
  const goal = lead(m, p, want);
  const dx = goal.x * RULES.speed - p.vx;
  const dy = goal.y * RULES.speed - p.vy;
  const change = Math.min(1, (RULES.push * STEP) / Math.max(1e-6, Math.hypot(dx, dy)));
  p.vx += dx * change;
  p.vy += dy * change;
  const from = { x: p.x, y: p.y };
  p.x += p.vx * STEP;
  p.y += p.vy * STEP;
  for (const wall of keepOut(m, p, want)) {
    const last = state.bumped[wall] as number;
    if (last >= 0 && state.tick - last < RULES.lit / STEP) continue;
    state.bumped[wall] = state.tick;
    p.stats.bumps++;
    const [ax, ay, bx, by] = wallEnds(m, wall);
    emit({ type: "bump", seat: p.seat, x: (ax + bx) / 2, z: (ay + by) / 2, buzz: [p.seat] });
  }
  // What a wall stopped is gone, so nobody shoots off at its end.
  p.vx = clamp((p.x - from.x) / STEP, -RULES.speed, RULES.speed);
  p.vy = clamp((p.y - from.y) / STEP, -RULES.speed, RULES.speed);
  const way = Math.hypot(p.x - from.x, p.y - from.y);
  p.stats.walked += way;

  const cell = cellAt(m, p.x, p.y);
  if (cell !== p.cell) {
    p.cell = cell;
    p.entered = state.tick;
  }
  const guide = holder(state, zoneAt(m, cell));
  if (guide !== p.seat) {
    const by = state.players.find((q) => q.seat === guide);
    if (by) by.stats.guided += way;
  }
  const near = (c: number, reach: number) => {
    const at = middle(m, c);
    return Math.hypot(at.x - p.x, at.y - p.y) < reach;
  };
  const hole = m.holes.findIndex((c) => near(c, RULES.hole));
  if (hole >= 0) {
    if (!state.found.includes(hole)) state.found.push(hole);
    Object.assign(p, middle(m, m.holes[hole] as number), { vx: 0, vy: 0, fallen: RULES.climb });
    p.stats.falls++;
    state.time = Math.max(0, state.time - RULES.fallCost);
    emit({ type: "fall", seat: p.seat, x: p.x, z: p.y, buzz: [p.seat] });
    return;
  }
  if (!p.hasKey && near(m.keys[i] as number, RULES.reach)) {
    if (!state.players.some((q) => q.hasKey)) p.stats.firstKeys++;
    p.hasKey = true;
    p.stats.keys++;
    emit({ type: "key", seat: p.seat, x: p.x, z: p.y, buzz: [p.seat] });
  }
}

/** Leads somebody who pushes towards an opening a little beside it, so that nobody has to hit it exactly. */
function lead(m: Maze, p: Readonly<Player>, want: { x: number; y: number }): { x: number; y: number } {
  const flat = Math.abs(want.x) > Math.abs(want.y);
  const [main, side] = flat ? [want.x, want.y] : [want.y, want.x];
  if (Math.abs(main) < 0.3 || Math.abs(side) > Math.abs(main) * 0.6) return want;
  const dir = flat ? (main > 0 ? 0 : 2) : main > 0 ? 1 : 3;
  const at = middle(m, p.cell);
  const off = flat ? p.y - at.y : p.x - at.x;
  let aim = -off;
  if (!open(m, p.cell, dir)) {
    // Just past the opening, or just before it.
    const next = flat ? (off > 0 ? 1 : 3) : off > 0 ? 0 : 2;
    const cell = beside(m, p.cell, next);
    if (Math.abs(off) < RULES.kind || cell < 0 || !open(m, p.cell, next) || !open(m, cell, dir)) return want;
    aim = Math.sign(off) - off;
  }
  const drift = clamp(aim * 4, -0.8, 0.8);
  return flat ? { x: want.x, y: want.y * 0.3 + drift } : { x: want.x * 0.3 + drift, y: want.y };
}

/** Pushes somebody out of the walls, and returns those that they run against. */
function keepOut(m: Maze, p: Player, want: { x: number; y: number }): number[] {
  const hit: number[] = [];
  const least = RULES.radius + RULES.wall;
  p.x = clamp(p.x, least, m.w - least);
  p.y = clamp(p.y, least, m.h - least);
  const here = cellAt(m, p.x, p.y);
  // The walls of this square come first. Then a corner beside it can only push along them.
  for (const cell of [here, ...DIRS.map((_, d) => beside(m, here, d))]) {
    if (cell < 0) continue;
    for (let d = 0; d < 4; d++) {
      if (beside(m, cell, d) < 0 || open(m, cell, d)) continue;
      const wall = wallOn(m, cell, d);
      const [ax, ay, bx, by] = wallEnds(m, wall);
      const x = clamp(p.x, ax, bx);
      const y = clamp(p.y, ay, by);
      const far = Math.hypot(p.x - x, p.y - y);
      if (far >= least || far === 0) continue;
      const nx = (p.x - x) / far;
      const ny = (p.y - y) / far;
      p.x = x + nx * least;
      p.y = y + ny * least;
      const flat = ax !== bx ? p.x > ax && p.x < bx : p.y > ay && p.y < by;
      if (flat && -(want.x * nx + want.y * ny) > 0.6 && !hit.includes(wall)) hit.push(wall);
    }
  }
  return hit;
}

/** Whoever waits at the door makes room for the others. Everywhere else people walk past each other. */
function crowd(state: State): void {
  const { maze: m } = state;
  const at = middle(m, m.exit);
  const there = state.players.filter((p) => p.brought && !p.through && p.cell === m.exit);
  const moves = there.map((p, i) => {
    let [x, y] = [0, 0];
    there.forEach((q, k) => {
      const far = Math.hypot(p.x - q.x, p.y - q.y);
      if (k === i || far > 0.36) return;
      // Exactly on the same spot they part in different directions.
      const turn = far > 0.01 ? Math.atan2(p.y - q.y, p.x - q.x) : i * 2.4;
      x += Math.cos(turn) * (0.36 - far);
      y += Math.sin(turn) * (0.36 - far);
    });
    return [x * 0.12, y * 0.12] as const;
  });
  const room = 0.5 - RULES.radius - RULES.wall;
  there.forEach((p, i) => {
    const [x, y] = moves[i] as readonly [number, number];
    if (x === 0 && y === 0) return;
    p.x = clamp(p.x + x, at.x - room, at.x + room);
    p.y = clamp(p.y + y, at.y - room, at.y + room);
  });
}

function door(state: State, emit: Emit): void {
  const { maze: m, players } = state;
  const at = middle(m, m.exit);
  const there = players.filter(
    (p) => !p.through && p.hasKey && p.fallen === 0 && Math.hypot(p.x - at.x, p.y - at.y) < RULES.reach,
  );
  for (const p of there) {
    if (p.brought) continue;
    p.brought = true;
    emit({ type: "brought", seat: p.seat, x: at.x, z: at.y, buzz: [p.seat] });
  }
  if (!state.doorOpen && players.every((p) => p.brought)) {
    state.doorOpen = true;
    emit({ type: "open", x: at.x, z: at.y, buzz: players.map((p) => p.seat) });
  }
  if (!state.doorOpen) return;
  const first = !players.some((p) => p.through);
  for (const p of there) {
    p.through = true;
    p.vx = p.vy = 0;
    if (first) p.stats.firstOut++;
    emit({ type: "through", seat: p.seat, x: p.x, z: p.y, buzz: [p.seat] });
  }
}

/** Won when everybody left the last maze. The stars count what is left on the clock. */
export function outcome(state: Readonly<State>): Outcome | null {
  if (state.phase !== "over") return null;
  if (state.time <= 0) return { won: false, stars: 0, id: state.depth > 0 ? "lostDeep" : "lost" };
  const marks = state.plan.length === 1 ? RULES.quickStars : RULES.stars;
  return { won: true, stars: (1 + marks.filter((s) => state.time >= s).length) as 1 | 2 | 3, id: "out" };
}

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over") return null;
  const stats = (seat: number) => (state.players.find((p) => p.seat === seat) as Player).stats;
  const awards = giveAwards(
    state.players.map((p) => p.seat),
    [
      { id: "guide", value: (s) => stats(s).guided },
      { id: "bumps", value: (s) => stats(s).bumps },
      { id: "falls", value: (s) => stats(s).falls },
      { id: "firstKey", value: (s) => stats(s).firstKeys },
      { id: "firstOut", value: (s) => stats(s).firstOut },
      { id: "walk", value: (s) => stats(s).walked },
      { id: "careful", value: (s) => (stats(s).bumps + stats(s).falls === 0 ? 1 : 0) },
    ],
    "goodCompany",
  );
  // The screens show no scores for a team. The number only puts the most helpful first.
  return rank(
    state.players.map(({ seat, stats: s }) => ({
      seat,
      score: Math.max(0, s.keys * 10 + Math.round(s.guided / 5) - s.falls * 3),
      tiebreak: -s.bumps,
      award: awards.get(seat) as string,
    })),
  );
}
