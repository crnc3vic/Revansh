import {
  type Action,
  addStroke,
  chosen,
  cleanText,
  createRng,
  type Drawing,
  type Emit,
  emptyDrawing,
  giveAwards,
  type Input,
  inLang,
  isRude,
  type Lang,
  type MatchSetup,
  type Result,
  type Rng,
  randInt,
  rank,
  STEP,
  sameText,
  shuffle,
} from "@gamerr/kit";
import { LONG, OPTIONS, PENS, RULES } from "./rules.ts";
import { pickWords, wordLang, wordOf } from "./words.ts";

export type Phase = "draw" | "guess" | "post" | "show" | "voteDrawing" | "voteMistake" | "results" | "over";

export interface Player {
  seat: number;
  name: string;
  bot: boolean;
  score: number;
  /** Has sent the page or the guess of this step. */
  done: boolean;
  /** Typed, but not sent. */
  draft: string;
  /** The guess was not friendly. */
  refused: boolean;
  /** Places in the two ballots. */
  votes: [number | null, number | null];

  delivered: number;
  drawingVotes: number;
  mistakeVotes: number;
  hearts: number;
  heartsGiven: number;
  ink: number;
  /** Decides what is still equal after everything else. */
  lot: number;
}

/** One step of a letter: a drawing or a guess. */
export interface Entry {
  seat: number;
  page: Drawing | null;
  /** A guess. "?" when the player gave none. */
  text: string;
  /** Seats that liked it during the show. */
  hearts: number[];
}

/** A letter that goes from player to player. */
export interface Letter {
  word: string;
  /** The word as everybody reads it. */
  text: string;
  entries: Entry[];
  delivered: boolean;
}

/** One entry in a vote, by letter and place in it. */
export interface Ballot {
  letter: number;
  entry: number;
}

export interface State {
  rng: Rng;
  filter: boolean;
  /** The language of the words, because players read each other's. */
  lang: Lang;
  quick: boolean;
  /** Times are multiplied by this. */
  slow: number;
  phase: Phase;
  /** Seconds since the phase began. */
  age: number;
  /** Seconds left. Runs a little below zero, see `RULES.grace`. */
  clock: number;
  step: number;
  steps: number;
  /** In the order in which letters travel. */
  players: Player[];
  /** Letter `i` starts with player `i`. */
  letters: Letter[];
  /** The letter that is shown. */
  showing: number;
  ballots: [Ballot[], Ballot[]];
  /** A number for the moods of bots. */
  salt: number;
}

export const NOTHING = "?";

export const playerAt = (state: Readonly<State>, seat: number) => state.players.find((p) => p.seat === seat);
export const nameOf = (state: Readonly<State>, seat: number): string => playerAt(state, seat)?.name ?? "";

export const isDrawStep = (step: number): boolean => step % 2 === 0;

/** The letter that this seat holds now. */
export function letterOf(state: Readonly<State>, seat: number): Letter {
  const n = state.players.length;
  const at = state.players.findIndex((p) => p.seat === seat);
  return state.letters[(((at - state.step) % n) + n) % n] as Letter;
}

/** What the player before wrote. The first drawer reads the word itself. */
export const textBefore = (letter: Readonly<Letter>, step: number): string =>
  step === 0 ? letter.text : (letter.entries[step - 1]?.text ?? NOTHING);

export const stepId = (state: Readonly<State>) => `s${state.step}`;
export const showId = (state: Readonly<State>) => `h${state.showing}`;
export const voteId = (state: Readonly<State>) => state.phase;

export const entryAt = (state: Readonly<State>, b: Readonly<Ballot>): Entry =>
  state.letters[b.letter]?.entries[b.entry] as Entry;

/** Which vote runs: 0 for drawings, 1 for mistakes. */
export const voteNow = (state: Readonly<State>): 0 | 1 | null =>
  state.phase === "voteDrawing" ? 0 : state.phase === "voteMistake" ? 1 : null;

/** The entries of this vote that a seat may choose. Its own are missing. */
export const choicesFor = (state: Readonly<State>, vote: 0 | 1, seat: number): number[] =>
  state.ballots[vote].flatMap((b, i) => (entryAt(state, b).seat === seat ? [] : [i]));

export const votesFor = (state: Readonly<State>, vote: 0 | 1, i: number): number[] =>
  state.players.filter((p) => p.votes[vote] === i).map((p) => p.seat);

