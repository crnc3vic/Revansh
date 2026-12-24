import type { Poster } from "@gamerr/kit/stage";
import { Mesh, MeshLambertMaterial } from "three";
import { buildCrab } from "./view/crab.ts";
import { oldHouse } from "./view/house.ts";

/** Two crabs in paper hats in front of the house that they have built. */
export const poster: Poster = () => {
  const paint = () => new MeshLambertMaterial({ vertexColors: true });
  const house = new Mesh(oldHouse(3, 1), paint());
  house.position.z = -1.6;
  const crabs = [0, 1].map((seat, i) => {
    const { group } = buildCrab(seat, paint(), false);
    group.scale.setScalar(1.15);
    group.position.set(i === 0 ? -1.7 : 1.7, 0, 1.7);
    group.rotation.y = -Math.PI / 2 + (i === 0 ? 0.45 : -0.45);
    return group;
  });
  return [house, ...crabs];
};
