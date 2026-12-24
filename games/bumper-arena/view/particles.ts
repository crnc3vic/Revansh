import {
  type BufferGeometry,
  Color,
  DoubleSide,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
} from "three";

interface Bit {
  life: number;
  time: number;
  position: Vector3;
  velocity: Vector3;
  turn: Quaternion;
  spin: Vector3;
  size: number;
  fall: number;
}

/** A fixed number of small meshes that are reused, so nothing is created during play. */
export class Particles {
  readonly mesh: InstancedMesh;
  private readonly bits: Bit[];
  private next = 0;
  private readonly matrix = new Matrix4();
  private readonly scale = new Vector3();
  private readonly twist = new Quaternion();
  private readonly color = new Color();

  constructor(geometry: BufferGeometry, count: number) {
    this.mesh = new InstancedMesh(geometry, new MeshLambertMaterial({ side: DoubleSide }), count);
    this.mesh.frustumCulled = false;
    this.bits = Array.from({ length: count }, () => ({
      life: 0,
      time: 1,
      position: new Vector3(),
      velocity: new Vector3(),
      turn: new Quaternion(),
      spin: new Vector3(),
      size: 1,
      fall: 0,
    }));
    const hidden = new Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < count; i++) {
      this.mesh.setMatrixAt(i, hidden);
      this.mesh.setColorAt(i, this.color);
    }
  }

  add(
    at: { x: number; y: number; z: number },
    velocity: [number, number, number],
    color: string,
    size: number,
    time: number,
    fall: number,
  ): void {
    const i = this.next;
    this.next = (this.next + 1) % this.bits.length;
    const bit = this.bits[i] as Bit;
    bit.life = bit.time = time;
    bit.position.set(at.x, at.y, at.z);
    bit.velocity.set(...velocity);
    bit.turn.random();
    bit.spin.set(Math.random() * 6 - 3, Math.random() * 6 - 3, Math.random() * 6 - 3);
    bit.size = size;
    bit.fall = fall;
    this.mesh.setColorAt(i, this.color.set(color));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt: number): void {
    this.bits.forEach((bit, i) => {
      if (bit.life <= 0) return;
      bit.life -= dt;
      bit.velocity.y -= bit.fall * dt;
      bit.velocity.multiplyScalar(1 - Math.min(1, dt * 1.6));
      bit.position.addScaledVector(bit.velocity, dt);
      if (bit.position.y < 0.15) bit.position.y = 0.15;
      this.twist.set(bit.spin.x * dt * 0.5, bit.spin.y * dt * 0.5, bit.spin.z * dt * 0.5, 1).normalize();
      bit.turn.multiply(this.twist);
      const age = 1 - Math.max(0, bit.life) / bit.time;
      const size = bit.life <= 0 ? 0 : bit.size * Math.min(1, age * 8) * (1 - age ** 3);
      this.matrix.compose(bit.position, bit.turn, this.scale.setScalar(size));
      this.mesh.setMatrixAt(i, this.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
