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
  otherSide,
  type Result,
  type Rng,
  rank,
  type Side,
  STEP,
  shuffle,
  splitTeams,
} from "@gamerr/kit";
import { nounLang, nouns } from "@gamerr/kit/nouns";
import { OPTIONS, RULES, SIZES, type Size, TEAMS } from "./rules.ts";

export type Phase = "intro" | "clue" | "guess" | "open" | "turn" | "over";
/** What a word is worth: a team's number, 2 for nobody, 3 for the boiler. */
export type Mark = Side | 2 | 3;
export const NOBODY = 2;
export const BOILER = 3;
/** The vote for "stop here" instead of a word. */
export const STOP = -1;

export interface Tile {
  id: string;
  word: string;
  /** Secret until the tile is open. Only `controls` of a clue giver may show it. */
  mark: Mark;
  open: boolean;
}

export type Refusal = { why: "oneWord" | "rude" } | { why: "close"; word: string };

export interface Clue {
  side: Side;
  word: string;
  number: number;
  /** Own words that the team opened with it. */
  found: number;
}

export interface Player {
  seat: number;
  name: string;
  bot: boolean;
  side: Side;
  giver: boolean;
  /** Votes for words that turned out to be the team's own. */
  right: number;
  /** Votes for words of the other team, or of nobody. */
  wrong: number;
  /** A vote that opened the boiler. */
  bang: number;
  pushes: number;
  pins: number;
  lot: number;
}

/** A phone that helps a team, because all seats are taken or the match has begun. */
export interface Guest {
  seat: number;
  side: Side;
}

export interface Vote {
  seat: number;
  tile: number;
}

export interface State {
  rng: Rng;
  /** Both teams read the same words. */
  lang: Lang;
  filter: boolean;
  size: Size;
  tiles: Tile[];
  phase: Phase;
  age: number;
  clock: number;
  /** The team whose turn it is. */
  side: Side;
  /** From 0. */
  turn: number;
  players: Player[];
  guests: Guest[];
  /** The clue giver's word, while the number is still missing. */
  word: string | null;
  refused: Refusal | null;
  tries: number;
  /** All clues so far. The last one belongs to this turn, once it is given. */
  clues: Clue[];
  /** Whether this turn has its clue. */
  given: boolean;
  opened: number;
  votes: Vote[];
  /** What more than half of the team wants, and for how long already. */
  wanted: number | null;
  held: number;
  /** The tile that opened last. */
  last: number | null;
  /** Why the turn is over: a wrong word, enough words, a stop, or no time. */
  ending: "wrong" | "full" | "stop" | "late" | "silent" | null;
  /** Seats that asked the clue giver to hurry in this turn. */
  pushed: number[];
  /** Words that players marked for themselves. Only their own phone shows them. */
  pins: Vote[];
  winner: Side | null;
  /** How the match ended. */
  how: "all" | "boiler" | "last-train" | null;
}

export const playerAt = (state: Readonly<State>, seat: number) => state.players.find((p) => p.seat === seat);
export const sideOf = (state: Readonly<State>, seat: number): Side | undefined =>
  (playerAt(state, seat) ?? state.guests.find((g) => g.seat === seat))?.side;
export const giverOf = (state: Readonly<State>, side: Side) =>
  state.players.find((p) => p.side === side && p.giver) as Player;
/** Everybody who may vote for a team now. */
export const guessersOf = (state: Readonly<State>, side: Side): number[] => [
  ...state.players.filter((p) => p.side === side && !p.giver).map((p) => p.seat),
  ...state.guests.filter((g) => g.side === side).map((g) => g.seat),
];
export const totalOf = (state: Readonly<State>, side: Side) => state.tiles.filter((t) => t.mark === side).length;
export const leftOf = (state: Readonly<State>, side: Side) =>
  state.tiles.filter((t) => t.mark === side && !t.open).length;
export const clueNow = (state: Readonly<State>): Clue | null =>
  state.given ? (state.clues[state.clues.length - 1] as Clue) : null;
export const voteOf = (state: Readonly<State>, seat: number) => state.votes.find((v) => v.seat === seat)?.tile;
export const mayStop = (state: Readonly<State>) => state.opened > 0;

export const clueId = (state: Readonly<State>) => `c${state.turn}-${state.tries}`;
export const numberId = (state: Readonly<State>) => `n${state.turn}-${state.tries}`;
export const guessId = (state: Readonly<State>) => `g${state.turn}`;
export const PLAN_ID = "plan";

/** The largest number that makes sense: the words that the team still needs. */
export const numbersFor = (state: Readonly<State>) => Math.min(RULES.maxNumber, leftOf(state, state.side));

