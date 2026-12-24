export const en = {
  title: "Ricochet Yard",
  tagline: "Tanks in a container port. Bounce your shells for double.",
  how: {
    goal: "Hit rivals with your shells. A hit off a wall counts double.",
    play: "Drive with the stick. Hold Fire to turn the gun, and let go to shoot.",
    tip: "You cannot drive while you aim, so do it behind cover.",
  },
  awards: {
    bankManager: "Bank manager",
    straightShooter: "Straight shooter",
    crownThief: "Crown thief",
    ownWorstEnemy: "Own worst enemy",
    shellStopper: "Shell stopper",
    crateCollector: "Crate collector",
    bestScrapSupplier: "Best scrap supplier",
    keptThePaintClean: "Kept the paint clean",
  },
  yards: {
    pierOne: "Pier One",
    crossDock: "Cross Dock",
    bottleneck: "Bottleneck",
    slipway: "Slipway",
    lights: "Under the Lights",
  },

  // Phone
  watching: "Watching",
  fire: "Fire",
  points: (n: number) => (n === 1 ? "1 point" : `${n} points`),
  nextYard: "Next yard coming up.",
  thatWasIt: "That was it.",
  lastInLight: "The last tank in the light wins the match.",
  steerCrane: "Steer the crane",
  special: {
    splitter: "Splitter: three after a bounce",
    superball: "Superball: fast, 7 bounces",
    drill: "Drill: goes through one wall",
  },
  loaded: (n: number) => `${n} loaded`,
  loading: "Loading",

  // Phone and TV
  decider: "Decider",

  // TV
  go: "Fire!",
  stayInLight: "Stay in the light!",
  rushCall: "Rush! 5 bounces",
  rush: "Rush",
  yard: (n: number, of: number) => `Yard ${n}/${of}`,
  oneYard: "One yard",
  afterYard: (n: number, of: number) => `After yard ${n} of ${of}`,
  /** Points where they were won or lost, with their sign: "+2". */
  bank: (points: string) => `${points} Bank!`,
  oops: (points: string) => `${points} Oops`,
};

export type Text = typeof en;
