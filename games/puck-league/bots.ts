import { clamp, type Input, input, mix, type Rng, rand, type Skill } from "@gamerr/kit";
import { type Figure, forward, type State } from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";

const SKILL = {
  /** `aim`: error in radians. `notice`: chance per second to use an opening. `react`: seconds of old habits. */
  easy: { aim: 0.55, notice: 0.8, pace: 0.65, react: 0.7, reads: 0.1 },
  normal: { aim: 0.45, notice: 1.2, pace: 0.73, react: 0.6, reads: 0.17 },
  hard: { aim: 0.26, notice: 2.5, pace: 0.86, react: 0.4, reads: 0.42 },
} as const;

interface Spot {
  x: number;
  z: number;
}

const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

/** Plays for one figure. It sees only what everyone sees on the TV. */
export function bot(state: Readonly<State>, me: Readonly<Figure>, skill: Skill, rng: Rng): Input {
  const s = SKILL[skill];
  const { puck, figures } = state;
  // Moods change every reaction time, so a bot keeps a plan and is late to change it.
  const beat = Math.floor(state.time / s.react);
  const mood = (salt: number, slow = 1) => mix(state.seed, me.id, Math.floor(beat / slow), salt);
  const dir = forward(me.team);
  const holder = figures[puck.owner];
  if (holder === me) return attack(state, me, s, mood, rng);

  const mates = figures.filter((f) => f.team === me.team);
  const home: Spot = { x: -dir * RULES.halfX, z: 0 };
  // The mate nearest to its own gate stays there, unless it is the best one to reach the puck.
  const ahead = clamp(far(me, puck) / 26, 0, 0.7) * s.reads;
  const meet: Spot = {
    x: clamp(puck.x + puck.vx * ahead, -RULES.halfX + 1, RULES.halfX - 1),
    z: clamp(puck.z + puck.vz * ahead, -RULES.halfZ + 1, RULES.halfZ - 1),
  };
  const cost = (f: Figure) => far(f, meet) + (f.stagger > 0 ? 8 : 0);
  const first = mates.reduce((a, b) => (cost(b) < cost(a) ? b : a));
  const guard = mates
    .filter((f) => f !== first && f !== holder)
    .reduce<Figure | null>((a, b) => (!a || far(b, home) < far(a, home) ? b : a), null);

  const ours = holder?.team === me.team;
  if (first === me && !ours) {
    const target = holder ? { x: puck.x + holder.vx * 0.12, z: puck.z + holder.vz * 0.12 } : meet;
    const near = far(me, target);
    const press =
      holder && holder.safe <= 0
        ? near < 4.2 && me.lungeWait <= 0 && rand(rng) < s.notice / 90
        : !holder && near < 2.6 && (puck.x - me.x) * dir > 0.4 && rand(rng) < s.notice / 60;
    if (press && !holder) return steer(me, shotTarget(state, me, mood), 1, (mood(9) - 0.5) * 2 * s.aim, true);
    return steer(me, target, s.pace, 0, press ?? false);
  }
  if (guard === me) {
    // Stand on the line between puck and gate, further out when the puck is far away.
    const out = clamp(far(puck, home) * 0.18, 1.6, 5);
    const d = Math.max(0.1, far(puck, home));
    let z = (puck.z / d) * out;
    const seconds = puck.vx * dir < -8 ? (home.x + dir * out - puck.x) / puck.vx : -1;
    if (seconds > 0 && seconds < 1) z = (puck.z + puck.vz * seconds) * s.reads + z * (1 - s.reads);
    const gate = state.gates[me.team];
    const spot = { x: home.x + dir * out, z: clamp(z + (mood(4, 3) - 0.5) * s.aim * 6, -gate, gate) };
    return steer(me, spot, s.pace, 0, false);
  }
  // Look for space to be passed to, or cover the middle.
  const lane = (mood(2, 8) < 0.5 ? -1 : 1) * (4 + mood(3, 8) * 4);
  const x = ours ? clamp(puck.x + dir * (4 + mood(5, 8) * 6), -16, 16) : clamp(puck.x - dir * 6, -17, 17);
  const spot = { x, z: ours ? (Math.abs(puck.z - lane) < 5 ? -lane : lane) : puck.z * 0.5 + lane * 0.4 };
  // Keep away from the own team, so that eight figures do not become one heap.
  for (const mate of mates) {
    const d = far(me, mate);
    if (mate === me || d > 5) continue;
    spot.x += ((me.x - mate.x) / Math.max(0.5, d)) * (5 - d);
    spot.z += ((me.z - mate.z) / Math.max(0.5, d)) * (5 - d);
  }
  return steer(me, spot, s.pace, 0, false);
}

