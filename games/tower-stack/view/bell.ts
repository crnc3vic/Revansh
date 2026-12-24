import {
  type BufferGeometry,
  Color,
  Group,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  Vector2,
} from "three";
import { RULES } from "../sim/rules.ts";
import { BRASS, block, Copies, CREAM, INK, merge, tint } from "./shapes.ts";

const LAMPS = 34;
const POLE = 11.4;

/** The line that a piece has to reach: a string of small lamps between two posts, and the station bell. */
export class Bell {
  readonly group = new Group();
  private readonly swing = new Group();
  private readonly rail = new Group();
  private readonly lamps: Copies;
  private readonly posts: Mesh;
  private readonly place = new Matrix4();
  private height = 0;
  private ring = 0;
  private lit = 0;

  constructor() {
    const paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.2 });
    const bell = new Mesh(bellShape(), paint);
    bell.castShadow = true;
    this.swing.add(bell);
    this.swing.position.set(POLE + 1.6, 1.15, 0);
    this.lamps = new Copies(new SphereGeometry(0.13, 8, 6), new MeshBasicMaterial(), LAMPS, true);
    const arm = new Mesh(
      merge([
        block(3, 0.18, 0.2, INK, POLE + 0.8, 1.25, 0),
        block(0.14, 1.5, 0.14, INK, POLE + 0.7, 0.6, 0),
        block(POLE * 2, 0.05, 0.05, INK, 0, 0.16, 0),
      ]),
      paint,
    );
    this.rail.add(arm, this.swing, this.lamps.mesh);
    this.posts = new Mesh(
      merge([block(0.24, 1, 0.24, CREAM, -POLE, 0.5, 0), block(0.24, 1, 0.24, CREAM, POLE, 0.5, 0)]),
      paint,
    );
    this.posts.position.y = RULES.floor;
    this.group.position.z = -1.5;
    this.group.add(this.rail, this.posts);
  }

  strike(): void {
    this.ring = 1;
  }

  /** `share` tells how long a piece has held the line, 0 to 1. */
  update(line: number, share: number, dt: number, time: number): void {
    this.height = this.height === 0 ? line : this.height + (line - this.height) * Math.min(1, dt * 5);
    this.rail.position.y = this.height;
    this.posts.scale.y = this.height + 1.6 - RULES.floor;
    this.ring = Math.max(0, this.ring - dt * 0.35);
    this.lit = this.ring > 0 ? 1 : share;
    this.swing.rotation.z = Math.sin(time * 13) * this.ring * 0.75 + Math.sin(time * 30) * share * 0.06;
    this.lamps.begin();
    for (let i = 0; i < LAMPS; i++) {
      const at = i / (LAMPS - 1);
      // The light runs from both posts to the middle.
      const on = Math.min(at, 1 - at) * 2 < this.lit;
      const size = on ? 1.9 : 1;
      this.place.makeScale(size, size, size).setPosition(-POLE + at * POLE * 2, 0, 0);
      this.lamps.add(this.place, on ? "#fff3b0" : "#e08a4a");
    }
    this.lamps.end();
  }
}

function bellShape(): BufferGeometry {
  const curve = [
    [0.02, 0],
    [0.3, -0.05],
    [0.42, -0.35],
    [0.5, -0.8],
    [0.72, -1.12],
    [0.78, -1.3],
    [0.66, -1.3],
  ].map(([r, y]) => new Vector2(r, y));
  return merge([
    tint(new LatheGeometry(curve, 24), BRASS, 0, 0, 0),
    tint(new SphereGeometry(0.2, 10, 8), new Color(INK).getStyle(), 0, -1.36, 0),
  ]);
}
