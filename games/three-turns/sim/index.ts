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
  otherSide,
  type Result,
  type Rng,
  rank,
  type Side,
  STEP,
  sameText,
  shuffle,
  splitTeams,
} from "@gamerr/kit";
import { cardLang, cards } from "./cards.ts";
import { ACTS, OPTIONS, RULES, TEAMS } from "./rules.ts";

/** An act is one round over all cards. In each act: the rule, then turns of `ready`, `play` and `bow`. */
export type Phase = "intro" | "write" | "act" | "ready" | "play" | "bow" | "curtain" | "over";

export interface Player {
  seat: number;
  name: string;
  bot: boolean;
  side: Side;
  /** Cards that the team got while this player was on stage. */
  got: number;
  skipped: number;
  fouls: number;
  whistles: number;
  /** The shortest time for one card. */
  fastest: number;
  turns: number;
  lot: number;
}

export interface Guest {
  seat: number;
  side: Side;
}

export interface Paper {
  text: string;
  /** Seconds that it was held up in all acts. */
  time: number;
  /** Set for a card of the pack. */
  id?: string;
}

export interface State {
  rng: Rng;
  /** Everybody speaks the same language. */
  lang: Lang;
  filter: boolean;
  own: number;
  size: number;
  writeTime: number;
  turnTime: number;
  phase: Phase;
  age: number;
  clock: number;
  players: Player[];
  guests: Guest[];
  /** What people have written, before it goes into the pool. */
  written: { seat: number; text: string }[];
  drafts: { seat: number; text: string }[];
  refused: { seat: number; tries: number }[];
  finished: number[];
  /** All cards of the match. The three acts use the same ones. */
  papers: Paper[];
  /** Cards that are still to come in this act. The first one is next. */
  pool: number[];
  /** The secret. Only the phone of the player on stage shows it. */
  card: number | null;
  /** Counts the cards that were held up, so that an old tap does not reach a new card. */
  held: number;
  cardAge: number;
  act: number;
  turn: number;
  side: Side;
  /** Turns that each team has had, to know who is next. */
  had: [number, number];
  score: [number, number];
  /** Points of the last act, for a tie. */
  lastAct: [number, number];
  /** Cards that the team got in this turn, the last one at the end. */
  won: number[];
  /** Seats that call a foul on the last card. */
  whistles: number[];
  /** Points that this turn has lost by a foul. */
  fouls: number;
  touched: boolean;
  idle: number;
  used: string[];
  winner: Side | null;
}

export const GOT = 0;
export const SKIP = 1;
/** What a bot sends for a player who has left while on stage. */
export const LEAVE = "leave";

export const playerAt = (state: Readonly<State>, seat: number) => state.players.find((p) => p.seat === seat);
export const sideOf = (state: Readonly<State>, seat: number): Side | undefined =>
  (playerAt(state, seat) ?? state.guests.find((g) => g.seat === seat))?.side;
/** Who is on stage, or comes next. */
export function starOf(state: Readonly<State>): number {
  const team = state.players.filter((p) => p.side === state.side).sort((a, b) => a.lot - b.lot);
  return (team[state.had[state.side] % team.length] as Player).seat;
}
export const membersOf = (state: Readonly<State>, side: Side): number[] => [
  ...state.players.filter((p) => p.side === side).map((p) => p.seat),
  ...state.guests.filter((g) => g.side === side).map((g) => g.seat),
];
export const writtenBy = (state: Readonly<State>, seat: number) => state.written.filter((w) => w.seat === seat).length;
export const leftOf = (state: Readonly<State>) => state.pool.length + (state.card === null ? 0 : 1);

export const writeId = (state: Readonly<State>, seat: number) =>
  `w${writtenBy(state, seat)}-${state.refused.find((r) => r.seat === seat)?.tries ?? 0}`;
