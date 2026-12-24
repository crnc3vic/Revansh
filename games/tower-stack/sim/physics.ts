/**
 * Rigid bodies with corners, in two dimensions. Made for one job: a tall stack that stands still until
 * it should not. No bounce. Contacts are soft springs, solved in small substeps, and the forces of the last step are
 * the first guess for the next one. That keeps a stack of twenty pieces quiet.
 *
 * Everything that lasts is plain data in `World`. The arrays below only save memory work inside one step.
 */
import type { Point } from "./pieces.ts";

export interface Body {
  /** Unique in a round, 0 to 1023. */
  id: number;
  corners: readonly Point[];
  radius: number;
  x: number;
  y: number;
  angle: number;
  vx: number;
  vy: number;
  spin: number;
  /** One divided by the mass. 0 cannot be pushed. */
  im: number;
  /** One divided by the moment of inertia. 0 cannot be turned. */
  ii: number;
  /** Bodies in different groups pass through each other. Group 0 meets everybody. */
  group: number;
  /** Force with which each touching corner holds on to a neighbour. The weaker of the two counts. */
  grip: number;
  /** Pulls the angle back to 0. 0 is no spring. */
  spring: number;
}

export interface World {
  bodies: Body[];
  /** Forces of the last step, as key, push, rub, key, push, rub and so on. */
  memory: number[];
}

export interface PhysicsRules {
  gravity: number;
  fallSpeed: number;
  friction: number;
}

const SUBSTEPS = 4;
/** Corners this close already count as touching. */
const MARGIN = 0.04;
/** Fastest speed at which overlapping bodies are pushed apart. */
const PUSH_OUT = 3;
const HERTZ = 30;
const DAMPING = 10;
/** Seconds. How strongly a spring slows its own swing. */
const SPRING_BRAKE = 0.35;

/**
 * Bodies as rows of plain numbers while a step is solved, because that is several times faster than reading
 * them from objects of different kinds.
 */
const ROW = 8;
const X = 0;
const Y = 1;
const ANGLE = 2;
const VX = 3;
const VY = 4;
const SPIN = 5;
const IM = 6;
const II = 7;
let now = new Float64Array(ROW * 128);
/** The same rows at the beginning of the step. */
let start = new Float64Array(ROW * 128);

interface Contact {
  /** Where the rows of the two bodies begin. */
  a: number;
  b: number;
  nx: number;
  ny: number;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  gap: number;
  key: number;
  /** Most that this corner can pull. */
  hold: number;
  push: number;
  rub: number;
  massN: number;
  massT: number;
}

/** World corners and edge normals, as x, y pairs. */
interface Outline {
  points: number[];
  normals: number[];
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

const newContact = (): Contact => ({
  a: 0,
  b: 0,
  nx: 0,
  ny: 0,
  ax: 0,
  ay: 0,
  bx: 0,
  by: 0,
  gap: 0,
  key: 0,
  hold: 0,
  push: 0,
  rub: 0,
  massN: 0,
  massT: 0,
});

const contacts: Contact[] = [];
let used = 0;
const outlines: Outline[] = [];
const last = new Map<number, number>();

function outline(i: number, body: Body): Outline {
  const o: Outline = outlines[i] ?? { points: [], normals: [], minX: 0, maxX: 0, minY: 0, maxY: 0 };
  outlines[i] = o;
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);
  const n = body.corners.length;
  o.points.length = o.normals.length = n * 2;
  o.minX = o.minY = Number.POSITIVE_INFINITY;
  o.maxX = o.maxY = Number.NEGATIVE_INFINITY;
  for (let k = 0; k < n; k++) {
    const [cx, cy] = body.corners[k] as Point;
    const x = body.x + cx * cos - cy * sin;
    const y = body.y + cx * sin + cy * cos;
    o.points[k * 2] = x;
    o.points[k * 2 + 1] = y;
    if (x < o.minX) o.minX = x;
    if (x > o.maxX) o.maxX = x;
    if (y < o.minY) o.minY = y;
    if (y > o.maxY) o.maxY = y;
  }
  for (let k = 0; k < n; k++) {
    const j = ((k + 1) % n) * 2;
    const dx = (o.points[j] as number) - (o.points[k * 2] as number);
    const dy = (o.points[j + 1] as number) - (o.points[k * 2 + 1] as number);
    const d = Math.hypot(dx, dy);
    o.normals[k * 2] = dy / d;
    o.normals[k * 2 + 1] = -dx / d;
  }
  return o;
}

