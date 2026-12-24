import { clay, tint } from "@gamerr/kit/clay";
import type { Poster } from "@gamerr/kit/stage";
import { CapsuleGeometry, ConeGeometry, CylinderGeometry, SphereGeometry, TorusGeometry } from "three";

const YELLOW = "#ffc42e";
const BRASS = "#e2892e";

/** The submarine that dives to the right number, and the fish that knew it. */
export const poster: Poster = () => {
  const submarine = clay(
    tint(new CapsuleGeometry(0.85, 1.7, 10, 28).rotateZ(Math.PI / 2), YELLOW, 0, 1.3, 0),
    tint(new CylinderGeometry(0.42, 0.52, 0.65, 24), YELLOW, -0.1, 2.3, 0),
    tint(new CylinderGeometry(0.47, 0.47, 0.1, 24), BRASS, -0.1, 2.64, 0),
    tint(new CylinderGeometry(0.06, 0.06, 0.75, 8), BRASS, 0.08, 2.95, 0),
    tint(new CylinderGeometry(0.08, 0.08, 0.32, 10).rotateZ(Math.PI / 2), BRASS, 0.2, 3.32, 0),
    ...[-0.85, 0, 0.85].flatMap((x) => [
      tint(new TorusGeometry(0.29, 0.075, 10, 24), BRASS, x, 1.42, 0.8),
      tint(new SphereGeometry(0.27, 18, 10).scale(1, 1, 0.35), "#9be7f2", x, 1.42, 0.8),
    ]),
    tint(new CylinderGeometry(0.14, 0.2, 0.35, 12).rotateZ(Math.PI / 2), BRASS, -1.8, 1.3, 0),
    ...[0, 1, 2, 3].map((i) =>
      tint(
        new SphereGeometry(0.2, 10, 8)
          .scale(0.25, 1.7, 0.8)
          .translate(0, 0.34, 0)
          .rotateX((i * Math.PI) / 2 + 0.4),
        "#e2492f",
        -2,
        1.3,
        0,
      ),
    ),
    tint(new ConeGeometry(0.2, 0.42, 16).rotateZ(-Math.PI / 2), "#fff6c9", 1.78, 1.05, 0),
  );
  submarine.rotation.y = -0.35;
  const fish = clay(
    tint(new SphereGeometry(0.4, 18, 12).scale(1.25, 0.9, 0.6), "#ff6b3d"),
    tint(new ConeGeometry(0.32, 0.45, 12).rotateZ(-Math.PI / 2).scale(1, 1, 0.35), "#ff6b3d", -0.6, 0, 0),
    ...[-1, 1].flatMap((side) => [
      tint(new SphereGeometry(0.12, 12, 10), "#fffaf0", 0.26, 0.1, side * 0.17),
      tint(new SphereGeometry(0.06, 10, 8), "#1d0a29", 0.3, 0.1, side * 0.26),
    ]),
  );
  fish.position.set(1.5, 0.45, 1.4);
  fish.rotation.y = Math.PI + 0.4;
  return [submarine, fish];
};
