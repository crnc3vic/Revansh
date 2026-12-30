import {
  angleTo,
  clamp,
  type Input,
  input,
  mix,
  NO_INPUT,
  type Rng,
  rand,
  randRange,
  type Skill,
  TAU,
} from "@gamerr/kit";
import { cast, type Hit, type Things } from "./sim/geometry.ts";
import { bounceLimit, crown, light, type Shell, type State, type Tank, things, yardOf } from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";

export interface Level {
  /** Seconds before it notices a shell, and before it lets go of a shot. */
  react: number;
  /** Largest error of a shot in radians. */
  miss: number;
  /** Chance per step to look for a shot. */
  look: number;
  /** How well it aims ahead of a moving tank, 0 to 1. */
  lead: number;
  /** Share of shells that it tries to dodge. */
  dodge: number;
  /** Bounces it can think ahead. */
  bank: number;
}

export const LEVELS: Record<Skill, Level> = {
  easy: { react: 0.75, miss: 0.32, look: 0.025, lead: 0, dodge: 0.12, bank: 0 },
  normal: { react: 0.62, miss: 0.26, look: 0.038, lead: 0, dodge: 0.21, bank: 0 },
  hard: { react: 0.4, miss: 0.15, look: 0.085, lead: 0.3, dodge: 0.45, bank: 1 },
};

export const bot = (state: Readonly<State>, seat: number, skill: Skill, rng: Rng): Input =>
  play(state, seat, LEVELS[skill], rng);

const hit: Hit = { distance: 0, nx: 0, nz: 0, cube: -1, fence: false };
const push = (angle: number, a = false): Input => input({ x: Math.cos(angle), y: -Math.sin(angle), a });

export function play(state: Readonly<State>, seat: number, level: Level, rng: Rng): Input {
  const me = state.tanks.find((t) => t.seat === seat);
  if (me?.status !== "on" || state.phase !== "fight") return NO_INPUT;
  const world = things(state);
  const danger = threat(state, world, me, level);

  if (me.aiming) {
    // Too late to aim well: shoot now and get away.
    if (danger !== null && me.aimFor > level.react) return push(danger);
    if (me.aimFor > 1.8) return NO_INPUT;
    const goal = bestAngle(state, world, me, level, rng);
    if (goal === null) return me.aimFor > 0.9 ? NO_INPUT : push(me.gun + 0.6, true);
    const error = (mix(state.salt, seat, me.shots) * 2 - 1) * level.miss;
    const ready = Math.abs(angleTo(me.gun, goal + error)) < 0.04 && me.aimFor > level.react;
    return push(goal + error, !ready);
  }
  if (danger !== null) return push(danger);
  const loaded = me.ammo > 0 && !state.tanks.every((t) => t === me || t.status !== "on");
  if (loaded && rand(rng) < level.look && bestAngle(state, world, me, level, rng) !== null) return push(me.hull, true);
  return travel(state, world, me);
}

/** The angle nearest to where the gun points now that would hit someone, among a few that are tried. */
function bestAngle(state: Readonly<State>, world: Things, me: Tank, level: Level, rng: Rng): number | null {
  let best: number | null = null;
  let most = 0;
  const consider = (angle: number, bank: number) => {
    const value = worth(state, world, me, angle, level, bank) / (0.6 + Math.abs(angleTo(me.gun, angle)));
    if (value <= most) return;
    most = value;
    best = angle;
  };
  for (const t of state.tanks) {
    if (t === me || t.status !== "on") continue;
    const time = Math.hypot(t.x - me.x, t.z - me.z) / RULES.shellSpeed;
    consider(Math.atan2(t.z + t.vz * time * level.lead - me.z, t.x + t.vx * time * level.lead - me.x), 0);
  }
  if (level.bank > 0) {
    consider(me.gun, level.bank);
    for (let i = 0; i < 3; i++) consider(me.gun + randRange(rng, -1, 1) * (i === 0 ? 0.3 : Math.PI), level.bank);
  }
  return best;
}

/** Points that a shot at this angle would bring if everybody drove on as now. 0 for a miss. */
function worth(state: Readonly<State>, world: Things, me: Tank, angle: number, level: Level, bank: number): number {
  let { x, z } = me;
  let dx = Math.cos(angle);
  let dz = Math.sin(angle);
  let time = 0;
  const speed = RULES.shellSpeed * (me.special === "superball" ? RULES.superSpeed : 1);
  const limit = Math.min(bank, bounceLimit(state, me.special));
  for (let bounce = 0; bounce <= limit; bounce++) {
    cast(world, x, z, dx, dz, RULES.shellRadius, 60, hit);
    let first = hit.distance;
    let target: Tank | null = null;
    for (const t of state.tanks) {
      if (t.status !== "on" || (t === me && bounce === 0)) continue;
      const lead = t === me ? 0 : level.lead;
      let along = (t.x - x) * dx + (t.z - z) * dz;
      const later = (time + Math.max(0, along) / speed) * lead;
      const ex = t.x + t.vx * later - x;
      const ez = t.z + t.vz * later - z;
      along = ex * dx + ez * dz;
      if (along <= 0 || along >= first || Math.abs(ez * dx - ex * dz) > 1.1) continue;
      first = along;
      target = t;
    }
    if (target === me || target?.safe) return 0;
    if (target) {
      const points = bounce > 0 ? RULES.bankPoints : RULES.directPoints;
      const extra = target.seat === crown(state) ? RULES.crownPoints : 0;
      return (points + extra) / (1 + time + first / speed);
    }
    x += dx * hit.distance;
    z += dz * hit.distance;
    time += hit.distance / speed;
    const into = dx * hit.nx + dz * hit.nz;
    dx -= 2 * into * hit.nx;
    dz -= 2 * into * hit.nz;
  }
  return 0;
}

