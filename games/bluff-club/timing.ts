import type { State } from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";

/**
 * Seconds after the start of a part. Points are paid in the moment in which the TV shows why, so phones and
 * scores never tell anything early.
 */

/** A believed lie: its writer is named. */
export const NAME_AT = 1.7;
/** The truth is marked. */
export const MARK_AT = 1.5;

/** With many lies each one is a little shorter. */
export const lieTime = (state: Readonly<State>) => RULES.lie * (state.order.length > 4 ? 0.85 : 1);
