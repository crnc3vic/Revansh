import { MAX_SEATS, seatLook, shapePoints } from "@gamerr/kit";
import { merge, tint } from "@gamerr/kit/clay";
import {
  type BufferGeometry,
  CapsuleGeometry,
  CircleGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshPhongMaterial,
  Shape,
  ShapeGeometry,
  SphereGeometry,
} from "three";
import type { Rhythm } from "./rhythm.ts";

const INK = "#1d0a29";
const PAPER = "#fff1de";
/** Of arms and legs. Lighter than the floor, or they would vanish. */
const LIMB = "#8d5cae";
/** Between two seats, so that every figure stands above its name. */
const GAP = 2.2;
const SIZE = 0.72;
const DEPTH = 0.4;
const BEVEL = 0.1;
const FRONT = DEPTH / 2 + BEVEL;
/** Middle of the body above the ground, on its legs and asleep. */
const HIGH = 1.12;
const LOW = 0.78;
const GRAVITY = 24;

function block(seat: number, color: string): BufferGeometry {
  const shape = new Shape();
  shapePoints(seatLook(seat).shape).forEach(([x, y], i) => {
    if (i === 0) shape.moveTo(x * SIZE, y * SIZE);
    else shape.lineTo(x * SIZE, y * SIZE);
  });
  const solid = new ExtrudeGeometry(shape, {
    depth: DEPTH,
    bevelThickness: BEVEL,
    bevelSize: BEVEL,
    bevelOffset: -BEVEL / 2,
    bevelSegments: 3,
  });
  return tint(solid, color, 0, 0, -DEPTH / 2);
}

/** An eye as in the wordmark: round above, flat below, under a slanting lid. */
function eye(radius: number, slope: number, low = 0): ShapeGeometry {
  const shape = new Shape();
  shape.moveTo(radius, low);
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI;
    const x = Math.cos(a) * radius;
    shape.lineTo(x, Math.min(Math.sin(a) * radius, 0.24 + (radius - 0.31) + x * slope));
  }
  shape.lineTo(-radius, low);
  shape.closePath();
  return new ShapeGeometry(shape);
}

/** Some shapes are widest below their middle. */
const eyeAt = (seat: number): number => {
  const { shape } = seatLook(seat);
  return shape === "triangle" ? -0.32 : shape === "drop" ? -0.28 : -0.08;
};

/** The body of a player who is awake: one eye with a lid, as the letters of the wordmark have. */
function awake(seat: number): BufferGeometry {
  const y = eyeAt(seat);
  const side = seat % 2 === 0 ? 1 : -1;
  const pupil = new CircleGeometry(0.125, 20);
  return merge([
    block(seat, seatLook(seat).color),
    tint(eye(0.36, side * 0.3, -0.05), INK, 0, y, FRONT + 0.012),
    tint(eye(0.31, side * 0.3), "#ffffff", 0, y, FRONT + 0.024),
    tint(pupil, INK, side * 0.09, y + 0.125, FRONT + 0.036),
  ]);
}

/** The body of a free seat: a dark shape with its eye shut. */
function asleep(seat: number): BufferGeometry {
  const lid = new Shape();
  lid.absarc(0, 0, 0.27, Math.PI, Math.PI * 2, false);
  lid.absarc(0, 0, 0.2, Math.PI * 2, Math.PI, true);
  return merge([
    block(seat, "#7a4b9c"),
    tint(new ShapeGeometry(lid, 16), "#c9a6e2", 0, eyeAt(seat) + 0.15, FRONT + 0.012),
  ]);
}

export const seatX = (seat: number): number => (seat - (MAX_SEATS - 1) / 2) * GAP;

/** One seat of the lobby. Its figure sleeps until a player comes, and then dances. */
class Dancer {
  readonly group = new Group();
  private readonly seat: number;
  private readonly skin = new MeshPhongMaterial({ vertexColors: true, shininess: 50, specular: "#555555" });
  private readonly body = new Group();
  private readonly shape: Mesh;
  private readonly limbs: Mesh[];
  private readonly sleeping: BufferGeometry;
  private dancing: BufferGeometry | null = null;
  private here = false;
  private away = false;
  private y = 0;
  private speed = 0;
  private turn = 0;
  private flat = 0;

  constructor(seat: number, limb: BufferGeometry, foot: BufferGeometry, dark: MeshPhongMaterial) {
    this.seat = seat;
    this.sleeping = asleep(seat);
    this.shape = new Mesh(this.sleeping, this.skin);
    // Two arms and two legs. They hang from their joints.
    this.limbs = [limb, limb, foot, foot].map((geometry) => new Mesh(geometry, dark));
    const wide = { circle: 0.66, square: 0.6, star: 0.62, cross: 0.7, hexagon: 0.68 } as Record<string, number>;
    const reach = wide[seatLook(seat).shape] ?? 0.42;
    this.limbs.forEach((mesh, i) => {
      const side = i % 2 === 0 ? -1 : 1;
      if (i < 2) mesh.position.set(side * reach, 0.02, 0);
      else mesh.position.set(side * 0.24, 0.56, 0);
      mesh.visible = false;
    });
    this.body.add(this.shape, this.limbs[0] as Mesh, this.limbs[1] as Mesh);
    this.group.add(this.body, this.limbs[2] as Mesh, this.limbs[3] as Mesh);
    this.group.position.x = seatX(seat);
    this.group.scale.setScalar(0.9);
  }

  get height(): number {
    return this.y;
  }

  get awake(): boolean {
    return this.here && !this.away;
  }

