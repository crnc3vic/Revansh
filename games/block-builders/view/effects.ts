import {
  AdditiveBlending,
  BoxGeometry,
  type BufferGeometry,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  type Material,
  Matrix4,
  MeshBasicMaterial,
  MeshLambertMaterial,
  NormalBlending,
  PlaneGeometry,
  Quaternion,
  type Texture,
  Vector3,
} from "three";
import { softSpot } from "./paint.ts";
import { band } from "./shapes.ts";

const NONE = new Matrix4().makeScale(0, 0, 0);

interface Bit {
  life: number;
  time: number;
  p: Vector3;
  v: Vector3;
  q: Quaternion;
  spin: Vector3;
  size: number;
  fall: number;
  drag: number;
  floor: number;
}

/** A fixed number of small copies that are reused, so that nothing is created during play. */
export class Swarm {
  readonly mesh: InstancedMesh;
  private readonly bits: Bit[];
  private readonly faces: Quaternion | null;
  private next = 0;
  private readonly matrix = new Matrix4();
  private readonly scale = new Vector3();
  private readonly twist = new Quaternion();
  private readonly color = new Color();
  private readonly shrink: boolean;

  /** With `faces` every copy looks at the camera. */
  constructor(geometry: BufferGeometry, material: Material, count: number, faces: Quaternion | null, shrink = true) {
    this.mesh = new InstancedMesh(geometry, material, count);
    this.mesh.frustumCulled = false;
    this.faces = faces;
    this.shrink = shrink;
    this.bits = Array.from({ length: count }, () => ({
      life: 0,
      time: 1,
      p: new Vector3(),
      v: new Vector3(),
      q: new Quaternion(),
      spin: new Vector3(),
      size: 1,
      fall: 0,
      drag: 1,
      floor: 0,
    }));
    for (let i = 0; i < count; i++) {
      this.mesh.setMatrixAt(i, NONE);
      this.mesh.setColorAt(i, this.color);
    }
  }

