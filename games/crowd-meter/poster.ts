import { clay, tint } from "@gamerr/kit/clay";
import type { Poster } from "@gamerr/kit/stage";
import { BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry } from "three";
import { SIDE_COLORS } from "./view/hall.ts";

const WOOD = "#6e3d2a";

/** The dial of the hall, with two of the hundred wooden people. */
export const poster: Poster = () => {
  const part = Math.PI / SIDE_COLORS.length;
  const dial = clay(
    ...SIDE_COLORS.map((color, i) =>
      tint(new TorusGeometry(1.35, 0.32, 12, 18, part).rotateZ(Math.PI - (i + 1) * part), color, 0, 0.3, 0),
    ),
    tint(new BoxGeometry(3.7, 0.32, 0.9), WOOD, 0, 0.16, 0),
    tint(new BoxGeometry(0.1, 1.3, 0.1).translate(0, 0.65, 0).rotateZ(-0.5), "#fff1de", 0, 0.32, 0.3),
    tint(new SphereGeometry(0.2, 18, 12), "#e2ab4e", 0, 0.36, 0.3),
  );
  const people = [-1, 1].map((side) => {
    const color = side < 0 ? "#2f7fd6" : "#ee6a2c";
    const person = clay(
      tint(new CylinderGeometry(0.2, 0.32, 0.75, 18), color, 0, 0.38, 0),
      tint(new SphereGeometry(0.27, 18, 14), "#e2b47c", 0, 0.98, 0),
      ...[-0.09, 0.09].map((x) => tint(new SphereGeometry(0.035, 8, 6), "#1d1114", x, 1.02, 0.25)),
      tint(new BoxGeometry(0.62, 0.42, 0.05), "#fff1de", side * 0.1, 1.62, 0.1),
      tint(new BoxGeometry(0.05, 0.75, 0.05), WOOD, side * 0.24, 1.1, 0.1),
      tint(new BoxGeometry(0.34, 0.09, 0.03), color, side * 0.1, 1.62, 0.13),
      ...(side < 0 ? [] : [tint(new BoxGeometry(0.09, 0.3, 0.03), color, side * 0.1, 1.62, 0.13)]),
    );
    person.position.set(side * 1.25, 0, 0.95);
    return person;
  });
  return [dial, ...people];
};
