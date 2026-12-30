/** All numbers of the game. Lengths are in squares of the maze, times in seconds. */
export const RULES = {
  /** The three mazes: size, holes, and what the clock gains when the maze begins. */
  mazes: [
    { w: 8, h: 5, holes: 1, seconds: 75 },
    { w: 10, h: 6, holes: 2, seconds: 85 },
    { w: 12, h: 7, holes: 4, seconds: 95 },
  ],
  /** The quick match is only this maze. */
  quick: 1,
  /** Share of the inner walls that is taken away, so that there are loops. */
  gaps: 0.1,

  /** The zones are shown and nobody walks yet. */
  look: 4,
  /** Between the last one through the door and the next maze. */
  rest: 3,
  /** The picture of the end. */
  end: 3.5,

  speed: 3,
  /** Full speed after 0.1 s, and as quickly back to nothing. */
  push: 30,
  radius: 0.24,
  /** Half the thickness of a wall. */
  wall: 0.05,
  /** A wall lights up on the TV for so long. */
  lit: 2,
  /** How far beside an opening somebody may push and is still led into it. */
  kind: 0.22,

  /** Whoever comes this close to the middle of a hole falls. */
  hole: 0.29,
  climb: 2,
  fallCost: 4,
  /** From the middle of the square. */
  reach: 0.45,

  /** Seconds left on the clock for the second and the third star. */
  stars: [25, 60],
  quickStars: [15, 32],
} as const;
