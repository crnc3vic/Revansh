import { type Input, input, mix, NO_INPUT, type Rng, rand, type Skill, TAU } from "@gamerr/kit";
import {
  find,
  holds,
  inHand,
  isFloor,
  islandOf,
  isPot,
  lineShare,
  lineSize,
  type Player,
  rivals,
  type State,
  sees,
  stopsPlayer,
} from "./sim/index.ts";
import { COLUMNS, type Island, middle, ROWS, type Spot, tileAt } from "./sim/islands.ts";
import { RULES } from "./sim/rules.ts";

export interface Level {
  /** Seconds before it notices a slipper. */
  react: number;
  /** Largest error of a throw in radians. */
  miss: number;
  /** Chance per step to use an open line. */
  look: number;
  /** How well it aims ahead of a running rival, 0 to 1. */
  lead: number;
  /** Share of slippers that it dodges. */
  dodge: number;
}

export const LEVELS: Record<Skill, Level> = {
  easy: { react: 0.5, miss: 0.85, look: 0.008, lead: 0, dodge: 0.4 },
  normal: { react: 0.3, miss: 0.6, look: 0.014, lead: 0.4, dodge: 0.72 },
  hard: { react: 0.18, miss: 0.3, look: 0.035, lead: 0.8, dodge: 0.9 },
};

export const bot = (state: Readonly<State>, seat: number, skill: Skill, rng: Rng): Input =>
  play(state, seat, LEVELS[skill], rng);

/** Steps on foot from every tile to one tile. The islands never change, so these are worked out once. */
const ways = new Map<string, Uint8Array>();

function wayTo(island: Island, to: number): Uint8Array {
  const key = `${island.id}:${to}`;
  const known = ways.get(key);
  if (known) return known;
  const steps = new Uint8Array(COLUMNS * ROWS).fill(255);
  steps[to] = 0;
  const queue = [to];
  for (let k = 0; k < queue.length; k++) {
    const i = queue[k] as number;
    const c = i % COLUMNS;
    for (const j of [c > 0 ? i - 1 : -1, c < COLUMNS - 1 ? i + 1 : -1, i - COLUMNS, i + COLUMNS]) {
      if (j < 0 || j >= steps.length || steps[j] !== 255 || !".=".includes(island.tiles[j] as string)) continue;
      steps[j] = (steps[i] as number) + 1;
      queue.push(j);
    }
  }
  ways.set(key, steps);
  return steps;
}

export function play(state: Readonly<State>, seat: number, level: Level, rng: Rng): Input {
  if (state.phase === "vote" || state.phase === "help") return ballot(state, seat);
  const me = state.players.find((p) => p.seat === seat);
  if (me?.status !== "up" || (state.phase !== "fight" && state.phase !== "shuffle")) return NO_INPUT;
  if (me.hidden) return hide(state, me, level);
  if (state.phase !== "fight") return NO_INPUT;
  const move = fight(state, me, level, rng);
  // It takes everyone a moment to get used to the wrong glasses.
  const used = me.dizzy > 0 && me.dizzy < RULES.glassesTime - level.react * 4;
  return used ? { ...move, x: -move.x, y: -move.y } : move;
}

function ballot(state: Readonly<State>, seat: number): Input {
  const wait = state.phase === "vote" ? RULES.voteTime : RULES.helpTime;
  if (wait - state.clock < 0.8 + mix(state.salt, seat) * 0.6) return NO_INPUT;
  const count = state.phase === "vote" ? state.modes.length : 2;
  const value = Math.floor(mix(state.salt, state.phase === "vote" ? 1 : 2, Math.floor(seat / 3)) * count);
  return input({ actions: [{ type: "choice", id: state.phase, value }] });
}

const push = (x: number, y: number, more: Partial<Input> = {}): Input => {
  const d = Math.hypot(x, y) || 1;
  return input({ x: x / d, y: y / d, ...more });
};

