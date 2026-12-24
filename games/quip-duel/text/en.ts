export const en = {
  title: "Cheap Laughs",
  tagline: "Two answers, one prompt. The room pays in chips.",
  how: {
    goal: "Make the room laugh. Votes for your answers are points.",
    play: "Type something funny on your phone. Then two answers meet, and the others vote.",
    tip: "Your answer is up? Keep quiet. The TV shows who wrote it after the vote.",
  },
  awards: {
    wholeBag: "Took the whole bag",
    biggestPile: "Biggest pile of chips",
    audienceDarling: "Darling of the audience",
    greatMinds: "Great minds think alike",
    leftovers: "Served leftovers",
    quickBeak: "Quickest beak",
    goodTaste: "Knows what is funny",
    laughsAtOwnJokes: "Laughs at own jokes",
  },

  options: {
    duels: { name: "Duels", values: { "1": "1", "2": "2", "3": "3" } },
    time: { name: "Time", values: { usual: "Usual", long: "Double" } },
  },

  // Phone and TV
  roundOf: (n: number, of: number) => (of === 1 ? "One round" : `Round ${n} of ${of}`),
  lastRound: "Last round",
  decider: "Decider",
  paysTimes: (n: number): string => (n === 1 ? "" : "Double points"),
  points: (n: number) => (n === 1 ? "+1 point" : `+${n} points`),
  noPoints: "No points",

  // Phone
  twoPrompts: "You get two prompts. Be funny.",
  oneSet: "The same prompt for all. Give three answers.",
  oneLine: "A tie! One prompt decides.",
  yourAnswer: "Your answer",
  yourLine: (n: number, of: number) => `Answer ${n} of ${of}`,
  reheat: "Reheat an old joke (half points)",
  refused: {
    rude: "Keep it friendly.",
    empty: "Nobody can read that.",
  },
  allSent: "All sent!",
  othersWrite: "The others are still writing.",
  youVoteSoon: "You vote soon",
  theyWrite: "The players are writing.",
  lookAtTv: "Look at the TV",
  yoursIsUp: "Yours is up there",
  sayNothing: "Keep a straight beak.",
  whichIsFunnier: "Which one is funnier?",
  whichIsFunniest: "Which one is the funniest?",
  voteIsIn: "That was your vote",
  youLiked: (names: string[]) => `You voted for ${names.join(" and ")}.`,
  total: (n: number) => (n === 1 ? "1 point" : `${n} points`),
  thatIsAll: "That is all!",

  // TV
  writeNow: "Look at your phone",
  writeSomethingFunny: "Write something funny",
  writeThree: "Same prompt for all: three answers",
  voteNow: "Vote on your phone",
  votes: (n: number, of: number) => `${n} of ${of} votes`,
  noAnswer: "Nothing at all",
  reheated: "Reheated: half points",
  endings: {
    sweep: "The whole bag!",
    tied: "A tie!",
    alone: "No rival, all the chips!",
    same: "Same joke! No points",
    nobody: "Nobody gets a chip",
  },
  audience: (n: number) => `Audience: ${n}`,
  standings: "The score so far",
};

export type Text = typeof en;