  add(
    at: { x: number; y: number; z: number },
    speed: readonly [number, number, number],
    look: { color: string; size: number; time: number; fall?: number; drag?: number; floor?: number },
  ): void {
    const i = this.next;
    this.next = (i + 1) % this.bits.length;
    const b = this.bits[i]!;
    b.life = b.time = look.time;
    b.p.set(at.x, at.y, at.z);
    b.v.set(...speed);
    b.size = look.size;
    b.fall = look.fall ?? 0;
    b.drag = look.drag ?? 1;
    b.floor = look.floor ?? 0.1;
    b.q.random();
    b.spin.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(14);
    this.mesh.setColorAt(i, this.color.set(look.color));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  burst(x: number, y: number, z: number, colors: readonly string[], count: number, speed: number, size = 0.24): void {
    for (let k = 0; k < count; k++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random());
      this.add({ x, y, z }, [Math.cos(a) * s, speed * (0.5 + Math.random()), Math.sin(a) * s], {
        color: colors[k % colors.length] as string,
        size: size * (0.6 + Math.random() * 0.8),
        time: 0.5 + Math.random() * 0.5,
        fall: 20,
      });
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
      b.v.y -= b.fall * dt;
      b.v.multiplyScalar(1 - Math.min(1, dt * b.drag));
      b.p.addScaledVector(b.v, dt);
      if (b.p.y < b.floor) {
        b.p.y = b.floor;
        b.v.multiplyScalar(0.7);
      }
      const age = 1 - b.life / b.time;
      const size = b.size * (this.shrink ? Math.min(1, age * 9) * (1 - age ** 3) : Math.sin(age * Math.PI));
      if (!this.faces) {
        this.twist.set(b.spin.x * dt * 0.5, b.spin.y * dt * 0.5, b.spin.z * dt * 0.5, 1).normalize();
        b.q.multiply(this.twist);
      }
      this.mesh.setMatrixAt(i, this.matrix.compose(b.p, this.faces ?? b.q, this.scale.setScalar(size)));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** Chips, puffs, flames, rain and marks on the ground. */
export class Effects {
  readonly group = new Group();
  readonly chips: Swarm;
  readonly puffs: Swarm;
  readonly flames: Swarm;
  readonly streaks: Swarm;
  private readonly rain: InstancedMesh | null;
  private readonly drops: { x: number; y: number; z: number }[] = [];
  private readonly shadows: InstancedMesh;
  private readonly rings: InstancedMesh;
  private readonly wet: InstancedMesh;
  private readonly spot: Texture;
  private readonly pool = softSpot(0.8);
  private readonly matrix = new Matrix4();
  private readonly at = new Vector3();
  private readonly size = new Vector3();
  private readonly color = new Color();
  private readonly tilt = new Quaternion();
  private used = { shadows: 0, rings: 0, wet: 0 };
  private wetness = 0;

  constructor(facing: Quaternion, low: boolean) {
    this.spot = softSpot();
    const plane = new PlaneGeometry(1, 1);
    this.chips = new Swarm(new BoxGeometry(1, 0.7, 0.45), new MeshLambertMaterial(), low ? 80 : 200, null);
    const soft = (opacity: number, bright: boolean, map = this.spot) =>
      new MeshBasicMaterial({
        map,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: bright ? AdditiveBlending : NormalBlending,
      });
    this.puffs = new Swarm(plane.clone(), soft(0.5, false), low ? 40 : 110, facing, false);
    this.flames = new Swarm(plane.clone(), soft(0.9, true), low ? 40 : 90, facing);
    this.streaks = new Swarm(
      new BoxGeometry(0.05, 0.05, 3.4),
      new MeshBasicMaterial({ transparent: true, opacity: 0.45 }),
      50,
      new Quaternion(),
      false,
    );
    this.shadows = this.marks(plane.clone().rotateX(-Math.PI / 2), soft(0.42, false), 60, "#241a18", 2);
    this.wet = this.marks(
      plane.clone().rotateX(-Math.PI / 2),
      new MeshLambertMaterial({ map: this.pool, transparent: true, opacity: 0.5, depthWrite: false }),
      12,
      "#3a8ba6",
      1,
    );
    this.rings = this.marks(
      band(1, 0.84).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ transparent: true, opacity: 0.95, depthWrite: false, side: DoubleSide }),
      20,
      "#ffffff",
      3,
    );
    this.rain = low
      ? null
      : new InstancedMesh(
          new BoxGeometry(0.035, 0.9, 0.035),
          new MeshBasicMaterial({ color: "#cfe3ea", transparent: true, opacity: 0.4, depthWrite: false }),
          260,
        );
    if (this.rain) {
      this.rain.frustumCulled = false;
      this.rain.count = 0;
      for (let i = 0; i < 260; i++)
        this.drops.push({ x: Math.random() * 54 - 27, y: Math.random() * 16, z: Math.random() * 30 - 16 });
      this.group.add(this.rain);
    }
    this.group.add(this.chips.mesh, this.puffs.mesh, this.flames.mesh, this.streaks.mesh);
    this.tilt.setFromAxisAngle(new Vector3(0, 0, 1), 0.16);
    plane.dispose();
  }

  private marks(g: BufferGeometry, m: Material, count: number, color: string, order: number): InstancedMesh {
    const mesh = new InstancedMesh(g, m, count);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    for (let i = 0; i < count; i++) mesh.setColorAt(i, this.color.set(color));
    mesh.count = 0;
    this.group.add(mesh);
    return mesh;
  }

  private place(mesh: InstancedMesh, i: number, x: number, y: number, z: number, sx: number, sz: number): void {
    this.matrix.makeScale(sx, 1, sz).setPosition(x, y, z);
    mesh.setMatrixAt(i, this.matrix);
  }

  begin(): void {
    this.used.shadows = this.used.rings = this.used.wet = 0;
  }

  shadow(x: number, z: number, size: number): void {
    if (this.used.shadows < 60) this.place(this.shadows, this.used.shadows++, x, 0.03, z, size, size * 0.85);
  }

  ring(x: number, z: number, size: number, color: string): void {
    if (this.used.rings >= 20) return;
    const i = this.used.rings++;
    this.rings.setColorAt(i, this.color.set(color));
    if (this.rings.instanceColor) this.rings.instanceColor.needsUpdate = true;
    this.place(this.rings, i, x, 0.06, z, size, size);
  }

  puddle(x: number, z: number, size: number): void {
    // Three spots make an uneven edge.
    for (let i = 0; i < 3 && this.used.wet < 12; i++) {
      const a = i * 2.1 + x;
      const off = size * 0.24;
      const wide = size * (1.75 - i * 0.18);
      this.place(this.wet, this.used.wet++, x + Math.cos(a) * off, 0.02 + i * 0.004, z + Math.sin(a) * off, wide, wide);
    }
  }

  end(dt: number, raining: boolean): void {
    this.shadows.count = this.used.shadows;
    this.rings.count = this.used.rings;
    this.wet.count = this.used.wet;
    for (const m of [this.shadows, this.rings, this.wet]) m.instanceMatrix.needsUpdate = true;
    for (const s of [this.chips, this.puffs, this.flames, this.streaks]) s.update(dt);
    if (!this.rain) return;
    this.wetness += ((raining ? 1 : 0) - this.wetness) * Math.min(1, dt);
    this.rain.count = Math.round(this.wetness * this.drops.length);
    if (this.rain.count === 0) return;
    this.drops.forEach((d, i) => {
      d.y -= dt * 30;
      d.x -= dt * 5;
      if (d.y < 0) {
        d.y += 16;
        d.x = Math.random() * 54 - 24;
      }
      this.rain!.setMatrixAt(i, this.matrix.compose(this.at.set(d.x, d.y, d.z), this.tilt, this.size.setScalar(1)));
    });
    this.rain.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.spot.dispose();
    this.pool.dispose();
  }
}
