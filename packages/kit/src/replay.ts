import type { Action, Input } from "./controls.ts";

/**
 * What changed for one seat since the step before: its stick, buttons and answers. Only the number of the seat
 * means that nobody is there any more. Buttons: 1 = A, 2 = B, 4 = A was pressed, 8 = B was pressed.
 */
export type InputChange =
  [seat: number] | [seat: number, x: number, y: number, buttons: number, actions?: readonly Action[]];

const HELD = 3;

const buttonsOf = (i: Input) => (i.a ? 1 : 0) | (i.b ? 2 : 0) | (i.pressedA ? 4 : 0) | (i.pressedB ? 8 : 0);

/** A seat that keeps its thumb still for this step. */
const still = (i: Input): Input => ({ x: i.x, y: i.y, a: i.a, b: i.b, pressedA: false, pressedB: false, actions: [] });

/** Writes down the inputs of a match step by step, so that another TV can play the same match. */
export class InputWriter {
  private last: (Input | undefined)[];

  /** `inputs` are those of the step before, when the match already runs. */
  constructor(inputs: readonly (Input | undefined)[] = []) {
    this.last = [...inputs];
  }

  write(inputs: readonly (Input | undefined)[]): InputChange[] {
    const changes: InputChange[] = [];
    for (let seat = 0; seat < Math.max(inputs.length, this.last.length); seat++) {
      const now = inputs[seat];
      const before = this.last[seat];
      if (!now) {
        if (before) changes.push([seat]);
        continue;
      }
      const buttons = buttonsOf(now);
      if (now.actions.length > 0) changes.push([seat, now.x, now.y, buttons, now.actions]);
      else if (!before || now.x !== before.x || now.y !== before.y || buttons !== (buttonsOf(before) & HELD))
        changes.push([seat, now.x, now.y, buttons]);
    }
    this.last = [...inputs];
    return changes;
  }

  /** What every seat holds now, for a TV that starts to read here. */
  held(): InputChange[] {
    return this.last.flatMap((input, seat): InputChange[] =>
      input ? [[seat, input.x, input.y, buttonsOf(input) & HELD]] : [],
    );
  }
}

/** The other side of `InputWriter`. */
export class InputReader {
  private readonly inputs: (Input | undefined)[] = [];

  constructor(held: readonly InputChange[] = []) {
    this.read(held);
  }

  /** The inputs of the next step, by seat. */
  read(changes: readonly InputChange[]): Input[] {
    for (const [seat, input] of this.inputs.entries()) if (input) this.inputs[seat] = still(input);
    for (const [seat, x, y, buttons, actions] of changes) {
      if (x === undefined || y === undefined || buttons === undefined) delete this.inputs[seat];
      else {
        const [a, b] = [(buttons & 1) !== 0, (buttons & 2) !== 0];
        const [pressedA, pressedB] = [(buttons & 4) !== 0, (buttons & 8) !== 0];
        this.inputs[seat] = { x, y, a, b, pressedA, pressedB, actions: actions ?? [] };
      }
    }
    return this.inputs as Input[];
  }
}

const isBox = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

/**
 * Makes `target` equal to `source`, and keeps the objects that are in it. A view may hold on to them, so a picture
 * that has drifted a little is put right without a jump.
 */
export function settle(target: object, source: object): void {
  const to = target as Record<string, unknown>;
  const from = source as Record<string, unknown>;
  if (Array.isArray(target) && Array.isArray(source)) target.length = source.length;
  for (const key of Object.keys(to)) if (!(key in from)) delete to[key];
  for (const [key, value] of Object.entries(from)) {
    const old = to[key];
    if (isBox(old) && isBox(value) && Array.isArray(old) === Array.isArray(value)) settle(old, value);
    else to[key] = value;
  }
}

/** Equal states have equal fingerprints. */
export function fingerprint(value: unknown): string {
  let h = 2166136261;
  const text = JSON.stringify(value, (_, v) =>
    v instanceof Map || v instanceof Set
      ? [...v]
      : ArrayBuffer.isView(v)
        ? Array.from(v as unknown as ArrayLike<number>)
        : v,
  );
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(16);
}
