import {
  type Action,
  chosen,
  createRng,
  type Emit,
  giveAwards,
  type Input,
  type Lang,
  type MatchSetup,
  type Result,
  type Rng,
  randInt,
  rank,
  STEP,
  shuffle,
} from "@gamerr/kit";
import {
  arrange,
  askedIn,
  type Deck,
  dealQuestions,
  drawQuestion,
  type Level,
  type Topic,
  type Words,
  wordsOf,
} from "@gamerr/kit/questions";
import { CORRIDOR, OPTIONS, PLANS, RULES } from "./rules.ts";

export type Phase =
  "read" | "answer" | "right" | "door" | "keys" | "look" | "remember" | "fate" | "corridor" | "walk" | "leave" | "over";

export type Room = "keys" | "memory";

export interface Question {
  id: string;
  topic: Topic;
  level: Level;
  /** The question and its answers in the language of the TV. `answersIn` has them for a phone. */
  text: string;
  answers: string[];
  /** Which answer stands at each place: 0 is the right one. */
  order: number[];
  /** Place of the right answer. Only the simulation and the reveal may look at it. */
  right: number;
}

export interface Player {
  seat: number;
  name: string;
  alive: boolean;
  score: number;
  /** Points of this question or this danger room. */
  gained: number;
  answer: number | null;
  /** Seconds until the answer. */
  took: number;

  /** In the danger room for their life. */
  inDanger: boolean;
  key: number | null;
  /** Symbols in the order of the taps. */
  recalled: number[];
  /** Died in this danger room. */
  lost: boolean;

  step: number;
  /** The seat with which this player has just changed roles. */
  swapped: number | null;

  right: number;
  /** Seconds that were left at right answers. */
  haste: number;
  survived: number;
  remembered: number;
  snatched: number;
  /** Questions answered as a ghost. */
  haunted: number;
  lot: number;
}

export interface State {
  rng: Rng;
  salt: number;
  lang: Lang;
  length: "full" | "quick";
  /** Times are multiplied by this. */
  slow: number;
  phase: Phase;
  /** Seconds since the phase began. */
  age: number;
  /** Seconds left. Runs a little below zero, see `RULES.grace`. */
  clock: number;
  /** Questions asked so far, with the one on the TV. */
  asked: number;
  /** The first question in the corridor, or null before it. */
  corridorFrom: number | null;
  deck: Deck;
  shown: string[];
  question: Question;
  room: Room;
  rooms: Room[];
  /** The number of this danger room. */
  visit: number;
  /** The key that nobody should take. */
  trap: number;
  /** The five symbols to remember. */
  symbols: number[];
  players: Player[];
  winner: number | null;
}

export const plan = (state: Readonly<State>) => PLANS[state.length];
export const playerAt = (state: Readonly<State>, seat: number) => state.players.find((p) => p.seat === seat);
export const nameOf = (state: Readonly<State>, seat: number): string => playerAt(state, seat)?.name ?? "";
export const living = (state: Readonly<State>): Player[] => state.players.filter((p) => p.alive);
export const inCorridor = (state: Readonly<State>): boolean => state.corridorFrom !== null;
/** The number of this question in its part of the match, from 1. */
export const questionNumber = (state: Readonly<State>): number =>
  state.corridorFrom === null ? state.asked : state.asked - state.corridorFrom + 1;
export const questionsMost = (state: Readonly<State>): number =>
  inCorridor(state) ? plan(state).most : plan(state).levels.length;
export const answerTime = (state: Readonly<State>): number =>
  (inCorridor(state) ? RULES.corridorAnswer : RULES.answer) * state.slow;
export const isRight = (state: Readonly<State>, p: Readonly<Player>): boolean => p.answer === state.question.right;
/** How many symbols this player has put in the right place. */
export const placed = (state: Readonly<State>, p: Readonly<Player>): number =>
  state.symbols.filter((s, i) => p.recalled[i] === s).length;

