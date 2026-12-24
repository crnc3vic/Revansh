import {
  chosen,
  colorName,
  createRng,
  type Emit,
  giveAwards,
  type Input,
  type Lang,
  type MatchSetup,
  NO_INPUT,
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
  ITEMS,
  type Item,
  type Level,
  TOPIC_IDS,
  type Topic,
  type Words,
  wordsOf,
} from "@gamerr/kit/questions";
import { BEATS, FULL, OPTIONS, QUICK, type Round, RULES } from "./rules.ts";

/** `call` holds a seat, or one of these. */
export const UNDECIDED = -2;
export const NOBODY = -1;

export type Phase = "title" | "pick" | "read" | "answer" | "call" | "reveal" | "end" | "over";

export interface Question {
  id: string;
  /** The question and its options in the language of the TV. `optionsIn` has them for a phone. */
  text: string;
  topic: Topic;
  level: Level;
  options: string[];
  /** Which answer stands at each place: 0 is the right one, 1 to 3 are the wrong ones as in the pack. */
  order: number[];
  /** Index of the right option. Only the simulation and the reveal may look at it. */
  right: number;
}

export interface Player {
  seat: number;
  name: string;
  score: number;
  /** Index of the chosen option, or null. */
  answer: number | null;
  answeredAt: number;
  call: number;
  calledAt: number;
  /** What the last question brought: for the answer, for the own call, and from the calls of others. */
  won: { answer: number; call: number; doubts: number };
  /** Adds up over the match, for awards and for the judgement of bots. */
  right: number;
  wrong: number;
  goodCalls: number;
  badCalls: number;
  doubtedWrongly: number;
  trusted: number;
  thinking: number;
}

export interface State {
  seed: number;
  rng: Rng;
  quick: boolean;
  /** The language of the questions on the TV. */
  lang: Lang;
  deck: Deck;
  shown: string[];
  phase: Phase;
  /** Seconds since the phase began. */
  t: number;
  round: number;
  /** Number of the question in its round, from 0. */
  index: number;
  /** Counts all questions of the match, so that every one has its own id for the phones. */
  asked: number;
  topic: Topic | null;
  /** The only topic of this match, when the host chose one. Nobody picks topics then. */
  only: Topic | null;
  offer: Topic[];
  /** Topics that were already picked in this match. */
  played: Topic[];
  picker: number;
  question: Question | null;
  /** Length of the time for answers, which ends early when everybody has one. */
  closedAt: number;
  /** Seats that play off a tie. Empty in normal play. */
  duel: number[];
  duels: number;
  winner: number | null;
  players: Player[];
}

export const rounds = (state: Readonly<State>): Round[] => (state.quick ? QUICK : FULL);
export const roundOf = (state: Readonly<State>): Round => rounds(state)[state.round] as Round;
export const playerOf = (state: Readonly<State>, seat: number) => state.players.find((p) => p.seat === seat);
/** Two players with the same name also get their colour. */
export function nameOf(state: Readonly<State>, seat: number, lang: Lang): string {
  const name = playerOf(state, seat)?.name ?? "";
  const twin = state.players.some((p) => p.seat !== seat && p.name === name);
  return twin ? `${name} (${colorName(seat, lang)})` : name;
}

/** The options in this language, in the order of the TV. Without a translation they stay as on the TV. */
export function optionsIn(state: Readonly<State>, lang: Lang): string[] {
  const { id, options, order } = state.question as Question;
  const words = lang === state.lang ? undefined : wordsOf(id, lang);
  return words ? arrange(words, order) : options;
}

export const inDuel = (state: Readonly<State>) => state.duel.length > 0;
export const isRight = (state: Readonly<State>, p: Readonly<Player>) =>
  p.answer !== null && p.answer === state.question?.right;

/** What the question on the board is worth. */
export function stakes(state: Readonly<State>) {
  const { worth } = roundOf(state);
  const level = state.question?.level ?? 1;
  return { right: RULES.right[level] * worth, good: RULES.goodCall[level] * worth, bad: RULES.badCall * worth };
}

