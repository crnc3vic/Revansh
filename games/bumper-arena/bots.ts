import { type Input, input, mix, NO_INPUT, type Rng, rand, type Skill } from "@gamerr/kit";
import { SPOTS, tileAt } from "./sim/floor.ts";
import { crown, isFloor, isPlaying, type Player, type State } from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";

const SKILL = {
  /** `error` in radians, `lead` how far ahead it aims, `dodge` how often it steps aside, `plan` how much it cares where a rival would go. */
  easy: {
    error: 0.65,
    lead: 0,
    dodge: 0.05,
    plan: 0.1,
    patience: 0.5,
    idle: 0.55,
    shy: 0.86,
    care: 0.35,
    guess: 1.3,
    quick: 0.012,
  },
  normal: {
    error: 0.54,
    lead: 0,
    dodge: 0.075,
    plan: 0.15,
    patience: 0.6,
    idle: 0.45,
    shy: 0.89,
    care: 0.42,
    guess: 1.1,
    quick: 0.016,
  },
  hard: {
    error: 0.34,
    lead: 0.15,
    dodge: 0.12,
    plan: 0.4,
    patience: 0.7,
    idle: 0.24,
    shy: 0.95,
    care: 0.75,
    guess: 0.8,
    quick: 0.03,
  },
} as const;

const REACH = 1.2;
/** Turns that a bot tries when the way ahead is wet, nearest first. */
const TURNS = [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.6, -2.6, Math.PI];

export function bot(state: Readonly<State>, seat: number, skill: Skill, rng: Rng): Input {
  const me = state.players.find((p) => p.seat === seat) as Player;
  if (!isPlaying(state)) return NO_INPUT;
  if (me.mode === "wet") return go(Math.atan2(-me.y, -me.x), 0.8);
  if (me.mode !== "dry") return NO_INPUT;
  const s = SKILL[skill];
  // A mood lasts about half a second, so that mistakes look human and not like trembling.
  const beat = Math.floor(state.clock * 2.2 + seat * 0.37);
  const mood = (n: number) => mix(state.round, state.order[0] as number, state.rng.s & 0xffff, seat, beat, n);

  const threat = state.players.find((o) => o !== me && o.mode === "dry" && isThreat(o, me));
  // Stepping aside costs a turn, so only when the hit would end in the water.
  if (threat && me.charge < 0 && mood(1) < s.dodge && room(state, me, threat.dir) < 6) {
    const a = Math.atan2(me.y - threat.y, me.x - threat.x);
    const side = room(state, me, a + 1.5) > room(state, me, a - 1.5) ? 1.5 : -1.5;
    return go(safeTurn(state, me, a + side, s.shy, mood(2)), 1);
  }

  const target = pickTarget(state, me, s.plan, s.guess, mood);
  if (!target) return go(safeTurn(state, me, Math.atan2(-me.y, -me.x), 1, 0), 0.5);
  const far = Math.hypot(target.x - me.x, target.y - me.y);
  const speed = RULES.tapSpeed + (RULES.fullSpeed - RULES.tapSpeed) * Math.max(0, me.charge);
  const wait = (far / speed) * s.lead;
  const aim =
    Math.atan2(target.y + target.vy * wait - me.y, target.x + target.vx * wait - me.x) + (mood(3) - 0.5) * 2 * s.error;

  if (me.charge >= 0) {
    const beyond = room(state, target, aim);
    // A tap pushes a rival about 1.5 units and a full charge 4.9. Wait for what it takes, or as long as patience lasts.
    const enough = Math.min(s.patience, Math.max(0, (beyond - 1.5) / 3.4) + (mood(9) - 0.5) * s.guess);
    const inReach = far < 2.6 + me.charge * 3;
    const trapped = shakes(state, me);
    if ((inReach && me.charge >= enough) || trapped)
      return input({ ...stick(trapped ? safeTurn(state, me, aim, 1, 0) : aim, 1), a: false });
    const pull = inland(state, me);
    const way = Math.atan2(Math.sin(aim) + pull.y * s.care, Math.cos(aim) + pull.x * s.care);
    return input({ ...stick(safeTurn(state, me, way, s.shy, mood(4)), 0.9), a: true });
  }
  const start = far < 8 && me.rest === 0 && mood(5) > s.idle && rand(rng) < s.quick;
  // Come from the middle, so that the shove goes outwards.
  const inside = Math.hypot(target.x, target.y);
  const behind = inside > 3 && far > 4 ? s.plan * 2.4 : 0;
  const goX = target.x - (target.x / (inside || 1)) * behind;
  const goY = target.y - (target.y / (inside || 1)) * behind;
  const pull = inland(state, me);
  const toX = (goX - me.x) / (far || 1) + pull.x * s.care;
  const toY = (goY - me.y) / (far || 1) + pull.y * s.care;
  const way = safeTurn(state, me, Math.atan2(toY, toX) + (mood(6) - 0.5) * s.error, s.shy, mood(7));
  return input({ ...stick(way, mood(8) < s.idle ? 0.4 : 1), a: start, pressedA: start });
}

