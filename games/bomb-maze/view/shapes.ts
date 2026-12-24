import { seatLook, shapePoints } from "@gamerr/kit";
import { BoxGeometry, type BufferGeometry, Color, Float32BufferAttribute, Shape, ShapeGeometry } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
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

/** A sealed parcel with a gold ribbon. */
export function parcelShape(size: number): BufferGeometry {
  const gold = "#ffd34d";
  const whole = merge([
    tint(new RoundedBoxGeometry(0.46, 0.4, 0.46, 1, 0.04), "#fff3da", 0, 0.22, 0),
    tint(new BoxGeometry(0.12, 0.43, 0.49), gold, 0, 0.22, 0),
    tint(new BoxGeometry(0.49, 0.43, 0.12), gold, 0, 0.22, 0),
    tint(new RoundedBoxGeometry(0.24, 0.1, 0.14, 1, 0.04), gold, 0, 0.48, 0),
  ]);
  return whole.scale(size, size, size);
}

/** The outline of a seat's shape as a flat piece of paper. */
export function seatShape(seat: number, size: number): ShapeGeometry {
  return cut(shapePoints(seatLook(seat).shape).map(([x, y]) => [x * size, y * size]));
}

/** A paper star with `points` tips. */
export function star(points: number, outer: number, inner: number): ShapeGeometry {
  return cut(
    Array.from({ length: points * 2 }, (_, i) => {
      const a = (i / points) * Math.PI;
      const size = i % 2 === 0 ? outer : inner;
      return [Math.cos(a) * size, Math.sin(a) * size];
    }),
  );
}

function cut(points: [number, number][]): ShapeGeometry {
  const shape = new Shape();
  points.forEach(([x, y], i) => {
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  return new ShapeGeometry(shape);
}
