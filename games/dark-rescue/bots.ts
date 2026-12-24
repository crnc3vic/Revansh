import { type Input, input, mix, NO_INPUT, type Rng, rand, type Skill, STEP } from "@gamerr/kit";
import { far, inLift, mine, openDoors, type Player, type State, standing, steam } from "./sim/index.ts";
import { ALL_OPEN, blocks, cellOf, DIRS, type Mine, nextCell, type Spot, spotOf, VENT, wayTo } from "./sim/mine.ts";
import { RULES } from "./sim/rules.ts";

const SKILL = {
  /** `dawdle`: share of the time spent standing about. `wary`: how far a badger may be before the bot minds it. */
  easy: { dawdle: 0.45, wary: 2.2, sneaks: 0.2 },
  normal: { dawdle: 0.28, wary: 3, sneaks: 0.6 },
  hard: { dawdle: 0.08, wary: 3.8, sneaks: 1 },
} as const;

export function bot(state: Readonly<State>, seat: number, skill: Skill, rng: Rng): Input {
  const me = state.players.find((p) => p.seat === seat) as Player;
  if (state.phase !== "play" || me.pull) return NO_INPUT;
  const m = mine(state);
  const open = openDoors(state);
  const plan = SKILL[skill];
  if (me.down > 0) {
    const friend = closest(me, state.players.filter(standing));
    return friend ? steer(me, friend, 1) : NO_INPUT;
  }
  const danger = threat(state, m, open, me, plan.wary);
  if (danger) return flee(m, open, me, danger);
  // A mood that lasts one second.
  if (mix(state.attempt, state.mines[0]?.flip ?? 0, seat, Math.floor(state.tick / 60)) < plan.dawdle) return NO_INPUT;
  const careful = mix(state.attempt, seat, 7) < plan.sneaks;
  const molesNear = state.moles.some((o) => o.mode !== "up" && far(o, me) < RULES.stepNoise + 2);
  const pace = careful && molesNear && me.duty.do !== "help" ? RULES.quiet : 1;
  const { duty } = me;

  if (duty.do === "take") {
    if (far(duty, me) < RULES.reach - 0.2) return input({ pressedB: rand(rng) < 0.15 });
    return walkTo(state, m, open, me, duty, 1);
  }
  if (duty.do === "help") return far(duty, me) < 0.8 ? NO_INPUT : walkTo(state, m, open, me, duty, 1);
  if (duty.do === "hold") return far(duty, me) < 0.25 ? NO_INPUT : walkTo(state, m, open, me, duty, 1);
  if (duty.do === "light") {
    const d = far(duty, me);
    if (d < 1.6) return steer(me, { x: 2 * me.x - duty.x, y: 2 * me.y - duty.y }, 0.5);
    return walkTo(state, m, open, me, duty, d < 3 ? 0.35 : 1);
  }
  if (duty.do === "lead") return lead(state, m, open, me, pace, rng);
  if (state.goat.mode === "tied" && far(me, m.pen) < 0.9) return NO_INPUT;
  if (inLift(m, me) && state.goat.mode !== "tied" && far(me, duty) < 1.3) return NO_INPUT;
  return walkTo(state, m, open, me, duty, pace);
}

function lead(state: Readonly<State>, m: Mine, open: number, me: Player, pace: number, rng: Rng): Input {
  const { goat } = state;
  const d = far(goat, me);
  if (d > 2.4 || goat.follows !== me.seat) {
    if (d < 1) return NO_INPUT;
    const whistle = me.item < 0 && me.cool === 0 && goat.called === 0 && d < 7 && rand(rng) < 0.02;
    return { ...walkTo(state, m, open, me, goat, 1), pressedA: whistle };
  }
  // Not farther ahead than the own candle shines.
  if (d > 1.55) return NO_INPUT;
  return walkTo(state, m, open, me, m.home, pace);
}

const closest = <T extends Spot>(me: Spot, all: readonly T[]): T | null =>
  all.reduce<T | null>((a, b) => (!a || far(b, me) < far(a, me) ? b : a), null);

/** The place to get away from, if any. */
function threat(state: Readonly<State>, m: Mine, open: number, me: Player, wary: number): Spot | null {
  if (me.safe > 0.4 || inLift(m, me)) return null;
  for (const mole of state.moles) {
    if (mole.mode === "warn" && far(mole, me) < RULES.mole.hits + 0.5) return mole;
    if (mole.mode === "dig" && mole.bait !== -1 && far(mole, me) < 1.4) return mole;
  }
  for (const b of state.badgers) {
    if (b.mode === "rest" || b.mode === "look") continue;
    const steps = wayTo(m, cellOf(b), open)[cellOf(me)] as number;
    if (steps < 0) continue;
    if (b.mode === "chase" && b.prey === me.seat && steps < 7) return b;
    // Coming this way?
    const ahead = (me.x - b.x) * b.vx + (me.y - b.y) * b.vy > 0;
    if (steps < wary && ahead) return b;
  }
  return null;
}

/** Away from it, by the way that stays longest. */
function flee(m: Mine, open: number, me: Player, from: Spot): Input {
  const way = wayTo(m, cellOf(from), open);
  const lift = wayTo(m, cellOf(m.home), open);
  const here = cellOf(me);
  let best = here;
  let most = Number.NEGATIVE_INFINITY;
  for (const d of [0, ...DIRS]) {
    const i = here + d;
    const steps = way[i] as number;
    if (steps < 0 || m.kind[i] === VENT) continue;
    // Look one farther, to stay out of dead ends.
    const room = Math.max(...DIRS.map((e) => ((way[i + e] as number) > steps ? 1.5 : 0)));
    const worth = steps + room - ((lift[i] as number) >= 0 ? (lift[i] as number) * 0.05 : 0);
    if (worth <= most) continue;
    most = worth;
    best = i;
  }
  const to = spotOf(best);
  return best === here ? steer(me, { x: 2 * me.x - from.x, y: 2 * me.y - from.y }, 1) : steer(me, to, 1);
}

function walkTo(state: Readonly<State>, m: Mine, open: number, me: Player, goal: Spot, pace: number): Input {
  const here = cellOf(me);
  let way = wayTo(m, cellOf(goal), open);
  // No way yet: wait at the door that is shut.
  if ((way[here] as number) < 0) way = wayTo(m, cellOf(goal), ALL_OPEN);
  const next = nextCell(way, here, me.seat % 2);
  if (blocks(m, next, open)) return NO_INPUT;
  if (m.kind[next] === VENT && m.kind[here] !== VENT && steam(state, next) !== -1) return NO_INPUT;
  const to = next === here ? goal : spotOf(next);
  // In a vent there is no time for quiet steps.
  return steer(me, to, m.kind[here] === VENT || m.kind[next] === VENT ? 1 : pace);
}

function steer(me: Spot, to: Spot, pace: number): Input {
  const dx = to.x - me.x;
  const dy = to.y - me.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.04) return NO_INPUT;
  const speed = Math.min(pace, Math.max(0.15, d / (RULES.run * STEP * 6)));
  return input({ x: (dx / d) * speed, y: (-dy / d) * speed });
}
