import { damp, seatLook, shapePoints } from "@gamerr/kit";
import { merge, tint } from "@gamerr/kit/clay";
import {
  BoxGeometry,
  type BufferGeometry,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector2,
} from "three";

const STONE = "#d8d2c4";
const SHADE = "#b9b1a1";
const DEEP = "#8f8778";
const DARK = "#2c3640";
const WHITE = "#fffdf6";

const ball = (r: number, w = 22, h = 16) => new SphereGeometry(r, w, h);
const rod = (top: number, bottom: number, h: number, sides = 28) => new CylinderGeometry(top, bottom, h, sides);

/** What all statues share. Freed once, with the view. */
export class Quarry {
  readonly stone = new MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
  readonly pupils = merge([-0.16, 0.16].map((x) => tint(ball(0.065, 12, 8).scale(1, 1.15, 0.5), DARK, x, 0, 0)));
  readonly mouth = tint(new TorusGeometry(0.13, 0.026, 8, 16, Math.PI).rotateZ(Math.PI), DARK);
  /** What a pigeon thinks of a wrong guess. */
  readonly splat = merge([
    tint(ball(0.2, 14, 10).scale(1, 0.32, 0.8), WHITE, 0, 0, 0),
    tint(ball(0.1, 10, 8).scale(0.8, 1.5, 0.6), WHITE, 0.12, -0.12, 0.12),
    tint(ball(0.08, 10, 8).scale(0.8, 1.9, 0.6), WHITE, -0.07, -0.14, 0.15),
    tint(ball(0.07, 10, 8).scale(1, 0.5, 1), DEEP, -0.02, 0.05, 0.04),
  ]);

  dispose(): void {
    for (const thing of [this.stone, this.pupils, this.mouth, this.splat]) thing.dispose();
  }
}

export type Mood = "calm" | "watch" | "glad" | "sorry";

/** Tops of the hats, for the pigeon that lands there. */
const HAT_TOP = [3.72, 3.98, 3.62, 3.46, 3.92, 3.7, 3.6, 3.78];

/** Where the pigeons land: the hat first, then the shoulders, the plinth, and the ground before it. */
export function perch(seat: number, i: number): [x: number, y: number, z: number] {
  if (i === 0) return [0, HAT_TOP[seat] ?? 3.6, 0];
  if (i <= 2) return [i === 1 ? -0.6 : 0.6, 2.34, 0.02];
  if (i <= 6) return [[-0.66, 0.66, -0.24, 0.24][i - 3] as number, 1.42, 0.56];
  const n = i - 7;
  return [((n % 4) - 1.5) * 0.46 + (n > 3 ? 0.23 : 0), 0, 1.05 + Math.floor(n / 4) * 0.35];
}

/** One player as a monument: a bust on a plinth with a sash, a badge and a hat. It stands on the origin. */
export class Statue {
  readonly group = new Group();
  mood: Mood = "calm";
  /** Where it looks, -1 to 1. */
  lookX = 0;
  lookY = 0;
  /** Seconds of jumping left. */
  hop = 0;
  private readonly bust = new Group();
  private readonly head = new Group();
  private readonly pupils: Mesh;
  private readonly mouth: Mesh;
  private readonly splat: Mesh;
  private readonly own: BufferGeometry[];
  private readonly phase: number;
  private time = 0;

