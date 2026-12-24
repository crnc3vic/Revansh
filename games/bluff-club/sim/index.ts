import {
  type Action,
  chosen,
  createRng,
  type Emit,
  giveAwards,
  type Input,
  isRude,
  type Lang,
  type MatchSetup,
  type Result,
  type Rng,
  rank,
  STEP,
  sameText,
  shuffle,
} from "@gamerr/kit";
import { lieTime, MARK_AT, NAME_AT } from "../timing.ts";
import { type Fact, factLang, factOf, pickFacts } from "./facts.ts";
import { OPTIONS, RULES } from "./rules.ts";
import { isTruth, tidy } from "./text.ts";

export type Phase = "intro" | "write" | "vote" | "point" | "lie" | "truth" | "scores" | "duel" | "duelEnd" | "over";
export type Refusal = "true" | "rude" | "empty";

export interface Player {
  seat: number;
  name: string;
  bot: boolean;
  score: number;
  /** Points of the payment that the TV shows now, and of the whole question. */
  gained: number;
  earned: number;

  lie: string | null;
  /** The game wrote the lie, because the player asked for one. */
  borrowed: boolean;
  /** Typed, but not sent. */
  draft: string;
  sends: number;
  refused: Refusal | null;
  /** Index into `cards`. */
  vote: number | null;
  /** The seat this player points at. */
  point: number | null;

  fooled: number;
  found: number;
  spotted: number;
  escaped: number;
  /** How often this player asked for a lie. */
  borrows: number;
  /** Decides what is still equal after everything else. */
  lot: number;
}

export interface Card {
  text: string;
  truth: boolean;
  /** Seats. Empty for the truth and for lies by the game itself. */
  authors: number[];
}

export interface State {
  rng: Rng;
  /** The language of the facts and all answers. Players read each other's lies, so a match has only one. */
  lang: Lang;
  filter: boolean;
  /** Fact ids: one for each round, then the spare ones for duels. */
  facts: string[];
  /** The fact of this round, with its gap as the phones show it. */
  question: string;
  rounds: number;
  round: number;
  phase: Phase;
  /** Seconds since the phase began. */
  age: number;
  /** Seconds left. Runs a little below zero, see `RULES.grace`. */
  clock: number;
  players: Player[];
  /** The lies of the current fact, shuffled. The first ones belong to the players, in order. */
  lies: string[];
  cards: Card[];
  /** Every time for input counts this often. */
  slow: number;
  /** Whether players point at the writer of the most believed lie before the lies are shown. */
  pointing: boolean;
  /** The believed lies in the order in which the TV shows them: the most believed one comes last. */
  order: number[];
  /** Which of them is on now. */
  turn: number;
  /** The card whose writer everybody looks for, or -1. */
  big: number;
  /** The moment of this part in which points are paid is over. */
  paid: boolean;
  duel: { count: number; tied: number[]; out: number[]; winner: number | null };
}

export const factNow = (state: Readonly<State>): Fact =>
  factOf(state.facts[state.duel.count > 0 ? state.rounds + state.duel.count - 1 : state.round] as string, state.lang);

export const times = (state: Readonly<State>): number => (state.round + 1 === state.rounds ? RULES.lastCounts : 1);

export const playerAt = (state: Readonly<State>, seat: number) => state.players.find((p) => p.seat === seat);

export const votersOf = (state: Readonly<State>, card: number): number[] =>
  state.players.filter((p) => p.vote === card).map((p) => p.seat);

/** The cards that this seat may choose. Its own lie is missing. */
export const choicesFor = (state: Readonly<State>, seat: number): number[] =>
  state.cards.flatMap((card, i) => (card.authors.includes(seat) ? [] : [i]));

/** The seats that this seat may point at. */
export const suspectsFor = (state: Readonly<State>, seat: number): number[] =>
  state.players.filter((p) => p.seat !== seat).map((p) => p.seat);

export const duelOpen = (state: Readonly<State>) => state.phase === "duel" && state.age >= RULES.duelRead;

