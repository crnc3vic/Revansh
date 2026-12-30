import {
  AdditiveBlending,
  Color,
  Group,
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  TetrahedronGeometry,
  type Texture,
} from "three";

interface Bit {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  size: number;
}

/** Pools of light on the paper, and small pieces that fly. */
export class Effects {
  readonly group = new Group();
  private readonly lights: InstancedMesh;
  private readonly bits: InstancedMesh;
  private readonly flying: Bit[];
  private next = 0;
  private used = 0;
  private readonly one = new Object3D();
  private readonly color = new Color();

  constructor(light: Texture, most: number) {
    const pool = new PlaneGeometry(2, 2);
    pool.rotateX(-Math.PI / 2);
    const additive = { map: light, transparent: true, depthWrite: false, blending: AdditiveBlending };
    this.lights = new InstancedMesh(pool, new MeshBasicMaterial(additive), 14);
    this.lights.renderOrder = 7;
    this.bits = new InstancedMesh(new TetrahedronGeometry(0.06), new MeshBasicMaterial(), most);
    for (const mesh of [this.lights, this.bits]) {
      mesh.frustumCulled = false;
      mesh.setColorAt(0, this.color);
      this.group.add(mesh);
    }
    this.flying = Array.from({ length: most }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, size: 0 }));
    // Every piece has its place, so a black one waits until it is needed.
    for (let i = 0; i < most; i++) this.bits.setColorAt(i, this.color);
  }

  /** Call for each light in every picture, before `update`. */
  light(x: number, z: number, radius: number, color: string, power: number): void {
    if (this.used >= 14 || power <= 0.01) return;
    this.one.position.set(x, 0.02, z);
    this.one.scale.set(radius, 1, radius);
    this.one.updateMatrix();
    this.lights.setMatrixAt(this.used, this.one.matrix);
    this.lights.setColorAt(this.used++, this.color.set(color).multiplyScalar(power));
  }

  burst(x: number, y: number, z: number, count: number, colors: readonly string[], power = 1): void {
    for (let n = 0; n < count; n++) {
      const i = this.next++ % this.flying.length;
      const bit = this.flying[i] as Bit;
      const a = Math.random() * Math.PI * 2;
      const out = (0.4 + Math.random() * 1.6) * power;
      Object.assign(bit, { x, y, z, vx: Math.cos(a) * out, vz: Math.sin(a) * out });
      bit.vy = (1.4 + Math.random() * 2.4) * power;
      bit.life = 0.5 + Math.random() * 0.6;
      bit.size = 0.6 + Math.random() * 0.9;
      this.bits.setColorAt(i, this.color.set(colors[n % colors.length] as string));
    }
    if (this.bits.instanceColor) this.bits.instanceColor.needsUpdate = true;
  }

  update(dt: number, time: number): void {
    this.lights.count = this.used;
    this.used = 0;
    this.lights.instanceMatrix.needsUpdate = true;
    if (this.lights.instanceColor) this.lights.instanceColor.needsUpdate = true;
    this.flying.forEach((bit, i) => {
      bit.life -= dt;
      const { one } = this;
      if (bit.life > 0) {
        bit.vy -= 9 * dt;
        bit.x += bit.vx * dt;
        bit.y = Math.max(0.03, bit.y + bit.vy * dt);
        bit.z += bit.vz * dt;
      }
      one.position.set(bit.x, bit.y, bit.z);
      one.rotation.set(time * 7 + i, i, time * 5);
      one.scale.setScalar(bit.life > 0 ? bit.size * Math.min(1, bit.life * 4) : 0);
      one.updateMatrix();
      this.bits.setMatrixAt(i, one.matrix);
      one.rotation.set(0, 0, 0);
    });
    this.bits.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    for (const mesh of [this.lights, this.bits]) {
      mesh.geometry.dispose();
      (mesh.material as MeshBasicMaterial).dispose();
      mesh.dispose();
    }
  }
}
