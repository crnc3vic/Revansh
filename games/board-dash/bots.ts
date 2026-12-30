import { type Input, input, lerp, mix, NO_INPUT, type Rng, rand, type Skill, STEP } from "@gamerr/kit";
import { cardId, dieId, type Player, playerAt, type State, share, slideOf } from "./sim/index.ts";
import { type Card, RULES } from "./sim/rules.ts";

/**
 * `depth` is how many times the bot thinks "they think that I think". `heat` is how often it takes
 * something else than its best idea. `tap` is the usual error of a leap in the decider, in seconds.
 */
const SKILL = {
  easy: { depth: 0, heat: 7, from: 4, to: 11, tap: 0.45 },
  normal: { depth: 0, heat: 4.6, from: 3.5, to: 10, tap: 0.34 },
  hard: { depth: 1, heat: 1.6, from: 2.6, to: 7.8, tap: 0.17 },
} as const;

export function bot(state: Readonly<State>, seat: number, skill: Skill, rng: Rng): Input {
  const me = playerAt(state, seat);
  if (!me) return NO_INPUT;
  const s = SKILL[skill];
  if (state.phase === "duel") return leap(state, seat, s.tap);
  if (state.phase !== "choose" || me.ready) return NO_INPUT;
  const think = s.from + (s.to - s.from) * mix(state.rng.s, seat, 11);
  if (state.age < think) return NO_INPUT;
  if (me.die === null) {
    const plans = weigh(state, me, s.depth);
    const plan = pick(plans, s.heat, rng);
    return input({ actions: [{ type: "choice", id: dieId(state), value: plan.die }] });
  }
  const plans = weigh(state, me, s.depth).filter((p) => p.die === me.die);
  const { card } = pick(plans, s.heat, rng);
  const value = card === null ? me.hand.length : me.hand.indexOf(card);
  return input({ actions: [{ type: "choice", id: cardId(state), value }] });
}

/** The same error for the whole flight, spread like a bell. */
function leap(state: Readonly<State>, seat: number, usual: number): Input {
  const { at, tied, leaps } = state.duel;
  const i = tied.indexOf(seat);
  if (i < 0 || leaps[i] !== null) return NO_INPUT;
  const wave = (k: number) => mix(state.rng.s, seat, k) - 0.5;
  const error = (wave(1) + wave(2) + wave(3)) * 2 * usual;
  return Math.abs(state.age - at - error) <= STEP / 2 || state.age > at + error
    ? input({ pressedA: true, a: true })
    : NO_INPUT;
}

interface Plan {
  die: number;
  card: Card | null;
  worth: number;
}

function pick(plans: readonly Plan[], heat: number, rng: Rng): Plan {
  const top = Math.max(...plans.map((p) => p.worth));
  const odds = plans.map((p) => Math.exp((p.worth - top) / heat));
  let left = rand(rng) * odds.reduce((a, b) => a + b, 0);
  for (const [i, p] of plans.entries()) {
    left -= odds[i] as number;
    if (left <= 0) return p;
  }
  return plans.at(-1) as Plan;
}

/** Uses only what everyone sees on the TV, and this player's own cards. */
function weigh(state: Readonly<State>, me: Readonly<Player>, depth: number): Plan[] {
  const { dice, players } = state;
  const everyone = players.map((p) => p);
  // How likely each player takes each die. First only by where it leads.
  let likely = everyone.map((p) =>
    depth === 0 ? dice.map(() => 1 / dice.length) : toOdds(dice.map((v) => worthOf(state, p, p.pos + v, null))),
  );
  for (let k = 1; k < depth; k++) {
    // Moves only part of the way, or everyone would run from one die to the next together.
    const before = likely;
    likely = everyone.map((p, i) => {
      const next = toOdds(dice.map((v, d) => expected(state, p, v, null, others(before, i, d))));
      return next.map((v, d) => lerp((before[i] as number[])[d] as number, v, 1 / (k + 1)));
    });
  }
  const mine = everyone.indexOf(me);
  const rivals = everyone.map((p, i) => ({ p, odds: likely[i] as number[] })).filter((r) => r.p !== me);
  const plans: Plan[] = [];
  for (const [die, value] of dice.entries()) {
    const takers = others(likely, mine, die);
    for (const card of [null, ...me.hand]) {
      let worth = expected(state, me, value, card, takers) - (card ? cardPrice(state, me) : 0);
      if (depth > 0) worth += pushes(state, me, value, card, takers, rivals);
      plans.push({ die, card, worth });
    }
  }
  return plans;
}

