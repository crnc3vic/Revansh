import { plural } from "@gamerr/kit";

export const en = {
  title: "Mind Dial",
  tagline: "One of you knows the spot. The others turn the radio.",
  how: {
    goal: "Move the needle to the secret spot. The closer your team is, the more points.",
    play: "One player sees the spot and types a clue. The team moves the needle.",
    tip: "Talk it over, then tap Lock. It counts once more than half have locked.",
  },
  awards: {
    sender: "Clearest station",
    sense: "Hears it before it is said",
    doubter: "Healthy doubter",
    hand: "Never lets go of the dial",
    chatter: "Always on air",
    listener: "Loyal listener",
  },
  options: { time: { name: "Time", values: { usual: "Usual", double: "Double" } } },
  teams: { short: "Short Waves", long: "Long Waves" },

  // Phones
  youAre: (team: string) => `You are one of the ${team}`,
  youSend: "You give the first clue.",
  whatFits: "What belongs at the mark?",
  anything: "A thing, a person, a place",
  refused: {
    empty: "A few letters, please. What belongs at the mark?",
    number: "No numbers! What belongs at the mark?",
    rude: "Not that, please. What belongs at the mark?",
  },
  blind: (name: string) => `${name} sees the spot. Can you feel it?`,
  pokerFace: "Not a word, not a look!",
  prepare: "Where would you put it? You bet next.",
  whereIs: "Turn the needle together",
  lock: "Lock",
  locked: "Locked",
  theyBet: (team: string) => `The ${team} are betting against you`,
  betSide: "Where is the real spot?",
  left: "Left of it",
  right: "Right of it",
  points: (n: number) => (n === 0 ? "Only static" : plural("en", n, { one: `${n} point!`, other: `${n} points!` })),
  noBet: "You could not agree",
  goodBet: "Right bet: 1 point!",
  badBet: "No point for the bet",
  noClue: "No clue, no points",
  lookAtTv: "Eyes on the TV",
  weWin: "Your wave wins!",
  theyWin: "The other wave was clearer",

  // TV
  begins: (team: string) => `${team} go on air first`,
  goal: (n: number) => `First to ${n} points`,
  searching: (name: string) => `${name} is looking for a clue`,
  turning: (team: string) => `${team}: where does it belong?`,
  betting: (team: string) => `${team}: is the spot left or right?`,
  perfect: "Crystal clear!",
  near: "Good reception",
  far: "A weak signal",
  static: "Only static",
  bonus: (team: string) => `${team} bet right: 1 point`,
  wins: (team: string) => `${team} win!`,
};

export type Text = typeof en;
