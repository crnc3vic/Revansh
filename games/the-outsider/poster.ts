import { clay, tint } from "@gamerr/kit/clay";
import type { Poster } from "@gamerr/kit/stage";
import { ConeGeometry, CylinderGeometry, SphereGeometry } from "three";

const WOOL = "#fff6ea";

/** `wolf` has the same wool, but not the same face. */
function sheep(wolf: boolean) {
  const face = wolf ? "#8b8794" : "#3a2f3f";
  return clay(
    ...Array.from({ length: 26 }, (_, i) => {
      // Spread evenly over a ball.
      const y = 1 - (2 * (i + 0.5)) / 26;
      const r = Math.sqrt(1 - y * y);
      const a = i * 2.4;
      const tone = i % 4 === 0 ? "#ece0d0" : WOOL;
      return tint(
        new SphereGeometry(0.3, 10, 8),
        tone,
        Math.cos(a) * r * 0.55,
        0.98 + y * 0.45,
        Math.sin(a) * r * 0.62,
      );
    }),
    tint(new SphereGeometry(0.36, 20, 14).scale(0.9, 1.05, 0.9), face, 0, 1.28, 0.78),
    ...(wolf
      ? [tint(new ConeGeometry(0.2, 0.5, 14).rotateX(Math.PI / 2), face, 0, 1.18, 1.2)]
      : [tint(new SphereGeometry(0.22, 16, 12).scale(1, 0.75, 0.9), face, 0, 1.14, 1.02)]),
    ...(wolf ? [tint(new SphereGeometry(0.08, 10, 8), "#1d0a29", 0, 1.2, 1.44)] : []),
    ...[-1, 1].flatMap((side) => [
      tint(new SphereGeometry(0.11, 14, 10), wolf ? "#ffd23e" : "#fffaf0", side * 0.15, 1.42, 1.05),
      tint(new SphereGeometry(0.055, 10, 8), "#1d0a29", side * 0.14, 1.42, 1.14),
      wolf
        ? tint(new ConeGeometry(0.14, 0.4, 10).rotateZ(side * -0.2), face, side * 0.23, 1.8, 0.72)
        : tint(new SphereGeometry(0.13, 10, 8).scale(1.7, 0.7, 0.5), face, side * 0.42, 1.42, 0.72),
      ...[-0.32, 0.32].map((z) => tint(new CylinderGeometry(0.09, 0.08, 0.5, 10), face, side * 0.27, 0.25, z)),
    ]),
    ...[-0.12, 0, 0.12].map((x) => tint(new SphereGeometry(0.17, 10, 8), WOOL, x, 1.66, 0.68)),
  );
}

/** Three sheep. Look again. */
export const poster: Poster = () =>
  [false, true, false].map((wolf, i) => {
    const one = sheep(wolf);
    one.position.set((i - 1) * 1.45, 0, i === 1 ? 0.5 : -0.4);
    one.rotation.y = (1 - i) * 0.3;
    return one;
  });
