import { clay, tint } from "@gamerr/kit/clay";
import type { Poster } from "@gamerr/kit/stage";
import { BoxGeometry, CylinderGeometry, SphereGeometry } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const KNOB = "#fff1de";
const BRASS = "#e2ab4e";

/** The old radio, tuned to something between hot and cold. */
export const poster: Poster = () => [
  clay(
    tint(new RoundedBoxGeometry(3.6, 2.1, 1.2, 4, 0.3), "#8a4a2c", 0, 1.2, 0),
    tint(new RoundedBoxGeometry(3.3, 1.8, 0.2, 3, 0.08), "#5f2f1c", 0, 1.2, 0.56),
    // The scale, from cold to hot, with the needle.
    ...["#4fa3e0", "#8fd0d8", "#ffe2a0", "#ff9a4a", "#e8492e"].map((color, i) =>
      tint(new BoxGeometry(0.57, 0.5, 0.06), color, (i - 2) * 0.57, 1.62, 0.66),
    ),
    tint(new BoxGeometry(0.07, 0.68, 0.06), "#1d0a29", 0.42, 1.62, 0.71),
    ...Array.from({ length: 9 }, (_, i) =>
      tint(new CylinderGeometry(0.035, 0.035, 1.3, 8).rotateZ(Math.PI / 2), BRASS, 0, 0.5 + i * 0.085, 0.68),
    ),
    ...[-1.22, 1.22].flatMap((x) => [
      tint(new CylinderGeometry(0.31, 0.35, 0.26, 24).rotateX(Math.PI / 2), KNOB, x, 0.82, 0.76),
      tint(new BoxGeometry(0.06, 0.26, 0.05), "#5f2f1c", x + (x < 0 ? -0.05 : 0.05), 0.94, 0.9),
      tint(new CylinderGeometry(0.12, 0.09, 0.2, 12), "#2a1610", x, 0.1, 0.2),
    ]),
    tint(new CylinderGeometry(0.035, 0.045, 1.5, 8).translate(0, 0.75, 0).rotateZ(-0.45), BRASS, 1, 2.2, -0.3),
    tint(new SphereGeometry(0.1, 12, 8), "#ff6b3d", 1.65, 3.56, -0.3),
  ),
];
