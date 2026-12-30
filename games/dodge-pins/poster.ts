import type { Poster } from "@gamerr/kit/stage";
import { Mesh, MeshPhongMaterial, Scene, SphereGeometry } from "three";
import { Faces, lacquer, pinGeometry } from "./view/figures.ts";
import { ballTexture } from "./view/paint.ts";

/** Two pins that have seen the ball. */
export const poster: Poster = () => {
  const pins = [5, 2].map((seat, i) => {
    const group = new Scene();
    const body = new Mesh(pinGeometry(seat), lacquer());
    group.add(body);
    const faces = new Faces(group);
    faces.draw(body, { x: i ? -0.8 : 0.9, y: -0.6, fear: 1, joy: 0, dizzy: false, time: i });
    faces.finish();
    group.position.set(i ? 0.43 : -0.43, 0, -0.45);
    return group;
  });
  const ball = new Mesh(
    new SphereGeometry(0.4, 32, 20),
    new MeshPhongMaterial({ map: ballTexture(0), shininess: 100, specular: "#9a9a9a" }),
  );
  ball.rotation.x = 0.25;
  ball.position.set(0, 0.4, 0.5);
  return [ball, ...pins];
};
