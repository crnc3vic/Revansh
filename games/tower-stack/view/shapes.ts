import { seatLook, shapePoints } from "@gamerr/kit";
import {
  BoxGeometry,
  type BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  InstancedMesh,
  type Material,
  Matrix4,
  Shape,
  ShapeGeometry,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const INK = "#221a26";
export const CREAM = "#f6e6c8";
export const LEATHER = "#5b3322";
export const BRASS = "#e2ab4e";

/** Paints a geometry in one colour, so that parts can be merged into one mesh. */
export function tint(geometry: BufferGeometry, color: string, x = 0, y = 0, z = 0): BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  if (flat !== geometry) geometry.dispose();
  flat.translate(x, y, z);
  flat.deleteAttribute("uv");
  const { r, g, b } = new Color(color);
  const colors = new Float32Array(flat.getAttribute("position").count * 3);
  for (let i = 0; i < colors.length; i += 3) colors.set([r, g, b], i);
  flat.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return flat;
}

export function merge(parts: BufferGeometry[]): BufferGeometry {
  const all = mergeGeometries(parts) as BufferGeometry;
  for (const part of parts) part.dispose();
  return all;
}

export const block = (w: number, h: number, d: number, color: string, x = 0, y = 0, z = 0) =>
  tint(new BoxGeometry(w, h, d), color, x, y, z);

/** A disc or short pipe that faces the camera. */
export const disc = (r: number, d: number, color: string, x = 0, y = 0, z = 0, sides = 24) =>
  tint(new CylinderGeometry(r, r, d, sides).rotateX(Math.PI / 2), color, x, y, z);

export type Corner = readonly [number, number];

/** A flat shape through these corners, each one rounded. */
export function rounded(corners: readonly Corner[], radius: number): Shape {
  const shape = new Shape();
  const n = corners.length;
  corners.forEach((corner, i) => {
    const before = corners[(i + n - 1) % n] as Corner;
    const after = corners[(i + 1) % n] as Corner;
    const toward = (to: Corner): Corner => {
      const d = Math.hypot(to[0] - corner[0], to[1] - corner[1]);
      const share = Math.min(radius, d * 0.45) / d;
      return [corner[0] + (to[0] - corner[0]) * share, corner[1] + (to[1] - corner[1]) * share];
    };
    const [ax, ay] = toward(before);
    const [bx, by] = toward(after);
    if (i === 0) shape.moveTo(ax, ay);
    else shape.lineTo(ax, ay);
    shape.quadraticCurveTo(corner[0], corner[1], bx, by);
  });
  shape.closePath();
  return shape;
}

/** A solid with a soft edge. Its outline is exactly that of the corners. */
export function solid(corners: readonly Corner[], depth: number, radius: number, bevel: number): BufferGeometry {
  return new ExtrudeGeometry(rounded(corners, radius), {
    depth: depth - bevel * 2,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelOffset: -bevel,
    bevelSegments: 2,
    curveSegments: 3,
  }).translate(0, 0, bevel - depth / 2);
}

export const shrink = (corners: readonly Corner[], share: number): Corner[] =>
  corners.map(([x, y]): Corner => [x * share, y * share]);

/** A seat's shape on a round label. */
export function badge(seat: number, size: number, plate: string): BufferGeometry {
  const { color, shape } = seatLook(seat);
  const outline = new Shape();
  shapePoints(shape).forEach(([x, y], i) => {
    if (i === 0) outline.moveTo(x * size * 0.66, y * size * 0.66);
    else outline.lineTo(x * size * 0.66, y * size * 0.66);
  });
  return merge([
    tint(new CircleGeometry(size, 28), plate),
    tint(new ShapeGeometry(outline), color === "#f7f1e3" && plate === CREAM ? "#8d8378" : color, 0, 0, 0.02),
  ]);
}

const NONE = new Matrix4().makeScale(0, 0, 0);

/** Copies of one mesh that are placed again in every picture. */
export class Copies {
  readonly mesh: InstancedMesh;
  private used = 0;
  private shown = 0;
  private readonly tone = new Color();

  constructor(geometry: BufferGeometry, material: Material, count: number, colored = false) {
    this.mesh = new InstancedMesh(geometry, material, count);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < count; i++) this.mesh.setMatrixAt(i, NONE);
    if (colored) for (let i = 0; i < count; i++) this.mesh.setColorAt(i, this.tone);
    this.shown = count;
  }

  begin(): void {
    this.used = 0;
  }

  add(matrix: Matrix4, color?: string): void {
    if (this.used >= this.mesh.instanceMatrix.count) return;
    this.mesh.setMatrixAt(this.used, matrix);
    if (color) this.mesh.setColorAt(this.used, this.tone.set(color));
    this.used++;
  }

  end(): void {
    // One hidden copy stays, so that the shader is ready before the first real one.
    this.shown = Math.max(1, this.used);
    if (this.used === 0) this.mesh.setMatrixAt(0, NONE);
    this.mesh.count = this.shown;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
