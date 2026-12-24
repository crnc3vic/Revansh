import {
  BoxGeometry,
  type BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  LatheGeometry,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector2,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Point } from "../sim/holes.ts";

/** Small building blocks. Each part gets one colour, and all parts of a thing become one mesh. */
export function tint(geometry: BufferGeometry, color: string): BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const { r, g, b } = new Color(color);
  const count = flat.getAttribute("position").count;
  const values = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) values.set([r, g, b], i * 3);
  flat.setAttribute("color", new Float32BufferAttribute(values, 3));
  flat.deleteAttribute("uv");
  return flat;
}

export const merge = (parts: BufferGeometry[]): BufferGeometry => mergeGeometries(parts) as BufferGeometry;

export function shapeOf(points: readonly (readonly [number, number])[], size = 1): Shape {
  return new Shape(points.map(([x, y]) => new Vector2(x * size, y * size)));
}

/** A flat shape that lies on the table. The second number of a point becomes z. */
export const flat = (points: readonly Point[]): BufferGeometry =>
  // The shape is mirrored so that its front faces up.
  new ShapeGeometry(shapeOf(points.map(([x, z]) => [x, -z]))).rotateX(-Math.PI / 2);

/** Moves every corner of a closed line outwards. The points must run clockwise on the TV. */
export function grow(points: readonly Point[], by: number): Point[] {
  const n = points.length;
  return points.map(([x, z], i) => {
    const [px, pz] = points[(i + n - 1) % n] as Point;
    const [qx, qz] = points[(i + 1) % n] as Point;
    const d = Math.hypot(qx - px, qz - pz) || 1;
    return [x + ((qz - pz) / d) * by, z - ((qx - px) / d) * by];
  });
}

/** Points at even distances along a closed line, with the direction of the line. */
export function walk(points: readonly Point[], gap: number): { x: number; z: number; angle: number }[] {
  const out: { x: number; z: number; angle: number }[] = [];
  let left = 0;
  points.forEach(([ax, az], i) => {
    const [bx, bz] = points[(i + 1) % points.length] as Point;
    const d = Math.hypot(bx - ax, bz - az);
    for (; left < d; left += gap)
      out.push({
        x: ax + ((bx - ax) * left) / d,
        z: az + ((bz - az) * left) / d,
        angle: Math.atan2(bz - az, bx - ax),
      });
    left -= d;
  });
  return out;
}

/** A twisted cord along a closed line. */
export function cord(points: readonly Point[], radius: number, y: number, light: string, dark: string): BufferGeometry {
  const line = walk(points, 0.42);
  const sides = 7;
  const [a, b] = [new Color(light), new Color(dark)];
  const position: number[] = [];
  const normal: number[] = [];
  const color: number[] = [];
  const at = (i: number, k: number) => {
    const p = line[i % line.length] as (typeof line)[number];
    const turn = (k / sides) * Math.PI * 2;
    const [out, up] = [Math.cos(turn), Math.sin(turn)];
    const [nx, nz] = [Math.sin(p.angle), -Math.cos(p.angle)];
    position.push(p.x + nx * out * radius, y + up * radius, p.z + nz * out * radius);
    normal.push(nx * out, up, nz * out);
    const c = (i + k) % 3 === 0 ? b : a;
    color.push(c.r, c.g, c.b);
  };
  for (let i = 0; i < line.length; i++) {
    // The lowest part lies in the felt and is never seen.
    for (let k = 0; k < sides; k++) {
      if (Math.sin(((k + 0.5) / sides) * Math.PI * 2) < -0.6) continue;
      for (const [di, dk] of [
        [0, 0],
        [0, 1],
        [1, 1],
        [0, 0],
        [1, 1],
        [1, 0],
      ] as const)
        at(i + di, k + dk);
    }
  }
  const geometry = new ShapeGeometry();
  geometry.setIndex(null);
  geometry.deleteAttribute("uv");
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normal, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(color, 3));
  return geometry;
}

/** A sewn-on button of radius 1 with four holes and crossed thread. */
export function button(color: string, rim: string, thread: string): BufferGeometry {
  const profile = [
    [1, 0.05],
    [1, 0.5],
    [0.86, 0.66],
    [0.68, 0.6],
    [0.6, 0.42],
    [0, 0.42],
  ].map(([x, y]) => new Vector2(x, y));
  const holes = [0, 1, 2, 3].map((i) => {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    return tint(
      new CylinderGeometry(0.11, 0.11, 0.02, 10).translate(Math.cos(a) * 0.3, 0.43, Math.sin(a) * 0.3),
      "#2a2026",
    );
  });
  return merge([
    tint(new LatheGeometry(profile, 28), color),
    tint(new TorusGeometry(0.78, 0.05, 6, 28).rotateX(Math.PI / 2).translate(0, 0.66, 0), rim),
    ...holes,
    tint(new BoxGeometry(0.62, 0.07, 0.09).rotateY(Math.PI / 4).translate(0, 0.46, 0), thread),
    tint(new BoxGeometry(0.62, 0.07, 0.09).rotateY(-Math.PI / 4).translate(0, 0.48, 0), thread),
  ]);
}

/** A spool of thread of radius 1 that stands upright. */
export function spool(thread: string, tall = 1.7): BufferGeometry {
  const wood = "#c99a5f";
  const rings = Array.from({ length: 6 }, (_, i) =>
    tint(
      new CylinderGeometry(0.86, 0.86, (tall - 0.5) / 6 - 0.03, 20).translate(
        0,
        0.3 + ((i + 0.5) * (tall - 0.5)) / 6,
        0,
      ),
      i % 2 === 0 ? thread : `#${new Color(thread).multiplyScalar(0.82).getHexString()}`,
    ),
  );
  return merge([
    tint(new CylinderGeometry(1, 1, 0.24, 24).translate(0, 0.12, 0), wood),
    ...rings,
    tint(new CylinderGeometry(1, 1, 0.24, 24).translate(0, tall - 0.12, 0), wood),
    tint(new CylinderGeometry(0.34, 0.34, 0.02, 16).translate(0, tall + 0.01, 0), "#4a2f20"),
  ]);
}

export function pin(color: string, tall: number): BufferGeometry {
  return merge([
    tint(new CylinderGeometry(0.06, 0.03, tall, 6).translate(0, tall / 2, 0), "#d8dde0"),
    tint(new SphereGeometry(0.3, 12, 9).translate(0, tall, 0), color),
  ]);
}
