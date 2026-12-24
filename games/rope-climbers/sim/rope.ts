import { clamp, STEP } from "@gamerr/kit";
import type { Goat, State } from "./index.ts";
import { RULES } from "./rules.ts";
import type { Mountain, Spot } from "./sections.ts";

const knot = (g: Readonly<Goat>): Spot => ({ x: g.x, y: g.y + RULES.knot });

/**
 * The way of a tight rope between two goats: straight, or over the edges of rock between them. Rock is a row of
 * columns, so this is the upper outline around the two ends and all corners between them.
 */
export function ropeWay(mountain: Mountain, a: Readonly<Goat>, b: Readonly<Goat>): Spot[] {
  const from = knot(a);
  const to = knot(b);
  const flip = from.x > to.x;
  const [left, right] = flip ? [to, from] : [from, to];
  const way: Spot[] = [left];
  const add = (p: Spot) => {
    while (way.length > 1) {
      const m = way[way.length - 1] as Spot;
      const k = way[way.length - 2] as Spot;
      if ((m.x - k.x) * (p.y - k.y) - (m.y - k.y) * (p.x - k.x) < 0) break;
      way.pop();
    }
    way.push(p);
  };
  for (const corner of mountain.corners) {
    if (corner.x <= left.x) continue;
    if (corner.x >= right.x) break;
    add(corner);
  }
  add(right);
  return flip ? way.reverse() : way;
}

export function wayLength(way: readonly Spot[]): number {
  let sum = 0;
  for (let i = 1; i < way.length; i++) {
    const a = way[i - 1] as Spot;
    const b = way[i] as Spot;
    sum += Math.sqrt((b.x - a.x) ** 2 + (b.y - a.y) ** 2);
  }
  return sum;
}

/** Unit vector from one spot to the next, or straight up when they are the same. */
function towards(a: Spot, b: Spot): Spot {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  return d > 1e-6 ? { x: dx / d, y: dy / d } : { x: 0, y: 1 };
}

interface Joint {
  a: Goat;
  b: Goat;
  /** From each goat along the rope. */
  ua: Spot;
  ub: Spot;
  stretch: number;
  mass: number;
  sum: number;
}

/** One over the mass along x and y. Rock takes any pull towards itself. */
function lightness(g: Readonly<Goat>, u: Spot): { x: number; y: number } {
  if (g.holding) return { x: 0, y: 0 };
  if (g.on === null)
    return { x: g.wall !== 0 && g.wall === Math.sign(u.x) ? 0 : 1 / RULES.airMass, y: 1 / RULES.airMass };
  return { x: 1 / RULES.groundMass, y: u.y <= 0 ? 0 : 1 / RULES.groundMass };
}

/** Measures every rope, pulls the goats and notes who hangs from whom. */
export function pullRopes(state: State, mountain: Mountain): void {
  const { goats, ropes } = state;
  const joints: Joint[] = [];
  for (let i = 0; i < ropes.length; i++) {
    const a = goats[i] as Goat;
    const b = goats[i + 1] as Goat;
    const rope = ropes[i] as State["ropes"][0];
    const way = ropeWay(mountain, a, b);
    const length = wayLength(way);
    const ua = towards(way[0] as Spot, way[1] as Spot);
    const ub = towards(way.at(-1) as Spot, way.at(-2) as Spot);
    // A goat that digs in hauls the one that hangs from it.
    const hauls = (g: Goat, other: Goat) => g.holding && g.on !== null && other.on === null && !other.holding;
    const target = hauls(a, b) || hauls(b, a) ? RULES.shortRope : RULES.rope;
    // The rope can only be taken in as fast as the load follows.
    if (target < rope.rest) rope.rest = Math.max(target, Math.min(rope.rest, length) - RULES.reel * STEP);
    else if (!a.hanging && !b.hanging) rope.rest = Math.min(target, rope.rest + RULES.payOut * STEP);
    rope.stretch = length - rope.rest;
    rope.upA = ua.y;
    rope.upB = ub.y;
    rope.sideA = ua.x;
    rope.sideB = ub.x;
    if (rope.stretch <= 0) continue;
    const la = lightness(a, ua);
    const lb = lightness(b, ub);
    const w = ua.x * ua.x * la.x + ua.y * ua.y * la.y + ub.x * ub.x * lb.x + ub.y * ub.y * lb.y;
    // Against rock a slanted pull would act like a wedge and throw goats into the sky. The limit below prevents it.
    if (w <= 1e-6) continue;
    joints.push({ a, b, ua, ub, stretch: rope.stretch, mass: 1 / Math.max(0.2, w), sum: 0 });
  }

  // A soft constraint: behaves like a spring with this many swings per second, and is stable at any stiffness.
  const omega = Math.PI * 2 * RULES.ropeSpring;
  const calm = 2 * RULES.ropeCalm + omega * STEP;
  const hard = STEP * omega * calm;
  const bias = omega / calm;
  const share = hard / (1 + hard);
  const slack = 1 / (1 + hard);
  for (let round = 0; round < RULES.ropeRounds; round++) {
    for (let k = 0; k < joints.length; k++) {
      // Back and forth, so that no end of the rope is favoured.
      const j = joints[round % 2 === 0 ? k : joints.length - 1 - k] as Joint;
      const closing = j.a.vx * j.ua.x + j.a.vy * j.ua.y + j.b.vx * j.ub.x + j.b.vy * j.ub.y;
      const wanted = j.mass * share * (Math.min(40, bias * j.stretch) - closing) - slack * j.sum;
      const sum = Math.max(0, j.sum + wanted);
      const pull = sum - j.sum;
      j.sum = sum;
      const la = lightness(j.a, j.ua);
      const lb = lightness(j.b, j.ub);
      j.a.vx += j.ua.x * pull * la.x;
      j.a.vy += j.ua.y * pull * la.y;
      j.b.vx += j.ub.x * pull * lb.x;
      j.b.vy += j.ub.y * pull * lb.y;
    }
  }

  findHanging(state);
}

/** A goat hangs when a tight rope leads up from it to one that stands, or to one that hangs itself. */
function findHanging({ goats, ropes }: State): void {
  for (const g of goats) g.hanging = false;
  const stands = (g: Goat) => g.on !== null || g.holding || g.hanging;
  const tight = (r: State["ropes"][0]) => r.stretch > -0.25;
  const look = (i: number) => {
    const g = goats[i] as Goat;
    if (g.on !== null || g.holding) return;
    const before = ropes[i - 1];
    const after = ropes[i];
    if (before && tight(before) && before.upB > 0.3 && stands(goats[i - 1] as Goat)) g.hanging = true;
    if (after && tight(after) && after.upA > 0.3 && stands(goats[i + 1] as Goat)) g.hanging = true;
  };
  for (let i = 0; i < goats.length; i++) look(i);
  for (let i = goats.length - 1; i >= 0; i--) look(i);
}

/** The strongest pull on a goat, as a direction, or null when both its ropes are loose. */
export function pullOn({ goats, ropes }: Readonly<State>, i: number): Spot | null {
  const before = i > 0 ? ropes[i - 1] : undefined;
  const after = i < goats.length - 1 ? ropes[i] : undefined;
  const a = before && before.stretch > -0.25 ? before.upB : -2;
  const b = after && after.stretch > -0.25 ? after.upA : -2;
  if (a === -2 && b === -2) return null;
  const [x, y] = a >= b ? [before?.sideB ?? 0, a] : [after?.sideA ?? 0, b];
  return { x: clamp(x, -1, 1), y: clamp(y, -1, 1) };
}
