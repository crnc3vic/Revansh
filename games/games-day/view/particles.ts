import {
  type BufferGeometry,
  Color,
  DoubleSide,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
} from "three";

/** Loose bits that fly, fall, bounce once and vanish. A fixed number, reused, so nothing is made during play. */
export class Bits {
  readonly mesh: InstancedMesh;
  private readonly bits;
  private next = 0;
  private readonly matrix = new Matrix4();
  private readonly scale = new Vector3();
  private readonly twist = new Quaternion();
  private readonly tone = new Color();

  constructor(geometry: BufferGeometry, count: number, material = new MeshBasicMaterial({ side: DoubleSide })) {
    this.mesh = new InstancedMesh(geometry, material, count);
    this.mesh.frustumCulled = false;
    this.bits = Array.from({ length: count }, () => ({
      life: 0,
      time: 1,
      at: new Vector3(),
      speed: new Vector3(),
      turn: new Quaternion(),
      spin: new Vector3(),
      size: 1,
      fall: 0,
    }));
    const hidden = new Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < count; i++) {
      this.mesh.setMatrixAt(i, hidden);
      this.mesh.setColorAt(i, this.tone);
    }
  }

  add(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    color: string,
    size: number,
    time: number,
    fall = 14,
  ): void {
    const i = this.next;
    this.next = (i + 1) % this.bits.length;
    const bit = this.bits[i];
    if (!bit) return;
    bit.life = bit.time = time;
    bit.at.set(x, y, z);
    bit.speed.set(vx, vy, vz);
    bit.turn.random();
    bit.spin.randomDirection().multiplyScalar(3 + Math.random() * 5);
    bit.size = size;
    bit.fall = fall;
    this.mesh.setColorAt(i, this.tone.set(color));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  burst(x: number, y: number, z: number, colors: string[], count: number, speed: number, size = 0.2, time = 0.7): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random() * 0.9);
      const color = colors[i % colors.length] as string;
      this.add(
        x,
        y,
        z,
        Math.cos(a) * s,
        speed * (0.5 + Math.random()),
        Math.sin(a) * s,
        color,
        size * (0.6 + Math.random() * 0.8),
        time * (0.7 + Math.random() * 0.6),
      );
    }
  }

  update(dt: number): void {
    let any = false;
    for (const [i, bit] of this.bits.entries()) {
      if (bit.life <= 0) continue;
      any = true;
      bit.life -= dt;
      bit.speed.y -= bit.fall * dt;
      bit.at.addScaledVector(bit.speed, dt);
      if (bit.at.y < 0.1 && bit.speed.y < 0) {
        bit.at.y = 0.1;
        bit.speed.set(bit.speed.x * 0.6, bit.speed.y * -0.35, bit.speed.z * 0.6);
      }
      this.twist.set(bit.spin.x * dt * 0.5, bit.spin.y * dt * 0.5, bit.spin.z * dt * 0.5, 1).normalize();
      bit.turn.multiply(this.twist);
      const age = 1 - Math.max(0, bit.life) / bit.time;
      const size = bit.life <= 0 ? 0 : bit.size * (1 - age ** 4);
      this.mesh.setMatrixAt(i, this.matrix.compose(bit.at, bit.turn, this.scale.setScalar(size)));
    }
    if (any) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
