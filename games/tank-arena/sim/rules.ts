/** Every number that affects play. Distances are in units, and one square of the yard is 2 wide. */
export const RULES = {
  rounds: 3,
  roundSeconds: 70,
  quickSeconds: 60,
  introSeconds: 2.4,
  /** The TV has already counted down before the first round. */
  firstIntroSeconds: 0.8,
  tableSeconds: 4.5,

  /** The end of every round: shells bounce more often, and guns load faster. */
  rushSeconds: 15,
  rushBounces: 5,
  rushReload: 0.5,

  directPoints: 1,
  bankPoints: 2,
  /** On top, for hitting the sole leader. */
  crownPoints: 1,
  ownPenalty: 1,

  tankRadius: 1.3,
  /** Hits count a little inside the tank's edge, in favour of whoever is shot at. */
  hitRadius: 1.15,
  topSpeed: 8.5,
  /** Share of the way to the wanted speed per second. */
  grip: 16,
  turn: 11,
  gunTurn: 6.5,
  /** The gun slows down near the wanted angle, for fine aim. */
  gunEase: 11,
  deadZone: 0.18,

  shellRadius: 0.35,
  shellSpeed: 17,
  bounces: 2,
  /** Your own shell cannot hurt you for this long. */
  ownGrace: 0.3,
  shellSeconds: 9,
  /** Two shells of different players that come this close destroy each other. */
  clashDistance: 0.95,

  ammo: 2,
  reloadSeconds: 1.5,
  /** A release this early still fires once the gun is loaded. */
  fireBuffer: 0.12,

  craneSeconds: 2.4,
  craneSpeed: 17,
  /** Safety after landing also ends as soon as a shell is loaded. */
  safeSeconds: 1.6,

  cubeHits: 3,
  cubes: 8,

  crateFirst: 5,
  crateEvery: 7,
  crates: 2,
  crateFall: 1,
  crateReach: 1.9,

  superSpeed: 1.35,
  superBounces: 7,
  splitAngle: 0.32,

  /** The decider: a circle of light that closes. */
  deciderIntro: 2.2,
  deciderHold: 2,
  deciderSeconds: 13,
  lightRadius: 13,
} as const;

export type Kind = "splitter" | "superball" | "drill";
export const KINDS: readonly Kind[] = ["splitter", "superball", "drill"];
