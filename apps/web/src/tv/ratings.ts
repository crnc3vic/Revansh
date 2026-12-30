import type { Rating } from "@gamerr/kit";

/** 0 to 10 for: together, easy to learn, controls, variety, close to the end. */
type Parts = [number, number, number, number, number];

/**
 * What we expect of each game before anybody has voted. `docs/ratings.md` says how to judge it. A game that is
 * missing here has no rating until its first vote.
 */
export const ESTIMATES: Record<string, Parts> = {
  "axe-throw": [4, 7, 5, 4, 3],
  "block-builders": [8, 5, 7, 6, 5],
  "bluff-club": [8, 9, 8, 6, 7],
  "board-dash": [4, 6, 9, 3, 6],
  "bomb-maze": [8, 8, 8, 8, 7],
  bowling: [4, 8, 5, 4, 6],
  "bumper-arena": [9, 9, 8, 6, 6],
  "card-clash": [5, 4, 7, 6, 6],
  "dark-rescue": [7, 4, 6, 7, 6],
  "dodge-pins": [9, 8, 8, 5, 7],
  "doodle-bluff": [9, 7, 7, 6, 8],
  "doodle-relay": [10, 8, 8, 8, 6],
  "games-day": [6, 5, 7, 7, 5],
  "hex-tactics": [4, 3, 7, 6, 6],
  "kart-racer": [7, 6, 8, 5, 7],
  "last-guest": [8, 8, 9, 7, 8],
  "light-trails": [7, 5, 8, 6, 7],
  "micro-racers": [6, 9, 8, 5, 5],
  "mini-golf": [7, 7, 5, 7, 5],
  "crowd-meter": [7, 9, 9, 7, 7],
  "number-bets": [7, 7, 9, 7, 7],
  "out-of-context": [9, 7, 9, 7, 7],
  "penalty-duel": [6, 6, 5, 3, 6],
  pigeonholed: [8, 9, 9, 6, 6],
  "puck-league": [8, 9, 8, 5, 7],
  "quip-duel": [10, 9, 8, 6, 7],
  "rope-climbers": [9, 8, 7, 7, 8],
  "echo-clue": [8, 9, 9, 8, 7],
  "mind-dial": [9, 7, 9, 8, 8],
  "three-turns": [10, 7, 9, 7, 7],
  "signal-words": [8, 6, 9, 8, 8],
  "sketch-off": [9, 9, 7, 7, 7],
  "sky-brawl": [8, 7, 6, 7, 6],
  "slipper-fight": [9, 8, 8, 9, 6],
  "tank-arena": [7, 8, 7, 7, 4],
  "the-outsider": [10, 8, 8, 7, 7],
  "torn-map": [9, 7, 7, 7, 7],
  "tower-stack": [8, 9, 8, 6, 7],
  "trap-builders": [9, 6, 6, 8, 8],
  "trivia-show": [7, 9, 9, 8, 7],
  "word-traps": [8, 5, 8, 9, 7],
};

const WEIGHTS = [3, 2, 1.5, 2, 1.5];
/** The estimate counts as much as this many people. */
const ESTIMATE_VOTES = 3;
const STORE = "gamerr:votes";
/** Votes kept for each game. The oldest go first. */
const MAX_VOTES = 200;

/** By game, then by phone: 1 to 5. */
type Votes = Record<string, Record<string, number>>;

/** The votes of this TV. They stay on it, under a random number for each phone and without names. */
export class Ratings {
  private readonly votes: Votes = JSON.parse(localStorage.getItem(STORE) ?? "{}") as Votes;

  /** A phone has one vote for each game. A new one replaces it. */
  vote(game: string, phone: string, value: number): void {
    const { [phone]: _, ...others } = this.votes[game] ?? {};
    this.votes[game] = Object.fromEntries([...Object.entries(others), [phone, value]].slice(-MAX_VOTES));
    localStorage.setItem(STORE, JSON.stringify(this.votes));
  }

  of(game: string): Rating | undefined {
    const parts = ESTIMATES[game];
    const votes = Object.values(this.votes[game] ?? {});
    if (!parts && votes.length === 0) return undefined;
    const estimate = parts ? parts.reduce((sum, part, i) => sum + part * (WEIGHTS[i] as number), 0) : 0;
    const weight = parts ? ESTIMATE_VOTES : 0;
    const sum = votes.reduce((all, vote) => all + (vote - 1) * 25, 0);
    return { score: Math.round((estimate * weight + sum) / (weight + votes.length)), votes: votes.length };
  }
}
