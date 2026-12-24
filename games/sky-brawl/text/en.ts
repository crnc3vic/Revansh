const points = (n: number) => (n === 1 ? "1 point" : `${n} points`);

export const en = {
  title: "Updraft",
  tagline: "Umbrellas, rooftops, and wind that picks a side.",
  how: {
    goal: "Knock rivals off the roof. Falling off by yourself costs you a point.",
    play: "Move with the stick. Tap Swat to hit. Hold Jump to float.",
    tip: "Every hit makes a player lighter, so they fly further. Watch the wind!",
  },
  awards: {
    mostSwatsLanded: "Most swats landed",
    crownThief: "Crown thief",
    longestUnderTheUmbrella: "Longest under the umbrella",
    bestFencer: "Best fencer",
    mostFrequentFlyer: "Most frequent flyer",
    bouncer: "Bouncer",
    feetOnTheRoof: "Feet on the roof",
  },
  roofs: { bakeryRow: "Bakery Row", theGap: "The Gap", clockTower: "Clock Tower" },

  // Phone
  watching: "Watching",
  stormCall: "Storm!",
  stormWait: "Those who are level fight for first place.",
  points,
  pointsLight: (n: number) => `${points(n)}, getting light`,
  pointsFeather: (n: number) => `${points(n)}, light as a feather`,
  jump: "Jump",
  swat: "Swat",

  // TV
  now: "Now",
  next: "Next",
  ready: "Ready",
  time: "Time",
  go: "Go!",
  roof: (n: number, of: number) => `Roof ${n} of ${of}`,
  roofsToGo: (n: number) => (n === 1 ? "One roof to go" : `${n} roofs to go`),
  leads: (name: string) => `${name} leads`,
  allSquare: "All square",
  tie: "A tie!",
  stormDecides: "The storm decides",
  storm: "Storm",
  stormRule: "Last one on the roof wins",
  wins: (name: string) => `${name} wins!`,
  crownDown: "Crown down!",
  takesCrown: (name: string, points: number) => `${name} takes ${points} points`,
  /** Painted on the front of the bakery, in capitals. */
  bakery: "BREAD & BUNS",
};

export type Text = typeof en;