/** The players that a seat can point at now. */
export const targets = (state: Readonly<State>, seat: number): number[] =>
  inDuel(state) ? state.duel : state.players.map((p) => p.seat).filter((s) => s !== seat);

/** In a duel the tied players only answer, and the others only back a favourite. */
export const mayAnswer = (state: Readonly<State>, seat: number) => !inDuel(state) || state.duel.includes(seat);
export const mayCall = (state: Readonly<State>, seat: number) => !inDuel(state) || !state.duel.includes(seat);

/** Seconds until answers or calls close, and how long that phase lasts. Null when no clock runs. */
export function clock(state: Readonly<State>): { left: number; of: number } | null {
  if (state.phase !== "answer" && state.phase !== "call") return null;
  const of = state.phase === "call" ? RULES.call : inDuel(state) ? RULES.duelAnswer : RULES.answer;
  return { left: of - state.t, of };
}

/** When things happen in the reveal. Without calls it is shorter. */
export function beats(state: Readonly<State>): { right: number; calls: number; points: number; end: number } {
  const called = !inDuel(state) && state.players.some((p) => p.call >= 0);
  const points = called ? BEATS.pointsAfterCalls : BEATS.calls;
  return { right: BEATS.right, calls: called ? BEATS.calls : points, points, end: points + BEATS.rest };
}

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const lang = askedIn(setup.lang);
  const { topic } = chosen(OPTIONS, setup.options);
  const state: State = {
    seed: setup.seed,
    rng,
    quick: setup.length === "quick",
    lang,
    deck: dealQuestions(rng, lang, setup.seen),
    shown: [],
    phase: "title",
    t: 0,
    round: 0,
    index: 0,
    asked: 0,
    topic: null,
    only: topic === "mixed" ? null : topic,
    offer: [],
    played: [],
    picker: -1,
    question: null,
    closedAt: 0,
    duel: [],
    duels: 0,
    winner: null,
    players: setup.seats.map(({ id, name }) => ({
      seat: id,
      name,
      score: RULES.start,
      answer: null,
      answeredAt: 0,
      call: UNDECIDED,
      calledAt: 0,
      won: { answer: 0, call: 0, doubts: 0 },
      right: 0,
      wrong: 0,
      goodCalls: 0,
      badCalls: 0,
      doubtedWrongly: 0,
      trusted: 0,
      thinking: 0,
    })),
  };
  return state;
}

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  if (state.phase === "over") return;
  const before = state.t;
  state.t += STEP;
  const passes = (moment: number) => before < moment && state.t >= moment;
  switch (state.phase) {
    case "title":
      if (state.t >= RULES.title) ask(state, emit);
      return;
    case "pick":
      choose(state, inputs, emit);
      return;
    case "read":
      if (state.t >= RULES.read) enter(state, "answer", emit);
      return;
    case "answer":
    case "call":
      listen(state, inputs, emit);
      return;
    case "reveal": {
      const at = beats(state);
      if (passes(at.right)) emit({ type: "right" });
      if (at.calls < at.points && passes(at.calls)) emit({ type: "calls" });
      if (passes(at.points)) emit({ type: "points" });
      if (state.t >= at.end) next(state, emit);
      return;
    }
    case "end":
      if (state.t >= RULES.end) state.phase = "over";
      return;
  }
}

function enter(state: State, phase: Phase, emit: Emit): void {
  state.phase = phase;
  state.t = 0;
  emit({ type: phase });
}

