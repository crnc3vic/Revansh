/** Everything that people read in this game. The other languages have the same shape. */
export const en = {
  title: "Blame the Goat",
  tagline: "One rope, one herd, one last cable car. And one goat to blame.",
  how: {
    goal: "Together: get every goat to the cable car before time runs out.",
    play: "One rope ties you all. Walk with the stick, and jump together.",
    tip: "A friend falls? Keep Hold pressed to dig in and pull them up.",
  },
  awards: {
    scapegoat: "It was you",
    anchor: "Rock of the herd",
    bellRinger: "Bell ringer",
    alarmClock: "Alarm clock",
    yoyo: "Living yo-yo",
    seesStars: "Sees stars",
    springLegs: "Spring legs",
    herdAnimal: "Herd animal",
  },
  outcomes: {
    missed: "The last cable car left without you",
    caught: "Everyone caught the last cable car",
    perfect: "The herd made it, bells and all",
  },

  jump: "Jump",
  hold: "Hold",
  tied: "On the rope",
  dangling: "You hang! Tap Jump to climb",
  dizzy: "Dizzy. A nudge wakes you",
  blamed: "It was your fault",
  won: "Made it!",
  lost: "Too late",
  fallen: "Down we go",

  start: "Catch the last cable car!",
  startSmall: "All together, to the top",
  fault: (name: string) => `Blame ${name}!`,
  eagle: "The eagle helps out",
  eagleSmall: "Straight to the next flag",
  again: ["From the flag again", "Together this time", "On three. One, two…"],
  wind: "Wind! Hold on!",
  hurry: "Hurry!",
  bells: "Bells",
  summit: "Cable car",
};

export type Text = typeof en;