/** Whether the TV already shows how the question, the danger room or the walk ended. */
export const revealed = (state: Readonly<State>): boolean =>
  state.age >= (state.phase === "right" ? RULES.rightAt : state.phase === "fate" ? RULES.fateAt : RULES.swapAt);

export const answerId = (state: Readonly<State>) => `a${state.asked}`;
export const roomId = (state: Readonly<State>) => `r${state.visit}`;

/** The answers in this language, in the order of the TV. Without a translation they stay as on the TV. */
export function answersIn(state: Readonly<State>, lang: Lang): string[] {
  const { id, answers, order } = state.question;
  const words = lang === state.lang ? undefined : wordsOf(id, lang);
  return words ? arrange(words, order) : answers;
}

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const lang = askedIn(setup.lang);
  const deck = dealQuestions(rng, lang, setup.seen);
  const lots = shuffle(
    rng,
    setup.seats.map((s) => s.id),
  );
  const state: State = {
    rng,
    salt: randInt(rng, 2 ** 30),
    lang,
    length: setup.length === "quick" ? "quick" : "full",
    slow: chosen(OPTIONS, setup.options).time === "long" ? RULES.long : 1,
    phase: "read",
    age: 0,
    clock: 0,
    asked: 0,
    corridorFrom: null,
    deck,
    shown: [],
    question: { id: "", topic: "arts", level: 1, text: "", answers: [], order: [], right: 0 },
    room: "keys",
    rooms: [],
    visit: 0,
    trap: 0,
    symbols: [],
    players: setup.seats.map(({ id, name }) => ({
      seat: id,
      name,
      alive: true,
      score: 0,
      gained: 0,
      answer: null,
      took: 0,
      inDanger: false,
      key: null,
      recalled: [],
      lost: false,
      step: 0,
      swapped: null,
      right: 0,
      haste: 0,
      survived: 0,
      remembered: 0,
      snatched: 0,
      haunted: 0,
      lot: lots.indexOf(id),
    })),
    winner: null,
  };
  ask(state);
  return state;
}

function enter(state: State, phase: Phase, seconds: number): void {
  state.phase = phase;
  state.age = 0;
  state.clock = seconds;
}

/** Puts the next question on the TV. */
function ask(state: State): void {
  state.asked++;
  const n = questionNumber(state) - 1;
  const level = inCorridor(state) ? CORRIDOR[n % CORRIDOR.length] : plan(state).levels[n];
  const item = drawQuestion(state.deck, state.shown, level as Level);
  const words = wordsOf(item.id, state.lang) as Words;
  const order = shuffle(state.rng, [0, 1, 2, 3]);
  state.question = {
    id: item.id,
    topic: item.topic,
    level: item.level,
    text: words.text,
    answers: arrange(words, order),
    order,
    right: order.indexOf(0),
  };
  state.shown.push(item.id);
  for (const p of state.players)
    Object.assign(p, { answer: null, took: 0, gained: 0, inDanger: false, lost: false, swapped: null });
  enter(state, "read", RULES.read);
}

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  state.age += STEP;
  state.clock -= STEP;
  const over = state.clock <= 0;
  switch (state.phase) {
    case "read":
      if (!over) return;
      enter(state, "answer", answerTime(state));
      emit({ type: "answer" });
      return;
    case "answer":
      eachAction(state, inputs, (p, action) => {
        if (action.type !== "choice" || action.id !== answerId(state) || p.answer !== null) return;
        if (state.question.answers[action.value] === undefined) return;
        p.answer = action.value;
        p.took = Math.min(state.age, answerTime(state));
        emit({ type: "locked", seat: p.seat });
      });
      if (waits(state, state.players, (p) => p.answer !== null)) return;
      score(state);
      enter(state, "right", inCorridor(state) ? RULES.corridorRight : RULES.right);
      emit({ type: "right" });
      return;
    case "right":
      if (!over) return;
      if (inCorridor(state)) walk(state, emit);
      else if (state.players.some((p) => p.inDanger)) openRoom(state, emit);
      else goOn(state, emit);
      return;
    case "door":
      if (!over) return;
      if (state.room === "keys") enter(state, "keys", RULES.keys * state.slow);
      else enter(state, "look", RULES.look);
      emit({ type: state.phase });
      return;
    case "keys":
      eachAction(state, inputs, (p, action) => {
        if (action.type !== "choice" || action.id !== roomId(state) || p.key !== null) return;
        if (action.value >= RULES.keyCount) return;
        p.key = action.value;
        emit({ type: "locked", seat: p.seat });
      });
      if (!waits(state, state.players, (p) => p.key !== null)) decide(state, emit);
      return;
    case "look":
      if (!over) return;
      enter(state, "remember", RULES.remember * state.slow);
      emit({ type: "remember" });
      return;
    case "remember":
      eachAction(state, inputs, (p, action) => recall(state, p, action, emit));
      if (!waits(state, state.players, (p) => p.recalled.length === RULES.symbols)) decide(state, emit);
      return;
    case "fate":
      if (over) goOn(state, emit);
      return;
    case "corridor":
      if (!over) return;
      ask(state);
      emit({ type: "question" });
      return;
    case "walk":
      if (!over) return;
      if (state.winner !== null) {
        enter(state, "leave", RULES.leave);
        emit({ type: "leave", seat: state.winner });
      } else {
        ask(state);
        emit({ type: "question" });
      }
      return;
    case "leave":
      if (over) enter(state, "over", 0);
      return;
    case "over":
      return;
  }
}

