import { type BufferGeometry, Color, InstancedMesh, type Material, Matrix4, Quaternion, Vector3 } from "three";

const matrix = new Matrix4();
const place = new Vector3();
const size = new Vector3();
const turn = new Quaternion();
const up = new Vector3(0, 1, 0);
const shade = new Color();

/** Many copies of one mesh that are placed anew in every picture. */
export class Copies {
  readonly mesh: InstancedMesh;
  private used = 0;
  private readonly most: number;

  constructor(geometry: BufferGeometry, material: Material, most: number) {
    this.most = most;
    this.mesh = new InstancedMesh(geometry, material, most);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < most; i++) this.mesh.setColorAt(i, shade);
  }

  begin(): void {
    this.used = 0;
  }

  add(x: number, y: number, z: number, scale: number, color: string | Color, angle = 0, tall = scale): void {
    if (this.used >= this.most) return;
    matrix.compose(place.set(x, y, z), turn.setFromAxisAngle(up, -angle), size.set(scale, tall, scale));
    this.mesh.setMatrixAt(this.used, matrix);
    this.mesh.setColorAt(this.used, shade.set(color));
    this.used++;
  }

  end(): void {
    this.mesh.count = this.used;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

interface Bit {
  life: number;
  time: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  angle: number;
  spin: number;
  fall: number;
  color: string;
}

/** Sparks, chips and smoke. A fixed number that is reused. */
export class Bits {
  private readonly bits: Bit[];
  private next = 0;
  private readonly copies: Copies;

  constructor(geometry: BufferGeometry, material: Material, count: number) {
    this.copies = new Copies(geometry, material, count);
    this.bits = Array.from({ length: count }, () => ({
      life: 0,
      time: 1,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      size: 1,
      angle: 0,
      spin: 0,
      fall: 0,
      color: "#ffffff",
    }));
  }

  get mesh(): InstancedMesh {
    return this.copies.mesh;
  }

  add(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    color: string,
    bitSize: number,
    time: number,
    fall: number,
  ): void {
    const bit = this.bits[this.next] as Bit;
    this.next = (this.next + 1) % this.bits.length;
    bit.life = bit.time = time;
    bit.x = x;
    bit.y = y;
    bit.z = z;
    bit.vx = vx;
    bit.vy = vy;
    bit.vz = vz;
    bit.color = color;
    bit.size = bitSize;
    bit.fall = fall;
    bit.angle = Math.random() * 6;
    bit.spin = Math.random() * 10 - 5;
  }

  update(dt: number): void {
    this.copies.begin();
    const drag = 1 - Math.min(1, dt * 1.8);
    for (const bit of this.bits) {
      if (bit.life <= 0) continue;
      bit.life -= dt;
      if (bit.life <= 0) continue;
      bit.vy -= bit.fall * dt;
      bit.vx *= drag;
      bit.vz *= drag;
      bit.x += bit.vx * dt;
      bit.y = Math.max(0.15, bit.y + bit.vy * dt);
      bit.z += bit.vz * dt;
      bit.angle += bit.spin * dt;
      const age = 1 - bit.life / bit.time;
      this.copies.add(
        bit.x,
        bit.y,
        bit.z,
        bit.size * Math.min(1, age * 9 + 0.3) * (1 - age ** 3),
        bit.color,
        bit.angle,
      );
    }
    this.copies.end();
  }
}
