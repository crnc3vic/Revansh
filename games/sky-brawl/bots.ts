import { clamp, type Input, input, mix, type Rng, rand, type Skill } from "@gamerr/kit";
import { inPlay, inVent, leader, lightness, type Player, roofOf, type State } from "./sim/index.ts";
import type { Ledge, Roof } from "./sim/roofs.ts";

export interface Habits {
  /** Error in judging where a rival is, in units. */
  aim: number;
  /** Chance per second to use an opening. */
  notice: number;
  /** Seconds until a new plan. */
  react: number;
  /** 0 to 1. How often it reads the wind, charges at the right moment and steps back from a swat. */
  sense: number;
}

export const HABITS: Record<Skill, Habits> = {
  easy: { aim: 1.5, notice: 1.2, react: 0.75, sense: 0.1 },
  normal: { aim: 1.2, notice: 1.7, react: 0.62, sense: 0.17 },
  hard: { aim: 0.8, notice: 3.4, react: 0.4, sense: 0.42 },
};

const under = (roof: Roof, x: number, y: number, slack = 0): Ledge | null =>
  roof.ledges.reduce<Ledge | null>(
    (best, l) => (Math.abs(x - l.x) < l.half + slack && l.y <= y + 0.3 && (!best || l.y > best.y) ? l : best),
    null,
  );

/** Plays for one seat. It sees only what everyone sees on the TV. */
export function play(state: Readonly<State>, me: Readonly<Player>, h: Habits, rng: Rng): Input {
  if (!inPlay(me) || state.phase === "ready") return input({});
  const roof = roofOf(state);
  const beat = Math.floor(state.time / h.react);

  // Moods last for a while, so a bot keeps a plan and is late to change it.
  const mood = (salt: number, slow = 1) => mix(state.seed, me.seat, Math.floor(beat / slow), salt);
  const chance = (perSecond: number) => rand(rng) < perSecond / 60;

  if (me.on < 0 && me.stun <= 0 && !under(roof, me.x + me.vx * 0.12, me.y)) return recover(state, me, roof, h, rng);

  const target = pick(state, me, mood);
  if (!target) return input({ x: clamp(-me.x / 4, -1, 1), a: me.y > 5 && me.vy < 0 });

  const lead = 0.1 * h.sense;
  const dx = target.x + target.vx * lead - me.x + (mood(1) - 0.5) * 2 * h.aim;
  const dy = target.y + target.vy * lead - me.y + (mood(2) - 0.5) * h.aim;
  const far = Math.abs(dx);

  // A swat that is already held: turn towards the rival and let go at the right moment.
  if (me.charge !== null) {
    const ready = far < 3 && Math.abs(dy) < 1.7;
    const enough = me.charge > 0.12 + mood(3, 2) * 0.5;
    const up = dy > 1.7 && far < 1.8;
    const down = me.on < 0 && dy < -1.4 && far < 1.6;
    const go = (ready || up || down) && enough && chance(h.notice * 5);
    return input({ x: up || down ? dx * 0.2 : Math.sign(dx), y: up ? 1 : down ? -1 : 0, b: !go && me.charge < 1.1 });
  }

  let x = clamp(dx * 0.8, -1, 1);
  let y = 0;
  let pressedA = false;
  let pressedB = false;
  let b = false;

  if (target.safe <= 0 && state.phase === "play") {
    const side = far < 2.9 && Math.abs(dy) < 1.5;
    const above = far < 1.5 && dy > 1.2 && dy < 4;
    const below = me.on < 0 && far < 1.3 && dy < -0.8 && dy > -3;
    if ((side || above || below) && chance(h.notice)) {
      pressedB = true;
      if (above && !side) [x, y] = [0, 1];
      else if (below && !side) [x, y] = [0, -1];
      else x = Math.sign(dx) * 0.6;
      // A rival who cannot act yet leaves time for a hard one.
      b = target.stun > 0.15 || mood(4, 2) < 0.3 * h.sense;
    } else if (far > 4 && far < 8 && Math.abs(dy) < 1 && me.on >= 0 && chance(0.8 * h.sense)) {
      pressedB = true;
      b = true;
    }
  }

  // Step back from a rival who winds up, or when a long way from full weight.
  const threat = target.charge !== null && far < 4 && Math.abs(dy) < 2;
  if (!pressedB && threat && mood(5) < h.sense * 0.6) {
    x = -Math.sign(dx);
    if (me.on >= 0 && chance(6)) pressedA = true;
  } else if (!pressedB && far < 5 && mood(6, 3) < 0.12 + lightness(me) * 0.15) x = -Math.sign(dx) * 0.8;

  if (me.on >= 0) {
    if (dy > 2 && far < 7 && chance(h.notice * 0.9)) pressedA = true;
    else if (chance(0.35)) pressedA = true;
    if (dy < -2.5 && roof.ledges[me.on]?.kind === "plank" && chance(h.notice * 2)) [x, y] = [0, -1];
    x = mind(state, me, roof, x, h, target);
    // Another house: jump the gap when the way is clear.
    const l = roof.ledges[me.on] as Ledge;
    const edge = l.half - Math.abs(me.x - l.x);
    if (
      edge < 1.4 &&
      Math.sign(me.x - l.x) === Math.sign(dx) &&
      far > 3 &&
      Math.abs(target.x) < 16 &&
      chance(h.notice)
    ) {
      x = Math.sign(dx);
      pressedA = true;
    }
  } else if (me.vy < 0 && dy > 2 && me.hops > 0 && chance(h.notice * 0.7)) pressedA = true;

  return input({ x, y, pressedA, pressedB, a: pressedA || (me.on < 0 && me.vy > 0), b: b || pressedB });
}

