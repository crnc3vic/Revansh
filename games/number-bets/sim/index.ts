import {
  type Action,
  chosen,
  createRng,
  type Emit,
  giveAwards,
  type Input,
  type MatchSetup,
  type Result,
  type Rng,
  rank,
  STEP,
  shuffle,
} from "@gamerr/kit";
import { DIVE, PAY_AT, STOP_AT } from "../timing.ts";
import { pickQuestions, type Question, questionOf } from "./questions.ts";
import { LIMITS, OPTIONS, RULES } from "./rules.ts";

export type Phase = "intro" | "guess" | "skipped" | "bet" | "chips" | "dive" | "scores" | "duel" | "duelEnd" | "over";

/** What a player has put on one field. */
export interface Bet {
  /** Index into `fields`. */
  field: number;
  /** Free chips, one or two. */
  free: number;
  /** Money from the bank. */
  own: number;
}

export interface Player {
  seat: number;
  name: string;
  bot: boolean;
  bank: number;
  /** What this question changed. Set in the moment in which the TV shows it. */
  change: number;

  guess: number | null;
  /** Typed, but not sent. */
  draft: string;
  sends: number;
  /** When the guess was sent. Decides between equal ones in the decider. */
  at: number;

  bets: Bet[];
  /** 0 and 1: a free chip. 2 and 3: money on the first and second field. 4: finished. */
  stage: number;

  /** For the awards. */
  hits: number;
  best: number;
  risked: number;
  doubts: number;
  spreads: number;
  /** Decides what is still equal after everything else. */
  lot: number;
}

export interface Field {
  /** Null for "All guesses are too high". */
  value: number | null;
  /** Seats. */
  authors: number[];
  odds: number;
}

export interface State {
  rng: Rng;
  /** Question ids: one for each round, then one for the decider. */
  questions: string[];
  rounds: number;
  round: number;
  phase: Phase;
  /** Seconds since the phase began. */
  age: number;
  /** Seconds left. Runs a little below zero, see `RULES.grace`. */
  clock: number;
  /** Every time for input counts this often. */
  slow: number;
  /** The part of the bank that can be bet before the last question. */
  limit: number;
  players: Player[];
  /** "Too high" first, then the guesses from low to high. */
  fields: Field[];
  /** Index of the winning field, or -1 before the dive. */
  won: number;
  /** The submarine stands still, and the bank has changed. */
  stopped: boolean;
  paid: boolean;
  duel: { tied: number[]; winner: number | null };
}

export const questionNow = (state: Readonly<State>): Question =>
  questionOf(
    state.questions[state.phase === "duel" || state.phase === "duelEnd" ? state.rounds : state.round] as string,
  );

export const isLast = (state: Readonly<State>) => state.round + 1 === state.rounds;

export const playerAt = (state: Readonly<State>, seat: number) => state.players.find((p) => p.seat === seat);

export const duelOpen = (state: Readonly<State>) => state.phase === "duel" && state.age >= RULES.duelRead;

/** The most that this player may take from the bank for this question. */
export const limitOf = (state: Readonly<State>, p: Readonly<Player>) =>
  Math.floor((p.bank * (isLast(state) ? 1 : state.limit)) / RULES.chip) * RULES.chip;

/** What the phone offers for one field: nothing, a quarter, half or all of what is left of the limit. */
export function amounts(state: Readonly<State>, p: Readonly<Player>): number[] {
  const left = limitOf(state, p) - p.bets.reduce((sum, b) => sum + b.own, 0);
  const all = [0, 0.25, 0.5, 1].map((part) => Math.floor((left * part) / RULES.chip) * RULES.chip);
  return [...new Set(all)];
}

export const hasAnswered = (state: Readonly<State>, p: Readonly<Player>): boolean => {
  if (state.phase === "guess") return p.guess !== null;
  if (state.phase === "bet") return p.stage === 4;
  if (state.phase === "duel") return p.guess !== null || !state.duel.tied.includes(p.seat);
  return false;
};

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const options = chosen(OPTIONS, setup.options);
  const rounds = setup.length === "quick" ? RULES.quickRounds : Number(options.questions);
  const lots = shuffle(
    rng,
    setup.seats.map((_, i) => i),
  );
  const state: State = {
    rng,
    questions: pickQuestions(rng, rounds + 1, setup.seen ?? [], setup.filter !== false),
    rounds,
    round: -1,
    phase: "intro",
    age: 0,
    clock: 0,
    slow: options.time === "long" ? 2 : 1,
    limit: LIMITS[options.bank],
    players: setup.seats.map(({ id, name, bot }, i) => ({
      seat: id,
      name,
      bot,
      bank: 0,
      change: 0,
      guess: null,
      draft: "",
      sends: 0,
      at: 0,
      bets: [],
      stage: 0,
      hits: 0,
      best: 0,
      risked: 0,
      doubts: 0,
      spreads: 0,
      lot: lots[i] as number,
    })),
    fields: [],
    won: -1,
    stopped: false,
    paid: false,
    duel: { tied: [], winner: null },
  };
  startRound(state);
  return state;
}

