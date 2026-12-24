import { seatLook, shapePoints } from "@gamerr/kit";
import { type BufferGeometry, Color, Float32BufferAttribute, Shape, ShapeGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** Moves a part into place and gives it one colour, ready for `merge`. */
export function tint(geometry: BufferGeometry, color: string, x = 0, y = 0, z = 0): BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  if (flat !== geometry) geometry.dispose();
  flat.deleteAttribute("uv");
  flat.translate(x, y, z);
  const { r, g, b } = new Color(color);
  const colors = new Float32Array(flat.getAttribute("position").count * 3);
  for (let i = 0; i < colors.length; i += 3) colors.set([r, g, b], i);
  flat.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return flat;
}

export function merge(parts: BufferGeometry[]): BufferGeometry {
  const whole = mergeGeometries(parts) as BufferGeometry;
  for (const part of parts) part.dispose();
  return whole;
}

/** The outline of a seat's shape as a flat piece. */
export function seatShape(seat: number, size: number): ShapeGeometry {
  const shape = new Shape();
  shapePoints(seatLook(seat).shape).forEach(([x, y], i) => {
    if (i === 0) shape.moveTo(x * size, y * size);
    else shape.lineTo(x * size, y * size);
  });
  return new ShapeGeometry(shape);
}

/** The same "random" numbers for the same place, so that a mine always looks the same. */
export function grain(...keys: number[]): number {
  let h = 2166136261;
  for (const k of keys) {
    h = Math.imul(h ^ (k + 1013), 0x9e3779b1);
    h ^= h >>> 15;
  }
  h = Math.imul(h ^ (h >>> 13), 0x85ebca6b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
