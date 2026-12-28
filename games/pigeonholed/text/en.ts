/** Everything that people read in this game. The other languages have the same shape. */
export const en = {
  title: "Pigeonholed",
  tagline: "Who fits the question? The pigeons have an opinion.",
  how: {
    goal: "Know what the others think of you. Right guesses are points.",
    play: "Give two secret votes to whoever fits. Then guess how many you got yourself.",
    tip: "Nobody ever learns who voted for whom, so be honest.",
  },
  awards: {
    favourite: "Favourite perch in town",
    spotless: "Not a single feather",
    knowsThemselves: "Looks into the mirror",
    readsTheRoom: "Reads the whole square",
    noDoubts: "Never in doubt",
    gossip: "Town gossip",
    quickThumb: "Quickest opinion",
    setInStone: "Set in stone",
  },

  options: {
    questions: { name: "Questions", values: { ready: "Ready-made", own: "We write" } },
    rounds: { name: "Rounds", values: { "5": "5", "8": "8", "12": "12" } },
  },

  // Phone and TV
  roundOf: (n: number, of: number) => `Question ${n} of ${of}`,
  lastRound: "Last question",
  isWriting: (name: string) => `${name} writes a question`,
  guesses: { most: "The most", some: "Some", none: "None" },
  points: (n: number) => (n === 1 ? "+1 point" : `+${n} points`),

  // Phone
  lookAtTv: "Look at the TV",
  aboutOneOfYou: "It will be about one of you.",
  yourTurn: "Write a question about this group",
  whoIs: "Who would …?",
  useReady: "Take a ready-made one",
  refused: {
    rude: "Keep it friendly.",
    empty: "Nobody can read that.",
  },
  firstVote: "Who fits best? First vote",
  secondVote: "Second vote: the same or another",
  again: "Again: both votes",
  howManyForYou: "How many votes do you get?",
  pays: (n: number) => (n === 1 ? "1 point" : `${n} points`),
  whoGetsMost: "Bonus: who gets the most?",
  me: "Me",
  allSent: "All sent!",
  othersVote: "The others are still thinking.",
  noPoints: "No points",
  youGot: (n: number) => (n === 0 ? "You got no votes." : n === 1 ? "You got 1 vote." : `You got ${n} votes.`),
  noGuess: "You made no guess.",
  youAreNext: "You write the next question!",
  thatIsAll: "That is all!",

  // TV
  bonusRound: "Bonus: also name who gets the most",
  voteNow: "Vote on your phone",
  said: "says",
  names: "names",
  askedBy: (name: string) => `asked by ${name}`,
};

export type Text = typeof en;