let bestEdge = 0;
/** The largest gap between `b` and any edge of `a`. */
function widestGap(a: Outline, b: Outline): number {
  let best = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < a.points.length; i += 2) {
    const nx = a.normals[i] as number;
    const ny = a.normals[i + 1] as number;
    const px = a.points[i] as number;
    const py = a.points[i + 1] as number;
    let low = Number.POSITIVE_INFINITY;
    for (let k = 0; k < b.points.length; k += 2) {
      const d = nx * ((b.points[k] as number) - px) + ny * ((b.points[k + 1] as number) - py);
      if (d < low) low = d;
    }
    if (low > best) {
      best = low;
      bestEdge = i;
      if (best > MARGIN) return best;
    }
  }
  return best;
}

/** Do two bodies overlap? `room` widens the first one. */
export function overlaps(a: Body, b: Body, room = 0): boolean {
  const oa = outline(1022, a);
  const ob = outline(1023, b);
  return widestGap(oa, ob) < -room && widestGap(ob, oa) < -room;
}

function collide(world: World, i: number, j: number): void {
  const a = world.bodies[i] as Body;
  const b = world.bodies[j] as Body;
  const oa = outlines[i] as Outline;
  const ob = outlines[j] as Outline;
  const gapA = widestGap(oa, ob);
  const edgeA = bestEdge;
  if (gapA > MARGIN) return;
  const gapB = widestGap(ob, oa);
  const edgeB = bestEdge;
  if (gapB > MARGIN) return;
  // `r` gives the flat side, `o` lies on it. Prefer `a`, so the choice does not flicker.
  const flip = gapB > gapA + 0.01;
  const r = flip ? ob : oa;
  const o = flip ? oa : ob;
  const edge = flip ? edgeB : edgeA;
  const nx = r.normals[edge] as number;
  const ny = r.normals[edge + 1] as number;
  let other = 0;
  let least = Number.POSITIVE_INFINITY;
  for (let k = 0; k < o.normals.length; k += 2) {
    const d = nx * (o.normals[k] as number) + ny * (o.normals[k + 1] as number);
    if (d < least) {
      least = d;
      other = k;
    }
  }
  const tx = -ny;
  const ty = nx;
  const next = (edge + 2) % r.points.length;
  const from = tx * (r.points[edge] as number) + ty * (r.points[edge + 1] as number);
  const to = tx * (r.points[next] as number) + ty * (r.points[next + 1] as number);
  const otherNext = (other + 2) % o.points.length;
  const x1 = o.points[other] as number;
  const y1 = o.points[other + 1] as number;
  const x2 = o.points[otherNext] as number;
  const y2 = o.points[otherNext + 1] as number;
  const s1 = tx * x1 + ty * y1;
  const s2 = tx * x2 + ty * y2;
  const face = nx * (r.points[edge] as number) + ny * (r.points[edge + 1] as number);
  // The other edge runs the opposite way: its start is near `to`, its end near `from`.
  if (s1 < from || s2 > to) return;
  for (let end = 0; end < 2; end++) {
    const s = end === 0 ? Math.min(s1, to) : Math.max(s2, from);
    const t = Math.abs(s1 - s2) < 1e-6 ? end : (s1 - s) / (s1 - s2);
    const x = x1 + (x2 - x1) * t;
    const y = y1 + (y2 - y1) * t;
    const gap = nx * x + ny * y - face;
    if (gap > MARGIN) continue;
    const c = contacts[used] ?? newContact();
    contacts[used] = c;
    used++;
    c.a = i * ROW;
    c.b = j * ROW;
    c.nx = flip ? -nx : nx;
    c.ny = flip ? -ny : ny;
    // Halfway between the two surfaces.
    const px = x - nx * gap * 0.5;
    const py = y - ny * gap * 0.5;
    c.ax = px - a.x;
    c.ay = py - a.y;
    c.bx = px - b.x;
    c.by = py - b.y;
    c.gap = gap;
    c.hold = Math.min(a.grip, b.grip);
    c.key = ((a.id * 1024 + b.id) * 2 + (flip ? 1 : 0)) * 128 + (edge / 2) * 16 + other + end;
    const ra = c.ax * c.ny - c.ay * c.nx;
    const rb = c.bx * c.ny - c.by * c.nx;
    c.massN = 1 / (a.im + b.im + a.ii * ra * ra + b.ii * rb * rb);
    const qa = c.ax * c.nx + c.ay * c.ny;
    const qb = c.bx * c.nx + c.by * c.ny;
    c.massT = 1 / (a.im + b.im + a.ii * qa * qa + b.ii * qb * qb);
  }
}

