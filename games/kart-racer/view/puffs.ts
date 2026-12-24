import { Color, IcosahedronGeometry, InstancedMesh, Matrix4, MeshBasicMaterial } from "three";

interface Puff {
  life: number;
  time: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  fall: number;
}

/** A fixed number of flat round puffs and scraps that are reused, so nothing is created during play. */
export class Puffs {
  readonly mesh: InstancedMesh;
  private readonly puffs: Puff[];
  private next = 0;
  private readonly matrix = new Matrix4();
  private readonly color = new Color();

  constructor(count: number) {
    this.mesh = new InstancedMesh(new IcosahedronGeometry(0.5, 1), new MeshBasicMaterial(), count);
    this.mesh.frustumCulled = false;
    this.puffs = Array.from({ length: count }, () => ({
      life: 0,
      time: 1,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      size: 1,
      fall: 0,
    }));
    this.matrix.makeScale(0, 0, 0);
    for (let i = 0; i < count; i++) {
      this.mesh.setMatrixAt(i, this.matrix);
      this.mesh.setColorAt(i, this.color);
    }
  }

  add(
    at: { x: number; y: number; z: number },
    speed: { x: number; y: number; z: number },
    color: string,
    size: number,
    time: number,
    fall = 0,
  ): void {
    const i = this.next;
    this.next = (i + 1) % this.puffs.length;
    const puff = this.puffs[i] as Puff;
    Object.assign(puff, { life: time, time, size, fall, x: at.x, y: at.y, z: at.z });
    puff.vx = speed.x;
    puff.vy = speed.y;
    puff.vz = speed.z;
    this.mesh.setColorAt(i, this.color.set(color));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt: number): void {
    this.puffs.forEach((p, i) => {
      if (p.life <= 0) return;
      p.life -= dt;
      p.vy -= p.fall * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const age = 1 - Math.max(0, p.life) / p.time;
      const size = p.life <= 0 ? 0 : p.size * Math.min(1, 0.4 + age * 5) * (1 - age ** 3);
      this.matrix.makeScale(size, size, size).setPosition(p.x, p.y, p.z);
      this.mesh.setMatrixAt(i, this.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as MeshBasicMaterial).dispose();
    this.mesh.dispose();
  }
}
