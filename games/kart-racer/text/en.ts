/** Everything that people read in this game. The other languages have the same shape. */
export const en = {
  title: "Windbreakers",
  tagline: "Hide behind your rivals, then shoot past them.",
  how: {
    goal: "Be first through the gates. Each gate pays points, not only the finish.",
    play: "Steer right behind a rival to grow your scarf. Tap Boost to spend it.",
    tip: "Keep your boost for just before a gate. Hop jumps over obstacles.",
  },
  awards: {
    firstThrough: "First through the gate",
    scarfThief: "Scarf thief",
    hangerOn: "Best hanger-on",
    faceInTheWind: "Face in the wind",
    jumpingFlea: "Jumping flea",
    demolition: "Demolition expert",
    frequentFlyer: "Frequent flyer",
    heavyThumb: "Heavy thumb",
    goodSport: "Good sport",
  },
  roads: { saddlePass: "Saddle Pass", saltCoast: "Salt Coast", lanternValley: "Lantern Valley" },

  // Phone
  watching: "Watching",
  points: (n: number) => (n === 1 ? "1 point" : `${n} points`),
  nextRoad: "Next road coming up.",
  thatWasAll: "That was the last road.",
  boost: "Boost",
  hop: "Hop",
  onBalloon: "Hold on!",

  // TV
  go: "Go!",
  gate: (n: number, of: number) => `Gate ${n}/${of}`,
  finish: "Finish",
  lastSprint: "To the finish!",
  afterStage: (n: number, of: number) => `After road ${n} of ${of}`,
  allDone: "All roads done",
};

export type Text = typeof en;
