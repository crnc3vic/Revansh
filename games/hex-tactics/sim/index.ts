import {
  createRng,
  type Emit,
  giveAwards,
  type Input,
  type MatchSetup,
  type Result,
  type Rng,
  rand,
  randInt,
  rank,
  STEP,
  shuffle,
} from "@gamerr/kit";
import { canReach, gnomeAt, route, spray, strike, walk } from "./fight.ts";
import { type Garden, plant } from "./garden.ts";
import { BUILDS, KINDS, type Kind, RULES } from "./rules.ts";

export type Phase = "intro" | "vote" | "bench" | "plan" | "settle" | "act" | "guess" | "reveal" | "over";
export type Beat = "walk" | "spray" | "hit" | "score";

export interface Gnome {
  /** Its place in `state.gnomes`. */
  id: number;
  seat: number;
  slot: number;
  kind: Kind;
  health: number;
  /** Its cell, or -1 while it is at home. */
  at: number;
  /** Its cell when this beat began. */
  from: number;
  /** Cells still to walk. */
  path: number[];
  /** The cell that it bounced off in this beat, or -1. */
  bumped: number;
  bumps: number;
  wet: boolean;
  /** Seats that hit or pushed it this round. */
  hurtBy: number[];
}

export interface Secret {
  kind: "grudge" | "admirer";
  /** Seat of the player it is about. */
  mark: number;
  /** Knockouts of the mark so far. */
  count: number;
  done: boolean;
  guessed: boolean;
}

export interface Player {
  seat: number;
  name: string;
  /** A person at the start. Only people vote, unless there are none. */
  person: boolean;
  /** Which of the garden's homes. */
  home: number;
  score: number;
  /** Points won in this round so far. */
  gain: number;
  /** The gnome that the phone shows. */
  slot: number;
  /** Per gnome: a cell, or for one at home the place of a kind in KINDS. -1 is no order. */
  orders: number[];
  ready: boolean;
  /** The answer to the question of this phase, or -1. */
  answer: number;
  secret: Secret | null;
  lot: number;
  knockouts: number;
  splashes: number;
  lost: number;
  bedPoints: number;
  raids: number;
}

export interface State {
  rng: Rng;
  /** Never changes in a match. */
  salt: number;
  garden: Garden;
  players: Player[];
  gnomes: Gnome[];
  length: "quick" | "full";
  secrets: boolean;
  phase: Phase;
  /** Seconds left in this phase, or in this beat. */
  clock: number;
  /** Length of this phase or beat. */
  span: number;
  /** From 1. */
  round: number;
  rounds: number;
  beat: Beat;
  tick: number;
  secretsPaid: boolean;
}

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const salt = Math.floor(rand(rng) * 2 ** 31);
  const garden = plant(setup.seats.length, rng);
  const homes = shuffle(
    rng,
    garden.homes.map((_, i) => i),
  );
  const people = setup.seats.some((s) => !s.bot);
  const players = setup.seats.map(
    ({ id, name, bot }, i): Player => ({
      seat: id,
      name,
      person: !people || !bot,
      home: homes[i] as number,
      score: 0,
      gain: 0,
      slot: 0,
      orders: Array.from({ length: RULES.gnomes }, () => -1),
      ready: false,
      answer: -1,
      secret: null,
      lot: rand(rng),
      knockouts: 0,
      splashes: 0,
      lost: 0,
      bedPoints: 0,
      raids: 0,
    }),
  );
  const state: State = {
    rng,
    salt,
    garden,
    players,
    gnomes: [],
    length: setup.length,
    secrets: false,
    phase: "intro",
    clock: RULES.intro,
    span: RULES.intro,
    round: 1,
    rounds: RULES.rounds[setup.length],
    beat: "walk",
    tick: 0,
    secretsPaid: false,
  };
  // A quick match skips the questions: everybody leaves the same gnome at home.
  const bench = randInt(rng, KINDS.length);
  for (const p of players) {
    const cells = garden.homes[p.home] as [number, number, number];
    KINDS.filter((_, i) => i !== bench).forEach((kind, slot) => {
      state.gnomes.push({
        id: state.gnomes.length,
        seat: p.seat,
        slot,
        kind,
        health: BUILDS[kind].health,
        at: cells[slot] as number,
        from: cells[slot] as number,
        path: [],
        bumped: -1,
        bumps: 0,
        wet: false,
        hurtBy: [],
      });
    });
  }
  return state;
}

export const playerOf = (state: Readonly<State>, seat: number): Player | undefined =>
  state.players.find((p) => p.seat === seat);

