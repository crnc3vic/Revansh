import { clay, tint } from "@gamerr/kit/clay";
import type { Poster } from "@gamerr/kit/stage";
import { BoxGeometry, CylinderGeometry, ExtrudeGeometry, Shape, SphereGeometry, TorusGeometry } from "three";

const INK = "#1d0a29";

function mask(happy: boolean) {
  const face = new Shape();
  face.moveTo(-0.95, 1).quadraticCurveTo(0, 1.25, 0.95, 1).quadraticCurveTo(1.05, -0.5, 0, -1.25);
  face.quadraticCurveTo(-1.05, -0.5, -0.95, 1);
  const lips = new Shape();
  const up = happy ? 1 : -1;
  lips.moveTo(-0.5, 0.22 * up).quadraticCurveTo(0, -0.05 * up, 0.5, 0.22 * up);
  lips.quadraticCurveTo(0, -0.75 * up, -0.5, 0.22 * up);
  const flat = { depth: 0.04, bevelSize: 0.02, bevelThickness: 0.02 };
  return clay(
    tint(
      new ExtrudeGeometry(face, { depth: 0.12, bevelSize: 0.14, bevelThickness: 0.16, bevelSegments: 5 }),
      happy ? "#ffc42e" : "#4aa3df",
      0,
      1.35,
      0,
    ),
    ...[-0.42, 0.42].flatMap((x) => [
      tint(new SphereGeometry(0.2, 16, 12).scale(1.2, 0.7, 0.3), INK, x, 1.75, 0.27),
      tint(new BoxGeometry(0.5, 0.1, 0.1).rotateZ(Math.sign(x) * (happy ? -0.2 : -0.5)), INK, x, 2.1, 0.28),
    ]),
    tint(new ExtrudeGeometry(lips, flat), INK, 0, happy ? 1.05 : 0.85, 0.27),
  );
}

/** The two masks of the village theatre, and the hat with the cards. */
export const poster: Poster = () => {
  const masks = [true, false].map((happy, i) => {
    const one = mask(happy);
    one.position.set(i === 0 ? -1.05 : 1.05, i === 0 ? 0.55 : 0.3, -0.2);
    one.rotation.set(0, i === 0 ? 0.25 : -0.25, i === 0 ? 0.14 : -0.14);
    return one;
  });
  const hat = clay(
    tint(new CylinderGeometry(0.62, 0.5, 0.85, 28, 1, true), "#2a1f33", 0, 0.46, 0),
    tint(new CylinderGeometry(0.5, 0.5, 0.06, 28), "#2a1f33", 0, 0.05, 0),
    tint(new CylinderGeometry(0.6, 0.6, 0.02, 28), "#120a18", 0, 0.8, 0),
    tint(new TorusGeometry(0.78, 0.1, 8, 32).rotateX(Math.PI / 2).scale(1, 0.5, 1), "#3a2c47", 0, 0.88, 0),
    tint(new CylinderGeometry(0.58, 0.55, 0.16, 28, 1, true), "#e8483f", 0, 0.24, 0),
    ...[-0.25, 0.05, 0.3].map((x, i) =>
      tint(
        new BoxGeometry(0.42, 0.6, 0.03).rotateZ(-x * 1.4),
        ["#fff1de", "#e8483f", "#fff1de"][i] as string,
        x,
        1.1,
        0,
      ),
    ),
  );
  hat.position.z = 0.95;
  return [hat, ...masks];
};
