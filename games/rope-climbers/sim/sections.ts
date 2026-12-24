import { TAU } from "@gamerr/kit";

/**
 * The mountain. All rock is a column that reaches down for ever, so the ground is a row of heights. Planks float
 * and can be jumped through from below.
 */
export interface Rock {
  x0: number;
  x1: number;
  top: number;
}

export interface Plank {
  x0: number;
  x1: number;
  y: number;
  /** Falls soon after someone steps on it. */
  loose: boolean;
  /** Glides back and forth by this much around its place. */
  dx: number;
  dy: number;
  period: number;
  phase: number;
}

export interface Thorns {
  x0: number;
  x1: number;
  y: number;
}

/** A wheel of cheese that rolls back and forth. */
export interface Wheel {
  x0: number;
  x1: number;
  y: number;
  radius: number;
  period: number;
  phase: number;
}

export interface Hay {
  x: number;
  y: number;
}

export interface Pass {
  x0: number;
  x1: number;
  phase: number;
}

export interface Spot {
  x: number;
  y: number;
}

/** One stop on the way up, for bots and for the view. */
export interface Stop {
  x0: number;
  x1: number;
  y: number;
  /** Index into the planks, or -1 for rock. */
  plank: number;
  /** Jump on the hay here to get to the next stop. */
  hay: number;
}

export interface Mountain {
  rocks: Rock[];
  planks: Plank[];
  thorns: Thorns[];
  wheels: Wheel[];
  hay: Hay[];
  passes: Pass[];
  bells: Spot[];
  /** The start of each section, and last the platform of the cable car. */
  flags: Spot[];
  /** Below this a section has nothing to stand on. */
  floors: number[];
  route: Stop[];
  /** Upper corners of the rock, from left to right. The rope bends around them. */
  corners: Spot[];
  end: number;
}

class Builder {
  x = 0;
  y = 0;
  private lowest = 0;
  readonly m: Mountain = {
    rocks: [],
    planks: [],
    thorns: [],
    wheels: [],
    hay: [],
    passes: [],
    bells: [],
    flags: [],
    floors: [],
    route: [],
    corners: [],
    end: 0,
  };

  begin(): void {
    this.lowest = this.y;
    this.ground(8);
    this.m.flags.push({ x: this.x - 3.7, y: this.y });
  }

  finish(): void {
    this.ground(3);
    this.m.floors.push(this.lowest);
  }

  /** Rock to walk on. */
  ground(width: number): this {
    const { route } = this.m;
    this.rock(width);
    const last = route.at(-1);
    // Level ground that continues is one stop.
    if (last && last.plank < 0 && last.hay < 0 && last.x1 === this.x - width && last.y === this.y) last.x1 = this.x;
    else this.stop(width, -1);
    return this;
  }

  gap(width: number): this {
    this.x += width;
    return this;
  }

  up(height: number): this {
    this.y += height;
    this.lowest = Math.min(this.lowest, this.y);
    return this;
  }

  plank(width: number, extra: Partial<Plank> = {}): this {
    const { x, y } = this;
    this.m.planks.push({ x0: x, x1: x + width, y, loose: false, dx: 0, dy: 0, period: 5, phase: 0, ...extra });
    this.x += width;
    this.stop(width, this.m.planks.length - 1);
    return this;
  }

  loose(width: number): this {
    return this.plank(width, { loose: true });
  }

  thorny(width: number): this {
    this.m.thorns.push({ x0: this.x, x1: this.x + width, y: this.y });
    this.rock(width);
    return this;
  }

  /** A stretch of ground on which a cheese rolls. */
  cheese(width: number, period: number, phase = 0): this {
    const { x, y } = this;
    this.m.wheels.push({ x0: x + 0.8, x1: x + width - 0.8, y, radius: 0.75, period, phase });
    return this.ground(width);
  }

  bouncy(): this {
    this.m.hay.push({ x: this.x + 1, y: this.y });
    this.rock(2);
    this.stop(2, -1, this.m.hay.length - 1);
    return this;
  }

  windy(width: number, phase = 0): this {
    this.m.passes.push({ x0: this.x, x1: this.x + width, phase });
    return this;
  }

  /** A bell, measured from here. */
  bell(dx: number, dy: number): this {
    this.m.bells.push({ x: this.x + dx, y: this.y + dy });
    return this;
  }

  private rock(width: number): void {
    this.m.rocks.push({ x0: this.x, x1: this.x + width, top: this.y });
    this.x += width;
  }

  private stop(width: number, plank: number, hay = -1): void {
    this.m.route.push({ x0: this.x - width, x1: this.x, y: this.y, plank, hay });
  }
}