export const stageId = (state: Readonly<State>) => `s${state.turn}`;
export const cardId = (state: Readonly<State>) => `c${state.held}`;
export const foulId = (state: Readonly<State>) => `f${state.turn}`;

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const picked = chosen(OPTIONS, setup.options);
  const size = RULES[setup.length];
  const slow = picked.time === "double" ? 2 : 1;
  const seats = splitTeams(rng, setup.seats);
  const lots = shuffle(
    rng,
    seats.map((_, i) => i),
  );
  const lang = cardLang(setup.lang);
  const age = new Map((setup.seen ?? []).map((id, i) => [id, i]));
  return {
    rng,
    lang,
    filter: setup.filter !== false,
    own: picked.cards === "own" ? size.own : 0,
    size: size.cards,
    writeTime: size.write * slow,
    turnTime: size.turn * slow,
    phase: "intro",
    age: 0,
    clock: RULES.intro,
    players: seats.map(
      ({ id, name, bot, team }, i): Player => ({
        seat: id,
        name,
        bot,
        side: team as Side,
        got: 0,
        skipped: 0,
        fouls: 0,
        whistles: 0,
        fastest: 99,
        turns: 0,
        lot: lots[i] as number,
      }),
    ),
    guests: [],
    written: [],
    drafts: [],
    refused: [],
    finished: [],
    // The pack waits here, the longest unseen first, until the people have written their cards.
    papers: shuffle(rng, cards(lang))
      .sort((a, b) => (age.get(a.id) ?? -1) - (age.get(b.id) ?? -1))
      .slice(0, size.cards)
      .map(({ id, text }) => ({ id, text, time: 0 })),
    pool: [],
    card: null,
    held: 0,
    cardAge: 0,
    act: 0,
    turn: 0,
    side: shuffle(rng, [0, 1] as const)[0] as Side,
    had: [0, 0],
    score: [0, 0],
    lastAct: [0, 0],
    won: [],
    whistles: [],
    fouls: 0,
    touched: false,
    idle: 0,
    used: [],
    winner: null,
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
      if (state.clock > 0) return;
      if (state.own > 0) {
        enter(state, "write", state.writeTime);
        emit({ type: "write", buzz: state.players.map((p) => p.seat) });
      } else mix(state, emit);
      return;
    case "write":
      if (state.clock <= 0 || state.players.every((p) => isFinished(state, p.seat))) mix(state, emit);
      return;
    case "act":
      if (state.clock <= 0) callStar(state, emit);
      return;
    case "ready":
      if (state.clock <= 0) raise(state, emit);
      return;
    case "play":
      state.cardAge += STEP;
      if (state.card !== null) (state.papers[state.card] as Paper).time += STEP;
      if (state.clock <= 0) lower(state, emit);
      return;
    case "bow":
      if (state.clock <= 0) next(state, emit);
      return;
    case "curtain":
      if (state.clock <= 0) enter(state, "over", 0);
      return;
  }
}

/** Phones without a seat help the smaller team. They shout and whistle, but are never on stage. */
function welcome(state: State, inputs: readonly Input[]): void {
  if (state.guests.some((g) => !inputs[g.seat])) state.guests = state.guests.filter((g) => inputs[g.seat]);
  inputs.forEach((_, seat) => {
    if (sideOf(state, seat) !== undefined) return;
    state.guests.push({ seat, side: membersOf(state, 0).length <= membersOf(state, 1).length ? 0 : 1 });
  });
}

export const isFinished = (state: Readonly<State>, seat: number) =>
  state.finished.includes(seat) || writtenBy(state, seat) >= state.own;

function act(state: State, seat: number, action: Action, emit: Emit): void {
  if (state.phase === "write") {
    if (playerAt(state, seat)) write(state, seat, action, emit);
    return;
  }
  const onStage = seat === starOf(state);
  if (onStage && action.type === "card" && action.card === LEAVE && action.id === stageId(state)) {
    if (state.phase === "ready" || state.phase === "play") lower(state, emit);
    return;
  }
  if (state.phase === "ready" && onStage && action.type === "card" && action.id === stageId(state)) {
    raise(state, emit);
    state.touched = true;
    return;
  }
  if (state.phase === "play" && onStage && action.type === "choice" && action.id === cardId(state)) {
    if (action.value === GOT) got(state, emit);
    else if (action.value === SKIP) skip(state, emit);
    return;
  }
  if (action.type === "card" && action.id === foulId(state)) whistle(state, seat, emit);
}