function impulse(c: Contact, x: number, y: number): void {
  const { a, b } = c;
  const m = now;
  const ima = m[a + IM] as number;
  const imb = m[b + IM] as number;
  m[a + VX] = (m[a + VX] as number) - x * ima;
  m[a + VY] = (m[a + VY] as number) - y * ima;
  m[a + SPIN] = (m[a + SPIN] as number) - (c.ax * y - c.ay * x) * (m[a + II] as number);
  m[b + VX] = (m[b + VX] as number) + x * imb;
  m[b + VY] = (m[b + VY] as number) + y * imb;
  m[b + SPIN] = (m[b + SPIN] as number) + (c.bx * y - c.by * x) * (m[b + II] as number);
}

/** How far a body has moved since the beginning of the step: along x, along y, or turned. */
const moved = (row: number, what: number): number => (now[row + what] as number) - (start[row + what] as number);

function solve(h: number, friction: number, pushOut: boolean): void {
  const m = now;
  for (let i = 0; i < used; i++) {
    const c = contacts[i] as Contact;
    const { a, b, nx, ny, ax, ay, bx, by } = c;
    const turnA = moved(a, ANGLE);
    const turnB = moved(b, ANGLE);
    const dx = moved(b, X) - turnB * by - moved(a, X) + turnA * ay;
    const dy = moved(b, Y) + turnB * bx - moved(a, Y) - turnA * ax;
    const gap = c.gap + dx * nx + dy * ny;
    let bias = 0;
    let stiff = 1;
    let soft = 0;
    if (gap > 0) bias = gap / h;
    else if (pushOut) {
      const omega = 2 * Math.PI * (m[a + IM] === 0 ? HERTZ * 2 : HERTZ);
      const a1 = 2 * DAMPING + h * omega;
      const a2 = h * omega * a1;
      soft = 1 / (1 + a2);
      stiff = a2 * soft;
      bias = Math.max((omega / a1) * gap, -PUSH_OUT);
    }
    let vx = speedX(m, b, by) - speedX(m, a, ay);
    let vy = speedY(m, b, bx) - speedY(m, a, ax);
    const hold = c.hold * h;
    const push = Math.max(-hold, c.push - c.massN * stiff * (vx * nx + vy * ny + bias) - soft * c.push);
    const dn = push - c.push;
    c.push = push;
    impulse(c, nx * dn, ny * dn);
    vx = speedX(m, b, by) - speedX(m, a, ay);
    vy = speedY(m, b, bx) - speedY(m, a, ax);
    const most = friction * (push + hold);
    const rub = Math.max(-most, Math.min(most, c.rub - c.massT * (vy * nx - vx * ny)));
    const dt = rub - c.rub;
    c.rub = rub;
    impulse(c, -ny * dt, nx * dt);
  }
}

/** Speed of a point of a body, `dy` above or `dx` beside its middle. */
const speedX = (m: Float64Array, row: number, dy: number) => (m[row + VX] as number) - (m[row + SPIN] as number) * dy;
const speedY = (m: Float64Array, row: number, dx: number) => (m[row + VY] as number) + (m[row + SPIN] as number) * dx;