  /** True when a player has just come. */
  set(here: boolean, away: boolean): boolean {
    this.away = away;
    this.skin.color.set(away ? "#777777" : "#ffffff");
    if (here === this.here) return false;
    this.here = here;
    if (here) this.dancing ??= awake(this.seat);
    this.shape.geometry = here ? (this.dancing as BufferGeometry) : this.sleeping;
    for (const limb of this.limbs) limb.visible = here;
    this.y = here ? 7 : 0;
    this.speed = 0;
    this.turn = 0;
    return here;
  }

  hop(high: boolean): void {
    // Whoever is still in the air jumps from there, but not out of the picture.
    if (this.y > 1.2) return;
    this.speed = high ? 6.4 : 4.8;
    if (high) this.turn = Math.PI * 2 * (this.seat % 2 === 0 ? 1 : -1);
  }

  /** Returns true in the moment in which a jump ends. */
  update(dt: number, { beat, hit, energy }: Rhythm, calm: boolean): boolean {
    const { group, body, limbs } = this;
    const flying = this.y > 0 || this.speed > 0;
    let landed = false;
    if (flying) {
      this.speed -= GRAVITY * dt;
      this.y += this.speed * dt;
      if (this.y <= 0) {
        this.y = this.speed = 0;
        this.flat = 1;
        landed = true;
      }
    }
    this.flat *= Math.exp(-dt * 9);
    this.turn *= Math.exp(-dt * 6);
    const [armLeft, armRight, legLeft, legRight] = limbs as [Mesh, Mesh, Mesh, Mesh];
    if (!this.awake || calm) {
      // Even asleep they nod along.
      const nod = calm ? 0 : energy;
      const breath = Math.sin(beat * Math.PI * 0.5 + this.seat) * 0.015;
      body.scale.set(1 - breath, 1 + breath - hit * nod * 0.05 - this.flat * 0.25, 1);
      body.position.set(0, this.here ? HIGH : LOW, 0);
      body.rotation.set(0, 0, Math.cos(beat * Math.PI) * 0.05 * nod);
      group.position.y = this.y;
      group.rotation.y = 0;
      for (const [i, arm] of [armLeft, armRight].entries()) arm.rotation.z = i === 0 ? -0.35 : 0.35;
      legLeft.rotation.x = legRight.rotation.x = 0;
      return landed;
    }
    const e = energy;
    const move = Math.floor(beat / 8) % 4;
    // In the wave, everybody is a little later than the one before.
    const own = move === 2 ? beat - this.seat * 0.25 : beat;
    const swing = Math.cos(own * Math.PI);
    const up = Math.abs(Math.sin(own * Math.PI));
    const press = Math.exp(-6 * (own - Math.floor(own)));
    let lean = swing * 0.17;
    let side = 0;
    let yaw = 0;
    let left = 0.5 + swing * 0.5;
    let right = 0.5 - swing * 0.5;
    if (move === 1) {
      side = swing * 0.26;
      lean = -swing * 0.1;
      left = right = swing > 0 ? 2.5 : 0.7;
    } else if (move === 2) left = right = 0.4 + up * 2.3;
    else if (move === 3) {
      yaw = swing * 0.5;
      left = 1.4 + swing * 1.1;
      right = 1.4 - swing * 1.1;
    }
    if (flying) left = right = 2.6;
    const lift = flying ? 0 : up * (move === 2 ? 0.42 : 0.2) * e;
    const squash = flying ? -0.08 : press * 0.17 * e + this.flat * 0.3;
    group.position.x = seatX(this.seat) + side * e;
    group.position.y = this.y + lift;
    group.rotation.y = yaw * e + this.turn;
    body.scale.set(1 + squash * 0.6, 1 - squash, 1);
    body.position.set(0, HIGH - squash * 0.5, 0);
    body.rotation.z = lean * e;
    // Quick but not at once, so that a new move does not jump.
    const ease = 1 - Math.exp(-dt * 16);
    armLeft.rotation.z += (-left * (0.4 + 0.6 * e) - armLeft.rotation.z) * ease;
    armRight.rotation.z += (right * (0.4 + 0.6 * e) - armRight.rotation.z) * ease;
    legLeft.rotation.x = flying ? 0.7 : swing * 0.35 * e;
    legRight.rotation.x = flying ? -0.5 : -swing * 0.35 * e;
    return landed;
  }

  dispose(): void {
    this.sleeping.dispose();
    this.dancing?.dispose();
    this.skin.dispose();
  }
}

/** A row of figures, one for every seat. */
export class Dancers {
  readonly group = new Group();
  readonly all: readonly Dancer[];
  private readonly limb = merge([
    tint(new CapsuleGeometry(0.07, 0.36, 4, 10), LIMB, 0, -0.22, 0),
    tint(new SphereGeometry(0.135, 12, 9), PAPER, 0, -0.5, 0),
  ]);
  private readonly foot = merge([
    tint(new CapsuleGeometry(0.08, 0.34, 4, 10), LIMB, 0, -0.24, 0),
    tint(new SphereGeometry(0.16, 12, 8).scale(1, 0.62, 1.45), PAPER, 0, -0.47, 0.08),
  ]);
  private readonly dark = new MeshPhongMaterial({ vertexColors: true, shininess: 30 });

  constructor() {
    this.all = Array.from({ length: MAX_SEATS }, (_, seat) => new Dancer(seat, this.limb, this.foot, this.dark));
    this.group.add(...this.all.map((d) => d.group));
  }

  dispose(): void {
    for (const d of this.all) d.dispose();
    this.limb.dispose();
    this.foot.dispose();
    this.dark.dispose();
  }
}