/** When each part of a letter appears in the show: the word at 0, then the entries, then the verdict. */
export function beatsOf(steps: number): number[] {
  const beats = [RULES.first];
  for (let i = 0; i < steps; i++) beats.push((beats[i] as number) + (isDrawStep(i) ? RULES.drawing : RULES.guessed));
  return beats;
}

/** How many entries of the letter are on the TV. One more than all of them means that the verdict is out. */
export const seenOf = (state: Readonly<State>): number =>
  state.phase === "show" ? beatsOf(state.steps).filter((t) => t <= state.age + 1e-6).length : 0;

/** The score that the TV has told so far. */
export function scoreOf(state: Readonly<State>, p: Readonly<Player>): number {
  if (state.phase === "draw" || state.phase === "guess" || state.phase === "post") return 0;
  if (state.phase !== "show") return p.score;
  const told = state.showing + (seenOf(state) > state.steps ? 1 : 0);
  return (
    state.letters.slice(0, told).filter((l) => l.delivered && l.entries.some((e) => e.seat === p.seat)).length *
    RULES.delivered
  );
}

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const seats = shuffle(rng, setup.seats);
  const n = seats.length;
  const quick = setup.length === "quick";
  const lang = wordLang(setup.lang);
  const words = pickWords(
    rng,
    seats.map((s) => s.bot),
    setup.seen ?? [],
  );
  const lots = shuffle(
    rng,
    seats.map((_, i) => i),
  );
  const state: State = {
    rng,
    filter: setup.filter !== false,
    lang,
    quick,
    slow: chosen(OPTIONS, setup.options).time === "long" ? LONG : 1,
    phase: "draw",
    age: 0,
    clock: 0,
    step: 0,
    // An even number, so that a letter ends with a guess.
    steps: Math.min(n - (n % 2), quick ? RULES.quickSteps : 8),
    players: seats.map(({ id, name, bot }, i) => ({
      seat: id,
      name,
      bot,
      score: 0,
      done: false,
      draft: "",
      refused: false,
      votes: [null, null],
      delivered: 0,
      drawingVotes: 0,
      mistakeVotes: 0,
      hearts: 0,
      heartsGiven: 0,
      ink: 0,
      lot: lots[i] as number,
    })),
    letters: words.map((word) => ({
      word,
      text: inLang(wordOf(word).names, lang)[0] as string,
      entries: [],
      delivered: false,
    })),
    showing: 0,
    ballots: [[], []],
    salt: randInt(rng, 2 ** 30),
  };
  startStep(state);
  return state;
}

function enter(state: State, phase: Phase, seconds: number): void {
  state.phase = phase;
  state.age = 0;
  state.clock = seconds;
}

function startStep(state: State): void {
  const drawing = isDrawStep(state.step);
  if (drawing) enter(state, "draw", state.slow * (state.quick ? RULES.quickDraw : RULES.draw));
  else enter(state, "guess", state.slow * (state.quick ? RULES.quickGuess : RULES.guess));
  for (const p of state.players) {
    Object.assign(p, { done: false, draft: "", refused: false });
    letterOf(state, p.seat).entries.push({
      seat: p.seat,
      page: drawing ? emptyDrawing() : null,
      text: NOTHING,
      hearts: [],
    });
  }
}

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  const before = state.age;
  state.age += STEP;
  state.clock -= STEP;
  switch (state.phase) {
    case "draw":
    case "guess":
      eachAction(state, inputs, (p, action) => {
        if (p.done || !("id" in action) || action.id !== stepId(state)) return;
        if (state.phase === "draw") draw(state, p, action, emit);
        else guess(state, p, action, emit);
      });
      if (stepEnds(state)) endStep(state, emit);
      return;
    case "post":
      if (state.clock > 0) return;
      state.step++;
      if (state.step < state.steps) {
        startStep(state);
        emit({ type: "arrive", buzz: state.players.map((p) => p.seat) });
      } else startShow(state, emit);
      return;
    case "show": {
      eachAction(state, inputs, (p, action) => like(state, p, action, emit));
      const seen = seenOf(state);
      if (seen > seenOf({ ...state, age: before })) {
        const letter = state.letters[state.showing] as Letter;
        const entry = letter.entries[seen - 1];
        if (entry) emit({ type: entry.page ? "drawing" : "guess", seat: entry.seat });
        else emit({ type: letter.delivered ? "delivered" : "lost" });
      }
      if (state.clock > 0) return;
      state.showing++;
      if (state.showing < state.letters.length) nextLetter(state, emit);
      else startVotes(state, emit);
      return;
    }
    case "voteDrawing":
    case "voteMistake":
      vote(state, inputs, emit);
      return;
    case "results":
      if (state.clock <= 0) enter(state, "over", 0);
      return;
    case "over":
      return;
  }
}