function write(state: State, seat: number, action: Action, emit: Emit): void {
  if (isFinished(state, seat)) return;
  if (action.type === "card" && action.id === writeId(state, seat)) {
    state.finished.push(seat);
    return;
  }
  if (action.type !== "text" || action.id !== writeId(state, seat)) return;
  state.drafts = state.drafts.filter((d) => d.seat !== seat);
  if (action.draft) {
    state.drafts.push({ seat, text: action.value });
    return;
  }
  const before = state.refused.find((r) => r.seat === seat)?.tries ?? 0;
  state.refused = state.refused.filter((r) => r.seat !== seat);
  if (!isGood(state, action.value)) {
    state.refused.push({ seat, tries: before + 1 });
    emit({ type: "refused", seat, buzz: [seat] });
    return;
  }
  state.written.push({ seat, text: action.value.trim() });
  emit({ type: "written", seat });
}

/** Whether a card of a player can go into the pool. */
export const isGood = (state: Readonly<State>, raw: string): boolean =>
  /[\p{L}\p{N}]/u.test(raw) && raw.trim().length <= RULES.maxCard && !(state.filter && isRude(raw));

/** One pool of everything: what people wrote without doubles, and the pack for the rest. */
function mix(state: State, emit: Emit): void {
  for (const { seat, text } of state.drafts)
    if (!isFinished(state, seat) && isGood(state, text)) state.written.push({ seat, text: text.trim() });
  const pack = state.papers;
  state.papers = [];
  const has = (text: string) => state.papers.some((p) => sameText(p.text, text, state.lang));
  for (const { text } of state.written) if (!has(text)) state.papers.push({ text, time: 0 });
  for (const paper of pack) if (state.papers.length < state.size && !has(paper.text)) state.papers.push(paper);
  state.used = state.papers.flatMap((p) => (p.id ? [p.id] : []));
  state.drafts = [];
  openAct(state, emit);
}

function openAct(state: State, emit: Emit): void {
  state.pool = shuffle(
    state.rng,
    state.papers.map((_, i) => i),
  );
  state.lastAct = [0, 0];
  state.idle = 0;
  enter(state, "act", RULES.act);
  emit({ type: "act", text: String(state.act + 1) });
}

function callStar(state: State, emit: Emit): void {
  state.won = [];
  state.whistles = [];
  state.fouls = 0;
  state.touched = false;
  enter(state, "ready", RULES.ready);
  emit({ type: "ready", seat: starOf(state), buzz: [starOf(state)] });
}

/** The clock starts, and the first card goes to the phone on stage. */
function raise(state: State, emit: Emit): void {
  enter(state, "play", state.turnTime);
  const p = playerAt(state, starOf(state));
  if (p) p.turns++;
  draw(state);
  emit({ type: "start" });
}

function draw(state: State): void {
  state.card = state.pool.shift() ?? null;
  state.held++;
  state.cardAge = 0;
}

function got(state: State, emit: Emit): void {
  if (state.card === null) return;
  const star = playerAt(state, starOf(state)) as Player;
  state.touched = true;
  state.won.push(state.card);
  state.whistles = [];
  state.score[state.side]++;
  state.lastAct[state.side]++;
  star.got++;
  star.fastest = Math.min(star.fastest, state.cardAge);
  emit({ type: "got", text: (state.papers[state.card] as Paper).text, seat: star.seat });
  draw(state);
  // Everything is guessed, so the act is over at once.
  if (state.card === null) lower(state, emit);
}

