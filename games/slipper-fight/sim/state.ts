import type { Emit, Rng } from "@gamerr/kit";
import { clamp, lerp } from "@gamerr/kit";
import { HALF_X, HALF_Y, ISLANDS, type Island, middle, outside, type Spot, tileAt } from "./islands.ts";
import { type JarKind, type Mode, type Power, RULES, startSize } from "./rules.ts";

export interface Player {
  seat: number;
  team: number;
  /** "out" is out for the round, or for `timer` seconds where players come back. */
  status: "up" | "out";
  timer: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Where she looks, in radians. */
  dir: number;
  /** Seconds left of presses that came a little early. */
  tap: number;
  dashTap: number;
  dash: number;
  dashRest: number;
  slap: number;
  slapRest: number;
  /** Seconds without ground, and outside the line. */
  over: number;
  outFor: number;
  safe: number;
  /** Seconds in which a push still moves her, who pushed, and for how long that counts. */
  pushed: number;
  pushBy: number;
  pushFor: number;
  dizzy: number;
  /** Seconds without a move, for the flowerpot. */
  still: number;
  twinRest: number;
  /** Oldest first. */
  powers: Power[];
  tray: boolean;
  /** Hide and seek: true while she looks like one of the things around her. */
  hidden: boolean;
  /** What she looks like then: 0 pot, 1 barrel, 2 crate. */
  guise: number;
  score: number;
  /** Seconds with the golden slipper. */
  gold: number;
  stats: Stats;
}

export interface Stats {
  wins: number;
  hits: number;
  slaps: number;
  back: number;
  pushes: number;
  blasts: number;
  throws: number;
  dashes: number;
  jars: number;
  swims: number;
  own: number;
  first: number;
  walked: number;
  hid: number;
}

export interface Slipper {
  id: number;
  seat: number;
  state: "out" | "home" | "floor";
  x: number;
  y: number;
  /** Direction of flight, a unit long. */
  dx: number;
  dy: number;
  flown: number;
  /** From the slipper sale. It never comes back. */
  extra: boolean;
  fire: boolean;
  ice: boolean;
  boom: boolean;
  ghost: boolean;
  /** Seconds until it blows up, or 0. */
  fuse: number;
  /** Distance to the next patch of fire or ice. */
  drip: number;
}

export interface Patch {
  id: number;
  kind: "fire" | "ice";
  seat: number;
  x: number;
  y: number;
  left: number;
}

export interface Twin {
  id: number;
  seat: number;
  x: number;
  y: number;
  dir: number;
  left: number;
}

export interface Jar {
  id: number;
  x: number;
  y: number;
  kind: JarKind;
}

/** A plain thing in hide and seek. */
export interface Prop {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  guise: number;
}

export type Phase = "vote" | "help" | "ready" | "shuffle" | "fight" | "won" | "end";

export interface State {
  rng: Rng;
  /** Fixed for the match, for the moods of bots and plain things. */
  salt: number;
  quick: boolean;
  phase: Phase;
  /** Seconds left in this phase, or 0 when nothing ends it. */
  clock: number;
  /** Seconds of play in this round, and in the match. */
  time: number;
  total: number;
  round: number;
  order: number[];
  mode: Mode;
  /** Trays for players who are behind. */
  help: boolean;
  /** The choice of each seat, -1 without one. Bots count only when nobody else is there. */
  votes: { seat: number; bot: boolean; value: number }[];
  modes: Mode[];
  players: Player[];
  /** Points of the two teams. */
  teams: [number, number];
  slippers: Slipper[];
  patches: Patch[];
  twins: Twin[];
  jars: Jar[];
  props: Prop[];
  /** The golden slipper, or null. `seat` carries it, -1 for nobody. */
  gold: { x: number; y: number; seat: number } | null;
  hunters: number[];
  nextJar: number;
  /** Kinds of jars that come next. */
  bag: JarKind[];
  /** 1 is the line at the start, 0 the small one, -1 gone. */
  line: number;
  squeeze: number;
  /** Seats in the decider, or null. */
  finalists: number[] | null;
  /** Winner of the round just played: a seat, or a team in a team match. -1 for nobody. */
  last: number;
  champion: number;
  /** Someone has been out in this round. */
  anyOut: boolean;
  freeze: number;
  /** By seat: whether she bends the flight of her slipper now. */
  held: boolean[];
  nextId: number;
}

export interface Hit {
  victim: Player;
  /** Seat, or -1 when it is her own fault. */
  by: number;
  how: "slipper" | "back" | "slap" | "fire" | "blast" | "water" | "edge" | "line";
  /** Direction of the blow. */
  dx: number;
  dy: number;
  /** The nearest one gets the credit. */
  distance: number;
  /** The slipper that did it. */
  slipper?: Slipper;
}

export type Out = { emit: Emit; hits: Hit[] };

export const islandOf = (state: Readonly<State>): Island =>
  ISLANDS[state.order[Math.max(0, state.round) % state.order.length] as number] as Island;

export const find = (state: Readonly<State>, seat: number): Player =>
  state.players.find((p) => p.seat === seat) as Player;

