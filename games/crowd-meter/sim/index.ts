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
import { PAY_AT, REVEAL, STOP_AT } from "../timing.ts";
import { pickQuestions, type Question, questionOf } from "./questions.ts";
import { OPTIONS, RULES } from "./rules.ts";

export type Phase = "question" | "guess" | "noGuess" | "challenge" | "reveal" | "scores" | "duel" | "duelEnd" | "over";

/** 0 much lower, 1 lower, 2 higher, 3 much higher. */
export type Side = 0 | 1 | 2 | 3;

export interface Player {
  seat: number;
  name: string;
  bot: boolean;
  score: number;
  /** What this turn brought. Set in the moment in which the TV shows it. */
  gain: number;

  /** Where the own slider stands. */
  value: number;
  /** The slider was moved. */
  moved: boolean;
  locked: boolean;
  /** When the slider was locked. Decides between equal ones in the decider. */
  at: number;
  side: Side | null;

  /** For the awards. */
  best: number;
  rightSides: number;
  bold: number;
  /** How near the own ideas were during the turns of others, and how many there were. */
  near: number;
  ideas: number;
  /** Decides what is still equal after everything else. */
  lot: number;
}

export interface State {
  rng: Rng;
  /** Question ids: one for each turn, then one for the decider. */
  questions: string[];
  /** Seats, one for each turn. */
  order: number[];
  turn: number;
  phase: Phase;
  /** Seconds since the phase began. */
  age: number;
  /** Seconds left. Runs a little below zero, see `RULES.grace`. */
  clock: number;
  /** Every time for input counts this often. */
  slow: number;
  /** A quick match has no ranking between the turns. The plates show the points anyway. */
  quick: boolean;
  players: Player[];
  /** The needle stands still, and the points were given. */
  stopped: boolean;
  paid: boolean;
  duel: { tied: number[]; winner: number | null };
}

export const inDuel = (state: Readonly<State>) => state.phase === "duel" || state.phase === "duelEnd";

export const questionNow = (state: Readonly<State>): Question =>
  questionOf(state.questions[inDuel(state) ? state.order.length : state.turn] as string);

export const playerAt = (state: Readonly<State>, seat: number) => state.players.find((p) => p.seat === seat);

/** The player whose turn it is. */
export const active = (state: Readonly<State>) => playerAt(state, state.order[state.turn] as number) as Player;

export const duelOpen = (state: Readonly<State>) => state.phase === "duel" && state.age >= RULES.duelRead;

/** Ids for answers. A new one for each new question, so that late answers to an old one do not count. */
export const slideId = (state: Readonly<State>) => (state.phase === "duel" ? "d" : `g${state.turn}`);
export const sideId = (state: Readonly<State>) => `c${state.turn}`;

export const hasAnswered = (state: Readonly<State>, p: Readonly<Player>): boolean => {
  if (state.phase === "guess") return p === active(state) && p.locked;
  if (state.phase === "challenge") return p.side !== null;
  if (state.phase === "duel") return p.locked;
  return false;
};

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const options = chosen(OPTIONS, setup.options);
  const seats = setup.seats.map((s) => s.id);
  const usual = seats.length <= RULES.twoTurnsUpTo ? 2 : 1;
  const turns = setup.length === "quick" ? 1 : options.turns === "auto" ? usual : Number(options.turns);
  const first = shuffle(rng, [...seats]);
  const lots = shuffle(
    rng,
    seats.map((_, i) => i),
  );
  const order = Array.from({ length: turns }, () => first).flat();
  const state: State = {
    rng,
    questions: pickQuestions(rng, order.length + 1, setup.seen ?? [], setup.filter !== false),
    order,
    turn: -1,
    phase: "question",
    age: 0,
    clock: 0,
    slow: options.time === "long" ? 2 : 1,
    quick: setup.length === "quick",
    players: setup.seats.map(({ id, name, bot }, i) => ({
      seat: id,
      name,
      bot,
      score: 0,
      gain: 0,
      value: 50,
      moved: false,
      locked: false,
      at: 0,
      side: null,
      best: 0,
      rightSides: 0,
      bold: 0,
      near: 0,
      ideas: 0,
      lot: lots[i] as number,
    })),
    stopped: false,
    paid: false,
    duel: { tied: [], winner: null },
  };
  startTurn(state);
  return state;
}

