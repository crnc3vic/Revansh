import { seatLook } from "@gamerr/kit";
import { type BufferGeometry, Group, Matrix4, MeshStandardMaterial, TorusGeometry } from "three";
import { PIECES } from "../sim/pieces.ts";
import {
  BRASS,
  badge,
  block,
  Copies,
  type Corner,
  CREAM,
  disc,
  INK,
  LEATHER,
  merge,
  shrink,
  solid,
  tint,
} from "./shapes.ts";

export const DEPTH = 1.9;
const FACE = DEPTH / 2;
/** Size of the owner's label on each piece. */
const LABEL = [0.5, 0.62, 0.36, 0.58, 0.4, 0.5, 0.55];

/** Most pieces of one kind and most labels of one seat at the same time. */
const MOST = 60;

/** All pieces in the picture: hulls in the owner's colour, fittings, and a label with the owner's shape. */
export class Luggage {
  readonly group = new Group();
  private readonly hulls: Copies[];
  private readonly fittings: Copies[];
  private readonly labels = new Map<number, Copies>();
  private readonly place = new Matrix4();
  private readonly size = new Matrix4();

  constructor(seats: readonly number[]) {
    const gloss = new MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0 });
    const parts = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.1 });
    const paper = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    this.hulls = PIECES.map((p, i) => new Copies(hull(i, p.corners), gloss, MOST, true));
    this.fittings = PIECES.map((p, i) => new Copies(fitting(i, p.corners), parts, MOST));
    for (const seat of seats) this.labels.set(seat, new Copies(badge(seat, 1, CREAM), paper, MOST));
    for (const { mesh } of [...this.hulls, ...this.fittings]) mesh.castShadow = mesh.receiveShadow = true;
    for (const { mesh } of this.labels.values()) mesh.receiveShadow = true;
    this.group.add(...[...this.hulls, ...this.fittings, ...this.labels.values()].map((c) => c.mesh));
  }

  begin(): void {
    for (const c of this.hulls) c.begin();
    for (const c of this.fittings) c.begin();
    for (const c of this.labels.values()) c.begin();
  }

  add(piece: number, seat: number, x: number, y: number, z: number, angle: number, size = 1): void {
    this.place.makeRotationZ(angle).setPosition(x, y, z);
    if (size !== 1) this.place.multiply(this.size.makeScale(size, size, size));
    this.hulls[piece]?.add(this.place, seatLook(seat).color);
    this.fittings[piece]?.add(this.place);
    const label = LABEL[piece] as number;
    // Labels stay upright, so that the shapes can be read on a turned piece.
    this.place.makeScale(label * size, label * size, 1).setPosition(x, y, z + (FACE + 0.07) * size);
    this.labels.get(seat)?.add(this.place);
  }

  end(): void {
    for (const c of this.hulls) c.end();
    for (const c of this.fittings) c.end();
    for (const c of this.labels.values()) c.end();
  }
}

/** White takes the owner's colour, greys become darker shades of it. */
function hull(piece: number, corners: readonly Corner[]): BufferGeometry {
  const radius = piece === 3 ? 0.12 : 0.22;
  const body = tint(solid(corners, DEPTH, radius, 0.09), "#ffffff");
  const parts = [body];
  // A darker seam around the middle, seen on top and at the sides, and a raised panel on the face.
  if (piece !== 2 && piece !== 3) parts.push(tint(solid(shrink(corners, 0.8), 0.06, 0.2, 0.02), "#dcdcdc", 0, 0, FACE));
  if (piece === 3) parts.push(tint(solid(shrink(corners, 0.86), 0.12, 0.1, 0.03), "#cfcfcf", 0, 0, FACE));
  if (piece === 6) parts.push(tint(solid(shrink(corners, 0.62), 0.12, 0.2, 0.03), "#ffffff", 0, 0, FACE));
  return merge(parts);
}

/** A belt around the whole piece, a hair wider than it. */
const belt = (x: number, w: number, h: number, color: string, y = 0) =>
  block(w, h + 0.03, DEPTH + 0.06, color, x, y, 0);
const buckle = (x: number, y: number, w = 0.26, h = 0.2) => block(w, h, 0.1, BRASS, x, y, FACE + 0.05);
const handle = (x: number, y: number, r: number, turn = 0) =>
  tint(new TorusGeometry(r, 0.055, 6, 12, Math.PI).rotateZ(turn), LEATHER, x, y, FACE + 0.08);

function fitting(piece: number, corners: readonly Corner[]): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const studs = (inset: number, r = 0.07) => {
    for (const [x, y] of corners) {
      const d = Math.hypot(x, y);
      parts.push(disc(r, 0.08, BRASS, x - (x / d) * inset, y - (y / d) * inset, FACE + 0.04, 8));
    }
  };
  switch (piece) {
    case 0:
      parts.push(
        belt(-0.78, 0.17, 1.6, LEATHER),
        belt(0.78, 0.17, 1.6, LEATHER),
        buckle(-0.78, 0.3),
        buckle(0.78, 0.3),
      );
      studs(0.2);
      break;
    case 1:
      parts.push(
        block(2.03, 0.15, DEPTH + 0.06, CREAM, 0, 0.72, 0),
        block(2.03, 0.15, DEPTH + 0.06, CREAM, 0, -0.72, 0),
        belt(-0.82, 0.13, 2, LEATHER),
        belt(0.82, 0.13, 2, LEATHER),
        buckle(0, 0.72, 0.4, 0.3),
      );
      studs(0.26, 0.08);
      break;
    case 2:
      for (const x of [-1.75, -0.75, 0.75, 1.75]) parts.push(belt(x, 0.13, 0.9, x * x > 1 ? INK : LEATHER));
      parts.push(buckle(-1.75, 0.12, 0.22, 0.16), buckle(1.75, 0.12, 0.22, 0.16));
      break;
    case 3:
      parts.push(belt(0, 0.2, 2, CREAM), block(2.03, 0.2, DEPTH + 0.06, CREAM));
      break;
    case 4:
      parts.push(
        block(1.4, 0.07, 0.06, INK, 0, 0.12, FACE + 0.04),
        buckle(-0.52, 0.12, 0.2, 0.22),
        buckle(0.52, 0.12, 0.2, 0.22),
      );
      studs(0.18, 0.06);
      break;
    case 5:
      parts.push(block(1.56, 0.2, DEPTH + 0.05, LEATHER, 0, 0.75, 0), buckle(0, 0.7, 0.34, 0.24));
      studs(0.26);
      break;
    default:
      parts.push(
        belt(-1, 0.13, 1.22, INK),
        buckle(1.35, 0.55, 0.3, 0.16),
        buckle(1.35, -0.55, 0.3, 0.16),
        handle(0.2, 0.52, 0.2),
      );
  }
  return merge(parts);
}