export const hasAnswered = (state: Readonly<State>, p: Readonly<Player>): boolean => {
  if (state.phase === "write") return p.lie !== null || p.sends >= RULES.sends;
  if (state.phase === "vote") return p.vote !== null;
  if (state.phase === "point") return p.point !== null;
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
  const lang = factLang(setup.lang);
  const state: State = {
    rng,
    lang,
    filter: setup.filter !== false,
    facts: pickFacts(rng, rounds + RULES.duels, setup.seen ?? [], lang),
    question: "",
    rounds,
    round: -1,
    phase: "intro",
    age: 0,
    clock: 0,
    players: setup.seats.map(({ id, name, bot }, i) => ({
      seat: id,
      name,
      bot,
      score: 0,
      gained: 0,
      earned: 0,
      lie: null,
      borrowed: false,
      draft: "",
      sends: 0,
      refused: null,
      vote: null,
      point: null,
      fooled: 0,
      found: 0,
      spotted: 0,
      escaped: 0,
      borrows: 0,
      lot: lots[i] as number,
    })),
    lies: [],
    cards: [],
    slow: options.time === "long" ? 2 : 1,
    pointing: options.pointing === "on",
    order: [],
    turn: 0,
    big: -1,
    paid: false,
    duel: { count: 0, tied: [], out: [], winner: null },
  };
  startRound(state);
  return state;
}

function enter(state: State, phase: Phase, seconds: number): void {
  state.phase = phase;
  state.age = 0;
  state.clock = seconds;
  state.paid = false;
  for (const p of state.players) p.gained = 0;
}

function startRound(state: State): void {
  state.round++;
  enter(state, "intro", RULES.intro);
  state.cards = [];
  state.order = [];
  state.turn = 0;
  state.big = -1;
  const fact = factNow(state);
  state.question = fact.text.replace("____", "_____");
  state.lies = shuffle(state.rng, fact.lies).map((lie) => tidy(lie, fact));
  for (const p of state.players) {
    p.lie = null;
    p.borrowed = false;
    p.draft = "";
    p.sends = 0;
    p.refused = null;
    p.vote = null;
    p.point = null;
    p.earned = 0;
  }
}

/** Ids for answers. A new one for each new question, so that late answers to an old one do not count. */
export const writeId = (state: Readonly<State>, p: Readonly<Player>) => `w${state.round}-${p.sends}`;
export const voteId = (state: Readonly<State>) => `v${state.round}`;
export const pointId = (state: Readonly<State>) => `p${state.round}`;
export const duelId = (state: Readonly<State>) => `d${state.duel.count}`;

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  state.age += STEP;
  state.clock -= STEP;
  switch (state.phase) {
    case "intro":
      if (state.clock > 0) return;
      enter(state, "write", RULES.write * state.slow);
      emit({ type: "write" });
      return;
    case "write":
      eachAction(state, inputs, (p, action) => write(state, p, action, emit));
      if (over(state, RULES.allWritten, RULES.lastWriter * state.slow)) deal(state, emit);
      return;
    case "vote":
      eachAction(state, inputs, (p, action) => {
        if (action.type !== "choice" || action.id !== voteId(state) || p.vote !== null) return;
        const card = choicesFor(state, p.seat)[action.value];
        if (card === undefined) return;
        p.vote = card;
        emit({ type: "answered", seat: p.seat });
      });
      if (over(state, RULES.allDone, RULES.lastTap * state.slow)) close(state, emit);
      return;
    case "point":
      eachAction(state, inputs, (p, action) => {
        if (action.type !== "choice" || action.id !== pointId(state) || p.point !== null) return;
        const seat = suspectsFor(state, p.seat)[action.value];
        if (seat === undefined) return;
        p.point = seat;
        emit({ type: "answered", seat: p.seat });
      });
      if (over(state, RULES.allDone, RULES.lastTap * state.slow)) next(state, emit);
      return;
    case "lie":
    case "truth":
      if (!state.paid && state.age >= (state.phase === "lie" ? NAME_AT : MARK_AT)) {
        state.paid = true;
        if (state.phase === "lie") payLie(state, emit);
        else payTruth(state, emit);
      }
      if (state.clock > 0) return;
      if (state.phase === "lie") {
        state.turn++;
        next(state, emit);
      } else {
        enter(state, "scores", RULES.scores);
        emit({ type: "scores" });
      }
      return;
    case "scores":
      if (state.clock > 0) return;
      if (state.round + 1 < state.rounds) {
        startRound(state);
        emit({ type: "intro" });
      } else finish(state, emit);
      return;
    case "duel":
      duel(state, inputs, emit);
      return;
    case "duelEnd":
      if (state.clock > 0) return;
      if (state.duel.winner === null && state.duel.count < RULES.duels) startDuel(state, emit);
      else enter(state, "over", 0);
      return;
    case "over":
      return;
  }
}

