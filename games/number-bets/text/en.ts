import { grouped } from "@gamerr/kit";

const chips = (n: number) => grouped("en", n);

export const en = {
  title: "Bet the Number",
  tagline: "Guess a number, then bet on whose guess is best.",
  how: {
    goal: "Win chips with good bets. The biggest bank wins.",
    play: "Type your guess. Then put chips on the guesses you trust, also on others'.",
    tip: "The nearest guess that is not too high wins. Slightly too low is good.",
  },
  awards: {
    sharpGuess: "Knows the numbers",
    bigFish: "Caught the big fish",
    allIn: "Nerves of steel",
    doubter: "Trusts nobody",
    twoHooks: "Two hooks in the water",
    calmSea: "Calm as the sea",
  },
  options: {
    questions: { name: "Questions", values: { "5": "5", "7": "7", "10": "10" } },
    time: { name: "Time", values: { usual: "Usual", long: "Double" } },
    bank: { name: "Bet up to", values: { quarter: "A quarter", half: "Half", all: "Everything" } },
  },

  // Phone
  watching: "Watching",
  inTheBank: (n: number) => `${chips(n)} in your bank`,
  change: (n: string) => `Your guess: ${n}. Change it?`,
  guessIs: (n: string) => `Your guess: ${n}`,
  firstChip: "Free chip 1: which guess is best?",
  secondChip: "Free chip 2: the same or another?",
  yours: "yours",
  chipHere: "1 chip",
  addFromBank: (field: string) => `Add from your bank to “${field}”?`,
  nothing: "Nothing",
  onlyFree: "only the free chips",
  canWin: (n: number) => `wins ${chips(n)}`,
  betsAreIn: "Your chips are in",
  placed: (n: number, field: string) => `${chips(n)} on “${field}”.`,
  lookAtTv: "Look at the TV",
  nothingWon: "Nothing won",
  yourGuessWon: "Your guess was the best!",
  yourBetWon: "Your chips were right.",
  nextTime: "Next time!",
  tie: "Tie at the top!",
  theyPlayOn: "They guess one more number for the win.",
  nearestWins: "One more number. The nearest guess wins.",
  youWereNearest: "You were nearest!",
  wasNearest: (name: string) => `${name} was nearest`,

  // Phone and TV
  question: (n: number) => `Question ${n}`,
  lastQuestion: "Last question",
  nobodyGuessed: "Nobody guessed. Next one!",
  pays: (odds: number) => `${odds} to 1`,
  allTooHigh: "All too high",

  // TV
  questionOf: (n: number, of: number) => `Question ${n} of ${of}`,
  guessNow: "Guess the number",
  betNow: "Best guess that is not too high?",
  everything: "Now you can bet everything",
  answer: "Answer",
  source: "Source",
  tieAtTheTop: "Tie: the nearest guess wins",
};

export type Text = typeof en;
