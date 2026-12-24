import {
  type Action,
  addStroke,
  chosen,
  cleanText,
  continuesLine,
  createRng,
  type Drawing,
  type Emit,
  emptyDrawing,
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
import { OPTIONS, RULES } from "./rules.ts";
import { isWord, pickWords } from "./words.ts";

export type Phase = "secret" | "draw" | "talk" | "vote" | "count" | "guess" | "reveal" | "over";

export interface Player {
  seat: number;
  name: string;
  bot: boolean;
  score: number;
  /** Points of this round. */
  gained: number;
  /** The seat that this player suspects now. It becomes the vote when time runs out. */
  suspect: number | null;
  /** Seconds since the suspicion began. */
  sure: number;
  /** Wants to vote. */
  ready: boolean;
  vote: number | null;

  /** Right votes, and the seconds for which this player had been sure of them. */
  right: number;
  sharp: number;
  /** Rounds as the outsider without being caught. */
  escaped: number;
  /** Votes against this player as an honest member of the flock. */
  wronged: number;
  ink: number;
  lot: number;
}

export interface State {
  rng: Rng;
  filter: boolean;
  /** The language of the TV. Bots guess in it. */
  lang: Lang;
  /** Times are multiplied by this. */
  slow: number;
  phase: Phase;
  /** Seconds since the phase or the turn began. */
  age: number;
  /** Seconds left. Runs a little below zero, see `RULES.grace`. */
  clock: number;
  round: number;
  words: string[];
  outsiders: number[];
  /** Seats in the order of drawing, for one lap. */
  order: number[];
  laps: number;
  /** Seconds to talk. */
  talk: number;
  turn: number;
  /** The line of this turn is finished, and everybody looks at it. */
  resting: boolean;
  players: Player[];
  /** The shared picture. The colour of a line is the seat that drew it. */
  page: Drawing;
  /** Lines on the page when this turn began. */
  before: number;
  draft: string;
  refused: boolean;
  /** What the outsider thinks the word is. */
  guess: string | null;
  caught: boolean;
  guessed: boolean;
  salt: number;
}

export const rounds = (state: Readonly<State>): number => state.words.length;
export const outsider = (state: Readonly<State>): number => state.outsiders[state.round] as number;
export const word = (state: Readonly<State>): string => state.words[state.round] as string;
export const turns = (state: Readonly<State>): number => state.order.length * state.laps;
export const drawer = (state: Readonly<State>): number | null =>
  state.phase === "draw" ? (state.order[state.turn % state.order.length] as number) : null;
export const nextDrawer = (state: Readonly<State>): number | null =>
  state.phase === "draw" && state.turn + 1 < turns(state)
    ? (state.order[(state.turn + 1) % state.order.length] as number)
    : null;

export const lapOf = (state: Readonly<State>): number => Math.floor(state.turn / state.order.length) + 1;

/** The votes that the TV has shown so far, in the order of the seats. */
export function seenVotes(state: Readonly<State>): { from: number; to: number }[] {
  const all = state.players.flatMap((p) => (p.vote === null ? [] : [{ from: p.seat, to: p.vote }]));
  return all.slice(0, Math.max(0, Math.floor((state.age - 0.4) / RULES.showVote) + 1));
}

export const playerAt = (state: Readonly<State>, seat: number) => state.players.find((p) => p.seat === seat);
export const nameOf = (state: Readonly<State>, seat: number): string => playerAt(state, seat)?.name ?? "";
export const others = (state: Readonly<State>, seat: number): Player[] => state.players.filter((p) => p.seat !== seat);
export const votesAgainst = (state: Readonly<State>, seat: number): number[] =>
  state.players.filter((p) => p.vote === seat).map((p) => p.seat);

export const lineId = (state: Readonly<State>) => `l${state.round}-${state.turn}`;
export const suspectId = (state: Readonly<State>) => `s${state.round}`;
export const voteId = (state: Readonly<State>) => `v${state.round}`;
export const guessId = (state: Readonly<State>) => `g${state.round}`;

/** The one with more votes than anybody else, or null in a tie. */
export function accused(state: Readonly<State>): number | null {
  const counts = state.players.map((p) => votesAgainst(state, p.seat).length);
  const most = Math.max(...counts);
  return most > 0 && counts.filter((c) => c === most).length === 1
    ? (state.players[counts.indexOf(most)]?.seat ?? null)
    : null;
}

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const picked = chosen(OPTIONS, setup.options);
  const quick = setup.length === "quick";
  const count = quick ? RULES.quickRounds : Number(picked.rounds);
  const seats = setup.seats.map((s) => s.id);
  // Everybody is the outsider once before anybody is it twice.
  const outsiders: number[] = [];
  while (outsiders.length < count) outsiders.push(...shuffle(rng, seats));
  const lots = shuffle(rng, seats);
  const state: State = {
    rng,
    filter: setup.filter !== false,
    lang: setup.lang ?? "en",
    slow: picked.time === "long" ? RULES.long : 1,
    phase: "secret",
    age: 0,
    clock: 0,
    round: -1,
    // A bot in the flock has to know how to draw the word.
    words: pickWords(
      rng,
      count,
      setup.seen ?? [],
      setup.seats.some((s) => s.bot),
    ),
    outsiders: outsiders.slice(0, count),
    order: [],
    laps: seats.length > (quick ? RULES.quickLapsUpTo : RULES.lapsUpTo) ? 1 : RULES.laps,
    talk: quick ? RULES.quickTalk : RULES.talk,
    turn: 0,
    resting: false,
    players: setup.seats.map(({ id, name, bot }) => ({
      seat: id,
      name,
      bot,
      score: 0,
      gained: 0,
      suspect: null,
      sure: 0,
      ready: false,
      vote: null,
      right: 0,
      sharp: 0,
      escaped: 0,
      wronged: 0,
      ink: 0,
      lot: lots.indexOf(id),
    })),
    page: emptyDrawing(),
    before: 0,
    draft: "",
    refused: false,
    guess: null,
    caught: false,
    guessed: false,
    salt: 0,
  };
  startRound(state);
  return state;
}