/** Stops at the edge. The more it senses, the more room it leaves on the side that the wind blows to. */
function mind(
  state: Readonly<State>,
  me: Readonly<Player>,
  roof: Roof,
  x: number,
  h: Habits,
  target: Readonly<Player>,
): number {
  const l = roof.ledges[me.on] as Ledge;
  const lee = Math.sign(me.x - l.x) === Math.sign(state.gust.x) ? Math.abs(state.gust.x) * h.sense : 0;
  const room = l.half - 0.5 - lee * 0.6;
  const next = me.x + me.vx * 0.09 - l.x;
  if (Math.abs(next) < room || Math.sign(x) !== Math.sign(next)) return x;
  if (l.kind === "plank" && target.y < me.y - 1 && Math.abs(target.x) < 13) return x;
  return -Math.sign(next) * 0.5;
}

/** Over the street: jump again, open the umbrella, and use warm air when there is some. */
function recover(state: Readonly<State>, me: Readonly<Player>, roof: Roof, h: Habits, rng: Rng): Input {
  const gap = (l: Ledge) => Math.max(0, Math.abs(me.x - l.x) - l.half);
  // Prefer what can still be reached from this height.
  const cost = (l: Ledge) => gap(l) + Math.max(0, l.y - me.y - 2) * 1.5;
  const goal = roof.ledges.reduce((a, b) => (cost(b) < cost(a) ? b : a));
  let to = goal.x - me.x;
  const deep = me.y < goal.y - 0.5;
  const vent = roof.vents.reduce<(typeof roof.vents)[number] | null>(
    (best, v) => (!best || Math.abs(v.x - me.x) < Math.abs(best.x - me.x) ? v : best),
    null,
  );
  const rising = inVent(roof, me.x, me.y);
  if (vent && deep && me.hops === 0 && Math.abs(vent.x - me.x) < 7) to = vent.x - me.x;
  const x = Math.abs(to) < 0.4 ? 0 : clamp(to / 2, -1, 1);
  const pressedA = me.hops > 0 && me.vy < -4 && me.y < goal.y + 1.5 && rand(rng) < h.notice / 14;
  // An umbrella helps unless the wind blows the wrong way.
  const against = Math.sign(state.gust.x) === -Math.sign(to) && Math.abs(state.gust.x) > 1.2;
  const glide =
    me.vy < 0 &&
    (rising !== undefined || !against || mix(state.seed, me.seat, Math.floor(state.time / h.react), 7) > h.sense) &&
    (gap(goal) > 1 || deep);
  return input({ x, a: pressedA || glide || me.vy > 0, pressedA });
}

/** Near, light and in front: all three make a rival tempting. */
function pick(state: Readonly<State>, me: Readonly<Player>, mood: (salt: number, slow?: number) => number) {
  const first = leader(state);
  let best: Player | null = null;
  let least = Number.POSITIVE_INFINITY;
  for (const q of state.players) {
    if (q === me || !inPlay(q)) continue;
    const cost =
      Math.abs(q.x - me.x) +
      Math.abs(q.y - me.y) * 1.4 -
      lightness(q) * 5 -
      (q === first ? 4 : 0) +
      (q.safe > 0 ? 6 : 0) +
      (Math.abs(q.x) > 15 ? 8 : 0) +
      mood(20 + q.seat, 6) * 6;
    if (cost < least) [best, least] = [q, cost];
  }
  return best;
}
