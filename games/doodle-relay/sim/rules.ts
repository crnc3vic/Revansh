/** Every number that affects play. Times in seconds. */
export const RULES = {
  draw: 60,
  guess: 30,
  /** A quick match has fewer and shorter steps. */
  quickDraw: 40,
  quickGuess: 25,
  quickSteps: 4,
  /** What is left at most when nearly everybody is done, so that nobody waits for long. */
  hurry: 15,
  /** Answers that arrive this long after zero still count, because phones are slower than the clock. */
  grace: 0.8,
  /** The letters travel. */
  post: 1.6,

  maxLength: 40,

  /** The show of one letter: its first word, each drawing, each guess, and how it ended. */
  first: 2,
  drawing: 3.2,
  guessed: 2.2,
  verdict: 3.4,

  /** Entries in each vote. The ones with the most hearts get in. */
  ballot: 6,
  vote: 20,
  allVoted: 1,
  results: 8,

  delivered: 1000,
  drawingVote: 500,
  mistakeVote: 250,
};

/** What the host can change. */
export const OPTIONS = [{ id: "time", values: ["usual", "long"], usual: "usual" }] as const;

/** Long timers give this many times the time to draw, guess and vote. */
export const LONG = 2;

/** The six pens: ink, red, blue, green, yellow and brown. */
export const PENS = ["#1c2033", "#e2382b", "#2a63d6", "#159a55", "#f5a81c", "#8a5530"] as const;
