import { type ShapeName, shapePoints } from "@gamerr/kit";
import {
  type BufferGeometry,
  CanvasTexture,
  Color,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Mesh,
  type Object3D,
  Shape,
  SRGBColorSpace,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** A part in one colour, ready to be merged with others. */
export function tint(geometry: BufferGeometry, color: string, x = 0, y = 0, z = 0): BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  if (flat !== geometry) geometry.dispose();
  flat.deleteAttribute("uv");
  flat.translate(x, y, z);
  const c = new Color(color);
  const count = flat.getAttribute("position").count;
  flat.setAttribute(
    "color",
    new Float32BufferAttribute(Array.from({ length: count }, () => [c.r, c.g, c.b]).flat(), 3),
  );
  return flat;
}

export const merge = (parts: BufferGeometry[]): BufferGeometry => {
  const whole = mergeGeometries(parts) as BufferGeometry;
  for (const part of parts) part.dispose();
  return whole;
};

/** A flat board cut along these points, with a small bevel. */
export function board(points: readonly (readonly [number, number])[], depth: number, bevel = 0.02): BufferGeometry {
  const shape = new Shape();
  points.forEach(([x, y], i) => {
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  return new ExtrudeGeometry(shape, { depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 });
}

export const badge = (shape: ShapeName, size: number, depth: number) =>
  board(
    shapePoints(shape).map(([x, y]) => [x * size, y * size] as const),
    depth,
    0.01,
  );

export function paper(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const el = document.createElement("canvas");
  el.width = width;
  el.height = height;
  return [el, el.getContext("2d") as CanvasRenderingContext2D];
}

export function texture(el: HTMLCanvasElement): CanvasTexture {
  const map = new CanvasTexture(el);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

/** Frees everything below an object. */
export function free(root: Object3D): void {
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.geometry.dispose();
    for (const material of [o.material].flat()) {
      material.map?.dispose();
      material.dispose();
    }
    if ("isInstancedMesh" in o) (o as unknown as { dispose(): void }).dispose();
  });
}
