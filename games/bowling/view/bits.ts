import {
  Color,
  DoubleSide,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from "three";

interface Bit {
  life: number;
  time: number;
  at: Vector3;
  speed: Vector3;
  turn: Quaternion;
  size: number;
}

/** Splinters, sparks and paper stars. A fixed number is used again and again. */
export class Bits {
  readonly mesh: InstancedMesh;
  private readonly bits: Bit[];
  private next = 0;
  private readonly matrix = new Matrix4();
  private readonly scale = new Vector3();
  private readonly spin = new Quaternion().setFromAxisAngle(new Vector3(0.6, 0.64, 0.48), 0.12);
  private readonly color = new Color();

  constructor(count: number) {
    this.mesh = new InstancedMesh(new PlaneGeometry(1, 0.6), new MeshLambertMaterial({ side: DoubleSide }), count);
    this.mesh.frustumCulled = false;
    this.bits = Array.from({ length: count }, () => ({
      life: 0,
      time: 1,
      at: new Vector3(),
      speed: new Vector3(),
      turn: new Quaternion(),
      size: 1,
    }));
    for (let i = 0; i < count; i++) {
      this.mesh.setMatrixAt(i, this.matrix.makeScale(0, 0, 0));
      this.mesh.setColorAt(i, this.color);
    }
  }

  burst(x: number, z: number, colors: readonly string[], count: number, speed: number, size = 0.1): void {
    for (let i = 0; i < count; i++) {
      const bit = this.bits[this.next] as Bit;
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random() * 0.9);
      bit.life = bit.time = 0.5 + Math.random() * 0.5;
      bit.at.set(x, 0.3, z);
      bit.speed.set(Math.cos(a) * s, speed * (0.7 + Math.random()), Math.sin(a) * s);
      bit.turn.random();
      bit.size = size * (0.6 + Math.random() * 0.8);
      this.mesh.setColorAt(this.next, this.color.set(colors[i % colors.length] as string));
      this.next = (this.next + 1) % this.bits.length;
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt: number): void {
    for (let i = 0; i < this.bits.length; i++) {
      const bit = this.bits[i] as Bit;
      if (bit.life <= 0) continue;
      bit.life -= dt;
      bit.speed.y -= 9 * dt;
      bit.at.addScaledVector(bit.speed, dt);
      if (bit.at.y < 0.03) {
        bit.at.y = 0.03;
        bit.speed.multiplyScalar(0.8);
      }
      bit.turn.multiply(this.spin);
      const size = bit.life <= 0 ? 0 : bit.size * Math.min(1, (bit.life / bit.time) * 2.5);
      this.mesh.setMatrixAt(i, this.matrix.compose(bit.at, bit.turn, this.scale.setScalar(size)));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
