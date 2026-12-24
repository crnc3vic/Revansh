/** Everything that people read in this game. The other languages have the same shape. */
export const en = {
  title: "The Outsider",
  tagline: "Everybody knows the word. One of you is only pretending.",
  how: {
    goal: "All but one know the word. Find that player, or stay hidden if it is you.",
    play: "Everybody adds one line to the same drawing. Then you talk and vote.",
    tip: "Show that you know the word, but not so clearly that the outsider guesses it.",
  },
  awards: {
    perfectDisguise: "Perfect disguise",
    goodNose: "Good nose",
    wronglyAccused: "Wrongly accused",
    sureEarly: "Knew it first",
    longestLines: "Longest lines",
    goodSport: "Good sport",
  },

  options: {
    rounds: { name: "Rounds", values: { "3": "3", "5": "5", "7": "7" } },
    time: { name: "Time", values: { usual: "Usual", long: "Long" } },
  },

  // Phone
  watching: "Watching",
  youAreOut: "You are the outsider! Act as if you knew.",
  youKnow: "You know the word. Somebody does not.",
  oneLine: (category: string, word: string) => `One line. ${category}: ${word}`,
  known: (category: string, word: string) => `${category}: ${word}.`,
  whoIsIt: "Whom do you suspect?",
  youAreNext: "You are next!",
  lineDone: "Your line is on the door",
  look: "Look at the TV",
  readyToVote: "Ready to vote",
  waitForVote: "Ready. You can still change your suspect.",
  voteFor: "Who does not know the word?",
  counting: "The votes are being counted.",
  caught: (name: string) => `${name} is caught!`,
  oneGuess: "One guess is left to win after all.",
  yourGuess: (category: string) => `Caught! Name the word and you still win. ${category}`,
  theWord: "The word",
  tooRude: "Keep it friendly. Try another one.",
  points: (n: number) => (n === 1 ? "1 point for you" : `${n} points for you`),
  wordWas: (word: string) => `The word was: ${word}`,

  // TV
  round: (n: number, of: number) => `Round ${n} of ${of}`,
  category: "Category",
  next: (name: string) => `Next: ${name}`,
  readPhone: "Read your phone. Keep it secret.",
  oneDoesNotKnow: "One of you does not know the word",
  draws: "draws one line",
  lap: (n: number, of: number) => `Lap ${n} of ${of}`,
  talk: "Talk! Who drew something odd?",
  tapReady: "Tap Ready when you want to vote",
  vote: "Vote on your phone",
  outsiderIs: "The outsider is…",
  lastGuess: "One guess to win after all",
  itWas: "The word was",
  outsiderWas: "The outsider",
  guessed: (word: string) => `“${word}”`,
  noGuess: "No guess",
  escaped: "Got away with it!",
  guessedIt: "Caught, but knew the word!",
  found: "Caught!",
};

export type Text = typeof en;
