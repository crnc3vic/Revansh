import { type Input, input, mix, NO_INPUT, type Rng, rand, type Skill, STEP } from "@gamerr/kit";
import { chargesOut, covers, hopTarget, isOpen, type Player, reachOf, SAFE, type State, speedOf } from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";
import { at, BOX, COLS, DIRS, FLOOR, fallTime, inside, MID_C, MID_R, RIBBON, ROWS } from "./sim/tables.ts";

/** Steps between two thoughts of a bot that stands still. */
const THINK_EVERY = 6;

const SKILL = {
  /** `react`: seconds before a new charge is noticed. `dawdle`: share of the time spent ignoring late fuses. */
  easy: { react: 1.3, dawdle: 0.8, hunt: 1.5, leads: false, traps: false, drops: 0.2 },
  normal: { react: 0.9, dawdle: 0.62, hunt: 2.2, leads: false, traps: false, drops: 0.25 },
  hard: { react: 0.4, dawdle: 0.33, hunt: 4.5, leads: true, traps: true, drops: 0.45 },
} as const;

type Plan = (typeof SKILL)[Skill];

/** A charge that the bot thinks about dropping. */
interface Idea {
  c: number;
  r: number;
  arms: number[];
}

interface Ways {
  /** Steps to each square, or -1. */
  far: Int16Array;
  from: Int16Array;
  /** Squares in the order they are reached. */
  found: number[];
}

/** Seconds until a square is deadly, as far as this bot has noticed. */
function doom(state: Readonly<State>, plan: Plan, i: number, idea: Idea | null): number {
  let when = (state.dangerAge[i] as number) >= plan.react ? (state.danger[i] as number) : SAFE;
  if (idea && covers(idea, i % COLS, Math.floor(i / COLS))) when = Math.min(when, RULES.fuse);
  return when;
}

function falls(state: Readonly<State>, i: number): number {
  return state.phase === "lights" ? fallTime(i % COLS, Math.floor(i / COLS)) - state.clock : SAFE;
}

/** Every square that can be reached without walking through fire. */
function explore(state: Readonly<State>, me: Readonly<Player>, plan: Plan, idea: Idea | null): Ways {
  const far = new Int16Array(COLS * ROWS).fill(-1);
  const from = new Int16Array(COLS * ROWS).fill(-1);
  const start = at(Math.round(me.x), Math.round(me.y));
  const pace = 1 / speedOf(me);
  const found = [start];
  far[start] = 0;
  for (let k = 0; k < found.length; k++) {
    const i = found[k] as number;
    const c = i % COLS;
    const r = Math.floor(i / COLS);
    const steps = (far[i] as number) + 1;
    for (const [dx, dy] of DIRS) {
      const x = c + dx;
      const y = r + dy;
      if (!inside(x, y)) continue;
      const j = at(x, y);
      if (far[j] !== -1 || !isOpen(state, x, y) || (idea?.c === x && idea.r === y)) continue;
      const enter = (steps - 0.7) * pace;
      const leave = (steps + 0.8) * pace;
      const fire = doom(state, plan, j, idea);
      if (enter < fire + RULES.fire && leave > fire) continue;
      if (leave > falls(state, j)) continue;
      far[j] = steps;
      from[j] = i;
      found.push(j);
    }
  }
  return { far, from, found };
}

const isRefuge = (state: Readonly<State>, plan: Plan, i: number, idea: Idea | null) =>
  doom(state, plan, i, idea) === SAFE && falls(state, i) > RULES.fuse;

const refuge = (state: Readonly<State>, plan: Plan, map: Ways, idea: Idea | null) =>
  map.found.find((i) => isRefuge(state, plan, i, idea));

export function bot(state: Readonly<State>, seat: number, skill: Skill, rng: Rng): Input {
  const me = state.players.find((p) => p.seat === seat) as Player;
  if (!me.alive || me.hop > 0 || (state.phase !== "play" && state.phase !== "lights")) return NO_INPUT;
  const plan = SKILL[skill];
  const c = Math.round(me.x);
  const r = Math.round(me.y);
  // Between two squares a bot keeps going, and when it stands it thinks ten times a second.
  const off = Math.abs(me.x - c) + Math.abs(me.y - r);
  if ((me.vx !== 0 || me.vy !== 0) && off > speedOf(me) * STEP * 0.55) return ahead(me);
  const beat = Math.round(state.clock / STEP) + Math.floor(mix(state.salt, seat) * THINK_EVERY);
  if (me.vx === 0 && me.vy === 0 && beat % THINK_EVERY !== 0) return NO_INPUT;
  const here = at(c, r);
  const map = explore(state, me, plan, null);

  const fire = doom(state, plan, here, null);
  const drop = falls(state, here);
  const mood = mix(state.salt, seat, state.round, Math.floor(state.clock / 1.3));
  const asleep = mood < plan.dawdle && fire > 0.9 && drop > 0.9;
  if ((fire < SAFE || drop < RULES.fallWarning + 0.4) && !asleep) return flee(state, me, plan, map, here, fire, rng);

  if (me.trick === "spark" && rand(rng) < plan.drops * 0.5 && sparkPays(state, me)) return input({ pressedB: true });

  const ready = chargesOut(state, seat) < me.charges;
  const targets = ready ? hunting(state, me, plan) : null;
  // Ideas last for a while, so that a bot walks somewhere and does not tremble.
  const taste = Math.floor(state.clock / 2.7) * 8 + seat;
  let goal = here;
  let best = Number.NEGATIVE_INFINITY;
  for (const i of map.found) {
    if (i !== here && !isRefuge(state, plan, i, null)) continue;
    const value =
      worth(state, plan, i, targets) - (map.far[i] as number) * 0.55 + mix(state.salt + state.round, taste, i) * 1.6;
    if (value <= best) continue;
    best = value;
    goal = i;
  }
  if (ready && targets) {
    const useful = goal === here && worth(state, plan, here, targets) >= 1.5 && rand(rng) < plan.drops;
    const idea = { c, r, arms: reachOf(state, c, r, me.reach) };
    if (useful || (plan.traps && targets[here] !== 0 && shutsIn(state, me, plan, idea))) {
      const way = refuge(state, plan, explore(state, me, plan, idea), idea);
      if (way !== undefined) return input({ pressedA: true });
    }
  }
  if (goal !== here) return steer(me, map, goal);
  return centre(me);
}

