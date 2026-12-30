import {
  type Action,
  createRng,
  type Emit,
  giveAwards,
  type Input,
  isRude,
  type Lang,
  type MatchSetup,
  type Result,
  type Rng,
  randInt,
  rank,
  STEP,
  shuffle,
} from "@gamerr/kit";
import { cardLang, cardOf, pickCards } from "./cards.ts";
import { RULES } from "./rules.ts";
import { copies, tidy } from "./text.ts";

export type Phase = "intro" | "write" | "guess" | "reveal" | "duel" | "duelEnd" | "over";
export type Refusal = "copied" | "rude" | "empty";
export type Verdict = "tooEasy" | "tooFar" | "fooled";

export interface Player {
  seat: number;
  name: string;
  bot: boolean;
  score: number;
  /** Points of the payment that the TV shows now. */
  gained: number;

  /** The card of this round, in the order that everybody sees. */
  questions: string[];
  /** The secret: which of the questions is this player's own. */
  asked: number;
  /** What the game writes when the player asks for help, writes nothing or is a bot. */
  ready: string;
  answer: string | null;
  lent: boolean;
  /** Typed, but not sent. */
  draft: string;
  /** Counts refused answers, so that each try has its own id. */
  tries: number;
  refused: Refusal | null;
  /** The question that this player tapped for the answer on the TV. */
  guess: number | null;

  fooled: number;
  right: number;
  tooEasy: number;
  tooFar: number;
  borrows: number;
  /** Decides what is still equal after everything else. */
  lot: number;
}

export interface State {
  rng: Rng;
  /** The language of the cards and answers. Players read each other's words, so a match has only one. */
  lang: Lang;
  filter: boolean;
  /** Card ids: one for each player and round, then the one of the decider. */
  deck: string[];
  rounds: number;
  round: number;
  /** How often everything counts in this round. */
  times: number;
  phase: Phase;
  /** Seconds since the phase began. */
  age: number;
  /** Seconds left. Runs a little below zero, see `RULES.grace`. */
  clock: number;
  players: Player[];
  /** Seats in the order in which their answers are guessed, and which of them is on. */
  order: number[];
  turn: number;
  /** The moments of the reveal that are over. */
  marked: boolean;
  paid: boolean;
  verdict: Verdict | null;
  duel: {
    tied: number[];
    out: number[];
    winner: number | null;
    /** Null until there is a decider. The game wrote its answer. */
    card: { questions: string[]; asked: number; answer: string } | null;
  };
}

export const playerAt = (state: Readonly<State>, seat: number) => state.players.find((p) => p.seat === seat);

/** Whose answer is on the TV. */
export const authorNow = (state: Readonly<State>) => playerAt(state, state.order[state.turn] as number) as Player;

export const guessersOf = (state: Readonly<State>, question: number): number[] =>
  state.players.filter((p) => p.guess === question).map((p) => p.seat);

export const duelOpen = (state: Readonly<State>) => state.phase === "duel" && state.age >= RULES.duelRead;

/** Nobody waits for this player in the current part. */
export function isDone(state: Readonly<State>, p: Readonly<Player>): boolean {
  if (state.phase === "write") return p.answer !== null;
  if (state.phase === "guess") return p.guess !== null || p === authorNow(state);
  return true;
}

/** Ids for answers. A new one for each new question, so that late answers to an old one do not count. */
export const writeId = (state: Readonly<State>, p: Readonly<Player>) => `w${state.round}-${p.tries}`;
export const guessId = (state: Readonly<State>) => `g${state.round}-${state.turn}`;
export const DUEL_ID = "duel";

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const count = setup.seats.length;
  const rounds = setup.length === "quick" ? 1 : count < RULES.many ? RULES.rounds : RULES.roundsMany;
  const lots = shuffle(
    rng,
    setup.seats.map((_, i) => i),
  );
  const state: State = {
    rng,
    lang: cardLang(setup.lang),
    filter: setup.filter !== false,
    deck: pickCards(rng, rounds * count + 1, setup.seen ?? []),
    rounds,
    round: -1,
    times: 1,
    phase: "intro",
    age: 0,
    clock: 0,
    players: setup.seats.map(({ id, name, bot }, i) => ({
      seat: id,
      name,
      bot,
      score: 0,
      gained: 0,
      questions: [],
      asked: 0,
      ready: "",
      answer: null,
      lent: false,
      draft: "",
      tries: 0,
      refused: null,
      guess: null,
      fooled: 0,
      right: 0,
      tooEasy: 0,
      tooFar: 0,
      borrows: 0,
      lot: lots[i] as number,
    })),
    order: [],
    turn: 0,
    marked: false,
    paid: false,
    verdict: null,
    duel: { tied: [], out: [], winner: null, card: null },
  };
  startRound(state);
  return state;
}

