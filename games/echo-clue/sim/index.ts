import {
  type Action,
  chosen,
  createRng,
  type Emit,
  giveAwards,
  type Input,
  isRelated,
  isRude,
  type Lang,
  type MatchSetup,
  type Outcome,
  plainText,
  type Result,
  type Rng,
  rank,
  STEP,
  sameText,
  shuffle,
  typos,
} from "@gamerr/kit";
import { nounLang, nouns } from "@gamerr/kit/nouns";
import { OPTIONS, RULES } from "./rules.ts";

export type Phase = "intro" | "clue" | "meet" | "guess" | "reveal" | "over";
/** How a word ended: found, given back, answered wrongly, or left without a single clue. */
export type Ending = "found" | "pass" | "wrong" | "silence";

export interface Word {
  id: string;
  word: string;
}

export interface Clue {
  seat: number;
  text: string;
  /** Another bat had the same idea, so nobody hears this one. */
  gone: boolean;
}

export interface Player {
  seat: number;
  name: string;
  bot: boolean;
  /** Words found as the guesser. */
  found: number;
  passed: number;
  wrong: number;
  /** Clues that reached the guesser, clues that met their twin, and clues that led to a found word. */
  heard: number;
  twins: number;
  helped: number;
  /** Right bets, as the guesser on the number of clues, and as a writer on the guess. */
  bets: number;
  lot: number;
}

export type Refusal = "oneWord" | "rude" | "close" | "again";

export interface Bet {
  seat: number;
  value: number;
}

export interface State {
  rng: Rng;
  /** Everybody writes in the same language. */
  lang: Lang;
  filter: boolean;
  clueTime: number;
  guessTime: number;
  /** Words that nobody has seen yet. The next one is the last. */
  deck: Word[];
  /** The secret. Only the phones of the writers show it before the reveal. */
  word: Word;
  /** Every word that the match has used up, and how. The last entry belongs to the word that is being revealed. */
  past: { word: string; ending: Ending; extra: boolean }[];
  total: number;
  score: number;
  /** The best score of the same people on this TV. */
  best: number | null;
  phase: Phase;
  age: number;
  clock: number;
  turn: number;
  /** Seats in the order in which they guess. */
  order: number[];
  players: Player[];
  guests: number[];
  clues: Clue[];
  refused: { seat: number; why: Refusal; tries: number }[];
  drafts: { seat: number; text: string }[];
  bets: Bet[];
  guess: string | null;
  ending: Ending | null;
  /** What everybody has used, for the TV's memory. */
  used: string[];
}

export const playerAt = (state: Readonly<State>, seat: number) => state.players.find((p) => p.seat === seat);
export const guesserOf = (state: Readonly<State>) => state.order[state.turn % state.order.length] as number;
/** Everybody who may write now. Phones without a seat come last, while there is room for their clues. */
export function writersOf(state: Readonly<State>): number[] {
  const guesser = guesserOf(state);
  const seats = state.players.map((p) => p.seat).filter((s) => s !== guesser);
  const free = RULES.maxClues - seats.length * cluesEach(state);
  return [...seats, ...state.guests.slice(0, Math.max(0, free))];
}
export const cluesEach = (state: Readonly<State>) =>
  state.players.length - 1 + state.guests.length < RULES.fewWriters ? 2 : 1;
export const cluesBy = (state: Readonly<State>, seat: number) => state.clues.filter((c) => c.seat === seat);
export const isDone = (state: Readonly<State>, seat: number) => cluesBy(state, seat).length >= cluesEach(state);
/** Words that are still to come, with the one that is being played. */
export const leftOf = (state: Readonly<State>) =>
  state.deck.length + (state.phase === "reveal" || state.phase === "over" ? 0 : 1);

export const clueId = (state: Readonly<State>, seat: number) =>
  `c${state.turn}-${cluesBy(state, seat).length}-${state.refused.find((r) => r.seat === seat)?.tries ?? 0}`;
export const guessId = (state: Readonly<State>) => `g${state.turn}`;
export const betId = (state: Readonly<State>) => `b${state.turn}${state.phase === "clue" ? "n" : "y"}`;

