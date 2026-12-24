import {
  BoxGeometry,
  type BufferGeometry,
  CircleGeometry,
  Color,
  Euler,
  InstancedMesh,
  type Material,
  Matrix4,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  Quaternion,
  RingGeometry,
  Shape,
  ShapeGeometry,
  Vector3,
} from "three";
import { CREAM } from "./palette.ts";

const NONE = new Matrix4().makeScale(0, 0, 0);
const matrix = new Matrix4();
const at = new Vector3();
const size = new Vector3();
const turn = new Quaternion();
const angles = new Euler();
const paint = new Color();

/** Many copies of one flat or solid shape. Copies that are not placed stay hidden. */
class Swarm {
  readonly mesh: InstancedMesh;

  constructor(geometry: BufferGeometry, material: Material, count: number) {
    this.mesh = new InstancedMesh(geometry, material, count);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < count; i++) {
      this.mesh.setMatrixAt(i, NONE);
      this.mesh.setColorAt(i, paint.set("#ffffff"));
    }
  }

  put(i: number, x: number, y: number, z: number, sx: number, sy: number, rz: number, rx = 0, ry = 0): void {
    turn.setFromEuler(angles.set(rx, ry, rz));
    this.mesh.setMatrixAt(i, matrix.compose(at.set(x, y, z), turn, size.set(sx, sy, sx)));
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  hide(i: number): void {
    this.mesh.setMatrixAt(i, NONE);
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  color(i: number, color: string): void {
    this.mesh.setColorAt(i, paint.set(color));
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
  spin: number;
  angle: number;
  size: number;
}

const bit = (): Bit => ({ life: 0, time: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, spin: 0, angle: 0, size: 1 });

/** Small brass weights and confetti that fall. */
export class Chips {
  private readonly swarm: Swarm;
  private readonly bits: Bit[];
  private next = 0;

  constructor(count: number) {
    this.swarm = new Swarm(new BoxGeometry(0.34, 0.34, 0.12), new MeshLambertMaterial(), count);
    this.bits = Array.from({ length: count }, bit);
  }

  get mesh(): InstancedMesh {
    return this.swarm.mesh;
  }

  burst(x: number, y: number, colors: readonly string[], count: number, speed: number, dx = 0, dy = 0): void {
    for (let k = 0; k < count; k++) {
      const i = this.next;
      this.next = (i + 1) % this.bits.length;
      const b = this.bits[i] as Bit;
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.25 + Math.random());
      b.life = b.time = 0.7 + Math.random() * 0.6;
      Object.assign(b, { x, y, z: Math.random() * 1.6, angle: a, spin: (Math.random() - 0.5) * 24 });
      b.vx = Math.cos(a) * s + dx * (0.4 + Math.random());
      b.vy = Math.sin(a) * s + 4 + dy * (0.4 + Math.random());
      b.size = 0.6 + Math.random() * 0.8;
      this.swarm.color(i, colors[k % colors.length] as string);
    }
  }

  update(dt: number, wind: number): void {
    this.bits.forEach((b, i) => {
      if (b.life <= 0) return;
      b.life -= dt;
      if (b.life <= 0) {
        this.swarm.hide(i);
        return;
      }
      b.vy -= 30 * dt;
      b.vx += wind * 7 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.angle += b.spin * dt;
      const s = b.size * Math.min(1, (b.life / b.time) * 3);
      this.swarm.put(i, b.x, b.y, b.z, s, s, b.angle, b.angle * 0.7);
    });
  }
}

/** Round clouds of dust and steam. They grow a little, then shrink away. */
export class Puffs {
  private readonly swarm: Swarm;
  private readonly bits: Bit[];
  private next = 0;

  constructor(count: number) {
    const material = new MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false });
    this.swarm = new Swarm(new CircleGeometry(0.5, 16), material, count);
    this.bits = Array.from({ length: count }, bit);
  }

  get mesh(): InstancedMesh {
    return this.swarm.mesh;
  }

  add(x: number, y: number, z: number, vx: number, vy: number, big: number, time: number, color = CREAM): void {
    const i = this.next;
    this.next = (i + 1) % this.bits.length;
    const b = this.bits[i] as Bit;
    Object.assign(b, { life: time, time, x, y, z, vx, vy, size: big });
    this.swarm.color(i, color);
  }

  update(dt: number, wind: number): void {
    this.bits.forEach((b, i) => {
      if (b.life <= 0) return;
      b.life -= dt;
      if (b.life <= 0) {
        this.swarm.hide(i);
        return;
      }
      b.vx += (wind * 3 - b.vx) * Math.min(1, dt * 1.6);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const t = 1 - b.life / b.time;
      const s = b.size * Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI) ** 0.6;
      this.swarm.put(i, b.x, b.y, b.z, s, s, 0);
    });
  }
}

/** Thin lines that fly with the wind, and rain in the storm. */
export class Streaks {
  private readonly swarm: Swarm;
  private readonly lines: { x: number; y: number; z: number; pace: number; length: number }[];
  private readonly count: number;