function enter(state: State, phase: Phase, seconds: number): void {
  state.phase = phase;
  state.age = 0;
  state.clock = seconds;
  state.marked = false;
  state.paid = false;
  state.verdict = null;
  for (const p of state.players) p.gained = 0;
}

/** One card in an order drawn by lot, and by lot the question that counts, with the answer that belongs to it. */
function deal(state: State, id: string): { questions: string[]; asked: number; ready: string } {
  const card = cardOf(id, state.lang);
  const order = shuffle(state.rng, [0, 1, 2]);
  const asked = randInt(state.rng, order.length);
  return {
    questions: order.map((i) => card.questions[i] as string),
    asked,
    ready: tidy(card.ready[order[asked] as number] as string, state.lang),
  };
}

function startRound(state: State): void {
  state.round++;
  state.times = state.rounds > 1 && state.round + 1 === state.rounds ? RULES.lastCounts : 1;
  enter(state, "intro", RULES.intro);
  const first = state.round * state.players.length;
  state.players.forEach((p, i) => {
    Object.assign(p, deal(state, state.deck[first + i] as string));
    p.answer = null;
    p.lent = false;
    p.draft = "";
    p.tries = 0;
    p.refused = null;
    p.guess = null;
  });
  state.order = shuffle(
    state.rng,
    state.players.map((p) => p.seat),
  );
  state.turn = 0;
}

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  state.age += STEP;
  state.clock -= STEP;
  switch (state.phase) {
    case "intro":
      if (state.clock > 0) return;
      enter(state, "write", RULES.write);
      emit({ type: "write" });
      return;
    case "write":
      eachAction(state, inputs, (p, action) => write(state, p, action, emit));
      if (!isOver(state)) return;
      for (const p of state.players) if (p.answer === null) hurry(state, p);
      startGuess(state, emit);
      return;
    case "guess":
      eachAction(state, inputs, (p, action) => {
        if (action.type !== "choice" || action.id !== guessId(state) || isDone(state, p)) return;
        if (p.questions[action.value] === undefined) return;
        p.guess = action.value;
        emit({ type: "answered", seat: p.seat });
      });
      if (!isOver(state)) return;
      enter(state, "reveal", RULES.reveal);
      emit({ type: "reveal" });
      return;
    case "reveal":
      reveal(state, emit);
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

/** Shortens the clock when nobody or only one person is missing, and says whether the part has ended. */
function isOver(state: State): boolean {
  const missing = state.players.filter((p) => !isDone(state, p));
  if (missing.length === 0) state.clock = Math.min(state.clock, RULES.allDone - RULES.grace);
  else if (state.phase === "write" && missing.length === 1 && state.players.some((p) => !p.bot && p !== missing[0]))
    state.clock = Math.min(state.clock, RULES.lastWriter);
  return state.clock <= -RULES.grace;
}

function write(state: State, p: Player, action: Action, emit: Emit): void {
  if (action.id !== writeId(state, p) || p.answer !== null) return;
  if (action.type === "card" && action.card === "") {
    lend(p);
    p.borrows++;
    emit({ type: "answered", seat: p.seat });
    return;
  }
  if (action.type !== "text") return;
  if (action.draft) {
    p.draft = action.value;
    return;
  }
  p.draft = "";
  const { text, refused } = check(state, p, action.value);
  p.refused = refused;
  if (refused) {
    p.tries++;
    emit({ type: "refused", seat: p.seat, buzz: [p.seat] });
    return;
  }
  p.answer = text;
  emit({ type: "answered", seat: p.seat });
}

function check(state: Readonly<State>, p: Readonly<Player>, raw: string): { text: string; refused: Refusal | null } {
  const text = tidy(raw, state.lang);
  if (!text) return { text, refused: "empty" };
  if (state.filter && (isRude(raw) || isRude(text))) return { text, refused: "rude" };
  return { text, refused: copies(text, p.questions[p.asked] as string) ? "copied" : null };
}

/** Time ran out: what stands in the field counts if it is good, and otherwise the game lends an answer. */
function hurry(state: Readonly<State>, p: Player): void {
  const { text, refused } = check(state, p, p.draft);
  if (refused) lend(p);
  else p.answer = text;
}

function lend(p: Player): void {
  p.answer = p.ready;
  p.lent = true;
  p.refused = null;
}

function startGuess(state: State, emit: Emit): void {
  for (const p of state.players) p.guess = null;
  enter(state, "guess", RULES.guess);
  emit({ type: "guess", seat: authorNow(state).seat });
}

function reveal(state: State, emit: Emit): void {
  if (!state.marked && state.age >= RULES.markAt) {
    state.marked = true;
    emit({ type: "marked" });
  }
  if (!state.paid && state.age >= RULES.payAt) {
    state.paid = true;
    pay(state, emit);
  }
  if (state.clock > 0) return;
  state.turn++;
  if (state.turn < state.order.length) startGuess(state, emit);
  else if (state.round + 1 < state.rounds) {
    startRound(state);
    emit({ type: "intro" });
  } else finish(state, emit);
}

function pay(state: State, emit: Emit): void {
  const author = authorNow(state);
  const others = state.players.filter((p) => p !== author);
  const right = others.filter((p) => p.guess === author.asked);
  const wrong = others.length - right.length;
  for (const p of right) {
    p.right++;
    p.gained = RULES.right * state.times;
  }
  if (right.length === 0) {
    state.verdict = "tooFar";
    author.tooFar++;
  } else if (wrong === 0) {
    state.verdict = "tooEasy";
    author.tooEasy++;
  } else {
    state.verdict = "fooled";
    author.fooled += wrong;
    author.gained = wrong * (author.lent ? RULES.fooledLent : RULES.fooled) * state.times;
  }
  for (const p of state.players) p.score += p.gained;
  emit({ type: "paid", text: state.verdict, buzz: state.players.filter((p) => p.gained > 0).map((p) => p.seat) });
}

function finish(state: State, emit: Emit): void {
  const top = Math.max(...state.players.map((p) => p.score));
  const tied = state.players.filter((p) => p.score === top).map((p) => p.seat);
  if (tied.length < 2) {
    enter(state, "over", 0);
    return;
  }
  const { questions, asked, ready } = deal(state, state.deck.at(-1) as string);
  state.duel = { tied, out: [], winner: null, card: { questions, asked, answer: ready } };
  for (const p of state.players) p.guess = null;
  enter(state, "duel", RULES.duelRead + RULES.duel);
  emit({ type: "duel" });
}

function duel(state: State, inputs: readonly Input[], emit: Emit): void {
  const { duel } = state;
  if (duelOpen(state)) {
    const right: number[] = [];
    eachAction(state, inputs, (p, action) => {
      if (action.type !== "choice" || action.id !== DUEL_ID || p.guess !== null) return;
      if (!duel.tied.includes(p.seat) || duel.card?.questions[action.value] === undefined) return;
      p.guess = action.value;
      if (action.value === duel.card.asked) right.push(p.seat);
      else {
        duel.out.push(p.seat);
        emit({ type: "out", seat: p.seat, buzz: [p.seat] });
      }
    });
    // Two right taps in the same step: the lot decides, never the seat.
    const lot = (seat: number) => playerAt(state, seat)?.lot ?? 0;
    if (right.length > 0) duel.winner = right.reduce((a, b) => (lot(b) > lot(a) ? b : a));
  }
  if (duel.winner === null && duel.out.length < duel.tied.length && state.clock > -RULES.grace) return;
  enter(state, "duelEnd", RULES.duelEnd);
  emit({ type: "duelEnd", ...(duel.winner === null ? {} : { seat: duel.winner, buzz: [duel.winner] }) });
}

/** Who wins the decider when nobody taps right, and why: more people fooled, or else the lot. */
export function fallback(state: Readonly<State>): { seat: number; why: "fooled" | "lot" } {
  const [first, second] = state.duel.tied
    .map((seat) => playerAt(state, seat) as Player)
    .sort((a, b) => b.fooled - a.fooled || b.lot - a.lot) as [Player, Player];
  return { seat: first.seat, why: first.fooled > second.fooled ? "fooled" : "lot" };
}

/** The cards that people have seen, also when the match ends early. */
export const shown = ({ deck, players, round, duel }: Readonly<State>): string[] => [
  ...deck.slice(0, (round + 1) * players.length),
  ...(duel.card ? deck.slice(-1) : []),
];

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over") return null;
  const at = (seat: number) => playerAt(state, seat) as Player;
  const awards = giveAwards(
    state.players.map((p) => p.seat),
    [
      { id: "masterOfFog", value: (s) => at(s).fooled },
      { id: "mindReader", value: (s) => at(s).right },
      { id: "openBook", value: (s) => at(s).tooEasy },
      { id: "otherPlanet", value: (s) => at(s).tooFar },
      { id: "borrowedWords", value: (s) => at(s).borrows },
    ],
    "nightShift",
  );
  return rank(
    state.players.map((p) => ({
      seat: p.seat,
      score: p.score,
      tiebreak: (p.seat === state.duel.winner ? 1e6 : 0) + p.fooled * 100 + p.lot,
      award: awards.get(p.seat) as string,
    })),
  );
}
