import { clay, tint } from "@gamerr/kit/clay";
import type { Poster } from "@gamerr/kit/stage";
import { BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const PAPER = "#fff1de";
const RED = "#e2492f";
const INK = "#1d0a29";

/** The stamp of the office, a form that it has just caught, and the bell. */
export const poster: Poster = () => {
  const form = clay(
    tint(new BoxGeometry(2.5, 3.1, 0.1), PAPER, 0, 1.55, 0),
    tint(new BoxGeometry(1.6, 0.2, 0.05), INK, -0.2, 2.7, 0.05),
    ...[2.3, 2.05, 1.8].map((y, i) =>
      tint(new BoxGeometry(i === 2 ? 1.2 : 2, 0.09, 0.05), "#b9a3c4", i === 2 ? -0.4 : 0, y, 0.05),
    ),
    // Caught: a ring with a cross.
    tint(new TorusGeometry(0.52, 0.08, 8, 30), RED, 0.35, 0.95, 0.07),
    ...[0.78, -0.78].map((turn) => tint(new BoxGeometry(0.72, 0.14, 0.06).rotateZ(turn), RED, 0.35, 0.95, 0.07)),
  );
  form.rotation.x = -0.12;
  form.position.z = -0.7;
  const stamp = clay(
    tint(new RoundedBoxGeometry(1.25, 0.3, 0.9, 2, 0.07), INK, 0, 0.15, 0),
    tint(new RoundedBoxGeometry(1.35, 0.3, 1, 2, 0.1), "#8a4a2c", 0, 0.42, 0),
    tint(new CylinderGeometry(0.16, 0.26, 0.7, 20), "#8a4a2c", 0, 0.9, 0),
    tint(new SphereGeometry(0.38, 24, 16).scale(1, 0.85, 1), RED, 0, 1.45, 0),
  );
  stamp.position.set(-1.15, 0, 0.75);
  stamp.rotation.y = 0.35;
  const bell = clay(
    tint(new CylinderGeometry(0.58, 0.62, 0.12, 28), INK, 0, 0.06, 0),
    tint(new SphereGeometry(0.5, 26, 12, 0, Math.PI * 2, 0, Math.PI / 2), "#e2ab4e", 0, 0.14, 0),
    tint(new CylinderGeometry(0.07, 0.07, 0.14, 12), INK, 0, 0.7, 0),
    tint(new SphereGeometry(0.1, 12, 8), "#e2ab4e", 0, 0.8, 0),
  );
  bell.position.set(1.05, 0, 0.85);
  return [form, stamp, bell];
};