function fight(state: Readonly<State>, me: Player, level: Level, rng: Rng): Input {
  const flee = dodge(state, me, level);
  if (flee) return flee;
  const armed = inHand(state, me) > 0;
  if (armed && me.slapRest === 0) {
    const shot = shoot(state, me, level, rng);
    if (shot) return shot;
  }
  let calls = false;
  if (!armed) {
    for (const s of state.slippers) {
      if (s.seat !== me.seat || s.extra) continue;
      if (s.state === "floor" && s.fuse === 0) calls ||= rand(rng) < level.look * 1.5;
      // A rival on the way home is worth an early call.
      if (s.state === "out" && s.flown > 5 && !me.powers.includes("call"))
        calls ||= rand(rng) < level.look && targets(state, me).some((t) => between(t, s, me) < 1.2);
    }
  }
  const go = travel(state, me, armed, level);
  return calls ? { ...go, pressedA: true } : go;
}

/** Distance of a place from the line between two others. */
function between(p: Spot, a: Spot, b: Spot): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / d));
  return Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y);
}

interface Target extends Spot {
  vx: number;
  vy: number;
  safe: number;
}

/** Everyone it could hit, as it looks from the sofa: copies count, flowerpots do not. */
function targets(state: Readonly<State>, me: Player): Target[] {
  const list: Target[] = state.players.filter((p) => p.status === "up" && rivals(state, me.seat, p.seat) && !isPot(p));
  for (const t of state.twins)
    if (rivals(state, me.seat, t.seat))
      list.push({
        x: t.x,
        y: t.y,
        vx: Math.cos(t.dir) * RULES.walk,
        vy: Math.sin(t.dir) * RULES.walk,
        safe: 0,
      });
  if (state.hunters.includes(me.seat)) {
    const things: { id: number; o: Spot & { vx: number; vy: number } }[] = [
      ...state.props.map((o) => ({ id: o.id, o })),
      ...state.players.filter((p) => p.hidden).map((o) => ({ id: 500 + o.seat, o })),
    ];
    // It suspects some things more than others, and whatever has just moved most.
    const hunch = (t: (typeof things)[0]) =>
      mix(state.salt, me.seat, t.id, state.round) - (Math.hypot(t.o.vx, t.o.vy) > 1 ? 0.35 : 0);
    things.sort((a, b) => hunch(a) - hunch(b));
    for (const { o } of things.slice(0, Math.ceil(things.length * 0.45))) list.push({ ...o, safe: 0 });
  }
  return list;
}

function shoot(state: Readonly<State>, me: Player, level: Level, rng: Rng): Input | null {
  const island = islandOf(state);
  const ghost = me.powers.includes("ghost");
  let best: Input | null = null;
  let near = Number.POSITIVE_INFINITY;
  for (const t of targets(state, me)) {
    const d = Math.hypot(t.x - me.x, t.y - me.y);
    if (d >= near || d > RULES.range + 0.5 || t.safe > 0.2) continue;
    if (!ghost && !sees(island, me.x, me.y, t.x, t.y)) continue;
    const time = (d / RULES.throwSpeed) * level.lead;
    const off = (mix(state.salt, me.seat, me.stats.throws, 3) * 2 - 1) * level.miss * (d < 3 ? 0.3 : 1);
    const a = Math.atan2(t.y + t.vy * time - me.y, t.x + t.vx * time - me.x) + off;
    near = d;
    best = push(Math.cos(a), Math.sin(a), { pressedA: true });
  }
  // The closer they are, the quicker everyone is.
  const chance = near < 3.5 ? level.look * 3 : level.look * (1.3 - near / 20);
  return best && rand(rng) < chance ? best : null;
}

function dodge(state: Readonly<State>, me: Player, level: Level): Input | null {
  if (me.safe > 0.3) return null;
  for (const s of state.slippers) {
    if (s.fuse > 0 && s.fuse < 0.45 - level.react && Math.hypot(s.x - me.x, s.y - me.y) < RULES.blastRadius + 0.5)
      return leap(state, me, me.x - s.x, me.y - s.y, true);
    if (s.state === "floor" || !rivals(state, s.seat, me.seat)) continue;
    if (s.state === "out" && s.flown < level.react * RULES.throwSpeed) continue;
    if (mix(state.salt, s.id, me.seat, s.state === "home" ? 2 : 1) > level.dodge) continue;
    const dx = me.x - s.x;
    const dy = me.y - s.y;
    const along = dx * s.dx + dy * s.dy;
    if (along <= 0 || along > 9) continue;
    const off = dy * s.dx - dx * s.dy;
    if (Math.abs(off) > 1.7) continue;
    const side = off === 0 ? (mix(s.id, me.seat) < 0.5 ? 1 : -1) : Math.sign(off);
    return leap(state, me, -s.dy * side, s.dx * side, along < 5);
  }
  return null;
}

