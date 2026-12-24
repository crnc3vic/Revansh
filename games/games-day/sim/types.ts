/** What a mark counts. `none` means that there is no mark yet. */
export type MarkUnit = "none" | "time" | "run" | "throw" | "points" | "tins";

/** What one player has reached in an event so far. */
export interface Mark {
  seat: number;
  /** Higher is better. 0 means no mark yet. */
  value: number;
  /** Decides between equal values. Higher is better. */
  tie: number;
  /** What the TV and the phone show: a number and what it counts. */
  unit: MarkUnit;
  shown: number;
}
