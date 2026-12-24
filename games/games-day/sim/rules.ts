/** Every number that affects play. A toy is about 2 units tall. */
export const RULES = {
  events: 4,
  eventsQuick: 2,
  introSeconds: 5,
  tableSeconds: 5,
  podiumSeconds: 4,

  /** Seconds of head start for winning an event. */
  prize: 1,
  /** Nobody starts the Chase further behind than this. */
  largestGap: 4,

  dash: {
    runs: 2,
    length: 60,
    readySeconds: 2,
    runSeconds: 16,
    /** Time for the others once the first is home. */
    closingSeconds: 4,
    restSeconds: 1.6,
    /** Seconds between steps at a standstill and at full speed. */
    slowBeat: 0.34,
    fastBeat: 0.23,
    fullSpeed: 9,
    /** A step this close to the beat, in seconds, is perfect. */
    exact: 0.045,
    window: 0.12,
    kick: 2.1,
    /** Share of the kick that even a badly timed step gives. */
    leastKick: 0.15,
    drag: 0.98,
    /** Speed kept after the same foot twice. */
    trip: 0.8,
  },

  hammer: {
    seconds: 28,
    spacing: 5,
    slowSpin: 3,
    fastSpin: 10,
    spinUp: 1.6,
    dizzyAfter: 5.5,
    dizzySeconds: 1.8,
    /** Distance is `base + perSpin * spin²`, times the cosine of the direction. */
    base: 6,
    perSpin: 0.4,
    /** Radians from straight ahead. Beyond this the hammer hits the cage. */
    sector: 0.75,
    restSeconds: 0.45,
  },

  stones: {
    ends: 4,
    aimSeconds: 6,
    distance: 17,
    /** Radians between neighbours on the arc. */
    gap: 0.235,
    radius: 0.8,
    friction: 5,
    shortest: 7,
    longest: 27,
    /** Finger speeds, in screen heights a second, for the shortest and longest slide. */
    softFlick: 0.3,
    hardFlick: 4,
    /** Share of the finger's angle that counts. */
    aim: 0.6,
    curve: 0.9,
    bounce: 0.92,
    edge: 21,
    rings: [
      { radius: 1.6, points: 5 },
      { radius: 3.6, points: 3 },
      { radius: 6, points: 1 },
    ],
  },

  tower: {
    seconds: 36,
    /** How fast a lean grows, and how much each tin adds to that. */
    topple: 1.1,
    toppleTin: 1.2,
    push: 4.2,
    pushTin: 0.3,
    damping: 1.2,
    draught: 0.75,
    nudge: 0.36,
    fallAt: 0.55,
    addEvery: 1,
    /** A tin counts when it has stood this long. */
    standSeconds: 1,
    fallSeconds: 1.4,
    most: 16,
  },

  chase: {
    length: 205,
    lengthQuick: 135,
    speed: 8.2,
    pick: 3.5,
    first: 16,
    /** Space between obstacles, at the start and at the end. */
    wide: 17,
    tight: 11.5,
    airSeconds: 0.62,
    jumpHeight: 1.6,
    hurdleHeight: 0.7,
    /** Share of the jump, away from its top, that still counts as clean. */
    cleanJump: 0.16,
    duckSeconds: 0.3,
    duckSpeed: 0.8,
    /** Ducking later than this before a bar, in seconds, is clean. */
    cleanDuck: 0.36,
    boostSpeed: 1.3,
    boostSeconds: 0.8,
    stumbleSpeed: 2.6,
    stumbleSeconds: 0.45,
    /** An early press is remembered for this long. */
    buffer: 0.12,
    closingSeconds: 8,
    limitSeconds: 75,
  },
} as const;
