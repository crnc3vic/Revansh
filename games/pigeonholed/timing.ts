/**
 * The show after a vote: pigeons land one by one, then everybody's guess appears, then the points. Phones keep to
 * this too, so that nobody reads the result in their hand before the TV shows it.
 */
const FIRST = 0.9;
/** Few pigeons take their time, and many come faster. */
const gap = (votes: number) => Math.min(0.55, 4.4 / Math.max(1, votes));

/** The moment at which pigeon `i` of all these votes lands. */
export const landsAt = (votes: number, i: number) => FIRST + i * gap(votes);
/** How many have landed. */
export const landed = (votes: number, age: number) =>
  Math.max(0, Math.min(votes, Math.floor((age - FIRST) / gap(votes) + 1e-6) + 1));

export const guessesAt = (votes: number) => landsAt(votes, votes) + 0.5;
export const payAt = (votes: number) => guessesAt(votes) + 1.3;
export const revealTime = (votes: number) => payAt(votes) + 3.4;
