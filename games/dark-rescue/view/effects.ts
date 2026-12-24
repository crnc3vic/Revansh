import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  Points,
  PointsMaterial,
  Quaternion,
  RingGeometry,
  Vector3,
} from "three";
import type { Glow } from "./glow.ts";

interface Chip {
  life: number;
  time: number;
  at: Vector3;
  speed: Vector3;
  size: number;
}

/** Chips of salt, rings of sound, the rope and dust in the light. All of it is made once and reused. */
export class Effects {
  readonly group = new Group();
  private readonly chips: Chip[];
  private readonly chipMesh: InstancedMesh;
  private readonly rings: {
    mesh: Mesh<BufferGeometry, MeshBasicMaterial>;
    life: number;
    time: number;
    radius: number;
  }[];
  private readonly rope: Mesh<BufferGeometry, MeshBasicMaterial>;
  private ropeFor = 0;
  private readonly dust: Points<BufferGeometry, PointsMaterial>;
  private readonly matrix = new Matrix4();
  private readonly turn = new Quaternion();
  private readonly scale = new Vector3();
  private readonly color = new Color();
  private next = 0;

  constructor(glow: Glow, chips: number, dust: number) {
    this.chipMesh = new InstancedMesh(new OctahedronGeometry(0.075), new MeshBasicMaterial(), chips);
    this.chipMesh.frustumCulled = false;
    this.chips = Array.from({ length: chips }, () => ({
      life: 0,
      time: 1,
      at: new Vector3(),
      speed: new Vector3(),
      size: 0,
    }));
    this.matrix.makeScale(0, 0, 0);
    for (let i = 0; i < chips; i++) {
      this.chipMesh.setMatrixAt(i, this.matrix);
      this.chipMesh.setColorAt(i, this.color);
    }
    const ring = new RingGeometry(0.965, 1, 56).rotateX(-Math.PI / 2);
    this.rings = Array.from({ length: 10 }, () => {
      const mesh = new Mesh(
        ring,
        new MeshBasicMaterial({ transparent: true, blending: AdditiveBlending, depthWrite: false, depthTest: false }),
      );
      mesh.visible = false;
      mesh.renderOrder = 8;
      this.group.add(mesh);
      return { mesh, life: 0, time: 1, radius: 1 };
    });
    this.rope = new Mesh(
      new BoxGeometry(1, 0.06, 0.06).translate(0.5, 0, 0),
      new MeshBasicMaterial({ color: "#e8c890" }),
    );
    this.rope.visible = false;
    const places = new Float32Array(dust * 3);
    for (let i = 0; i < places.length; i += 3)
      places.set([(Math.random() - 0.5) * 27, 0.3 + Math.random() * 1.2, (Math.random() - 0.5) * 15], i);
    const cloud = new BufferGeometry();
    cloud.setAttribute("position", new BufferAttribute(places, 3).setUsage(DynamicDrawUsage));
    this.dust = new Points(
      cloud,
      glow.adapt(
        new PointsMaterial({ color: "#ffe2c0", size: 0.05, transparent: true, opacity: 0.55, depthWrite: false }),
      ),
    );
    this.dust.frustumCulled = false;
    this.group.add(this.chipMesh, this.rope, this.dust);
  }

  burst(x: number, z: number, colors: readonly string[], count: number, speed: number, time: number, high = 0.4): void {
    for (let n = 0; n < count; n++) {
      const i = this.next;
      this.next = (this.next + 1) % this.chips.length;
      const c = this.chips[i] as Chip;
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.9);
      c.time = c.life = time * (0.6 + Math.random() * 0.7);
      c.at.set(x, high, z);
      c.speed.set(Math.cos(a) * v, 1.2 + Math.random() * speed, Math.sin(a) * v);
      c.size = 0.6 + Math.random();
      this.chipMesh.setColorAt(i, this.color.set(colors[n % colors.length] as string));
    }
    if (this.chipMesh.instanceColor) this.chipMesh.instanceColor.needsUpdate = true;
  }

  /** Shows how far a sound carries. */
  ring(x: number, z: number, radius: number, color: string, time = 0.7): void {
    const free = this.rings.reduce((a, b) => (b.life < a.life ? b : a));
    free.life = free.time = time;
    free.radius = radius;
    free.mesh.position.set(x, 0.6, z);
    free.mesh.material.color.set(color);
  }

  throwRope(x: number, z: number, face: number, length: number): void {
    this.rope.position.set(x, 0.55, z);
    this.rope.rotation.y = -face;
    this.rope.scale.x = length;
    this.ropeFor = 0.4;
  }

  update(dt: number, time: number): void {
    this.chips.forEach((c, i) => {
      if (c.life <= 0) return;
      c.life -= dt;
      c.speed.y -= 8 * dt;
      c.speed.multiplyScalar(1 - Math.min(1, dt * 1.6));
      c.at.addScaledVector(c.speed, dt);
      if (c.at.y < 0.05) c.at.y = 0.05;
      const size = c.life <= 0 ? 0 : c.size * Math.sqrt(c.life / c.time);
      this.chipMesh.setMatrixAt(i, this.matrix.compose(c.at, this.turn, this.scale.setScalar(size)));
    });
    this.chipMesh.instanceMatrix.needsUpdate = true;
    for (const r of this.rings) {
      r.life -= dt;
      r.mesh.visible = r.life > 0;
      if (!r.mesh.visible) continue;
      const t = 1 - r.life / r.time;
      r.mesh.scale.setScalar(Math.max(0.01, r.radius * (1 - (1 - t) ** 2)));
      r.mesh.material.opacity = 0.55 * (1 - t);
    }
    this.ropeFor -= dt;
    this.rope.visible = this.ropeFor > 0;
    this.dust.position.set(Math.sin(time * 0.13) * 0.6, Math.sin(time * 0.21) * 0.15, Math.cos(time * 0.11) * 0.6);
  }
}
