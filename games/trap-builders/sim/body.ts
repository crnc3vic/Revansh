import { clamp, STEP } from "@gamerr/kit";
import { type Cells, FACES } from "./pieces.ts";
import { HIGH, RULES, WIDE } from "./rules.ts";

// Bots try thousands of jumps with this code, so it looks things up as directly as it can.
const DT = STEP;
const R = RULES;
const [COLUMNS, ROWS, HALF, TALL] = [WIDE, HIGH, RULES.halfWidth, RULES.height];

/** Everything about a sock that running and jumping need. The bots plan with the same code. */
export interface Body {
  /** Middle of the feet. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  face: 1 | -1;
  ground: boolean;
  /** The side on which a wall is touched in the air: -1, 0 or 1. */
  wall: number;
  /** Time left in which a jump still counts as one from the ground. */
  coyote: number;
  wallTime: number;
  wallSide: number;
  /** Time left for a press that came early. */
  want: number;
  /** Rising from a jump of its own, so that letting go makes it lower. */
  rising: number;
  /** The stick has no say for this long. */
  lock: number;
  /** Seconds since the feet left something. */
  air: number;
  /** Where that was. */
  fromX: number;
  fromY: number;
  limp: boolean;
  /** How strongly it is pulled down. 1 is usual. */
  pull: number;
}

