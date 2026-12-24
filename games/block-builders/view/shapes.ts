import { createRng, rand, seatLook, shapePoints } from "@gamerr/kit";
import {
  BoxGeometry,
  type BufferGeometry,
  Color,
  Float32BufferAttribute,
  Path,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** Gives a part one colour and moves it into place, ready to be merged. */
export function tint(geometry: BufferGeometry, color: string | Color, x = 0, y = 0, z = 0): BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  if (flat !== geometry) geometry.dispose();
  flat.translate(x, y, z);
  flat.deleteAttribute("uv");
  const c = new Color(color);
  const count = flat.getAttribute("position").count;
  const values = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) values.set([c.r, c.g, c.b], i * 3);
  flat.setAttribute("color", new Float32BufferAttribute(values, 3));
  return flat;
}

export function merge(parts: BufferGeometry[]): BufferGeometry {
  const whole = mergeGeometries(parts) as BufferGeometry;
  for (const part of parts) part.dispose();
  return whole;
}

export const box = (w: number, h: number, d: number, color: string | Color, x = 0, y = 0, z = 0): BufferGeometry =>
  tint(new BoxGeometry(w, h, d), color, x, y, z);

/** Colours that differ a little from piece to piece, always in the same way. */
export function shades(seed: number, base: string, spread: number): () => Color {
  const rng = createRng(seed);
  const color = new Color(base);
  const hsl = { h: 0, s: 0, l: 0 };
  color.getHSL(hsl, SRGBColorSpace);
  return () =>
    new Color().setHSL(
      hsl.h + (rand(rng) - 0.5) * spread * 0.15,
      hsl.s * (1 + (rand(rng) - 0.5) * spread),
      hsl.l * (1 + (rand(rng) - 0.5) * spread),
      SRGBColorSpace,
    );
}

export type Points = [number, number][];

const ring = (n: number, r: (i: number) => number, x = 0, y = 0): Points =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + Math.PI / 2;
    return [x + Math.cos(a) * r(i), y + Math.sin(a) * r(i)];
  });
const arc = (r: number, from: number, to: number, n: number, y: number): Points =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / n;
    return [Math.cos(a) * r, y + Math.sin(a) * r];
  });

/** Fish, sun and anchor, as outlines in a box from -1 to 1. The same on doors and in the houses' plates. */
export const SIGNS: readonly Points[][] = [
  [
    [
      [-0.95, 0],
      [-0.65, 0.34],
      [-0.2, 0.5],
      [0.2, 0.36],
      [0.5, 0.1],
      [0.98, 0.5],
      [0.84, 0],
      [0.98, -0.5],
      [0.5, -0.1],
      [0.2, -0.36],
      [-0.2, -0.5],
      [-0.65, -0.34],
    ],
  ],
  [ring(20, () => 0.46), ...Array.from({ length: 8 }, (_, i) => ray((i / 8) * Math.PI * 2))],
  [
    ring(14, () => 0.24, 0, 0.72),
    [
      [-0.11, 0.6],
      [0.11, 0.6],
      [0.11, -0.8],
      [-0.11, -0.8],
    ],
    [
      [-0.48, 0.38],
      [0.48, 0.38],
      [0.48, 0.18],
      [-0.48, 0.18],
    ],
    [...arc(0.86, Math.PI * 1.02, Math.PI * 1.98, 12, -0.08), ...arc(0.62, Math.PI * 1.92, Math.PI * 1.08, 12, -0.02)],
  ],
];

function ray(a: number): Points {
  const at = (r: number, off: number): [number, number] => [Math.cos(a + off) * r, Math.sin(a + off) * r];
  return [at(0.58, -0.22), at(0.98, 0), at(0.58, 0.22)];
}

export function signShape(sign: number, size: number): ShapeGeometry {
  const shapes = SIGNS[sign]!.map((points) => {
    const s = new Shape();
    points.forEach(([x, y], i) => {
      if (i === 0) s.moveTo(x * size, y * size);
      else s.lineTo(x * size, y * size);
    });
    return s;
  });
  return new ShapeGeometry(shapes);
}

/** The shape of a seat as a flat mesh. */
export function outline(seat: number, size: number): ShapeGeometry {
  const shape = new Shape();
  shapePoints(seatLook(seat).shape).forEach(([x, y], i) => {
    if (i === 0) shape.moveTo(x * size, y * size);
    else shape.lineTo(x * size, y * size);
  });
  return new ShapeGeometry(shape);
}

/** A flat ring on the ground. */
export function band(outer: number, inner: number): ShapeGeometry {
  const shape = new Shape();
  shape.absarc(0, 0, outer, 0, Math.PI * 2, false);
  const hole = new Path();
  hole.absarc(0, 0, inner, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  return new ShapeGeometry(shape, 32);
}
