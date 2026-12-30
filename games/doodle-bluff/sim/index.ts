import {
  type Action,
  addStroke,
  continuesLine,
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
  shuffle,
} from "@gamerr/kit";
import { drawingOf } from "./parts.ts";
import { type Prompt, pickPrompts, promptOf, titleLang } from "./prompts.ts";
import { RULES } from "./rules.ts";
import { keyOf, saysTruth, tidy } from "./titles.ts";

export type Phase = "pick" | "draw" | "vote" | "reveal" | "duel" | "duelEnd" | "over";
export type Refusal = "true" | "rude" | "empty";

export interface Player {
  seat: number;
  name: string;
  bot: boolean;
  score: number;
  /** Points of the last drawing. */
  gained: number;

  /** The false title. */
  title: string | null;
  /** The game wrote it, because the player did not. */
  understudy: boolean;
  /** Typed, but not sent. */
  draft: string;
  sends: number;
  refused: Refusal | null;
  /** Index into `cards`. */
  vote: number | null;

  fooled: number;
  found: number;
  /** Players who found the truth in this player's own drawings. */
  understood: number;
  /** How much this player drew, in numbers. */
  drew: number;
  /** Titles that this player believed. */
  believed: number;
  changes: number;
  /** Decides what is still equal after everything else. */
  lot: number;
}

export interface Card {
  text: string;
  truth: boolean;
  /** Seats. Empty for the truth and for titles by the game itself. */
  authors: number[];
}

export interface State {
  rng: Rng;
  filter: boolean;
  /** The language of the titles, which everybody reads. */
  lang: Lang;
  /** Seats, one for each round. */
  artists: number[];
  /** Prompt ids: two for each round, then the ones for duels. */
  offers: string[];
  /** The prompt that each round took. */
  taken: string[];
  round: number;
  phase: Phase;
  /** Seconds since the phase began. */
  age: number;
  /** Seconds left. Runs a little below zero, see `RULES.grace`. */
  clock: number;
  drawSeconds: number;
  players: Player[];
  page: Drawing;
  /** Lines that the artist has added during the vote. */
  extra: number;
  /** The false titles of the pack, shuffled. The first ones belong to the writers, in order. */
  lies: string[];
  cards: Card[];
  /** The order in which cards fall in the reveal. The truth is the last one. */
  order: number[];
  /** A number for this round, for the moods of bots. */
  salt: number;
  duel: { count: number; tied: number[]; out: number[]; winner: number | null };
}

export const rounds = (state: Readonly<State>): number => state.artists.length;

/** The artist of this round, or null in a duel, where the wall draws by itself. */
export const artistOf = (state: Readonly<State>): number | null =>
  state.duel.count > 0 ? null : (state.artists[state.round] as number);

/** The two secrets that the artist may choose from. */
export const offersNow = (state: Readonly<State>): [string, string] =>
  state.offers.slice(state.round * 2, state.round * 2 + 2) as [string, string];

/** The secret of this drawing. Only for the artist's phone, the referee, and everyone after the reveal. */
export const secret = (state: Readonly<State>): Prompt =>
  promptOf(
    (state.duel.count > 0
      ? state.offers[rounds(state) * 2 + state.duel.count - 1]
      : (state.taken[state.round] ?? offersNow(state)[0])) as string,
  );

export const isLast = (state: Readonly<State>): boolean => state.round + 1 === rounds(state);

export const times = (state: Readonly<State>): number => (isLast(state) ? RULES.lastCounts : 1);

export const playerAt = (state: Readonly<State>, seat: number) => state.players.find((p) => p.seat === seat);

export const votersOf = (state: Readonly<State>, card: number): number[] =>
  state.players.filter((p) => p.vote === card).map((p) => p.seat);

/** Everyone but the artist. They write and vote. */
export const writers = (state: Readonly<State>): Player[] => state.players.filter((p) => p.seat !== artistOf(state));

/** The cards that this seat may choose. Its own title is missing. */
export const choicesFor = (state: Readonly<State>, seat: number): number[] =>
  state.cards.flatMap((card, i) => (card.authors.includes(seat) ? [] : [i]));

export const duelOpen = (state: Readonly<State>) => state.phase === "duel" && state.age >= RULES.duelRead;