function enter(state: State, phase: Phase, seconds: number): void {
  state.phase = phase;
  state.age = 0;
  state.clock = seconds;
}

function forget(state: State): void {
  for (const p of state.players) {
    p.guess = null;
    p.draft = "";
    p.sends = 0;
    p.at = 0;
    p.bets = [];
    p.stage = 0;
    p.change = 0;
  }
}

function startRound(state: State): void {
  state.round++;
  state.fields = [];
  state.won = -1;
  state.stopped = false;
  state.paid = false;
  forget(state);
  enter(state, "intro", RULES.intro);
}

/** Ids for answers. A new one for each new question, so that late answers to an old one do not count. */
export const guessId = (state: Readonly<State>, p: Readonly<Player>) => `g${state.round}-${p.sends}`;
export const betId = (state: Readonly<State>, p: Readonly<Player>) => `b${state.round}-${p.stage}`;
export const duelId = "d";

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  state.age += STEP;
  state.clock -= STEP;
  switch (state.phase) {
    case "intro":
      if (state.clock > 0) return;
      enter(state, "guess", RULES.guess * state.slow);
      emit({ type: "guess" });
      return;
    case "guess":
      eachAction(state, inputs, (p, action) => {
        if (action.id !== guessId(state, p) || p.sends >= RULES.sends) return;
        guess(state, p, action, emit);
      });
      if (over(state, RULES.allGuessed)) deal(state, emit);
      return;
    case "skipped":
      if (state.clock <= 0) nextRound(state, emit);
      return;
    case "bet":
      eachAction(state, inputs, (p, action) => bet(state, p, action, emit));
      if (over(state, RULES.allBet)) {
        enter(state, "chips", RULES.chips);
        emit({ type: "chips" });
      }
      return;
    case "chips":
      if (state.clock > 0) return;
      state.won = state.fields.filter((f) => f.value === null || f.value <= questionNow(state).answer).length - 1;
      enter(state, "dive", DIVE);
      emit({ type: "dive" });
      return;
    case "dive":
      if (!state.stopped && state.age >= STOP_AT) {
        state.stopped = true;
        emit({ type: "stopped" });
      }
      if (!state.paid && state.age >= PAY_AT) {
        state.paid = true;
        payOut(state, emit);
      }
      if (state.clock > 0) return;
      enter(state, "scores", RULES.scores);
      emit({ type: "scores" });
      return;
    case "scores":
      if (state.clock <= 0) nextRound(state, emit);
      return;
    case "duel":
      duel(state, inputs, emit);
      return;
    case "duelEnd":
      if (state.clock <= 0) enter(state, "over", 0);
      return;
    case "over":
      return;
  }
}

function eachAction(state: State, inputs: readonly Input[], act: (p: Player, action: Action) => void): void {
  for (const p of state.players) for (const action of inputs[p.seat]?.actions ?? []) act(p, action);
}

/** Shortens the clock when others wait, and says whether the part has ended. */
function over(state: State, whenDone: number): boolean {
  const missing = state.players.filter((p) => !hasAnswered(state, p));
  if (missing.length === 0) state.clock = Math.min(state.clock, whenDone - RULES.grace);
  else if (missing.length === 1 && state.players.some((p) => !p.bot && p !== missing[0]))
    state.clock = Math.min(state.clock, RULES.last * state.slow);
  return state.clock <= -RULES.grace;
}

const toNumber = (text: string): number | null =>
  /^\d+$/.test(text) && text.length <= RULES.digits ? Number(text) : null;

function guess(state: State, p: Player, action: Action, emit: Emit): void {
  if (action.type !== "text") return;
  if (action.draft) {
    p.draft = action.value;
    return;
  }
  const value = toNumber(action.value);
  if (value === null) return;
  p.guess = value;
  p.draft = "";
  p.sends++;
  p.at = state.age;
  emit({ type: "answered", seat: p.seat });
}

/** Time ran out while they were typing. */
function takeDrafts(state: State): void {
  for (const p of state.players) {
    if (p.guess !== null) continue;
    p.guess = toNumber(p.draft);
    p.at = state.age;
  }
}

function deal(state: State, emit: Emit): void {
  takeDrafts(state);
  const values = [...new Set(state.players.flatMap((p) => (p.guess === null ? [] : [p.guess])))].sort((a, b) => a - b);
  if (values.length === 0) {
    enter(state, "skipped", RULES.skipped);
    emit({ type: "skipped" });
    return;
  }
  state.fields = [
    { value: null, authors: [], odds: RULES.tooHighOdds },
    ...values.map((value, i) => ({
      value,
      authors: state.players.filter((p) => p.guess === value).map((p) => p.seat),
      odds: oddsOf(i, values.length),
    })),
  ];
  enter(state, "bet", RULES.bet * state.slow);
  emit({ type: "bet" });
}

