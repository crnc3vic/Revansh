import { clamp, type Input, input, mix, NO_INPUT, type Rng, randRange, type Skill } from "@gamerr/kit";
import { aim, canReach, damage, gnomeAt } from "./sim/fight.ts";
import { distance, grid } from "./sim/grid.ts";
import {
  askId,
  type Gnome,
  gnomesOf,
  goalOf,
  isLast,
  type Player,
  playerOf,
  rivalsOf,
  type State,
} from "./sim/index.ts";
import { BUILDS, KINDS, RULES } from "./sim/rules.ts";

/** Seconds before the first order and between orders, and how far off a bot judges a hex. */
const MIND: Record<Skill, { first: number; gap: number; error: number }> = {
  easy: { first: 4.5, gap: 2.6, error: 7 },
  normal: { first: 3.2, gap: 1.9, error: 3 },
  hard: { first: 2.4, gap: 1.4, error: 0.2 },
};

/** Plays by the taps that a person would make, and looks only at the lawn and its own secret. */
export function bot(state: Readonly<State>, me: Player, skill: Skill, rng: Rng): Input {
  const since = state.span - state.clock;
  const mood = (k: number) => mix(state.salt, me.seat, state.round, k);
  const tap = (card: string): Input => input({ actions: [{ type: "card", id: askId(state), card }] });
  const answer = (value: number): Input => input({ actions: [{ type: "choice", id: askId(state), value }] });

  if (state.phase === "plan") {
    if (me.ready) return NO_INPUT;
    const { first, gap, error } = MIND[skill];
    const given = me.orders.filter((o) => o !== -1).length;
    if (since < first + gap * (given + mood(given))) return NO_INPUT;
    const next = gnomesOf(state, me.seat).find((g) => me.orders[g.slot] === -1);
    if (!next) return tap("");
    const value = next.at < 0 ? Math.floor(mood(9) * KINDS.length) : bestCell(state, me, next, error, rng);
    return tap(`${next.slot}:${value}`);
  }
  if (me.answer >= 0 || since < 1.5 + mood(0) * 3) return NO_INPUT;
  if (state.phase === "vote") return answer(0);
  if (state.phase === "bench") return answer(Math.floor(mood(1) * KINDS.length));
  if (state.phase === "guess") return answer(Math.floor(mood(2) * rivalsOf(state, me.seat).length));
  return NO_INPUT;
}

function bestCell(state: Readonly<State>, me: Player, g: Gnome, error: number, rng: Rng): number {
  const map = grid(state.garden.radius);
  let best = g.at;
  let most = Number.NEGATIVE_INFINITY;
  const own = gnomesOf(state, me.seat).filter((o) => o !== g && o.at >= 0);
  for (let cell = 0; cell < map.cells.length; cell++) {
    if (distance(map, g.at, cell) > BUILDS[g.kind].move || !canReach(state, g, cell)) continue;
    if (own.some((o) => goalOf(me, o) === cell)) continue;
    const value = judge(state, me, g, cell, own) + randRange(rng, -error, error);
    if (value > most) {
      most = value;
      best = cell;
    }
  }
  return best;
}

/** What standing on a cell is worth to this gnome, in points or so. */
function judge(state: Readonly<State>, me: Player, g: Gnome, cell: number, own: readonly Gnome[]): number {
  const map = grid(state.garden.radius);
  const { beds, homes } = state.garden;
  const left = clamp(state.rounds - state.round + 1, 1, 4);
  const top = Math.max(...state.players.map((p) => p.score));
  let value = 0;

  for (const bed of beds) {
    const taken = own.some((o) => goalOf(me, o) === bed.cell);
    const mine = bed.owner === me.seat;
    if (cell === bed.cell) {
      if (!mine) value += bed.points * left * 1.1 * (isLast(state) ? RULES.lastRound : 1);
      else if (near(state, me, cell)) value += bed.points * left * 0.6;
    } else if (!mine && !taken) value = Math.max(value, 1.6 * bed.points - (bed.steps[cell] as number) * 0.55);
  }
  for (const p of state.players) {
    if (p !== me && (homes[p.home] as number[])[0] === cell && !gnomeAt(state, cell))
      value += Math.min(RULES.raid, p.score) * (p.score === top ? 2 : 1.5);
  }
  if (g.kind === "hose") {
    let jet = 0;
    for (let d = 0; d < 6; d++) jet = Math.max(jet, aim(state, g, cell, d)?.value ?? 0);
    value += jet >= 100 ? 2.4 : jet >= 40 ? 1.6 : jet >= 20 ? 0.8 : jet > 0 ? 0.3 : 0;
  }
  let hit = 0;
  let danger = 0;
  for (const o of state.gnomes) {
    if (o.at < 0 || o.seat === me.seat) continue;
    const hurt = damage(state, g, cell, o.at);
    if (hurt > 0) {
      const leader = playerOf(state, o.seat)?.score === top ? 1.3 : 1;
      hit = Math.max(hit, (hurt >= o.health ? 2 : 0.4 * hurt) * leader * feeling(me, o.seat));
    }
    const reach = BUILDS[o.kind].move + BUILDS[o.kind].damage.length;
    if (BUILDS[o.kind].damage.length > 0 && distance(map, o.at, cell) <= reach) danger += 1;
  }
  return value + hit - danger * (g.health <= 2 ? 0.5 : 0.2) * (state.garden.ground[cell] === "hedge" ? 0.6 : 1);
}

/** A secret changes whom a bot likes to hit. */
function feeling(me: Player, seat: number): number {
  if (me.secret?.mark !== seat) return 1;
  return me.secret.kind === "grudge" ? 1.8 : 0.2;
}

const near = (state: Readonly<State>, me: Player, cell: number) =>
  state.gnomes.some(
    (o) => o.at >= 0 && o.seat !== me.seat && distance(grid(state.garden.radius), o.at, cell) <= BUILDS[o.kind].move,
  );
