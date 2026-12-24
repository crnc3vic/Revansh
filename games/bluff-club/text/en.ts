/** "Ana", "Ana and Ivo", "Ana, Ivo and Petra". */
const LIST = new Intl.ListFormat("en-GB");

export const en = {
  title: "Tall Tales",
  tagline: "Finish a true fact with a lie, and fool your friends.",
  how: {
    goal: "Score by finding the true answer, and when others believe your lie.",
    play: "Type a lie that could fill the gap. Then tap the answer you believe.",
    tip: "Write it like a real fact. Too funny, and nobody falls for it.",
  },
  awards: {
    smoothestLiar: "Smoothest liar",
    truthHound: "Truth hound",
    readsFaces: "Reads faces",
    neverBlinked: "Never blinked",
    borrowedTongue: "Borrowed tongue",
    changedTheStoryMost: "Changed the story most",
    tooHonestForThis: "Too honest for this",
  },

  options: {
    questions: { name: "Questions", values: { "5": "5", "7": "7", "10": "10" } },
    time: { name: "Time", values: { usual: "Usual", long: "Double" } },
    pointing: { name: "Blame", values: { off: "Off", on: "On" } },
  },

  // Phone
  watching: "Watching",
  lastQuestion: "Last question",
  countsDouble: "Everything counts double.",
  thinkOfALie: "Think of a good lie.",
  lieIsIn: "Your lie is in",
  enough: "Enough!",
  weLieForYou: "We lie for you now.",
  betterLie: "A better lie",
  yourLie: "Your lie",
  gotABetterOne: (lie: string) => `“${lie}” is in. Got a better one?`,
  refused: {
    true: "Too close to the truth! Invent something else.",
    rude: "Keep it friendly. Try another lie.",
    empty: "Nobody can read that. Try letters.",
  },
  whichIsTrue: "Which one is true?",
  lookAtTv: "Look at the TV",
  foundTruth: "You found the truth!",
  // About as long as `whoWrote`, so that a glance from the side gives nothing away.
  blameSomeone: "Yours! Blame someone",
  points: (n: number) => (n === 1 ? "+1 point" : `+${n} points`),
  noPoints: "No points",
  believedYou: (n: number) => `${n === 1 ? "1 player" : `${n} players`} believed you.`,
  believedOurs: (n: number) => `${n === 1 ? "1 player" : `${n} players`} believed the lie we wrote for you.`,
  pointedRight: "You pointed at the right one.",
  pointedWrong: "You pointed at the wrong one.",
  fooledBy: (names: string[]) => `${LIST.format(names)} fooled you.`,
  fooledByUs: "Our own lie fooled you.",
  nextTime: "Next time!",
  tie: "Tie at the top!",
  theyPlayOn: "They play one more fact for the win.",
  wrong: "Wrong!",
  outOfDecider: "You are out of the decider.",
  readTheFact: "Tie! Read the fact",
  firstTapRule: "The first right tap wins. A wrong tap is out.",
  whichIsTrueQuick: "Which one is true? Quick!",
  youGotIt: "You got it!",
  nobodyGotIt: "Nobody got it",
  gotIt: (name: string) => `${name} got it`,

  lieForMe: "Lie for me",

  // Phone and TV
  question: (n: number) => `Question ${n}`,
  whoWrote: "Who wrote this lie?",

  // TV
  questionOf: (n: number, of: number) => `Question ${n} of ${of}`,
  tieAtTheTop: "Tie at the top",
  doublePoints: "Double points",
  writeALie: "Write a lie that sounds true",
  lastDouble: "Last one! Double points",
  isTrue: "True",
  /** Stands between a lie and the names of its writers. */
  writtenBy: (_writers: number) => "was written by",
  houseLie: "House lie",
  firstTapWins: "First right tap wins. A wrong tap is out.",
  /** Stands before the shapes of the players. */
  believedBy: (_players: number) => "Believed by",
};

export type Text = typeof en;