const GIVER = "giver:";

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const lang = nounLang(setup.lang);
  const usual = SIZES[setup.length];
  const slow = chosen(OPTIONS, setup.options).time === "double" ? 2 : 1;
  const size = { ...usual, clue: usual.clue * slow, guess: usual.guess * slow };
  const seen = setup.seen ?? [];
  const seats = splitTeams(rng, setup.seats);
  const first = shuffle(rng, [0, 1] as const)[0] as Side;
  const lots = shuffle(
    rng,
    seats.map((_, i) => i),
  );
  const players = seats.map(
    ({ id, name, bot, team }, i): Player => ({
      seat: id,
      name,
      bot,
      side: team as Side,
      giver: false,
      right: 0,
      wrong: 0,
      bang: 0,
      pushes: 0,
      pins: 0,
      lot: lots[i] as number,
    }),
  );
  // People before bots, and whoever has not given clues for the longest time comes first.
  for (const side of [0, 1]) {
    const [giver] = players
      .filter((p) => p.side === side)
      .sort(
        (a, b) =>
          Number(a.bot) - Number(b.bot) || seen.indexOf(GIVER + a.name) - seen.indexOf(GIVER + b.name) || a.lot - b.lot,
      );
    if (giver) giver.giver = true;
  }
  return {
    rng,
    lang,
    filter: setup.filter !== false,
    size,
    tiles: deal(rng, lang, size, first, seen),
    phase: "intro",
    age: 0,
    clock: RULES.intro,
    side: first,
    turn: 0,
    players,
    guests: [],
    word: null,
    refused: null,
    tries: 0,
    clues: [],
    given: false,
    opened: 0,
    votes: [],
    wanted: null,
    held: 0,
    last: null,
    ending: null,
    pushed: [],
    pins: [],
    winner: null,
    how: null,
  };
}

/** New words first, then those that were shown longest ago. No two on one board are related. */
function deal(rng: Rng, lang: Lang, size: Size, first: Side, seen: readonly string[]): Tile[] {
  const short = nouns(lang).filter((n) => n.word.length <= RULES.maxWord);
  const when = new Map(seen.map((id, i) => [id, i]));
  const deck = shuffle(rng, short).sort((a, b) => (when.get(a.id) ?? -1) - (when.get(b.id) ?? -1));
  const count = size.columns * size.rows;
  const picked: typeof deck = [];
  for (const noun of deck) {
    if (picked.length === count) break;
    if (!picked.some((p) => isRelated(p.word, noun.word, lang))) picked.push(noun);
  }
  const marks: Mark[] = [
    ...Array.from({ length: size.first }, () => first),
    ...Array.from({ length: size.first - 1 }, () => otherSide(first)),
    BOILER,
  ];
  while (marks.length < count) marks.push(NOBODY);
  const lot = shuffle(rng, marks);
  return shuffle(rng, picked).map(({ id, word }, i) => ({ id, word, mark: lot[i] as Mark, open: false }));
}

