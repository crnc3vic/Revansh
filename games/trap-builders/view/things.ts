import {
  type BufferGeometry,
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  SphereGeometry,
  TorusGeometry,
} from "three";
import { box, dye, hem, outline, type Points, pad, puff, sew, stitch } from "./felt.ts";

export type Thing =
  | "board"
  | "basket"
  | "cushion"
  | "shelf"
  | "button"
  | "scissors"
  | "cactus"
  | "iron"
  | "pegs"
  | "dryerRight"
  | "dryerLeft"
  | "moth"
  | "wing"
  | "peg"
  | "ball"
  | "hook"
  | "wheel"
  | "lint"
  | "thread"
  | "card";

const CREAM = "#fbf1da";
const DARK = "#3b3040";
const STEEL = "#aeb9c2";
const WOOD = "#d59a5b";
const WOOD_DARK = "#a86d3c";

const disc = (r: number, d: number, color: string, x: number, y: number, z: number, n = 18) =>
  dye(new CylinderGeometry(r, r, d, n).rotateX(Math.PI / 2), color, x, y, z);
const ball = (r: number, color: string, x: number, y: number, z: number, n = 10) =>
  dye(new SphereGeometry(r, n, Math.ceil(n * 0.7)), color, x, y, z);
const ring = (r: number, thick: number, color: string, x: number, y: number, z: number) =>
  dye(new TorusGeometry(r, thick, 6, 18), color, x, y, z);

const flip = (points: Points): Points => points.map(([x, y]) => [-x, y] as const).reverse();