/** Runs or dashes that way, or the opposite way when the water is there. */
function leap(state: Readonly<State>, me: Player, x: number, y: number, hurry: boolean): Input {
  const d = Math.hypot(x, y) || 1;
  const free = (k: number, far: number) => {
    const at = { x: me.x + (x / d) * far * k, y: me.y + (y / d) * far * k };
    return holds(state, at.x, at.y) && !stopsPlayer(islandOf(state), at.x, at.y);
  };
  const way = free(1, 1.5) || !free(-1, 1.5) ? 1 : -1;
  return push(x * way, y * way, { pressedB: hurry && me.dashRest === 0 && free(way, 4.4) && free(way, 5.4) });
}

function travel(state: Readonly<State>, me: Player, armed: boolean, level: Level): Input {
  const goal = wish(state, me, armed);
  const size = lineSize(state, Math.max(-0.7, state.line - 0.12));
  if (lineShare(size, me.x, me.y) > 0.92 && !state.hunters.length) Object.assign(goal, centre(state, me));
  return walk(state, me, goal, level);
}

/** A place near the middle of the island where one can stand. */
function centre(state: Readonly<State>, me: Player): Spot {
  const { floor } = islandOf(state);
  let best = floor[0] as Spot;
  let near = Number.POSITIVE_INFINITY;
  for (const s of floor) {
    const d = Math.hypot(s.x, s.y) + Math.hypot(s.x - me.x, s.y - me.y) * 0.3 + mix(me.seat, Math.round(s.x)) * 1.5;
    if (d >= near) continue;
    near = d;
    best = s;
  }
  return { x: best.x, y: best.y };
}

function wish(state: Readonly<State>, me: Player, armed: boolean): Spot {
  const mood = (n: number, seconds: number) =>
    mix(state.salt, me.seat, state.round, Math.floor(state.time / seconds + mix(me.seat, n)), n);
  const { gold } = state;
  if (gold && gold.seat !== me.seat && (gold.seat < 0 || mood(6, 3) < 0.65)) return { x: gold.x, y: gold.y };
  for (const j of state.jars)
    if (Math.hypot(j.x - me.x, j.y - me.y) < 14 && mix(state.salt, me.seat, j.id) < 0.75) return { x: j.x, y: j.y };
  let foe: Target | null = null;
  let near = Number.POSITIVE_INFINITY;
  for (const t of targets(state, me)) {
    const d = Math.hypot(t.x - me.x, t.y - me.y) + mood(4, 4) * 3;
    if (d >= near) continue;
    near = d;
    foe = t;
  }
  const { floor } = islandOf(state);
  const spot = floor[Math.floor(mood(1, 2.5) * floor.length)] as Spot;
  if (!foe || mood(2, 2.5) < 0.25) return { x: spot.x, y: spot.y };
  const away = armed && gold?.seat !== me.seat ? 1 : -1;
  if (away > 0 && near > 9) return { x: foe.x, y: foe.y };
  // Circles around, closer with a slipper in the hand than without one.
  const turn = mood(3, 1.6) < 0.5 ? 1 : -1;
  const dx = foe.x - me.x;
  const dy = foe.y - me.y;
  return { x: me.x + (dx * 0.3 * away - dy * turn) * 0.8, y: me.y + (dy * 0.3 * away + dx * turn) * 0.8 };
}

