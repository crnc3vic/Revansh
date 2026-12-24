import type { Action, Input } from "./controls.ts";
import type { PadSample } from "./protocol.ts";

/** Between two steps. As many as the server lets through in a second: Undo sends a whole drawing again, line by line. */
const MOST_ACTIONS = 150;

/** Collects what one phone sends and hands it to the simulation one step at a time. */
export class InputBuffer {
  private x = 0;
  private y = 0;
  private held = 0;
  private seen: { a: number; b: number } | null = null;
  private waitingA = 0;
  private waitingB = 0;
  private lastSeq = -1;
  private actions: Action[] = [];

  sample([x, y, held, a, b, seq]: PadSample): void {
    if (seq <= this.lastSeq) return;
    this.lastSeq = seq;
    this.x = x;
    this.y = y;
    this.held = held;
    // Presses are running totals, so a tap between two samples still counts.
    if (this.seen) {
      this.waitingA = Math.min(3, this.waitingA + Math.max(0, a - this.seen.a));
      this.waitingB = Math.min(3, this.waitingB + Math.max(0, b - this.seen.b));
    }
    this.seen = { a, b };
  }

  action(action: Action): void {
    if (this.actions.length < MOST_ACTIONS) this.actions.push(action);
  }

  /** Lets go of everything. Called when a phone disconnects, and between matches. */
  release(): void {
    this.x = this.y = this.held = this.waitingA = this.waitingB = 0;
    this.seen = null;
    this.lastSeq = -1;
    this.actions = [];
  }

  take(): Input {
    const pressedA = this.waitingA > 0;
    const pressedB = this.waitingB > 0;
    if (pressedA) this.waitingA--;
    if (pressedB) this.waitingB--;
    const actions = this.actions;
    if (actions.length > 0) this.actions = [];
    return {
      x: this.x,
      y: this.y,
      a: (this.held & 1) !== 0 || pressedA,
      b: (this.held & 2) !== 0 || pressedB,
      pressedA,
      pressedB,
      actions,
    };
  }
}
