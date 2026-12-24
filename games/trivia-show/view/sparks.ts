import { AdditiveBlending, Color, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, type Texture } from "three";

interface Spark {
  life: number;
  time: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  grow: number;
  fall: number;
}

/** Sparks and smoke. A fixed number of soft dots, reused for ever. */
export class Sparks {
  readonly mesh: InstancedMesh;
  private readonly all: Spark[];
  private readonly tones: Color[];
  private readonly matrix = new Matrix4();
  private readonly tone = new Color();
  private next = 0;

  constructor(soft: Texture, count: number) {
    this.mesh = new InstancedMesh(
      new PlaneGeometry(1, 1),
      new MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, blending: AdditiveBlending }),
      count,
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.all = Array.from({ length: count }, () => ({
      life: 0,
      time: 1,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 0,
      grow: 0,
      fall: 0,
    }));
    this.tones = this.all.map(() => new Color());
    this.tone.set("#000");
    for (let i = 0; i < count; i++) {
      this.mesh.setMatrixAt(i, this.matrix.makeScale(0, 0, 0));
      this.mesh.setColorAt(i, this.tone);
    }
  }

  burst(x: number, y: number, color: Color, count: number, speed = 4): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random());
      this.add(
        x,
        y,
        Math.cos(a) * s,
        Math.sin(a) * s + 1.5,
        0.12 + Math.random() * 0.2,
        0,
        6,
        0.4 + Math.random() * 0.5,
        color,
      );
    }
  }

  smoke(x: number, y: number, color: Color): void {
    for (let i = 0; i < 7; i++) {
      const side = Math.random() - 0.5;
      this.add(
        x + side * 0.4,
        y,
        side * 0.5,
        0.5 + Math.random() * 0.7,
        0.4,
        0.9,
        -0.3,
        1.2 + Math.random() * 0.8,
        color,
      );
    }
  }

  private add(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    grow: number,
    fall: number,
    time: number,
    color: Color,
  ): void {
    const i = this.next;
    this.next = (i + 1) % this.all.length;
    Object.assign(this.all[i] as Spark, { x, y, vx, vy, size, grow, fall, time, life: time });
    this.tones[i]?.copy(color);
  }

  update(dt: number): void {
    this.all.forEach((s, i) => {
      if (s.life <= 0) return;
      s.life -= dt;
      s.vy -= s.fall * dt;
      s.vx *= 1 - Math.min(1, dt * 1.4);
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.size += s.grow * dt;
      const left = Math.max(0, s.life / s.time);
      const size = left === 0 ? 0 : s.size;
      this.mesh.setMatrixAt(i, this.matrix.makeScale(size, size, 1).setPosition(s.x, s.y, 1.1));
      this.mesh.setColorAt(i, this.tone.copy(this.tones[i] as Color).multiplyScalar(left));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
