import { type BufferGeometry, DoubleSide, Matrix4, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3 } from "three";
import { Copies } from "./shapes.ts";

interface Bit {
  life: number;
  time: number;
  at: Vector3;
  speed: Vector3;
  turn: Quaternion;
  spin: Vector3;
  size: number;
  fall: number;
  color: string;
}

/** Loose things that fly: clothes, tags and dust. A fixed number, reused, so that nothing is made during play. */
export class Bits {
  private readonly copies: Copies;
  private readonly bits: Bit[];
  private readonly matrix = new Matrix4();
  private readonly scale = new Vector3();
  private readonly twist = new Quaternion();
  private readonly floor: number;
  private next = 0;

  constructor(count: number, floor: number, geometry: BufferGeometry = new PlaneGeometry(1, 0.7)) {
    this.floor = floor;
    this.copies = new Copies(geometry, new MeshBasicMaterial({ side: DoubleSide }), count, true);
    this.bits = Array.from({ length: count }, () => ({
      life: 0,
      time: 1,
      at: new Vector3(),
      speed: new Vector3(),
      turn: new Quaternion(),
      spin: new Vector3(),
      size: 1,
      fall: 0,
      color: "#ffffff",
    }));
  }

  get mesh() {
    return this.copies.mesh;
  }

  burst(
    x: number,
    y: number,
    colors: readonly string[],
    count: number,
    speed: number,
    time: number,
    size = 0.4,
    fall = 16,
  ): void {
    for (let k = 0; k < count; k++) {
      const bit = this.bits[this.next] as Bit;
      this.next = (this.next + 1) % this.bits.length;
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.8);
      bit.life = bit.time = time * (0.7 + Math.random() * 0.6);
      bit.at.set(x, y, 1.2);
      bit.speed.set(Math.cos(a) * s, Math.sin(a) * s * 0.7 + speed * 0.5, (Math.random() - 0.3) * s);
      bit.turn.random();
      bit.spin.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(12);
      bit.size = size * (0.6 + Math.random() * 0.8);
      bit.fall = fall;
      bit.color = colors[k % colors.length] as string;
    }
  }

  update(dt: number): void {
    this.copies.begin();
    for (const bit of this.bits) {
      if (bit.life <= 0) continue;
      bit.life -= dt;
      bit.speed.y -= bit.fall * dt;
      bit.speed.multiplyScalar(Math.max(0, 1 - dt * 1.6));
      bit.at.addScaledVector(bit.speed, dt);
      if (bit.at.y < this.floor + 0.08) {
        bit.at.y = this.floor + 0.08;
        bit.spin.multiplyScalar(0.7);
      }
      this.twist.set(bit.spin.x * dt * 0.5, bit.spin.y * dt * 0.5, bit.spin.z * dt * 0.5, 1).normalize();
      bit.turn.multiply(this.twist);
      const size = bit.size * Math.min(1, (Math.max(0, bit.life) / bit.time) * 3);
      this.copies.add(this.matrix.compose(bit.at, bit.turn, this.scale.setScalar(size)), bit.color);
    }
    this.copies.end();
  }
}