function enter(state: State, phase: Phase, seconds: number): void {
  state.phase = phase;
  state.age = 0;
  state.clock = seconds;
}

function startRound(state: State): void {
  state.round++;
  state.order = shuffle(
    state.rng,
    state.players.map((p) => p.seat),
  );
  Object.assign(state, {
    page: emptyDrawing(),
    before: 0,
    turn: 0,
    resting: false,
    draft: "",
    refused: false,
    guess: null,
    caught: false,
    guessed: false,
    salt: randInt(state.rng, 2 ** 30),
  });
  for (const p of state.players) Object.assign(p, { gained: 0, suspect: null, sure: 0, ready: false, vote: null });
  enter(state, "secret", RULES.secret);
}

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  state.age += STEP;
  state.clock -= STEP;
  for (const p of state.players) if (p.suspect !== null) p.sure += STEP;
  switch (state.phase) {
    case "secret":
      if (state.clock <= 0) startTurn(state, 0, emit);
      return;
    case "draw":
      eachAction(state, inputs, (p, action) => {
        if (p.seat === drawer(state)) draw(state, p, action, emit);
        else suspect(state, p, action, emit);
      });
      if (state.resting) {
        if (state.clock > 0) return;
        if (state.turn + 1 < turns(state)) startTurn(state, state.turn + 1, emit);
        else {
          enter(state, "talk", state.talk * state.slow);
          emit({ type: "talk", buzz: state.players.map((p) => p.seat) });
        }
      } else if (state.clock <= -RULES.grace) endLine(state);
      return;
    case "talk": {
      eachAction(state, inputs, (p, action) => {
        suspect(state, p, action, emit);
        if (action.type !== "card" || action.id !== suspectId(state) || action.card !== "" || p.ready) return;
        p.ready = true;
        emit({ type: "ready", seat: p.seat });
      });
      const ready = state.players.filter((p) => p.ready).length;
      if (ready > state.players.length / 2) state.clock = Math.min(state.clock, RULES.talkEnds);
      if (ready < state.players.length && state.clock > 0) return;
      enter(state, "vote", RULES.vote * state.slow);
      emit({ type: "vote", buzz: state.players.map((p) => p.seat) });
      return;
    }
    case "vote":
      eachAction(state, inputs, (p, action) => {
        if (action.type !== "choice" || action.id !== voteId(state) || p.vote !== null) return;
        const target = others(state, p.seat)[action.value];
        if (!target) return;
        if (p.suspect !== target.seat) p.sure = 0;
        p.vote = p.suspect = target.seat;
        emit({ type: "ready", seat: p.seat });
      });
      if (state.players.every((p) => p.vote !== null))
        state.clock = Math.min(state.clock, RULES.allVoted - RULES.grace);
      if (state.clock > -RULES.grace) return;
      for (const p of state.players) p.vote ??= p.suspect;
      state.caught = accused(state) === outsider(state);
      enter(state, "count", RULES.count);
      emit({ type: "count" });
      return;
    case "count":
      if (state.clock > 0) return;
      if (state.caught) {
        enter(state, "guess", RULES.guess * state.slow);
        emit({ type: "caught", seat: outsider(state), buzz: [outsider(state)] });
      } else reveal(state, emit);
      return;
    case "guess":
      eachAction(state, inputs, (p, action) => {
        if (p.seat === outsider(state)) guess(state, action, emit);
      });
      if (state.guess === null && state.clock > -RULES.grace) return;
      state.guess ??= readable(state, state.draft);
      state.guessed = state.guess !== null && isWord(state.guess, word(state));
      reveal(state, emit);
      return;
    case "reveal":
      if (state.clock > 0) return;
      if (state.round + 1 < rounds(state)) {
        startRound(state);
        emit({ type: "round" });
      } else enter(state, "over", 0);
      return;
    case "over":
      return;
  }
}