function eachAction(state: State, inputs: readonly Input[], act: (p: Player, action: Action) => void): void {
  for (const p of state.players) for (const action of inputs[p.seat]?.actions ?? []) act(p, action);
}

const entryNow = (state: State, p: Player): Entry => letterOf(state, p.seat).entries[state.step] as Entry;

function draw(state: State, p: Player, action: Action, emit: Emit): void {
  const page = entryNow(state, p).page as Drawing;
  if (action.type === "stroke") {
    addStroke(page, action.points, Math.min(action.color ?? 0, PENS.length - 1));
    emit({ type: "scribble", seat: p.seat });
  } else if (action.type === "card" && page.strokes.length > 0) finish(p, emit);
}

function guess(state: State, p: Player, action: Action, emit: Emit): void {
  if (action.type !== "text") return;
  if (action.draft) {
    p.draft = action.value;
    emit({ type: "scribble", seat: p.seat });
    return;
  }
  const text = readable(state, action.value);
  p.refused = text === null;
  if (text === null) {
    emit({ type: "refused", seat: p.seat, buzz: [p.seat] });
    return;
  }
  entryNow(state, p).text = text;
  finish(p, emit);
}

/** The guess as others see it, or null when they should not. */
function readable(state: Readonly<State>, raw: string): string | null {
  const text = cleanText(raw, RULES.maxLength);
  return text === "" || (state.filter && isRude(text)) ? null : text;
}

function finish(p: Player, emit: Emit): void {
  p.done = true;
  emit({ type: "done", seat: p.seat });
}

/** Shortens the clock when most people wait, and says whether the step has ended. */
function stepEnds(state: State): boolean {
  const missing = state.players.filter((p) => !p.done);
  if (missing.length === 0) return true;
  if (missing.length <= state.players.length / 4) state.clock = Math.min(state.clock, state.slow * RULES.hurry);
  return state.clock <= -RULES.grace;
}

function endStep(state: State, emit: Emit): void {
  for (const p of state.players) {
    const entry = entryNow(state, p);
    // Time ran out while they were typing.
    if (!entry.page && !p.done) entry.text = readable(state, p.draft) ?? NOTHING;
    p.ink += entry.page?.ink ?? 0;
  }
  enter(state, "post", RULES.post);
  emit({ type: "post" });
}

const isWord = (state: Readonly<State>, letter: Readonly<Letter>, text: string): boolean =>
  inLang(wordOf(letter.word).names, state.lang).some((name) => sameText(name, text, state.lang));

function startShow(state: State, emit: Emit): void {
  for (const letter of state.letters) {
    letter.delivered = isWord(state, letter, letter.entries.at(-1)?.text ?? NOTHING);
    if (!letter.delivered) continue;
    for (const { seat } of letter.entries) {
      const p = playerAt(state, seat) as Player;
      p.score += RULES.delivered;
      p.delivered++;
    }
  }
  nextLetter(state, emit);
}

function nextLetter(state: State, emit: Emit): void {
  enter(state, "show", (beatsOf(state.steps).at(-1) as number) + RULES.verdict);
  emit({ type: "letter" });
}

/** A heart, or no heart after a second tap. */
function like(state: State, p: Player, action: Action, emit: Emit): void {
  if (action.type !== "card" || action.id !== showId(state) || action.card === "") return;
  const i = Number(action.card);
  const entry = state.letters[state.showing]?.entries[i];
  if (!entry || entry.seat === p.seat || i >= seenOf(state)) return;
  if (entry.hearts.includes(p.seat)) entry.hearts = entry.hearts.filter((s) => s !== p.seat);
  else {
    entry.hearts.push(p.seat);
    emit({ type: "heart", seat: p.seat });
  }
}