const toOdds = (worths: number[]): number[] => {
  const top = Math.max(...worths);
  const e = worths.map((w) => Math.exp((w - top) / 1.6));
  const sum = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / sum);
};

/** Chance that exactly 0, 1, 2 … others take this die. */
function others(likely: readonly number[][], me: number, die: number): number[] {
  let odds = [1];
  likely.forEach((row, i) => {
    if (i === me) return;
    const p = row[die] as number;
    odds = [...odds, 0].map((v, k) => v * (1 - p) + (k > 0 ? (odds[k - 1] as number) * p : 0));
  });
  return odds;
}

const cardPrice = (state: Readonly<State>, me: Readonly<Player>) => {
  const near = (RULES.goal - me.pos) / 12;
  const lastRounds = (state.rounds - state.round - 1) / 3;
  const full = me.hand.length >= RULES.handSize ? 0.6 : 1;
  return 1.6 * full * Math.min(1, near, lastRounds);
};

function stepsFor(value: number, card: Card | null, takers: number): number {
  if (card === "elbows") return value;
  return share(card === "flip" ? 7 - value : value, takers) + (card === "leap" ? RULES.leap : 0);
}

function expected(state: Readonly<State>, p: Readonly<Player>, value: number, card: Card | null, takers: number[]) {
  return takers.reduce((sum, chance, k) => {
    let pos = p.pos + stepsFor(value, card, k + 1);
    if (card === "tongue") pos += pull(state, p, pos);
    return sum + chance * worthOf(state, p, pos, card);
  }, 0);
}

/** A guess at the tongue: everyone ahead moves on by about three stones. */
function pull(state: Readonly<State>, p: Readonly<Player>, pos: number): number {
  const ahead = state.players.filter((o) => o !== p).map((o) => o.pos + 3 - pos);
  const near = ahead.filter((d) => d > 0 && d <= RULES.tongue + 1);
  // It also pushes somebody back.
  return near.length > 0 ? Math.min(RULES.tongue, ...near) : 0;
}

function worthOf(state: Readonly<State>, p: Readonly<Player>, pos: number, card: Card | null): number {
  if (pos >= RULES.goal) return 8 + pos - p.pos;
  let worth = pos + slideOf(state, pos, card) - p.pos;
  if (state.path[pos] === "lantern" && p.hand.length - (card ? 1 : 0) < RULES.handSize) worth += 1.5;
  if (pos + slideOf(state, pos, card) >= RULES.goal) worth += 8;
  return worth;
}

/** Gain from pushing somebody, and loss from being pushed. */
function pushes(
  state: Readonly<State>,
  me: Readonly<Player>,
  value: number,
  card: Card | null,
  takers: number[],
  rivals: readonly { p: Readonly<Player>; odds: number[] }[],
): number {
  let worth = 0;
  takers.slice(0, 2).forEach((chance, k) => {
    const steps = stepsFor(value, card, k + 1);
    const pos = me.pos + steps;
    if (pos >= RULES.goal) return;
    for (const { p, odds } of rivals) {
      const needs = pos - p.pos;
      const die = state.dice.indexOf(needs);
      if (die < 0 || needs === steps) continue;
      const meet = chance * (odds[die] as number) * 0.6;
      if (needs < steps) worth += meet * RULES.knock * 0.6;
      else if (card !== "sticky") worth -= meet * RULES.knock;
    }
  });
  return worth;
}
