import { seatLook } from "@gamerr/kit";
import { clay, tint } from "@gamerr/kit/clay";
import type { Poster } from "@gamerr/kit/stage";
import { BoxGeometry, ConeGeometry, CylinderGeometry, Mesh, MeshPhongMaterial, SphereGeometry } from "three";
import { RULES } from "./sim/rules.ts";
import { ballTexture } from "./view/paint.ts";
import { pin, spool } from "./view/shapes.ts";

/** Balls on a green of felt, between a spool and a pin. */
export const poster: Poster = () => {
  const paint = () => new MeshPhongMaterial({ vertexColors: true, shininess: 40 });
  const green = clay(
    tint(new CylinderGeometry(2.6, 2.7, 0.24, 48), "#4f9a6a", 0, 0.12, 0),
    tint(new CylinderGeometry(0.72, 0.72, 0.03, 28), "#1d1620", 0.9, 0.25, 0.9),
    tint(new CylinderGeometry(0.05, 0.05, 2.9, 8), "#fff1de", 0.9, 1.7, 0.7),
    tint(new ConeGeometry(0.42, 1, 3).rotateZ(-Math.PI / 2).scale(1, 1, 0.1), "#e2492f", 1.42, 2.75, 0.7),
    tint(new BoxGeometry(0.1, 0.1, 0.1), "#fff1de", 0.9, 3.15, 0.7),
  );
  const things = [new Mesh(spool("#e58c3a"), paint()), new Mesh(pin("#38c6c0", 1.7), paint())];
  things[0]?.position.set(-1.5, 0.24, -0.9);
  things[1]?.position.set(0.1, 0.24, -1.6);
  green.add(...things);
  green.userData.still = true;
  const balls = [0, 1, 2].map((seat, i) => {
    const ball = new Mesh(
      new SphereGeometry(RULES.ball, 24, 16),
      new MeshPhongMaterial({ map: ballTexture(seatLook(seat)), shininess: 85, specular: "#8a8a8a" }),
    );
    ball.rotation.set(0.2, -Math.PI / 2, 0);
    ball.position.set([-0.55, -1.75, -0.1][i] as number, 0.24 + RULES.ball, [1.55, 0.6, 0.1][i] as number);
    return ball;
  });
  return [green, ...balls];
};
