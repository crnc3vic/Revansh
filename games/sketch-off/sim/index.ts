import {
  addStroke,
  chosen,
  createRng,
  type Drawing,
  type Emit,
  emptyDrawing,
  giveAwards,
  type Input,
  isRude,
  type Lang,
  type MatchSetup,
  mix,
  NO_INPUT,
  type Result,
  type Rng,
  rand,
  randInt,
  rank,
  STEP,
  shuffle,
} from "@gamerr/kit";
import { DOODLES, type Doodle, wordIn } from "@gamerr/kit/doodles";
import { OPTIONS, RULES } from "./rules.ts";
import { openShow, type Show, showsAfter, stepShow } from "./show.ts";
import { givesAway, isRight, plain } from "./words.ts";

/** 0 is the left page, 1 the right one. */
export type Side = 0 | 1;

export interface Page extends Drawing {
  /** Who draws here. A secret until the reveal: only the phone of this seat may know. */
  seat: number;
  /** Seats of the guessers this page convinced, in order. */
  fans: number[];
}

export interface Player {
  seat: number;
  score: number;
  /** Points from this round, for the reveal. */
  gained: number;
  /** The latest wrong guess, for the TV. `n` counts them, so that the same word twice is still news. */
  guess: { text: string; n: number } | null;
  /** Wrong guesses of this round, simplified. */
  tried: string[];
  /** Seconds into the round when this player got it, or null. */
  solvedAt: number | null;
  /** 1 for the first to get it, 2 for the second, and so on. */
  order: number;
  vote: Side | null;
  /** Guesses this player may still send at once. */
  tokens: number;
  /** Seconds left on the clock, added over all right guesses. Decides ties nobody could play off. */
  speed: number;
  solves: number;
  firsts: number;
  misses: number;
  fans: number;
}

/** The four in the middle are the parts of a show, in which everybody draws. */
export type Phase = "ready" | "draw" | "votes" | "reveal" | "call" | "paint" | "judge" | "prizes" | "done";

export interface State {
  rng: Rng;
  /** The language of the clue on the TV. */
  lang: Lang;
  /** Hides rude guesses on the TV. */
  filter: boolean;
  phase: Phase;
  /** Seconds left in this phase. */
  left: number;
  /** Seconds since drawing began in this round. */
  elapsed: number;
  drawSeconds: number;
  round: number;
  /** Rounds without the tie-break. */
  rounds: number;
  /** Rounds after which everybody draws at once. */
  showsAfter: number[];
  /** The latest show, or null. */
  show: Show | null;
  /** Two places in `DOODLES` for each show. */
  showWords: [number, number][];
  /** True in the extra round between two players who tied for first place. */
  decider: boolean;
  /** Winner of that round. */
  decided: number | null;
  /** The two artists of each round, left page first. */
  artists: [number, number][];
  /** Index into `DOODLES` for each round, and one more for a tie-break. */
  words: number[];
  /** Places in the word in the order in which letters appear. */
  letters: number[];
  /** A number for this round, for the moods of bots. */
  salt: number;
  /** Last call has begun. */
  hurry: boolean;
  players: Player[];
  pages: [Page, Page];
}

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const seats = setup.seats.map((s) => s.id);
  const n = seats.length;
  const quick = setup.length === "quick";
  // Two pens a round. These are the shortest matches in which everyone draws equally often.
  const rounds = quick ? (n % 2 === 0 ? n / 2 : n) : n <= RULES.smallGroup ? n * 2 : n;
  const breaks = showsAfter(rounds, quick ? 0 : Number(chosen(OPTIONS, setup.options).shows));
  const words = chooseWords(rng, rounds, quick, setup.seen ?? [], breaks.length * 2);
  const share = Math.floor(RULES.quickSeconds / (rounds + 1)) - RULES.readySeconds - RULES.revealSeconds;
  const state: State = {
    rng,
    lang: setup.lang ?? "en",
    filter: setup.filter !== false,
    phase: "ready",
    left: 0,
    elapsed: 0,
    drawSeconds: quick ? Math.max(RULES.quickDraw.min, Math.min(RULES.quickDraw.max, share)) : RULES.drawSeconds,
    round: 0,
    rounds,
    showsAfter: breaks,
    show: null,
    showWords: breaks.map((_, i) => words.slice(rounds + 1 + i * 2, rounds + 3 + i * 2) as [number, number]),
    decider: false,
    decided: null,
    artists: pairUp(rng, seats, rounds),
    words: words.slice(0, rounds + 1),
    letters: [],
    salt: 0,
    hurry: false,
    players: seats.map((seat) => ({
      seat,
      score: 0,
      gained: 0,
      guess: null,
      tried: [],
      solvedAt: null,
      order: 0,
      vote: null,
      tokens: RULES.guessBurst,
      speed: 0,
      solves: 0,
      firsts: 0,
      misses: 0,
      fans: 0,
    })),
    pages: [emptyPage(0), emptyPage(0)],
  };
  openRound(state);
  return state;
}

