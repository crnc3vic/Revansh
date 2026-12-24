import {
  Color,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three";
import { paper, texture } from "./shapes.ts";

/** The workshop wall: painted boards with a stencilled pattern, bright in the middle. */
export function buildWall(shadows: boolean): Mesh {
  const [el, pen] = paper(1024, 576);
  const boards = 12;
  const wide = 1024 / boards;
  for (let i = 0; i < boards; i++) {
    pen.fillStyle = ["#27505a", "#234952", "#2b5660"][(i * 7) % 3] as string;
    pen.fillRect(i * wide, 0, wide, 576);
    pen.strokeStyle = "#ffffff10";
    pen.lineWidth = 1;
    for (let k = 0; k < 7; k++) {
      const x = i * wide + 6 + ((k * 37 + i * 11) % (wide - 12));
      pen.beginPath();
      pen.moveTo(x, 0);
      pen.bezierCurveTo(x + 4, 190, x - 5, 380, x + 2, 576);
      pen.stroke();
    }
    pen.fillStyle = "#10262c";
    pen.fillRect(i * wide - 1.5, 0, 3, 576);
    // Hearts and leaves, as on painted farm furniture.
    for (let k = 0; k < 8; k++) {
      const x = (i + 0.5) * wide;
      const y = k * 82 + (i % 2) * 41 - 8;
      pen.fillStyle = (i + k) % 2 === 0 ? "#b9573f70" : "#d6a64a60";
      pen.beginPath();
      pen.moveTo(x, y + 10);
      pen.bezierCurveTo(x - 18, y - 4, x - 8, y - 16, x, y - 6);
      pen.bezierCurveTo(x + 8, y - 16, x + 18, y - 4, x, y + 10);
      pen.fill();
      pen.fillStyle = "#6fa08a60";
      for (const side of [-1, 1]) {
        pen.beginPath();
        pen.ellipse(x + side * 12, y + 20, 4, 10, side * 0.9, 0, 7);
        pen.fill();
      }
    }
  }
  const dark = pen.createRadialGradient(512, 280, 180, 512, 288, 640);
  dark.addColorStop(0, "#07141800");
  dark.addColorStop(1, "#071418d8");
  pen.fillStyle = dark;
  pen.fillRect(0, 0, 1024, 576);
  const wall = new Mesh(new PlaneGeometry(21, 11.8), new MeshStandardMaterial({ map: texture(el), roughness: 0.85 }));
  wall.position.z = -0.8;
  wall.receiveShadow = shadows;
  return wall;
}

interface Feather {
  life: number;
  at: Vector3;
  speed: Vector3;
  spin: number;
}

/** Feathers for knocks. A fixed number, reused, so nothing is created during play. */
export class Feathers {
  readonly mesh: InstancedMesh;
  private readonly all: Feather[];
  private next = 0;
  private readonly matrix = new Matrix4();
  private readonly turn = new Quaternion();
  private readonly size = new Vector3();
  private readonly color = new Color();
  private readonly axis = new Vector3(0.3, 0.5, 0.8).normalize();

  constructor(count: number) {
    this.mesh = new InstancedMesh(new SphereGeometry(1, 6, 4), new MeshBasicMaterial(), count);
    this.mesh.frustumCulled = false;
    this.all = Array.from({ length: count }, () => ({ life: 0, at: new Vector3(), speed: new Vector3(), spin: 0 }));
    this.matrix.makeScale(0, 0, 0);
    for (let i = 0; i < count; i++) {
      this.mesh.setMatrixAt(i, this.matrix);
      this.mesh.setColorAt(i, this.color);
    }
  }

  burst(from: Vector3, count: number, force: number, colors: readonly string[]): void {
    for (let n = 0; n < count; n++) {
      const i = this.next;
      this.next = (i + 1) % this.all.length;
      const f = this.all[i] as Feather;
      const a = Math.random() * Math.PI * 2;
      const s = force * (0.4 + Math.random() * 0.8);
      f.life = 0.8 + Math.random() * 0.6;
      f.at.copy(from);
      f.speed.set(Math.cos(a) * s, Math.sin(a) * s + 1, 0.5 + Math.random());
      f.spin = Math.random() * 6;
      this.mesh.setColorAt(i, this.color.set(colors[n % colors.length] as string));
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt: number): void {
    const slow = Math.exp(-3.2 * dt);
    this.all.forEach((f, i) => {
      if (f.life <= 0) return;
      f.life -= dt;
      f.speed.multiplyScalar(slow);
      f.speed.y -= 3 * dt;
      f.at.addScaledVector(f.speed, dt);
      f.spin += dt * 5;
      const s = Math.max(0, Math.min(1, f.life * 3)) * 0.13;
      this.turn.setFromAxisAngle(this.axis, f.spin);
      this.matrix.compose(f.at, this.turn, this.size.set(s * 0.35, s, s * 0.12));
      this.mesh.setMatrixAt(i, this.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
