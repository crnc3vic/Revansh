import {
  type BufferGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  type Material,
  Mesh,
  Shape,
  TorusGeometry,
} from "three";
import { guest } from "./crab.ts";
import { PAINT } from "./paint.ts";
import { box, merge, tint } from "./shapes.ts";

export const FERRY_Z = -12.1;
/** Out of the picture on the left. */
const START = -33;

/** The clock of the game: a white and blue island ferry with the families on deck. */
export class Ferry {
  readonly group = new Group();
  private readonly guests: Mesh[];
  private x = START;

  constructor(material: Material) {
    const hull = new Mesh(ship(), material);
    hull.castShadow = true;
    this.group.add(hull);
    this.guests = Array.from({ length: 6 }, (_, i) => {
      const m = new Mesh(guest(i), material);
      m.position.set(-3.2 + i * 0.95, 1.62, 1.05 - (i % 2) * 0.3);
      m.rotation.y = -Math.PI / 2;
      this.group.add(m);
      return m;
    });
    this.group.position.set(START, -1.1, FERRY_Z);
  }

  /** `way` is 0 when it leaves and 1 at the pier. */
  update(way: number, pier: number, aboard: number, time: number, dt: number, jump: boolean): void {
    const goal = START + (pier - START) * way;
    this.x = jump ? goal : this.x + (goal - this.x) * Math.min(1, dt * 2.2);
    this.group.position.set(this.x, -1.15 + Math.sin(time * 1.3) * 0.07, FERRY_Z);
    this.group.rotation.z = Math.sin(time * 1.1) * 0.012;
    this.group.rotation.x = Math.sin(time * 0.9 + 1) * 0.02;
    this.guests.forEach((g, i) => {
      g.visible = i < aboard;
      g.position.y = 1.62 + Math.max(0, Math.sin(time * 5 + i * 1.9)) * 0.16 * way;
    });
  }

  get stern(): number {
    return this.x - 4.4;
  }

  get funnel(): { x: number; y: number; z: number } {
    return { x: this.x + 2.2, y: 4.4, z: FERRY_Z - 0.5 };
  }

  dispose(): void {
    this.group.traverse((o) => {
      if (o instanceof Mesh) o.geometry.dispose();
    });
  }
}

function ship(): BufferGeometry {
  const shape = new Shape();
  shape.moveTo(-5, -1.5);
  shape.lineTo(3.4, -1.5);
  shape.quadraticCurveTo(5.4, -1.2, 6.2, 0);
  shape.quadraticCurveTo(5.4, 1.2, 3.4, 1.5);
  shape.lineTo(-5, 1.5);
  shape.closePath();
  const layer = (from: number, high: number, color: string, grow = 1) =>
    tint(
      new ExtrudeGeometry(shape, { depth: high, bevelEnabled: false, curveSegments: 6 })
        .rotateX(-Math.PI / 2)
        .scale(grow, 1, grow),
      color,
      0,
      from,
      0,
    );
  const list = [
    layer(-0.4, 0.7, "#9c3527", 0.97),
    layer(0.3, 0.9, "#1f5f8f"),
    layer(1.2, 0.22, PAINT.cream, 1.02),
    layer(1.42, 0.12, PAINT.wood, 0.95),
    box(3.4, 1.2, 2, PAINT.cream, 1.6, 2.1, -0.3),
    box(3.8, 0.14, 2.3, "#1f5f8f", 1.6, 2.77, -0.3),
    box(1.7, 0.9, 1.6, PAINT.cream, 2.6, 3.25, -0.4),
    box(2, 0.12, 1.9, "#1f5f8f", 2.6, 3.76, -0.4),
    box(0.06, 0.42, 1.3, "#27424f", 3.46, 3.34, -0.4),
    tint(new CylinderGeometry(0.36, 0.42, 1.1, 12), "#c8492e", 1.1, 3.35, -0.5),
    tint(new CylinderGeometry(0.38, 0.38, 0.22, 12), PAINT.cream, 1.1, 3.6, -0.5),
    tint(new CylinderGeometry(0.34, 0.34, 0.06, 12), PAINT.ink, 1.1, 3.92, -0.5),
  ];
  for (let i = 0; i < 4; i++) {
    list.push(box(0.5, 0.5, 0.05, "#27424f", 0.4 + i * 0.8, 2.2, 0.72));
    list.push(box(0.42, 0.4, 0.05, "#27424f", 2 + i * 0.42, 3.32, 0.42));
  }
  for (let i = 0; i < 11; i++) list.push(box(0.06, 0.6, 0.06, PAINT.cream, -4.8 + i * 0.86, 1.75, 1.46));
  list.push(box(8.8, 0.07, 0.07, PAINT.cream, -0.4, 2.05, 1.46), box(0.07, 0.07, 2.9, PAINT.cream, -4.8, 2.05, 0));
  for (const x of [-4.2, -1.6, 4.2])
    list.push(tint(new TorusGeometry(0.26, 0.09, 6, 14), x === 4.2 ? PAINT.cream : "#e2683c", x, 0.8, 1.5));
  return merge(list);
}
