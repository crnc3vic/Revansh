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
  randInt,
  rank,
  type Side,
  STEP,
  shuffle,
  splitTeams,
} from "@gamerr/kit";
import { type Pair, pairLang, pairs } from "./pairs.ts";
import { OPTIONS, RULES, TEAMS } from "./rules.ts";

export type Phase = "intro" | "clue" | "dial" | "bet" | "reveal" | "over";

export interface Player {
  seat: number;
  name: string;
  bot: boolean;
  side: Side;
  /** Points that clues of this player brought, and how often the player gave one. */
  sent: number;
  clues: number;
  /** Seconds in which this player moved the needle. */
  moved: number;
  bets: number;
  /** How close the blind guesses were, 0 to 100 for each. */
  sense: number;
  lot: number;
}

export interface Guest {
  seat: number;
  side: Side;
}

export interface Mark {
  seat: number;
  value: number;
}

export interface Shot {
  points: number;
  /** Which side the other team chose, and whether that was right. */
  bet: "left" | "right" | null;
  won: boolean;
  distance: number;
}

export interface State {
  rng: Rng;
  /** Both teams read the same clues. */
  lang: Lang;
  filter: boolean;
  goal: number;
  clueTime: number;
  dialTime: number;
  phase: Phase;
  age: number;
  clock: number;
  turn: number;
  side: Side;
  players: Player[];
  guests: Guest[];
  score: [number, number];
  /** Sum of all distances of a team, for the last tie-break. */
  off: [number, number];
  deck: Pair[];
  pair: Pair;
  /** The secret. Only the phone of the clue giver shows it before the reveal. */
  target: number;
  clue: string | null;
  draft: string;
  refused: { why: Refusal; tries: number } | null;
  needle: number;
  locks: number[];
  bets: Mark[];
  /** Private marks of everybody who waits. Only their own phone shows them. */
  hunches: Mark[];
  shot: Shot | null;
  used: string[];
  winner: Side | null;
}

export type Refusal = "empty" | "number" | "rude";

export const LEFT = 0;
export const RIGHT = 1;

export const playerAt = (state: Readonly<State>, seat: number) => state.players.find((p) => p.seat === seat);
export const sideOf = (state: Readonly<State>, seat: number): Side | undefined =>
  (playerAt(state, seat) ?? state.guests.find((g) => g.seat === seat))?.side;
/** The clue giver of this turn. Every player of a team gets there in turn. */
export function giverOf(state: Readonly<State>): number {
  const team = state.players.filter((p) => p.side === state.side).sort((a, b) => a.lot - b.lot);
  return (team[Math.floor(state.turn / 2) % team.length] as Player).seat;
}
export const membersOf = (state: Readonly<State>, side: Side): number[] => [
  ...state.players.filter((p) => p.side === side).map((p) => p.seat),
  ...state.guests.filter((g) => g.side === side).map((g) => g.seat),
];
export const guessersOf = (state: Readonly<State>): number[] =>
  membersOf(state, state.side).filter((s) => s !== giverOf(state));
export const hunchOf = (state: Readonly<State>, seat: number) =>
  state.hunches.find((h) => h.seat === seat)?.value ?? 50;

export const clueId = (state: Readonly<State>) => `c${state.turn}-${state.refused?.tries ?? 0}`;
export const dialId = (state: Readonly<State>) => `d${state.turn}`;
export const betId = (state: Readonly<State>) => `b${state.turn}`;
export const hunchId = (state: Readonly<State>) => `h${state.turn}${state.phase === "clue" ? "a" : "b"}`;

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const lang = pairLang(setup.lang);
  const slow = chosen(OPTIONS, setup.options).time === "double" ? 2 : 1;
  const age = new Map((setup.seen ?? []).map((id, i) => [id, i]));
  // Pairs that nobody has seen come first, then the ones from the longest time ago.
  const deck = shuffle(rng, pairs(lang))
    .sort((a, b) => (age.get(a.id) ?? -1) - (age.get(b.id) ?? -1))
    .slice(0, RULES.turns + RULES.extra);
  const seats = splitTeams(rng, setup.seats);
  const lots = shuffle(
    rng,
    seats.map((_, i) => i),
  );
  const state: State = {
    rng,
    lang,
    filter: setup.filter !== false,
    goal: RULES.goal[setup.length],
    clueTime: RULES.clue * slow,
    dialTime: RULES.dial * slow,
    phase: "intro",
    age: 0,
    clock: RULES.intro,
    turn: 0,
    side: shuffle(rng, [0, 1] as const)[0] as Side,
    players: seats.map(
      ({ id, name, bot, team }, i): Player => ({
        seat: id,
        name,
        bot,
        side: team as Side,
        sent: 0,
        clues: 0,
        moved: 0,
        bets: 0,
        sense: 0,
        // People give clues before bots do.
        lot: (lots[i] as number) + (bot ? 100 : 0),
      }),
    ),
    guests: [],
    score: [0, 0],
    off: [0, 0],
    deck,
    pair: deck[0] as Pair,
    target: 50,
    clue: null,
    draft: "",
    refused: null,
    needle: 50,
    locks: [],
    bets: [],
    hunches: [],
    shot: null,
    used: [],
    winner: null,
  };
  tune(state);
  return state;
}

