import { angleTo, damp, seatLook, shapePoints } from "@gamerr/kit";
import { clay, tint } from "@gamerr/kit/clay";
import {
  BoxGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  type Mesh,
  Shape,
  SphereGeometry,
  TorusGeometry,
} from "three";
import type { Player } from "../sim/index.ts";
import { RULES } from "../sim/rules.ts";

const INK = "#2a1a14";
const GOLD = "#e8a93c";

export function outline(seat: number, size: number): Shape {
  const shape = new Shape();
  shapePoints(seatLook(seat).shape).forEach(([x, y], i) => {
    if (i === 0) shape.moveTo(x * size, y * size);
    else shape.lineTo(x * size, y * size);
  });
  return shape;
}

/** A key whose head is the shape of its owner. It stands upright and looks to the front. */
export function keyMesh(seat: number): Mesh {
  const flat = (size: number, depth: number) =>
    new ExtrudeGeometry(outline(seat, size), { depth, bevelEnabled: false, curveSegments: 6 });
  return clay(
    tint(flat(0.17, 0.05), INK, 0, 0.16, -0.025),
    tint(flat(0.135, 0.075), seatLook(seat).color, 0, 0.16, -0.0375),
    tint(new CylinderGeometry(0.032, 0.032, 0.36, 8), GOLD, 0, -0.16, 0),
    tint(new BoxGeometry(0.12, 0.05, 0.05), GOLD, 0.06, -0.31, 0),
    tint(new BoxGeometry(0.09, 0.05, 0.05), GOLD, 0.05, -0.21, 0),
  );
}

/** Somebody in a hooded cloak, with a lantern in one hand and a rolled map on the back. Looks to +z. */
export class Traveller {
  readonly group = new Group();
  readonly body: Mesh;
  readonly key: Mesh;
  readonly feet: [Mesh, Mesh];
  /** Where the light of the lantern is, and how bright. */
  glow = 1;
  private turn = 0;
  private stride = 0;
  private lean = 0;
  private pop = 1;
  private keyPop = 0;
  private leaving = 0;
  private wasFallen = false;

  constructor(seat: number) {
    const { color } = seatLook(seat);
    const dark = `#${new Color(color).multiplyScalar(0.55).getHexString()}`;
    const roll = new CylinderGeometry(0.052, 0.052, 0.36, 9);
    roll.rotateZ(1.15);
    const tip = new ConeGeometry(0.1, 0.2, 10);
    tip.rotateX(-1.1);
    const arm = new CylinderGeometry(0.035, 0.045, 0.24, 7);
    arm.rotateZ(1.0);
    const hem = new TorusGeometry(0.255, 0.028, 6, 20);
    hem.rotateX(Math.PI / 2);
    const scarf = new TorusGeometry(0.125, 0.04, 6, 16);
    scarf.rotateX(Math.PI / 2 + 0.12);
    const ring = new TorusGeometry(0.035, 0.01, 5, 10);
    this.body = clay(
      tint(new CylinderGeometry(0.12, 0.265, 0.42, 18), color, 0, 0.28, 0),
      tint(hem, dark, 0, 0.09, 0),
      tint(scarf, GOLD, 0, 0.48, 0.01),
      tint(new SphereGeometry(0.2, 20, 14), color, 0, 0.63, -0.02),
      tint(tip, color, 0, 0.7, -0.2),
      tint(new SphereGeometry(0.155, 18, 12), "#ffe3c2", 0, 0.635, 0.062),
      tint(new SphereGeometry(0.03, 8, 6), INK, -0.06, 0.665, 0.2),
      tint(new SphereGeometry(0.03, 8, 6), INK, 0.06, 0.665, 0.2),
      tint(new SphereGeometry(0.024, 6, 5), "#f0936b", 0, 0.625, 0.222),
      tint(roll, "#f3e3c3", 0, 0.38, -0.2),
      tint(arm, color, 0.22, 0.4, 0.07),
      tint(ring, INK, 0.33, 0.35, 0.09),
      tint(new CylinderGeometry(0.06, 0.05, 0.035, 8), INK, 0.33, 0.32, 0.09),
      tint(new CylinderGeometry(0.048, 0.048, 0.11, 8), "#fff0a8", 0.33, 0.25, 0.09),
      tint(new CylinderGeometry(0.055, 0.06, 0.03, 8), INK, 0.33, 0.185, 0.09),
    );
    const foot = () => {
      const shoe = new SphereGeometry(0.075, 10, 7);
      shoe.scale(0.9, 0.7, 1.35);
      return clay(tint(shoe, INK, 0, 0.05, 0.02));
    };
    this.feet = [foot(), foot()];
    this.key = keyMesh(seat);
    this.key.visible = false;
    this.group.add(this.body, ...this.feet, this.key);
  }

