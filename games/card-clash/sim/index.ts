import {
  createRng,
  type Emit,
  giveAwards,
  type Input,
  type MatchSetup,
  type Result,
  type Rng,
  rank,
  STEP,
  shuffle,
} from "@gamerr/kit";
import { RULES } from "./rules.ts";

export type Phase = "intro" | "play" | "score" | "over";

export interface Player {
  seat: number;
  /** Cards by number. `hourOf` says what is on them. */
  hand: number[];
  /** The card that goes to the clock at the next strike, if it can. */
  ready: number | null;
  /** Taps since the cards on the clock last changed that could have been a guess. */
  guesses: number;
  /** Cards in this hand that everyone has seen. */
  seen: number[];
  score: number;
  /** Points of the last deal. */
  gained: number;
  /** When this hand reached its present size by shrinking, in seconds of the deal. */
  shrunkAt: number;
  /** Decides what nothing else can. */
  lot: number;
  stood: number;
  knocks: number;
  knocked: number;
  plays: number;
  left: number;
}

export interface TableCard {
  card: number;
  seat: number;
  hour: number;
}

export interface State {
  seed: number;
  rng: Rng;
  phase: Phase;
  /** Seconds left in this phase. In play it is the time left in the deal. */
  clock: number;
  deals: number;
  /** Counts the deals from 0, play-offs included. */
  deal: number;
  playoff: number;
  /** Seats that hold cards. All of them, except in a play-off. */
  active: number[];
  /** Where the hand of the clock points, 1 to 12. */
  hour: number;
  /** Cards that lie on the clock until the next strike. Until then a match knocks them back. */
  table: TableCard[];
  /** Cards that were just knocked back. They cannot knock until the clock strikes. */
  dizzy: number[];
  draw: number[];
  gone: number[];
  /** Seconds to the next strike, and how long this beat is in all. */
  beat: number;
  beatLength: number;
  /** Goes up whenever the clock or the cards on it change. */
  turn: number;
  players: Player[];
  /** Whose last card stood in this deal. */
  winners: number[];
}

/** 1 to 12, or 0 for a cuckoo. */
export function hourOf(state: Readonly<State>, card: number): number {
  const hour = Math.floor(card / copiesOf(state)) + 1;
  return hour > RULES.hours ? 0 : hour;
}

const crowded = (state: Readonly<State>) => state.players.length >= RULES.crowd;
export const copiesOf = (state: Readonly<State>) => (crowded(state) ? RULES.crowdCopies : RULES.copies);
const deckSize = (state: Readonly<State>) =>
  copiesOf(state) * RULES.hours + (crowded(state) ? RULES.crowdCuckoos : RULES.cuckoos);

/** Hours from the hand to a card, going forwards. A cuckoo is always there. */
export function distance(state: Readonly<State>, card: number): number {
  const hour = hourOf(state, card);
  return hour === 0 ? 0 : (hour - state.hour + RULES.hours) % RULES.hours;
}

export const inReach = (state: Readonly<State>, card: number) => distance(state, card) <= RULES.reach;

export const playerAt = (state: Readonly<State>, seat: number) => state.players.find((p) => p.seat === seat);

/** True while somebody's last card is on the clock. Then only a match may be played. */
export const isStanding = (state: Readonly<State>) =>
  state.phase === "play" && state.table.some((t) => playerAt(state, t.seat)?.hand.length === 0);

/** True for a player who tapped too many cards in the hope of a match. */
export const isFlustered = (player: Readonly<Player>) => player.guesses > RULES.freeTaps;

/** True when this card would knock a rival's card off the clock right now. */
export const canKnock = (state: Readonly<State>, seat: number, card: number) =>
  distance(state, card) === 0 && !state.dizzy.includes(card) && state.table.some((t) => t.seat !== seat);

export const isLastDeal = (state: Readonly<State>) => state.deal === state.deals - 1 && state.deals > 1;

/** The seat that leads the match alone, or -1. */
export function leader(state: Readonly<State>): number {
  const top = Math.max(...state.players.map((p) => p.score));
  const best = state.players.filter((p) => p.score === top);
  return top > 0 && best.length === 1 ? (best[0] as Player).seat : -1;
}

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const lots = shuffle(
    rng,
    setup.seats.map((_, i) => i),
  );
  const state: State = {
    seed: setup.seed,
    rng,
    phase: "intro",
    clock: 0,
    deals: setup.length === "quick" ? 1 : setup.seats.length === 2 ? RULES.duelDeals : RULES.deals,
    deal: 0,
    playoff: 0,
    active: [],
    hour: RULES.hours,
    table: [],
    dizzy: [],
    draw: [],
    gone: [],
    beat: 0,
    beatLength: RULES.beatFrom,
    turn: 0,
    winners: [],
    players: setup.seats.map(({ id }, i) => ({
      seat: id,
      hand: [],
      ready: null,
      guesses: 0,
      seen: [],
      score: 0,
      gained: 0,
      shrunkAt: 0,
      lot: lots[i] as number,
      stood: 0,
      knocks: 0,
      knocked: 0,
      plays: 0,
      left: 0,
    })),
  };
  deal(
    state,
    state.players.map((p) => p.seat),
  );
  return state;
}

