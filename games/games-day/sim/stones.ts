import { clamp, type Emit, type Input, lerp, NO_INPUT, type Rng, STEP, shuffle } from "@gamerr/kit";
import { RULES } from "./rules.ts";
import type { Mark } from "./types.ts";

const R = RULES.stones;

export interface Stone {
  seat: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** Sideways pull while it slides. */
  curve: number;
}

/** The target lies at 0, 0. The players stand on an arc on its +z side. */
export interface Stones {
  kind: "stones";
  end: number;
  /** Seconds left to flick in this end. */
  clock: number;
  /** True once the time to flick is over and the stones come to rest. */
  settling: boolean;
  /** Seat ids from left to right on the arc. New for every end. */
  order: number[];
  thrown: number[];
  stones: Stone[];
  seats: number[];
}

export function startStones(seats: readonly number[], rng: Rng): Stones {
  return {
    kind: "stones",
    end: 0,
    clock: R.aimSeconds,
    settling: false,
    order: shuffle(rng, seats),
    thrown: [],
    stones: [],
    seats: [...seats],
  };
}

/** Where a player stands, and the direction to the target in radians from -z towards +x. */
export function stand(s: Stones, seat: number): { x: number; z: number; facing: number } {
  const a = (s.order.indexOf(seat) - (s.order.length - 1) / 2) * R.gap;
  return { x: Math.sin(a) * R.distance, z: Math.cos(a) * R.distance, facing: -a };
}

/** Length of a slide for a finger speed. */
export const slide = (speed: number) =>
  lerp(R.shortest, R.longest, clamp((speed - R.softFlick) / (R.hardFlick - R.softFlick), 0, 1));

export const flickId = (s: Stones) => `stone-${s.end}`;

export function stepStones(s: Stones, inputs: readonly Input[], rng: Rng, emit: Emit): boolean {
  if (!s.settling) {
    s.clock -= STEP;
    for (const seat of s.seats) {
      if (s.thrown.includes(seat)) continue;
      const flick = (inputs[seat] ?? NO_INPUT).actions.find((a) => a.type === "flick" && a.id === flickId(s));
      if (flick?.type !== "flick") continue;
      const from = stand(s, seat);
      const angle = from.facing + clamp(flick.angle * R.aim, -1, 1);
      const v = Math.sqrt(2 * R.friction * slide(flick.speed));
      s.thrown.push(seat);
      s.stones.push({
        seat,
        x: from.x,
        z: from.z,
        vx: Math.sin(angle) * v,
        vz: -Math.cos(angle) * v,
        curve: clamp(flick.curve, -1, 1) * R.curve,
      });
      emit({ type: "slide", seat, x: from.x, z: from.z, power: v / 17 });
    }
    if (s.clock <= 0 || s.thrown.length === s.seats.length) s.settling = true;
  }
  move(s, emit);
  if (!s.settling || s.stones.some((t) => t.vx !== 0 || t.vz !== 0)) return false;
  if (s.end + 1 >= R.ends) return true;
  s.end++;
  s.clock = R.aimSeconds;
  s.settling = false;
  s.thrown = [];
  s.order = shuffle(rng, s.order);
  emit({ type: "end" });
  return false;
}

function move(s: Stones, emit: Emit): void {
  for (const t of s.stones) {
    const v = Math.hypot(t.vx, t.vz);
    if (v === 0) continue;
    const slower = Math.max(0, v - R.friction * STEP);
    const [nx, nz] = [t.vx / v, t.vz / v];
    t.vx = nx * slower - nz * t.curve * STEP * Math.min(1, v / 4);
    t.vz = nz * slower + nx * t.curve * STEP * Math.min(1, v / 4);
    if (slower === 0) t.vx = t.vz = 0;
    t.x += t.vx * STEP;
    t.z += t.vz * STEP;
  }
  // All hits of a step are worked out from the same moment, so the order of the list does not matter.
  const change = s.stones.map(() => ({ x: 0, z: 0, vx: 0, vz: 0 }));
  for (let i = 0; i < s.stones.length; i++) {
    for (let j = i + 1; j < s.stones.length; j++) {
      const a = s.stones[i] as Stone;
      const b = s.stones[j] as Stone;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const d = Math.hypot(dx, dz);
      if (d >= R.radius * 2 || d === 0) continue;
      const [nx, nz] = [dx / d, dz / d];
      const [ca, cb] = [change[i] as Stone, change[j] as Stone];
      const apart = (R.radius * 2 - d) / 2;
      ca.x -= nx * apart;
      ca.z -= nz * apart;
      cb.x += nx * apart;
      cb.z += nz * apart;
      const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
      if (closing <= 0) continue;
      const push = (closing * (1 + R.bounce)) / 2;
      ca.vx -= nx * push;
      ca.vz -= nz * push;
      cb.vx += nx * push;
      cb.vz += nz * push;
      if (closing > 0.6) emit({ type: "clack", x: a.x + dx / 2, z: a.z + dz / 2, power: Math.min(1, closing / 12) });
    }
  }
  s.stones.forEach((t, i) => {
    const c = change[i] as Stone;
    t.x += c.x;
    t.z += c.z;
    t.vx += c.vx;
    t.vz += c.vz;
  });
  for (const t of s.stones) {
    if (!isOut(t)) continue;
    emit({ type: "off", seat: t.seat, x: t.x, z: t.z, power: 0.4 });
  }
  s.stones = s.stones.filter((t) => !isOut(t));
}

const isOut = (t: Stone) => {
  const d = Math.hypot(t.x, t.z);
  return d > R.edge || (d > R.distance + 1 && t.z < 0);
};

export function worth(t: { x: number; z: number }): number {
  const d = Math.hypot(t.x, t.z);
  return R.rings.find((r) => d <= r.radius)?.points ?? 0;
}

export function marksStones(s: Stones): Mark[] {
  return s.seats.map((seat) => {
    const mine = s.stones.filter((t) => t.seat === seat);
    const value = mine.reduce((sum, t) => sum + worth(t), 0);
    return {
      seat,
      value,
      tie: -Math.min(99, ...mine.map((t) => Math.hypot(t.x, t.z))),
      unit: "points",
      shown: value,
    };
  });
}
