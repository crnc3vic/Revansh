import {
  type Action,
  chosen,
  cleanText,
  createRng,
  type Emit,
  giveAwards,
  type Input,
  isRude,
  type MatchSetup,
  type Result,
  type Rng,
  rank,
  STEP,
  shuffle,
} from "@gamerr/kit";
import { revealTime } from "../timing.ts";
import { deck } from "./questions.ts";
import { OPTIONS, RULES } from "./rules.ts";

export type Phase = "write" | "read" | "vote" | "reveal" | "over";
/** What a player says about the own votes, in the order of the buttons. */
export const GUESSES = ["most", "some", "none"] as const;
export type Guess = (typeof GUESSES)[number];
export type Refusal = "rude" | "empty";

/** One from the list, which every phone shows in its own language, or one that a player wrote. */
export type Asked = { id: string } | { text: string; by: number };

export interface Player {
  seat: number;
  name: string;
  bot: boolean;
  score: number;
  /** Seats that this player voted for in this round. */
  votes: number[];
  guess: Guess | null;
  /** Who gets the most, in the last round. */
  tip: number | null;
  /** Of this round, once it is counted. */
  got: number;
  /** What the votes say. */
  truth: Guess;
  gained: number;
  tipRight: boolean;
  /** Of the whole match. */
  total: number;
  right: number;
  blanks: number;
  doubles: number;
  tips: number;
  firsts: number;
  wrote: number;
  /** Decides what is still equal after everything else. */
  lot: number;
}

export interface State {
  rng: Rng;
  filter: boolean;
  /** Ids of questions that are still to come. */
  deck: string[];
  used: string[];
  rounds: number;
  /** From 0. */
  round: number;
  phase: Phase;
  /** Seconds since the phase began. */
  age: number;
  /** Seconds left. Runs a little below zero, see `RULES.grace`. */
  clock: number;
  /** Seats that take turns to write. Empty when all questions come from the list. */
  writers: number[];
  draft: string;
  refused: Refusal | null;
  tries: number;
  /** Null while somebody writes it. */
  question: Asked | null;
  players: Player[];
  /** The seat that each vote of this round went to, in the order in which the TV shows them. Never who voted. */
  landings: number[];
}

export const playerAt = (state: Readonly<State>, seat: number) => state.players.find((p) => p.seat === seat);
export const isLast = (state: Readonly<State>) => state.round === state.rounds - 1;

/** Who writes the question of a round, or null when it comes from the list. */
export const writerOf = (state: Readonly<State>, round = state.round): number | null =>
  round < state.rounds ? (state.writers[round % Math.max(1, state.writers.length)] ?? null) : null;

export const writeId = (state: Readonly<State>) => `w${state.round}-${state.tries}`;
export const voteTime = (state: Readonly<State>) => (isLast(state) ? RULES.voteLast : RULES.vote);

export interface Task {
  kind: "vote" | "guess" | "tip";
  id: string;
}

/** What this player has to answer next, or null when all is done. */
export function taskOf(state: Readonly<State>, p: Readonly<Player>): Task | null {
  if (p.votes.length < RULES.votes) return { kind: "vote", id: `v${state.round}-${p.votes.length}` };
  if (p.guess === null) return { kind: "guess", id: `g${state.round}` };
  if (isLast(state) && p.tip === null) return { kind: "tip", id: `t${state.round}` };
  return null;
}

/** The seats that a player can vote for. Never the own one, because that would make a guess come true. */
export const othersOf = (state: Readonly<State>, seat: number) =>
  state.players.filter((p) => p.seat !== seat).map((p) => p.seat);

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const options = chosen(OPTIONS, setup.options);
  const lots = shuffle(
    rng,
    setup.seats.map((_, i) => i),
  );
  // Bots have nothing to say about anybody, so only people write.
  const people = setup.seats.filter((s) => !s.bot).map((s) => s.id);
  const state: State = {
    rng,
    filter: setup.filter !== false,
    deck: deck(rng, setup.seen ?? []),
    used: [],
    rounds: setup.length === "quick" ? RULES.quickRounds : Number(options.rounds),
    round: -1,
    phase: "read",
    age: 0,
    clock: 0,
    writers: options.questions === "own" ? shuffle(rng, people) : [],
    draft: "",
    refused: null,
    tries: 0,
    question: null,
    players: setup.seats.map(({ id, name, bot }, i) => ({
      seat: id,
      name,
      bot,
      score: 0,
      votes: [],
      guess: null,
      tip: null,
      got: 0,
      truth: "none",
      gained: 0,
      tipRight: false,
      total: 0,
      right: 0,
      blanks: 0,
      doubles: 0,
      tips: 0,
      firsts: 0,
      wrote: 0,
      lot: lots[i] as number,
    })),
    landings: [],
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
  state.question = null;
  state.landings = [];
  state.draft = "";
  state.refused = null;
  state.tries = 0;
  for (const p of state.players) {
    p.votes = [];
    p.guess = null;
    p.tip = null;
    p.got = 0;
    p.gained = 0;
    p.tipRight = false;
  }
  if (writerOf(state) === null) ask(state, fromList(state));
  else enter(state, "write", RULES.write);
}

function fromList(state: State): Asked {
  const id = state.deck.shift() as string;
  state.used.push(id);
  return { id };
}

