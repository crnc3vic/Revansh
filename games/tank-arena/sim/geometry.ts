import { type Block, CELL, HALF_X, HALF_Z } from "./yards.ts";

/** A crushed tank. It fills one square. */
export interface Cube {
  id: number;
  x: number;
  z: number;
  /** Whose tank it was. */
  seat: number;
  hits: number;
}

export interface Things {
  blocks: readonly Block[];
  cubes: readonly Cube[];
}

export interface Hit {
  distance: number;
  /** Direction that the surface faces. */
  nx: number;
  nz: number;
  /** Index of the cube, or -1. */
  cube: number;
  /** The fence around the yard. */
  fence: boolean;
}

const DIAGONAL = Math.SQRT1_2;

/**
 * Where a ball of radius `r` meets the first surface on its way. Fills `out` and returns true if that is
 * within `max`. The ball ignores whatever it starts inside of.
 */
export function cast(
  { blocks, cubes }: Things,
  x: number,
  z: number,
  dx: number,
  dz: number,
  r: number,
  max: number,
  out: Hit,
  fenceOnly = false,
): boolean {
  out.distance = max;
  out.cube = -1;
  out.fence = false;
  let found = false;
  const side = dx > 0 ? (HALF_X - r - x) / dx : dx < 0 ? (-HALF_X + r - x) / dx : Number.POSITIVE_INFINITY;
  const end = dz > 0 ? (HALF_Z - r - z) / dz : dz < 0 ? (-HALF_Z + r - z) / dz : Number.POSITIVE_INFINITY;
  const fence = Math.max(0, Math.min(side, end));
  if (fence <= max) {
    found = out.fence = true;
    out.distance = fence;
    out.nx = side <= end ? -Math.sign(dx) : 0;
    out.nz = side <= end ? 0 : -Math.sign(dz);
  }
  if (fenceOnly) return found;
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i] as Block;
    const ox = b.mx - x;
    const oz = b.mz - z;
    const far = b.far + r * 1.5;
    const off = ox * dz - oz * dx;
    const along = ox * dx + oz * dz;
    if (off > far || off < -far || along < -far || along - far > out.distance) continue;
    if (enter(b.x0 - r, b.z0 - r, b.x1 + r, b.z1 + r, b, r, x, z, dx, dz, out)) {
      found = true;
      out.cube = -1;
      out.fence = false;
    }
  }
  const h = CELL / 2 + r;
  for (let i = 0; i < cubes.length; i++) {
    const c = cubes[i] as Cube;
    const ox = c.x - x;
    const oz = c.z - z;
    const off = ox * dz - oz * dx;
    if (off > h * 1.5 || off < h * -1.5) continue;
    if (enter(c.x - h, c.z - h, c.x + h, c.z + h, null, r, x, z, dx, dz, out)) {
      found = true;
      out.cube = i;
      out.fence = false;
    }
  }
  return found;
}

function enter(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  slant: Block | null,
  r: number,
  x: number,
  z: number,
  dx: number,
  dz: number,
  out: Hit,
): boolean {
  let near = Number.NEGATIVE_INFINITY;
  let far = Number.POSITIVE_INFINITY;
  let nx = 0;
  let nz = 0;
  if (dx === 0) {
    if (x <= x0 || x >= x1) return false;
  } else {
    near = ((dx > 0 ? x0 : x1) - x) / dx;
    far = ((dx > 0 ? x1 : x0) - x) / dx;
    nx = -Math.sign(dx);
  }
  if (dz === 0) {
    if (z <= z0 || z >= z1) return false;
  } else {
    const a = ((dz > 0 ? z0 : z1) - z) / dz;
    if (a > near) {
      near = a;
      nx = 0;
      nz = -Math.sign(dz);
    }
    far = Math.min(far, ((dz > 0 ? z1 : z0) - z) / dz);
  }
  if (slant && slant.cx !== 0) {
    // The slanted side runs through the middle of the square.
    const sx = slant.cx * DIAGONAL;
    const sz = slant.cz * DIAGONAL;
    const away = (x - slant.mx) * sx + (z - slant.mz) * sz - r;
    const speed = dx * sx + dz * sz;
    if (speed === 0) {
      if (away >= 0) return false;
    } else {
      const t = -away / speed;
      if (speed > 0) far = Math.min(far, t);
      else if (t > near) {
        near = t;
        nx = sx;
        nz = sz;
      }
    }
  }
  if (near < -1e-6 || near >= far || near >= out.distance) return false;
  out.distance = Math.max(0, near);
  out.nx = nx;
  out.nz = nz;
  return true;
}