export const gnomesOf = (state: Readonly<State>, seat: number): Gnome[] => state.gnomes.filter((g) => g.seat === seat);

export const isLast = (state: Readonly<State>): boolean => state.round >= state.rounds;
export const isExtra = (state: Readonly<State>): boolean => state.round > RULES.rounds[state.length];

/** Rivals in seat order. The answers to "whose secret is about you?" are places in this list. */
export const rivalsOf = (state: Readonly<State>, seat: number): number[] =>
  state.players.filter((p) => p.seat !== seat).map((p) => p.seat);

/** Changes with every new thing that a phone asks, so that late answers are dropped. */
export const askId = (state: Readonly<State>): string => `${state.phase}${state.round}`;

const enter = (state: State, phase: Phase, clock: number) => {
  state.phase = phase;
  state.clock = state.span = clock;
};

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  for (const p of state.players) {
    for (const action of inputs[p.seat]?.actions ?? []) {
      if (!("id" in action) || action.id !== askId(state)) continue;
      if (action.type === "choice") choose(state, p, action.value);
      if (action.type === "card" && state.phase === "plan") order(state, p, action.card, emit);
    }
  }
  state.clock = Math.max(0, state.clock - STEP);
  const up = state.clock <= 0;
  const answered = state.players.every((p) => p.answer >= 0);
  switch (state.phase) {
    case "intro":
      if (!up) return;
      if (state.length === "quick") plan(state, emit);
      else if (state.players.length > 2) enter(state, "vote", RULES.vote);
      else enter(state, "bench", RULES.bench);
      return;
    case "vote":
      if (!up && !state.players.every((p) => p.answer >= 0 || !p.person)) return;
      countVotes(state);
      enter(state, "bench", RULES.bench);
      return;
    case "bench":
      if (!up && !answered) return;
      fieldGnomes(state);
      plan(state, emit);
      return;
    case "plan":
      if (enoughReady(state)) state.clock = Math.min(state.clock, RULES.hurry);
      if (!up && !state.players.every((p) => p.ready)) return;
      enter(state, "settle", RULES.settle);
      emit({ type: "march" });
      return;
    case "settle":
      if (up) act(state, emit);
      return;
    case "act":
      if (up) nextBeat(state, emit);
      return;
    case "guess":
      if (!up && !answered) return;
      paySecrets(state);
      enter(state, "reveal", RULES.reveal);
      emit({ type: "reveal" });
      return;
    case "reveal":
      if (up) finish(state, emit);
      return;
    case "over":
      return;
  }
}

/** Half of the people are ready. Bots do not count, because they are quick. */
function enoughReady(state: Readonly<State>): boolean {
  const people = state.players.filter((p) => p.person);
  return people.filter((p) => p.ready).length * 2 >= people.length;
}

function choose(state: State, p: Player, value: number): void {
  if (p.answer >= 0) return;
  const count = { vote: 2, bench: KINDS.length, guess: state.players.length - 1 }[state.phase as string];
  if (count !== undefined && value < count) p.answer = value;
}

/** A tap on the phone: "" is Ready, "g1" shows a gnome, "1:23" gives gnome 1 an order. */
function order(state: State, p: Player, card: string, emit: Emit): void {
  if (card === "") {
    p.ready = !p.ready;
    if (p.ready) emit({ type: "ready", seat: p.seat });
    return;
  }
  const own = gnomesOf(state, p.seat);
  const pick = /^g(\d)$/.exec(card);
  if (pick) {
    if (own[Number(pick[1])]) p.slot = Number(pick[1]);
    return;
  }
  const give = /^(\d):(\d{1,3})$/.exec(card);
  const gnome = own[Number(give?.[1] ?? -1)];
  if (!give || !gnome) return;
  const value = Number(give[2]);
  if (gnome.at < 0) {
    if (value >= KINDS.length) return;
  } else {
    // A cell can have one gnome of mine, so a tap on a taken one shows who takes it.
    const taken = own.find((g) => g !== gnome && g.at >= 0 && goalOf(p, g) === value);
    if (taken) {
      p.slot = taken.slot;
      return;
    }
    if (!canReach(state, gnome, value)) return;
  }
  p.orders[gnome.slot] = value;
  p.ready = false;
  const open = own.find((g) => p.orders[g.slot] === -1);
  if (open) p.slot = open.slot;
}