/** Every thing with its middle at 0, lying as it is before anyone turns it. */
export const THINGS: Record<Thing, () => BufferGeometry> = {
  board: () =>
    sew([
      pad(3.96, 0.96, 1.7, "#4fae9b", 0, 0, 0, 0.42),
      ...[-1.3, -0.65, 0, 0.65, 1.3].map((x) => box(0.2, 0.9, 1.74, "#d9f0dd", x, 0, 0)),
      ...hem(3.96, 0.96, 0.88, CREAM),
    ]),
  basket: () =>
    sew([
      pad(1.96, 1.96, 1.7, "#c98a4b", 0, 0, 0, 0.3),
      ...Array.from({ length: 4 }, (_, row) =>
        Array.from({ length: 5 }, (_, i) =>
          pad(0.33, 0.3, 0.12, (row + i) % 2 ? "#e6b373" : "#a9692f", -0.72 + i * 0.36, -0.68 + row * 0.35, 0.87, 0.1),
        ),
      ).flat(),
      pad(1.98, 0.36, 1.84, "#f0c487", 0, 0.79, 0, 0.16),
      ...stitch(-0.85, 0.79, 0.85, 0.79, 0.95, "#a9692f"),
    ]),
  cushion: () =>
    sew([
      pad(2.96, 0.72, 1.7, "#e9e4f2", 0, -0.12, 0, 0.24),
      ...[-1.05, -0.35, 0.35, 1.05].map((x) => box(0.12, 0.6, 1.72, "#7f86c9", x, -0.12, 0)),
      // The soft side is the pink one.
      pad(2.98, 0.34, 1.8, "#ff7f9e", 0, 0.33, 0, 0.16),
      ...[-0.9, 0, 0.9].flatMap((x) => [
        ...stitch(x - 0.22, -0.2, x, 0.04, 0.9, DARK),
        ...stitch(x + 0.22, -0.2, x, 0.04, 0.9, DARK),
      ]),
    ]),
  shelf: () =>
    sew([
      pad(2.98, 0.4, 1.6, WOOD, 0, 0.3, 0, 0.12),
      ...stitch(-1.3, 0.3, 1.3, 0.3, 0.82, CREAM),
      pad(0.24, 0.34, 1.3, WOOD_DARK, -1.1, -0.02, 0, 0.06),
      pad(0.24, 0.34, 1.3, WOOD_DARK, 1.1, -0.02, 0, 0.06),
      disc(0.2, 0.2, STEEL, 0, -0.02, 0.5),
    ]),
  button: () =>
    sew([
      disc(0.42, 0.18, "#ffc94a", 0, 0, 0, 24),
      ring(0.36, 0.08, "#ffe08c", 0, 0, 0.08),
      ...[-0.12, 0.12].flatMap((x) => [-0.12, 0.12].map((y) => disc(0.065, 0.04, "#8a5a14", x, y, 0.1, 8))),
    ]),
  scissors: () =>
    sew([
      puff(
        outline([
          [-0.1, -0.1],
          [0.1, -0.1],
          [0.3, 0.86],
          [0.18, 0.86],
        ]),
        0.12,
        STEEL,
        0,
        0,
        0.04,
        0.03,
      ),
      puff(
        outline([
          [-0.1, -0.1],
          [0.1, -0.1],
          [-0.18, 0.86],
          [-0.3, 0.86],
        ]),
        0.12,
        "#d5dde2",
        0,
        0,
        -0.06,
        0.03,
      ),
      ring(0.2, 0.08, "#e4573d", -0.24, -0.32, 0),
      ring(0.2, 0.08, "#e4573d", 0.24, -0.32, 0),
      disc(0.07, 0.2, DARK, 0, 0, 0.02, 10),
    ]),
  cactus: () => {
    const spines: BufferGeometry[] = [];
    for (let i = 0; i < 15; i++) {
      const a = -0.35 + (i % 5) * 0.96;
      const y = -0.08 + Math.floor(i / 5) * 0.25 + (i % 2) * 0.08;
      spines.push(
        dye(
          new ConeGeometry(0.035, 0.22, 4).rotateZ(-Math.PI / 2).rotateY(-a),
          CREAM,
          Math.cos(a) * 0.4,
          y,
          Math.sin(a) * 0.4,
        ),
      );
    }
    return sew([
      puff(
        outline([
          [-0.26, -0.5],
          [0.26, -0.5],
          [0.36, -0.2],
          [-0.36, -0.2],
        ]),
        0.62,
        "#d8704a",
        0,
        0,
        0,
        0.05,
      ),
      pad(0.84, 0.16, 0.74, "#ee8d62", 0, -0.18, 0, 0.06),
      dye(new CapsuleGeometry(0.31, 0.32, 4, 12), "#3f9a55", 0, 0.2, 0),
      dye(new CapsuleGeometry(0.11, 0.16, 3, 8), "#3f9a55", 0.42, 0.24, 0.05),
      dye(new CapsuleGeometry(0.11, 0.12, 3, 8), "#3f9a55", -0.42, 0.12, 0.05),
      ball(0.13, "#ff86b4", 0, 0.7, 0.05, 8),
      ...spines,
    ]);
  },
  iron: () =>
    sew([
      puff(
        outline([
          [-0.92, -0.42],
          [0.95, -0.42],
          [0.86, -0.22],
          [-0.92, -0.22],
        ]),
        1.3,
        "#ffd9a8",
        0,
        0,
        0,
        0.05,
      ),
      puff(
        outline([
          [-0.9, -0.22],
          [0.86, -0.22],
          [0.7, 0.02],
          [0.35, 0.18],
          [-0.5, 0.2],
          [-0.8, 0.1],
        ]),
        1.1,
        "#dc4636",
        0,
        0,
        0,
        0.07,
      ),
      pad(1.1, 0.2, 0.36, DARK, -0.12, 0.44, 0, 0.1),
      pad(0.18, 0.36, 0.34, DARK, -0.56, 0.28, 0, 0.06),
      pad(0.18, 0.36, 0.34, DARK, 0.34, 0.28, 0, 0.06),
      disc(0.13, 0.1, "#ffd24a", 0.1, 0, 0.56, 12),
      ...stitch(-0.75, -0.12, 0.7, -0.12, 0.57, CREAM),
    ]),
  pegs: () =>
    sew([
      pad(0.96, 0.96, 1.5, "#7a5fb0", 0, 0, 0, 0.22),
      ...hem(0.96, 0.96, 0.77, CREAM),
      dye(new CylinderGeometry(0.24, 0.32, 0.34, 14).rotateZ(-Math.PI / 2), DARK, 0.38, 0, 0.2),
      // An arrow of cloth on the front says where they go.
      puff(
        outline([
          [-0.24, -0.09],
          [0.02, -0.09],
          [0.02, -0.24],
          [0.3, 0],
          [0.02, 0.24],
          [0.02, 0.09],
          [-0.24, 0.09],
        ]),
        0.1,
        "#ffd24a",
        -0.02,
        0,
        0.8,
        0.02,
      ),
    ]),
  dryerRight: () => dryer(1),
  dryerLeft: () => dryer(-1),
  moth: () =>
    sew([
      dye(new CapsuleGeometry(0.13, 0.3, 4, 10), "#5d4a6b", 0, 0, 0),
      ball(0.16, "#7d678f", 0, 0.3, 0.02),
      ball(0.06, CREAM, -0.07, 0.34, 0.14, 8),
      ball(0.06, CREAM, 0.07, 0.34, 0.14, 8),
      ...stitch(-0.05, 0.44, -0.2, 0.66, 0.02, "#5d4a6b"),
      ...stitch(0.05, 0.44, 0.2, 0.66, 0.02, "#5d4a6b"),
    ]),
  wing: () =>
    sew([
      puff(
        outline([
          [0, 0.12],
          [0.5, 0.42],
          [0.66, 0.16],
          [0.5, -0.06],
          [0.42, -0.36],
          [0.2, -0.34],
          [0, -0.12],
        ]),
        0.1,
        "#c9a5d6",
        0,
        0,
        0,
        0.03,
      ),
      disc(0.11, 0.12, "#5d4a6b", 0.42, 0.16, 0.01, 10),
    ]),
  peg: () =>
    sew([
      pad(0.62, 0.12, 0.2, WOOD, 0, 0.07, 0, 0.04),
      pad(0.62, 0.12, 0.2, "#f0bd80", 0, -0.07, 0, 0.04),
      box(0.12, 0.3, 0.24, STEEL, -0.08, 0, 0),
    ]),
  ball: () =>
    sew([
      ball(0.42, "#f2a640", 0, 0, 0, 14),
      dye(new TorusGeometry(0.42, 0.035, 5, 20), CREAM),
      dye(new TorusGeometry(0.42, 0.035, 5, 20).rotateY(1.05), CREAM),
      dye(new TorusGeometry(0.42, 0.035, 5, 20).rotateY(-1.05), CREAM),
    ]),
  hook: () => box(0.07, 1, 0.07, DARK, 0, 0.5, 0),
  wheel: () => sew([disc(0.26, 0.2, STEEL, 0, 0, 0), disc(0.1, 0.26, DARK, 0, 0, 0, 10)]),
  lint: () => ball(0.2, "#ffffff", 0, 0, 0, 6),
  thread: () => box(0.34, 0.1, 0.05, "#ffffff"),
  card: () => sew([pad(4.5, 3.5, 0.3, CREAM, 0, 0, 0, 0.4), ...hem(4.5, 3.5, 0.17, "#d3b98a", 0, 0, 0.22)]),
};

function dryer(dir: 1 | -1): BufferGeometry {
  const mouth: Points = [
    [0.4, -0.62],
    [0.98, -0.72],
    [0.98, 0.32],
    [0.4, 0.22],
  ];
  return sew([
    pad(1.96, 1.96, 1.7, "#e8edf0", 0, 0, 0, 0.26),
    ...hem(1.96, 1.96, 0.88, "#8fa3b3"),
    ring(0.52, 0.1, "#8fa3b3", -0.22 * dir, -0.18, 0.86),
    disc(0.48, 0.06, "#5f7f98", -0.22 * dir, -0.18, 0.86, 20),
    pad(0.5, 0.18, 0.1, "#f2a640", -0.45 * dir, 0.66, 0.87, 0.06),
    disc(0.1, 0.1, "#dc4636", 0.1 * dir, 0.66, 0.87, 10),
    // The side where the balls come out.
    puff(outline(dir > 0 ? mouth : flip(mouth)), 1.3, DARK, 0.05 * dir, -0.1, 0.3, 0.05),
  ]);
}