/** Moves the world by `dt`. `touch` is called once for each pair of bodies that touch. */
export function simulate(world: World, dt: number, rules: PhysicsRules, touch: (a: Body, b: Body) => void): void {
  const { bodies, memory } = world;
  used = 0;
  last.clear();
  for (let i = 0; i < memory.length; i += 3) last.set(memory[i] as number, i);
  if (now.length < bodies.length * ROW) {
    now = new Float64Array(bodies.length * ROW * 2);
    start = new Float64Array(bodies.length * ROW * 2);
  }
  bodies.forEach((body, i) => {
    outline(i, body);
    const row = i * ROW;
    now[row + X] = body.x;
    now[row + Y] = body.y;
    now[row + ANGLE] = body.angle;
    now[row + VX] = body.vx;
    now[row + VY] = body.vy;
    now[row + SPIN] = body.spin;
    now[row + IM] = body.im;
    now[row + II] = body.ii;
  });
  start.set(now);
  for (let i = 0; i < bodies.length; i++) {
    const a = bodies[i] as Body;
    const oa = outlines[i] as Outline;
    for (let j = i + 1; j < bodies.length; j++) {
      const b = bodies[j] as Body;
      const ob = outlines[j] as Outline;
      if (oa.minX > ob.maxX + MARGIN || ob.minX > oa.maxX + MARGIN) continue;
      if (oa.minY > ob.maxY + MARGIN || ob.minY > oa.maxY + MARGIN) continue;
      if (a.group !== b.group && a.group !== 0 && b.group !== 0) continue;
      if (a.im + a.ii === 0 && b.im + b.ii === 0) continue;
      const before = used;
      collide(world, i, j);
      if (used > before) touch(a, b);
    }
  }
  for (let i = 0; i < used; i++) {
    const c = contacts[i] as Contact;
    const at = last.get(c.key);
    c.push = at === undefined ? 0 : (memory[at + 1] as number);
    c.rub = at === undefined ? 0 : (memory[at + 2] as number);
  }
  const springs = bodies.map((body) => body.spring);
  const h = dt / SUBSTEPS;
  for (let sub = 0; sub < SUBSTEPS; sub++) {
    for (let i = 0; i < bodies.length; i++) {
      const row = i * ROW;
      if ((now[row + IM] as number) > 0)
        now[row + VY] = Math.max(-rules.fallSpeed, (now[row + VY] as number) - rules.gravity * h);
      const ii = now[row + II] as number;
      if (ii === 0) continue;
      const spring = springs[i] as number;
      const spin = now[row + SPIN] as number;
      // An implicit spring and brake: stays calm however stiff it is.
      if (spring > 0)
        now[row + SPIN] =
          (spin - h * spring * (now[row + ANGLE] as number) * ii) / (1 + h * spring * ii * (SPRING_BRAKE + h));
      else now[row + SPIN] = spin * (1 - 0.4 * h);
    }
    for (let i = 0; i < used; i++) {
      const c = contacts[i] as Contact;
      impulse(c, c.nx * c.push - c.ny * c.rub, c.ny * c.push + c.nx * c.rub);
    }
    solve(h, rules.friction, true);
    for (let row = 0; row < bodies.length * ROW; row += ROW) {
      now[row + X] = (now[row + X] as number) + (now[row + VX] as number) * h;
      now[row + Y] = (now[row + Y] as number) + (now[row + VY] as number) * h;
      now[row + ANGLE] = (now[row + ANGLE] as number) + (now[row + SPIN] as number) * h;
    }
    solve(h, rules.friction, false);
  }
  bodies.forEach((body, i) => {
    const row = i * ROW;
    body.x = now[row + X] as number;
    body.y = now[row + Y] as number;
    body.angle = now[row + ANGLE] as number;
    body.vx = now[row + VX] as number;
    body.vy = now[row + VY] as number;
    body.spin = now[row + SPIN] as number;
  });
  memory.length = used * 3;
  for (let i = 0; i < used; i++) {
    const c = contacts[i] as Contact;
    memory[i * 3] = c.key;
    memory[i * 3 + 1] = c.push;
    memory[i * 3 + 2] = c.rub;
  }
}
