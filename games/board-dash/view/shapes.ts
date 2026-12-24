import { seatLook, shapePoints } from "@gamerr/kit";
import { type BufferGeometry, Color, Float32BufferAttribute, Shape, ShapeGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** Moves a part into place and gives it one colour, ready for `merge`. */
export function tint(geometry: BufferGeometry, color: string, x = 0, y = 0, z = 0): BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  if (flat !== geometry) geometry.dispose();
  flat.translate(x, y, z);
  const { r, g, b } = new Color(color);
  const count = flat.getAttribute("position").count;
  flat.setAttribute("color", new Float32BufferAttribute(Array.from({ length: count }, () => [r, g, b]).flat(), 3));
  return flat;
}

export function merge(parts: BufferGeometry[]): BufferGeometry {
  const whole = mergeGeometries(parts) as BufferGeometry;
  for (const part of parts) part.dispose();
  return whole;
}

/** The outline of a seat's shape, flat. */
export function seatShape(seat: number, size: number): ShapeGeometry {
  const shape = new Shape();
  shapePoints(seatLook(seat).shape).forEach(([x, y], i) => {
    if (i === 0) shape.moveTo(x * size, y * size);
    else shape.lineTo(x * size, y * size);
  });
  return new ShapeGeometry(shape);
}
