import type { Poster } from "@gamerr/kit/stage";
import { Mesh, MeshPhongMaterial, SphereGeometry } from "three";
import { PINS } from "./sim/rules.ts";
import { pinShape } from "./view/bodies.ts";
import { ballTexture } from "./view/paint.ts";

/** Pins, and a ball that is about to change that. */
export const poster: Poster = () => {
  const pins = [
    [0, -0.02],
    [-0.17, -0.2],
    [0.17, -0.2],
    [0, -0.38],
  ].map(([x = 0, z = 0]) => {
    const pin = new Mesh(pinShape(false), new MeshPhongMaterial({ vertexColors: true, shininess: 60 }));
    pin.position.set(x, PINS.tall / 2, z);
    return pin;
  });
  const ball = new Mesh(
    new SphereGeometry(PINS.ballRadius, 30, 20),
    new MeshPhongMaterial({ map: ballTexture(0), shininess: 110, specular: "#b5b5b5" }),
  );
  ball.rotation.set(-0.4, -Math.PI / 2, 0, "YXZ");
  ball.position.set(-0.24, PINS.ballRadius, 0.24);
  return [ball, ...pins];
};