const BEST = "best:";
const group = (players: readonly { name: string; bot: boolean }[]) =>
  players
    .filter((p) => !p.bot)
    .map((p) => p.name)
    .sort()
    .join("+");

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const lang = nounLang(setup.lang);
  const seen = setup.seen ?? [];
  const slow = chosen(OPTIONS, setup.options).time === "double" ? 2 : 1;
  const total = RULES.words[setup.length];
  const age = new Map(seen.map((id, i) => [id, i]));
  // Words that nobody has seen come first, then the ones from the longest time ago.
  const deck = shuffle(rng, nouns(lang))
    .sort((a, b) => (age.get(a.id) ?? -1) - (age.get(b.id) ?? -1))
    .slice(0, total)
    .map(({ id, word }): Word => ({ id, word }));
  const lots = shuffle(
    rng,
    setup.seats.map((_, i) => i),
  );
  const players = setup.seats.map(
    ({ id, name, bot }, i): Player => ({
      seat: id,
      name,
      bot,
      found: 0,
      passed: 0,
      wrong: 0,
      heard: 0,
      twins: 0,
      helped: 0,
      bets: 0,
      lot: lots[i] as number,
    }),
  );
  const mark = `${BEST}${total}:${group(players)}:`;
  const scores = seen.filter((id) => id.startsWith(mark)).map((id) => Number(id.slice(mark.length)));
  return {
    rng,
    lang,
    filter: setup.filter !== false,
    clueTime: RULES.clue * slow,
    guessTime: RULES.guess * slow,
    word: deck.pop() as Word,
    deck,
    past: [],
    total,
    score: 0,
    best: scores.length > 0 ? Math.max(...scores) : null,
    phase: "intro",
    age: 0,
    clock: RULES.intro,
    turn: 0,
    // People begin, so that nobody has to watch a bot first.
    order: [...players].sort((a, b) => Number(a.bot) - Number(b.bot) || a.lot - b.lot).map((p) => p.seat),
    players,
    guests: [],
    clues: [],
    refused: [],
    drafts: [],
    bets: [],
    guess: null,
    ending: null,
    used: [],
  };
}

function enter(state: State, phase: Phase, seconds: number): void {
  state.phase = phase;
  state.age = 0;
  state.clock = seconds;
}

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  state.age += STEP;
  state.clock -= STEP;
  welcome(state, inputs);
  if (state.phase === "over") return;
  inputs.forEach((input, seat) => {
    for (const action of input.actions) act(state, seat, action, emit);
  });
  switch (state.phase) {
    case "intro":
      if (state.clock <= 0) startTurn(state, emit);
      return;
    case "clue": {
      const missing = writersOf(state).filter((s) => !isDone(state, s)).length;
      if (missing === 1) state.clock = Math.min(state.clock, RULES.lastWriter);
      if (missing === 0 || state.clock <= 0) meet(state, emit);
      return;
    }
    case "meet":
      if (state.clock > 0) return;
      if (heardClues(state).length === 0) end(state, "silence", emit);
      else {
        enter(state, "guess", state.guessTime);
        emit({ type: "listen", seat: guesserOf(state), buzz: [guesserOf(state)] });
      }
      return;
    case "guess":
      if (state.clock <= 0) lastWord(state, emit);
      return;
    case "reveal":
      if (state.clock > 0) return;
      if (state.deck.length === 0) enter(state, "over", 0);
      else {
        state.word = state.deck.pop() as Word;
        state.turn++;
        startTurn(state, emit);
      }
      return;
  }
}

function welcome(state: State, inputs: readonly Input[]): void {
  if (state.guests.some((seat) => !inputs[seat])) state.guests = state.guests.filter((seat) => inputs[seat]);
  inputs.forEach((_, seat) => {
    if (!playerAt(state, seat) && !state.guests.includes(seat)) state.guests.push(seat);
  });
}

function startTurn(state: State, emit: Emit): void {
  state.clues = [];
  state.refused = [];
  state.drafts = [];
  state.bets = [];
  state.guess = null;
  state.ending = null;
  state.used.push(state.word.id);
  enter(state, "clue", state.clueTime);
  emit({ type: "clue", buzz: writersOf(state), power: 0.5 });
}

function act(state: State, seat: number, action: Action, emit: Emit): void {
  const guesser = seat === guesserOf(state);
  if (action.type === "choice") {
    const may = state.phase === "clue" ? guesser : state.phase === "guess" && !guesser;
    if (!may || action.id !== betId(state) || state.bets.some((b) => b.seat === seat)) return;
    state.bets.push({ seat, value: action.value });
    return;
  }
  if (state.phase === "clue" && action.type === "text" && !guesser) write(state, seat, action, emit);
  if (state.phase !== "guess" || !guesser || (action.type !== "text" && action.type !== "card")) return;
  if (action.id !== guessId(state)) return;
  if (action.type === "card") end(state, "pass", emit);
  else if (action.draft) state.drafts = [{ seat, text: action.value }];
  else if (action.value.trim()) answer(state, action.value, emit);
}

function write(state: State, seat: number, action: Action & { type: "text" }, emit: Emit): void {
  if (action.id !== clueId(state, seat) || !writersOf(state).includes(seat) || isDone(state, seat)) return;
  state.drafts = state.drafts.filter((d) => d.seat !== seat);
  if (action.draft) {
    state.drafts.push({ seat, text: action.value });
    return;
  }
  const why = checkClue(state, seat, action.value);
  const before = state.refused.find((r) => r.seat === seat)?.tries ?? 0;
  state.refused = state.refused.filter((r) => r.seat !== seat);
  if (why) {
    state.refused.push({ seat, why, tries: before + 1 });
    emit({ type: "refused", seat, buzz: [seat] });
    return;
  }
  state.clues.push({ seat, text: action.value.trim(), gone: false });
  emit({ type: "written", seat });
}

