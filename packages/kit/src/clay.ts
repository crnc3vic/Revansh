import {
  type BufferGeometry,
  Color,
  type ColorRepresentation,
  Float32BufferAttribute,
  Mesh,
  MeshPhongMaterial,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** Gives a part one colour and moves it into place, ready to be merged. */
export function tint(geometry: BufferGeometry, color: ColorRepresentation, x = 0, y = 0, z = 0): BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  if (flat !== geometry) geometry.dispose();
  flat.translate(x, y, z);
  flat.deleteAttribute("uv");
  const c = new Color(color);
  const { count } = flat.getAttribute("position");
  const values = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) c.toArray(values, i * 3);
  flat.setAttribute("color", new Float32BufferAttribute(values, 3));
  return flat;
}

export function merge(parts: BufferGeometry[]): BufferGeometry {
  const whole = mergeGeometries(parts) as BufferGeometry;
  for (const part of parts) part.dispose();
  return whole;
}

/** One thing made of tinted parts, in one draw call. */
export const clay = (...parts: BufferGeometry[]): Mesh =>
  new Mesh(merge(parts), new MeshPhongMaterial({ vertexColors: true, shininess: 45, specular: "#444444" }));
