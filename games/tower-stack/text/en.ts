/** Everything that people read in this game. */
export const en = {
  title: "Topple",
  tagline: "One tower, everybody's luggage. Stack high before it topples.",
  how: {
    goal: "Place your luggage high on the tower. Higher pieces pay more.",
    play: "Move the hook with the stick. Turn rotates the piece, Drop lets it go.",
    tip: "Trains shake the tower. What still stands at the end pays again.",
  },

  watching: "Watching",
  turn: "Turn",
  drop: "Drop",
  next: (piece: string) => `Next: ${piece}`,
  pieces: {
    suitcase: "Suitcase",
    trunk: "Trunk",
    skis: "Ski case",
    hats: "Hat box",
    briefcase: "Briefcase",
    doctor: "Doctor's bag",
    cello: "Cello case",
  },

  sites: {
    trolley: { name: "The Trolley", hint: "Reach the bell line" },
    carts: { name: "Two Carts", hint: "Bridge the gap" },
    shunter: { name: "The Shunter", hint: "It never stands still" },
    scales: { name: "The Scales", hint: "Keep it level" },
  },
  round: (round: number, of: number) => (of > 1 ? `Round ${round} of ${of}` : "One round"),
  closedClock: "Closed",
  topple: "Topple!",
  train: { big: "Train coming!", small: "It will shake" },
  touch: "Hold still!",
  bell: { big: (name: string) => `${name} rings it!`, small: (bonus: number) => `+${bonus} for the bell` },
  closed: { big: "Hooks closed", small: "Will it stand?" },
  stands: "It stands!",
  gone: "All gone!",

  awards: {
    bells: "Bell ringer",
    highest: "Highest luggage",
    wrecked: "Wrecking crane",
    steady: "Steady hands",
    busy: "Busiest porter",
    lost: "Lost property",
    solid: "Solid base",
    other: "Travels light",
  },
};

export type Text = typeof en;
