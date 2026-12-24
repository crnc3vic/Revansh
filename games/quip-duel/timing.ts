import type { Duel, State } from "./sim/index.ts";

/** With many players there are many duels, so each one is a little shorter. */
const pace = (state: Readonly<State>) => (state.players.length >= 7 ? 0.85 : 1);

/** Read: the prompt stands alone, then one answer follows the other. */
const FIRST = 1.8;
const eachAnswer = (duel: Readonly<Duel>) => (duel.lines > 1 ? 2.2 : duel.entries.length > 3 ? 1.2 : 1.5);

/** The moment at which answer `i` of a duel appears. */
export const answerAt = (state: Readonly<State>, duel: Readonly<Duel>, i: number) =>
  (FIRST + i * eachAnswer(duel)) * pace(state);

export const readTime = (state: Readonly<State>, duel: Readonly<Duel>) =>
  answerAt(state, duel, duel.entries.length) + 0.3;

/**
 * Result: the votes land, then the writers show themselves, then the points appear. Phones keep to this too, so
 * that nobody reads the result in their hand before the TV shows it.
 */
export const VOTES_AT = 0.2;
export const NAME_AT = 1.9;
export const PAY_AT = 3;
export const resultTime = (state: Readonly<State>, duel: Readonly<Duel>) =>
  (duel.open.length > 1 ? (duel.lines > 1 ? 9 : 6.8) : 5.6) * pace(state);
