export const en = {
  title: "Afterglow",
  tagline: "Trap your friends in light. Then steal theirs.",
  how: {
    goal: "Stay afloat while others sink. It pays more when they hit your light.",
    play: "Your boat sails by itself. Steer left and right around the others' light.",
    tip: "Ride close beside their light: it turns into yours and fills Burst.",
  },
  awards: {
    bestTrap: "Best trap",
    lightThief: "Light thief",
    scariestGhost: "Scariest ghost",
    unsinkable: "Unsinkable",
    fullSteam: "Full steam",
    nineLives: "Nine lives",
    shoreHugger: "Shore hugger",
    calmCaptain: "Calm captain",
  },
  lagoons: {
    stillWater: "Still Water",
    twoSisters: "Two Sisters",
    steppingStones: "Stepping Stones",
    oldLighthouse: "Old Lighthouse",
  },

  // Phone
  points: (n: number) => (n === 1 ? "1 point" : `${n} points`),
  gained: (n: number) => `+${n} in this round.`,
  gainedNothing: "Nothing in this round.",
  burst: "Burst",
  noShield: "Ride beside their light: get a shield",
  shield: "Shield: you survive one hit",
  ghost: "Ghost: keep stealing light",

  // TV
  round: (n: number, of: number) => `Round ${n} of ${of}`,
  decider: "Decider",
  deciderCall: "Decider!",
  double: "Double points",
  lastLight: "Last light!",
  afterRound: (n: number) => `After round ${n}`,
  afterLastRound: "After the last round",
};

export type Text = typeof en;