type Mood = (salt: number, slow?: number) => number;

/** The more open side of the other gate. */
function shotTarget(state: Readonly<State>, me: Readonly<Figure>, mood: Mood): Spot {
  const dir = forward(me.team);
  const line = dir * RULES.halfX;
  const gate = state.gates[me.team === 0 ? 1 : 0] - RULES.puck;
  const rivals = state.figures.filter((f) => f.team !== me.team);
  let best: Spot = { x: line, z: 0 };
  let most = -1;
  for (const share of [-0.8, -0.4, 0, 0.4, 0.8]) {
    const spot = { x: line, z: gate * share };
    const free = Math.min(6, ...rivals.map((f) => clear(me, spot, f))) + mood(20 + share * 10) * 0.6;
    if (free > most) {
      most = free;
      best = spot;
    }
  }
  return best;
}

/** Room between a rival and the straight path from a to b. */
function clear(a: Spot, b: Spot, rival: Spot): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const t = clamp(((rival.x - a.x) * dx + (rival.z - a.z) * dz) / Math.max(0.01, dx * dx + dz * dz), 0, 1);
  return Math.hypot(rival.x - a.x - dx * t, rival.z - a.z - dz * t) - RULES.figure;
}

function attack(state: Readonly<State>, me: Readonly<Figure>, s: (typeof SKILL)[Skill], mood: Mood, rng: Rng): Input {
  const dir = forward(me.team);
  const rivals = state.figures.filter((f) => f.team !== me.team);
  const goal = shotTarget(state, me, mood);
  const distance = far(me, goal);
  const error = (mood(1) - 0.5) * 2 * s.aim;
  if (me.charge !== null) {
    // Already winding up: keep aiming, let go when the shot is strong enough or a rival is close.
    const danger = rivals.some((f) => far(f, me) < 3.2);
    const enough = me.charge >= (distance < 9 ? 0.35 : 0.85) || (danger && me.charge > 0.2);
    return { ...steer(me, goal, 1, error, false), a: !enough };
  }
  const open = Math.min(...rivals.map((f) => clear(me, goal, f)));
  const wantsShot = distance < 13 + mood(6, 6) * 8 && open > 0.5;
  if (wantsShot && rand(rng) < s.notice / 60) return steer(me, goal, 1, error, true);

  const pressed = rivals.some((f) => far(f, me) < 4.5 && (f.x - me.x) * dir > -1);
  if (pressed && rand(rng) < s.notice / 60) {
    const mates = state.figures.filter((f) => f.team === me.team && f !== me);
    const free = mates
      .map((m) => ({ m, room: Math.min(...rivals.map((f) => clear(me, m, f))) + (m.x - me.x) * dir * 0.12 }))
      .filter(({ m, room }) => room > 1.2 && far(m, me) > 4)
      .sort((a, b) => b.room - a.room)[0];
    // A tap: the button is up again in the next step, so this leaves as a pass.
    if (free)
      return {
        ...steer(me, { x: free.m.x + free.m.vx * 0.3, z: free.m.z + free.m.vz * 0.3 }, 1, error, true),
        a: false,
      };
  }
  // Run at the gate, and curve around whoever is in the way.
  let z = goal.z + (mood(7, 6) - 0.5) * 10;
  for (const f of rivals) {
    const front = (f.x - me.x) * dir;
    if (front > 0 && front < 7 && Math.abs(f.z - me.z) < 3) z = me.z + (me.z >= f.z ? 5 : -5);
  }
  return steer(me, { x: me.x + dir * 6, z: clamp(z, -10, 10) }, s.pace, 0, false);
}

function steer(me: Spot, to: Spot, pace: number, error: number, press: boolean): Input {
  const d = far(me, to);
  const a = Math.atan2(to.z - me.z, to.x - me.x) + error;
  const push = press ? 1 : pace * clamp(d / 1.2, 0, 1);
  return input({ x: Math.cos(a) * push, y: -Math.sin(a) * push, a: press, pressedA: press });
}
