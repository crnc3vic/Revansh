import { clamp, type Input, input, mix, NO_INPUT, type Rng, rand, type Skill } from "@gamerr/kit";
import { calm, fallenPlank, type Goat, holdsFor, mountain, type State, wind } from "./sim/index.ts";
import { pullOn } from "./sim/rope.ts";
import { RULES } from "./sim/rules.ts";
import { type Mountain, type Plank, type Stop, shift, wheelX } from "./sim/sections.ts";

/**
 * `slip` is the share of jumps that go wrong, `care` how well a goat looks after its neighbours, and `dawdle` how
 * often it stops to look at the view.
 */
const SKILL = {
  easy: { slip: 0.36, care: 0.72, pace: 0.8, bells: 0.3, dawdle: 0.6 },
  normal: { slip: 0.3, care: 0.8, pace: 0.88, bells: 0.5, dawdle: 0.56 },
  hard: { slip: 0.06, care: 1, pace: 1, bells: 0.8, dawdle: 0.15 },
} as const;

/** Seconds in the air until a jump comes down at this height, or -1 when it never gets there. */
function airTime(height: number, speed: number = RULES.jump): number {
  const left = speed * speed - 2 * RULES.gravity * height;
  return left < 0 ? -1 : (speed + Math.sqrt(left)) / RULES.gravity;
}

export function bot(state: Readonly<State>, seat: number, skill: Skill, rng: Rng): Input {
  const { goats } = state;
  const i = goats.findIndex((g) => g.seat === seat);
  const me = goats[i];
  if (!me || state.phase !== "climb" || me.dizzy > 0) return NO_INPUT;
  const m = mountain(state);
  const habits = SKILL[skill];
  const near = [goats[i - 1], goats[i + 1]].filter((g): g is Goat => g !== undefined);
  // A mood lasts two seconds, and is not tied to a seat.
  const mood = mix(state.rng.s, seat, Math.floor(state.time / 2));
  const caring = mood < habits.care;

  if (me.on === null) return inTheAir(state, m, me, i, rng);

  // Somebody hangs from me: dig in and haul.
  const hanging = near.some(
    (g) => g.on === null && !g.holding && (g.hanging || g.slipped !== null) && g.y < me.y - 0.4,
  );
  // When hauling does not help, for example because a whole chain hangs there, everyone pulls onwards for a while.
  const pullOnwards = mix(Math.floor(state.time / 2.5), 3) < 0.3;
  if (hanging && caring && !pullOnwards) return input({ b: true });
  if (m.passes.some((p) => me.x > p.x0 - 1 && me.x < p.x1 && wind(p, state.time) >= 0.75) && caring)
    return input({ b: true });

  // A dizzy neighbour: go and wake it, when it lies on the way.
  const asleep = near.find((g) => g.dizzy > 0 && g.on !== null && Math.abs(g.y - me.y) < 1);
  if (asleep && caring && clear(m, me.x, asleep.x, me.y)) {
    const dx = asleep.x - me.x;
    return Math.abs(dx) < 0.7 ? NO_INPUT : input({ x: Math.sign(dx) });
  }

  const here = m.route[me.stop] as Stop;
  const next = m.route[me.stop + 1];
  const dodge = cheese(state, m, me);
  if (dodge) return dodge;
  if (!next) return input({ x: me.x < m.end - 3 - mix(1, seat) * 5 ? habits.pace : 0 });

  // Wait for whoever is behind. Somebody who does nothing is not waited for, but pulled along.
  const late =
    !(pullOnwards && goats.some((g) => g.hanging)) &&
    near.some((g) => g.idle < 3 && (g.stop < me.stop || (g.stop === me.stop && g.x < me.x)) && far(me, g) > 2.3);
  if (here.plank < 0 && !late && !near.some((g) => g.stop > me.stop) && dawdles(state, seat, habits.dawdle))
    return NO_INPUT;
  const jumpBell = bellAbove(state, m, me) && mood * 7 - Math.floor(mood * 7) < habits.bells;
  if (jumpBell && Math.abs(me.vx) < 9) return input({ x: 0, a: true, pressedA: true });
  return onward(state, m, me, here, next, late, habits, near, rng);
}

