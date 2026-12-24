import { createRng, type Rng, rand, randRange } from "@gamerr/kit";
import {
  BoxGeometry,
  type BufferGeometry,
  CylinderGeometry,
  Mesh,
  MeshPhongMaterial,
  SphereGeometry,
  TorusGeometry,
} from "three";
import { type Hole, inside, nearest, type Point } from "../sim/holes.ts";
import { button, flat, merge, pin, spool, tint } from "./shapes.ts";

/** Height of the cutting mat. The top of the felt is 0. */
export const MAT = -0.9;

const THREADS = ["#8c5b6e", "#5f7f86", "#b98a5e", "#7a8a62", "#7b6a93"];

/** Each thing with the room it needs. Large things come first, and only where the hole leaves space. */
const THINGS: readonly { room: number; count: number; make(rng: Rng): BufferGeometry }[] = [
  { room: 5.6, count: 1, make: scissors },
  { room: 3.4, count: 1, make: teacup },
  { room: 2.9, count: 1, make: cushion },
  { room: 1.9, count: 3, make: (rng) => spool(pick(rng, THREADS), 2).scale(1.6, 1.5, 1.6) },
  { room: 1.2, count: 9, make: (rng) => button(pick(rng, THREADS), "#e8dcc6", "#e8dcc6").scale(0.9, 0.8, 0.9) },
  { room: 0.9, count: 9, make: (rng) => pin(pick(rng, THREADS), 2.6).rotateZ(1.2) },
];

const pick = <T>(rng: Rng, items: readonly T[]) => items[Math.floor(rand(rng) * items.length)] as T;

/** Sewing things on the mat around a hole, as one mesh. */
export function buildProps(hole: Hole, seed: number): Mesh {
  const rng = createRng(seed);
  const placed: { x: number; z: number; r: number }[] = [];
  const parts: BufferGeometry[] = [];
  for (const { room, count, make } of THINGS) {
    for (let made = 0, tries = 0; made < count && tries < 500; tries++) {
      const [x, z] = [randRange(rng, -27, 27), randRange(rng, -15, 13.5)];
      if (inside(hole.outline, x, z) || toEdge(hole.outline, x, z) < room + 1.5) continue;
      if (placed.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + room)) continue;
      placed.push({ x, z, r: room });
      parts.push(
        make(rng)
          .rotateY(rand(rng) * 6.3)
          .translate(x, MAT, z),
      );
      made++;
    }
  }
  const mesh = new Mesh(
    merge(parts),
    new MeshPhongMaterial({ vertexColors: true, shininess: 40, specular: "#3a3a3a" }),
  );
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

function toEdge(outline: readonly Point[], x: number, z: number): number {
  let best = Number.POSITIVE_INFINITY;
  outline.forEach(([ax, az], i) => {
    const [bx, bz] = outline[(i + 1) % outline.length] as Point;
    const p = nearest(x, z, ax, az, bx, bz);
    best = Math.min(best, Math.hypot(p.x - x, p.z - z));
  });
  return best;
}

function scissors(): BufferGeometry {
  const half = (side: number) => {
    const blade = flat([
      [-0.6, -0.5],
      [5, -0.12],
      [5.3, 0.1],
      [-0.6, 0.55],
    ]);
    return merge([
      tint(blade.translate(0, 0.35 + side * 0.06, 0), side > 0 ? "#c9d0d4" : "#a9b2b8"),
      tint(new BoxGeometry(1.8, 0.3, 0.55).translate(-1.4, 0.3, 0), "#93506a"),
      tint(new TorusGeometry(1.15, 0.3, 8, 24).rotateX(Math.PI / 2).translate(-3.2, 0.32, side * 0.5), "#93506a"),
    ]).rotateY(side * 0.24);
  };
  return merge([half(1), half(-1), tint(new CylinderGeometry(0.28, 0.28, 0.3, 12).translate(0, 0.45, 0), "#e3c275")]);
}

function teacup(): BufferGeometry {
  return merge([
    tint(new CylinderGeometry(3, 2.3, 0.35, 32).translate(0, 0.18, 0), "#d9d3c4"),
    tint(new CylinderGeometry(1.9, 1.35, 1.7, 28, 1, true).translate(0, 1.2, 0), "#cfc8b8"),
    tint(new TorusGeometry(1.9, 0.1, 6, 28).rotateX(Math.PI / 2).translate(0, 2.05, 0), "#efe9da"),
    tint(new CylinderGeometry(1.84, 1.84, 0.02, 28).translate(0, 1.85, 0), "#7d4520"),
    tint(new TorusGeometry(0.6, 0.15, 6, 16).translate(2.1, 1.25, 0), "#cfc8b8"),
  ]);
}

function cushion(rng: Rng): BufferGeometry {
  const pins = Array.from({ length: 9 }, (_, i) =>
    pin(THREADS[i % THREADS.length] as string, 1.5)
      .translate(0, 1.3, 0)
      .rotateZ(randRange(rng, -0.9, 0.9))
      .rotateX(randRange(rng, -0.9, 0.9)),
  );
  return merge([
    tint(new SphereGeometry(2.2, 24, 14).scale(1, 0.62, 1).translate(0, 1.2, 0), "#8d4a4a"),
    tint(new TorusGeometry(1.6, 0.22, 6, 24).rotateX(Math.PI / 2).translate(0, 0.25, 0), "#d8c8a8"),
    ...pins,
  ]);
}
