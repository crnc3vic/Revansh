import { angleTo, clamp, type Input, input, mix, NO_INPUT, type Rng, rand, type Skill } from "@gamerr/kit";
import { type Boat, isSolid, lagoonOf, openWater, reach, type State } from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";

export interface BotSkill {
  /** Seconds before new or newly claimed light is noticed. */
  reaction: number;
  /** How far it looks for danger, in units. */
  look: number;
  /** Share of moments in which it does not look at all. */
  lapse: number;
  wobble: number;
  /** How much it likes to steal light and to cut rivals off, 0 to 1. */
  nerve: number;
}

export const SKILL: Record<Skill, BotSkill> = {
  easy: { reaction: 0.5, look: 11, lapse: 0.16, wobble: 0.5, nerve: 0.35 },
  normal: { reaction: 0.3, look: 17, lapse: 0.07, wobble: 0.25, nerve: 0.6 },
  hard: { reaction: 0.18, look: 24, lapse: 0.02, wobble: 0.1, nerve: 0.8 },
};

/** Ways to go: turn this many radians at full steer, then straight on. The last two keep turning. */
const TURNS = [0, -0.35, 0.35, -0.8, 0.8, -1.4, 1.4, -2.2, 2.2, -4.7, 4.7];
const COS = TURNS.map(Math.cos);
const SIN = TURNS.map((turn) => Math.sin(Math.abs(turn)));
const THINK_EVERY = 4;
const RADIUS = RULES.speed / RULES.turn;

export const bot = (state: Readonly<State>, seat: number, skill: Skill, rng: Rng): Input =>
  play(state, seat, SKILL[skill], rng);