export interface Shelf {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export type Happened = "jump" | "wallJump" | "land" | "bounce" | null;

export const newBody = (x: number, y: number, face: 1 | -1, pull = 1): Body => ({
  x,
  y,
  vx: 0,
  vy: 0,
  face,
  ground: true,
  wall: 0,
  coyote: 0,
  wallTime: 0,
  wallSide: 0,
  want: 0,
  rising: -1,
  lock: 0,
  air: 0,
  fromX: x,
  fromY: y,
  limp: false,
  pull,
});

const toward = (v: number, goal: number, most: number) =>
  v < goal ? Math.min(goal, v + most) : Math.max(goal, v - most);

/** Full speed at half a tilt, because nobody looks at the thumb. */
export function tilt(x: number): number {
  const size = Math.abs(x);
  if (size < R.tiltDead) return 0;
  return Math.sign(x) * clamp((size - R.tiltDead) / (R.fullTilt - R.tiltDead), 0, 1);
}

const E = 1e-6;

/** The first cell that a sock overlaps, or 0. Knows the same edges of the room as `cellAt`. */
function blocked(cells: Cells, x: number, y: number): number {
  const l = Math.floor(x - HALF + E);
  const r = Math.floor(x + HALF - E);
  if (l < 0 || r >= COLUMNS) return 1;
  const low = Math.max(0, Math.floor(y + E));
  if (low >= ROWS) return 0;
  const b = low * COLUMNS;
  const under = (cells[b + l] as number) || (cells[b + r] as number);
  const high = Math.floor(y + TALL - E);
  if (under !== 0 || high >= ROWS || high <= low) return under;
  const t = high * COLUMNS;
  return (cells[t + l] as number) || (cells[t + r] as number);
}

/** Moves one sock by one step. */
export function moveBody(
  b: Body,
  cells: Cells,
  shelves: readonly Shelf[],
  stick: number,
  pressed: boolean,
  held: boolean,
): Happened {
  let happened: Happened = null;
  const pace = b.limp ? R.limpRun : R.run;
  const x = tilt(stick);
  if (pressed) b.want = R.buffer;
  if (x !== 0 && b.lock <= 0) b.face = x > 0 ? 1 : -1;

  if (b.lock > 0) b.lock -= DT;
  else {
    const gain = !b.ground ? R.airGain : x === 0 ? R.runStop : R.runGain;
    // A bounce may carry a sock faster than it runs. Going along with it does not brake.
    const along = !b.ground && Math.abs(b.vx) > pace && Math.sign(x) === Math.sign(b.vx);
    if (!along) b.vx = toward(b.vx, x * pace, gain * DT);
  }

  if (b.want > 0) {
    if (b.ground || b.coyote > 0) {
      b.vy = b.limp ? R.limpJump : R.jump;
      happened = "jump";
    } else if (b.wallTime > 0 && !b.limp) {
      b.vy = R.wallUp;
      b.vx = -b.wallSide * R.wallAway;
      b.face = b.wallSide > 0 ? -1 : 1;
      b.lock = R.wallLock;
      happened = "wallJump";
    }
    if (happened) {
      b.want = b.coyote = b.wallTime = b.rising = b.air = 0;
      b.fromX = b.x;
      b.fromY = b.y;
      b.ground = false;
    } else b.want -= DT;
  }

  if (!b.ground) {
    let pull = R.gravity * b.pull;
    if (b.rising >= 0) {
      b.rising += DT;
      if (b.vy <= 0) b.rising = -1;
      else if (!held && b.rising > R.leastRise) pull *= R.cut;
    }
    if (held && Math.abs(b.vy) < R.hangSpeed) pull *= R.hang;
    else if (b.vy < 0) pull *= R.fallGain;
    b.vy = Math.max(b.vy - pull * DT, -R.fallMax);
    if (b.wall !== 0 && Math.sign(x) === b.wall && !b.limp) b.vy = Math.max(b.vy, -R.wallSlide);
  } else b.vy = 0;
  b.coyote -= DT;
  b.wallTime -= DT;

  // Sideways.
  b.wall = 0;
  const nextX = b.x + b.vx * DT;
  const hitSide = blocked(cells, nextX, b.y);
  if (hitSide === 0) b.x = nextX;
  else {
    const side = b.vx > 0 ? 1 : -1;
    const top = Math.floor(b.y + E) + 1;
    if (!b.ground && b.vy < 6 && top - b.y <= R.lip && blocked(cells, nextX, top) === 0) {
      b.x = nextX;
      b.y = top;
      b.vy = Math.min(b.vy, 0);
    } else {
      b.x = side > 0 ? Math.floor(nextX + HALF) - HALF : Math.ceil(nextX - HALF) + HALF;
      const face = FACES[hitSide - 2];
      if (hitSide > 1 && face?.[0] === -side) {
        b.vx = -side * R.bounceSide;
        b.vy = R.bounceSideUp;
        b.ground = false;
        b.rising = -1;
        b.lock = 0.2;
        return "bounce";
      }
      b.vx = 0;
      b.wall = side;
      if (!b.ground) {
        b.wallTime = R.wallCoyote;
        b.wallSide = side;
      }
    }
  }

  // Up and down.
  const was = b.ground;
  const fromY = b.y;
  b.y += b.ground ? -0.02 : b.vy * DT;
  b.ground = false;
  const hit = blocked(cells, b.x, b.y);
  if (hit !== 0) {
    if (b.vy > 0) {
      const slip = [R.corner, -R.corner].find((d) => blocked(cells, b.x + d, b.y) === 0);
      if (slip !== undefined) b.x += slip / 2;
      else {
        b.y = Math.floor(b.y + TALL) - TALL;
        const down = hit > 1 && FACES[hit - 2]?.[1] === -1;
        b.vy = down ? -R.bounceSide : 0;
        if (down) return "bounce";
      }
      // While it slides past the corner it stays at the same height.
      if (slip !== undefined && blocked(cells, b.x, b.y) !== 0) b.y = fromY;
    } else {
      b.y = Math.floor(b.y + E) + 1;
      const up = softUnder(cells, b);
      if (up) {
        b.vy = R.bounceUp;
        b.rising = -1;
        b.air = 0;
        b.fromX = b.x;
        b.fromY = b.y;
        return "bounce";
      }
      b.ground = true;
    }
  }
  if (!b.ground && b.vy <= 0) {
    for (const s of shelves) {
      const top = s.y + 1;
      if (b.x < s.x - 0.2 || b.x > s.x + 3.2) continue;
      if (fromY < top - 0.12 - Math.abs(s.vy) * DT || b.y > top + (was ? 0.12 : 0)) continue;
      b.y = top + s.vy * DT;
      const aside = b.x + s.vx * DT;
      if (blocked(cells, aside, b.y) === 0) b.x = aside;
      b.ground = true;
      break;
    }
  }
  if (b.ground) {
    if (!was) {
      happened = happened ?? "land";
      b.rising = -1;
    }
    b.coyote = R.coyote;
    b.wallTime = 0;
    b.air = 0;
    b.fromX = b.x;
    b.fromY = b.y;
    b.vy = was ? 0 : b.vy;
  } else {
    if (was && happened !== "jump") b.vy = 0;
    b.air += DT;
  }
  return happened;
}

/** Stands with most of its feet on the soft side of a cushion. */
function softUnder(cells: Cells, b: Body): boolean {
  const row = Math.max(0, Math.floor(b.y - 0.5)) * COLUMNS;
  const middle = cells[row + Math.floor(b.x)];
  if (middle !== 0) return middle === 2;
  return cells[row + Math.floor(b.x - HALF + 0.05)] === 2 || cells[row + Math.floor(b.x + HALF - 0.05)] === 2;
}
