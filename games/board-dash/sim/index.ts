import {
  createRng,
  type Emit,
  giveAwards,
  type Input,
  type MatchSetup,
  NO_INPUT,
  type Result,
  type Rng,
  randInt,
  randRange,
  rank,
  STEP,
  shuffle,
} from "@gamerr/kit";
import { layPath, type Stone } from "./board.ts";
import { ALL_CARDS, type Card, FIRST_HAND, RULES } from "./rules.ts";

export type Phase = "roll" | "choose" | "show" | "hop" | "zip" | "knock" | "land" | "duel" | "duelEnd" | "over";

/** What happens to one frog in this round. Worked out for everyone at once, before anyone moves. */
export interface Move {
  /** Index in `state.dice`. */
  die: number;
  card: Card | null;
  /** How many others took the same die. */
  sharedWith: number;
  from: number;
  steps: number;
  /** Stones that the tongue pulls the frog forward. */
  zip: number;
  /** Seats that push this frog off its stone. */
  knockedBy: number[];
  /** Movement of the stone the frog lands on. */
  slide: number;
  lantern: Card | null;
}

export interface Player {
  seat: number;
  name: string;
  /** Stones from the start. At `RULES.goal` or more the frog is on the lily. */
  pos: number;
  hand: Card[];
  /** The secret choice of this round. */
  die: number | null;
  card: Card | null;
  ready: boolean;
  move: Move | null;
  /** The card that a firefly brought at the start of this round, because this frog was last. */
  gift: Card | null;
  /** Drawn at the start. Used only when nothing else decides. */
  lot: number;
  knocks: number;
  fell: number;
  alone: number;
  shared: number;
  lanterns: number;
  cards: number;
}

export interface Duel {
  tied: number[];
  /** Which try this is, from 1. */
  round: number;
  /** When the firefly is over the middle of the lily. */
  at: number;
  /** When each of the tied players leapt, in their order. */
  leaps: (number | null)[];
}

export interface State {
  rng: Rng;
  path: Stone[];
  start: number;
  round: number;
  rounds: number;
  phase: Phase;
  /** Seconds since the phase began. */
  age: number;
  /** Seconds left to choose. */
  clock: number;
  dice: number[];
  players: Player[];
  duel: Duel;
  winner: number | null;
}

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const quick = setup.length === "quick";
  const start = quick ? RULES.quickStart : 0;
  const lots = shuffle(
    rng,
    setup.seats.map((_, i) => i),
  );
  const state: State = {
    rng,
    path: layPath(rng),
    start,
    round: 0,
    rounds: quick ? RULES.quickRounds : RULES.rounds,
    phase: "roll",
    age: 0,
    clock: RULES.choose,
    dice: [],
    players: setup.seats.map(({ id, name }, i) => ({
      seat: id,
      name,
      pos: start,
      hand: [...FIRST_HAND],
      die: null,
      card: null,
      ready: false,
      move: null,
      gift: null,
      lot: lots[i] as number,
      knocks: 0,
      fell: 0,
      alone: 0,
      shared: 0,
      lanterns: 0,
      cards: 0,
    })),
    duel: { tied: [], round: 0, at: 0, leaps: [] },
    winner: null,
  };
  roll(state);
  return state;
}

export const playerAt = (state: Readonly<State>, seat: number) => state.players.find((p) => p.seat === seat);
export const isHome = (p: Readonly<Player>) => p.pos >= RULES.goal;
/** On the lily, or called there to settle a tie at sunrise. */
export const onLily = (state: Readonly<State>, p: Readonly<Player>) =>
  isHome(p) || (state.duel.round > 0 && p.pos === best(state));
export const toGo = (p: Readonly<Player>) => Math.max(0, RULES.goal - p.pos);
export const dieId = (state: Readonly<State>) => `die-${state.round}`;
export const cardId = (state: Readonly<State>) => `card-${state.round}`;
export const best = (state: Readonly<State>) => Math.max(...state.players.map((p) => p.pos));
export const share = (value: number, takers: number) => Math.max(1, Math.floor(value / takers));

/** How far the longest hop of this round goes. Everyone hops at the same pace. */
export const longestHop = (state: Readonly<State>) => Math.max(0, ...state.players.map((p) => p.move?.steps ?? 0));

/** What the stone at `pos` does to a frog that lands on it. */
export function slideOf(state: Readonly<State>, pos: number, card: Card | null): number {
  const stone = pos < RULES.goal ? state.path[pos] : undefined;
  if (stone === "toadstool") return RULES.toadstool;
  return stone === "slime" && card !== "sticky" ? -RULES.slime : 0;
}

function roll(state: State): void {
  const count = RULES.dice[state.players.length] ?? 5;
  state.dice = shuffle(state.rng, [1, 2, 3, 4, 5, 6])
    .slice(0, count)
    .sort((a, b) => a - b);
  for (const p of state.players) {
    p.die = p.card = p.move = p.gift = null;
    p.ready = false;
  }
}