  constructor(seat: number, quarry: Quarry, shadow: boolean) {
    this.phase = seat * 2.3;
    const { color, ink } = seatLook(seat);
    const plinth = merge([
      tint(new BoxGeometry(1.86, 0.2, 1.5), SHADE, 0, 0.1, 0),
      tint(new BoxGeometry(1.5, 1.08, 1.2), STONE, 0, 0.72, 0),
      tint(new BoxGeometry(1.74, 0.16, 1.44), SHADE, 0, 1.33, 0),
      tint(new CircleGeometry(0.42, 36), ink, 0, 0.74, 0.605),
      tint(outline(seat, 0.3), color, 0, 0.74, 0.615),
    ]);
    const trunk = merge([
      tint(rod(0.36, 0.5, 0.26), SHADE, 0, 1.54, 0),
      tint(ball(0.62, 28, 20).scale(1.08, 0.78, 0.68), STONE, 0, 2.05, 0),
      ...[-1, 1].map((s) => tint(ball(0.26).scale(1, 1, 0.95), STONE, s * 0.56, 2.08, 0)),
      tint(new TorusGeometry(0.6, 0.075, 8, 36).scale(1, 0.86, 0.74).rotateZ(0.72), color, 0, 2.04, 0.03),
      tint(rod(0.19, 0.24, 0.3), SHADE, 0, 2.5, 0),
    ]);
    const skull = merge([
      tint(ball(0.43, 28, 20).scale(1, 1.06, 0.98), STONE, 0, 0.36, 0),
      tint(ball(0.1, 12, 10).scale(0.8, 1.15, 1), SHADE, 0, 0.3, 0.43),
      ...[-1, 1].map((s) => tint(ball(0.1, 10, 8).scale(0.6, 1, 0.8), SHADE, s * 0.43, 0.34, 0)),
      ...[-0.16, 0.16].map((x) => tint(ball(0.13, 16, 12).scale(1, 1.12, 0.6), WHITE, x, 0.44, 0.33)),
      ...hat(seat, color),
    ]);
    this.own = [plinth, trunk, skull];
    const base = new Mesh(plinth, quarry.stone);
    const body = new Mesh(trunk, quarry.stone);
    const face = new Mesh(skull, quarry.stone);
    base.receiveShadow = true;
    for (const mesh of [base, body, face]) mesh.castShadow = shadow;
    this.pupils = new Mesh(quarry.pupils, quarry.stone);
    this.mouth = new Mesh(quarry.mouth, quarry.stone);
    this.mouth.position.set(0, 0.17, 0.4);
    this.splat = new Mesh(quarry.splat, quarry.stone);
    this.splat.position.set(-0.52, 2.36, 0.12);
    this.splat.visible = false;
    this.head.position.set(0, 2.6, 0);
    this.head.add(face, this.pupils, this.mouth);
    this.bust.add(body, this.head, this.splat);
    this.group.add(base, this.bust);
  }

  update(dt: number, still: boolean): void {
    this.time += dt;
    const t = this.time + this.phase;
    const live = still ? 0 : 1;
    const { mood } = this;
    this.pupils.scale.y = t % 5.3 < 0.13 ? 0.1 : 1;
    this.pupils.position.x += (this.lookX * 0.05 - this.pupils.position.x) * damp(12, dt);
    this.pupils.position.y += (0.44 + this.lookY * 0.055 - this.pupils.position.y) * damp(12, dt);
    this.pupils.position.z = 0.405;
    const smile = mood === "glad" ? 1.25 : mood === "sorry" ? -0.8 : mood === "watch" ? 0.15 : 0.45;
    this.mouth.scale.y += (smile - this.mouth.scale.y) * damp(14, dt);
    // Stone does not turn its head much.
    this.head.rotation.y += (this.lookX * 0.32 - this.head.rotation.y) * damp(5, dt);
    this.head.rotation.x += ((mood === "sorry" ? 0.2 : -this.lookY * 0.06) - this.head.rotation.x) * damp(6, dt);
    this.head.rotation.z = mood === "glad" ? Math.sin(t * 9) * 0.07 * live : 0;
    this.splat.visible = mood === "sorry";
    this.hop = Math.max(0, this.hop - dt);
    this.bust.position.y = Math.abs(Math.sin(this.hop * 8)) * 0.22 * Math.min(1, this.hop * 2) * live;
  }

  /** How far the bust is off its plinth, for the pigeons on it. */
  get lift(): number {
    return this.bust.position.y;
  }

  dispose(): void {
    for (const thing of this.own) thing.dispose();
  }
}

