import { seatLook, shapePoints } from "@gamerr/kit";
import { type BufferGeometry, Color, Float32BufferAttribute, Shape, ShapeGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** Paints a geometry in one colour, so that parts can be merged into one mesh. */
export function tint(geometry: BufferGeometry, color: string, x = 0, y = 0, z = 0): BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.translate(x, y, z);
  flat.deleteAttribute("uv");
  const { r, g, b } = new Color(color);
  const colors = new Float32Array(flat.getAttribute("position").count * 3);
  for (let i = 0; i < colors.length; i += 3) colors.set([r, g, b], i);
  flat.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return flat;
}

export const merge = (parts: BufferGeometry[]) => mergeGeometries(parts) as BufferGeometry;

/** The shape of a seat as a flat mesh. */
export function outline(seat: number, size: number): ShapeGeometry {
  const shape = new Shape();
  shapePoints(seatLook(seat).shape).forEach(([x, y], i) => {
    if (i === 0) shape.moveTo(x * size, y * size);
    else shape.lineTo(x * size, y * size);
  });
  return new ShapeGeometry(shape);
}