function go(state: State, phase: Phase, emit: Emit): void {
  state.phase = phase;
  state.age = 0;
  if (phase === "choose") state.clock = RULES.choose;
  emit({ type: phase });
}

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  state.age += STEP;
  switch (state.phase) {
    case "roll":
      if (state.age >= RULES.roll) go(state, "choose", emit);
      return;
    case "choose":
      choose(state, inputs, emit);
      return;
    case "show":
      if (state.age < RULES.show) return;
      go(state, "hop", emit);
      return;
    case "hop":
      if (state.age < longestHop(state) * RULES.hop + RULES.hopRest) return;
      for (const p of state.players) p.pos += p.move?.steps ?? 0;
      go(state, "zip", emit);
      if (!state.players.some((p) => p.move?.zip)) state.age = RULES.zip;
      return;
    case "zip":
      if (state.age < RULES.zip) return;
      for (const p of state.players) p.pos += p.move?.zip ?? 0;
      go(state, "knock", emit);
      for (const p of state.players)
        if (p.move?.knockedBy.length) emit({ type: "knocked", seat: p.seat, buzz: [p.seat, ...p.move.knockedBy] });
      if (!state.players.some((p) => p.move?.knockedBy.length)) state.age = RULES.knockTime;
      return;
    case "knock":
      if (state.age < RULES.knockTime) return;
      for (const p of state.players) if (p.move?.knockedBy.length) p.pos = Math.max(state.start, p.pos - RULES.knock);
      go(state, "land", emit);
      for (const p of state.players) {
        const m = p.move;
        if (m?.lantern) emit({ type: "lantern", seat: p.seat, buzz: [p.seat] });
        if (m?.slide) emit({ type: m.slide > 0 ? "toadstool" : "slime", seat: p.seat, buzz: [p.seat] });
      }
      if (!state.players.some((p) => p.move?.lantern || p.move?.slide)) state.age = RULES.land - 0.3;
      return;
    case "land":
      if (state.age < RULES.land) return;
      endRound(state, emit);
      return;
    case "duel":
      duel(state, inputs, emit);
      return;
    case "duelEnd":
      if (state.age < RULES.duelEnd) return;
      if (state.duel.tied.length === 1) win(state, state.duel.tied[0] as number, emit);
      else startDuel(state, state.duel.tied, emit);
      return;
    case "over":
      return;
  }
}

function choose(state: State, inputs: readonly Input[], emit: Emit): void {
  for (const p of state.players) {
    for (const action of (inputs[p.seat] ?? NO_INPUT).actions) {
      if (action.type !== "choice" || p.ready || !Number.isInteger(action.value)) continue;
      if (action.id === dieId(state) && p.die === null && state.dice[action.value] !== undefined) {
        p.die = action.value;
        p.ready = p.hand.length === 0;
      } else if (action.id === cardId(state) && p.die !== null && action.value >= 0 && action.value <= p.hand.length) {
        // The option after the last card is "No card".
        p.card = p.hand[action.value] ?? null;
        p.ready = true;
      } else continue;
      if (p.ready) emit({ type: "ready", seat: p.seat });
    }
  }
  const missing = state.players.filter((p) => !p.ready).length;
  if (missing === 0) state.clock = Math.min(state.clock, RULES.allReady);
  else if (missing === 1 && state.players.length > 1) state.clock = Math.min(state.clock, RULES.lastOne);
  state.clock -= STEP;
  if (state.clock > (missing === 0 ? 0 : -RULES.grace)) return;
  resolve(state);
  go(state, "show", emit);
}

/** Turns all choices into moves. Reads every frog first and changes them after, so no seat goes first. */
function resolve(state: State): void {
  // Whoever did not choose takes the smallest die.
  for (const p of state.players) if (p.die === null) p.die = 0;
  const moves = state.players.map((p): Move => {
    const takers = state.players.filter((o) => o.die === p.die);
    const elbows = takers.filter((o) => o.card === "elbows");
    const value = state.dice[p.die as number] as number;
    let steps = share(p.card === "flip" ? 7 - value : value, takers.length);
    if (elbows.length > 0) steps = p.card === "elbows" ? share(value, elbows.length) : 0;
    if (p.card === "leap") steps += RULES.leap;
    return {
      die: p.die as number,
      card: p.card,
      sharedWith: takers.length - 1,
      from: p.pos,
      steps,
      zip: 0,
      knockedBy: [],
      slide: 0,
      lantern: null,
    };
  });
  const hopped = moves.map((m) => m.from + m.steps);
  moves.forEach((m, i) => {
    const me = hopped[i] as number;
    if (m.card !== "tongue" || me >= RULES.goal) return;
    const ahead = hopped.filter((pos) => pos > me && pos < RULES.goal && pos - me <= RULES.tongue);
    if (ahead.length > 0) m.zip = Math.min(...ahead) - me;
  });
  const landed = moves.map((m, i) => (hopped[i] as number) + m.zip);
  // A tongue arrives last, so it beats every hop.
  const force = moves.map((m) => (m.zip > 0 ? 100 + m.zip : m.steps));
  moves.forEach((m, i) => {
    const pos = landed[i] as number;
    if (pos >= RULES.goal) return;
    const here = state.players.flatMap((_, j) => (landed[j] === pos ? [j] : []));
    const top = Math.max(...here.map((j) => force[j] as number));
    if ((force[i] as number) < top && m.card !== "sticky")
      m.knockedBy = here.filter((j) => force[j] === top).map((j) => (state.players[j] as Player).seat);
  });
  state.players.forEach((p, i) => {
    const m = moves[i] as Move;
    const pos = landed[i] as number;
    p.move = m;
    if (m.sharedWith > 0) p.shared++;
    else p.alone++;
    if (m.card) {
      p.hand.splice(p.hand.indexOf(m.card), 1);
      p.cards++;
    }
    if (m.knockedBy.length > 0) p.fell++;
    for (const seat of m.knockedBy) (playerAt(state, seat) as Player).knocks++;
    // A frog that is pushed off, or did not move, gets nothing from its stone.
    if (m.knockedBy.length > 0 || pos === m.from) return;
    m.slide = slideOf(state, pos, m.card);
    if (state.path[pos] === "lantern" && p.hand.length < RULES.handSize) {
      m.lantern = draw(state, p);
      p.lanterns++;
    }
  });
}

