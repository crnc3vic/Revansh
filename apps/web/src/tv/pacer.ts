import { STEP } from "@gamerr/kit";

/** Steps kept in reserve against a network that delivers unevenly. */
const LEAST = 3;
const MOST = 18;
/** With this many more than that, playing a little faster would take too long. */
const JUMP = 30;
/** After this long without a gap, a smaller reserve may do. */
const CALM_SECONDS = 10;

/** Decides when to play the steps that arrive from another TV, so that the match runs smoothly and hardly late. */
export class Pacer {
  /** Time since the last step, for smooth drawing. */
  ahead = 0;
  /** Steps to keep in reserve. It grows with every gap. */
  reserve = LEAST;
  private filling = true;
  private calm = 0;

  /** How many of the `waiting` steps to play now. `running` is false when no more are to come for the moment. */
  due(dt: number, waiting: number, running: boolean): number {
    if (this.filling) {
      if (running && waiting < this.reserve) return 0;
      this.filling = false;
      this.ahead = 0;
    }
    if (waiting > this.reserve + JUMP) {
      this.ahead = 0;
      return waiting - this.reserve;
    }
    this.calm += dt;
    if (this.calm > CALM_SECONDS) {
      this.calm = 0;
      this.reserve = Math.max(LEAST, this.reserve - 1);
    }
    const speed = running ? Math.min(1.5, Math.max(0.9, 1 + (waiting - this.reserve) * 0.03)) : 1;
    this.ahead += dt * speed;
    const steps = Math.floor(this.ahead / STEP + 1e-9);
    if (steps <= waiting) {
      this.ahead = Math.max(0, this.ahead - steps * STEP);
      return steps;
    }
    this.ahead = 0;
    this.filling = true;
    if (running) {
      this.calm = 0;
      this.reserve = Math.min(MOST, this.reserve + 3);
    }
    return waiting;
  }

  /** The steps start anew. What is known about the network stays. */
  restart(): void {
    this.ahead = 0;
    this.filling = true;
  }
}
