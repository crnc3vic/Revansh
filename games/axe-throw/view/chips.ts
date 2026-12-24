import { Color, InstancedMesh, Matrix4, MeshLambertMaterial, Quaternion, TetrahedronGeometry, Vector3 } from "three";

interface Chip {
  life: number;
  time: number;
  size: number;
  at: Vector3;
  speed: Vector3;
  turn: Quaternion;
}

const GRAVITY = 13;

/** Wood chips and sparks. A fixed number, reused, so nothing is created during play. */
export class Chips {
  readonly mesh: InstancedMesh;
  private readonly chips: Chip[];
  private next = 0;
  private readonly matrix = new Matrix4();
  private readonly scale = new Vector3();
  private readonly color = new Color();
  private readonly spin = new Quaternion().setFromAxisAngle(new Vector3(0.6, 0.8, 0), 0.16);

  constructor(count: number) {
    this.mesh = new InstancedMesh(new TetrahedronGeometry(1).scale(1, 0.35, 0.7), new MeshLambertMaterial(), count);
    this.mesh.frustumCulled = false;
    this.chips = Array.from({ length: count }, () => ({
      life: 0,
      time: 1,
      size: 1,
      at: new Vector3(),
      speed: new Vector3(),
      turn: new Quaternion(),
    }));
    this.matrix.makeScale(0, 0, 0);
    for (let i = 0; i < count; i++) {
      this.mesh.setMatrixAt(i, this.matrix);
      this.mesh.setColorAt(i, this.color);
    }
  }

  burst(x: number, y: number, z: number, count: number, force: number, colors: readonly string[]): void {
    for (let n = 0; n < count; n++) {
      const i = this.next;
      this.next = (i + 1) % this.chips.length;
      const chip = this.chips[i] as Chip;
      const a = Math.random() * Math.PI * 2;
      const s = force * (0.3 + Math.random());
      chip.life = chip.time = 0.5 + Math.random() * 0.5;
      chip.size = 0.06 + Math.random() * 0.1;
      chip.at.set(x, y, z);
      chip.speed.set(Math.cos(a) * s, Math.sin(a) * s + force * 0.5, (0.4 + Math.random()) * force);
      chip.turn.random();
      this.mesh.setColorAt(i, this.color.set(colors[n % colors.length] as string));
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt: number): void {
    this.chips.forEach((chip, i) => {
      if (chip.life <= 0) return;
      chip.life -= dt;
      chip.speed.y -= GRAVITY * dt;
      chip.at.addScaledVector(chip.speed, dt);
      chip.turn.multiply(this.spin);
      const left = Math.max(0, chip.life / chip.time);
      this.matrix.compose(chip.at, chip.turn, this.scale.setScalar(chip.size * Math.min(1, left * 3)));
      this.mesh.setMatrixAt(i, this.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