/** Never a card that the player already holds. */
function draw(state: State, p: Readonly<Player>): Card {
  const fresh = ALL_CARDS.filter((c) => !p.hand.includes(c));
  return fresh[randInt(state.rng, fresh.length)] as Card;
}

function endRound(state: State, emit: Emit): void {
  for (const p of state.players) {
    p.pos = Math.max(state.start, p.pos + (p.move?.slide ?? 0));
    if (p.move?.lantern) p.hand.push(p.move.lantern);
  }
  const front = best(state);
  if (front >= RULES.goal || state.round + 1 >= state.rounds) {
    const tied = state.players.filter((p) => p.pos === front).map((p) => p.seat);
    if (tied.length === 1) win(state, tied[0] as number, emit);
    else startDuel(state, tied, emit);
    return;
  }
  state.round++;
  roll(state);
  go(state, "roll", emit);
  const last = Math.min(...state.players.map((p) => p.pos));
  if (front - last < RULES.giftGap) return;
  for (const p of state.players) {
    if (p.pos !== last || p.hand.length >= RULES.handSize) continue;
    p.gift = draw(state, p);
    p.hand.push(p.gift);
    emit({ type: "gift", seat: p.seat, buzz: [p.seat] });
  }
}

function startDuel(state: State, tied: number[], emit: Emit): void {
  state.duel = {
    tied,
    round: state.duel.round + 1,
    at: randRange(state.rng, RULES.duelFrom, RULES.duelTo),
    leaps: tied.map(() => null),
  };
  go(state, "duel", emit);
}

/** How far from the middle of the lily a leap was, in seconds. No leap counts as the worst. */
export const missBy = (duel: Readonly<Duel>, i: number) => {
  const leap = duel.leaps[i] ?? null;
  return leap === null ? 99 : Math.abs(leap - duel.at);
};

function duel(state: State, inputs: readonly Input[], emit: Emit): void {
  const { duel } = state;
  duel.tied.forEach((seat, i) => {
    if (duel.leaps[i] !== null || !inputs[seat]?.pressedA) return;
    duel.leaps[i] = state.age;
    emit({ type: "leap", seat });
  });
  if (state.age < duel.at + RULES.duelAfter && duel.leaps.includes(null)) return;
  const misses = duel.tied.map((_, i) => missBy(duel, i));
  const least = Math.min(...misses);
  let left = duel.tied.filter((_, i) => (misses[i] as number) - least < STEP / 2);
  if (left.length > 1 && duel.round >= RULES.duels) {
    const lot = (seat: number) => (playerAt(state, seat) as Player).lot;
    left = [left.reduce((a, b) => (lot(b) > lot(a) ? b : a))];
  }
  duel.tied = left;
  // Keep only the leaps of those who stay in, in the same order as `tied`.
  duel.leaps = left.map(() => duel.at + least);
  go(state, "duelEnd", emit);
}

function win(state: State, seat: number, emit: Emit): void {
  state.winner = seat;
  go(state, "over", emit);
  emit({ type: "won", seat, buzz: [seat] });
}

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over" || state.age < RULES.over) return null;
  const find = (seat: number) => playerAt(state, seat) as Player;
  const awards = giveAwards(
    state.players.map((p) => p.seat),
    [
      { id: "mostFrogsPushed", value: (s) => find(s).knocks },
      { id: "loneJumper", value: (s) => find(s).alone },
      { id: "lovesToShare", value: (s) => find(s).shared },
      { id: "lamplighter", value: (s) => find(s).lanterns },
      { id: "cardsharp", value: (s) => find(s).cards },
      { id: "mostOftenPushed", value: (s) => find(s).fell },
    ],
    "goodSport",
  );
  return rank(
    state.players.map((p) => ({
      seat: p.seat,
      score: p.pos,
      tiebreak: (p.seat === state.winner ? 1 : 0) + p.lot / 100,
      award: awards.get(p.seat) as string,
    })),
  );
}