/** Where a gnome will stand if nobody gets in its way. */
export const goalOf = (p: Readonly<Player>, g: Readonly<Gnome>): number =>
  (p.orders[g.slot] as number) >= 0 ? (p.orders[g.slot] as number) : g.at;

function countVotes(state: State): void {
  const votes = state.players.filter((p) => p.person && p.answer >= 0);
  // A tie means no: the plain game is the easier one to learn.
  state.secrets = votes.filter((p) => p.answer === 1).length * 2 > votes.length;
  if (state.secrets) {
    // A ring: everybody is the mark of exactly one other player.
    const ring = shuffle(state.rng, state.players);
    ring.forEach((p, i) => {
      p.secret = {
        kind: rand(state.rng) < 0.5 ? "grudge" : "admirer",
        mark: (ring[(i + 1) % ring.length] as Player).seat,
        count: 0,
        done: false,
        guessed: false,
      };
    });
  }
  for (const p of state.players) p.answer = -1;
}

function fieldGnomes(state: State): void {
  for (const p of state.players) {
    const bench = p.answer >= 0 ? p.answer : randInt(state.rng, KINDS.length);
    const kinds = KINDS.filter((_, i) => i !== bench);
    for (const g of gnomesOf(state, p.seat)) {
      g.kind = kinds[g.slot] as Kind;
      g.health = BUILDS[g.kind].health;
    }
    p.answer = -1;
  }
}

function plan(state: State, emit: Emit): void {
  const time = state.round === 1 && state.length === "full" ? RULES.firstPlan : RULES.plan[state.length];
  enter(state, "plan", time);
  for (const p of state.players) {
    p.orders.fill(-1);
    p.ready = false;
    p.gain = 0;
    p.slot = 0;
  }
  for (const g of state.gnomes) {
    g.from = g.at;
    g.bumped = -1;
    g.hurtBy = [];
  }
  emit({ type: isExtra(state) ? "extra" : isLast(state) ? "last" : "plan" });
}

function act(state: State, emit: Emit): void {
  for (const p of state.players)
    for (const g of gnomesOf(state, p.seat)) if (g.at >= 0) g.path = route(state, g, goalOf(p, g));
  state.phase = "act";
  state.beat = "walk";
  state.tick = 0;
  nextTick(state, emit);
}

const startBeat = (state: State, beat: Beat, time: number) => {
  state.beat = beat;
  state.clock = state.span = time;
  for (const g of state.gnomes) {
    g.from = g.at;
    g.bumped = -1;
  }
};

/** Three steps: walkers use the first two, the third is for frogs and for whoever had to wait for a friend. */
function nextTick(state: State, emit: Emit): void {
  while (state.tick < 3) {
    state.tick++;
    const last = state.tick === 3;
    if (!state.gnomes.some((g) => g.at >= 0 && g.path.length > 0 && (last || g.kind !== "frog"))) continue;
    startBeat(state, "walk", RULES.tick);
    walk(state, last, emit);
    return;
  }
  for (const g of state.gnomes) g.path = [];
  startBeat(state, "spray", RULES.spray);
  const before = JSON.stringify(state.gnomes);
  spray(state, emit);
  if (JSON.stringify(state.gnomes) === before) hit(state, emit);
}

function hit(state: State, emit: Emit): void {
  startBeat(state, "hit", RULES.hit);
  const before = JSON.stringify(state.gnomes);
  strike(state, emit);
  if (JSON.stringify(state.gnomes) === before) score(state, emit);
}

function nextBeat(state: State, emit: Emit): void {
  if (state.beat === "walk") nextTick(state, emit);
  else if (state.beat === "spray") hit(state, emit);
  else if (state.beat === "hit") score(state, emit);
  else endRound(state, emit);
}

function score(state: State, emit: Emit): void {
  startBeat(state, "score", RULES.score);
  const pay = (p: Player, points: number, cell: number) => {
    p.score += points;
    p.gain += points;
    emit({ type: "points", seat: p.seat, x: cell, power: points });
  };
  for (const bed of state.garden.beds) {
    const there = gnomeAt(state, bed.cell);
    if (there && there.seat !== bed.owner) {
      bed.owner = there.seat;
      emit({ type: "bed", seat: there.seat, x: bed.cell });
    }
    const owner = playerOf(state, bed.owner);
    if (!owner) continue;
    const points = bed.points * (isLast(state) ? RULES.lastRound : 1);
    owner.bedPoints += points;
    pay(owner, points, bed.cell);
  }
  // Everybody loses first and wins later, so two raids at once do not depend on who is first in the list.
  const raids = state.players.flatMap((victim) => {
    const home = (state.garden.homes[victim.home] as number[])[0] as number;
    const thief = gnomeAt(state, home);
    if (!thief || thief.seat === victim.seat) return [];
    return [{ victim, home, thief: playerOf(state, thief.seat) as Player, loot: Math.min(RULES.raid, victim.score) }];
  });
  for (const { victim, loot } of raids) {
    victim.score -= loot;
    victim.gain -= loot;
  }
  for (const { victim, thief, home, loot } of raids) {
    thief.raids++;
    emit({ type: "raid", seat: thief.seat, x: home, power: loot, buzz: [victim.seat, thief.seat] });
    if (loot > 0) pay(thief, loot, home);
  }
}