/** Eight worthies of the town, so that the outlines differ as well as the colours. The head is at the origin. */
function hat(seat: number, color: string): BufferGeometry[] {
  switch (seat) {
    case 0: // a general with a cocked hat
      return [
        tint(ball(0.62, 26, 14).scale(1.08, 0.5, 0.42), color, 0, 0.82, 0),
        tint(rod(0.4, 0.44, 0.12), DARK, 0, 0.7, 0),
        tint(ball(0.1, 12, 8), "#ffcf4a", 0, 0.86, 0.26),
      ];
    case 1: // a banker with a top hat
      return [
        tint(rod(0.66, 0.66, 0.06, 32), color, 0, 0.7, 0),
        tint(rod(0.42, 0.38, 0.66, 32), color, 0, 1.04, 0),
        tint(rod(0.4, 0.4, 0.12, 32), DARK, 0, 0.8, 0),
      ];
    case 2: // a queen
      return [
        tint(rod(0.46, 0.4, 0.22, 32), color, 0, 0.76, 0),
        ...Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * Math.PI * 2;
          return tint(new ConeGeometry(0.1, 0.24, 4), color, Math.sin(a) * 0.38, 0.96, Math.cos(a) * 0.38);
        }),
        tint(ball(0.07, 10, 8), "#d2483c", 0, 0.77, 0.43),
      ];
    case 3: // a poet with laurels
      return Array.from({ length: 12 }, (_, i) => {
        const a = 0.35 + (i / 11) * (Math.PI * 2 - 0.7);
        return tint(
          ball(0.14, 10, 8)
            .scale(0.6, 1.2, 0.5)
            .rotateZ(-Math.sin(a) * 0.5),
          i % 2 ? color : "#2f8a56",
          Math.sin(a) * 0.42,
          0.72,
          Math.cos(a) * 0.4,
        );
      });
    case 4: // a cook
      return [
        tint(rod(0.4, 0.38, 0.3, 28), WHITE, 0, 0.82, 0),
        ...Array.from({ length: 6 }, (_, i) => {
          const a = (i / 6) * Math.PI * 2;
          return tint(ball(0.25, 14, 10), color, Math.sin(a) * 0.24, 1.08, Math.cos(a) * 0.24);
        }),
      ];
    case 5: // a diver with a brass helmet pushed up
      return [
        tint(ball(0.52, 26, 14).scale(1, 0.72, 1), color, 0, 0.76, -0.1),
        tint(new TorusGeometry(0.2, 0.06, 8, 24), "#d9a441", 0, 0.84, 0.36),
        tint(new CircleGeometry(0.19, 24), DARK, 0, 0.84, 0.37),
        tint(rod(0.1, 0.1, 0.12, 12), "#d9a441", 0, 1.08, -0.1),
      ];
    case 6: // a scholar
      return [
        tint(rod(0.38, 0.42, 0.24), DARK, 0, 0.74, 0),
        tint(new BoxGeometry(1.02, 0.07, 1.02).rotateY(Math.PI / 4), color, 0, 0.92, 0),
        tint(rod(0.02, 0.02, 0.36, 6), "#ffcf4a", 0.58, 0.76, 0.14),
        tint(ball(0.07, 8, 6), "#ffcf4a", 0.58, 0.57, 0.14),
      ];
    default: // the one who slept through the revolution, with a nightcap
      return [
        tint(new ConeGeometry(0.44, 0.78, 26), color, 0, 1.04, -0.02),
        tint(new TorusGeometry(0.4, 0.09, 8, 28).rotateX(Math.PI / 2), "#7fa7c4", 0, 0.7, 0),
        tint(ball(0.13, 12, 8), "#7fa7c4", 0, 1.42, -0.02),
      ];
  }
}

function outline(seat: number, size: number): BufferGeometry {
  return new ShapeGeometry(
    new Shape(shapePoints(seatLook(seat).shape).map(([x, y]) => new Vector2(x * size, y * size))),
  );
}