function enter(state: State, phase: Phase, seconds: number): void {
  state.phase = phase;
  state.age = 0;
  state.clock = seconds;
}

function forget(state: State): void {
  for (const p of state.players) {
    p.gain = 0;
    p.value = 50;
    p.moved = false;
    p.locked = false;
    p.at = 0;
    p.side = null;
  }
}

function startTurn(state: State): void {
  state.turn++;
  state.stopped = false;
  state.paid = false;
  forget(state);
  enter(state, "question", RULES.question);
}

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  state.age += STEP;
  state.clock -= STEP;
  switch (state.phase) {
    case "question":
      if (state.clock > 0) return;
      enter(state, "guess", RULES.guess * state.slow);
      emit({ type: "guess", buzz: [active(state).seat] });
      return;
    case "guess":
      eachAction(state, inputs, (p, action) => slide(state, p, action, p === active(state), emit));
      if (active(state).locked) state.clock = Math.min(state.clock, RULES.allDone - RULES.grace);
      if (state.clock > -RULES.grace) return;
      if (active(state).moved) {
        enter(state, "challenge", RULES.challenge * state.slow);
        emit({ type: "challenge", buzz: state.players.filter((p) => p !== active(state)).map((p) => p.seat) });
      } else {
        enter(state, "noGuess", RULES.noGuess);
        emit({ type: "noGuess" });
      }
      return;
    case "noGuess":
      if (state.clock <= 0) nextTurn(state, emit);
      return;
    case "challenge":
      eachAction(state, inputs, (p, action) => {
        if (action.type !== "choice" || action.id !== sideId(state) || p === active(state)) return;
        if (p.side !== null || ![0, 1, 2, 3].includes(action.value)) return;
        p.side = action.value as Side;
        emit({ type: "answered", seat: p.seat });
      });
      if (
        !over(
          state,
          state.players.filter((p) => p !== active(state)),
        )
      )
        return;
      enter(state, "reveal", REVEAL);
      emit({ type: "reveal" });
      return;
    case "reveal":
      if (!state.stopped && state.age >= STOP_AT) {
        state.stopped = true;
        emit({ type: "stopped" });
      }
      if (!state.paid && state.age >= PAY_AT) {
        state.paid = true;
        pay(state, emit);
      }
      if (state.clock > 0) return;
      if (state.quick) {
        nextTurn(state, emit);
        return;
      }
      enter(state, "scores", RULES.scores);
      emit({ type: "scores" });
      return;
    case "scores":
      if (state.clock <= 0) nextTurn(state, emit);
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

/** Shortens the clock when these people wait for one, and says whether the part has ended. */
function over(state: State, asked: readonly Player[]): boolean {
  const missing = asked.filter((p) => !hasAnswered(state, p));
  if (missing.length === 0) state.clock = Math.min(state.clock, RULES.allDone - RULES.grace);
  else if (missing.length === 1 && state.players.some((p) => !p.bot && p !== missing[0]))
    state.clock = Math.min(state.clock, RULES.last * state.slow);
  return state.clock <= -RULES.grace;
}

function slide(state: State, p: Player, action: Action, canLock: boolean, emit: Emit): void {
  if (p.locked) return;
  if (action.type === "slide" && action.id === slideId(state)) {
    p.value = Math.min(100, Math.max(0, Math.round(action.value)));
    p.moved = true;
  } else if (action.type === "card" && action.id === slideId(state) && canLock) {
    // Fifty is an answer too, when somebody says so.
    p.moved = true;
    p.locked = true;
    p.at = state.age;
    emit({ type: "answered", seat: p.seat });
  }
}

export const guessPoints = (guess: number, real: number): number =>
  Math.max(0, RULES.exact - RULES.perPoint * Math.abs(guess - real));

export function sidePoints(side: Side, guess: number, real: number): number {
  const off = real - guess;
  if (off === 0 || off > 0 !== side >= 2) return 0;
  if (side === 1 || side === 2) return RULES.right;
  return Math.abs(off) > RULES.far ? RULES.rightFar : 0;
}

function pay(state: State, emit: Emit): void {
  const { percent } = questionNow(state);
  const me = active(state);
  for (const p of state.players) {
    if (p === me) {
      p.gain = guessPoints(p.value, percent);
      p.best = Math.max(p.best, p.gain);
    } else {
      p.gain = p.side === null ? 0 : sidePoints(p.side, me.value, percent);
      if (p.gain > 0) p.rightSides++;
      if (p.gain === RULES.rightFar) p.bold++;
      if (p.moved) {
        p.near += 100 - Math.abs(p.value - percent);
        p.ideas++;
      }
    }
    p.score += p.gain;
  }
  emit({ type: "paid", buzz: state.players.filter((p) => p.gain > 0).map((p) => p.seat) });
}

function nextTurn(state: State, emit: Emit): void {
  if (state.turn + 1 < state.order.length) {
    startTurn(state);
    emit({ type: "question" });
    return;
  }
  const top = Math.max(...state.players.map((p) => p.score));
  state.duel.tied = state.players.filter((p) => p.score === top).map((p) => p.seat);
  if (state.duel.tied.length === 1) {
    enter(state, "over", 0);
    return;
  }
  forget(state);
  enter(state, "duel", RULES.duelRead + RULES.duel * state.slow);
  emit({ type: "duel", buzz: state.duel.tied });
}

/** One more question for those who are tied, all at once. The nearest wins. */
function duel(state: State, inputs: readonly Input[], emit: Emit): void {
  const tied = state.players.filter((p) => state.duel.tied.includes(p.seat));
  if (duelOpen(state))
    eachAction(state, inputs, (p, action) => {
      if (tied.includes(p)) slide(state, p, action, true, emit);
    });
  if (!over(state, tied)) return;
  const { percent } = questionNow(state);
  const far = (p: Player) => (p.moved ? Math.abs(p.value - percent) : 1000);
  // Whoever never locked was the slowest.
  const late = (p: Player) => (p.locked ? p.at : 1000);
  const [best] = tied.sort((a, b) => far(a) - far(b) || late(a) - late(b) || b.lot - a.lot);
  state.duel.winner = (best as Player).seat;
  enter(state, "duelEnd", RULES.duelEnd);
  emit({ type: "duelEnd", seat: state.duel.winner, buzz: [state.duel.winner] });
}

export const shown = (state: Readonly<State>): string[] =>
  state.questions.slice(0, state.duel.tied.length > 1 ? state.order.length + 1 : state.turn + 1);

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over") return null;
  const at = (seat: number) => playerAt(state, seat) as Player;
  const awards = giveAwards(
    state.players.map((p) => p.seat),
    [
      { id: "bullseye", value: (s) => at(s).best },
      { id: "mindReader", value: (s) => (at(s).ideas ? at(s).near / at(s).ideas : 0) },
      { id: "doubter", value: (s) => at(s).rightSides },
      { id: "farSight", value: (s) => at(s).bold },
    ],
    "ownWay",
  );
  return rank(
    state.players.map((p) => ({
      seat: p.seat,
      score: p.score,
      tiebreak: (p.seat === state.duel.winner ? 1e6 : 0) + p.best * 10 + p.lot,
      award: awards.get(p.seat) as string,
    })),
  );
}