/** A bot that never stops would leave people behind. */
const dawdles = (state: Readonly<State>, seat: number, share: number) =>
  mix(state.rng.s, seat, Math.floor(state.time / 1.3), 7) < share;

const far = (a: Goat, b: Goat) => Math.hypot(a.x - b.x, a.y - b.y);

/** No hole and no thorns between two places on one level. */
function clear(m: Mountain, a: number, b: number, y: number): boolean {
  const [from, to] = a < b ? [a, b] : [b, a];
  if (m.thorns.some((t) => t.x1 > from && t.x0 < to && Math.abs(t.y - y) < 1)) return false;
  return m.route.some((s) => s.x0 <= from && s.x1 >= to && Math.abs(s.y - y) < 1.5);
}

function bellAbove(state: Readonly<State>, m: Mountain, me: Goat): boolean {
  return m.bells.some(
    (b, k) => !state.bells[k] && Math.abs(b.x - me.x) < 0.7 && b.y - me.y > 1.2 && b.y - me.y < RULES.height + 2.4,
  );
}

/** Jumps over a cheese that comes close, and otherwise walks on. */
function cheese(state: Readonly<State>, m: Mountain, me: Goat): Input | null {
  if (me.safe > 0.4) return null;
  for (const w of m.wheels) {
    if (Math.abs(w.y - me.y) > 1.5) continue;
    const at = wheelX(w, state.time);
    const soon = wheelX(w, state.time + 0.32);
    const dx = at - me.x;
    if (Math.abs(dx) > 5) continue;
    const comes = Math.abs(soon - (me.x + me.vx * 0.32)) < 1.5;
    if (comes) return input({ x: Math.sign(dx) || 1, a: true, pressedA: true });
    // Stay out of its reach while the herd gathers.
  }
  return null;
}

function onward(
  state: Readonly<State>,
  m: Mountain,
  me: Goat,
  here: Stop,
  next: Stop,
  late: boolean,
  habits: (typeof SKILL)[Skill],
  near: Goat[],
  rng: Rng,
): Input {
  if (here.hay >= 0) {
    const hay = m.hay[here.hay] as { x: number };
    return input({ x: clamp((hay.x - me.x) * 3, -1, 1) });
  }
  if (next.hay >= 0) return late ? NO_INPUT : input({ x: habits.pace });
  const plank = next.plank >= 0 ? (m.planks[next.plank] as Plank) : null;
  const rise = next.y - me.y;
  let t = airTime(plank ? rise + shift(plank, state.time + 0.6).y : rise);
  if (plank && plank.dy !== 0 && t > 0) t = airTime(rise + shift(plank, state.time + t).y);
  const moved = plank && t > 0 ? shift(plank, state.time + t) : { x: 0, y: 0 };
  const x0 = next.x0 + moved.x;
  const x1 = next.x1 + moved.x;
  const mine = here.plank >= 0 ? shift(m.planks[here.plank] as Plank, state.time) : { x: 0, y: 0 };
  const inset = Math.min(0.9, (x1 - x0) / 3);
  const goalX = clamp(me.x, x0 + inset, x1 - inset);
  const across = goalX - me.x;
  const least = clamp(me.x, x0 + 0.3, x1 - 0.3) - me.x;
  const way = Math.sign(across);
  // The place to jump from: the edge that faces the next stop.
  const edge = way > 0 ? Math.min(here.x1 + mine.x, x0) - 0.35 : here.x0 + mine.x + 0.35;
  const atEdge = way === 0 || (way > 0 ? me.x >= edge - 0.15 : me.x <= edge + 0.15);
  // The herd has gone already: follow without waiting.
  const called = near.some((g) => g.stop > me.stop && g.idle < 3);
  const reach = t > 0 ? t * RULES.run * 0.97 : 0;
  const crumbling = here.plank >= 0 && (state.loose[here.plank] as number) > holdsFor(state) * 0.4;

  // Level or lower ground that touches this one needs no jump.
  if (way > 0 && x0 - (here.x1 + mine.x) < 0.1 && rise <= 0.05) return late ? NO_INPUT : input({ x: habits.pace });

  if (!atEdge) {
    if (late && !called && !crumbling && Math.abs(me.x - edge) < 3) return NO_INPUT;
    if (late && !called && !crumbling && near.some((g) => far(me, g) > 3.2 && g.stop <= me.stop)) return NO_INPUT;
    return input({ x: way * habits.pace });
  }
  if (late && !called && !crumbling) return stay(me, here, mine.x);
  if (plank && next.plank >= 0 && fallenPlank(state, next.plank)) return stay(me, here, mine.x);
  if (t < 0 || Math.abs(least) > reach) return stay(me, here, mine.x);
  if (blownAway(state, m, me)) return input({ b: true });
  // Now and then somebody jumps too late.
  if (rand(rng) < habits.slip * 0.5) return input({ x: way });
  return input({ x: way === 0 ? 0 : way, a: true, pressedA: true });
}