function endRound(state: State, emit: Emit): void {
  // Gnomes at home come back, as whatever their player picked.
  for (const p of state.players) {
    const cells = state.garden.homes[p.home] as [number, number, number];
    for (const g of gnomesOf(state, p.seat)) {
      // A gnome that was knocked out in this round has no order for coming back yet.
      if (g.at >= 0 || g.hurtBy.length > 0) continue;
      const spot = cells.find((c) => !gnomeAt(state, c));
      if (spot === undefined) continue;
      const pick = p.orders[g.slot] as number;
      if (pick >= 0) g.kind = KINDS[pick] as Kind;
      g.health = BUILDS[g.kind].health;
      g.at = g.from = spot;
      g.wet = false;
      emit({ type: "back", seat: g.seat, x: spot });
    }
  }
  if (!isLast(state)) {
    state.round++;
    plan(state, emit);
  } else if (state.secrets && !state.secretsPaid) enter(state, "guess", RULES.guess);
  else finish(state, emit);
}

function paySecrets(state: State): void {
  state.secretsPaid = true;
  const before = [...state.players].map((p) => p.score);
  for (const [i, p] of state.players.entries()) {
    p.gain = 0;
    const secret = p.secret as Secret;
    const mark = state.players.findIndex((o) => o.seat === secret.mark);
    const ahead = before.filter((s) => s > (before[mark] as number)).length;
    secret.done = secret.kind === "grudge" ? secret.count >= RULES.grudge : ahead < Math.ceil(state.players.length / 2);
    const target = state.players[mark] as Player;
    secret.guessed = target.answer >= 0 && rivalsOf(state, target.seat)[target.answer] === state.players[i]?.seat;
  }
  for (const p of state.players) {
    const secret = p.secret as Secret;
    if (secret.done) p.gain += secret.guessed ? RULES.caught : RULES.secret;
    if (state.players.some((o) => o.secret?.mark === p.seat && o.secret.guessed)) p.gain += RULES.guessed;
  }
  for (const p of state.players) {
    p.score += p.gain;
    p.answer = -1;
  }
}

/** Ends the match, or adds a round while the first place is shared. */
function finish(state: State, emit: Emit): void {
  const top = Math.max(...state.players.map((p) => p.score));
  const tied = state.players.filter((p) => p.score === top).length > 1;
  if (tied && state.rounds < RULES.rounds[state.length] + RULES.extraRounds) {
    state.rounds++;
    state.round++;
    plan(state, emit);
    return;
  }
  enter(state, "over", RULES.over);
  emit({ type: "win", seat: standings(state)[0]?.seat as number });
}

export const standings = (state: Readonly<State>): Result => {
  const find = (seat: number) => playerOf(state, seat) as Player;
  const awards = giveAwards(
    state.players.map((p) => p.seat),
    [
      { id: "greenFingers", value: (s) => find(s).bedPoints },
      { id: "lawnMenace", value: (s) => find(s).knockouts },
      { id: "swimmingTeacher", value: (s) => find(s).splashes * 2 },
      { id: "unwantedGuest", value: (s) => find(s).raids },
      { id: "compost", value: (s) => find(s).lost },
      { id: "excuseMe", value: (s) => gnomesOf(state, s).reduce((sum, g) => sum + g.bumps, 0) },
      { id: "sleuth", value: (s) => (state.players.some((o) => o.secret?.mark === s && o.secret.guessed) ? 1 : 0) },
    ],
    "goodSport",
  );
  return rank(
    state.players.map((p) => ({
      seat: p.seat,
      score: p.score,
      tiebreak: p.knockouts + p.lot * 0.9,
      award: awards.get(p.seat) as string,
    })),
  );
};

export const result = (state: Readonly<State>): Result | null =>
  state.phase === "over" && state.clock <= 0 ? standings(state) : null;