export interface Section {
  id: string;
  /** 1 to 3. Easy ones come first on the way up. */
  level: 1 | 2 | 3;
  build(b: Builder): void;
}

/** Up to 2.5 up and 5 across can be jumped. Everything above 3 across needs the whole herd. */
export const SECTIONS: readonly Section[] = [
  {
    id: "steps",
    level: 1,
    build: (b) =>
      b
        .bell(1, 2.4)
        .ground(3)
        .up(1.6)
        .ground(4)
        .bell(1.2, 1.6)
        .gap(2.4)
        .ground(5)
        .up(1.8)
        .bell(2, 2.6)
        .ground(4)
        .gap(2.8)
        .up(-1)
        .ground(5)
        .bell(1.4, -2.2)
        .gap(2.8)
        .ground(4),
  },
  {
    id: "firstLeap",
    level: 1,
    build: (b) =>
      b
        .ground(3)
        .bell(1.8, 2)
        .gap(3.6)
        .ground(7)
        .bell(1.8, 2)
        .gap(3.8)
        .up(-1)
        .ground(6)
        .bell(1.9, -2.6)
        .gap(3.8)
        .up(1)
        .ground(5),
  },
  {
    id: "planks",
    level: 1,
    build: (b) =>
      b
        .ground(2)
        .gap(2)
        .up(1)
        .plank(3)
        .bell(1, 1.6)
        .gap(2)
        .up(1)
        .plank(3)
        .gap(2.2)
        .bell(1.4, 2.4)
        .plank(3)
        .gap(2)
        .up(1)
        .ground(5)
        .bell(1.3, -2.4)
        .gap(2.6)
        .ground(4),
  },
  {
    id: "brambles",
    level: 1,
    build: (b) =>
      b
        .ground(3)
        .bell(1, 2.3)
        .thorny(2)
        .ground(5)
        .up(1.4)
        .ground(3)
        .bell(1.2, 2.3)
        .thorny(2.4)
        .ground(5)
        .gap(3)
        .bell(1.3, 2.2)
        .thorny(1.2)
        .ground(5),
  },
  {
    id: "haystack",
    level: 1,
    build: (b) =>
      b
        .ground(3)
        .bouncy()
        .bell(-1, 4.6)
        .up(4)
        .ground(7)
        .bell(1.5, 1.8)
        .gap(3)
        .ground(4)
        .bouncy()
        .up(3.6)
        .bell(1, 2)
        .ground(6),
  },
  {
    id: "looseStones",
    level: 2,
    build: (b) =>
      b
        .ground(2)
        .gap(1.6)
        .loose(2.6)
        .gap(1.4)
        .loose(2.6)
        .bell(0.8, 2.2)
        .gap(1.6)
        .up(0.8)
        .loose(2.6)
        .gap(1.5)
        .ground(6)
        .bell(1, -2.4)
        .gap(2)
        .loose(3)
        .gap(1.8)
        .up(0.8)
        .loose(3)
        .bell(0.8, 2.2)
        .gap(1.6)
        .ground(4),
  },
  {
    id: "chimney",
    level: 2,
    build: (b) =>
      b
        .ground(5.4)
        .up(2.1)
        .gap(-5.4)
        .plank(2.4)
        .up(2.1)
        .gap(0.6)
        .plank(2.4)
        .bell(-1, 1.4)
        .up(2.1)
        .gap(-5.4)
        .plank(2.4)
        .up(2.1)
        .gap(0.6)
        .plank(2.4)
        .bell(-6.6, 1)
        .up(1.6)
        .ground(6)
        .bell(1.4, 2)
        .gap(3)
        .ground(5),
  },
  {
    id: "gondolas",
    level: 2,
    build: (b) =>
      b
        .ground(2)
        .gap(3.4)
        .plank(3.6, { dx: 1.8, period: 5 })
        .bell(1.9, 2.2)
        .gap(4)
        .ground(6)
        .gap(2.4)
        .bell(1.5, 5)
        .plank(3.6, { dy: 1.7, period: 5.5 })
        .gap(2.2)
        .up(1.2)
        .ground(6),
  },
  {
    id: "rollingCheese",
    level: 2,
    build: (b) =>
      b
        .ground(3)
        .cheese(9, 5)
        .bell(-4.5, 2.4)
        .ground(3)
        .up(1.6)
        .ground(4)
        .gap(3.4)
        .bell(-1.7, 2)
        .ground(3)
        .cheese(10, 5, 0.4)
        .bell(-5, 2.4)
        .ground(3),
  },
  {
    id: "windyPass",
    level: 2,
    build: (b) =>
      b
        .ground(3)
        .windy(24)
        .ground(7)
        .bell(1.5, 1.8)
        .gap(3)
        .ground(7)
        .bell(-3, 2.5)
        .gap(3.2)
        .up(1)
        .ground(6)
        .bell(1.5, -2.3)
        .gap(3)
        .ground(4),
  },
  {
    id: "bigGap",
    level: 3,
    build: (b) =>
      b
        .ground(6)
        .bell(2.3, 2.3)
        .gap(4.6)
        .ground(9)
        .bell(2.4, 2.2)
        .gap(4.7)
        .up(-0.6)
        .ground(9)
        .bell(2, -2.8)
        .gap(4.4)
        .ground(5),
  },
  {
    id: "stairOfStones",
    level: 3,
    build: (b) =>
      b
        .ground(2)
        .gap(1.6)
        .up(1.5)
        .loose(2.6)
        .gap(1.4)
        .up(1.5)
        .loose(2.6)
        .bell(0.7, 2)
        .gap(1.4)
        .up(1.5)
        .loose(2.6)
        .gap(1.4)
        .up(1.2)
        .ground(6)
        .bell(1.7, 1.8)
        .gap(3.6)
        .ground(3)
        .thorny(2)
        .bell(-1, 2.3)
        .ground(5),
  },
  {
    id: "cheeseCellar",
    level: 3,
    build: (b) =>
      b
        .ground(3)
        .cheese(8, 4.2)
        .bell(-4, 2.4)
        .gap(3.2)
        .cheese(8, 4.4, 0.5)
        .bell(-4, 2.4)
        .gap(3)
        .up(1.4)
        .ground(3)
        .thorny(2)
        .bell(-1, 2.3)
        .ground(4),
  },
  {
    id: "stormRidge",
    level: 3,
    build: (b) =>
      b
        .ground(3)
        .windy(27)
        .gap(2.4)
        .plank(4)
        .bell(1.2, 2)
        .gap(2.4)
        .plank(4)
        .gap(2.4)
        .up(1)
        .ground(6)
        .bell(1.8, -2.5)
        .gap(3.6)
        .ground(8),
  },
  {
    id: "lifts",
    level: 3,
    build: (b) =>
      b
        .ground(2)
        .gap(2.2)
        .up(1.2)
        .plank(3.4, { dy: 1.8, period: 5 })
        .bell(1.1, 2.4)
        .gap(2.2)
        .up(1.4)
        .plank(3.4, { dy: 1.8, period: 5, phase: 0.5 })
        .gap(2)
        .up(1.2)
        .ground(6)
        .bell(2.2, 2.2)
        .gap(4.2)
        .ground(6),
  },
];