/** How many cards have fallen at this moment of the reveal. All of them means that the truth is out. */
export const fallen = (state: Readonly<State>): number =>
  state.phase === "reveal"
    ? Math.max(
        0,
        Math.min(state.order.length, Math.floor((state.age - RULES.revealStart) / RULES.revealBeat + 1 + 1e-6)),
      )
    : 0;

/** When the points appear. */
export const payAt = (state: Readonly<State>): number =>
  RULES.revealStart + (state.order.length - 1) * RULES.revealBeat + RULES.revealPay;

export const hasAnswered = (state: Readonly<State>, p: Readonly<Player>): boolean => {
  if (state.phase === "draw") return p.title !== null;
  if (state.phase === "vote") return p.vote !== null;
  return false;
};

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const seats = setup.seats.map((s) => s.id);
  const quick = setup.length === "quick";
  const first = shuffle(rng, seats);
  const artists = quick
    ? first.slice(0, RULES.quickRounds)
    : seats.length <= RULES.smallGroup
      ? [...first, ...first]
      : first;
  const lots = shuffle(rng, seats);
  const state: State = {
    rng,
    filter: setup.filter !== false,
    lang: titleLang(setup.lang),
    artists,
    offers: pickPrompts(rng, artists.length * 2 + RULES.duels, setup.seen ?? []),
    taken: [],
    round: -1,
    phase: "pick",
    age: 0,
    clock: 0,
    drawSeconds: quick ? RULES.quickDraw : (RULES.draw[seats.length] as number),
    players: setup.seats.map(({ id, name, bot }) => ({
      seat: id,
      name,
      bot,
      score: 0,
      gained: 0,
      title: null,
      understudy: false,
      draft: "",
      sends: 0,
      refused: null,
      vote: null,
      fooled: 0,
      found: 0,
      understood: 0,
      drew: 0,
      believed: 0,
      changes: 0,
      lot: lots.indexOf(id),
    })),
    page: emptyDrawing(),
    extra: 0,
    lies: [],
    cards: [],
    order: [],
    salt: 0,
    duel: { count: 0, tied: [], out: [], winner: null },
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
  enter(state, "pick", RULES.pick);
  newPage(state);
  for (const p of state.players)
    Object.assign(p, {
      title: null,
      understudy: false,
      draft: "",
      sends: 0,
      refused: null,
      gained: 0,
    });
}

function newPage(state: State): void {
  state.page = emptyDrawing();
  state.extra = 0;
  state.cards = [];
  state.order = [];
  state.salt = randInt(state.rng, 2 ** 30);
  for (const p of state.players) p.vote = null;
}