/** Stands still, away from the edge. */
function stay(me: Goat, here: Stop, shifted: number): Input {
  const x0 = here.x0 + shifted + 0.5;
  const x1 = here.x1 + shifted - 0.5;
  if (me.x > x1) return input({ x: -0.5 });
  if (me.x < x0) return input({ x: 0.5 });
  return NO_INPUT;
}

/** A gust that would start in the middle of a jump. */
function blownAway(state: Readonly<State>, m: Mountain, me: Goat): boolean {
  return m.passes.some((p) => {
    if (me.x < p.x0 - 3 || me.x > p.x1) return false;
    const at = calm(p, state.time);
    return at > RULES.windEvery - RULES.windSeconds - 0.6;
  });
}

function inTheAir(state: Readonly<State>, m: Mountain, me: Goat, i: number, rng: Rng): Input {
  // The rope may have pulled it past a stop. Then the one after that counts.
  let to = me.stop + 1;
  while (me.x > (m.route[to]?.x1 ?? Infinity) + 1.9) to++;
  const next = m.route[to];
  const here = m.route[me.stop] as Stop;
  // Below an edge: climb towards whoever holds the rope.
  if (me.y < me.stoodAt - 0.8 || me.hanging) {
    const pull = pullOn(state, i);
    const press = me.hanging && me.kickWait <= 0 && rand(rng) < 0.12;
    const wall = me.wall;
    const x = wall !== 0 ? wall : pull ? clamp(pull.x * 4, -1, 1) : next ? Math.sign(next.x0 - me.x) : 0;
    const cling = wall !== 0 && !me.hanging && me.cling > 0.2 && me.vy < 0;
    return input({ x, b: cling, a: press, pressedA: press });
  }
  if (here.hay >= 0 && next) {
    // Off the hay: straight up first, then onto the ledge.
    return input({ x: me.y > next.y - 1.2 ? 1 : 0.35 });
  }
  if (!next) return input({ x: 1 });
  const plank = next.plank >= 0 ? (m.planks[next.plank] as Plank) : null;
  const dx = plank ? shift(plank, state.time + 0.2).x : 0;
  const inset = Math.min(1, (next.x1 - next.x0) / 2.5);
  const over = me.x > next.x0 + dx - 0.3 && me.x < next.x1 + dx + 0.3;
  // A hop on the spot, for a bell, comes down where it began.
  if (Math.abs(me.vx) < 1 && !over && me.x > here.x0 + 0.5 && me.x < here.x1 - 1.2) return input({ a: true });
  const goal = clamp(me.x, next.x0 + dx + inset, next.x1 + dx - inset);
  const x = clamp((goal - me.x) * 3, -1, 1);
  const cling = me.wall !== 0 && me.y < next.y - RULES.mantle && me.cling > 0.2 && me.vy < 0;
  return input({ x: me.wall !== 0 ? me.wall : x, a: true, b: cling });
}
