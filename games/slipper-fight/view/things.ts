import { BoxGeometry, type BufferGeometry, CylinderGeometry, SphereGeometry, TorusGeometry } from "three";
import { PAINT } from "./paint.ts";
import { merge, tint } from "./shapes.ts";

/** A felt slipper along +x. White, so that each copy can have its own colour. */
export function slipperShape(): BufferGeometry {
  return merge([
    tint(new SphereGeometry(0.5, 14, 8).scale(1.2, 0.16, 0.5), "#bdbdbd", 0, -0.08, 0),
    tint(new SphereGeometry(0.5, 14, 8).scale(1.15, 0.2, 0.46), "#ffffff", 0, 0, 0),
    tint(new SphereGeometry(0.34, 12, 9).scale(1.05, 0.9, 0.76), "#d8d8d8", 0.24, 0.07, 0),
    tint(new SphereGeometry(0.13, 8, 6), "#ffffff", 0.36, 0.34, 0),
  ]);
}

/** Pot, barrel and crate: things to hide behind, and to hide as. They stand on y = 0. */
export function guises(): BufferGeometry[] {
  const bush: [number, number, number, number][] = [
    [0, 1.5, 0, 0.62],
    [0.4, 1.25, 0.25, 0.46],
    [-0.38, 1.3, 0.22, 0.48],
    [0.1, 1.25, -0.42, 0.46],
    [-0.15, 1.85, 0.05, 0.42],
  ];
  const pot = merge([
    tint(new CylinderGeometry(0.72, 0.5, 0.85, 16), PAINT.clay, 0, 0.43, 0),
    tint(new CylinderGeometry(0.82, 0.8, 0.2, 16), "#c17a58", 0, 0.88, 0),
    ...bush.map(([x, y, z, r], i) => tint(new SphereGeometry(r, 9, 7), i % 2 ? PAINT.leaf : "#6f8f58", x, y, z)),
    ...Array.from({ length: 9 }, (_, i) => {
      const a = i * 2.4;
      const r = 0.2 + (i / 9) * 0.55;
      return tint(new SphereGeometry(0.12, 6, 5), PAINT.blossom, Math.cos(a) * r, 2.2 - r * 0.75, Math.sin(a) * r);
    }),
  ]);
  const barrel = merge([
    tint(new CylinderGeometry(0.72, 0.84, 0.75, 16), PAINT.wood, 0, 1.12, 0),
    tint(new CylinderGeometry(0.84, 0.72, 0.75, 16), "#7f6040", 0, 0.38, 0),
    ...[0.3, 0.75, 1.2].map((y) =>
      tint(new TorusGeometry(y === 0.75 ? 0.84 : 0.79, 0.055, 5, 20).rotateX(Math.PI / 2), "#59626a", 0, y, 0),
    ),
    tint(new CylinderGeometry(0.62, 0.62, 0.06, 16), "#a5835c", 0, 1.5, 0),
  ]);
  const crate = merge([
    tint(new BoxGeometry(1.45, 1.15, 1.45), "#9b7c56", 0, 0.6, 0),
    ...[0.68, -0.68].flatMap((s) => [
      tint(new BoxGeometry(1.6, 0.2, 0.2), "#b4956c", 0, 1.12, s),
      tint(new BoxGeometry(0.2, 0.2, 1.6), "#b4956c", s, 1.12, 0),
      tint(new BoxGeometry(1.6, 0.2, 0.2), "#b4956c", 0, 0.15, s),
    ]),
    // Lemons.
    ...Array.from({ length: 9 }, (_, i) =>
      tint(
        new SphereGeometry(0.24, 8, 6).scale(1.2, 1, 1),
        i % 3 ? "#d9c069" : "#c9ad55",
        ((i % 3) - 1) * 0.4,
        1.24 + (i % 2) * 0.05,
        (Math.floor(i / 3) - 1) * 0.4,
      ),
    ),
  ]);
  return [pot, barrel, crate];
}

export function jarShape(): BufferGeometry {
  return merge([
    tint(new CylinderGeometry(0.5, 0.5, 0.8, 14), "#c9573f", 0, 0.45, 0),
    tint(new CylinderGeometry(0.4, 0.5, 0.16, 14), "#e4ddcf", 0, 0.92, 0),
    tint(new CylinderGeometry(0.54, 0.46, 0.22, 14), "#f3ead6", 0, 1.08, 0),
    tint(new CylinderGeometry(0.51, 0.51, 0.34, 14), "#fff3da", 0, 0.42, 0),
  ]);
}