/** Why a word cannot be the clue, or null when it can. */
export function checkClue(state: Readonly<State>, raw: string): Refusal | null {
  const word = raw.trim();
  if (!/^[\p{L}\p{M}\p{N}'’-]{2,}$/u.test(word) || !/\p{L}/u.test(word)) return { why: "oneWord" };
  if (state.filter && isRude(word)) return { why: "rude" };
  const close = state.tiles.find((t) => !t.open && isRelated(t.word, word, state.lang));
  return close ? { why: "close", word: close.word } : null;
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
      // The number can be left out in a hurry, a word cannot.
      if (state.word) give(state, state.word, 1, emit);
      else endTurn(state, "silent", emit);
      return;
    case "guess":
      countVotes(state, emit);
      return;
    case "open":
      if (state.clock > 0) return;
      if (state.how) {
        enter(state, "over", 0);
        return;
      }
      if (state.ending) {
        endTurn(state, state.ending, emit);
        return;
      }
      enter(state, "guess", Math.max(RULES.more, state.held));
      state.held = 0;
      return;
    case "turn":
      if (state.clock > 0) return;
      if (state.turn + 1 >= state.size.turns) {
        lastTrain(state);
        return;
      }
      state.turn++;
      state.side = otherSide(state.side);
      startTurn(state, emit);
      return;
  }
}

/** Phones without a seat help the smaller team, and stay with it. */
function welcome(state: State, inputs: readonly Input[]): void {
  if (state.guests.some((g) => !inputs[g.seat])) {
    state.guests = state.guests.filter((g) => inputs[g.seat]);
    state.votes = state.votes.filter((v) => sideOf(state, v.seat) !== undefined);
  }
  inputs.forEach((_, seat) => {
    if (sideOf(state, seat) !== undefined) return;
    const [a, b] = ([0, 1] as const).map((side) => guessersOf(state, side).length) as [number, number];
    state.guests.push({ seat, side: a <= b ? 0 : 1 });
  });
}

function startTurn(state: State, emit: Emit): void {
  state.word = null;
  state.refused = null;
  state.tries = 0;
  state.given = false;
  state.opened = 0;
  state.votes = [];
  state.wanted = null;
  state.held = 0;
  state.last = null;
  state.ending = null;
  state.pushed = [];
  enter(state, "clue", state.size.clue);
  const giver = giverOf(state, state.side);
  emit({ type: "clue", seat: giver.seat, buzz: [giver.seat], power: 0.6 });
}

function act(state: State, seat: number, action: Action, emit: Emit): void {
  const side = sideOf(state, seat);
  if (side === undefined) return;
  const mine = side === state.side;
  const giver = playerAt(state, seat)?.giver === true;
  if (state.phase === "clue" && mine && giver) {
    write(state, seat, action, emit);
    return;
  }
  if (action.type !== "card") return;
  if (state.phase === "guess" && mine && !giver && action.id === guessId(state)) {
    vote(state, seat, action.card, emit);
    return;
  }
  if (action.id !== PLAN_ID) return;
  if (action.card === "") {
    push(state, seat, emit);
    return;
  }
  pin(state, seat, tileOf(state, action.card));
}

const tileOf = (state: Readonly<State>, key: string) => {
  const tile = state.tiles.findIndex((t) => t.id === key);
  return tile >= 0 && !state.tiles[tile]?.open ? tile : null;
};

function write(state: State, seat: number, action: Action, emit: Emit): void {
  if (action.type === "text" && !action.draft && action.id === clueId(state) && !state.word) {
    state.refused = checkClue(state, action.value);
    if (state.refused) {
      state.tries++;
      emit({ type: "refused", seat, buzz: [seat] });
    } else state.word = action.value.trim();
  } else if (action.type === "choice" && action.id === numberId(state) && state.word) {
    const most = numbersFor(state);
    if (action.value < most) give(state, state.word, action.value + 1, emit);
    else if (action.value === most) {
      state.word = null;
      state.tries++;
    }
  }
}

function give(state: State, word: string, number: number, emit: Emit): void {
  state.clues.push({ side: state.side, word, number, found: 0 });
  state.given = true;
  state.word = null;
  enter(state, "guess", state.size.guess);
  emit({ type: "given", text: word, buzz: guessersOf(state, state.side) });
}

function vote(state: State, seat: number, card: string, emit: Emit): void {
  const tile = card === "" ? (mayStop(state) ? STOP : null) : tileOf(state, card);
  if (tile === null) return;
  const before = voteOf(state, seat);
  state.votes = state.votes.filter((v) => v.seat !== seat);
  // A second tap takes the vote back.
  if (before !== tile) state.votes.push({ seat, tile });
  emit({ type: "vote", seat });
}

/** Anybody who waits may ask the clue giver to hurry, once in each turn. */
export const mayPush = (state: Readonly<State>, seat: number) =>
  state.phase === "clue" && !state.pushed.includes(seat) && giverOf(state, state.side).seat !== seat;

function push(state: State, seat: number, emit: Emit): void {
  if (!mayPush(state, seat)) return;
  state.pushed.push(seat);
  const p = playerAt(state, seat);
  if (p) p.pushes++;
  emit({ type: "push", seat });
  const waiting = state.players.length + state.guests.length - 1;
  if (state.pushed.length * 2 > waiting) state.clock = Math.min(state.clock, RULES.hurried);
}

function pin(state: State, seat: number, tile: number | null): void {
  if (tile === null) return;
  const before = state.pins.length;
  state.pins = state.pins.filter((v) => v.seat !== seat || v.tile !== tile);
  if (state.pins.length < before) return;
  state.pins.push({ seat, tile });
  const p = playerAt(state, seat);
  if (p) p.pins++;
}

function countVotes(state: State, emit: Emit): void {
  const guessers = guessersOf(state, state.side);
  const counts = new Map<number, number>();
  for (const { tile } of state.votes) counts.set(tile, (counts.get(tile) ?? 0) + 1);
  const wanted = [...counts].find(([, n]) => n * 2 > guessers.length)?.[0] ?? null;
  if (wanted !== state.wanted) {
    state.wanted = wanted;
    state.held = 0;
  } else if (wanted !== null) state.held += STEP;
  if (wanted !== null && (state.held >= RULES.settle || state.clock <= 0)) {
    decide(state, wanted, emit);
    return;
  }
  if (state.clock > 0) return;
  // Time is up: the word with the most votes opens, and a tie ends the turn.
  const most = Math.max(0, ...counts.values());
  const top = [...counts].filter(([, n]) => n === most).map(([tile]) => tile);
  if (top.length === 1) decide(state, top[0] as number, emit);
  else endTurn(state, "late", emit);
}

function decide(state: State, tile: number, emit: Emit): void {
  if (tile === STOP) endTurn(state, "stop", emit);
  else openTile(state, tile, emit);
}

function openTile(state: State, at: number, emit: Emit): void {
  const tile = state.tiles[at] as Tile;
  const clue = clueNow(state) as Clue;
  tile.open = true;
  state.last = at;
  const right = tile.mark === state.side;
  for (const { seat, tile: voted } of state.votes) {
    const p = playerAt(state, seat);
    if (!p || voted !== at) continue;
    if (right) p.right++;
    else p.wrong++;
    if (tile.mark === BOILER) p.bang++;
  }
  const timeLeft = state.clock;
  state.votes = [];
  state.wanted = null;
  state.pins = state.pins.filter((v) => v.tile !== at);
  state.opened++;
  if (right) clue.found++;
  else state.ending = "wrong";
  if (right && state.opened >= clue.number + RULES.extra) state.ending = "full";
  if (tile.mark === BOILER) finish(state, otherSide(state.side), "boiler");
  else for (const side of [0, 1] as const) if (leftOf(state, side) === 0) finish(state, side, "all");
  enter(state, "open", state.how ? RULES.end : RULES.open);
  // Until the next guess this holds the rest of the time.
  state.held = timeLeft;
  emit({
    type: tile.mark === BOILER ? "bang" : right ? "right" : "wrong",
    text: tile.word,
    power: right ? 0.4 : 0.9,
    buzz: guessersOf(state, state.side),
  });
}

function endTurn(state: State, ending: NonNullable<State["ending"]>, emit: Emit): void {
  state.ending = ending;
  state.votes = [];
  state.wanted = null;
  enter(state, "turn", RULES.turn);
  emit({ type: "turn", text: ending });
}

function finish(state: State, winner: Side, how: NonNullable<State["how"]>): void {
  state.winner = winner;
  state.how = how;
}

/** Nobody has finished in time. Fewer words to go wins, and if that is equal, more words found. */
function lastTrain(state: State): void {
  const [a, b] = [leftOf(state, 0), leftOf(state, 1)];
  const more: Side = totalOf(state, 0) > totalOf(state, 1) ? 0 : 1;
  finish(state, a === b ? more : a < b ? 0 : 1, "last-train");
  state.last = null;
  enter(state, "open", RULES.end);
}

export const shown = (state: Readonly<State>): string[] => [
  ...state.tiles.map((t) => t.id),
  ...state.players.filter((p) => p.giver && !p.bot).map((p) => GIVER + p.name),
];

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over" || state.winner === null) return null;
  const at = (seat: number) => playerAt(state, seat) as Player;
  /** Words of the team that this player helped to find. */
  const helped = (p: Player) => {
    if (!p.giver) return p.right;
    const guessers = state.players.filter((o) => o.side === p.side && !o.giver).length;
    return state.clues.filter((c) => c.side === p.side).reduce((sum, c) => sum + c.found, 0) / Math.sqrt(guessers);
  };
  const awards = giveAwards(
    state.players.map((p) => p.seat),
    [
      { id: "boiler", value: (s) => at(s).bang },
      { id: "signaller", value: (s) => (at(s).giver ? helped(at(s)) : 0) },
      { id: "sharpEars", value: (s) => at(s).right },
      { id: "wrongTrack", value: (s) => at(s).wrong },
      { id: "whistle", value: (s) => at(s).pushes },
      { id: "planner", value: (s) => at(s).pins },
    ],
    "windowSeat",
  );
  return rank(
    state.players.map((p) => {
      const won = p.side === state.winner;
      const found = totalOf(state, p.side) - leftOf(state, p.side);
      return {
        seat: p.seat,
        // The boiler costs a team all its words.
        score: state.how === "boiler" && !won ? 0 : found,
        tiebreak: (won ? 1000 : 0) + helped(p) + p.lot / 100,
        award: awards.get(p.seat) as string,
        team: { id: TEAMS[p.side].id, won },
      };
    }),
  );
}
