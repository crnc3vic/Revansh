import { clamp, STEP } from "@gamerr/kit";
import { PINS, RULES } from "./rules.ts";

/** Seen from above. `x` is to the right and `z` is down the lane. */
export interface Pin {
  /** 0 is the head pin, then row by row from left to right. */
  spot: number;
  /** The middle of the pin. */
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** 0 stands, a quarter turn lies flat. */
  tilt: number;
  /** Direction of the fall in radians. 0 is down the lane, positive is to the right. */
  heading: number;
  spin: number;
  /** 1 just after a push that was too weak, then back to 0. */
  wobble: number;
  /** In the pit. */
  gone: boolean;
}

export interface Ball {
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** Side of the gutter that it fell into, or 0. */
  gutter: -1 | 0 | 1;
}

export const FLAT = Math.PI / 2;

export function spotAt(spot: number): { x: number; z: number } {
  const row = spot < 1 ? 0 : spot < 3 ? 1 : spot < 6 ? 2 : 3;
  const first = (row * (row + 1)) / 2;
  return { x: (spot - first - row / 2) * PINS.gap, z: RULES.length + row * PINS.gap * Math.sqrt(0.75) };
}

export const placePin = (spot: number): Pin => ({
  spot,
  ...spotAt(spot),
  vx: 0,
  vz: 0,
  tilt: 0,
  heading: 0,
  spin: 0,
  wobble: 0,
  gone: false,
});

export const rack = (): Pin[] => Array.from({ length: 10 }, (_, spot) => placePin(spot));
export const isUp = (pin: Readonly<Pin>) => pin.tilt === 0;
const moves = (p: Readonly<Pin>) => !p.gone && !isUp(p) && (p.tilt < FLAT || Math.hypot(p.vx, p.vz) > 0.05);

/** True while a pin still falls or slides. */
export const isBusy = (pins: readonly Pin[]) => pins.some(moves);

/** Half the length that a pin covers on the floor, along its heading. */
const reach = (p: Readonly<Pin>) => Math.sin(p.tilt) * (PINS.tall / 2 - PINS.radius);

/** Moves the ball and the pins by one step. `hit` gets the speed of every knock. */
export function movePins(ball: Ball, pins: Pin[], hit: (speed: number, byBall: boolean) => void): void {
  const dt = STEP / PINS.parts;
  for (let part = 0; part < PINS.parts; part++) {
    ball.x += ball.vx * dt;
    ball.z += ball.vz * dt;
    if (ball.gutter === 0 && Math.abs(ball.x) > RULES.halfWidth && ball.z < PINS.pit) ball.gutter = ball.x > 0 ? 1 : -1;
    if (ball.gutter !== 0) ball.vx = 0;
    for (const p of pins) slide(p, dt);
    if (ball.gutter === 0 && ball.z < PINS.pit) for (const p of pins) if (!p.gone) strike(ball, p, hit);
    for (let i = 0; i < pins.length; i++) {
      for (let j = i + 1; j < pins.length; j++) {
        const [p, q] = [pins[i] as Pin, pins[j] as Pin];
        if (!p.gone && !q.gone && (!isUp(p) || !isUp(q))) knock(p, q, hit);
      }
    }
  }
}

function slide(p: Pin, dt: number): void {
  p.wobble = Math.max(0, p.wobble - dt * 1.4);
  if (p.gone || isUp(p)) return;
  p.x += p.vx * dt;
  p.z += p.vz * dt;
  p.heading += p.spin * dt;
  const speed = Math.hypot(p.vx, p.vz);
  p.tilt = Math.min(FLAT, p.tilt + (4 + speed * 1.5) * dt);
  const keep = speed > 0 ? Math.max(0, 1 - (PINS.friction * dt) / speed) : 0;
  p.vx *= keep;
  p.vz *= keep;
  p.spin *= 1 - 1.8 * dt;
  const wide = PINS.wall - PINS.radius - Math.abs(Math.sin(p.heading)) * reach(p);
  if (Math.abs(p.x) > wide) {
    p.x = clamp(p.x, -wide, wide);
    if (p.vx * p.x > 0) p.vx *= -PINS.bounce;
    p.spin *= -0.5;
  }
  if (p.z > PINS.pit) p.gone = true;
}

/** Starts the fall of a pin that was standing. */
function topple(p: Pin, side: number): void {
  p.tilt = 0.02;
  p.heading = Math.atan2(p.vx, p.vz);
  p.spin = clamp(side * 3, -9, 9);
}