const emptyPage = (seat: number): Page => ({ ...emptyDrawing(), seat, fans: [] });

/** Everyone draws equally often, seldom twice in a row, and seldom against the same person. */
function pairUp(rng: Rng, seats: readonly number[], rounds: number): [number, number][] {
  const turns = new Map(seats.map((s) => [s, 0]));
  const met = new Map<string, number>();
  const pairs: [number, number][] = [];
  const name = (a: number, b: number) => `${Math.min(a, b)}-${Math.max(a, b)}`;
  for (let r = 0; r < rounds; r++) {
    const last: readonly number[] = pairs.at(-1) ?? [];
    let best: [number, number] | null = null;
    let cost = Number.POSITIVE_INFINITY;
    const order = shuffle(rng, seats);
    for (const [i, a] of order.entries()) {
      for (const b of order.slice(i + 1)) {
        const c =
          ((turns.get(a) as number) + (turns.get(b) as number)) * 100 +
          (Number(last.includes(a)) + Number(last.includes(b))) * 10 +
          (met.get(name(a, b)) ?? 0) * 3;
        if (c < cost) {
          cost = c;
          best = [a, b];
        }
      }
    }
    const [a, b] = best as [number, number];
    for (const s of [a, b]) turns.set(s, (turns.get(s) as number) + 1);
    met.set(name(a, b), (met.get(name(a, b)) ?? 0) + 1);
    pairs.push(rand(rng) < 0.5 ? [a, b] : [b, a]);
  }
  return pairs;
}

/**
 * From easy to hard, then one for a tie-break, then easy ones for the shows. New words first, then the ones that were
 * seen longest ago.
 */
function chooseWords(rng: Rng, rounds: number, quick: boolean, seen: readonly string[], extra: number): number[] {
  const age = new Map(seen.map((id, i) => [id, i + 1]));
  const pool = shuffle(
    rng,
    DOODLES.map((_, i) => i),
  ).sort((a, b) => (age.get(word(a).id) ?? 0) - (age.get(word(b).id) ?? 0));
  return Array.from({ length: rounds + 1 + extra }, (_, r) => {
    const progress = rounds === 1 ? 0 : r / (rounds - 1);
    const level =
      r > rounds
        ? 1
        : r === rounds
          ? 2
          : quick
            ? progress < 0.5
              ? 1
              : 2
            : progress < 0.34
              ? 1
              : progress < 0.75
                ? 2
                : 3;
    return pool.splice(
      pool.findIndex((i) => word(i).level === level),
      1,
    )[0] as number;
  });
}

const word = (i: number) => DOODLES[i] as Doodle;

/** The word of this round. Only for artists' phones, for the referee, and for everyone after the reveal. */
export const secret = (state: Readonly<State>): Doodle => word(state.words[state.round] as number);

export const isFinal = (state: Readonly<State>): boolean => !state.decider && state.round === state.rounds - 1;

export const sideOf = (state: Readonly<State>, seat: number): Side | null =>
  state.pages[0].seat === seat ? 0 : state.pages[1].seat === seat ? 1 : null;

export const guessers = (state: Readonly<State>): Player[] =>
  state.players.filter((p) => sideOf(state, p.seat) === null);

/** What everyone may know about the word: its length, spaces, and the letters shown so far as null or a letter. */
export function clue(state: Readonly<State>): (string | null)[] {
  const text = wordIn(secret(state), state.lang);
  const open = new Set(state.letters.slice(0, openLetters(state)));
  return [...text].map((c, i) => (c === " " || open.has(i) ? c : null));
}

function openLetters(state: Readonly<State>): number {
  const size = state.letters.length;
  return RULES.letters.filter((l) => size >= l.from && state.elapsed >= l.after * state.drawSeconds).length;
}