/** Ids for answers. A new one for each new question, so that late answers to an old one do not count. */
export const pickId = (state: Readonly<State>) => `p${state.round}`;
export const drawId = (state: Readonly<State>) => `d${state.round}`;
export const writeId = (state: Readonly<State>, p: Readonly<Player>) => `w${state.round}-${p.sends}`;
export const voteId = (state: Readonly<State>) => `v${state.round}`;
export const duelId = (state: Readonly<State>) => `x${state.duel.count}`;

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  const before = state.age;
  state.age += STEP;
  state.clock -= STEP;
  switch (state.phase) {
    case "pick":
      eachAction(state, inputs, (p, action) => {
        if (action.type !== "choice" || action.id !== pickId(state) || p.seat !== artistOf(state)) return;
        state.taken[state.round] ??= offersNow(state)[action.value] as string;
      });
      if (state.taken[state.round] === undefined && state.clock > -RULES.grace) return;
      startDrawing(state, emit);
      return;
    case "draw":
      eachAction(state, inputs, (p, action) => {
        if (p.seat === artistOf(state)) draw(state, p, action, emit);
        else write(state, p, action, emit);
      });
      if (state.clock <= -RULES.grace) hang(state, emit);
      return;
    case "vote":
      eachAction(state, inputs, (p, action) => {
        if (p.seat === artistOf(state)) {
          draw(state, p, action, emit);
          return;
        }
        if (action.type !== "choice" || action.id !== voteId(state) || p.vote !== null) return;
        const card = choicesFor(state, p.seat)[action.value];
        if (card === undefined) return;
        p.vote = card;
        emit({ type: "answered", seat: p.seat });
      });
      if (allVoted(state)) reveal(state, emit);
      return;
    case "reveal": {
      const now = fallen(state);
      if (before < payAt(state) && state.age >= payAt(state)) emit({ type: "pay" });
      const last = fallen({ ...state, age: before });
      if (now > last) {
        const card = state.cards[state.order[now - 1] as number] as Card;
        emit({
          type: card.truth ? "truth" : "lie",
          ...(card.authors[0] === undefined ? {} : { seat: card.authors[0] }),
          buzz: card.truth ? votersOf(state, state.order[now - 1] as number) : [...card.authors],
        });
      }
      if (state.clock > 0) return;
      if (!isLast(state)) {
        startRound(state);
        emit({ type: "round" });
      } else finish(state, emit);
      return;
    }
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

function startDrawing(state: State, emit: Emit): void {
  state.taken[state.round] ??= offersNow(state)[0];
  state.lies = shuffle(state.rng, inLang(secret(state).words, state.lang).lies).map((lie) => tidy(lie, state.lang));
  enter(state, "draw", state.drawSeconds);
  emit({ type: "draw", buzz: state.players.map((p) => p.seat) });
}

function draw(state: State, p: Player, action: Action, emit: Emit): void {
  if (action.type !== "stroke" || action.id !== drawId(state)) return;
  const { page } = state;
  if (state.phase === "vote") {
    if (action.points.length === 0) return;
    if (!continuesLine(page, action.points)) {
      if (state.extra >= RULES.extraLines) return;
      state.extra++;
      emit({ type: "extra", seat: p.seat });
    }
  }
  const before = page.ink;
  if (addStroke(page, action.points) && action.points.length === 0) emit({ type: "clear" });
  p.drew += Math.max(0, page.ink - before);
}

function write(state: State, p: Player, action: Action, emit: Emit): void {
  if (action.type !== "text" || action.id !== writeId(state, p) || p.sends >= RULES.sends) return;
  if (action.draft) {
    p.draft = action.value;
    return;
  }
  p.sends++;
  p.draft = "";
  const { text, refused } = check(state, action.value);
  p.refused = refused;
  if (refused) {
    emit({ type: "refused", seat: p.seat, buzz: [p.seat] });
    return;
  }
  if (p.title !== null) p.changes++;
  p.title = text;
  emit({ type: "answered", seat: p.seat });
}

function check(state: Readonly<State>, raw: string): { text: string; refused: Refusal | null } {
  const text = tidy(raw, state.lang);
  if (!text) return { text, refused: "empty" };
  if (state.filter && (isRude(raw) || isRude(text))) return { text, refused: "rude" };
  return { text, refused: saysTruth(text, secret(state)) ? "true" : null };
}

/** Collects all titles, fills up with titles of the game, and shuffles. */
function hang(state: State, emit: Emit): void {
  const cards: Card[] = [
    { text: tidy(inLang(secret(state).words, state.lang).text, state.lang), truth: true, authors: [] },
  ];
  const find = (text: string) => cards.find((c) => keyOf(c.text) === keyOf(text));
  for (const p of writers(state)) {
    if (p.title === null) {
      // Time ran out while they were typing.
      const last = check(state, p.draft);
      if (!last.refused) p.title = last.text;
    }
    if (p.title === null) continue;
    const same = find(p.title);
    if (same) same.authors.push(p.seat);
    else cards.push({ text: p.title, truth: false, authors: [p.seat] });
  }
  const spare = state.lies.filter((lie) => !find(lie));
  for (const p of writers(state)) {
    if (p.title !== null) continue;
    p.title = spare.shift() as string;
    p.understudy = true;
    cards.push({ text: p.title, truth: false, authors: [p.seat] });
  }
  while (cards.length < RULES.titles) cards.push({ text: spare.shift() as string, truth: false, authors: [] });
  state.cards = shuffle(state.rng, cards);
  enter(state, "vote", RULES.vote);
  emit({ type: "vote", buzz: writers(state).map((p) => p.seat) });
}

/** Shortens the clock when others wait, and says whether the vote has ended. */
function allVoted(state: State): boolean {
  const voters = writers(state);
  const missing = voters.filter((p) => p.vote === null);
  if (missing.length === 0) state.clock = Math.min(state.clock, RULES.allDone - RULES.grace);
  else if (missing.length === 1 && voters.some((p) => !p.bot && p !== missing[0]))
    state.clock = Math.min(state.clock, RULES.lastVoter);
  return state.clock <= -RULES.grace;
}

/** Counts everything at once. The TV and the phones then show it piece by piece. */
function reveal(state: State, emit: Emit): void {
  const right = state.cards.findIndex((c) => c.truth);
  const artist = playerAt(state, artistOf(state) as number) as Player;
  const finders = votersOf(state, right).length;
  artist.gained = finders * (RULES.artist[state.players.length] as number);
  artist.understood += finders;
  for (const p of writers(state)) {
    p.gained = p.vote === right ? RULES.truth : 0;
    if (p.vote === right) p.found++;
    else if (p.vote !== null) p.believed++;
  }
  state.cards.forEach((card, i) => {
    const believers = votersOf(state, i).length;
    for (const seat of card.authors) {
      const p = playerAt(state, seat) as Player;
      p.fooled += believers;
      p.gained += believers * (p.understudy ? RULES.understudy : RULES.believed);
    }
  });
  for (const p of state.players) {
    p.gained *= times(state);
    p.score += p.gained;
  }
  // The most believed lie falls last, just before the truth.
  const believed = (i: number) => votersOf(state, i).length;
  state.order = [
    ...shuffle(
      state.rng,
      state.cards.map((_, i) => i),
    )
      .filter((i) => i !== right && believed(i) > 0)
      .sort((a, b) => believed(a) - believed(b)),
    right,
  ];
  enter(state, "reveal", payAt(state) + RULES.revealEnd);
  emit({ type: "reveal" });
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
  newPage(state);
  const { text, lies } = inLang(secret(state).words, state.lang);
  state.cards = shuffle(state.rng, [text, ...shuffle(state.rng, lies).slice(0, 3)]).map((t) => ({
    text: tidy(t, state.lang),
    truth: t === text,
    authors: [],
  }));
  enter(state, "duel", RULES.duelRead + RULES.duel);
  emit({ type: "duel", buzz: [...state.duel.tied] });
}

/** Long lines are drawn in pieces of this many points. */
export const PIECE = 4;

/** Piece `n` of a drawing, as a phone would send it, or null after the last one. */
export function pieceOf(lines: readonly (readonly number[])[], n: number): number[] | null {
  let skip = n;
  for (const line of lines) {
    const parts = Math.max(1, Math.ceil((line.length / 2 - 1) / PIECE));
    if (skip < parts) return line.slice(skip * PIECE * 2, (skip * PIECE + PIECE + 1) * 2);
    skip -= parts;
  }
  return null;
}

function duel(state: State, inputs: readonly Input[], emit: Emit): void {
  const { duel, page } = state;
  if (page.pieces < Math.floor((state.age * RULES.duelPace) / PIECE)) {
    const next = pieceOf(drawingOf(secret(state).doodle), page.pieces);
    if (next) addStroke(page, next);
  }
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
    const left = duel.tied.filter((s) => !duel.out.includes(s));
    // Two right taps in the same step: the lot decides, never the seat.
    const lot = (seat: number) => playerAt(state, seat)?.lot ?? 0;
    if (right.length > 0) duel.winner = right.reduce((a, b) => (lot(b) > lot(a) ? b : a));
    else if (left.length === 1) duel.winner = left[0] as number;
  }
  if (duel.winner === null && duel.out.length < duel.tied.length && state.clock > -RULES.grace) return;
  enter(state, "duelEnd", RULES.duelEnd);
  emit({ type: "duelEnd", ...(duel.winner === null ? {} : { seat: duel.winner, buzz: [duel.winner] }) });
}

export const shown = (state: Readonly<State>): string[] => [
  ...state.taken,
  ...state.offers.slice(rounds(state) * 2, rounds(state) * 2 + state.duel.count),
];

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over") return null;
  const at = (seat: number) => playerAt(state, seat) as Player;
  const awards = giveAwards(
    state.players.map((p) => p.seat),
    [
      { id: "mammothLiar", value: (s) => at(s).fooled },
      { id: "truthSniffer", value: (s) => at(s).found },
      { id: "clearHand", value: (s) => at(s).understood },
      { id: "mostCharcoal", value: (s) => at(s).drew },
      { id: "secondThoughts", value: (s) => at(s).changes },
      { id: "believesAnything", value: (s) => at(s).believed },
    ],
    "goodSport",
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