export function play(state: Readonly<State>, seat: number, skill: BotSkill, rng: Rng): Input {
  const me = state.boats.find((b) => b.seat === seat) as Boat;
  if (state.phase !== "ride") return NO_INPUT;
  // Thinking is slow, so bots take turns and hold their course in between.
  if ((state.steps + seat) % THINK_EVERY !== 0) return input({ x: me.helm, a: me.bursting });
  const cos = Math.cos(me.angle);
  const sin = Math.sin(me.angle);
  const mood = (salt: number, seconds: number) => mix(state.rng.s, seat, salt, Math.floor(state.clock / seconds));
  const noise = (rand(rng) - 0.5) * skill.wobble;

  // How far each way of steering stays clear, and the nearest light worth stealing.
  const clear = TURNS.map(() => skill.look);
  let prize: { x: number; z: number; angle: number } | null = null;
  let prizeAt = 16;
  const sight = Math.max(prizeAt, skill.look + 2);
  const meet = (x: number, z: number, r: number) => {
    // Seen from the boat: `f` ahead, `s` to the right.
    const f = (x - me.x) * cos + (z - me.z) * sin;
    const s = (z - me.z) * cos - (x - me.x) * sin;
    const d = Math.sqrt(f * f + s * s);
    if (d > skill.look + r) return;
    // Already this close, so only getting closer matters.
    const keep = Math.min(r, d - 0.05);
    for (let i = 0; i < TURNS.length; i++) {
      const at = along(f, s, i, keep);
      if (at < (clear[i] as number)) clear[i] = at;
    }
  };
  for (const other of state.boats) {
    for (const light of other.trail) {
      if (light.owner === seat || state.clock - light.solidFrom < skill.reaction) continue;
      const dx = light.x - me.x;
      const dz = light.z - me.z;
      if (dx > sight || dx < -sight || dz > sight || dz < -sight || !isSolid(state, light)) continue;
      if (me.afloat) meet(light.x, light.z, 1.15);
      const f = dx * cos + dz * sin;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (f > d * 0.2 && d < prizeAt && d > 1.5) {
        prizeAt = d;
        prize = light;
      }
    }
  }
  if (me.afloat) {
    for (const rock of lagoonOf(state).rocks) meet(rock.x, rock.z, rock.r + 1.2);
    for (const other of state.boats) if (other !== me && other.afloat) meet(other.x, other.z, 1.9);
  }

  // Where to go: beside a prize, across a rival's bow, or to open water.
  let goal: { x: number; z: number } = { x: (mood(1, 3) - 0.5) * 50, z: (mood(2, 3) - 0.5) * 24 };
  const share = openWater(state);
  if (me.afloat) goal = { x: goal.x * share, z: goal.z * share };
  let hunting = false;
  if (prize && mood(3, 2) < skill.nerve) {
    const forward = Math.abs(angleTo(me.angle, prize.angle)) < Math.PI / 2 ? 1 : -1;
    const dx = Math.cos(prize.angle) * forward;
    const dz = Math.sin(prize.angle) * forward;
    const side = Math.sign((me.z - prize.z) * dx - (me.x - prize.x) * dz) || 1;
    goal = { x: prize.x + dx * 4 - dz * side * 1.9, z: prize.z + dz * 4 + dx * side * 1.9 };
  } else if (me.afloat && mood(4, 2.5) < skill.nerve) {
    let near = 26;
    for (const other of state.boats) {
      if (other === me || !other.afloat) continue;
      const d = Math.hypot(other.x - me.x, other.z - me.z);
      if (d >= near) continue;
      near = d;
      const lead = 4 + d * 0.7;
      goal = { x: other.x + Math.cos(other.angle) * lead, z: other.z + Math.sin(other.angle) * lead };
      hunting = true;
    }
  }
  const wish = clamp(angleTo(me.angle, Math.atan2(goal.z - me.z, goal.x - me.x)) * 1.8, -1, 1);
  if (!me.afloat) return input({ x: clamp(wish + noise, -1, 1), a: me.glow > 0.6 });
  if (mood(5, 0.35) < skill.lapse) return input({ x: clamp(wish * 0.6 + noise, -1, 1) });

  let best = 0;
  let bestWorth = Number.NEGATIVE_INFINITY;
  TURNS.forEach((turn, i) => {
    const room = clear[i] as number;
    // The shore only costs speed, so it is a small worry.
    const a = me.angle + clamp(turn, -1.5, 1.5);
    const wall = Math.max(0, reach(me.x + Math.cos(a) * 6, me.z + Math.sin(a) * 6, share, 1) - 1);
    const worth = Math.min(room, 14) * 0.5 + room * 0.08 - Math.abs(turn - wish) * 0.9 - Math.min(wall, 0.5) * 5;
    if (worth > bestWorth) {
      bestWorth = worth;
      best = i;
    }
  });
  const steer = clamp((TURNS[best] as number) * 3, -1, 1);
  // With nothing in the way, steer smoothly instead of in fixed amounts.
  const free = clear.every((c) => c > 9);
  const x = clamp((free ? wish : steer) + noise, -1, 1);
  const a = hunting && (clear[best] as number) > 10 && me.glow > RULES.shieldNeeds + (me.bursting ? 0.03 : 0.3);
  return input({ x, a });
}

/** Distance along a way to go until it comes within `r` of a point `f` ahead and `s` to the right, or infinity. */
function along(f: number, s: number, way: number, r: number): number {
  const turn = TURNS[way] as number;
  const arc = Math.abs(turn);
  if (arc === 0) return f > 0 && Math.abs(s) < r ? Math.max(0, f - r) : Number.POSITIVE_INFINITY;
  const side = turn > 0 ? s : -s;
  const off = f * f + (side - RADIUS) ** 2;
  if (off < (RADIUS + r) ** 2 && off > (RADIUS - r) ** 2) {
    let a = Math.atan2(f, RADIUS - side);
    if (a < 0) a += Math.PI * 2;
    if (a <= arc) return Math.max(0, a * RADIUS - r);
  }
  // The straight part, seen from where the curve ends.
  const cos = COS[way] as number;
  const sin = SIN[way] as number;
  const x = f - RADIUS * sin;
  const y = side - RADIUS * (1 - cos);
  const ahead = x * cos + y * sin;
  return ahead > 0 && Math.abs(y * cos - x * sin) < r
    ? arc * RADIUS + Math.max(0, ahead - r)
    : Number.POSITIVE_INFINITY;
}