  /** Back to life at the start of a maze. */
  reset(): void {
    this.leaving = this.keyPop = 0;
    this.pop = 0;
    this.wasFallen = false;
    this.group.visible = true;
  }

  /** Dances after the way out of the last maze. */
  celebrate(x: number, z: number, dt: number, time: number): void {
    const { group } = this;
    this.pop = Math.min(1, this.leaving > 0 ? 0 : this.pop + dt / 0.4);
    this.leaving = 0;
    this.glow = this.pop;
    const beat = Math.abs(Math.sin(time * 6 + x));
    group.visible = true;
    group.position.set(x, beat * 0.4, z);
    group.rotation.set(0, Math.sin(time * 3 + x) * 0.5, 0);
    const size = this.pop * (1.5 + Math.sin(this.pop * Math.PI) * 0.3);
    const flat = 1 - (1 - beat) ** 3 * 0.16;
    group.scale.set(size / Math.sqrt(flat), size * flat, size / Math.sqrt(flat));
    this.body.rotation.set(0, 0, Math.sin(time * 6 + x) * 0.08);
    this.key.visible = false;
  }

  update(p: Readonly<Player>, dt: number, ahead: number, time: number, sad: boolean): void {
    const { group, body, feet, key } = this;
    if (this.wasFallen && p.fallen === 0) this.pop = 0;
    this.wasFallen = p.fallen > 0;
    this.pop = Math.min(1, this.pop + dt / 0.4);
    if (p.through) this.leaving = Math.min(1, this.leaving + dt / 0.9);
    const speed = Math.hypot(p.vx, p.vy);
    const fast = Math.min(1, speed / RULES.speed);
    if (speed > 0.35) this.turn += angleTo(this.turn, Math.atan2(p.vx, p.vy)) * damp(16, dt);
    else if (p.brought || sad) this.turn += angleTo(this.turn, 0) * damp(6, dt);
    if (p.through) this.turn += angleTo(this.turn, Math.PI) * damp(14, dt);
    this.lean += (fast - this.lean) * damp(12, dt);
    this.stride += speed * dt * 7.5 + (p.through ? dt * 18 : 0);

    const step = Math.sin(this.stride);
    const move = p.through ? 1 : this.lean;
    const idle = Math.sin(time * 2.4 + p.seat * 1.3);
    group.position.set(p.x + p.vx * ahead, 0, p.y + p.vy * ahead - this.leaving ** 1.3 * 1.15);
    group.rotation.set(0, this.turn, 0);

    // A back-ease: a little too large, and then right.
    const k = this.pop - 1;
    let size = 1 + 2.7 * k ** 3 + 1.7 * k ** 2;
    if (p.fallen > 0) {
      const gone = (RULES.climb - p.fallen) / 0.55;
      size = Math.max(0.001, 1 - gone ** 1.6);
      group.rotation.y += gone * 9;
      group.position.y = -gone * 0.35;
    }
    if (this.leaving > 0) size *= Math.max(0.001, 1 - Math.max(0, this.leaving - 0.6) / 0.4);
    group.visible = size > 0.01 && this.leaving < 1;
    this.glow = group.visible ? Math.min(1, size) : 0;
    if (p.fallen === 0) group.position.y = Math.abs(step) * 0.055 * move;
    const squash = 1 + step * step * 0.05 * move + idle * 0.018 * (1 - move);
    group.scale.set(size / Math.sqrt(squash), size * squash, size / Math.sqrt(squash));
    body.rotation.set(sad ? 0.3 : move * 0.2, 0, step * 0.09 * move);
    feet.forEach((foot, i) => {
      const side = i === 0 ? -1 : 1;
      foot.position.set(side * 0.1, Math.max(0, step * side) * 0.09 * move, Math.cos(this.stride) * side * 0.13 * move);
    });

    this.keyPop = p.hasKey && !p.brought ? Math.min(1, this.keyPop + dt / 0.9) : 0;
    key.visible = this.keyPop > 0;
    if (!key.visible) return;
    // The key first shows itself large above the head, and then travels at the shoulder.
    const show = Math.sin(Math.min(1, this.keyPop) * Math.PI);
    key.position.set(-0.3, 0.55 + show * 0.65 + idle * 0.02, -0.02);
    key.rotation.set(-0.75, -this.turn + show * 7, 0.25 * (1 - show));
    key.scale.setScalar(0.9 + show * 0.9);
  }
}