  constructor(count: number) {
    this.count = count;
    const material = new MeshBasicMaterial({ color: CREAM, transparent: true, opacity: 0.42, depthWrite: false });
    this.swarm = new Swarm(new PlaneGeometry(1, 1), material, count);
    this.lines = Array.from({ length: count }, () => ({
      x: (Math.random() - 0.5) * 56,
      y: Math.random() * 28 - 10,
      z: Math.random() * 7 - 5,
      pace: 0.7 + Math.random() * 0.6,
      length: 0.6 + Math.random() * 0.9,
    }));
  }

  get mesh(): InstancedMesh {
    return this.swarm.mesh;
  }

  update(dt: number, wind: number, up: number, rain: boolean): void {
    const force = Math.min(3, Math.hypot(wind, up));
    // A breeze shows fewer lines than a gale, and no wind none.
    const shown = rain ? this.count : Math.min(this.count * 0.45, this.count * 0.17 * Math.max(0, force - 0.25));
    const vx = rain ? wind * 9 : wind * 17;
    const vy = rain ? -34 : up * 15;
    const speed = Math.hypot(vx, vy) || 1;
    const angle = Math.atan2(vy, vx);
    this.lines.forEach((l, i) => {
      if (i >= shown) {
        this.swarm.hide(i);
        return;
      }
      l.x += vx * l.pace * dt;
      l.y += vy * l.pace * dt;
      if (l.x > 28) l.x -= 56;
      if (l.x < -28) l.x += 56;
      if (l.y > 18) l.y -= 28;
      if (l.y < -10) l.y += 28;
      const length = l.length * (rain ? 1.5 : 1 + speed * 0.11);
      this.swarm.put(i, l.x, l.y, l.z, length, rain ? 0.05 : 0.075, angle);
    });
  }
}

/** The sweep of a swat: a crescent in the colour of its player. */
export class Sweeps {
  private readonly swarm: Swarm;

  constructor(count: number) {
    const shape = new Shape();
    shape.absarc(0, 0, 2.75, -1.05, 1.05, false);
    shape.absarc(-0.75, 0, 2.55, 0.92, -0.92, true);
    const material = new MeshBasicMaterial({ transparent: true, opacity: 0.8, depthWrite: false });
    this.swarm = new Swarm(new ShapeGeometry(shape, 14), material, count);
  }

  get mesh(): InstancedMesh {
    return this.swarm.mesh;
  }

  color(i: number, color: string): void {
    this.swarm.color(i, color);
  }

  /** `t` runs from 0 to 1. */
  show(i: number, x: number, y: number, angle: number, t: number, face: number, power: number): void {
    if (t <= 0 || t >= 1) {
      this.swarm.hide(i);
      return;
    }
    const s = (0.75 + t * 0.35) * power;
    this.swarm.put(i, x, y, 0.9, s, s * (1 - t * 0.55), angle + face * (0.5 - t) * 0.9);
  }
}

/** Stars where a swat lands, and rings where someone leaves. */
export class Flashes {
  private readonly stars: Swarm;
  private readonly rings: Swarm;
  private readonly live: {
    kind: 0 | 1;
    x: number;
    y: number;
    t: number;
    time: number;
    big: number;
    angle: number;
    color: string;
  }[] = [];
  private readonly count: number;

  constructor(count: number) {
    this.count = count;
    const star = new Shape();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = i % 2 ? 0.42 : i % 4 ? 0.8 : 1.15;
      if (i === 0) star.moveTo(r, 0);
      else star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const material = () => new MeshBasicMaterial({ transparent: true, opacity: 0.95, depthWrite: false });
    this.stars = new Swarm(new ShapeGeometry(star), material(), count);
    this.rings = new Swarm(new RingGeometry(0.86, 1, 40), material(), count);
  }

  get meshes(): InstancedMesh[] {
    return [this.stars.mesh, this.rings.mesh];
  }

  add(kind: 0 | 1, x: number, y: number, big: number, time: number, color: string): void {
    if (this.live.length >= this.count) this.live.shift();
    this.live.push({ kind, x, y, t: 0, time, big, angle: Math.random() * 3, color });
  }

  update(dt: number): void {
    const used = [0, 0];
    for (const f of this.live) f.t += dt / f.time;
    while (this.live[0] && this.live[0].t >= 1) this.live.shift();
    for (let i = this.live.length - 1; i >= 0; i--) {
      const f = this.live[i];
      if (!f || f.t >= 1) continue;
      const swarm = f.kind === 0 ? this.stars : this.rings;
      const n = used[f.kind] as number;
      used[f.kind] = n + 1;
      const s = f.kind === 0 ? f.big * (1 - f.t) ** 0.7 * (0.7 + f.t) : f.big * f.t ** 0.45;
      swarm.color(n, f.color);
      swarm.put(n, f.x, f.y, f.kind === 0 ? 1.6 : 1.2, s, s, f.angle);
    }
    for (let n = used[0] as number; n < this.count; n++) this.stars.hide(n);
    for (let n = used[1] as number; n < this.count; n++) this.rings.hide(n);
  }
}