/** A new pair and a new target. */
function tune(state: State): void {
  state.pair = state.deck.shift() as Pair;
  state.target = RULES.edge + randInt(state.rng, 101 - 2 * RULES.edge);
  state.clue = null;
  state.draft = "";
  state.refused = null;
  state.needle = 50;
  state.locks = [];
  state.bets = [];
  state.hunches = [];
  state.shot = null;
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
    case "clue":
      if (state.clock > 0) return;
      if (checkClue(state, state.draft) === null) give(state, state.draft, emit);
      else enter(state, "reveal", RULES.skip);
      return;
    case "dial": {
      const guessers = guessersOf(state);
      const locked = state.locks.filter((s) => guessers.includes(s)).length;
      if (locked * 2 > guessers.length || state.clock <= 0) lock(state, emit);
      return;
    }
    case "bet":
      if (
        state.clock <= 0 ||
        membersOf(state, otherSide(state.side)).every((s) => state.bets.some((b) => b.seat === s))
      )
        reveal(state, emit);
      return;
    case "reveal":
      if (state.clock <= 0) next(state, emit);
      return;
  }
}

/** Phones without a seat help the smaller team, and stay with it. */
function welcome(state: State, inputs: readonly Input[]): void {
  if (state.guests.some((g) => !inputs[g.seat])) state.guests = state.guests.filter((g) => inputs[g.seat]);
  inputs.forEach((_, seat) => {
    if (sideOf(state, seat) !== undefined) return;
    state.guests.push({ seat, side: membersOf(state, 0).length <= membersOf(state, 1).length ? 0 : 1 });
  });
}

function startTurn(state: State, emit: Emit): void {
  state.used.push(state.pair.id);
  enter(state, "clue", state.clueTime);
  emit({ type: "clue", seat: giverOf(state), buzz: [giverOf(state)], power: 0.6 });
}

/** Null for a clue that may be sent. */
export function checkClue(state: Readonly<State>, raw: string): Refusal | null {
  if (!/[\p{L}\p{Extended_Pictographic}]/u.test(raw)) return /\p{N}/u.test(raw) ? "number" : "empty";
  // "Seventy" is up to the players, but "70" would be the answer itself.
  if (/\p{N}|%/u.test(raw)) return "number";
  return state.filter && isRude(raw) ? "rude" : null;
}

function act(state: State, seat: number, action: Action, emit: Emit): void {
  const side = sideOf(state, seat);
  if (side === undefined) return;
  const giver = seat === giverOf(state);
  if (action.type === "slide" && action.id === hunchId(state) && maySense(state, seat)) {
    state.hunches = [...state.hunches.filter((h) => h.seat !== seat), { seat, value: action.value }];
    return;
  }
  if (state.phase === "clue" && giver && action.type === "text" && action.id === clueId(state)) {
    if (action.draft) {
      state.draft = action.value;
      return;
    }
    const why = checkClue(state, action.value);
    if (why) {
      state.refused = { why, tries: (state.refused?.tries ?? 0) + 1 };
      emit({ type: "refused", seat, buzz: [seat] });
    } else give(state, action.value, emit);
    return;
  }
  if (state.phase === "dial" && side === state.side && !giver) {
    if (action.type === "slide" && action.id === dialId(state)) {
      if (action.value === state.needle) return;
      state.needle = action.value;
      // What the others have agreed to is no longer there.
      state.locks = [];
      const p = playerAt(state, seat);
      if (p) p.moved++;
    } else if (action.type === "card" && action.id === dialId(state)) {
      const had = state.locks.includes(seat);
      state.locks = state.locks.filter((s) => s !== seat);
      if (!had) state.locks.push(seat);
      emit({ type: "vote", seat });
    }
    return;
  }
  if (state.phase !== "bet" || side === state.side || action.type !== "choice" || action.id !== betId(state)) return;
  if (action.value !== LEFT && action.value !== RIGHT) return;
  if (state.bets.some((b) => b.seat === seat)) return;
  state.bets.push({ seat, value: action.value });
  emit({ type: "vote", seat });
}