function eachAction(state: State, inputs: readonly Input[], act: (p: Player, action: Action) => void): void {
  for (const p of state.players) for (const action of inputs[p.seat]?.actions ?? []) act(p, action);
}

/** Whether the phase goes on. It ends a moment after the last player is done, or when time is up. */
function waits(state: State, players: readonly Player[], done: (p: Player) => boolean): boolean {
  if (players.every(done)) state.clock = Math.min(state.clock, RULES.done - RULES.grace);
  return state.clock > -RULES.grace;
}

function score(state: State): void {
  const time = answerTime(state);
  for (const p of state.players) {
    if (!p.alive) p.haunted++;
    if (isRight(state, p)) {
      const left = 1 - p.took / time;
      p.gained = RULES.correct + Math.round(RULES.speed * left);
      p.score += p.gained;
      p.right++;
      p.haste += left;
    } else if (p.alive && !inCorridor(state)) p.inDanger = true;
  }
}

function openRoom(state: State, emit: Emit): void {
  // Both rooms come up equally often, in an order by lot.
  if (state.rooms.length === 0) state.rooms = shuffle(state.rng, ["keys", "memory"]);
  state.room = state.rooms.pop() as Room;
  state.visit++;
  state.trap = randInt(state.rng, RULES.keyCount);
  state.symbols = shuffle(
    state.rng,
    Array.from({ length: RULES.allSymbols }, (_, i) => i),
  ).slice(0, RULES.symbols);
  for (const p of state.players) Object.assign(p, { key: null, recalled: [], gained: 0 });
  enter(state, "door", RULES.door);
  emit({ type: "door", buzz: state.players.filter((p) => p.inDanger).map((p) => p.seat) });
}

function recall(state: State, p: Player, action: Action, emit: Emit): void {
  if (action.type !== "card" || action.id !== roomId(state)) return;
  // The button takes the last symbol back.
  if (action.card === "") {
    p.recalled.pop();
    return;
  }
  const symbol = Number(action.card);
  if (!Number.isInteger(symbol) || symbol < 0 || symbol >= RULES.allSymbols) return;
  if (p.recalled.length >= RULES.symbols || p.recalled.includes(symbol)) return;
  p.recalled.push(symbol);
  if (p.recalled.length === RULES.symbols) emit({ type: "locked", seat: p.seat });
}

