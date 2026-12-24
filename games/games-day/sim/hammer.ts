import { angleTo, type Emit, type Input, lerp, mix, NO_INPUT, STEP } from "@gamerr/kit";
import { RULES } from "./rules.ts";
import type { Mark } from "./types.ts";

const R = RULES.hammer;

export interface Thrower {
  seat: number;
  /** Place along the line. The field lies towards +z. */
  x: number;
  mode: "ready" | "spin" | "fly" | "dizzy";
  /** Where the hammer is around the toy. At 0 it would fly straight up the field. */
  angle: number;
  /** Radians per second. */
  spin: number;
  held: number;
  wait: number;
  flight: { angle: number; distance: number; time: number; total: number; foul: boolean } | null;
  best: number;
  bestAt: number;
  /** Direction of the best throw, for its flag. */
  bestAngle: number;
  last: number | null;
  throws: number;
}

export interface Hammer {
  kind: "hammer";
  clock: number;
  seed: number;
  throwers: Thrower[];
}

export function startHammer(seats: readonly number[], seed: number): Hammer {
  return {
    kind: "hammer",
    clock: R.seconds,
    seed,
    throwers: seats.map((seat, i) => ({
      seat,
      x: (i - (seats.length - 1) / 2) * R.spacing,
      mode: "ready",
      angle: Math.PI,
      spin: 0,
      held: 0,
      wait: 0,
      flight: null,
      best: 0,
      bestAt: 0,
      bestAngle: 0,
      last: null,
      throws: 0,
    })),
  };
}

export const reach = (spin: number) => R.base + R.perSpin * spin * spin;

export function stepHammer(s: Hammer, inputs: readonly Input[], emit: Emit): boolean {
  s.clock -= STEP;
  for (const t of s.throwers) {
    const input = inputs[t.seat] ?? NO_INPUT;
    switch (t.mode) {
      case "ready":
        t.wait = Math.max(0, t.wait - STEP);
        // No new throw after the bell, but those in the air still count.
        if (t.wait > 0 || !input.a || s.clock <= 0) break;
        t.mode = "spin";
        // Each spin starts somewhere else, so counting seconds is no substitute for watching.
        t.angle = Math.PI + (mix(s.seed, t.seat, t.throws) - 0.5) * 2.4;
        t.held = 0;
        t.spin = R.slowSpin;
        emit({ type: "spin", seat: t.seat, x: t.x });
        break;
      case "spin":
        if (!input.a || s.clock <= 0) {
          letGo(t, emit);
          break;
        }
        t.held += STEP;
        t.spin = lerp(R.fastSpin, R.slowSpin, Math.exp(-t.held / R.spinUp));
        t.angle += t.spin * STEP;
        if (t.held < R.dizzyAfter) break;
        t.mode = "dizzy";
        t.wait = R.dizzySeconds;
        emit({ type: "dizzy", seat: t.seat, x: t.x, power: 0.5, buzz: [t.seat] });
        break;
      case "dizzy":
        t.wait -= STEP;
        if (t.wait <= 0) t.mode = "ready";
        break;
      case "fly": {
        const f = t.flight as NonNullable<Thrower["flight"]>;
        f.time += STEP;
        if (f.time < f.total) break;
        land(s, t, f, emit);
        t.mode = "ready";
        t.flight = null;
        t.wait = R.restSeconds;
      }
    }
  }
  return s.clock <= 0 && s.throwers.every((t) => t.mode !== "fly" && t.mode !== "spin");
}

function letGo(t: Thrower, emit: Emit): void {
  const angle = angleTo(0, t.angle);
  const foul = Math.abs(angle) > R.sector;
  const distance = foul ? 2.4 : reach(t.spin);
  t.mode = "fly";
  t.throws++;
  t.flight = { angle, distance, time: 0, total: foul ? 0.18 : 0.6 + distance / 45, foul };
  emit({ type: "throw", seat: t.seat, x: t.x, power: t.spin / R.fastSpin });
}

function land(s: Hammer, t: Thrower, f: NonNullable<Thrower["flight"]>, emit: Emit): void {
  const x = t.x - Math.sin(f.angle) * f.distance;
  const z = Math.cos(f.angle) * f.distance;
  if (f.foul) {
    t.last = 0;
    emit({ type: "cage", seat: t.seat, x, z, power: 0.6, buzz: [t.seat] });
    return;
  }
  t.last = z;
  const better = z > t.best;
  if (better) {
    t.best = z;
    t.bestAt = s.clock;
    t.bestAngle = f.angle;
  }
  emit({
    type: "thud",
    seat: t.seat,
    x,
    z,
    power: better ? 1 : 0.4,
    text: z.toFixed(1),
    ...(better ? { buzz: [t.seat] } : {}),
  });
}

export function marksHammer(s: Hammer): Mark[] {
  return s.throwers.map((t) => ({
    seat: t.seat,
    value: t.best,
    tie: t.bestAt,
    unit: t.best > 0 ? "throw" : "none",
    shown: t.best,
  }));
}