function deal(state: State, seats: number[]): void {
  const cards = shuffle(
    state.rng,
    Array.from({ length: deckSize(state) }, (_, i) => i),
  );
  state.phase = "intro";
  state.clock = RULES.intro;
  state.active = seats;
  state.table = [];
  state.dizzy = [];
  state.gone = [];
  state.winners = [];
  state.turn++;
  for (const p of state.players) {
    const base = state.playoff > 0 ? RULES.playoffHand : crowded(state) ? RULES.crowdHand : RULES.hand;
    p.hand = seats.includes(p.seat) ? sorted(cards.splice(0, base)) : [];
    p.ready = null;
    p.guesses = 0;
    p.seen = [];
    p.gained = 0;
    p.shrunkAt = 0;
  }
  state.draw = cards;
  state.hour = 1 + ((shuffle(state.rng, cards)[0] as number) % RULES.hours);
  state.beatLength = state.beat = RULES.beatFrom;
}

const sorted = (cards: number[]) => cards.sort((a, b) => a - b);

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  if (state.phase === "over") return;
  if (state.phase !== "play") {
    choose(state, inputs, emit);
    state.clock -= STEP;
    if (state.clock <= 0) next(state, emit);
    return;
  }
  knock(state, choose(state, inputs, emit), emit);
  // A last card on the clock may finish its count, however late it is.
  const standing = isStanding(state);
  if (!standing) state.clock -= STEP;
  state.beat -= STEP;
  if (state.beat <= 0) strike(state, emit);
  if (state.phase === "play" && state.clock <= 0 && !isStanding(state)) finish(state, emit);
}

/** Reads all taps. Cards that match a rival's card come back as knocks, the others get ready. */
function choose(state: State, inputs: readonly Input[], emit: Emit): { player: Player; card: number }[] {
  const knocks: { player: Player; card: number }[] = [];
  if (state.phase !== "play" && state.phase !== "intro") return knocks;
  for (const player of state.players) {
    for (const action of inputs[player.seat]?.actions ?? []) {
      if (action.type !== "card" || action.id !== dealId(state)) continue;
      const card = Number(action.card);
      if (action.card === "" || !player.hand.includes(card)) continue;
      if (state.phase === "play" && canKnock(state, player.seat, card) && !isFlustered(player)) {
        knocks.push({ player, card });
        break;
      }
      // Otherwise tapping every card would find the match without a look at the clock.
      if (!isStanding(state) && state.table.some((t) => t.seat !== player.seat)) player.guesses++;
      player.ready = player.ready === card ? null : card;
      if (player.ready !== null) emit({ type: "ready", seat: player.seat });
    }
  }
  return knocks;
}

export const dealId = (state: Readonly<State>) => `deal-${state.deal}`;

function knock(state: State, knocks: { player: Player; card: number }[], emit: Emit): void {
  if (knocks.length === 0) return;
  const seats = knocks.map((k) => k.player.seat);
  // Knocks in the same step all count, and none of them hits another.
  const hit = state.table.filter((t) => seats.some((seat) => seat !== t.seat));
  const before = isStanding(state);
  state.table = state.table.filter((t) => !hit.includes(t));
  for (const { player, card } of knocks) {
    put(state, player, card);
    player.knocks++;
  }
  for (const { seat, card } of hit) {
    const owner = playerAt(state, seat) as Player;
    const last = before && owner.hand.length === 0;
    owner.hand.push(card);
    state.dizzy.push(card);
    owner.seen.push(card);
    owner.knocked++;
    if (last) for (let i = 0; i < RULES.lastPenalty; i++) drawCard(state, owner);
    sorted(owner.hand);
    emit({ type: "knocked", seat, power: last ? 1 : 0.4, buzz: [seat] });
  }
  for (const seat of seats) emit({ type: "knock", seat, power: before ? 1 : 0.4 });
  startBeat(state, emit);
}

function drawCard(state: State, player: Player): void {
  if (state.draw.length === 0) {
    state.draw = shuffle(state.rng, state.gone);
    state.gone = [];
  }
  const card = state.draw.pop();
  if (card !== undefined) player.hand.push(card);
}

/** Moves a card from a hand to the clock. */
function put(state: State, player: Player, card: number): void {
  const hour = hourOf(state, card) || state.hour;
  player.hand = player.hand.filter((c) => c !== card);
  player.seen = player.seen.filter((c) => c !== card);
  if (player.ready === card) player.ready = null;
  player.plays++;
  player.shrunkAt = (state.playoff > 0 ? RULES.playoffTime : RULES.dealTime) - state.clock;
  state.table.push({ card, seat: player.seat, hour });
}

