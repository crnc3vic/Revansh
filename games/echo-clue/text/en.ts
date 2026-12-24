import { plural } from "@gamerr/kit";

export const en = {
  title: "Echo Clue",
  tagline: "A clue that two of you shout is a clue that nobody hears.",
  how: {
    goal: "Together: help one player guess as many secret words as possible.",
    play: "Type one word as a clue. If you are the guesser, type the secret word.",
    tip: "Equal clues cancel each other, so do not write what everybody would write.",
  },
  awards: {
    ears: "Biggest ears",
    guide: "Best guide in the dark",
    twin: "Has a twin somewhere",
    prophet: "Knew it before",
    daring: "Flew first, looked later",
    careful: "Careful flyer",
    sleeper: "Best at hanging around",
  },
  outcomes: {
    dark: "The cave stays dark",
    glow: "The cave glows",
    bright: "The cave is bright!",
    blaze: "The whole cave sparkles!",
  },
  options: { time: { name: "Time", values: { usual: "Usual", double: "Double" } } },

  // Phones
  youGuess: "You guess first",
  guessHint: "The others see a secret word and send you clues.",
  youWrite: "You write clues",
  writeHint: "One word each. Do not tell anybody what you write.",
  oneClue: "One clue for this word:",
  clueOf: (n: number) => `Clue ${n} of 2 for this word:`,
  oneWord: "One word",
  refused: {
    oneWord: "One word only, without spaces. Again:",
    rude: "Not that word, please. Again:",
    close: "Too close to the secret word. Again:",
    again: "You have written that one. Another:",
  },
  full: "The cave is full of clues. Watch the TV.",
  waitFor: (names: string) => `Still writing: ${names}`,
  betClues: "Eyes shut! How many clues will be left?",
  twin: (word: string) => `${word}: somebody had it too`,
  twinHint: "Equal clues cancel each other.",
  noClue: "You sent no clue this time.",
  through: "Your clue got through!",
  whatIsIt: "What is it?",
  answer: "Your answer",
  pass: "Pass",
  betGuess: "Will the bat get it?",
  yes: "Yes!",
  no: "No way",
  lookAtTv: "Eyes on the TV",
  score: (n: number, of: number) => `${n} of ${of}`,

  // TV
  best: (n: number) => `Your best so far: ${n}`,
  newBest: "Your best ever!",
  closesEyes: (name: string) => `${name} flies in the dark`,
  writing: "The others are writing clues",
  echoes: "Listen",
  met: (n: number) => plural("en", n, { one: `${n} clue lost`, other: `${n} clues lost` }),
  allThrough: "Every clue got through",
  asks: (name: string) => `${name}, what is it?`,
  endings: { found: "Found!", pass: "Passed", wrong: "Wrong!", silence: "Nothing but silence" },
  said: (guess: string) => `The answer was ${guess}`,
  costs: "One more word is lost",
  costsPoint: "One crystal goes out",
  left: (n: number) => plural("en", n, { one: "last word", other: `${n} words left` }),
};

export type Text = typeof en;