/** Points for each guesser a page convinces, without the bonus of the final round. */
export const credit = (state: Readonly<State>): number => RULES.credit[state.players.length] ?? 2;

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  if (state.phase === "done") return;
  state.left -= STEP;
  switch (state.phase) {
    case "ready":
      if (state.left > 0) return;
      state.phase = "draw";
      state.left = state.drawSeconds;
      emit({ type: "draw", power: 0.7, buzz: state.players.map((p) => p.seat) });
      return;
    case "draw": {
      const before = openLetters(state);
      state.elapsed += STEP;
      if (openLetters(state) > before) emit({ type: "letter" });
      for (const page of state.pages) pen(page, inputs[page.seat] ?? NO_INPUT, state.round, emit);
      guess(state, inputs, emit);
      votes(state, inputs, emit);
      const open = guessers(state);
      const pending = open.some((p) => p.solvedAt !== null && p.vote === null);
      if (open.every((p) => p.vote !== null)) reveal(state, emit);
      else if (state.left <= 0 && !pending) reveal(state, emit);
      else if (state.left <= 0 || open.every((p) => p.solvedAt !== null)) {
        state.phase = "votes";
        state.left = RULES.voteSeconds;
        emit({ type: "pens" });
      }
      return;
    }
    case "votes":
      votes(state, inputs, emit);
      if (state.left <= 0 || guessers(state).every((p) => p.solvedAt === null || p.vote !== null)) reveal(state, emit);
      return;
    case "reveal":
      if (state.left <= 0) next(state, emit);
      return;
    default:
      if (!stepShow(state, inputs, emit)) return;
      state.round++;
      openRound(state);
      emit({ type: "round" });
  }
}

function openRound(state: State): void {
  const [left, right] = state.artists[state.round] as [number, number];
  state.pages = [emptyPage(left), emptyPage(right)];
  state.phase = "ready";
  state.left = RULES.readySeconds;
  state.elapsed = 0;
  state.hurry = false;
  state.salt = randInt(state.rng, 2 ** 30);
  const places = [...wordIn(secret(state), state.lang)].flatMap((c, i) => (c === " " ? [] : [i]));
  // The first letter helps most, so it never comes first.
  const [first, ...others] = places as [number, ...number[]];
  const order = shuffle(state.rng, others);
  state.letters = [...order.slice(0, 1), ...shuffle(state.rng, [first, ...order.slice(1)])];
  for (const p of state.players) {
    Object.assign(p, { gained: 0, guess: null, tried: [], solvedAt: null, order: 0, vote: null });
    p.tokens = RULES.guessBurst;
  }
}

export const drawId = (state: Readonly<State>) => `draw${state.round}`;
export const guessId = (state: Readonly<State>) => `guess${state.round}`;
export const voteId = (state: Readonly<State>) => `vote${state.round}`;

function pen(page: Page, input: Input, round: number, emit: Emit): void {
  for (const action of input.actions) {
    if (action.type !== "stroke" || action.id !== `draw${round}`) continue;
    if (addStroke(page, action.points) && action.points.length === 0) emit({ type: "clear" });
  }
}

function guess(state: State, inputs: readonly Input[], emit: Emit): void {
  const winners: Player[] = [];
  for (const p of guessers(state)) {
    p.tokens = Math.min(RULES.guessBurst, p.tokens + RULES.guessesPerSecond * STEP);
    if (p.solvedAt !== null) continue;
    for (const action of (inputs[p.seat] ?? NO_INPUT).actions) {
      if (action.type !== "text" || action.draft || action.id !== guessId(state) || p.tokens < 1) continue;
      p.tokens--;
      const text = [...action.value].slice(0, RULES.maxGuessLength).join("");
      if (isRight(text, secret(state))) {
        winners.push(p);
        break;
      }
      p.misses++;
      p.tried.push(plain(text));
      if (p.tried.length > 40) p.tried.shift();
      // A long list may hide the answer. Nobody else should get it from there.
      const hide = (state.filter && isRude(text)) || givesAway(text, secret(state));
      p.guess = { text: hide ? "•••" : text, n: (p.guess?.n ?? 0) + 1 };
      emit({ type: "wrong", seat: p.seat });
    }
  }
  if (winners.length === 0) return;
  // Two right answers in the same step share the better place.
  const order = state.players.filter((p) => p.solvedAt !== null).length + 1;
  for (const p of winners) {
    p.solvedAt = state.elapsed;
    p.order = order;
    p.guess = null;
    emit({ type: "solved", seat: p.seat, power: order === 1 ? 1 : 0.5, buzz: [p.seat] });
  }
  if (order > 1) return;
  state.hurry = true;
  if (state.left > RULES.lastCallSeconds) state.left = RULES.lastCallSeconds;
  emit({ type: "hurry" });
}

