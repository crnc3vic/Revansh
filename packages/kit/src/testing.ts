import type { Action, Input, Layout } from "./controls.ts";
import { NO_INPUT } from "./controls.ts";
import type { Game, MatchSetup, Outcome, Result, Skill } from "./game.ts";
import { STEP } from "./game.ts";
import { Match } from "./match.ts";
import { MAX_SEATS } from "./players.ts";
import { type Rng, rand, randInt } from "./random.ts";

export function setup(count: number, seed = 1, length: MatchSetup["length"] = "quick"): MatchSetup {
  return {
    seed,
    length,
    seats: Array.from({ length: count }, (_, id) => ({ id, name: `P${id + 1}`, bot: true })),
  };
}

export interface MatchReport {
  result: Result | null;
  /** Only from co-operative games. */
  outcome: Outcome | null;
  seconds: number;
  /** Fingerprint of the final state. Equal matches have equal fingerprints. */
  hash: string;
  events: Map<string, number>;
}

/** Plays a whole match without a screen. `limit` is in simulated minutes. */
export function playMatch<S>(
  game: Game<S>,
  options: {
    setup: MatchSetup;
    skill?: Skill;
    limit?: number;
    /** Seats of phones that only watch. */
    audience?: readonly number[];
    /** Input for seats that no bot plays, and for the audience. */
    human?: (match: Match<S>, seat: number) => Input;
    eachStep?: (match: Match<S>) => void;
  },
): MatchReport {
  const match = new Match(game, options.setup, options.skill ?? "normal");
  for (const seat of options.audience ?? []) match.audience.add(seat);
  const events = new Map<string, number>();
  const maxSteps = ((options.limit ?? 15) * 60) / STEP;
  const human = options.human;
  while (!match.result && match.steps < maxSteps) {
    match.step(
      (seat) => human?.(match, seat) ?? NO_INPUT,
      (e) => events.set(e.type, (events.get(e.type) ?? 0) + 1),
    );
    options.eachStep?.(match);
  }
  return {
    result: match.result,
    outcome: game.outcome?.(match.state) ?? null,
    seconds: match.seconds,
    hash: fingerprint(match.state),
    events,
  };
}

/** Random but valid input for whatever the phone shows. Finds crashes that sensible bots never cause. */
export function monkeyInput(layout: Layout, rng: Rng, last: Input): Input {
  const busy = rand(rng) < 0.08;
  switch (layout.kind) {
    case "pad": {
      const x = busy && layout.stick !== "none" ? rand(rng) * 2 - 1 : last.x;
      const y = busy && layout.stick === "xy" ? rand(rng) * 2 - 1 : last.y;
      const pressedA = layout.a !== undefined && rand(rng) < 0.05;
      const pressedB = layout.b !== undefined && rand(rng) < 0.05;
      const a = pressedA || (last.a && rand(rng) > 0.1);
      const b = pressedB || (last.b && rand(rng) > 0.1);
      return { x, y, a, b, pressedA, pressedB, actions: [] };
    }
    case "wait":
      return NO_INPUT;
    default:
      return busy ? { ...NO_INPUT, actions: [randomAction(layout, rng)] } : NO_INPUT;
  }
}

function randomAction(layout: Exclude<Layout, { kind: "pad" | "wait" }>, rng: Rng): Action {
  // Sometimes answer an old question, as a slow phone would.
  const id = rand(rng) < 0.1 ? "stale" : layout.id;
  switch (layout.kind) {
    case "choices":
      return { type: "choice", id, value: randInt(rng, layout.options.length + 1) };
    case "flick":
      return { type: "flick", id, angle: (rand(rng) - 0.5) * 6, speed: rand(rng) * 10, curve: rand(rng) * 2 - 1 };
    case "text":
      if (layout.button && rand(rng) < 0.1) return { type: "card", id, card: "" };
      if (layout.number && rand(rng) < 0.7)
        return { type: "text", id, value: String(randInt(rng, 10 ** (1 + randInt(rng, layout.maxLength)))) };
      return {
        type: "text",
        id,
        value: ["a", "🦊", "<b>hi</b>", "x".repeat(layout.maxLength)][randInt(rng, 4)] as string,
      };
    case "slider":
      if (rand(rng) < 0.1) return { type: "card", id, card: "" };
      return { type: "slide", id, value: randInt(rng, 101) };
    case "hand": {
      const keys = [...layout.cards.map((c) => c.key), "", "no-such-card"];
      return { type: "card", id, card: keys[randInt(rng, keys.length)] as string };
    }
    case "board": {
      const keys = [...layout.cells, ...(layout.tabs ?? [])].map((c) => c.key);
      return { type: "card", id, card: [...keys, "", "no-such-cell"][randInt(rng, keys.length + 2)] as string };
    }
    case "draw":
      if ((layout.once || layout.button) && rand(rng) < 0.1) return { type: "card", id, card: "" };
      if (layout.colors && rand(rng) < 0.5)
        return { type: "stroke", id, points: [rand(rng), rand(rng)], color: randInt(rng, 8) };
      return { type: "stroke", id, points: Array.from({ length: 2 * randInt(rng, 20) }, () => rand(rng)) };
  }
}

export function fingerprint(value: unknown): string {
  let h = 2166136261;
  const text = JSON.stringify(value, (_, v) =>
    v instanceof Map || v instanceof Set
      ? [...v]
      : ArrayBuffer.isView(v)
        ? Array.from(v as unknown as ArrayLike<number>)
        : v,
  );
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(16);
}

/** Path of the first number that is NaN or infinite, or null when all is well. */
export function findBadNumber(value: unknown, path = "state"): string | null {
  if (typeof value === "number") return Number.isFinite(value) ? null : path;
  if (typeof value !== "object" || value === null) return null;
  for (const [key, child] of Object.entries(value)) {
    const bad = findBadNumber(child, `${path}.${key}`);
    if (bad) return bad;
  }
  return null;
}

export interface FairnessReport {
  matches: number;
  /** Share of wins per seat. */
  wins: number[];
  /** A fair game stays inside this range in about 999 of 1,000 runs. */
  allowed: [number, number];
  seconds: { median: number; longest: number };
}

/** Lets equal bots play many matches and counts who wins. */
export function measureFairness<S>(
  game: Game<S>,
  seats: number,
  matches: number,
  length: MatchSetup["length"] = "quick",
): FairnessReport {
  const wins = Array.from({ length: Math.min(seats, MAX_SEATS) }, () => 0);
  const times: number[] = [];
  for (let i = 0; i < matches; i++) {
    const { result, seconds } = playMatch(game, { setup: setup(seats, 1000 + i, length) });
    const winner = result?.[0]?.seat;
    if (winner === undefined) throw new Error(`Match with seed ${1000 + i} had no winner`);
    wins[winner] = (wins[winner] ?? 0) + 1;
    times.push(seconds);
  }
  times.sort((a, b) => a - b);
  const p = 1 / seats;
  // Wide enough that eight seats together raise a false alarm about once in a thousand runs.
  const margin = 3.8 * Math.sqrt((p * (1 - p)) / matches);
  return {
    matches,
    wins: wins.map((w) => w / matches),
    allowed: [p - margin, p + margin],
    seconds: { median: times[times.length >> 1] as number, longest: times.at(-1) as number },
  };
}
