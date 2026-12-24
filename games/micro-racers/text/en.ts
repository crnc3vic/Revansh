export const en = {
  title: "Papercut Rally",
  tagline: "Eight tiny cars, one paper island, no brakes.",
  how: {
    goal: "Finish each race ahead of the others. Most points win.",
    play: "The car drives by itself. Steer, and hold Drift through the corners.",
    tip: "Letting go of Drift gives a boost. So does driving close behind a rival.",
  },
  awards: {
    fastestLap: "Fastest lap",
    mostBumps: "Most bumps",
    driftRoyalty: "Drift royalty",
    bestTailgater: "Best tailgater",
    tookTheScenicRoute: "Took the scenic route",
    mostRescued: "Most rescued",
    cleanDriver: "Clean driver",
  },
  tracks: { clayBay: "Clay Bay", pineLoop: "Pine Loop", nightShift: "Night Shift" },

  // Phone
  watching: "Watching",
  points: (n: number) => (n === 1 ? "1 point" : `${n} points`),
  nextTrack: "Next track coming up.",
  thatWasAll: "That was the last race.",
  drift: "Drift",
  place: (n: number) => `P${n}`,

  // TV
  go: "Go!",
  lap: (n: number, of: number) => `Lap ${n}/${of}`,
  lastLap: "Last lap!",
  afterRace: (n: number, of: number) => `After race ${n} of ${of}`,
  lastRaceDone: "Last race done",
};

export type Text = typeof en;
