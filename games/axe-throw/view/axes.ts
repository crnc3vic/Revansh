import { seatLook } from "@gamerr/kit";
import {
  BoxGeometry,
  BufferAttribute,
  type BufferGeometry,
  Color,
  CylinderGeometry,
  Euler,
  ExtrudeGeometry,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  type Quaternion,
  type Scene,
  Shape,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { badgeFace } from "./paint.ts";

/** Three in the wood, one in the air, and some on their way to the ground. */
const PER_SEAT = 10;
export const HANDLE = 1.45;
const ONE = new Vector3(1, 1, 1);

function tint(geometry: BufferGeometry, color: string): BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.deleteAttribute("uv");
  const c = new Color(color);
  const count = flat.getAttribute("position").count;
  const data = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) c.toArray(data, i * 3);
  flat.setAttribute("color", new BufferAttribute(data, 3));
  return flat;
}

/** The cutting edge is at the origin and looks towards -z. The handle hangs down. */
function model(seat: number): BufferGeometry {
  const blade = new Shape();
  blade.moveTo(0, 0.36);
  blade.quadraticCurveTo(-0.13, 0, 0, -0.42);
  blade.lineTo(0.42, -0.15);
  blade.lineTo(0.78, -0.15);
  blade.lineTo(0.78, 0.17);
  blade.lineTo(0.42, 0.17);
  const head = new ExtrudeGeometry(blade, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 });
  head.translate(0, 0, -0.06).rotateY(-Math.PI / 2);
  const edge = new BoxGeometry(0.05, 0.7, 0.07).translate(0, -0.03, 0.02);
  const { color } = seatLook(seat);
  const handle = new CylinderGeometry(0.085, 0.115, HANDLE, 10).translate(0, -HANDLE / 2 + 0.24, 0.58);
  const grip = new CylinderGeometry(0.13, 0.14, 0.34, 10).translate(0, -HANDLE + 0.4, 0.58);
  const parts = [tint(head, "#a3b0b5"), tint(edge, "#ffffff"), tint(handle, color), tint(grip, "#241a16")];
  const merged = mergeGeometries(parts) as BufferGeometry;
  for (const part of parts) part.dispose();
  return merged;
}

/** Draws every axe of one seat with three draw calls. */
export class AxeSet {
  private readonly axes: InstancedMesh;
  private readonly plain: InstancedMesh;
  private readonly golden: InstancedMesh;
  private count = 0;
  private readonly matrix = new Matrix4();
  private readonly end = new Vector3();
  private readonly size = new Vector3();

  constructor(scene: Scene, seat: number, shadows: boolean) {
    this.axes = new InstancedMesh(
      model(seat),
      new MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.15 }),
      PER_SEAT,
    );
    this.axes.castShadow = shadows;
    const coin = (crowned: boolean) =>
      new InstancedMesh(
        new PlaneGeometry(1, 1),
        new MeshBasicMaterial({ map: badgeFace(seat, crowned), transparent: true, alphaTest: 0.4 }),
        PER_SEAT,
      );
    this.plain = coin(false);
    this.golden = coin(true);
    for (const mesh of this.meshes) {
      mesh.frustumCulled = false;
      scene.add(mesh);
    }
  }

  private get meshes(): InstancedMesh[] {
    return [this.axes, this.plain, this.golden];
  }

  begin(): void {
    this.count = 0;
  }

  /** `badge` is the size of the coin at the end of the handle, or 0. */
  add(position: Vector3, turn: Quaternion, badge: number, crowned: boolean, facing: Quaternion): void {
    if (this.count >= PER_SEAT) return;
    const i = this.count++;
    this.axes.setMatrixAt(i, this.matrix.compose(position, turn, ONE));
    this.end
      .set(0, -HANDLE + 0.16, 0.72)
      .applyQuaternion(turn)
      .add(position);
    this.end.z += 0.25;
    this.matrix.compose(this.end, facing, this.size.setScalar(badge * (crowned ? 1.18 : 1)));
    this.plain.setMatrixAt(i, crowned ? HIDDEN : this.matrix);
    this.golden.setMatrixAt(i, crowned ? this.matrix : HIDDEN);
  }

  finish(): void {
    for (const mesh of this.meshes) {
      mesh.count = this.count;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}

const HIDDEN = new Matrix4().makeScale(0, 0, 0);
const euler = new Euler();

/** How an axe sits in the wood. Each one leans a little differently, and shows the side of its head. */
export function lean(id: number, out: Quaternion): Quaternion {
  const side = id % 2 === 0 ? 1 : -1;
  const more = ((id * 37) % 11) / 11;
  return out.setFromEuler(euler.set(-0.32 - more * 0.12, side * (0.5 + more * 0.3), side * (0.1 + more * 0.22), "ZYX"));
}
