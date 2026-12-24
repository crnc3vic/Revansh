import type { Poster } from "@gamerr/kit/stage";
import { Group, Quaternion, Scene, Vector3 } from "three";
import { AxeSet, lean } from "./view/axes.ts";
import { TargetModel } from "./view/yard.ts";

/** A slice of wood with three axes in it. */
export const poster: Poster = () => {
  const [disc] = new TargetModel(0, 1).discs;
  const all = new Group();
  if (disc) all.add(disc);
  for (const [seat, x, y] of [
    [0, -1.3, 0.9],
    [1, 1.2, 1.5],
    [2, 0.5, -0.5],
  ] as const) {
    const scene = new Scene();
    const axes = new AxeSet(scene, seat, false);
    axes.begin();
    axes.add(new Vector3(x, y, -0.05), lean(seat, new Quaternion()), 0.62, seat === 2, new Quaternion());
    axes.finish();
    all.add(scene);
  }
  return [all];
};