/** With an even count there are two middle fields. */
export function oddsOf(index: number, count: number): number {
  const steps = Math.floor(Math.abs(index - (count - 1) / 2));
  return Math.min(RULES.maxOdds, RULES.middleOdds + steps);
}

function bet(state: State, p: Player, action: Action, emit: Emit): void {
  if (action.type !== "choice" || action.id !== betId(state, p) || p.stage > 3) return;
  if (p.stage < RULES.freeChips) {
    if (!state.fields[action.value]) return;
    const same = p.bets.find((b) => b.field === action.value);
    if (same) same.free++;
    else p.bets.push({ field: action.value, free: 1, own: 0 });
    p.stage++;
  } else {
    const own = amounts(state, p)[action.value];
    if (own === undefined) return;
    (p.bets[p.stage - RULES.freeChips] as Bet).own = own;
    p.stage++;
  }
  // Nothing to choose: only one field, or no money.
  if (p.stage === 3 && p.bets.length < 2) p.stage = 4;
  if (p.stage >= RULES.freeChips && amounts(state, p).length < 2) p.stage = 4;
  emit({ type: p.stage === 4 ? "answered" : "chip", seat: p.seat });
}

/** What this bet does to the bank. */
export const gainOf = (state: Readonly<State>, b: Readonly<Bet>): number =>
  b.field === state.won ? (b.free * RULES.chip + b.own) * (state.fields[b.field] as Field).odds : -b.own;

function payOut(state: State, emit: Emit): void {
  const winners: number[] = [];
  for (const p of state.players) {
    const own = state.fields[state.won]?.authors.includes(p.seat) ? RULES.ownGuess : 0;
    p.change = p.bets.reduce((sum, b) => sum + gainOf(state, b), own);
    p.bank += p.change;
    if (own) p.hits++;
    p.best = Math.max(p.best, p.change);
    p.risked += p.bets.reduce((sum, b) => sum + b.own, 0);
    if (p.bets.some((b) => b.field === 0)) p.doubts++;
    if (p.bets.length > 1) p.spreads++;
    if (p.change > 0) winners.push(p.seat);
  }
  emit({ type: "paid", buzz: winners });
}

function nextRound(state: State, emit: Emit): void {
  if (state.round + 1 < state.rounds) {
    startRound(state);
    emit({ type: "intro" });
    return;
  }
  const top = Math.max(...state.players.map((p) => p.bank));
  state.duel.tied = state.players.filter((p) => p.bank === top).map((p) => p.seat);
  if (state.duel.tied.length === 1) {
    enter(state, "over", 0);
    return;
  }
  forget(state);
  state.fields = [];
  enter(state, "duel", RULES.duelRead + RULES.duel * state.slow);
  emit({ type: "duel" });
}

/** One more number for those who are tied. The nearest guess wins, whether it is too high or not. */
function duel(state: State, inputs: readonly Input[], emit: Emit): void {
  if (duelOpen(state))
    eachAction(state, inputs, (p, action) => {
      if (action.id === duelId && p.guess === null && state.duel.tied.includes(p.seat)) guess(state, p, action, emit);
    });
  if (!over(state, RULES.allBet)) return;
  takeDrafts(state);
  const { answer } = questionNow(state);
  const far = (p: Player) => (p.guess === null ? Number.POSITIVE_INFINITY : Math.abs(p.guess - answer));
  const [best] = state.players
    .filter((p) => state.duel.tied.includes(p.seat))
    // Without a guess both are infinitely far away, and their difference is no number.
    .sort((a, b) => (far(a) === far(b) ? a.at - b.at || b.lot - a.lot : far(a) - far(b)));
  state.duel.winner = (best as Player).seat;
  enter(state, "duelEnd", RULES.duelEnd);
  emit({ type: "duelEnd", seat: state.duel.winner, buzz: [state.duel.winner] });
}

export const shown = (state: Readonly<State>): string[] =>
  state.questions.slice(0, state.duel.tied.length > 1 ? state.rounds + 1 : state.round + 1);

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over") return null;
  const at = (seat: number) => playerAt(state, seat) as Player;
  const awards = giveAwards(
    state.players.map((p) => p.seat),
    [
      { id: "sharpGuess", value: (s) => at(s).hits },
      { id: "bigFish", value: (s) => at(s).best },
      { id: "allIn", value: (s) => at(s).risked },
      { id: "doubter", value: (s) => at(s).doubts },
      { id: "twoHooks", value: (s) => at(s).spreads },
    ],
    "calmSea",
  );
  return rank(
    state.players.map((p) => ({
      seat: p.seat,
      score: p.bank,
      tiebreak: (p.seat === state.duel.winner ? 1e6 : 0) + p.hits * 100 + p.lot,
      award: awards.get(p.seat) as string,
    })),
  );
}