/** Who leaves the danger room as a ghost. */
function decide(state: State, emit: Emit): void {
  const inside = state.players.filter((p) => p.inDanger);
  const worst = Math.min(...inside.map((p) => placed(state, p)));
  for (const p of state.players) {
    const good =
      state.room === "keys" ? p.key === state.trap : p.recalled.length > 0 && placed(state, p) === RULES.symbols;
    if (state.room === "memory") p.remembered += placed(state, p);
    if (!p.inDanger) {
      // Whoever only plays along looks for the trap, or remembers everything.
      p.gained = good ? RULES.watcher : 0;
      p.score += p.gained;
      continue;
    }
    p.lost =
      state.room === "keys"
        ? p.key === null || p.key === state.trap
        : p.recalled.length === 0 || (placed(state, p) === worst && worst < RULES.symbols);
    if (p.lost) p.alive = false;
    else p.survived++;
  }
  enter(state, "fate", RULES.fate);
  const lost = inside.filter((p) => p.lost).map((p) => p.seat);
  emit({ type: lost.length > 0 ? "death" : "saved", buzz: lost });
}

/** The next question, or the corridor once one guest is left or all questions are asked. */
function goOn(state: State, emit: Emit): void {
  if (living(state).length > 1 && state.asked < plan(state).levels.length) {
    ask(state);
    emit({ type: "question" });
    return;
  }
  state.corridorFrom = state.asked + 1;
  if (living(state).length === 0) (byScore(state.players)[0] as Player).alive = true;
  for (const p of state.players) {
    p.step = p.alive ? plan(state).start : plan(state).ghostStart;
    Object.assign(p, { swapped: null, gained: 0, inDanger: false, lost: false });
  }
  enter(state, "corridor", RULES.corridor);
  emit({ type: "corridor" });
}

const byScore = (players: readonly Player[]) => [...players].sort((a, b) => b.score - a.score || b.lot - a.lot);
/** From the one closest to the door. In a tie the one with the higher score is ahead. */
const byStep = (players: readonly Player[]) => byScore(players).sort((a, b) => b.step - a.step);

/** Everybody who was right goes one step. A ghost that passes a living guest takes that guest's life. */
function walk(state: State, emit: Emit): void {
  for (const p of state.players) if (isRight(state, p)) p.step++;
  for (;;) {
    const ghost = byStep(state.players.filter((p) => !p.alive))[0];
    const guest = byStep(living(state)).at(-1);
    if (!ghost || !guest || ghost.step <= guest.step) break;
    ghost.alive = true;
    guest.alive = false;
    ghost.swapped = guest.seat;
    guest.swapped = ghost.seat;
    ghost.snatched++;
    emit({ type: "swap", seat: ghost.seat, buzz: [ghost.seat, guest.seat] });
  }
  const first = byStep(living(state))[0] as Player;
  if (first.step >= plan(state).door || questionNumber(state) >= plan(state).most) state.winner = first.seat;
  enter(state, "walk", RULES.walk);
  emit({ type: "walk" });
}

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over") return null;
  const at = (seat: number) => playerAt(state, seat) as Player;
  const awards = giveAwards(
    state.players.map((p) => p.seat).sort((a, b) => at(a).lot - at(b).lot),
    [
      { id: "lifeSnatcher", value: (s) => at(s).snatched },
      { id: "elephantMemory", value: (s) => at(s).remembered },
      { id: "nineLives", value: (s) => at(s).survived },
      { id: "knowsTheHouse", value: (s) => at(s).right },
      { id: "fastestBell", value: (s) => at(s).haste },
      { id: "regularGhost", value: (s) => at(s).haunted },
    ],
    "goodSport",
  );
  return rank(
    state.players.map((p) => ({
      seat: p.seat,
      score: p.step,
      tiebreak: (p.alive ? 1e6 : 0) + p.score + p.lot / 100,
      award: awards.get(p.seat) as string,
    })),
  );
}
