import { type BufferGeometry, Color, Float32BufferAttribute, Shape, Vector2 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** Gives a part one colour. All parts of a thing then become one mesh. */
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

export const shapeOf = (points: readonly (readonly [number, number])[], size = 1): Shape =>
  new Shape(points.map(([x, y]) => new Vector2(x * size, y * size)));
