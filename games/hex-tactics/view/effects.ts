import {
  Color,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  RingGeometry,
  SphereGeometry,
  Vector3,
} from "three";

interface Bit {
  life: number;
  time: number;
  at: Vector3;
  speed: Vector3;
  size: number;
}

/** Drops, petals and crumbs. A fixed number is reused, so nothing is created during play. */
export class Bits {
  readonly mesh: InstancedMesh;
  private readonly bits: Bit[];
  private next = 0;
  private readonly matrix = new Matrix4();
  private readonly turn = new Quaternion();
  private readonly scale = new Vector3();
  private readonly color = new Color();

  constructor(count: number) {
    this.mesh = new InstancedMesh(new IcosahedronGeometry(0.06, 0), new MeshBasicMaterial(), count);
    this.mesh.frustumCulled = false;
    this.bits = Array.from({ length: count }, () => ({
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

  burst(at: Vector3, colors: readonly string[], count: number, speed: number, time: number, size = 1): void {
    for (let n = 0; n < count; n++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      this.add(
        at,
        Math.cos(a) * v,
        speed * (0.4 + Math.random()),
        Math.sin(a) * v,
        colors[n % colors.length] as string,
        time,
        size,
      );
    }
  }

  add(at: Vector3, x: number, y: number, z: number, color: string, time: number, size: number): void {
    const i = this.next;
    this.next = (this.next + 1) % this.bits.length;
    const b = this.bits[i] as Bit;
    b.time = b.life = time * (0.6 + Math.random() * 0.7);
    b.at.copy(at);
    b.speed.set(x, y, z);
    b.size = size * (0.6 + Math.random() * 0.8);
    this.mesh.setColorAt(i, this.color.set(color));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt: number): void {
    this.bits.forEach((b, i) => {
      if (b.life <= 0) return;
      b.life -= dt;
      b.speed.y -= 6 * dt;
      b.at.addScaledVector(b.speed, dt);
      if (b.at.y < 0.32) b.at.y = 0.32;
      this.scale.setScalar(b.life <= 0 ? 0 : b.size * (b.life / b.time) ** 0.6);
      this.mesh.setMatrixAt(i, this.matrix.compose(b.at, this.turn, this.scale));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

interface Flight {
  mesh: Mesh;
  from: Vector3;
  to: Vector3;
  t: number;
  time: number;
}

/** Things that cross the lawn: nuts, jets of water and rings where something lands. */
export class Flights {
  readonly group = new Group();
  private readonly nuts: Flight[];
  private readonly jets: Flight[];
  private readonly rings: Flight[];
  private readonly way = new Vector3();
  private readonly up = new Vector3(0, 1, 0);

  constructor() {
    const make = (count: number, mesh: () => Mesh) =>
      Array.from({ length: count }, (): Flight => {
        const m = mesh();
        m.visible = false;
        this.group.add(m);
        return { mesh: m, from: new Vector3(), to: new Vector3(), t: 0, time: 0 };
      });
    const nut = new SphereGeometry(0.085, 9, 7);
    const shell = new MeshStandardMaterial({ color: "#a8702c", roughness: 0.4 });
    const pipe = new CylinderGeometry(0.1, 0.07, 1, 8, 1, true).translate(0, 0.5, 0);
    const water = new MeshBasicMaterial({ color: "#a9e6ff", transparent: true, opacity: 0.75, depthWrite: false });
    const ring = new RingGeometry(0.36, 0.44, 30).rotateX(-Math.PI / 2);
    this.nuts = make(10, () => new Mesh(nut, shell));
    this.jets = make(8, () => new Mesh(pipe, water));
    this.rings = make(12, () => new Mesh(ring, new MeshBasicMaterial({ transparent: true, depthWrite: false })));
  }

  /** Everything once, for `compile`. */
  show(on: boolean): void {
    for (const child of this.group.children) child.visible = on;
  }

  nut(from: Vector3, to: Vector3, time: number): void {
    this.start(this.nuts, from, to, time);
  }

  jet(from: Vector3, to: Vector3, time: number): void {
    this.start(this.jets, from, to, time);
  }

  ring(at: Vector3, color: string, time = 0.5): void {
    const f = this.start(this.rings, at, at, time);
    if (f) (f.mesh.material as MeshBasicMaterial).color.set(color);
  }

  private start(pool: Flight[], from: Vector3, to: Vector3, time: number): Flight | undefined {
    const f = pool.find((o) => !o.mesh.visible);
    if (!f) return undefined;
    f.from.copy(from);
    f.to.copy(to);
    f.t = 0;
    f.time = time;
    f.mesh.visible = true;
    f.mesh.position.copy(from);
    return f;
  }

  update(dt: number): void {
    for (const f of [...this.nuts, ...this.jets, ...this.rings]) {
      if (!f.mesh.visible) continue;
      f.t += dt / f.time;
      if (f.t >= 1) f.mesh.visible = false;
    }
    for (const { mesh, from, to, t } of this.nuts) {
      if (!mesh.visible) continue;
      mesh.position.lerpVectors(from, to, t);
      mesh.position.y += Math.sin(t * Math.PI) * 0.8;
    }
    for (const { mesh, from, to, t } of this.jets) {
      if (!mesh.visible) continue;
      this.way.subVectors(to, from);
      const far = this.way.length();
      mesh.quaternion.setFromUnitVectors(this.up, this.way.divideScalar(far));
      const reach = Math.min(1, t * 4);
      const fade = t > 0.8 ? (1 - t) * 5 : 1;
      mesh.scale.set(fade, Math.max(0.01, far * reach), fade);
    }
    for (const { mesh, t } of this.rings) {
      if (!mesh.visible) continue;
      mesh.scale.setScalar(0.5 + t * 1.4);
      (mesh.material as MeshBasicMaterial).opacity = 1 - t;
    }
  }
}
