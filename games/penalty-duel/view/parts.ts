import {
  type BufferGeometry,
  CapsuleGeometry,
  Color,
  InstancedMesh,
  type Material,
  Matrix4,
  Quaternion,
  type Scene,
  SphereGeometry,
  Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { ink, outline } from "./ink.ts";

const UP = new Vector3(0, 1, 0);

/** One kind of body part. All figures share it, so a team costs two draw calls for each kind. */
class Pile {
  readonly meshes: InstancedMesh[];
  private count = 0;

  constructor(geometry: BufferGeometry, materials: Material[], size: number) {
    this.meshes = materials.map((m) => new InstancedMesh(geometry, m, size));
    for (const mesh of this.meshes) {
      mesh.frustumCulled = false;
      mesh.count = 0;
    }
    // Colours exist from the start, so the shader is compiled only once.
    this.meshes[0]?.setColorAt(0, new Color());
  }

  put(matrix: Matrix4, color: Color): void {
    for (const mesh of this.meshes) mesh.setMatrixAt(this.count, matrix);
    this.meshes[0]?.setColorAt(this.count, color);
    this.count++;
  }

  finish(): void {
    for (const mesh of this.meshes) {
      mesh.count = this.count;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    this.count = 0;
  }
}

/** Draws figures from a handful of shapes. Call `limb`, `ball` and `box` anew for every picture. */
export class Parts {
  private readonly limbs: Pile;
  private readonly balls: Pile;
  private readonly boxes: Pile;
  private readonly materials = [ink(), outline()];
  private readonly matrix = new Matrix4();
  private readonly turn = new Quaternion();
  private readonly middle = new Vector3();
  private readonly along = new Vector3();
  private readonly size = new Vector3();

  constructor(scene: Scene) {
    // Six times as long as it is thick, like an arm. Total height 1, radius 1.
    const limb = new CapsuleGeometry(1, 8, 4, 10).scale(1, 0.1, 1);
    this.limbs = new Pile(limb, this.materials, 90);
    this.balls = new Pile(new SphereGeometry(1, 14, 10), this.materials, 48);
    this.boxes = new Pile(new RoundedBoxGeometry(1, 1, 1, 2, 0.28), this.materials, 60);
    for (const pile of this.piles) scene.add(...pile.meshes);
  }

  private get piles(): Pile[] {
    return [this.limbs, this.balls, this.boxes];
  }

  limb(from: Vector3, to: Vector3, radius: number, color: Color, flat = 1): void {
    this.along.subVectors(to, from);
    const length = Math.max(0.01, this.along.length());
    this.turn.setFromUnitVectors(UP, this.along.divideScalar(length));
    this.middle.addVectors(from, to).multiplyScalar(0.5);
    this.matrix.compose(this.middle, this.turn, this.size.set(radius, length + radius * 1.4, radius * flat));
    this.limbs.put(this.matrix, color);
  }

  ball(at: Vector3, radius: number, color: Color, squash = 1): void {
    this.matrix.compose(at, this.turn.identity(), this.size.set(radius, radius * squash, radius));
    this.balls.put(this.matrix, color);
  }

  /** A box whose long side points along `along`. */
  box(at: Vector3, along: Vector3, size: [number, number, number], color: Color): void {
    this.turn.setFromUnitVectors(UP, this.along.copy(along).normalize());
    this.matrix.compose(at, this.turn, this.size.set(...size));
    this.boxes.put(this.matrix, color);
  }

  finish(): void {
    for (const pile of this.piles) pile.finish();
  }
}
