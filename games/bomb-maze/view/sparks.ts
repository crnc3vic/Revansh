import { Color, DoubleSide, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from "three";
import { star } from "./shapes.ts";

interface Spark {
  life: number;
  time: number;
  at: Vector3;
  speed: Vector3;
  turn: Quaternion;
  size: number;
}

/** Small paper stars. A fixed number is reused, so nothing is created during play. */
export class Sparks {
  readonly mesh: InstancedMesh;
  private readonly sparks: Spark[];
  private next = 0;
  private readonly matrix = new Matrix4();
  private readonly scale = new Vector3();
  private readonly color = new Color();

  constructor(count: number) {
    this.mesh = new InstancedMesh(star(4, 0.17, 0.06), new MeshBasicMaterial({ side: DoubleSide }), count);
    this.mesh.frustumCulled = false;
    this.sparks = Array.from({ length: count }, () => ({
      life: 0,
      time: 1,
      at: new Vector3(),
      speed: new Vector3(),
      turn: new Quaternion(),
      size: 1,
    }));
    this.matrix.makeScale(0, 0, 0);
    for (let i = 0; i < count; i++) {
      this.mesh.setMatrixAt(i, this.matrix);
      this.mesh.setColorAt(i, this.color);
    }
  }

  burst(x: number, z: number, colors: readonly string[], count: number, speed: number, time: number, size = 1): void {
    for (let n = 0; n < count; n++) {
      const i = this.next;
      this.next = (this.next + 1) % this.sparks.length;
      const s = this.sparks[i] as Spark;
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.9);
      s.time = s.life = time * (0.6 + Math.random() * 0.7);
      s.at.set(x, 0.5, z);
      s.speed.set(Math.cos(a) * v, 1.5 + Math.random() * speed, Math.sin(a) * v);
      s.turn.random();
      s.size = size * (0.6 + Math.random() * 0.8);
      this.mesh.setColorAt(i, this.color.set(colors[n % colors.length] as string));
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt: number): void {
    this.sparks.forEach((s, i) => {
      if (s.life <= 0) return;
      s.life -= dt;
      s.speed.multiplyScalar(1 - Math.min(1, dt * 2.2));
      s.speed.y -= 7 * dt;
      s.at.addScaledVector(s.speed, dt);
      if (s.at.y < 0.06) s.at.y = 0.06;
      const size = s.life <= 0 ? 0 : s.size * (s.life / s.time) ** 0.6;
      this.mesh.setMatrixAt(i, this.matrix.compose(s.at, s.turn, this.scale.setScalar(size)));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
