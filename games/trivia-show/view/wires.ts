import { clamp } from "@gamerr/kit";
import { Color, IcosahedronGeometry, InstancedMesh, Matrix4, MeshBasicMaterial } from "three";
import type { Bulb } from "./bulb.ts";

const BEADS = 30;
const GOLD = new Color("#ffe08a");

export interface Wire {
  from: Bulb;
  to: Bulb;
  /** True when the call was right, so the charge runs back to the caller. */
  good: boolean;
}

/** A string of lights from each caller to the rival they point at. */
export class Wires {
  readonly mesh = new InstancedMesh(new IcosahedronGeometry(1, 1), new MeshBasicMaterial(), BEADS * 8);
  private readonly matrix = new Matrix4();
  private readonly tone = new Color();

  constructor() {
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    for (let i = 0; i < this.mesh.count; i++) this.mesh.setColorAt(i, GOLD);
    this.update([], 0);
  }

  /** `t` is the time in seconds since the wires were thrown. */
  update(wires: readonly Wire[], t: number): void {
    const reach = clamp(t / 0.45, 0, 1);
    const charge = (t - 0.7) / 0.9;
    for (let i = 0; i < 8; i++) {
      const wire = wires[i];
      for (let b = 0; b < BEADS; b++) {
        const at = i * BEADS + b;
        const s = b / (BEADS - 1);
        if (!wire || s > reach) {
          this.mesh.setMatrixAt(at, this.matrix.makeScale(0, 0, 0));
          continue;
        }
        const { from, to, good } = wire;
        const span = Math.abs(to.x - from.x);
        const high = 0.3 + Math.min(0.5, span * 0.07) + (i % 4) * 0.07;
        const side = Math.sign(to.x - from.x);
        const x0 = from.x + side * 0.35 * from.size;
        const x1 = to.x - side * (0.3 + (i % 3) * 0.12) * to.size;
        const y0 = from.y + 0.35 * from.size;
        const y1 = to.y + 0.55 * to.size;
        const x = x0 + (x1 - x0) * s;
        const y = y0 + (y1 - y0) * s + Math.sin(s * Math.PI) * high;
        const run = good ? 1 - charge : charge;
        const near = charge < 0 || charge > 1.15 ? 0 : Math.exp(-(((s - run) / 0.09) ** 2));
        const tip = s > 0.97 ? 1.9 : 1;
        const size = 0.045 * tip + near * 0.09;
        this.mesh.setMatrixAt(at, this.matrix.makeScale(size, size, size).setPosition(x, y, 1));
        this.tone.copy(from.color).lerp(GOLD, near);
        this.mesh.setColorAt(at, this.tone);
      }
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
