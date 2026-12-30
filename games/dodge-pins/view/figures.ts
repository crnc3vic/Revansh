import { type ShapeName, seatLook, shapePoints } from "@gamerr/kit";
import { merge, tint } from "@gamerr/kit/clay";
import {
  type BufferGeometry,
  CapsuleGeometry,
  Color,
  InstancedMesh,
  LatheGeometry,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhongMaterial,
  Object3D,
  Quaternion,
  type Scene,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  Vector2,
  Vector3,
} from "three";
import { FAIR } from "./paint.ts";

/** Outline of a turned toy pin with a round belly: radius and height. The neck begins and ends at a band. */
const BELLY = [
  [0, 0],
  [0.17, 0],
  [0.205, 0.03],
  [0.265, 0.16],
  [0.29, 0.3],
  [0.272, 0.44],
  [0.21, 0.56],
  [0.178, 0.62],
];
const BAND = [
  [0.178, 0.62],
  [0.19, 0.625],
  [0.19, 0.685],
  [0.178, 0.69],
];
const HEAD = [
  [0.178, 0.69],
  [0.2, 0.75],
  [0.225, 0.85],
  [0.212, 0.95],
  [0.15, 1.04],
  [0.07, 1.08],
  [0, 1.085],
];
export const TALL = 1.085;

const turned = (line: number[][]) =>
  new LatheGeometry(
    line.map(([r, y]) => new Vector2(r, y)),
    28,
  );

export function flatShape(name: ShapeName, size: number): ShapeGeometry {
  const path = new Shape();
  shapePoints(name).forEach(([x, y], i) => {
    if (i === 0) path.moveTo(x * size, y * size);
    else path.lineTo(x * size, y * size);
  });
  return new ShapeGeometry(path);
}

export function pinGeometry(seat: number): BufferGeometry {
  const { color, ink, shape } = seatLook(seat);
  const pale = ink !== "#1b1a17";
  return merge([
    tint(turned(BELLY), color),
    tint(turned(BAND), pale ? FAIR.cream : FAIR.rust),
    tint(turned(HEAD), color),
    tint(flatShape(shape, 0.15), ink, 0, 0.31, 0.3),
    tint(new SphereGeometry(0.085, 12, 8).scale(1.1, 0.55, 1.5), "#4a2f2c", -0.11, 0.03, 0.12),
    tint(new SphereGeometry(0.085, 12, 8).scale(1.1, 0.55, 1.5), "#4a2f2c", 0.11, 0.03, 0.12),
  ]);
}

/** A plain one that nobody plays, with a painted face that sleeps. */
export function woodGeometry(): BufferGeometry {
  const lid = (x: number) =>
    tint(new CapsuleGeometry(0.012, 0.07, 3, 6).rotateZ(Math.PI / 2), "#5a3a26", x, 0.86, 0.222);
  return merge([
    tint(turned(BELLY), "#b98d5f"),
    tint(turned(BAND), "#7d4a38"),
    tint(turned(HEAD), "#b98d5f"),
    lid(-0.075),
    lid(0.075),
    tint(new CapsuleGeometry(0.01, 0.05, 3, 6).rotateZ(Math.PI / 2), "#5a3a26", 0, 0.77, 0.212),
  ]);
}

export const lacquer = () => new MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: "#666666" });

/** One kind of small part. All pins share it, so eight faces cost as many draw calls as one. */
class Pile {
  readonly mesh: InstancedMesh;
  private count = 0;

  constructor(geometry: BufferGeometry, material: Material, size: number) {
    this.mesh = new InstancedMesh(geometry, material, size);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }

  put(matrix: Matrix4): void {
    this.mesh.setMatrixAt(this.count++, matrix);
  }

  finish(): void {
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.count = 0;
  }
}

