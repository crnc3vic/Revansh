import { clay, tint } from "@gamerr/kit/clay";
import type { Poster } from "@gamerr/kit/stage";
import { CylinderGeometry, SphereGeometry } from "three";
import { Frog } from "./view/frog.ts";

/** Three frogs. Only one of them gets the lily pad. */
export const poster: Poster = () => {
  const leaf = clay(
    tint(new CylinderGeometry(0.85, 0.8, 0.07, 36, 1, false, 0.3, Math.PI * 2 - 0.6), "#3f7d58", 0, 0.04, 0.35),
    ...Array.from({ length: 7 }, (_, i) => {
      const petal = new SphereGeometry(0.13, 10, 8).scale(0.7, 1.5, 0.35);
      petal.rotateX(0.5).rotateY((i / 7) * Math.PI * 2);
      return tint(petal, "#ff9ec4", 0.75 + Math.sin((i / 7) * 6.28) * 0.1, 0.18, 0.75 + Math.cos((i / 7) * 6.28) * 0.1);
    }),
  );
  leaf.userData.still = true;
  const frogs = [3, 0, 2].map((seat, i) => {
    const { group } = new Frog(seat);
    group.position.set([0, -0.95, 0.95][i] as number, i === 0 ? 0.08 : 0, i === 0 ? 0.35 : -0.35);
    group.rotation.y = -Math.PI / 2 + ([0, 0.5, -0.5][i] as number);
    return group;
  });
  return [leaf, ...frogs];
};
