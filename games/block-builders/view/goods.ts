import {
  type BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  Group,
  InstancedMesh,
  type Material,
  Matrix4,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three";
import type { Thing } from "../sim/index.ts";
import { RULES } from "../sim/rules.ts";
import { doorShape } from "./house.ts";
import { PAINT } from "./paint.ts";
import { box, merge, shades, tint } from "./shapes.ts";

/** Everything that can be carried, each standing on y = 0 with its middle at 0, 0. */
const SHAPES: Record<string, () => BufferGeometry> = {
  stone: () => {
    const c = shades(3, "#dccaa8", 0.12);
    return merge([
      box(0.72, 0.42, 1.05, c(), -0.38, 0.21, 0),
      box(0.7, 0.42, 1.0, c(), 0.38, 0.21, 0.02),
      box(0.95, 0.4, 0.95, c(), 0.02, 0.63, 0),
    ]);
  },
  log: () => log(2.1, 0.34, 0),
  beam: () =>
    merge([
      box(RULES.beamLength + 0.5, 0.42, 0.46, PAINT.wood, 0, 0.21, 0),
      box(RULES.beamLength + 0.54, 0.3, 0.3, "#e2b577", 0, 0.21, 0),
      ...[-1.1, 0.1, 1.2].map((x) => box(0.5, 0.02, 0.05, "#9a6936", x, 0.43, x * 0.08)),
    ]),
  tiles: () => {
    const c = shades(8, "#cc6238", 0.3);
    const list: BufferGeometry[] = [box(1.25, 0.12, 0.95, PAINT.darkWood, 0, 0.06, 0)];
    for (let r = 0; r < 3; r++)
      for (let i = 0; i < 4; i++)
        list.push(
          tint(
            new CylinderGeometry(0.17, 0.17, 0.88, 7, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2),
            c(),
            -0.45 + i * 0.3,
            0.14 + r * 0.19,
            0,
          ),
        );
    return merge(list);
  },
  door0: () => doorShape(0),
  door1: () => doorShape(1),
  door2: () => doorShape(2),
  bucket: () =>
    merge([
      tint(new CylinderGeometry(0.46, 0.34, 0.68, 14), "#8d9aa0", 0, 0.34, 0),
      tint(new CylinderGeometry(0.42, 0.42, 0.04, 14), "#49b4d6", 0, 0.68, 0),
      tint(new TorusGeometry(0.46, 0.05, 6, 18).rotateX(Math.PI / 2), "#59656b", 0, 0.68, 0),
      tint(new TorusGeometry(0.44, 0.04, 5, 14, Math.PI), "#59656b", 0, 0.66, 0),
    ]),
  rock: () => {
    const c = shades(12, "#8c7f6d", 0.3);
    return merge([
      tint(new SphereGeometry(0.72, 7, 5).scale(1.1, 0.85, 0.95), c(), 0, 0.55, 0),
      tint(new SphereGeometry(0.4, 6, 4), c(), 0.5, 0.35, 0.4),
      tint(new SphereGeometry(0.36, 6, 4), c(), -0.45, 0.32, -0.4),
    ]);
  },
  goat,
};

export function log(long: number, r: number, turn: number): BufferGeometry {
  const list = [
    tint(new CylinderGeometry(r, r, long, 10).rotateZ(Math.PI / 2), PAINT.bark, 0, r, 0),
    ...[1, -1].flatMap((s) => [
      tint(new CylinderGeometry(r * 0.86, r * 0.86, 0.03, 10).rotateZ(Math.PI / 2), "#d8ab6c", (s * long) / 2, r, 0),
      tint(new CylinderGeometry(r * 0.4, r * 0.4, 0.05, 8).rotateZ(Math.PI / 2), "#b98548", (s * long) / 2, r, 0),
    ]),
  ];
  return merge(list).rotateY(turn);
}

/** Shaggy, cream and brown, and sure of itself. It faces +x. */
function goat(): BufferGeometry {
  const wool = "#f3ead8";
  const brown = "#7a5237";
  const ball = (r: number, x: number, y: number, z: number, c: string, sx = 1, sy = 1, sz = 1) =>
    tint(new SphereGeometry(r, 12, 9).scale(sx, sy, sz), c, x, y, z);
  return merge([
    ball(0.62, -0.1, 1.05, 0, wool, 1.35, 0.95, 0.9),
    ball(0.5, -0.6, 1.0, 0, brown, 0.9, 0.95, 1),
    ball(0.3, 0.72, 1.5, 0, wool, 0.8, 1.3, 0.8),
    ball(0.32, 1.02, 1.85, 0, wool, 1.25, 0.9, 0.85),
    ball(0.2, 1.36, 1.76, 0, brown, 1, 0.8, 0.9),
    ball(0.13, -1.0, 1.35, 0, brown),
    tint(new ConeGeometry(0.1, 0.42, 6).rotateZ(Math.PI), wool, 1.2, 1.4, 0),
    ...[1, -1].flatMap((z) => [
      tint(new ConeGeometry(0.09, 0.7, 7).rotateZ(0.7), "#4a3a30", 0.76, 2.32, z * 0.17),
      ball(0.11, 0.86, 1.9, z * 0.36, brown, 0.7, 0.6, 1.7),
      ball(0.075, 1.22, 1.98, z * 0.2, "#fff6c8"),
      ball(0.04, 1.28, 1.99, z * 0.21, "#15100e"),
      tint(new CylinderGeometry(0.09, 0.075, 0.7, 6), wool, 0.38, 0.38, z * 0.26),
      tint(new CylinderGeometry(0.09, 0.075, 0.7, 6), brown, -0.56, 0.38, z * 0.26),
      tint(new CylinderGeometry(0.085, 0.1, 0.12, 6), "#2d2420", 0.38, 0.06, z * 0.26),
      tint(new CylinderGeometry(0.085, 0.1, 0.12, 6), "#2d2420", -0.56, 0.06, z * 0.26),
    ]),
  ]);
}

const MOST = 30;

/** Draws all things with one call per kind. */
export class Goods {
  readonly group = new Group();
  private readonly kinds = new Map<string, InstancedMesh>();
  private readonly used = new Map<string, number>();
  private readonly matrix = new Matrix4();
  private readonly at = new Vector3();
  private readonly turn = new Quaternion();
  private readonly euler = new Euler();
  private readonly size = new Vector3();

  constructor(material: Material) {
    for (const [key, make] of Object.entries(SHAPES)) {
      const mesh = new InstancedMesh(make(), material, MOST);
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.kinds.set(key, mesh);
      this.group.add(mesh);
    }
  }

  begin(): void {
    for (const key of this.kinds.keys()) this.used.set(key, 0);
  }

  put(t: Readonly<Thing>, x: number, y: number, z: number, yaw: number, pitch: number, roll: number, size = 1): void {
    const key = t.kind === "door" ? `door${t.sign}` : t.kind;
    const mesh = this.kinds.get(key);
    const i = this.used.get(key) ?? 0;
    if (!mesh || i >= MOST) return;
    this.used.set(key, i + 1);
    this.turn.setFromEuler(this.euler.set(roll, -yaw, pitch, "YZX"));
    mesh.setMatrixAt(i, this.matrix.compose(this.at.set(x, y, z), this.turn, this.size.setScalar(size)));
  }

  end(): void {
    for (const [key, mesh] of this.kinds) {
      mesh.count = this.used.get(key) ?? 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const mesh of this.kinds.values()) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
  }
}
