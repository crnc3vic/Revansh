import type { Poster } from "@gamerr/kit/stage";
import { Mesh, MeshLambertMaterial } from "three";
import { buildGranny } from "./view/granny.ts";
import { slipperShape } from "./view/things.ts";

/** Two grandmas and a slipper that is not on anybody's foot. */
export const poster: Poster = () => {
  const slipper = new Mesh(slipperShape(), new MeshLambertMaterial({ vertexColors: true }));
  slipper.scale.setScalar(1.5);
  slipper.position.set(0, 2.9, 0.4);
  slipper.rotation.set(0.9, 0.4, 0.5);
  const grannies = [0, 1].map((seat, i) => {
    const { group, halo, crown, gold } = buildGranny(seat, null);
    halo.visible = crown.visible = gold.visible = false;
    group.position.x = i === 0 ? -1.15 : 1.15;
    group.rotation.y = -Math.PI / 2 + (i === 0 ? 0.45 : -0.45);
    return group;
  });
  return [slipper, ...grannies];
};