/** Position along a pin, from -reach to reach, that is nearest to a point. */
function along(p: Pin, x: number, z: number): number {
  const half = reach(p);
  return clamp((x - p.x) * Math.sin(p.heading) + (z - p.z) * Math.cos(p.heading), -half, half);
}

/** Speed of the point of a pin that is `s` from its middle. */
const speedX = (p: Pin, s: number) => p.vx + p.spin * s * Math.cos(p.heading);
const speedZ = (p: Pin, s: number) => p.vz - p.spin * s * Math.sin(p.heading);

/** How much a push along `n` at `s` moves that point, for a pin of weight 1. */
function give(p: Pin, s: number, nx: number, nz: number): number {
  const arm = s * (nx * Math.cos(p.heading) - nz * Math.sin(p.heading));
  return 1 + arm * arm * TURN;
}
/** One over the turning weight of a pin. */
const TURN = 12 / PINS.tall ** 2;

function push(p: Pin, s: number, nx: number, nz: number, amount: number): void {
  p.vx += nx * amount;
  p.vz += nz * amount;
  p.spin = clamp(p.spin + s * (nx * Math.cos(p.heading) - nz * Math.sin(p.heading)) * amount * TURN, -14, 14);
}

function strike(ball: Ball, p: Pin, hit: (speed: number, byBall: boolean) => void): void {
  const s = along(p, ball.x, ball.z);
  const dx = p.x + Math.sin(p.heading) * s - ball.x;
  const dz = p.z + Math.cos(p.heading) * s - ball.z;
  const far = Math.hypot(dx, dz);
  const deep = PINS.ballRadius + PINS.radius - far;
  if (deep <= 0 || far === 0) return;
  const [nx, nz] = [dx / far, dz / far];
  p.x += nx * deep;
  p.z += nz * deep;
  const rx = ball.vx - speedX(p, s);
  const rz = ball.vz - speedZ(p, s);
  const closing = rx * nx + rz * nz;
  if (closing <= 0) return;
  const up = isUp(p);
  const amount = ((1 + PINS.bounce) * closing) / (1 / PINS.ballWeight + give(p, s, nx, nz));
  push(p, s, nx, nz, amount);
  ball.vx -= (nx * amount) / PINS.ballWeight;
  ball.vz -= (nz * amount) / PINS.ballWeight;
  if (up) {
    topple(p, rx * nz - rz * nx);
    hit(closing, true);
  }
}

/** Two pins, of which at least one has been hit. */
function knock(p: Pin, q: Pin, hit: (speed: number, byBall: boolean) => void): void {
  const near = PINS.radius * 2;
  if (Math.hypot(p.x - q.x, p.z - q.z) > reach(p) + reach(q) + near) return;
  // The nearest points of two pins. A few rounds of "nearest to the other" find them.
  let s = along(p, q.x, q.z);
  let t = 0;
  for (let i = 0; i < 3; i++) {
    t = along(q, p.x + Math.sin(p.heading) * s, p.z + Math.cos(p.heading) * s);
    s = along(p, q.x + Math.sin(q.heading) * t, q.z + Math.cos(q.heading) * t);
  }
  const dx = q.x + Math.sin(q.heading) * t - p.x - Math.sin(p.heading) * s;
  const dz = q.z + Math.cos(q.heading) * t - p.z - Math.cos(p.heading) * s;
  const far = Math.hypot(dx, dz);
  if (far >= near || far === 0) return;
  const [nx, nz] = [dx / far, dz / far];
  const rx = speedX(p, s) - speedX(q, t);
  const rz = speedZ(p, s) - speedZ(q, t);
  const closing = rx * nx + rz * nz;
  if (closing <= 0) return;
  const amount = ((1 + PINS.bounce) * closing) / (give(p, s, nx, nz) + give(q, t, nx, nz));
  const still = isUp(p) ? p : isUp(q) ? q : null;
  if (still && amount < PINS.toppleSpeed) {
    // Too weak. The standing pin wobbles, and the other one loses its push.
    still.wobble = 1;
    if (still === q) push(p, s, nx, nz, -closing / give(p, s, nx, nz));
    else push(q, t, nx, nz, closing / give(q, t, nx, nz));
    return;
  }
  push(p, s, nx, nz, -amount);
  push(q, t, nx, nz, amount);
  if (still) {
    topple(still, rx * nz - rz * nx);
    hit(closing, false);
  }
}
