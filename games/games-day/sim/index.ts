import {
  createRng,
  type Emit,
  giveAwards,
  type Input,
  type MatchSetup,
  NO_INPUT,
  type Result,
  type Rng,
  randInt,
  STEP,
  shuffle,
} from "@gamerr/kit";
import { type Chase, orderChase, startChase, stepChase } from "./chase.ts";
import { type Dash, marksDash, startDash, stepDash } from "./dash.ts";
import { type Hammer, marksHammer, startHammer, stepHammer } from "./hammer.ts";
import { RULES } from "./rules.ts";
import { marksStones, type Stones, startStones, stepStones } from "./stones.ts";
import { marksTower, startTower, stepTower, type Tower } from "./tower.ts";
import type { Mark } from "./types.ts";

export type Contest = Dash | Hammer | Stones | Tower | Chase;
export type EventId = Contest["kind"];

export interface Player {
  seat: number;
  /** Drawn at the start. Decides what nothing else can. */
  lot: number;
  /** Seconds of head start so far. */
  start: number;
  /** Seconds won in the event that just ended. */
  gain: number;
  wins: number;
  /** Seconds left of a hop in the warm-up. */
  hop: number;
  tally: { steps: number; far: number; rings: number; tins: number; clean: number; knocks: number };
}

export interface State {
  rng: Rng;
  /** Never changes. Bots and scenery take their moods from it. */
  seed: number;
  quick: boolean;
  program: EventId[];
  /** Index into `program`. */
  at: number;
  phase: "intro" | "play" | "table" | "podium" | "over";
  /** Seconds left in this phase. Does not run during play. */
  clock: number;
  players: Player[];
  contest: Contest;
}

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const seed = randInt(rng, 2 ** 30);
  const quick = setup.length === "quick";
  const seats = setup.seats.map((s) => s.id);
  const lots = shuffle(rng, seats);
  const drawn = shuffle<EventId>(rng, ["dash", "hammer", "stones", "tower"]);
  const program: EventId[] = [...drawn.slice(0, quick ? RULES.eventsQuick : RULES.events), "chase"];
  const state: Omit<State, "contest"> = {
    rng,
    seed,
    quick,
    program,
    at: 0,
    phase: "intro",
    clock: RULES.introSeconds,
    players: seats.map((seat) => ({
      seat,
      lot: lots.indexOf(seat),
      start: 0,
      gain: 0,
      wins: 0,
      hop: 0,
      tally: { steps: 0, far: 0, rings: 0, tins: 0, clean: 0, knocks: 0 },
    })),
  };
  return { ...state, contest: open(state) };
}

function open(state: Omit<State, "contest">): Contest {
  // Lanes are drawn anew for every event.
  const lanes = shuffle(
    state.rng,
    state.players.map((p) => p.seat),
  );
  switch (state.program[state.at] as EventId) {
    case "dash":
      return startDash(lanes);
    case "hammer":
      return startHammer(lanes, state.seed);
    case "stones":
      return startStones(lanes, state.rng);
    case "tower":
      return startTower(lanes, state.seed);
    case "chase":
      return startChase(
        lanes.map((seat) => ({ seat, start: find(state, seat).start })),
        state.quick,
        state.rng,
      );
  }
}

export const find = (state: Pick<State, "players">, seat: number) =>
  state.players.find((p) => p.seat === seat) as Player;

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  for (const p of state.players) {
    p.hop = Math.max(0, p.hop - STEP);
    const { pressedA, pressedB } = inputs[p.seat] ?? NO_INPUT;
    if (state.phase !== "play" && state.phase !== "over" && p.hop === 0 && (pressedA || pressedB)) {
      p.hop = 0.4;
      emit({ type: "hop", seat: p.seat });
    }
  }
  if (state.phase === "over") return;
  if (state.phase === "play") {
    if (!play(state, inputs, emit)) return;
    if (state.contest.kind === "chase") {
      tally(state);
      enter(state, "podium", RULES.podiumSeconds);
      emit({ type: "podium" });
    } else {
      award(state);
      enter(state, "table", RULES.tableSeconds);
      emit({ type: "table" });
    }
    return;
  }
  state.clock -= STEP;
  if (state.clock > 0) return;
  if (state.phase === "intro") {
    enter(state, "play", 0);
    emit({ type: "begin" });
  } else if (state.phase === "table") {
    state.at++;
    state.contest = open(state);
    enter(state, "intro", RULES.introSeconds);
  } else enter(state, "over", 0);
}

