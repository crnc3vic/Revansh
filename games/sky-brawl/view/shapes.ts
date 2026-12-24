import { seatLook, shapePoints } from "@gamerr/kit";
import {
  BoxGeometry,
  type BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Mesh,
  type Object3D,
  Quaternion,
  Shape,
  ShapeGeometry,
  Vector3,
} from "three";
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

/** A box from its middle and its size. */
export const block = (color: string, x: number, y: number, z: number, w: number, h: number, d: number) =>
  tint(new BoxGeometry(w, h, d), color, x, y, z);

/** A straight round bar between two points. */
export function bar(color: string, from: [number, number, number], to: [number, number, number], radius: number) {
  const a = new Vector3(...from);
  const b = new Vector3(...to);
  const geometry = new CylinderGeometry(radius, radius, a.distanceTo(b), 6);
  geometry.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), b.clone().sub(a).normalize()));
  const middle = a.add(b).multiplyScalar(0.5);
  return tint(geometry, color, middle.x, middle.y, middle.z);
}

export function free(root: Object3D): void {
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.geometry.dispose();
    o.material.map?.dispose();
    o.material.dispose();
    if ("isInstancedMesh" in o) (o as unknown as { dispose(): void }).dispose();
  });
}
