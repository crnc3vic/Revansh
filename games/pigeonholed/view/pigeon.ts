import { merge, tint } from "@gamerr/kit/clay";
import {
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three";

const ball = (r: number, w = 14, h = 10) => new SphereGeometry(r, w, h);

/** Seconds of one flight. */
export const FLIGHT = 0.85;

/** What all pigeons share. Freed once, with the view. */
export class Loft {
  readonly body = merge([
    tint(ball(0.22, 18, 12).scale(0.84, 0.86, 1.25), "#8d99a6", 0, 0.27, 0),
    tint(ball(0.17).scale(0.86, 1, 0.9), "#5f7f86", 0, 0.38, 0.17),
    tint(new ConeGeometry(0.13, 0.36, 8).scale(1.1, 1, 0.4).rotateX(-1.85), "#5c6773", 0, 0.24, -0.33),
    ...[-0.08, 0.08].map((x) => tint(new CylinderGeometry(0.02, 0.02, 0.12, 6), "#d9644f", x, 0.06, 0.02)),
    ...[-0.08, 0.08].map((x) => tint(ball(0.05, 8, 6).scale(0.9, 0.3, 1.4), "#d9644f", x, 0.015, 0.06)),
  ]);
  readonly head = merge([
    tint(ball(0.125), "#7b8794", 0, 0.1, 0.02),
    tint(new TorusGeometry(0.1, 0.045, 8, 16).rotateX(Math.PI / 2), "#7a5aa0", 0, 0, 0),
    tint(new ConeGeometry(0.04, 0.13, 8).rotateX(Math.PI / 2), "#3a3f47", 0, 0.08, 0.18),
    ...[-0.085, 0.085].map((x) => tint(ball(0.042, 8, 6), "#ff9b3d", x, 0.13, 0.075)),
    ...[-0.1, 0.1].map((x) => tint(ball(0.022, 6, 4), "#1d232a", x, 0.135, 0.1)),
  ]);
  /** It hangs from the shoulder, drawn for both sides. */
  readonly wing = merge([
    tint(ball(0.2).scale(0.26, 0.72, 1.25).translate(0, -0.05, -0.05), "#a7b2bd"),
    tint(ball(0.12).scale(0.3, 0.5, 1.5).translate(0, -0.09, -0.17), "#4c5661"),
  ]);
  readonly paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });

  dispose(): void {
    for (const thing of [this.body, this.head, this.wing, this.paint]) thing.dispose();
  }
}

/** One vote. It flies to wherever it is sent, and stays there. Its feet are at the origin. */
export class Pigeon {
  readonly group = new Group();
  /** The place that it was last sent to, so that it is sent there only once. */
  goal = "";
  /** Follows the statue that it sits on. */
  lift = 0;
  private readonly head: Mesh;
  private readonly wings: [Mesh, Mesh];
  private readonly from = new Vector3();
  private readonly to = new Vector3();
  private readonly phase: number;
  private way = 1;
  private time = 0;
  private grown = 1;
  private size = 1;

  constructor(i: number, loft: Loft, shadow: boolean) {
    this.phase = i * 1.7;
    const body = new Mesh(loft.body, loft.paint);
    body.castShadow = shadow;
    this.head = new Mesh(loft.head, loft.paint);
    this.head.position.set(0, 0.5, 0.22);
    this.wings = [new Mesh(loft.wing, loft.paint), new Mesh(loft.wing, loft.paint)];
    this.wings.forEach((wing, side) => {
      wing.position.set(side === 0 ? -0.17 : 0.17, 0.36, 0);
    });
    this.group.add(body, this.head, ...this.wings);
  }

  /** Flies there, or is there at once. */
  send(goal: string, x: number, y: number, z: number, size: number, atOnce: boolean): void {
    if (goal === this.goal) return;
    this.goal = goal;
    this.from.copy(this.group.position).setY(this.group.position.y - this.lift);
    this.grown = this.group.scale.x;
    this.to.set(x, y, z);
    this.size = size;
    this.way = atOnce ? 1 : 0;
  }

  get flying(): boolean {
    return this.way < 1;
  }

  update(dt: number, still: boolean): void {
    this.time += dt;
    this.way = still ? 1 : Math.min(1, this.way + dt / FLIGHT);
    const { way, group } = this;
    const t = way * way * (3 - 2 * way);
    const up = Math.sin(way * Math.PI);
    group.position.lerpVectors(this.from, this.to, t);
    group.position.y += up * 0.9 + this.lift;
    group.scale.setScalar(this.grown + (this.size - this.grown) * t);
    const clock = this.time + this.phase;
    const side = this.to.x - this.from.x;
    // On its feet it shows its good side, which is a little different for each.
    const rest = Math.sin(this.phase * 3.1) * 0.9;
    const turn = way < 1 ? Math.max(-1.3, Math.min(1.3, side)) : rest;
    group.rotation.y += (turn - group.rotation.y) * Math.min(1, dt * 9);
    group.rotation.x = -up * 0.25;
    const flap = way < 1 ? 1.35 + Math.sin(this.time * 38) * 0.95 : 0;
    this.wings[0].rotation.z = -flap;
    this.wings[1].rotation.z = flap;
    // The nod that all pigeons have, now and then a peck.
    const nod = still || way < 1 ? 0 : Math.max(0, Math.sin(clock * 2.6)) ** 8;
    this.head.position.z = 0.22 + nod * 0.05;
    this.head.rotation.x = nod * 0.35;
    this.head.rotation.y = still ? 0 : Math.sin(clock * 0.8) * 0.5;
  }
}