/** True if a point is inside a container, ramp or cube that is `r` larger on every side. */
export function inside({ blocks, cubes }: Things, x: number, z: number, r: number): boolean {
  for (const b of blocks) {
    if (x <= b.x0 - r || x >= b.x1 + r || z <= b.z0 - r || z >= b.z1 + r) continue;
    const away = ((x - b.mx) * b.cx + (z - b.mz) * b.cz) * DIAGONAL;
    if (b.cx === 0 || away < r) return true;
  }
  const h = CELL / 2 + r;
  return cubes.some((c) => Math.abs(x - c.x) < h && Math.abs(z - c.z) < h);
}

export interface Round {
  x: number;
  z: number;
  vx: number;
  vz: number;
}

/** Pushes a round body out of everything solid and stops it from driving in. */
export function pushOut({ blocks, cubes }: Things, body: Round, r: number): void {
  for (const b of blocks) {
    if (b.cx === 0) pushFromBox(body, r, b.x0, b.z0, b.x1, b.z1);
    else pushFromRamp(body, r, b);
  }
  for (const c of cubes) pushFromBox(body, r, c.x - CELL / 2, c.z - CELL / 2, c.x + CELL / 2, c.z + CELL / 2);
  const mx = HALF_X - r;
  const mz = HALF_Z - r;
  if (Math.abs(body.x) > mx) {
    body.x = Math.sign(body.x) * mx;
    body.vx = 0;
  }
  if (Math.abs(body.z) > mz) {
    body.z = Math.sign(body.z) * mz;
    body.vz = 0;
  }
}

function pushFromBox(body: Round, r: number, x0: number, z0: number, x1: number, z1: number): void {
  const { x, z } = body;
  if (x <= x0 - r || x >= x1 + r || z <= z0 - r || z >= z1 + r) return;
  const px = Math.max(x0, Math.min(x1, x));
  const pz = Math.max(z0, Math.min(z1, z));
  if (px !== x || pz !== z) {
    pushFromPoint(body, r, px, pz);
    return;
  }
  // The middle of the body is inside. Leave through the nearest side.
  const sides: [number, number, number][] = [
    [x - x0, -1, 0],
    [x1 - x, 1, 0],
    [z - z0, 0, -1],
    [z1 - z, 0, 1],
  ];
  sides.sort((a, b) => a[0] - b[0]);
  const [depth, nx, nz] = sides[0] as [number, number, number];
  shift(body, nx, nz, depth + r);
}

function pushFromRamp(body: Round, r: number, b: Block): void {
  const { mx, mz } = b;
  const away = ((body.x - mx) * b.cx + (body.z - mz) * b.cz) * DIAGONAL;
  if (away <= 0) {
    pushFromBox(body, r, b.x0, b.z0, b.x1, b.z1);
    return;
  }
  if (away >= r) return;
  // Nearest point of the slanted side.
  const along = ((body.x - mx) * -b.cz + (body.z - mz) * b.cx) * DIAGONAL;
  const half = (b.x1 - b.x0) * DIAGONAL;
  const at = Math.max(-half, Math.min(half, along)) * DIAGONAL;
  pushFromPoint(body, r, mx - b.cz * at, mz + b.cx * at);
}

function pushFromPoint(body: Round, r: number, px: number, pz: number): void {
  const dx = body.x - px;
  const dz = body.z - pz;
  const distance = Math.hypot(dx, dz);
  if (distance >= r || distance === 0) return;
  shift(body, dx / distance, dz / distance, r - distance);
}

function shift(body: Round, nx: number, nz: number, by: number): void {
  body.x += nx * by;
  body.z += nz * by;
  const into = body.vx * nx + body.vz * nz;
  if (into >= 0) return;
  body.vx -= nx * into;
  body.vz -= nz * into;
}