function ask(state: State, question: Asked): void {
  state.question = question;
  enter(state, "read", RULES.read);
}

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  state.age += STEP;
  state.clock -= STEP;
  switch (state.phase) {
    case "write":
      write(state, inputs, emit);
      return;
    case "read":
      if (state.clock > 0) return;
      enter(state, "vote", voteTime(state));
      emit({ type: "vote" });
      return;
    case "vote":
      for (const p of state.players) for (const action of inputs[p.seat]?.actions ?? []) answer(state, p, action, emit);
      if (votingOver(state)) count(state, emit);
      return;
    case "reveal":
      if (state.clock > 0) return;
      if (isLast(state)) {
        enter(state, "over", 0);
        return;
      }
      startRound(state);
      emit({ type: "round" });
      return;
    case "over":
      return;
  }
}

function write(state: State, inputs: readonly Input[], emit: Emit): void {
  const seat = writerOf(state) as number;
  const own = (text: string) => {
    (playerAt(state, seat) as Player).wrote++;
    ask(state, { text, by: seat });
    emit({ type: "asked", seat });
  };
  const ready = () => {
    ask(state, fromList(state));
    emit({ type: "asked" });
  };
  for (const action of inputs[seat]?.actions ?? []) {
    if (action.id !== writeId(state)) continue;
    if (action.type === "card" && action.card === "") {
      ready();
      return;
    }
    if (action.type !== "text") continue;
    if (action.draft) {
      state.draft = action.value;
      continue;
    }
    const { text, refused } = check(state, action.value);
    if (!refused) {
      own(text);
      return;
    }
    state.draft = "";
    state.refused = refused;
    state.tries++;
    emit({ type: "refused", seat, buzz: [seat] });
  }
  if (state.clock > -RULES.grace) return;
  // What was typed counts when time is up, also if nobody pressed Send.
  const { text, refused } = check(state, state.draft);
  if (refused) ready();
  else own(text);
}

function check(state: Readonly<State>, raw: string): { text: string; refused: Refusal | null } {
  // Letters without a picture would make an empty board.
  const text = cleanText(raw.replace(/[\p{Default_Ignorable_Code_Point}\u2800]/gu, ""), RULES.maxLength);
  if (!/[\p{L}\p{N}]/u.test(text)) return { text, refused: "empty" };
  return { text, refused: state.filter && (isRude(raw) || isRude(text)) ? "rude" : null };
}

function answer(state: State, p: Player, action: Action, emit: Emit): void {
  const task = taskOf(state, p);
  if (!task || action.type !== "choice" || action.id !== task.id) return;
  if (task.kind === "guess") {
    const guess = GUESSES[action.value];
    if (!guess) return;
    p.guess = guess;
  } else {
    const seat = (task.kind === "vote" ? othersOf(state, p.seat) : state.players.map((o) => o.seat))[action.value];
    if (seat === undefined) return;
    if (task.kind === "vote") {
      p.votes.push(seat);
      // Without the seat, because a vote is secret. The TV only sees that one more pigeon waits.
      emit({ type: "voted" });
    } else p.tip = seat;
  }
  if (taskOf(state, p) !== null) return;
  if (state.players.every((o) => o === p || taskOf(state, o))) p.firsts++;
  emit({ type: "done", seat: p.seat });
}

function votingOver(state: State): boolean {
  const missing = state.players.filter((p) => taskOf(state, p));
  if (missing.length === 0) state.clock = Math.min(state.clock, RULES.allDone - RULES.grace);
  else if (missing.length === 1) state.clock = Math.min(state.clock, RULES.lastVoter);
  return state.clock <= -RULES.grace;
}

/** Counts the votes and pays for the guesses. */
function count(state: State, emit: Emit): void {
  const { players } = state;
  state.landings = shuffle(
    state.rng,
    players.flatMap((p) => p.votes),
  );
  for (const p of players) p.got = state.landings.filter((seat) => seat === p.seat).length;
  const most = Math.max(...players.map((p) => p.got));
  for (const p of players) {
    // Whoever shares the first place has the most too.
    p.truth = p.got === 0 ? "none" : p.got === most ? "most" : "some";
    if (p.guess === p.truth) {
      p.gained += RULES.pays[p.truth];
      p.right++;
    }
    p.tipRight = p.tip !== null && most > 0 && playerAt(state, p.tip)?.got === most;
    if (p.tipRight) {
      p.gained += RULES.tip;
      p.tips++;
    }
    p.score += p.gained;
    p.total += p.got;
    if (p.got === 0) p.blanks++;
    if (p.votes.length === RULES.votes && p.votes[0] === p.votes[1]) p.doubles++;
  }
  enter(state, "reveal", revealTime(state.landings.length));
  emit({ type: "reveal" });
}

export const shown = (state: Readonly<State>): string[] => state.used;

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over") return null;
  const at = (seat: number) => playerAt(state, seat) as Player;
  const awards = giveAwards(
    state.players.map((p) => p.seat),
    [
      { id: "favourite", value: (s) => at(s).total },
      { id: "spotless", value: (s) => at(s).blanks },
      { id: "knowsThemselves", value: (s) => at(s).right },
      { id: "readsTheRoom", value: (s) => at(s).tips },
      { id: "noDoubts", value: (s) => at(s).doubles },
      { id: "gossip", value: (s) => at(s).wrote },
      { id: "quickThumb", value: (s) => at(s).firsts },
    ],
    "setInStone",
  );
  return rank(
    state.players.map((p) => ({
      seat: p.seat,
      score: p.score,
      // More right guesses, then more pigeons, then a lot drawn at the start.
      tiebreak: p.right * 1e6 + p.total * 100 + p.lot,
      award: awards.get(p.seat) as string,
    })),
  );
}