function startBeat(state: State, emit: Emit): void {
  for (const p of state.players) p.guesses = 0;
  state.turn++;
  const total = state.playoff > 0 ? RULES.playoffTime : RULES.dealTime;
  const late = 1 - Math.max(0, state.clock) / total;
  if (isStanding(state)) {
    state.beatLength = RULES.stand;
    for (const { seat } of state.table)
      if (playerAt(state, seat)?.hand.length === 0) emit({ type: "standing", seat, buzz: state.active });
  } else state.beatLength = RULES.beatFrom + (RULES.beatTo - RULES.beatFrom) * late;
  state.beat = state.beatLength;
}

/** The clock strikes: what lies on it is safe, and the nearest cards that are ready go next. */
function strike(state: State, emit: Emit): void {
  state.winners = state.table.filter((t) => playerAt(state, t.seat)?.hand.length === 0).map((t) => t.seat);
  state.gone.push(...state.table.map((t) => t.card));
  const wasEmpty = state.table.length === 0;
  state.table = [];
  state.dizzy = [];
  if (state.winners.length > 0 || state.clock <= 0) {
    finish(state, emit);
    return;
  }
  const waiting = state.players.filter((p) => p.ready !== null && inReach(state, p.ready));
  if (waiting.length === 0) {
    state.hour = (state.hour % RULES.hours) + 1;
    state.turn++;
    state.beat = state.beatLength = RULES.idleBeat;
    emit({ type: "tick", power: wasEmpty ? 0.5 : 0.3 });
    return;
  }
  const near = Math.min(...waiting.map((p) => distance(state, p.ready as number)));
  const chosen = waiting.filter((p) => distance(state, p.ready as number) === near);
  state.hour = ((state.hour - 1 + near) % RULES.hours) + 1;
  for (const p of chosen) {
    put(state, p, p.ready as number);
    emit({ type: "play", seat: p.seat, power: near / RULES.reach });
  }
  startBeat(state, emit);
}

function finish(state: State, emit: Emit): void {
  const times = isLastDeal(state) ? RULES.lastTimes : 1;
  for (const p of state.players) {
    p.ready = null;
    if (state.playoff > 0) continue;
    const beaten = state.players.filter((o) => o.hand.length > p.hand.length).length;
    const stood = state.winners.includes(p.seat);
    p.gained = (beaten + (stood ? RULES.standPoints : 0)) * times;
    p.score += p.gained;
    p.left += p.hand.length;
    if (stood) p.stood++;
  }
  state.turn++;
  state.phase = "score";
  const more = state.playoff === 0 && state.deal < state.deals - 1;
  state.clock = more ? RULES.score : RULES.final;
  for (const seat of state.winners) emit({ type: "stood", seat, buzz: [seat] });
  if (state.winners.length === 0) emit({ type: "time" });
}

function next(state: State, emit: Emit): void {
  if (state.phase === "intro") {
    state.phase = "play";
    state.clock = state.playoff > 0 ? RULES.playoffTime : RULES.dealTime;
    state.beat = state.beatLength = RULES.beatFrom;
    emit({ type: "start" });
    return;
  }
  if (state.playoff === 0 && state.deal < state.deals - 1) {
    state.deal++;
    deal(
      state,
      state.players.map((p) => p.seat),
    );
    emit({ type: "deal" });
    return;
  }
  const tied = contenders(state);
  if (tied.length === 1 || state.playoff >= RULES.playoffs) {
    const winner = tied.sort((a, b) => a.lot - b.lot)[0] as Player;
    winner.lot = -1;
    state.phase = "over";
    return;
  }
  state.playoff++;
  state.deal++;
  deal(
    state,
    tied.map((p) => p.seat),
  );
  emit({ type: "playoff" });
}

/** Who can still win the match. After a play-off: its winners, or whoever was best when time ran out. */
function contenders(state: State): Player[] {
  if (state.playoff === 0) {
    const top = Math.max(...state.players.map((p) => p.score));
    return state.players.filter((p) => p.score === top);
  }
  const field = state.players.filter((p) => state.active.includes(p.seat));
  if (state.winners.length > 0) return field.filter((p) => state.winners.includes(p.seat));
  const fewest = Math.min(...field.map((p) => p.hand.length));
  const best = field.filter((p) => p.hand.length === fewest);
  const first = Math.min(...best.map((p) => p.shrunkAt));
  return best.filter((p) => p.shrunkAt === first);
}

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over") return null;
  const find = (seat: number) => playerAt(state, seat) as Player;
  const awards = giveAwards(
    state.players.map((p) => p.seat),
    [
      { id: "lastCardHero", value: (s) => find(s).stood },
      { id: "loudestKnocker", value: (s) => find(s).knocks },
      { id: "knockedAbout", value: (s) => find(s).knocked },
      { id: "busiestHands", value: (s) => find(s).plays },
      { id: "cardCollector", value: (s) => find(s).left },
    ],
    "goodSport",
  );
  return rank(
    state.players.map((p) => ({
      seat: p.seat,
      score: p.score,
      // The winner of a play-off, then more last cards, then fewer cards left, then the lot.
      tiebreak: (p.lot === -1 ? 1e6 : 0) + p.stood * 1e4 - p.left * 10 - p.lot,
      award: awards.get(p.seat) as string,
    })),
  );
}