/** Whether a guess is not what the drawer before had to draw. */
export function isMistake(state: Readonly<State>, letter: Readonly<Letter>, i: number): boolean {
  const { text } = letter.entries[i] as Entry;
  const asked = textBefore(letter, i - 1);
  if (text === NOTHING || sameText(text, asked, state.lang)) return false;
  return !(isWord(state, letter, asked) && isWord(state, letter, text));
}

function startVotes(state: State, emit: Emit): void {
  const all = state.letters.flatMap((letter, l) =>
    letter.entries.map((entry, e) => ({ letter: l, entry: e, of: entry })),
  );
  for (const { of } of all) {
    (playerAt(state, of.seat) as Player).hearts += of.hearts.length;
    for (const seat of of.hearts) (playerAt(state, seat) as Player).heartsGiven++;
  }
  const best = (some: typeof all): Ballot[] =>
    shuffle(state.rng, some)
      .sort((a, b) => b.of.hearts.length - a.of.hearts.length)
      .slice(0, RULES.ballot)
      .map(({ letter, entry }) => ({ letter, entry }));
  state.ballots = [
    best(all.filter(({ of }) => of.page && of.page.strokes.length > 0)),
    best(all.filter(({ of, letter, entry }) => !of.page && isMistake(state, state.letters[letter] as Letter, entry))),
  ];
  startVote(state, 0, emit);
}

/** Two entries are the least that anyone can choose from. */
function startVote(state: State, vote: 0 | 1, emit: Emit): void {
  if (state.ballots[vote].length < 2) {
    if (vote === 0) startVote(state, 1, emit);
    else showResults(state, emit);
    return;
  }
  enter(state, vote === 0 ? "voteDrawing" : "voteMistake", state.slow * RULES.vote);
  emit({ type: "vote", buzz: state.players.map((p) => p.seat) });
}

function vote(state: State, inputs: readonly Input[], emit: Emit): void {
  const now = voteNow(state) as 0 | 1;
  eachAction(state, inputs, (p, action) => {
    if (action.type !== "choice" || action.id !== voteId(state) || p.votes[now] !== null) return;
    const choice = choicesFor(state, now, p.seat)[action.value];
    if (choice === undefined) return;
    p.votes[now] = choice;
    emit({ type: "done", seat: p.seat });
  });
  const missing = state.players.filter((p) => p.votes[now] === null && choicesFor(state, now, p.seat).length > 0);
  if (missing.length === 0) state.clock = Math.min(state.clock, RULES.allVoted - RULES.grace);
  if (state.clock > -RULES.grace) return;
  if (now === 0) startVote(state, 1, emit);
  else showResults(state, emit);
}

function showResults(state: State, emit: Emit): void {
  for (const v of [0, 1] as const)
    state.ballots[v].forEach((b, i) => {
      const p = playerAt(state, entryAt(state, b).seat) as Player;
      const votes = votesFor(state, v, i).length;
      if (v === 0) p.drawingVotes += votes;
      else p.mistakeVotes += votes;
      p.score += votes * (v === 0 ? RULES.drawingVote : RULES.mistakeVote);
    });
  enter(state, "results", RULES.results);
  emit({ type: "results" });
}

/** The entry with the most votes, then hearts. Null when nobody voted. */
export function winnerOf(state: Readonly<State>, vote: 0 | 1): number | null {
  const worth = state.ballots[vote].map(
    (b, i) => votesFor(state, vote, i).length * 100 + entryAt(state, b).hearts.length,
  );
  const best = Math.max(0, ...worth);
  return best < 100 ? null : worth.indexOf(best);
}

export const shown = (state: Readonly<State>): string[] => state.letters.map((l) => l.word);

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over") return null;
  const at = (seat: number) => playerAt(state, seat) as Player;
  const awards = giveAwards(
    state.players.map((p) => p.seat).sort((a, b) => at(a).lot - at(b).lot),
    [
      { id: "bestDrawing", value: (s) => at(s).drawingVotes },
      { id: "funniestMistake", value: (s) => at(s).mistakeVotes },
      { id: "reliablePost", value: (s) => at(s).delivered },
      { id: "mostLoved", value: (s) => at(s).hearts },
      { id: "biggestFan", value: (s) => at(s).heartsGiven },
      { id: "mostInk", value: (s) => at(s).ink },
    ],
    "goodSport",
  );
  return rank(
    state.players.map((p) => ({
      seat: p.seat,
      score: p.score,
      tiebreak: p.hearts * 100 + p.lot,
      award: awards.get(p.seat) as string,
    })),
  );
}