function eachAction(state: State, inputs: readonly Input[], act: (p: Player, action: Action) => void): void {
  for (const p of state.players) for (const action of inputs[p.seat]?.actions ?? []) act(p, action);
}

/** Shortens the clock when others wait, and says whether the part has ended. */
function over(state: State, whenDone: number, whenLast: number): boolean {
  const missing = state.players.filter((p) => !hasAnswered(state, p));
  if (missing.length === 0) state.clock = Math.min(state.clock, whenDone - RULES.grace);
  else if (missing.length === 1 && state.players.some((p) => !p.bot && p !== missing[0]))
    state.clock = Math.min(state.clock, whenLast);
  return state.clock <= -RULES.grace;
}

function write(state: State, p: Player, action: Action, emit: Emit): void {
  if (action.id !== writeId(state, p) || p.sends >= RULES.sends) return;
  if (action.type === "card" && action.card === "") {
    borrow(state, p, emit);
    return;
  }
  if (action.type !== "text") return;
  if (action.draft) {
    p.draft = action.value;
    return;
  }
  p.sends++;
  p.draft = "";
  const lie = check(state, action.value);
  if (lie.refused) {
    p.refused = lie.refused;
    emit({ type: "refused", seat: p.seat, buzz: [p.seat] });
    if (p.sends >= RULES.sends) borrow(state, p, emit);
    return;
  }
  p.refused = null;
  p.lie = lie.text;
  p.borrowed = false;
  emit({ type: "answered", seat: p.seat });
}

/** "Lie for me": a lie from the pack that nobody else has. The last ones, because bots take the first. */
function borrow(state: State, p: Player, emit: Emit): void {
  if (p.lie !== null) return;
  const free = (lie: string) => state.players.every((o) => o.lie === null || !sameText(o.lie, lie, state.lang));
  const lie = [...state.lies].reverse().find(free);
  if (lie === undefined) return;
  p.sends++;
  p.draft = "";
  p.refused = null;
  p.lie = lie;
  p.borrowed = true;
  p.borrows++;
  emit({ type: "answered", seat: p.seat });
}

function check(state: Readonly<State>, raw: string): { text: string; refused: Refusal | null } {
  const fact = factNow(state);
  const text = tidy(raw, fact);
  if (!text) return { text, refused: "empty" };
  if (state.filter && (isRude(raw) || isRude(text))) return { text, refused: "rude" };
  return { text, refused: isTruth(text, fact) ? "true" : null };
}

/** Collects all answers, fills up with lies of the game, and shuffles. */
function deal(state: State, emit: Emit): void {
  const fact = factNow(state);
  const cards: Card[] = [{ text: tidy(fact.right, fact), truth: true, authors: [] }];
  const find = (text: string) => cards.find((c) => sameText(c.text, text, state.lang));
  for (const p of state.players) {
    if (p.lie === null) {
      // Time ran out while they were typing.
      const last = check(state, p.draft);
      if (!last.refused) p.lie = last.text;
    }
    if (p.lie === null) continue;
    const same = find(p.lie);
    if (same) same.authors.push(p.seat);
    else cards.push({ text: p.lie, truth: false, authors: [p.seat] });
  }
  const spare = state.lies.filter((lie) => !find(lie));
  while (cards.length < RULES.answers) cards.push({ text: spare.shift() as string, truth: false, authors: [] });
  state.cards = shuffle(state.rng, cards);
  enter(state, "vote", RULES.vote * state.slow);
  emit({ type: "vote" });
}

/** The votes are in: puts the believed lies in order, fewest believers first. */
function close(state: State, emit: Emit): void {
  const believed = state.cards.flatMap((c, i) => (!c.truth && votersOf(state, i).length > 0 ? [i] : []));
  state.order = shuffle(state.rng, believed).sort((a, b) => votersOf(state, a).length - votersOf(state, b).length);
  if (state.pointing) {
    // Everybody needs somebody to suspect, so a lie of the game or of all players does not count.
    const written = (i: number) => (state.cards[i]?.authors.length ?? 0) > 0;
    state.big = [...state.order].reverse().find(written) ?? -1;
  }
  if (state.big < 0) next(state, emit);
  else {
    enter(state, "point", RULES.point * state.slow);
    emit({ type: "point" });
  }
}