export interface Face {
  /** Where the eyes look, in the pin's own directions, -1 to 1. */
  x: number;
  y: number;
  /** 0 to 1: brows up, mouth open, hands at the cheeks. */
  fear: number;
  /** 0 to 1: arms in the air and a wide mouth. */
  joy: number;
  /** Pupils go round. */
  dizzy: boolean;
  time: number;
}

/** Eyes, brows, mouths and gloves of all pins. */
export class Faces {
  private readonly whites = new Pile(
    new SphereGeometry(1, 18, 12),
    new MeshPhongMaterial({ color: "#ffffff", emissive: "#2e2b28", shininess: 90 }),
    16,
  );
  private readonly dark = new Pile(new SphereGeometry(1, 14, 10), new MeshBasicMaterial({ color: "#1c1220" }), 48);
  private readonly gloves = new Pile(
    new SphereGeometry(1, 12, 8),
    new MeshPhongMaterial({ color: "#fff4e2", shininess: 20 }),
    16,
  );
  private readonly matrix = new Matrix4();
  private readonly at = new Vector3();
  private readonly size = new Vector3();
  private readonly turn = new Quaternion();
  private readonly axis = new Vector3(0, 0, 1);

  constructor(scene: Object3D) {
    scene.add(this.whites.mesh, this.dark.mesh, this.gloves.mesh);
  }

  private put(pile: Pile, root: Object3D, x: number, y: number, z: number, w: number, h: number, d: number, tilt = 0) {
    this.turn.setFromAxisAngle(this.axis, tilt);
    this.matrix.compose(this.at.set(x, y, z), this.turn, this.size.set(w, h, d)).premultiply(root.matrixWorld);
    pile.put(this.matrix);
  }

  draw(root: Object3D, face: Face): void {
    const { fear, joy, time } = face;
    for (const side of [-1, 1]) {
      const big = 0.098 + fear * 0.02;
      const ex = side * 0.1;
      const ey = 0.87 + fear * 0.015;
      this.put(this.whites, root, ex, ey, 0.165, big, big * 1.12, big * 0.8);
      const lx = face.dizzy ? Math.cos(time * 11 * side) * 0.8 : face.x;
      const ly = face.dizzy ? Math.sin(time * 11 * side) * 0.8 : face.y;
      const pupil = 0.05 - fear * 0.014;
      this.put(this.dark, root, ex + lx * 0.045, ey + ly * 0.048, 0.236, pupil, pupil * 1.1, 0.022);
      // Worried brows: the inner ends go up.
      this.put(
        this.dark,
        root,
        ex * 1.05,
        1.0 + fear * 0.035 + joy * 0.045,
        0.19 - joy * 0.03,
        0.062,
        0.016,
        0.02,
        side * -(0.12 + fear * 0.5 + joy * 0.1),
      );
      const wave = Math.sin(time * 9 + side) * 0.03;
      const lift = Math.max(fear * 0.62, joy);
      this.put(
        this.gloves,
        root,
        side * (0.33 - fear * 0.1 * (1 - joy) + joy * 0.05),
        0.36 + lift * (joy > 0.5 ? 0.62 : 0.55) + wave * (0.3 + joy * 2),
        0.06 + fear * 0.12 * (1 - joy),
        0.078,
        0.078,
        0.078,
      );
    }
    const open = Math.max(fear, joy * 0.8);
    this.put(this.dark, root, 0, 0.745, 0.196, 0.035 + joy * 0.052, 0.012 + open * 0.04, 0.03);
  }

  finish(): void {
    for (const pile of [this.whites, this.dark, this.gloves]) pile.finish();
  }
}

/** Body of one pin. Turn and place it, then hand it to the faces. */
export class Body {
  readonly root = new Object3D();
  constructor(scene: Scene, geometry: BufferGeometry, material: Material) {
    this.root = new Mesh(geometry, material);
    this.root.visible = false;
    scene.add(this.root);
  }
}

export const colorOf = (seat: number): Color => new Color(seat < 0 ? "#b98d5f" : seatLook(seat).color);