/** Walks to a place around walls and water. */
function walk(state: Readonly<State>, me: Player, goal: Spot, level: Level): Input {
  const island = islandOf(state);
  let { x, y } = goal;
  const from = tileAt(me.x, me.y);
  if (!clear(state, me, goal) && from >= 0) {
    let to = tileAt(x, y);
    if (to < 0 || !isFloor(island, x, y)) to = nearestTile(island, x, y);
    const steps = wayTo(island, to);
    let least = 254;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const c = (from % COLUMNS) + dx;
        const j = from + dx + dy * COLUMNS;
        if (c < 0 || c >= COLUMNS || j < 0 || j >= steps.length) continue;
        // Never cuts a corner.
        const sides = dx !== 0 && dy !== 0 && (steps[from + dx] === 255 || steps[from + dy * COLUMNS] === 255);
        const n = (steps[j] as number) + (dx !== 0 && dy !== 0 ? 0.4 : 0);
        if (sides || n >= least) continue;
        least = n;
        ({ x, y } = middle(j));
      }
    }
  }
  const gx = x - me.x;
  const gy = y - me.y;
  const far = Math.hypot(gx, gy);
  if (far < 0.4) return NO_INPUT;
  const goalAngle = Math.atan2(gy, gx);
  let best = goalAngle;
  let most = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < 12; i++) {
    const a = goalAngle + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * (TAU / 12);
    const worth = Math.cos(a - goalAngle) - danger(state, me, a) * 3 + Math.cos(a - me.dir) * 0.1;
    if (worth <= most) continue;
    most = worth;
    best = a;
  }
  return push(Math.cos(best), Math.sin(best), { pressedB: level.dodge > 0.5 && me.over > 0 && me.dashRest === 0 });
}

/** How bad the next steps that way are. */
function danger(state: Readonly<State>, me: Player, a: number): number {
  let bad = 0;
  for (const d of [0.9, 1.7]) {
    const x = me.x + Math.cos(a) * d;
    const y = me.y + Math.sin(a) * d;
    if (stopsPlayer(islandOf(state), x, y)) bad += 0.3;
    else if (!holds(state, x, y)) bad += d < 1 ? 1 : 0.5;
    for (const f of state.patches)
      if (f.kind === "fire" && rivals(state, f.seat, me.seat) && Math.hypot(f.x - x, f.y - y) < 1.4) bad += 0.5;
  }
  return bad;
}

function clear(state: Readonly<State>, me: Spot, to: Spot): boolean {
  const island = islandOf(state);
  const dx = to.x - me.x;
  const dy = to.y - me.y;
  const d = Math.hypot(dx, dy);
  const n = Math.ceil(d / 0.8);
  for (let i = 1; i <= n; i++)
    for (const side of [-0.75, 0.75])
      if (!isFloor(island, me.x + (dx * i) / n - (dy / d) * side, me.y + (dy * i) / n + (dx / d) * side)) return false;
  return true;
}

function nearestTile(island: Island, x: number, y: number): number {
  let best = 0;
  let near = Number.POSITIVE_INFINITY;
  for (const s of island.floor) {
    const d = Math.hypot(s.x - x, s.y - y);
    if (d >= near) continue;
    near = d;
    best = tileAt(s.x, s.y);
  }
  return best;
}

/** Inside a pot: shuffles about with the others, then keeps still, and runs when it gets too hot. */
function hide(state: Readonly<State>, me: Player, level: Level): Input {
  if (state.phase === "shuffle") {
    const beat = Math.floor((RULES.shuffleTime - state.clock) / 0.8 + mix(me.seat, 1));
    if (mix(state.salt, me.seat, beat) > 0.75) return NO_INPUT;
    const a = mix(state.salt, me.seat, beat, 2) * TAU;
    return danger(state, me, a) > 0.5 ? NO_INPUT : push(Math.cos(a), Math.sin(a));
  }
  for (const seat of state.hunters) {
    const h = find(state, seat);
    const d = Math.hypot(h.x - me.x, h.y - me.y);
    if (
      h.status !== "up" ||
      d > 4.5 ||
      mix(state.salt, me.seat, state.round, Math.floor(state.time)) > level.dodge * 0.25
    )
      continue;
    return leap(state, me, me.x - h.x, me.y - h.y, true);
  }
  return NO_INPUT;
}