/** The next believed lie, or the truth after the last one. */
function next(state: State, emit: Emit): void {
  if (state.turn < state.order.length) {
    enter(state, "lie", lieTime(state));
    emit({ type: "lie" });
  } else {
    enter(state, "truth", RULES.truthShow);
    emit({ type: "truth" });
  }
}

function pay(state: Readonly<State>, p: Player, points: number): void {
  const sum = points * times(state);
  p.gained += sum;
  p.earned += sum;
  p.score += sum;
}

function payLie(state: State, emit: Emit): void {
  const index = state.order[state.turn] as number;
  const { authors } = state.cards[index] as Card;
  const believers = votersOf(state, index).length;
  for (const seat of authors) {
    const p = playerAt(state, seat) as Player;
    p.fooled += believers;
    pay(state, p, believers * (p.borrowed ? RULES.borrowed : RULES.believed));
  }
  if (index === state.big) payFingers(state, authors);
  emit({ type: "named", ...(authors[0] === undefined ? {} : { seat: authors[0], buzz: [...authors] }) });
}

function payFingers(state: State, authors: readonly number[]): void {
  for (const p of state.players) {
    if (p.point === null || authors.includes(p.seat)) continue;
    if (authors.includes(p.point)) {
      p.spotted++;
      pay(state, p, RULES.spotted);
      continue;
    }
    for (const seat of authors) {
      const author = playerAt(state, seat) as Player;
      author.escaped++;
      pay(state, author, RULES.escaped);
    }
  }
}

function payTruth(state: State, emit: Emit): void {
  const found = votersOf(
    state,
    state.cards.findIndex((c) => c.truth),
  );
  for (const seat of found) {
    const p = playerAt(state, seat) as Player;
    p.found++;
    pay(state, p, RULES.truth);
  }
  emit({ type: "marked", buzz: found });
}

function finish(state: State, emit: Emit): void {
  const top = Math.max(...state.players.map((p) => p.score));
  state.duel.tied = state.players.filter((p) => p.score === top).map((p) => p.seat);
  if (state.duel.tied.length > 1) startDuel(state, emit);
  else enter(state, "over", 0);
}

function startDuel(state: State, emit: Emit): void {
  state.duel.count++;
  state.duel.out = [];
  const fact = factNow(state);
  const lies = shuffle(state.rng, fact.lies).slice(0, 3);
  state.cards = shuffle(state.rng, [fact.right, ...lies]).map((text) => ({
    text: tidy(text, fact),
    truth: text === fact.right,
    authors: [],
  }));
  state.big = -1;
  for (const p of state.players) p.vote = null;
  enter(state, "duel", RULES.duelRead + RULES.duel * state.slow);
  emit({ type: "duel" });
}

function duel(state: State, inputs: readonly Input[], emit: Emit): void {
  const { duel } = state;
  if (duelOpen(state)) {
    const right: number[] = [];
    eachAction(state, inputs, (p, action) => {
      if (action.type !== "choice" || action.id !== duelId(state) || p.vote !== null) return;
      const card = state.cards[action.value];
      if (!card || !duel.tied.includes(p.seat)) return;
      p.vote = action.value;
      if (card.truth) right.push(p.seat);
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

export function shown(state: Readonly<State>): string[] {
  const { facts, round, rounds, duel } = state;
  return [...facts.slice(0, round + 1), ...facts.slice(rounds, rounds + duel.count)];
}

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over") return null;
  const at = (seat: number) => playerAt(state, seat) as Player;
  const awards = giveAwards(
    state.players.map((p) => p.seat),
    [
      { id: "smoothestLiar", value: (s) => at(s).fooled },
      { id: "truthHound", value: (s) => at(s).found },
      { id: "readsFaces", value: (s) => at(s).spotted },
      { id: "neverBlinked", value: (s) => at(s).escaped },
      { id: "borrowedTongue", value: (s) => at(s).borrows },
      { id: "changedTheStoryMost", value: (s) => at(s).sends },
    ],
    "tooHonestForThis",
  );
  return rank(
    state.players.map((p) => ({
      seat: p.seat,
      score: p.score,
      tiebreak: (p.seat === state.duel.winner ? 1e6 : 0) + p.fooled * 1000 + p.found * 20 + p.lot,
      award: awards.get(p.seat) as string,
    })),
  );
}