function votes(state: State, inputs: readonly Input[], emit: Emit): void {
  for (const p of guessers(state)) {
    if (p.solvedAt === null || p.vote !== null) continue;
    for (const action of (inputs[p.seat] ?? NO_INPUT).actions) {
      if (action.type !== "choice" || action.id !== voteId(state) || action.value > 1 || p.vote !== null) continue;
      p.vote = action.value as Side;
      state.pages[p.vote].fans.push(p.seat);
      emit({ type: "vote", seat: p.seat });
    }
  }
}

function reveal(state: State, emit: Emit): void {
  state.phase = "reveal";
  state.left = RULES.revealSeconds;
  const [a, b] = state.pages;
  if (state.decider) {
    if (a.fans.length !== b.fans.length) state.decided = a.fans.length > b.fans.length ? a.seat : b.seat;
    else {
      // Whoever convinced someone first.
      const first = guessers(state)
        .filter((p) => p.vote !== null)
        .sort((p, q) => (p.solvedAt as number) - (q.solvedAt as number));
      const [one, two] = first;
      if (one && one.solvedAt !== two?.solvedAt) state.decided = state.pages[one.vote as Side].seat;
    }
  } else {
    const factor = isFinal(state) ? RULES.finalRound : 1;
    for (const p of state.players) {
      const side = sideOf(state, p.seat);
      if (side !== null) {
        p.fans += state.pages[side].fans.length;
        p.gained = state.pages[side].fans.length * credit(state) * factor;
      } else if (p.solvedAt !== null) {
        p.gained = (RULES.guess + (RULES.early[p.order - 1] ?? 0)) * factor;
        p.speed += state.drawSeconds - p.solvedAt;
        p.solves++;
        if (p.order === 1) p.firsts++;
      }
      p.score += p.gained;
    }
  }
  emit({ type: "reveal", power: Math.min(1, (a.fans.length + b.fans.length) / 3) });
}

function next(state: State, emit: Emit): void {
  if (state.decider) {
    state.phase = "done";
    return;
  }
  const show = state.showsAfter.indexOf(state.round + 1);
  if (show >= 0) {
    openShow(state, state.showWords[show] as [number, number]);
    emit({ type: "round" });
    return;
  }
  if (state.round + 1 < state.rounds) {
    state.round++;
    openRound(state);
    emit({ type: "round" });
    return;
  }
  const best = Math.max(...state.players.map((p) => p.score));
  // Shuffled first, so that no seat gains when even the speed is equal.
  const tied = shuffle(
    state.rng,
    state.players.filter((p) => p.score === best),
  ).sort((p, q) => q.speed - p.speed);
  if (tied.length < 2) {
    state.phase = "done";
    return;
  }
  // The two quickest of those who tied draw one more.
  const pair = shuffle(
    state.rng,
    tied.slice(0, 2).map((p) => p.seat),
  );
  state.artists.push(pair as [number, number]);
  state.round++;
  state.decider = true;
  openRound(state);
  emit({ type: "round" });
}

/** Ids of the words that people have seen in this match. */
export const shown = (state: Readonly<State>): string[] =>
  [
    ...state.words.slice(0, state.round + (state.phase === "ready" ? 0 : 1)),
    ...state.showWords.slice(0, state.show?.n ?? 0).flat(),
  ].map((i) => word(i).id);

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "done") return null;
  const of = (seat: number) => state.players.find((p) => p.seat === seat) as Player;
  const awards = giveAwards(
    state.players.map((p) => p.seat),
    [
      { id: "sharpestEye", value: (s) => of(s).firsts },
      { id: "crowdFavourite", value: (s) => of(s).fans },
      { id: "boldestGuesser", value: (s) => of(s).misses },
      { id: "fineArtExpert", value: (s) => of(s).solves },
      { id: "fastestThinker", value: (s) => of(s).speed },
    ],
    "misunderstoodGenius",
  );
  // Those who drew the tie-break stay ahead of anyone else with the same score.
  const last = state.decider ? (state.artists.at(-1) as number[]) : [];
  return rank(
    state.players.map((p) => ({
      seat: p.seat,
      score: p.score,
      tiebreak:
        p.speed +
        mix(state.salt, p.seat) * 1e-6 +
        (last.includes(p.seat) ? 1e6 : 0) +
        (state.decided === p.seat ? 1e6 : 0),
      award: awards.get(p.seat) as string,
    })),
  );
}