/** The player in last place picks one of three topics. Equal players draw lots. */
function choose(state: State, inputs: readonly Input[], emit: Emit): void {
  if (state.topic === null) {
    for (const action of inputs[state.picker]?.actions ?? []) {
      if (action.type === "choice" && action.id === pickId(state)) state.topic ??= state.offer[action.value] ?? null;
    }
    if (state.topic === null && state.t >= RULES.pick) {
      state.topic = state.offer[randInt(state.rng, state.offer.length)] as Topic;
    }
    if (state.topic !== null) {
      state.t = 0;
      state.played.push(state.topic);
      emit({ type: "picked", seat: state.picker });
    }
  } else if (state.t >= RULES.picked) enter(state, "title", emit);
}

export const pickId = (state: Readonly<State>) => `pick-${state.round}`;
export const answerId = (state: Readonly<State>) => `answer-${state.asked}`;
export const callId = (state: Readonly<State>) => `call-${state.asked}`;

/** Puts the next question on the board. */
function ask(state: State, emit: Emit): void {
  const level = inDuel(state) ? 2 : (roundOf(state).levels[state.index] as Level);
  const item = drawQuestion(state.deck, state.shown, level, state.only ?? state.topic);
  const words = wordsOf(item.id, state.lang) as Words;
  const order = shuffle(state.rng, [0, 1, 2, 3]);
  state.question = {
    id: item.id,
    text: words.text,
    topic: item.topic,
    level: item.level,
    options: arrange(words, order),
    order,
    right: order.indexOf(0),
  };
  state.shown.push(item.id);
  state.asked++;
  for (const p of state.players) {
    p.answer = null;
    p.answeredAt = 0;
    p.call = UNDECIDED;
    p.calledAt = 0;
    p.won = { answer: 0, call: 0, doubts: 0 };
  }
  enter(state, "read", emit);
}

/** Takes answers and calls. Everyone acts on their own, so the order of seats does not matter. */
function listen(state: State, inputs: readonly Input[], emit: Emit): void {
  const question = state.question as Question;
  const open = state.phase === "answer";
  for (const p of state.players) {
    for (const action of (inputs[p.seat] ?? NO_INPUT).actions) {
      if (action.type !== "choice") continue;
      if (action.id === answerId(state) && open && p.answer === null && mayAnswer(state, p.seat)) {
        if (question.options[action.value] === undefined) continue;
        p.answer = action.value;
        p.answeredAt = state.t;
        emit({ type: "locked", seat: p.seat });
      } else if (action.id === callId(state) && p.call === UNDECIDED && mayCall(state, p.seat) && !settling(state, p)) {
        const target = action.value === 0 ? NOBODY : targets(state, p.seat)[action.value - 1];
        if (target === undefined) continue;
        p.call = target;
        p.calledAt = state.t;
        emit({ type: "called", seat: p.seat });
      }
    }
  }
  const answered = state.players.every((p) => p.answer !== null || !mayAnswer(state, p.seat));
  const called = state.players.every((p) => p.call !== UNDECIDED || !mayCall(state, p.seat));
  if (inDuel(state)) {
    const won = state.players.some((p) => isRight(state, p));
    if (won || answered || state.t >= RULES.duelAnswer) settleDuel(state, emit);
  } else if (open) {
    if (answered && called) settle(state, emit);
    else if (answered || state.t >= RULES.answer) {
      state.closedAt = state.t;
      enter(state, "call", emit);
    }
  } else if (called || state.t >= RULES.call) settle(state, emit);
}

/**
 * True for a moment after an answer, or after the time for answers ran out. The phone keeps its buttons
 * locked until then, so that a second tap does not land on a call.
 */
export function settling(state: Readonly<State>, p: Readonly<Player>): boolean {
  if (inDuel(state)) return false;
  if (state.phase === "answer") return p.answer === null || state.t - p.answeredAt < RULES.settle;
  return state.closedAt + state.t - (p.answer === null ? state.closedAt : p.answeredAt) < RULES.settle;
}