/** Everybody who waits may mark a place, first without a clue and then with it. */
export const maySense = (state: Readonly<State>, seat: number): boolean =>
  (state.phase === "clue" && seat !== giverOf(state)) ||
  (state.phase === "dial" && sideOf(state, seat) === otherSide(state.side));

function give(state: State, clue: string, emit: Emit): void {
  state.clue = clue.trim().slice(0, RULES.maxClue);
  // The blind guesses count, and then everybody may think again.
  for (const { seat, value } of state.hunches) {
    const p = playerAt(state, seat);
    if (p) p.sense += Math.max(0, 30 - Math.abs(value - state.target));
  }
  enter(state, "dial", state.dialTime);
  emit({ type: "given", text: state.clue, buzz: guessersOf(state) });
}

function lock(state: State, emit: Emit): void {
  enter(state, "bet", RULES.bet);
  emit({ type: "locked", buzz: membersOf(state, otherSide(state.side)) });
}

export const pointsFor = (distance: number) => RULES.zones.find((z) => distance <= z.within)?.points ?? 0;

function reveal(state: State, emit: Emit): void {
  const { side } = state;
  const distance = Math.abs(state.needle - state.target);
  const points = pointsFor(distance);
  const left = state.bets.filter((b) => b.value === LEFT).length;
  const right = state.bets.length - left;
  const bet = left === right ? null : left > right ? "left" : "right";
  const truth = state.target < state.needle ? LEFT : RIGHT;
  const won = bet !== null && (bet === "left") === (truth === LEFT) && points < (RULES.zones[0]?.points ?? 0);
  state.shot = { points, bet, won, distance };
  state.score[side] += points;
  if (won) state.score[otherSide(side)] += RULES.rightBet;
  state.off[side] += distance;
  const giver = playerAt(state, giverOf(state)) as Player;
  giver.sent += points;
  giver.clues++;
  for (const b of state.bets) {
    const p = playerAt(state, b.seat);
    if (p && b.value === truth && distance > 0) p.bets++;
  }
  enter(state, "reveal", RULES.reveal);
  emit({ type: "reveal", power: points / 4, buzz: membersOf(state, side) });
}

function next(state: State, emit: Emit): void {
  const [a, b] = state.score;
  const done = Math.max(a, b) >= state.goal;
  state.turn++;
  // Both teams have had the same number of turns.
  const even = state.turn % 2 === 0;
  const last = state.turn >= RULES.turns + RULES.extra;
  const decided = a !== b && (done || (state.turn >= RULES.turns && even));
  if (decided || last) {
    state.winner = a !== b ? (a > b ? 0 : 1) : state.off[0] <= state.off[1] ? 0 : 1;
    enter(state, "over", 0);
    emit({ type: "win" });
    return;
  }
  state.side = otherSide(state.side);
  tune(state);
  startTurn(state, emit);
}

export const shown = (state: Readonly<State>): string[] => state.used;

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over" || state.winner === null) return null;
  const at = (seat: number) => playerAt(state, seat) as Player;
  const awards = giveAwards(
    state.players.map((p) => p.seat),
    [
      { id: "sender", value: (s) => at(s).sent },
      { id: "sense", value: (s) => at(s).sense },
      { id: "doubter", value: (s) => at(s).bets },
      { id: "hand", value: (s) => at(s).moved },
      { id: "chatter", value: (s) => at(s).clues },
    ],
    "listener",
  );
  return rank(
    state.players.map((p) => {
      const won = p.side === state.winner;
      return {
        seat: p.seat,
        score: state.score[p.side],
        // A tie on points can still have a winner.
        tiebreak: (won ? 10_000 : 0) + p.sent * 10 + p.bets * 5 + p.sense / 10 + p.lot / 1000,
        award: awards.get(p.seat) as string,
        team: { id: TEAMS[p.side].id, won },
      };
    }),
  );
}