function eachAction(state: State, inputs: readonly Input[], act: (p: Player, action: Action) => void): void {
  for (const p of state.players) for (const action of inputs[p.seat]?.actions ?? []) act(p, action);
}

function startTurn(state: State, turn: number, emit: Emit): void {
  state.turn = turn;
  state.resting = false;
  state.before = state.page.strokes.length;
  enter(state, "draw", RULES.line * state.slow);
  const seat = drawer(state) as number;
  emit({ type: "turn", seat, buzz: [seat] });
}

/** One line only: more points count when they go on where the line ended. */
function draw(state: State, p: Player, action: Action, emit: Emit): void {
  if (state.resting || !("id" in action) || action.id !== lineId(state)) return;
  const { page } = state;
  const begun = page.strokes.length > state.before;
  if (action.type === "stroke" && action.points.length > 0) {
    if (begun && !continuesLine(page, action.points)) return;
    const length = begun ? (page.strokes.at(-1) as number[]).length : 0;
    const before = page.ink;
    addStroke(page, action.points.slice(0, Math.max(0, RULES.lineInk - length)), p.seat);
    p.ink += page.ink - before;
    if (!begun) emit({ type: "line", seat: p.seat });
    if (length + action.points.length >= RULES.lineInk) endLine(state);
  } else if (action.type === "card" && begun) endLine(state);
}

function endLine(state: State): void {
  state.resting = true;
  state.clock = RULES.rest;
}

/** A tap names a suspect, and a second one takes it back. */
function suspect(state: State, p: Player, action: Action, emit: Emit): void {
  if (action.type !== "card" || action.id !== suspectId(state) || action.card === "") return;
  const target = others(state, p.seat).find((o) => `${o.seat}` === action.card);
  if (!target) return;
  p.suspect = p.suspect === target.seat ? null : target.seat;
  p.sure = 0;
  // Nobody is named on the TV, so this only says that somebody has an idea.
  if (p.suspect !== null) emit({ type: "idea", seat: p.seat });
}

function readable(state: Readonly<State>, raw: string): string | null {
  const text = cleanText(raw, RULES.maxLength);
  return text === "" || (state.filter && isRude(text)) ? null : text;
}

function guess(state: State, action: Action, emit: Emit): void {
  if (action.type !== "text" || action.id !== guessId(state) || state.guess !== null) return;
  if (action.draft) {
    state.draft = action.value;
    return;
  }
  state.guess = readable(state, action.value);
  state.refused = state.guess === null;
  if (state.refused) emit({ type: "refused", buzz: [outsider(state)] });
}

function reveal(state: State, emit: Emit): void {
  const hidden = outsider(state);
  const wins = !state.caught || state.guessed;
  for (const p of state.players) {
    if (p.seat === hidden) {
      p.gained = wins ? RULES.outsider : 0;
      if (!state.caught) p.escaped++;
    } else {
      p.gained = wins ? 0 : RULES.flock;
      p.wronged += votesAgainst(state, p.seat).length;
      if (p.vote === hidden) {
        p.right++;
        p.sharp += p.sure;
      }
    }
    p.score += p.gained;
  }
  enter(state, "reveal", RULES.reveal);
  emit({ type: wins ? "escaped" : "found", seat: hidden });
}

export const shown = (state: Readonly<State>): string[] => state.words.slice(0, state.round + 1);

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over") return null;
  const at = (seat: number) => playerAt(state, seat) as Player;
  const awards = giveAwards(
    state.players.map((p) => p.seat).sort((a, b) => at(a).lot - at(b).lot),
    [
      { id: "perfectDisguise", value: (s) => at(s).escaped },
      { id: "goodNose", value: (s) => at(s).right },
      { id: "wronglyAccused", value: (s) => at(s).wronged },
      { id: "sureEarly", value: (s) => at(s).sharp },
      { id: "longestLines", value: (s) => at(s).ink },
    ],
    "goodSport",
  );
  return rank(
    state.players.map((p) => ({
      seat: p.seat,
      score: p.score,
      tiebreak: p.right * 1e6 + p.sharp * 10 + p.lot / 100,
      award: awards.get(p.seat) as string,
    })),
  );
}
