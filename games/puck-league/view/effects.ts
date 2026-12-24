import { seatLook } from "@gamerr/kit";
import {
  AdditiveBlending,
  BoxGeometry,
  CircleGeometry,
  Color,
  Group,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from "three";
import type { Figure, State } from "../sim/index.ts";
import { RULES } from "../sim/rules.ts";
import { IVORY, softSpot } from "./paint.ts";

const FLAT = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
const NONE = new Matrix4().makeScale(0, 0, 0);

/** Many small copies of one mesh. Instances that are not placed stay hidden. */
class Swarm {
  readonly mesh: InstancedMesh;
  private readonly matrix = new Matrix4();
  private readonly at = new Vector3();
  private readonly size = new Vector3();
  private readonly paint = new Color();

  constructor(geometry: PlaneGeometry | CircleGeometry | BoxGeometry, material: Material, count: number) {
    this.mesh = new InstancedMesh(geometry, material, count);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < count; i++) {
      this.mesh.setMatrixAt(i, NONE);
      this.mesh.setColorAt(i, this.paint);
    }
  }

  put(i: number, x: number, y: number, z: number, size: number, turn: Quaternion = FLAT): void {
    this.mesh.setMatrixAt(i, this.matrix.compose(this.at.set(x, y, z), turn, this.size.setScalar(size)));
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  hide(i: number): void {
    this.mesh.setMatrixAt(i, NONE);
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  color(i: number, color: string): void {
    this.mesh.setColorAt(i, this.paint.set(color));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

/** Splinters and confetti. A fixed number, reused. */
export class Chips {
  private readonly swarm: Swarm;
  private readonly bits: {
    life: number;
    time: number;
    p: Vector3;
    v: Vector3;
    q: Quaternion;
    spin: Vector3;
    size: number;
  }[];
  private readonly twist = new Quaternion();
  private next = 0;

  constructor(count: number) {
    this.swarm = new Swarm(new BoxGeometry(1, 0.12, 0.45), new MeshLambertMaterial(), count);
    this.bits = Array.from({ length: count }, () => ({
      life: 0,
      time: 1,
      p: new Vector3(),
      v: new Vector3(),
      q: new Quaternion(),
      spin: new Vector3(),
      size: 1,
    }));
  }

  get mesh(): InstancedMesh {
    return this.swarm.mesh;
  }

  burst(x: number, z: number, colors: readonly string[], count: number, speed: number, time: number): void {
    for (let k = 0; k < count; k++) {
      const i = this.next;
      this.next = (i + 1) % this.bits.length;
      const bit = this.bits[i];
      if (!bit) return;
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random());
      bit.life = bit.time = time * (0.7 + Math.random() * 0.6);
      bit.p.set(x, 0.8, z);
      bit.v.set(Math.cos(a) * s, speed * (0.4 + Math.random() * 0.9), Math.sin(a) * s);
      bit.q.random();
      bit.spin.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(16);
      bit.size = 0.3 + Math.random() * 0.4;
      this.swarm.color(i, colors[k % colors.length] as string);
    }
  }

  update(dt: number): void {
    this.bits.forEach((bit, i) => {
      if (bit.life <= 0) return;
      bit.life -= dt;
      if (bit.life <= 0) {
        this.swarm.hide(i);
        return;
      }
      bit.v.y -= 26 * dt;
      bit.v.multiplyScalar(1 - Math.min(1, dt * 1.4));
      bit.p.addScaledVector(bit.v, dt);
      if (bit.p.y < 0.1) {
        bit.p.y = 0.1;
        bit.spin.multiplyScalar(0.8);
      }
      this.twist.set(bit.spin.x * dt * 0.5, bit.spin.y * dt * 0.5, bit.spin.z * dt * 0.5, 1).normalize();
      bit.q.multiply(this.twist);
      const left = bit.life / bit.time;
      this.swarm.put(i, bit.p.x, bit.p.y, bit.p.z, bit.size * Math.min(1, left * 3), bit.q);
    });
  }
}

const TRAIL = 16;
const RING = 20;
const AIM = 9;

/** What lies flat on the table: glow and trail of the puck, the hold ring, the aim line, simple shadows. */
export class Marks {
  readonly group = new Group();
  private readonly glow: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly trail: Swarm;
  private readonly dots: Swarm;
  private readonly shadows: Swarm | null;
  private readonly path: { x: number; z: number }[] = [];
  private tone = "";
  private dotTone = "";

  constructor(figures: number, simpleShadows: boolean) {
    const spot = softSpot();
    const flat = { transparent: true, depthWrite: false } as const;
    this.glow = new Mesh(
      new PlaneGeometry(5, 5),
      new MeshBasicMaterial({ ...flat, map: spot, color: "#ffdf9a", blending: AdditiveBlending, opacity: 0.6 }),
    );
    this.glow.quaternion.copy(FLAT);
    this.trail = new Swarm(new CircleGeometry(0.62, 18), new MeshBasicMaterial({ ...flat, opacity: 0.34 }), TRAIL);
    this.dots = new Swarm(new CircleGeometry(0.2, 12), new MeshBasicMaterial({ ...flat, opacity: 0.95 }), RING + AIM);
    this.shadows = simpleShadows
      ? new Swarm(
          new PlaneGeometry(4.2, 4.2),
          new MeshBasicMaterial({ ...flat, map: spot, color: "#000000" }),
          figures + 1,
        )
      : null;
    if (this.shadows) for (let i = 0; i <= figures; i++) this.shadows.color(i, "#ffffff");
    this.group.add(this.glow, this.trail.mesh, this.dots.mesh);
    if (this.shadows) this.group.add(this.shadows.mesh);
  }

  shadow(i: number, x: number, z: number, size: number): void {
    this.shadows?.put(i, x, 0.03, z, size);
  }

  puck(x: number, z: number, speed: number, color: string, dt: number): void {
    this.glow.position.set(x, 0.05, z);
    this.glow.material.opacity = 0.4 + Math.min(0.45, speed / 60);
    if (color !== this.tone) {
      this.tone = color;
      for (let i = 0; i < TRAIL; i++) this.trail.color(i, color);
    }
    // One point for each 60th of a second, so the trail is as long on a slow TV.
    const from = this.path[0] ?? { x, z };
    const points = Math.min(TRAIL, Math.max(1, Math.round(dt * 60)));
    for (let i = 1; i <= points; i++) {
      const t = i / points;
      this.path.unshift({ x: from.x + (x - from.x) * t, z: from.z + (z - from.z) * t });
    }
    this.path.length = Math.min(this.path.length, TRAIL);
    const strong = Math.min(1, Math.max(0, speed - 13) / 14);
    this.path.forEach((p, i) => {
      if (strong <= 0) this.trail.hide(i);
      else this.trail.put(i, p.x, 0.06 + (TRAIL - i) * 0.001, p.z, strong * (1 - i / TRAIL) ** 0.7);
    });
  }

  /** Ring of dots that runs out while a figure carries the puck, and its aim line while it winds up. */
  carrier(state: Readonly<State>, f: Readonly<Figure> | undefined, x: number, z: number): void {
    const color = !f ? IVORY : f.seat === null ? "#c9ced3" : seatLook(f.seat).color;
    if (color !== this.dotTone) {
      this.dotTone = color;
      for (let i = 0; i < RING + AIM; i++) this.dots.color(i, i < RING ? IVORY : color);
    }
    const left = f ? 1 - state.puck.held / RULES.holdSeconds : 0;
    for (let i = 0; i < RING; i++) {
      const a = (i / RING) * Math.PI * 2 - Math.PI / 2;
      if (i / RING < left) this.dots.put(i, x + Math.cos(a) * 1.75, 0.09, z + Math.sin(a) * 1.75, 0.75);
      else this.dots.hide(i);
    }
    const charge = f?.charge ?? null;
    for (let i = 0; i < AIM; i++) {
      if (f && charge !== null && i / AIM <= 0.2 + charge * 0.8) {
        const d = 3.2 + i * (0.85 + charge * 0.35);
        this.dots.put(RING + i, x + Math.cos(f.angle) * d, 0.1, z + Math.sin(f.angle) * d, 2.1 - i * 0.12);
      } else this.dots.hide(RING + i);
    }
  }
}
