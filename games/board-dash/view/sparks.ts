import { Color, IcosahedronGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from "three";

interface Spark {
  life: number;
  time: number;
  at: Vector3;
  speed: Vector3;
  size: number;
}

/** Small drops of light. A fixed number is reused, so nothing is created during play. */
export class Sparks {
  readonly mesh: InstancedMesh;
  private readonly sparks: Spark[];
  private next = 0;
  private readonly matrix = new Matrix4();
  private readonly turn = new Quaternion();
  private readonly scale = new Vector3();
  private readonly color = new Color();

  constructor(count: number) {
    this.mesh = new InstancedMesh(new IcosahedronGeometry(0.085, 0), new MeshBasicMaterial(), count);
    this.mesh.frustumCulled = false;
    this.sparks = Array.from({ length: count }, () => ({
      life: 0,
      time: 1,
      at: new Vector3(),
      speed: new Vector3(),
      size: 1,
    }));
    this.matrix.makeScale(0, 0, 0);
    for (let i = 0; i < count; i++) {
      this.mesh.setMatrixAt(i, this.matrix);
      this.mesh.setColorAt(i, this.color);
    }
  }

  burst(
    x: number,
    y: number,
    z: number,
    colors: readonly string[],
    count: number,
    speed: number,
    time: number,
    size = 1,
  ): void {
    for (let n = 0; n < count; n++) {
      const i = this.next;
      this.next = (this.next + 1) % this.sparks.length;
      const s = this.sparks[i] as Spark;
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      s.time = s.life = time * (0.6 + Math.random() * 0.7);
      s.at.set(x, y, z);
      s.speed.set(Math.cos(a) * v, Math.random() * speed, Math.sin(a) * v);
      s.size = size * (0.6 + Math.random() * 0.8);
      this.mesh.setColorAt(i, this.color.set(colors[n % colors.length] as string));
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt: number): void {
    this.sparks.forEach((s, i) => {
      if (s.life <= 0) return;
      s.life -= dt;
      s.speed.multiplyScalar(1 - Math.min(1, dt * 2));
      s.speed.y -= 5 * dt;
      s.at.addScaledVector(s.speed, dt);
      if (s.at.y < 0.1) s.at.y = 0.1;
      this.scale.setScalar(s.life <= 0 ? 0 : s.size * (s.life / s.time) ** 0.6);
      this.mesh.setMatrixAt(i, this.matrix.compose(s.at, this.turn, this.scale));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
