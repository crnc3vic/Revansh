import { seatLook, shapePoints } from "@gamerr/kit";
import {
  type BufferGeometry,
  Color,
  type ColorRepresentation,
  Float32BufferAttribute,
  type Material,
  Matrix4,
  Mesh,
  type Object3D,
  Shape,
  ShapeGeometry,
  type Texture,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const TIN = {
  cream: "#f3e3c0",
  brass: "#d9a441",
  dark: "#1c2a30",
  night: "#101a20",
  slate: "#2b4049",
  teal: "#1f5557",
  deep: "#173f43",
  brick: "#a8432f",
} as const;

/** One piece of a model: a shape in one colour. Pieces are merged, so a whole toy is a few draw calls. */
export function part(geometry: BufferGeometry, color: ColorRepresentation, ...moves: Matrix4[]): BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  if (flat !== geometry) geometry.dispose();
  for (const move of moves) flat.applyMatrix4(move);
  flat.deleteAttribute("uv");
  const { r, g, b } = new Color(color);
  const count = flat.getAttribute("position").count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
  flat.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return flat;
}

export function merge(parts: BufferGeometry[]): BufferGeometry {
  const merged = mergeGeometries(parts) as BufferGeometry;
  for (const p of parts) p.dispose();
  return merged;
}

export const move = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z);
export const turnX = (a: number) => new Matrix4().makeRotationX(a);
export const turnY = (a: number) => new Matrix4().makeRotationY(a);
export const turnZ = (a: number) => new Matrix4().makeRotationZ(a);
export const size = (x: number, y = x, z = x) => new Matrix4().makeScale(x, y, z);

/** A player's own shape as a flat piece that faces +z. */
export function badge(seat: number, radius: number): ShapeGeometry {
  const shape = new Shape();
  shapePoints(seatLook(seat).shape).forEach(([x, y], i) => {
    if (i === 0) shape.moveTo(x * radius, y * radius);
    else shape.lineTo(x * radius, y * radius);
  });
  return new ShapeGeometry(shape);
}

/** Frees everything below an object, its textures included. */
export function free(root: Object3D): void {
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.geometry.dispose();
    for (const material of (Array.isArray(o.material) ? o.material : [o.material]) as (Material & {
      map?: Texture | null;
    })[]) {
      material.map?.dispose();
      material.dispose();
    }
    if ("dispose" in o && typeof o.dispose === "function") o.dispose();
  });
}