/** How good it is to stand on a square. */
function worth(state: Readonly<State>, plan: Plan, i: number, targets: Uint8Array | null): number {
  const c = i % COLS;
  const r = Math.floor(i / COLS);
  let value = 0;
  if (state.phase === "lights") value -= (Math.abs(c - MID_C) * 0.35 + Math.abs(r - MID_R)) * 1.2;
  for (const p of state.parcels) if (p.c === c && p.r === r) value += 7;
  if (!targets) return value;
  value += (targets[i] as number) * plan.hunt * 0.5;
  for (const [dx, dy] of DIRS) {
    const kind = inside(c + dx, r + dy) ? state.cells[at(c + dx, r + dy)] : FLOOR;
    if (kind === BOX) value += 1.5;
    if (kind === RIBBON) value += 3;
  }
  return value;
}

/** Marks squares from which a charge would reach a rival. Close is better than far. */
function hunting(state: Readonly<State>, me: Readonly<Player>, plan: Plan): Uint8Array {
  const marks = new Uint8Array(COLS * ROWS);
  for (const p of state.players) {
    if (p === me || !p.alive || p.shield > 0.5) continue;
    let c = Math.round(p.x);
    let r = Math.round(p.y);
    const [dx, dy] = DIRS[p.dir] as readonly [number, number];
    if (plan.leads && (p.vx !== 0 || p.vy !== 0) && isOpen(state, c + dx, r + dy)) {
      c += dx;
      r += dy;
    }
    const arms = reachOf(state, c, r, Math.min(3, me.reach));
    DIRS.forEach(([x, y], k) => {
      for (let n = 0; n <= (arms[k] as number); n++) marks[at(c + x * n, r + y * n)] = n <= 1 ? 2 : 1;
    });
  }
  return marks;
}

/** Whether a charge here would leave a rival nearby without a way out. */
function shutsIn(state: Readonly<State>, me: Readonly<Player>, plan: Plan, idea: Idea): boolean {
  return state.players.some(
    (p) =>
      p !== me &&
      p.alive &&
      p.shield < RULES.fuse &&
      Math.abs(p.x - idea.c) + Math.abs(p.y - idea.r) <= me.reach &&
      refuge(state, plan, explore(state, p, plan, idea), idea) === undefined,
  );
}

function sparkPays(state: Readonly<State>, me: Readonly<Player>): boolean {
  const mine = state.charges.filter((b) => b.owner === me.seat);
  const inFire = (p: Readonly<Player>) => mine.some((b) => covers(b, Math.round(p.x), Math.round(p.y)));
  return !inFire(me) && state.players.some((p) => p !== me && p.alive && p.shield === 0 && inFire(p));
}

function flee(
  state: Readonly<State>,
  me: Readonly<Player>,
  plan: Plan,
  map: Ways,
  here: number,
  fire: number,
  rng: Rng,
): Input {
  const way = refuge(state, plan, map, null);
  if (way !== undefined && way !== here) return steer(me, map, way);
  if (way === undefined && me.trick && rand(rng) < plan.drops) {
    if (me.trick === "snuff" && fire < 1.2) return input({ pressedB: true });
    if (me.trick === "hop") {
      if (hopTarget(state, me)) return input({ pressedB: true });
      const dir = DIRS.findIndex((_, k) => hopTarget(state, me, k));
      const turn = DIRS[dir];
      if (turn) return input({ x: turn[0], y: -turn[1], pressedB: true });
    }
  }
  // No way out: go where it takes longest.
  let last = here;
  const time = (i: number) => Math.min(doom(state, plan, i, null), falls(state, i));
  for (const i of map.found) if (time(i) > time(last)) last = i;
  return last === here ? centre(me) : steer(me, map, last);
}

function steer(me: Readonly<Player>, map: Ways, goal: number): Input {
  let next = goal;
  while ((map.far[next] as number) > 1) next = map.from[next] as number;
  const dx = (next % COLS) - Math.round(me.x);
  const dy = Math.floor(next / COLS) - Math.round(me.y);
  return input({ x: dx, y: -dy });
}

function ahead(me: Readonly<Player>): Input {
  const [dx, dy] = DIRS[me.dir] as readonly [number, number];
  return input({ x: dx, y: -dy });
}

/** Walks to the middle of the square, and then stands still. */
function centre(me: Readonly<Player>): Input {
  const dx = Math.round(me.x) - me.x;
  const dy = Math.round(me.y) - me.y;
  return Math.abs(dx) + Math.abs(dy) < 0.1 ? NO_INPUT : input({ x: Math.sign(dx), y: -Math.sign(dy) });
}