function enter(state: State, phase: State["phase"], seconds: number): void {
  state.phase = phase;
  state.clock = seconds;
}

function play(state: State, inputs: readonly Input[], emit: Emit): boolean {
  const c = state.contest;
  switch (c.kind) {
    case "dash":
      return stepDash(c, inputs, emit);
    case "hammer":
      return stepHammer(c, inputs, emit);
    case "stones":
      return stepStones(c, inputs, state.rng, emit);
    case "tower":
      return stepTower(c, inputs, emit);
    case "chase":
      return stepChase(c, inputs, emit);
  }
}

/** Everyone's mark in the running event, in no useful order. The Chase has none. */
export function marks(contest: Contest): Mark[] {
  switch (contest.kind) {
    case "dash":
      return marksDash(contest);
    case "hammer":
      return marksHammer(contest);
    case "stones":
      return marksStones(contest);
    case "tower":
      return marksTower(contest);
    case "chase":
      return [];
  }
}

export const better = (a: Mark, b: Mark) => b.value - a.value || b.tie - a.tie;

/** Seconds for each place among this many players. */
export const prize = (place: number, players: number) => RULES.prize * (1 - place / Math.max(3, players - 1));

/** Turns the marks of an event into seconds. Equal marks share what their places are worth. */
export function award(state: State): void {
  const sorted = marks(state.contest).sort(better);
  for (const p of state.players) p.gain = 0;
  for (let i = 0; i < sorted.length; ) {
    let j = i + 1;
    while (j < sorted.length && better(sorted[i] as Mark, sorted[j] as Mark) === 0) j++;
    const tied = sorted.slice(i, j);
    const each = tied.reduce((sum, _, k) => sum + prize(i + k, sorted.length), 0) / tied.length;
    for (const { seat, value } of tied) {
      const p = find(state, seat);
      if (value <= 0) continue;
      p.gain = each;
      p.start += each;
      if (i === 0) p.wins++;
    }
    i = j;
  }
  tally(state);
}

function tally({ contest, players }: State): void {
  for (const { seat, tally } of players) {
    switch (contest.kind) {
      case "dash":
        tally.steps = contest.runners.find((r) => r.seat === seat)?.steps ?? 0;
        break;
      case "hammer":
        tally.far = contest.throwers.find((r) => r.seat === seat)?.best ?? 0;
        break;
      case "stones":
        tally.rings = marksStones(contest).find((m) => m.seat === seat)?.value ?? 0;
        break;
      case "tower":
        tally.tins = contest.stackers.find((r) => r.seat === seat)?.best ?? 0;
        break;
      case "chase": {
        const c = contest.chasers.find((r) => r.seat === seat);
        tally.clean = c?.clean ?? 0;
        tally.knocks = c?.knocked.length ?? 0;
      }
    }
  }
}

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over" || state.contest.kind !== "chase") return null;
  const { contest } = state;
  const value = (key: keyof Player["tally"]) => (seat: number) => find(state, seat).tally[key];
  const awards = giveAwards(
    state.players.map((p) => p.seat),
    [
      { id: "quickFeet", value: value("steps") },
      { id: "strongArm", value: value("far") },
      { id: "steadyThumb", value: value("rings") },
      { id: "towerBuilder", value: value("tins") },
      { id: "cleanHeels", value: value("clean") },
      { id: "hurdleCollector", value: value("knocks") },
      { id: "earlyBird", value: (seat) => find(state, seat).start },
    ],
    "goodSport",
  );
  // The score is how much of the course each toy had done when the winner came home.
  let score = 100;
  return orderChase(contest, (seat) => find(state, seat).lot).map(({ seat }, i) => {
    score = Math.min(score, i === 0 ? 100 : Math.floor((contest.share[seat] ?? 0) * 100));
    return { seat, score, place: i + 1, award: awards.get(seat) as string };
  });
}
