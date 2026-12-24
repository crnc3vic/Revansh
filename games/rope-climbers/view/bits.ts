import { InstancedMesh, type Material, Matrix4, Quaternion, Vector3 } from "three";
import type { Prop } from "./drawings.ts";
import type { Sheet } from "./sheet.ts";

const NONE = new Matrix4().makeScale(0, 0, 0);
const AXIS = new Vector3(0, 0, 1);
const matrix = new Matrix4();
const at = new Vector3();
const size = new Vector3();
const turn = new Quaternion();

interface Bit {
  life: number;
  time: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  angle: number;
  size: number;
}

/** Many small copies of one drawing that fly for a moment. */
export class Bits {
  readonly mesh: InstancedMesh;
  private readonly bits: Bit[];
  private readonly fall: number;
  private next = 0;

  constructor(sheet: Sheet<Prop>, material: Material, name: Prop, count: number, fall: number) {
    this.mesh = new InstancedMesh(sheet.piece(name), material, count);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
    this.fall = fall;
    this.bits = Array.from({ length: count }, () => ({
      life: 0,
      time: 1,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      spin: 0,
      angle: 0,
      size: 1,
    }));
    for (let i = 0; i < count; i++) this.mesh.setMatrixAt(i, NONE);
  }

  add(x: number, y: number, vx: number, vy: number, big: number, time: number, spin = 0): void {
    const b = this.bits[this.next] as Bit;
    this.next = (this.next + 1) % this.bits.length;
    b.life = b.time = time;
    b.x = x;
    b.y = y;
    b.vx = vx;
    b.vy = vy;
    b.size = big;
    b.spin = spin;
    b.angle = spin === 0 ? 0 : Math.random() * 6;
  }

  burst(x: number, y: number, count: number, speed: number, big: number, time: number, spin = 0): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.7);
      this.add(
        x,
        y,
        Math.cos(a) * s,
        Math.sin(a) * s,
        big * (0.6 + Math.random() * 0.6),
        time * (0.7 + Math.random() * 0.5),
        spin,
      );
    }
  }

  update(dt: number): void {
    this.bits.forEach((b, i) => {
      if (b.life <= 0) return;
      b.life -= dt;
      if (b.life <= 0) {
        this.mesh.setMatrixAt(i, NONE);
        return;
      }
      b.vy -= this.fall * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.angle += b.spin * dt;
      const s = b.size * Math.min(1, (b.life / b.time) * 2.2);
      turn.setFromAxisAngle(AXIS, b.angle);
      this.mesh.setMatrixAt(i, matrix.compose(at.set(b.x, b.y, 0.9), turn, size.set(s, s, 1)));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