/** Works out all points of a question from the scores before it. */
function settle(state: State, emit: Emit): void {
  const { right, good, bad } = stakes(state);
  for (const p of state.players) {
    const mine = isRight(state, p);
    if (mine) {
      p.won.answer = right;
      p.right++;
    } else p.wrong++;
    p.thinking += p.answer === null ? RULES.answer : p.answeredAt;
    if (p.call < 0) {
      p.trusted++;
      continue;
    }
    const target = playerOf(state, p.call) as Player;
    if (isRight(state, target)) {
      const paid = Math.min(bad, p.score);
      p.won.call = -paid;
      target.won.doubts += paid;
      target.doubtedWrongly++;
      p.badCalls++;
    } else {
      p.won.call = good;
      p.goodCalls++;
    }
  }
  for (const p of state.players) p.score += p.won.answer + p.won.call + p.won.doubts;
  enter(state, "reveal", emit);
}

function settleDuel(state: State, emit: Emit): void {
  const right = state.players.filter((p) => isRight(state, p));
  // Two right answers in the same step are equally fast, so they draw lots.
  if (right.length > 0) state.winner = (right[randInt(state.rng, right.length)] as Player).seat;
  enter(state, "reveal", emit);
}

export const total = (p: Readonly<Player>) => p.won.answer + p.won.call + p.won.doubts;

export function leaders(state: Readonly<State>): number[] {
  const best = Math.max(...state.players.map((p) => p.score));
  return state.players.filter((p) => p.score === best).map((p) => p.seat);
}

function next(state: State, emit: Emit): void {
  state.index++;
  if (!inDuel(state) && state.index < roundOf(state).levels.length) {
    ask(state, emit);
    return;
  }
  if (!inDuel(state) && state.round + 1 < rounds(state).length) {
    state.round++;
    state.index = 0;
    state.topic = null;
    if (roundOf(state).choice && state.only === null) offer(state, emit);
    else enter(state, "title", emit);
    return;
  }
  const best = leaders(state);
  if (best.length === 1) state.winner = best[0] as number;
  else if (state.winner === null) {
    if (state.duels < RULES.duelsAtMost) {
      state.duel = best;
      state.topic = null;
      state.duels++;
      if (state.duels === 1) enter(state, "title", emit);
      else ask(state, emit);
      return;
    }
    state.winner = best[randInt(state.rng, best.length)] as number;
  }
  state.phase = "end";
  state.t = 0;
  emit({ type: "end", seat: state.winner, power: 1, buzz: [state.winner] });
}

function offer(state: State, emit: Emit): void {
  const open = TOPIC_IDS.filter((topic) => state.deck.places.some((i) => (ITEMS[i] as Item).topic === topic));
  const fresh = open.filter((topic) => !state.played.includes(topic));
  state.offer = shuffle(state.rng, fresh.length > 0 ? fresh : open).slice(0, 3);
  const worst = Math.min(...state.players.map((p) => p.score));
  const last = state.players.filter((p) => p.score === worst);
  state.picker = (last[randInt(state.rng, last.length)] as Player).seat;
  enter(state, "pick", emit);
}

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over") return null;
  const of = (seat: number) => playerOf(state, seat) as Player;
  const awards = giveAwards(
    state.players.map((p) => p.seat),
    [
      { id: "walkingLibrary", value: (s) => of(s).right },
      { id: "mindReader", value: (s) => of(s).goodCalls },
      { id: "mostUnderestimated", value: (s) => of(s).doubtedWrongly },
      { id: "suspiciousMind", value: (s) => of(s).badCalls },
      { id: "trustingSoul", value: (s) => of(s).trusted },
      { id: "bravestGuesser", value: (s) => of(s).wrong },
      { id: "deepThinker", value: (s) => of(s).thinking },
      { id: "fastestThumb", value: (s) => 1 / (1 + of(s).thinking) },
    ],
    "goodSport",
  );
  return rank(
    state.players.map((p) => ({
      seat: p.seat,
      score: p.score,
      tiebreak: p.seat === state.winner ? 1000 : p.right,
      award: awards.get(p.seat) as string,
    })),
  );
}