function skip(state: State, emit: Emit): void {
  if (state.card === null || state.pool.length === 0) return;
  state.touched = true;
  state.pool.push(state.card);
  const star = playerAt(state, starOf(state)) as Player;
  star.skipped++;
  draw(state);
  emit({ type: "skip", seat: star.seat });
}

/** The turn is over. The open card goes back. */
function lower(state: State, emit: Emit): void {
  if (state.card !== null) state.pool.push(state.card);
  state.card = null;
  state.idle = state.touched ? 0 : state.idle + 1;
  // The next star must not begin with the card that everybody has just heard.
  if (state.pool.length > 1) state.pool = shuffle(state.rng, state.pool);
  enter(state, "bow", RULES.bow);
  emit({ type: "bow", power: Math.min(1, state.won.length / 5) });
}

export const mayWhistle = (state: Readonly<State>, seat: number): boolean =>
  (state.phase === "play" || state.phase === "bow") &&
  sideOf(state, seat) === otherSide(state.side) &&
  state.won.length > 0 &&
  state.fouls < RULES.fouls;

function whistle(state: State, seat: number, emit: Emit): void {
  if (!mayWhistle(state, seat) || state.whistles.includes(seat)) return;
  state.whistles.push(seat);
  const p = playerAt(state, seat);
  if (p) p.whistles++;
  emit({ type: "whistle", seat });
  if (state.whistles.length * 2 <= membersOf(state, otherSide(state.side)).length) return;
  // Most of them saw it: the last point goes, and its card comes back.
  const card = state.won.pop() as number;
  state.fouls++;
  state.whistles = [];
  state.score[state.side]--;
  state.lastAct[state.side]--;
  state.pool.push(card);
  const star = playerAt(state, starOf(state)) as Player;
  star.got--;
  star.fouls++;
  emit({ type: "foul", text: (state.papers[card] as Paper).text, buzz: membersOf(state, state.side), power: 0.8 });
}

function next(state: State, emit: Emit): void {
  state.had[state.side]++;
  state.turn++;
  state.side = otherSide(state.side);
  if (state.pool.length > 0 && state.idle < RULES.idleTurns) {
    callStar(state, emit);
    return;
  }
  state.act++;
  if (state.act < ACTS) {
    openAct(state, emit);
    return;
  }
  state.act = ACTS - 1;
  const lead = (points: readonly [number, number]) => points[0] - points[1];
  const lot = (side: Side) => Math.min(...state.players.filter((p) => p.side === side).map((p) => p.lot));
  const by = lead(state.score) || lead(state.lastAct) || lot(1) - lot(0);
  state.winner = by > 0 ? 0 : 1;
  enter(state, "curtain", RULES.curtain);
  emit({ type: "win" });
}

/** The cards that took the longest, for the end. */
export const hardest = (state: Readonly<State>): Paper[] =>
  [...state.papers]
    .filter((p) => p.time > 0)
    .sort((a, b) => b.time - a.time)
    .slice(0, 3);

export const shown = (state: Readonly<State>): string[] => state.used;

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over" || state.winner === null) return null;
  const at = (seat: number) => playerAt(state, seat) as Player;
  const awards = giveAwards(
    state.players.map((p) => p.seat),
    [
      { id: "star", value: (s) => at(s).got },
      { id: "lightning", value: (s) => (at(s).got > 0 ? 1 / at(s).fastest : 0) },
      { id: "whistle", value: (s) => at(s).whistles },
      { id: "foul", value: (s) => at(s).fouls },
      { id: "picky", value: (s) => at(s).skipped },
      { id: "poet", value: (s) => writtenBy(state, s) },
    ],
    "extra",
  );
  return rank(
    state.players.map((p) => {
      const won = p.side === state.winner;
      return {
        seat: p.seat,
        score: state.score[p.side],
        tiebreak: (won ? 1000 : 0) + p.got + p.lot / 100,
        award: awards.get(p.seat) as string,
        team: { id: TEAMS[p.side].id, won },
      };
    }),
  );
}