/** In a decider between single players there are no teams. */
export const inTeams = (state: Readonly<State>): boolean => state.mode === "teams";

/** Whether `a` can put `b` out. Also decides through whom slippers fly. */
export function rivals(state: Readonly<State>, a: number, b: number): boolean {
  if (a === b) return false;
  if (inTeams(state)) return find(state, a).team !== find(state, b).team;
  if (state.mode === "hide" && !state.finalists) return state.hunters.includes(a) !== state.hunters.includes(b);
  return true;
}

export const isPot = (p: Readonly<Player>): boolean =>
  p.hidden || (p.powers.includes("pot") && p.still >= RULES.potAfter && p.status === "up");

const tile = (island: Island, x: number, y: number): string => island.tiles[tileAt(x, y)] ?? outside(island.theme);

export const stopsPlayer = (island: Island, x: number, y: number): boolean => "#on".includes(tile(island, x, y));
export const stopsSlipper = (island: Island, x: number, y: number): boolean => "#o".includes(tile(island, x, y));
export const isFloor = (island: Island, x: number, y: number): boolean => ".=".includes(tile(island, x, y));
export const isSea = (island: Island, x: number, y: number): boolean => tile(island, x, y) === "~";

export const onIce = (state: Readonly<State>, x: number, y: number): boolean =>
  state.patches.some((p) => p.kind === "ice" && Math.hypot(p.x - x, p.y - y) < RULES.iceRadius);

/** True where one can stand: ground, or ice on the sea. */
export function holds(state: Readonly<State>, x: number, y: number): boolean {
  const island = islandOf(state);
  return isFloor(island, x, y) || (isSea(island, x, y) && onIce(state, x, y));
}

/** Half the width and height inside the dotted line. */
export function lineSize(state: Readonly<State>, line = state.line): Spot {
  const size = startSize(state.players.length);
  if (line < 0) return { x: RULES.lineSmallX * (1 + line), y: RULES.lineSmallY * (1 + line) };
  return {
    x: lerp(RULES.lineSmallX, HALF_X * 1.04 * size, line),
    y: lerp(RULES.lineSmallY, HALF_Y * 1.04 * size, line),
  };
}

/** 1 on the line, less inside it. */
export function lineShare(size: Spot, x: number, y: number): number {
  const a = Math.abs(x) / Math.max(size.x, 0.01);
  const b = Math.abs(y) / Math.max(size.y, 0.01);
  const most = Math.max(a, b);
  const least = Math.min(a, b);
  // A rectangle with round corners: the eighth root of a^8 + b^8.
  return most === 0 ? 0 : most * (1 + (least / most) ** 8) ** 0.125;
}

/** No wall or pot between two places. */
export function sees(island: Island, ax: number, ay: number, bx: number, by: number): boolean {
  const d = Math.hypot(bx - ax, by - ay);
  const n = Math.ceil(d / 0.7);
  for (let i = 1; i < n; i++) if (stopsSlipper(island, lerp(ax, bx, i / n), lerp(ay, by, i / n))) return false;
  return true;
}

/** Moves a round body out of walls and pots. */
export function pushOut(island: Island, body: { x: number; y: number }, r: number): void {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const i = tileAt(body.x + dx * r, body.y + dy * r);
      if (i < 0 || !"#on".includes(island.tiles[i] as string)) continue;
      const m = middle(i);
      const nx = clamp(body.x, m.x - 1, m.x + 1);
      const ny = clamp(body.y, m.y - 1, m.y + 1);
      const ox = body.x - nx;
      const oy = body.y - ny;
      const d = Math.hypot(ox, oy);
      if (d >= r) continue;
      if (d > 0.0001) {
        body.x = nx + (ox / d) * r;
        body.y = ny + (oy / d) * r;
      } else {
        // The middle is inside: leave by the nearest side.
        const sx = body.x - m.x;
        const sy = body.y - m.y;
        if (Math.abs(sx) > Math.abs(sy)) body.x = m.x + Math.sign(sx || 1) * (1 + r);
        else body.y = m.y + Math.sign(sy || 1) * (1 + r);
      }
    }
  }
}

/** The nearest place where one can stand. */
export function nearestFloor(state: Readonly<State>, x: number, y: number): Spot {
  const { floor } = islandOf(state);
  let best = floor[0] as Spot;
  let near = Number.POSITIVE_INFINITY;
  for (const s of floor) {
    const d = Math.hypot(s.x - x, s.y - y);
    if (d >= near) continue;
    near = d;
    best = s;
  }
  return best;
}

/** Slippers that she still has in her hands. */
export function inHand(state: Readonly<State>, p: Readonly<Player>): number {
  let away = 0;
  for (const s of state.slippers) if (s.seat === p.seat && !s.extra) away++;
  return Math.max(0, (p.powers.includes("pair") ? 2 : 1) - away);
}

/** The one with the most points, or -1. A team in a team match. */
export function leader(state: Readonly<State>): number {
  if (inTeams(state)) return state.teams[0] === state.teams[1] ? -1 : state.teams[0] > state.teams[1] ? 0 : 1;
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