/** Null for a clue that may be sent. */
export function checkClue(state: Readonly<State>, seat: number, raw: string): Refusal | null {
  const word = raw.trim();
  if (!/^[\p{L}\p{M}\p{N}'’-]+$/u.test(word) || word.length > RULES.maxClue) return "oneWord";
  if (state.filter && isRude(word)) return "rude";
  if (isRelated(word, state.word.word, state.lang)) return "close";
  return cluesBy(state, seat).some((c) => sameText(c.text, word, state.lang)) ? "again" : null;
}

export const heardClues = (state: Readonly<State>) => state.clues.filter((c) => !c.gone);

/** The clues fly out at the same time, and equal ones cancel each other. */
function meet(state: State, emit: Emit): void {
  for (const { seat, text } of state.drafts)
    if (writersOf(state).includes(seat) && !isDone(state, seat) && checkClue(state, seat, text) === null)
      state.clues.push({ seat, text: text.trim(), gone: false });
  state.drafts = [];
  for (const clue of state.clues)
    clue.gone = state.clues.some((o) => o !== clue && sameText(o.text, clue.text, state.lang));
  for (const { seat, gone } of state.clues) {
    const p = playerAt(state, seat);
    if (p) p[gone ? "twins" : "heard"]++;
  }
  const heard = heardClues(state).length;
  const guesser = playerAt(state, guesserOf(state));
  if (guesser && state.bets.some((b) => b.seat === guesser.seat && b.value === heard)) guesser.bets++;
  state.bets = [];
  enter(state, "meet", RULES.meet);
  const twins = state.clues.filter((c) => c.gone).map((c) => c.seat);
  emit({ type: "meet", power: twins.length > 0 ? 1 : 0, buzz: twins });
}

/** Whether an answer is good enough. A small typing mistake is, unless it makes another word of the list. */
export function isRight(state: Readonly<State>, raw: string): boolean {
  const { word } = state.word;
  if (sameText(raw, word, state.lang)) return true;
  const [a, b] = [plainText(raw), plainText(word)];
  if (b.length < 5 || typos(a, b) > (b.length > 8 ? 2 : 1)) return false;
  return !nouns(state.lang).some((n) => n.word !== word && plainText(n.word) === a);
}

function answer(state: State, raw: string, emit: Emit): void {
  state.guess = raw.trim().slice(0, RULES.maxGuess);
  end(state, isRight(state, raw) ? "found" : "wrong", emit);
}

/** Time is up. What was typed counts only when it is right, because nobody sent it. */
function lastWord(state: State, emit: Emit): void {
  const draft = state.drafts[0]?.text;
  if (draft && isRight(state, draft)) answer(state, draft, emit);
  else end(state, "pass", emit);
}

function end(state: State, ending: Ending, emit: Emit): void {
  const guesser = playerAt(state, guesserOf(state)) as Player;
  state.ending = ending;
  state.past.push({ word: state.word.word, ending, extra: false });
  if (ending === "found") {
    state.score++;
    guesser.found++;
    for (const { seat } of heardClues(state)) {
      const p = playerAt(state, seat);
      if (p) p.helped++;
    }
  } else if (ending === "wrong") {
    guesser.wrong++;
    const lost = state.deck.pop();
    if (lost) {
      state.used.push(lost.id);
      state.past.push({ word: lost.word, ending: "wrong", extra: true });
    } else state.score = Math.max(0, state.score - 1);
  } else guesser.passed++;
  for (const { seat, value } of state.bets) {
    const p = playerAt(state, seat);
    if (p && (value === 0) === (ending === "found")) p.bets++;
  }
  enter(state, "reveal", state.deck.length > 0 ? RULES.reveal : RULES.reveal + RULES.end);
  emit({ type: ending, text: state.word.word, buzz: state.players.map((p) => p.seat), power: 0.6 });
}

export const shown = (state: Readonly<State>): string[] => [
  ...state.used,
  ...(state.phase === "over"
    ? [`${BEST}${state.total}:${group(state.players)}:${Math.max(state.score, state.best ?? 0)}`]
    : []),
];

export const starsOf = (state: Readonly<State>) =>
  RULES.stars.filter((share) => state.score >= Math.ceil(share * state.total)).length as Outcome["stars"];

export function outcome(state: Readonly<State>): Outcome | null {
  if (state.phase !== "over") return null;
  const stars = starsOf(state);
  return { won: stars > 0, stars, id: (["dark", "glow", "bright", "blaze"] as const)[stars] };
}

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over") return null;
  const at = (seat: number) => playerAt(state, seat) as Player;
  const awards = giveAwards(
    state.players.map((p) => p.seat),
    [
      { id: "ears", value: (s) => at(s).found },
      { id: "guide", value: (s) => at(s).helped },
      { id: "twin", value: (s) => at(s).twins },
      { id: "prophet", value: (s) => at(s).bets },
      { id: "daring", value: (s) => at(s).wrong },
      { id: "careful", value: (s) => at(s).passed },
    ],
    "sleeper",
  );
  return rank(
    state.players.map((p) => ({
      seat: p.seat,
      score: p.found * 2 + p.helped,
      tiebreak: p.heard + p.lot / 100,
      award: awards.get(p.seat) as string,
    })),
  );
}
