import { seatLook, shapePoints } from "@gamerr/kit";
import { BufferAttribute, type BufferGeometry, Color, Shape, ShapeGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** Gives a shape one colour, or a light and a dark side with a hard edge, as printed on a poster. */
export function tint(geometry: BufferGeometry, light: string, dark = light): BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const normal = flat.getAttribute("normal");
  const color = new Float32Array(normal.count * 3);
  const [a, b] = [new Color(light), new Color(dark)];
  for (let i = 0; i < normal.count; i++) {
    const lit = normal.getZ(i) * -0.75 + normal.getY(i) * 0.5 - normal.getX(i) * 0.3 > 0.05;
    (lit ? a : b).toArray(color, i * 3);
  }
  flat.setAttribute("color", new BufferAttribute(color, 3));
  flat.deleteAttribute("uv");
  return flat;
}

export const merge = (parts: BufferGeometry[]): BufferGeometry => {
  const all = mergeGeometries(parts) as BufferGeometry;
  for (const part of parts) part.dispose();
  return all;
};

/** A seat's shape as a flat mesh. */
export function badge(seat: number, size: number): ShapeGeometry {
  const shape = new Shape();
  shapePoints(seatLook(seat).shape).forEach(([x, y], i) => {
    if (i === 0) shape.moveTo(x * size, y * size);
    else shape.lineTo(x * size, y * size);
  });
  return new ShapeGeometry(shape);
}
