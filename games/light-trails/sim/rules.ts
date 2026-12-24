/** Every number that affects play. Distances are in units; a boat is about 4 long. */
export const RULES = {
  rounds: 7,
  roundsQuick: 2,
  /** The last round pays double. */
  lastRoundPays: 2,
  /** Points for staying afloat when somebody else sinks. */
  outlive: 1,
  /** Points when somebody sinks in light of your colour. */
  snag: 2,
  /** Extra points when the one who sinks wears the crown. */
  crownBounty: 2,

  readySeconds: 2.6,
  endSeconds: 1.5,
  /** Share of normal speed after the last boat has sunk. */
  endPace: 0.3,
  tableSeconds: 4,
  /** Nobody is afloat longer than this. The mist decides nothing; those who are left share the round. */
  roundLimitSeconds: 45,

  /** Half the size of the open lagoon. */
  halfWidth: 45,
  halfDepth: 23,
  /** The mist starts to close in, reaches a small patch of water, and then slowly takes most of that too. */
  mistFrom: 10,
  mistUntil: 28,
  mistLeaves: 0.26,
  mistLastSeconds: 10,
  mistEnds: 0.12,
  /** A decider starts with the mist already here. */
  deciderFrom: 0.62,
  deciderMistFrom: 2,
  deciderMistUntil: 16,
  deciders: 3,

  speed: 15,
  burstSpeed: 23,
  ghostSpeed: 19,
  /** Along a shore, a rock or the mist. */
  scrapeSpeed: 9.5,
  acceleration: 7,
  /** Radians per second. */
  turn: 2.75,
  shoreTurn: 5,

  /** Seconds until light fades and lets everyone through. */
  lightSeconds: 7,
  /** Seconds of dim light that can no longer hurt. Only for the eye. */
  fadeSeconds: 0.9,
  /** Freshly claimed light needs a moment before it can hurt. */
  settleSeconds: 0.3,
  /** One piece of light every so many steps. */
  layEvery: 3,

  /** Smaller than the boat looks. */
  hitRadius: 0.8,
  bumpRadius: 1.8,
  /** Radians that a bump turns both boats, and the share of speed they keep. */
  bumpTurn: 0.35,
  bumpKeeps: 0.6,
  bumpQuiet: 0.4,
  boatRadius: 0.9,

  /** Riding this close to a rival's light claims it. */
  claimReach: 3,
  /** Cosine of the largest angle between the boat and the light. */
  claimAlong: 0.72,
  /** Seconds beside the light before it starts to turn. */
  claimSeconds: 0.3,
  /** Share of a full tank for each piece of claimed light. */
  glowPerLight: 0.03,
  glowStart: 0.6,
  /** With this much glow a boat survives one touch of light. That costs all of its glow. */
  shieldNeeds: 0.5,
  safeSeconds: 0.5,
  /** Seconds of burst in a full tank. */
  burstSeconds: 1.5,
  /** A new burst needs this much. */
  burstNeeds: 0.15,
} as const;

export interface Rock {
  x: number;
  z: number;
  r: number;
}

export type LagoonId = "stillWater" | "twoSisters" | "steppingStones" | "oldLighthouse";

export interface Lagoon {
  /** A key in the `lagoons` texts. */
  id: LagoonId;
  rocks: readonly Rock[];
}

/**
 * Each lagoon looks the same after half a turn, so no start place is better than the one across.
 * Rocks stay out of the middle, where the mist leaves the last open water.
 */
export const LAGOONS: readonly Lagoon[] = [
  { id: "stillWater", rocks: [] },
  {
    id: "twoSisters",
    rocks: [
      { x: -20, z: 0, r: 4.6 },
      { x: 20, z: 0, r: 4.6 },
    ],
  },
  {
    id: "steppingStones",
    rocks: [
      { x: -25, z: -8, r: 2.8 },
      { x: -9, z: 9, r: 2.8 },
      { x: 9, z: -9, r: 2.8 },
      { x: 25, z: 8, r: 2.8 },
    ],
  },
  {
    id: "oldLighthouse",
    rocks: [
      { x: 0, z: -13, r: 3.8 },
      { x: 0, z: 13, r: 3.8 },
    ],
  },
];