/** The way out if a shell is about to hit, else null. */
function threat(state: Readonly<State>, world: Things, me: Tank, level: Level): number | null {
  if (me.safe > 0.4) return null;
  let soonest = 0.9;
  let way: number | null = null;
  const check = (s: Shell, x: number, z: number, dx: number, dz: number, start: number, length: number) => {
    const along = (me.x - x) * dx + (me.z - z) * dz;
    const time = start + along / RULES.shellSpeed;
    if (along <= 0 || along - 1 > length || time > soonest) return;
    const off = (me.z - z) * dx - (me.x - x) * dz;
    if (Math.abs(off) > 1.9) return;
    soonest = time;
    const side = off === 0 ? (mix(state.salt, s.id, me.seat) < 0.5 ? 1 : -1) : Math.sign(off);
    way = Math.atan2(dx * side, -dz * side);
  };
  for (const s of state.shells) {
    if (s.age < level.react || Math.hypot(s.x - me.x, s.z - me.z) > 16) continue;
    if (mix(state.salt, s.id, me.seat, 5) > level.dodge) continue;
    cast(world, s.x, s.z, s.dx, s.dz, RULES.shellRadius, 18, hit);
    const { distance, nx, nz } = hit;
    check(s, s.x, s.z, s.dx, s.dz, 0, distance);
    if (s.bounces >= bounceLimit(state, s.kind) || distance >= 18) continue;
    const into = s.dx * nx + s.dz * nz;
    const x = s.x + s.dx * distance;
    const z = s.z + s.dz * distance;
    check(s, x, z, s.dx - 2 * into * nx, s.dz - 2 * into * nz, distance / RULES.shellSpeed, 10);
  }
  if (way === null) return null;
  // Against a wall the other side is the better one.
  cast(world, me.x, me.z, Math.cos(way), Math.sin(way), RULES.tankRadius, 1.6, hit);
  return hit.distance < 1 ? way + Math.PI : way;
}

/** Drives towards a crate, a rival or a place it likes, around whatever is in the way. */
function travel(state: Readonly<State>, world: Things, me: Tank): Input {
  const mood = (n: number, seconds: number) =>
    mix(state.salt, me.seat, state.round, Math.floor(state.clock / seconds), n);
  let gx = 0;
  let gz = 0;
  if (state.finalists) {
    const r = light(state) * 0.5;
    const a = mood(1, 1.5) * TAU;
    gx = Math.cos(a) * r;
    gz = Math.sin(a) * r;
  } else {
    const { open } = yardOf(state);
    const spot = open[Math.floor(mood(2, 3.5) * open.length)] as { x: number; z: number };
    gx = spot.x;
    gz = spot.z;
    if (mood(3, 3.5) < 0.5) {
      let near = 99;
      for (const t of state.tanks) {
        const d = Math.hypot(t.x - me.x, t.z - me.z);
        if (t === me || t.status !== "on" || d >= near || d < 9) continue;
        near = d;
        gx = t.x;
        gz = t.z;
      }
    }
    if (!me.special)
      for (const c of state.crates)
        if (Math.hypot(c.x - me.x, c.z - me.z) < 16 && mix(state.salt, me.seat, c.id) < 0.75) {
          gx = c.x;
          gz = c.z;
        }
  }
  const far = Math.hypot(gx - me.x, gz - me.z);
  if (far < 0.8) return NO_INPUT;
  const goal = Math.atan2(gz - me.z, gx - me.x);
  const reach = Math.min(5, far);
  if (!cast(world, me.x, me.z, Math.cos(goal), Math.sin(goal), RULES.tankRadius, reach, hit)) return push(goal);
  let best = goal;
  let most = Number.NEGATIVE_INFINITY;
  for (let i = -4; i <= 5; i++) {
    const a = goal + (i / 10) * TAU;
    cast(world, me.x, me.z, Math.cos(a), Math.sin(a), RULES.tankRadius, reach, hit);
    // Going on as before wins against turning back, so nobody trembles in front of a wall.
    const score =
      clamp(hit.distance / reach, 0, 1) * 1.6 +
      Math.cos(a - goal) +
      Math.cos(a - me.hull) * 0.55 -
      (hit.distance < 0.5 ? 2 : 0);
    if (score <= most) continue;
    most = score;
    best = a;
  }
  return push(best);
}