export function buildMountain(ids: readonly string[]): Mountain {
  const b = new Builder();
  for (const id of ids) {
    const section = SECTIONS.find((s) => s.id === id);
    if (!section) throw new Error(`No section ${id}`);
    b.begin();
    section.build(b);
    b.finish();
  }
  // The platform of the cable car.
  b.begin();
  b.ground(14);
  b.finish();
  const { m } = b;
  m.end = b.x;
  for (const [i, rock] of m.rocks.entries()) {
    const left = m.rocks[i - 1];
    const right = m.rocks[i + 1];
    if (!left || left.x1 < rock.x0 || left.top < rock.top) m.corners.push({ x: rock.x0, y: rock.top });
    if (!right || right.x0 > rock.x1 || right.top < rock.top) m.corners.push({ x: rock.x1, y: rock.top });
  }
  return m;
}

let last: { key: string; mountain: Mountain } | null = null;

/** The mountain for these sections. It never changes, so it stays out of the state. */
export function mountainOf(ids: readonly string[]): Mountain {
  const key = ids.join();
  if (last?.key !== key) last = { key, mountain: buildMountain(ids) };
  return last.mountain;
}

/** Where a plank is at this moment, as a shift from its place. */
export function shift(plank: Plank, time: number): Spot {
  if (plank.dx === 0 && plank.dy === 0) return { x: 0, y: 0 };
  const s = Math.sin((time / plank.period + plank.phase) * TAU);
  return { x: plank.dx * s, y: plank.dy * s };
}

/** Middle of a wheel. It slows down before it turns. */
export function wheelX(wheel: Wheel, time: number): number {
  const c = Math.cos((time / wheel.period + wheel.phase) * TAU);
  return (wheel.x0 + wheel.x1) / 2 - (c * (wheel.x1 - wheel.x0)) / 2;
}
