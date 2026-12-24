/** Something large that is built bit by bit. It can stop at every `yield` until the next picture. */
export type Steps<T> = Generator<void, T, void>;

/** Does all steps at once. */
export function finish<T>(steps: Steps<T>): T {
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
  }
}

/**
 * Builds the next round while people read the scores, one step in every picture. Built in one go, a new
 * landscape stops the picture for a third of a second on a TV.
 */
export class Ahead<T> {
  private key: string | null = null;
  private steps: Steps<T> | null = null;
  private made: { value: T } | null = null;

  /** Call this in every picture while there is time. `key` names what is wanted. */
  work(key: string, start: () => Steps<T>): void {
    if (this.key !== key) {
      this.key = key;
      this.steps = start();
      this.made = null;
    }
    if (!this.steps) return;
    const { done, value } = this.steps.next();
    if (!done) return;
    this.made = { value };
    this.steps = null;
  }

  /** Hands over what is wanted, once, and builds what is still missing at once. */
  take(key: string, start: () => Steps<T>): T {
    const ready = this.key === key;
    const value = ready && this.made ? this.made.value : finish((ready && this.steps) || start());
    this.key = this.steps = this.made = null;
    return value;
  }
}
