import { seatLook } from "@gamerr/kit";
import { clay, tint } from "@gamerr/kit/clay";
import type { Poster } from "@gamerr/kit/stage";
import { BoxGeometry, CapsuleGeometry, CylinderGeometry, SphereGeometry, TorusGeometry } from "three";

const SKIN = "#f0c987";

/** Two snails of the sorting office, with letters on their backs. */
export const poster: Poster = () =>
  [0, 1].map((seat, i) => {
    const { color } = seatLook(seat);
    const snail = clay(
      tint(new CapsuleGeometry(0.24, 1.7, 6, 16).rotateZ(Math.PI / 2).scale(1, 0.8, 1), SKIN, 0.1, 0.2, 0),
      tint(new CapsuleGeometry(0.22, 0.62, 6, 16).rotateZ(-0.25), SKIN, 0.98, 0.6, 0),
      tint(new SphereGeometry(0.3, 20, 14), SKIN, 1.1, 1.05, 0),
      ...[0.13, -0.13].flatMap((z) => [
        tint(new CylinderGeometry(0.035, 0.05, 0.42, 8).rotateZ(-0.2), SKIN, 1.17, 1.42, z),
        tint(new SphereGeometry(0.11, 14, 10), "#fffaf0", 1.23, 1.66, z * 1.2),
        tint(new SphereGeometry(0.055, 10, 8), "#1d0a29", 1.32, 1.67, z * 1.25),
      ]),
      tint(new CylinderGeometry(0.33, 0.33, 0.09, 20), color, 1.06, 1.32, 0),
      tint(new SphereGeometry(0.78, 26, 18).scale(1, 1, 0.62), color, -0.15, 0.98, 0),
      ...[0.56, 0.34, 0.14].flatMap((r) =>
        [0.4, -0.4].map((z) => tint(new TorusGeometry(r, 0.05, 6, 26), "#fff1de", -0.15, 0.98, z * (1.18 - r * 0.45))),
      ),
      tint(new BoxGeometry(0.95, 0.62, 0.07).rotateZ(0.16), "#fff1de", -0.2, 1.98, 0),
      tint(new BoxGeometry(0.6, 0.035, 0.09).rotateZ(-0.42), "#c9a98a", -0.42, 2.03, 0),
      tint(new BoxGeometry(0.6, 0.035, 0.09).rotateZ(0.74), "#c9a98a", 0.02, 2.09, 0),
      tint(new SphereGeometry(0.08, 10, 8), "#e2492f", -0.17, 1.92, 0.04),
    );
    snail.position.set(i === 0 ? -0.3 : 0.35, 0, i === 0 ? 0.75 : -0.75);
    snail.rotation.y = i === 0 ? -0.5 : -2.5;
    return snail;
  });
