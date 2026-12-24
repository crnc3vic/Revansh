import {
  BoxGeometry,
  type BufferGeometry,
  CanvasTexture,
  Color,
  type ColorRepresentation,
  ExtrudeGeometry,
  Float32BufferAttribute,
  InstancedMesh,
  type Material,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  RepeatWrapping,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export type Points = readonly (readonly [number, number])[];

/** Wool fibres in grey, which every colour is multiplied with. */
export function feltTexture(): CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d") as CanvasRenderingContext2D;
  c.fillStyle = "#e6e6e6";
  c.fillRect(0, 0, size, size);
  // The same cloth every time, so that nothing flickers between two rounds.
  let s = 7;
  const next = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let i = 0; i < 2600; i++) {
    const [x, y, a] = [next() * size, next() * size, next() * 6.3];
    const long = 5 + next() * 13;
    c.strokeStyle = next() < 0.5 ? "rgba(255,255,255,.34)" : "rgba(120,120,120,.2)";
    c.lineWidth = 0.7 + next();
    for (const [ox, oy] of [
      [0, 0],
      [size, 0],
      [0, size],
      [-size, 0],
      [0, -size],
    ] as const) {
      c.beginPath();
      c.moveTo(x + ox, y + oy);
      c.quadraticCurveTo(
        x + ox + Math.cos(a) * long,
        y + oy + Math.sin(a) * long,
        x + ox + Math.cos(a + 0.7) * long * 1.5,
        y + oy + Math.sin(a + 0.7) * long * 1.5,
      );
      c.stroke();
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(0.28, 0.28);
  texture.anisotropy = 4;
  return texture;
}

export const feltMaterial = (map: CanvasTexture) => new MeshLambertMaterial({ map, vertexColors: true });

/** Gives a shape one colour and moves it, ready to be sewn to others. */
export function dye(geometry: BufferGeometry, color: ColorRepresentation, x = 0, y = 0, z = 0): BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  if (flat !== geometry) geometry.dispose();
  flat.translate(x, y, z);
  const { r, g, b } = new Color(color);
  const count = flat.getAttribute("position").count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < colors.length; i += 3) colors.set([r, g, b], i);
  flat.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return flat;
}

export function sew(parts: BufferGeometry[]): BufferGeometry {
  const whole = mergeGeometries(parts) as BufferGeometry;
  for (const part of parts) part.dispose();
  return whole;
}

export function outline(points: Points): Shape {
  const shape = new Shape();
  points.forEach(([x, y], i) => {
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  return shape;
}

export function rounded(w: number, h: number, r: number): Shape {
  const s = new Shape();
  const [x, y] = [w / 2, h / 2];
  const k = Math.min(r, x, y);
  s.moveTo(-x + k, -y);
  s.lineTo(x - k, -y);
  s.quadraticCurveTo(x, -y, x, -y + k);
  s.lineTo(x, y - k);
  s.quadraticCurveTo(x, y, x - k, y);
  s.lineTo(-x + k, y);
  s.quadraticCurveTo(-x, y, -x, y - k);
  s.lineTo(-x, -y + k);
  s.quadraticCurveTo(-x, -y, -x + k, -y);
  return s;
}

/** A stuffed piece of cloth, `depth` thick, with its middle at z. */
export function puff(
  shape: Shape,
  depth: number,
  color: ColorRepresentation,
  x = 0,
  y = 0,
  z = 0,
  soft = 0.09,
): BufferGeometry {
  const g = new ExtrudeGeometry(shape, {
    depth: Math.max(0.01, depth - soft * 2),
    bevelThickness: soft,
    bevelSize: soft,
    bevelOffset: -soft,
    bevelSegments: 2,
    curveSegments: 5,
    steps: 1,
  });
  return dye(g, color, x, y, z - depth / 2 + soft);
}

/** A block of cloth with round corners. */
export const pad = (w: number, h: number, depth: number, color: ColorRepresentation, x = 0, y = 0, z = 0, r = 0.18) =>
  puff(rounded(w, h, r), depth, color, x, y, z, Math.min(0.09, w / 4, h / 4));

export const box = (w: number, h: number, d: number, color: ColorRepresentation, x = 0, y = 0, z = 0) =>
  dye(new BoxGeometry(w, h, d), color, x, y, z);

/** A row of stitches from one point to another. */
export function stitch(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  z: number,
  color: ColorRepresentation,
): BufferGeometry[] {
  const long = Math.hypot(x1 - x0, y1 - y0);
  const count = Math.max(1, Math.round(long / 0.34));
  const a = Math.atan2(y1 - y0, x1 - x0);
  return Array.from({ length: count }, (_, i) => {
    const t = (i + 0.5) / count;
    const g = new BoxGeometry(0.19, 0.055, 0.03).rotateZ(a);
    return dye(g, color, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z);
  });
}

/** Stitches all round a rectangle. */
export function hem(
  w: number,
  h: number,
  z: number,
  color: ColorRepresentation,
  x = 0,
  y = 0,
  inset = 0.16,
): BufferGeometry[] {
  const [a, b] = [w / 2 - inset, h / 2 - inset];
  const k = 0.12;
  return [
    ...stitch(x - a + k, y + b, x + a - k, y + b, z, color),
    ...stitch(x - a + k, y - b, x + a - k, y - b, z, color),
    ...stitch(x - a, y - b + k, x - a, y + b - k, z, color),
    ...stitch(x + a, y - b + k, x + a, y + b - k, z, color),
  ];
}

const matrix = new Matrix4();
const at = new Vector3();
const size = new Vector3();
const turn = new Quaternion();
const AXIS = new Vector3(0, 0, 1);
const tone = new Color();

/** Many copies of a few shapes. Everything is put down again for every picture. */
export class Copies<Name extends string> {
  readonly meshes: InstancedMesh[] = [];
  private readonly byName = new Map<Name, InstancedMesh>();

  constructor(shapes: Partial<Record<Name, BufferGeometry>>, material: Material, most: number, shadows: boolean) {
    for (const [name, geometry] of Object.entries(shapes) as [Name, BufferGeometry][]) {
      const mesh = new InstancedMesh(geometry, material, most);
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = shadows;
      // Makes the colour buffer before the shaders are compiled.
      mesh.setColorAt(0, tone.set("#ffffff"));
      mesh.count = 0;
      this.byName.set(name, mesh);
      this.meshes.push(mesh);
    }
  }

  begin(): void {
    for (const mesh of this.meshes) mesh.count = 0;
  }

  put(
    name: Name,
    x: number,
    y: number,
    z: number,
    angle = 0,
    sx = 1,
    sy = sx,
    color: ColorRepresentation = "#ffffff",
  ): void {
    const mesh = this.byName.get(name);
    if (!mesh || mesh.count >= mesh.instanceMatrix.count) return;
    turn.setFromAxisAngle(AXIS, angle);
    mesh.setMatrixAt(mesh.count, matrix.compose(at.set(x, y, z), turn, size.set(sx, sy, Math.min(sx, sy))));
    mesh.setColorAt(mesh.count, tone.set(color));
    mesh.count++;
  }

  end(): void {
    for (const mesh of this.meshes) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const mesh of this.meshes) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
  }
}

/** Flat shapes on top of each other as one, the last in front. */
export const signs = (layers: readonly (readonly [Points, ColorRepresentation])[]): BufferGeometry =>
  sew(layers.map(([points, color], i) => dye(new ShapeGeometry(outline(points)), color, 0, 0, i * 0.02)));
