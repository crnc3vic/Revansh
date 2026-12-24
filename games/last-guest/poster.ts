import { seatLook } from "@gamerr/kit";
import { clay, tint } from "@gamerr/kit/clay";
import type { Poster } from "@gamerr/kit/stage";
import { BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const BRASS = "#e2ab4e";

/** Two suitcases that still live, and one guest who does not. */
export const poster: Poster = () => {
  const cases = [0, 1].map((seat, i) => {
    const { color } = seatLook(seat);
    const one = clay(
      tint(new RoundedBoxGeometry(1.5, 1.15, 0.62, 3, 0.14), color, 0, 0.85, 0),
      ...[-0.45, 0.45].map((x) => tint(new BoxGeometry(0.14, 1.18, 0.66), "#5b3322", x, 0.85, 0)),
      tint(new TorusGeometry(0.22, 0.05, 8, 18, Math.PI), "#5b3322", 0, 1.42, 0),
      ...[-0.22, 0.22].flatMap((x) => [
        tint(new SphereGeometry(0.17, 16, 12), "#fffaf0", x, 1, 0.3),
        tint(new SphereGeometry(0.08, 12, 8), "#1d0a29", x, 0.98, 0.44),
        tint(new CylinderGeometry(0.06, 0.06, 0.32, 10), "#1d0a29", x * 1.4, 0.16, 0),
        tint(new SphereGeometry(0.13, 12, 8).scale(1, 0.6, 1.5), BRASS, x * 1.4, 0.07, 0.07),
      ]),
      tint(new TorusGeometry(0.14, 0.035, 6, 14, Math.PI), "#1d0a29", 0, 0.62, 0.32),
    );
    one.position.set(i === 0 ? -1.05 : 1.05, 0, 0.5);
    one.rotation.y = i === 0 ? 0.3 : -0.3;
    return one;
  });
  const ghost = clay(
    tint(new SphereGeometry(0.62, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), "#e9f4ff", 0, 1.5, 0),
    tint(new CylinderGeometry(0.62, 0.74, 1.15, 24), "#e9f4ff", 0, 0.93, 0),
    ...Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2;
      return tint(new SphereGeometry(0.25, 10, 8), "#e9f4ff", Math.cos(a) * 0.52, 0.36, Math.sin(a) * 0.52);
    }),
    ...[-0.2, 0.2].map((x) => tint(new SphereGeometry(0.11, 12, 10).scale(1, 1.4, 0.6), "#1d0a29", x, 1.55, 0.56)),
    tint(new SphereGeometry(0.12, 12, 10).scale(1, 1.3, 0.5), "#1d0a29", 0, 1.18, 0.65),
  );
  ghost.position.set(0, 0.9, -0.7);
  return [ghost, ...cases];
};