const stick = (angle: number, tilt: number) => ({ x: Math.cos(angle) * tilt, y: Math.sin(angle) * tilt });
const go = (angle: number, tilt: number): Input => input(stick(angle, tilt));

function isThreat(o: Player, me: Player): boolean {
  if (o.charge < 0.45 && o.dash <= 0) return false;
  const dx = me.x - o.x;
  const dy = me.y - o.y;
  const d = Math.hypot(dx, dy);
  return d < 9 && (Math.cos(o.dir) * dx + Math.sin(o.dir) * dy) / (d || 1) > 0.9;
}

/** Distance from a point to the water in one direction, up to 10. */
function room(state: Readonly<State>, from: { x: number; y: number }, angle: number): number {
  for (let d = REACH; d < 10; d += REACH) {
    if (!isFloor(state, from.x + Math.cos(angle) * d, from.y + Math.sin(angle) * d)) return d;
  }
  return 10;
}

/** Pull away from nearby water: longer when there is more of it, zero in the open. */
function inland(state: Readonly<State>, me: Player): { x: number; y: number } {
  let x = 0;
  let y = 0;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    for (const d of [1.8, 3.4]) {
      if (holds(state, me.x + Math.cos(a) * d, me.y + Math.sin(a) * d)) continue;
      x -= Math.cos(a) / d;
      y -= Math.sin(a) / d;
    }
  }
  // The last stand is lost at the rim.
  const home = state.phase === "last" ? 0.12 : 0;
  return { x: x - me.x * home, y: y - me.y * home };
}

function shakes(state: Readonly<State>, p: Player): boolean {
  const i = tileAt(p.x, p.y);
  return i < 0 || (state.shaking[i] as number) > 0;
}

function holds(state: Readonly<State>, x: number, y: number): boolean {
  const i = tileAt(x, y);
  return i >= 0 && state.tiles[i] !== 0 && state.shaking[i] === 0;
}

/** The wanted direction, or the nearest one that does not lead into the water. */
function safeTurn(state: Readonly<State>, me: Player, angle: number, shy: number, luck: number): number {
  if (luck > shy) return angle;
  for (const turn of TURNS) {
    const a = angle + turn;
    const ok = [1.5, 2.8].every((d) =>
      holds(state, me.x + me.vx * 0.12 + Math.cos(a) * d, me.y + me.vy * 0.12 + Math.sin(a) * d),
    );
    if (ok) return a;
  }
  // Water all around: stay on this tile.
  const i = tileAt(me.x, me.y);
  const spot = SPOTS[i];
  return spot ? Math.atan2(spot.y - me.y, spot.x - me.x) : Math.atan2(-me.y, -me.x);
}

function pickTarget(
  state: Readonly<State>,
  me: Player,
  plan: number,
  guess: number,
  mood: (n: number) => number,
): Player | null {
  const leader = crown(state);
  let best: Player | null = null;
  let lowest = Number.POSITIVE_INFINITY;
  for (const o of state.players) {
    if (o === me || o.mode !== "dry" || o.safe > 0.3) continue;
    const far = Math.hypot(o.x - me.x, o.y - me.y);
    const edge = room(state, o, Math.atan2(o.y - me.y, o.x - me.x));
    const cost = far + edge * plan * 0.7 - (o.seat === leader ? 3 * plan : 0) + mood(20 + o.seat) * 5 * guess;
    if (cost < lowest) {
      lowest = cost;
      best = o;
    }
  }
  return best;
}
