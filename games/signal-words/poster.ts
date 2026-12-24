import { clay, tint } from "@gamerr/kit/clay";
import type { Poster } from "@gamerr/kit/stage";
import { BoxGeometry, ConeGeometry, CylinderGeometry, SphereGeometry } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const DARK = "#2a1f33";
const BRASS = "#e2ab4e";

function engine(color: string) {
  return clay(
    tint(new CylinderGeometry(0.62, 0.62, 2.2, 26).rotateX(Math.PI / 2), color, 0, 1.25, 0.35),
    tint(new CylinderGeometry(0.66, 0.66, 0.14, 26).rotateX(Math.PI / 2), BRASS, 0, 1.25, 1.42),
    tint(new CylinderGeometry(0.5, 0.5, 0.1, 26).rotateX(Math.PI / 2), DARK, 0, 1.25, 1.5),
    tint(new SphereGeometry(0.17, 14, 10), "#fff6c9", 0, 1.25, 1.56),
    tint(new RoundedBoxGeometry(1.5, 1.75, 1.2, 2, 0.1), color, 0, 1.55, -1.1),
    tint(new RoundedBoxGeometry(1.75, 0.16, 1.45, 2, 0.06), DARK, 0, 2.48, -1.1),
    ...[-0.4, 0.4].map((x) => tint(new BoxGeometry(0.45, 0.5, 0.06), "#ffe2a0", x, 1.95, -0.5)),
    tint(new CylinderGeometry(0.17, 0.2, 0.7, 16), DARK, 0, 2.1, 1),
    tint(new CylinderGeometry(0.3, 0.19, 0.25, 16), BRASS, 0, 2.5, 1),
    tint(new SphereGeometry(0.24, 16, 10), BRASS, 0, 1.86, 0.2),
    tint(new BoxGeometry(1.35, 0.3, 3.2), DARK, 0, 0.58, 0),
    tint(new ConeGeometry(0.78, 0.6, 4).rotateY(Math.PI / 4).scale(1, 1, 0.8), "#e2492f", 0, 0.32, 1.65),
    ...[-0.72, 0.72].flatMap((x) =>
      [-1.05, 0, 0.95].flatMap((z) => [
        tint(new CylinderGeometry(0.42, 0.42, 0.16, 20).rotateZ(Math.PI / 2), "#1b1420", x, 0.42, z),
        tint(new CylinderGeometry(0.14, 0.14, 0.2, 12).rotateZ(Math.PI / 2), BRASS, x, 0.42, z),
      ]),
    ),
  );
}

/** Two trains that wait for one word. */
export const poster: Poster = () =>
  ["#2f6fed", "#e2492f"].map((color, i) => {
    const train = engine(color);
    train.position.x = i === 0 ? -1.05 : 1.05;
    train.rotation.y = i === 0 ? 0.42 : -0.42;
    return train;
  });