/** The way out: two posts, a beam and a door in two halves. It looks to +z. */
export class Gate {
  readonly group = new Group();
  private readonly halves: [Group, Group];
  private wide = 0;

  constructor() {
    const wood = "#7a4524";
    const frame = clay(
      tint(new BoxGeometry(0.15, 1.02, 0.2), "#5a4a42", -0.53, 0.51, 0),
      tint(new BoxGeometry(0.15, 1.02, 0.2), "#5a4a42", 0.53, 0.51, 0),
      tint(new BoxGeometry(1.36, 0.17, 0.26), "#6b5a50", 0, 1.08, 0),
      tint(new BoxGeometry(0.24, 0.24, 0.3), "#d9803a", 0, 1.1, 0),
      tint(new BoxGeometry(0.24, 0.12, 0.3), "#4a3c36", -0.53, 0.06, 0),
      tint(new BoxGeometry(0.24, 0.12, 0.3), "#4a3c36", 0.53, 0.06, 0),
    );
    const half = (side: number) => {
      const hinge = new Group();
      hinge.position.set(side * 0.455, 0, 0);
      hinge.add(
        clay(
          tint(new BoxGeometry(0.44, 0.92, 0.07), wood, -side * 0.225, 0.46, 0),
          tint(new BoxGeometry(0.012, 0.92, 0.075), "#4a2814", -side * 0.15, 0.46, 0.001),
          tint(new BoxGeometry(0.012, 0.92, 0.075), "#4a2814", -side * 0.3, 0.46, 0.001),
          tint(new BoxGeometry(0.44, 0.07, 0.09), "#2f2622", -side * 0.225, 0.2, 0),
          tint(new BoxGeometry(0.44, 0.07, 0.09), "#2f2622", -side * 0.225, 0.78, 0),
          tint(new SphereGeometry(0.045, 8, 6), GOLD, -side * 0.39, 0.5, 0.06),
        ),
      );
      return hinge;
    };
    this.halves = [half(-1), half(1)];
    this.group.add(frame, ...this.halves);
  }

  update(open: boolean, dt: number): void {
    this.wide += ((open ? 1 : 0) - this.wide) * damp(open ? 5 : 20, dt);
    this.halves[0].rotation.y = this.wide * 1.95;
    this.halves[1].rotation.y = -this.wide * 1.95;
  }

  /** 0 when shut, 1 when wide open. */
  get openness(): number {
    return this.wide;
  }
}
