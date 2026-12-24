export const en = {
  title: "Fuse",
  tagline: "Matchstick people, a tabletop maze and far too many fireworks.",
  how: {
    goal: "Score by catching rivals in your fire. Your own fire costs you a point.",
    play: "Walk with the stick, tap Drop, and get off the burning cord.",
    tip: "Parcels hold tricks for your second button. Your phone shows your next one.",
  },
  awards: {
    sharpestSpark: "Sharpest spark",
    fuseThief: "Fuse thief",
    ownWorstEnemy: "Own worst enemy",
    boxBreaker: "Box breaker",
    parcelHoarder: "Parcel hoarder",
    fireproof: "Fireproof",
    longestWalk: "Longest walk",
    goodSport: "Good sport",
  },
  tables: { backRoom: "Back Room", longCounter: "Long Counter", townSquare: "Town Square" },
  items: {
    reach: "Long cord",
    charge: "Spare charge",
    feet: "Quick feet",
    hop: "Hop",
    snuff: "Snuff",
    spark: "Spark",
  },

  // Phone
  watching: "Watching",
  points: (n: number) => (n === 1 ? "1 point" : `${n} points`),
  nextTable: "Next table coming up.",
  thatWasAll: "That was the last table.",
  tiedYou: "Tied for first. Get ready for the decider!",
  tiedOthers: "A tie for first. Watch the decider.",
  drop: "Drop",
  trick: "Trick",
  out: "Out. Watch the finish!",
  backIn: (seconds: number) => `Back in ${seconds}`,
  next: (item: string) => `Next: ${item}`,

  // TV
  go: "Go!",
  round: (n: number, of: number) => `Round ${n}/${of}`,
  decider: "Decider",
  deciderRule: "Last one standing wins",
  double: "Everything counts double",
  lightsOut: "Lights out",
  lightsOutCall: "Lights out!",
  lightsOutRule: "Last one standing",
  oops: "Oops",
  nobody: "Nobody!",
  /** Both stand in a line under the player's name. */
  winsDecider: "wins the decider",
  lastStanding: "is the last one standing",
  afterRound: (n: number, of: number) => `After round ${n} of ${of}`,
  nextDouble: "Next round counts double",
  tieDecider: "A tie! One decider",
  thatWasIt: "That was it",
};

export type Text = typeof en;
