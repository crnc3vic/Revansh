/** Every number that affects play. The spec explains them. */
export const RULES = {
  /** Rounds in a match. */
  rounds: { full: 8, quick: 4 },
  /** Most rounds added when the first place is shared. */
  extraRounds: 3,
  /** Gnomes that each player has on the lawn. */
  gnomes: 3,

  // Seconds
  intro: 2.5,
  vote: 12,
  bench: 14,
  firstPlan: 40,
  plan: { full: 27, quick: 20 },
  /** Most time that is left to plan once half of the people are ready. */
  hurry: 20,
  /** All plans are in: a breath before the gnomes move. */
  settle: 0.7,
  tick: 0.5,
  spray: 1,
  hit: 1.1,
  score: 2.2,
  guess: 16,
  reveal: 7,
  over: 3.5,

  // Points
  bed: 1,
  middleBed: 2,
  /** The beds count this many times in the last round. */
  lastRound: 2,
  knockout: 1,
  raid: 2,
  secret: 4,
  /** What is left of a secret that its target guessed. */
  caught: 2,
  guessed: 2,
  /** Knockouts of the target that a grudge needs. */
  grudge: 2,

  /** Damage that a hedge takes off a shot. */
  hedge: 1,
  /** Extra damage for a gnome with attackers on two opposite sides. */
  pincer: 1,
  /** Damage for a gnome that water pushes against something. */
  slam: 1,
} as const;

export type Kind = "pot" | "slinger" | "frog" | "hose";
export const KINDS: readonly Kind[] = ["pot", "slinger", "frog", "hose"];

export interface Build {
  health: number;
  move: number;
  /** Damage by distance: index 0 is the hex next door. */
  damage: readonly number[];
  /** Decides who gets a hex that two gnomes want. */
  weight: number;
}

export const BUILDS: Record<Kind, Build> = {
  pot: { health: 5, move: 2, damage: [2], weight: 2 },
  slinger: { health: 3, move: 2, damage: [1, 2], weight: 1 },
  frog: { health: 3, move: 3, damage: [2], weight: 1 },
  hose: { health: 3, move: 2, damage: [], weight: 1 },
};

/** How far water reaches, in a straight line. */
export const WATER = 3;
