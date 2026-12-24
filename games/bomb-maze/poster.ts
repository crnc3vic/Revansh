import { clay, tint } from "@gamerr/kit/clay";
import type { Poster } from "@gamerr/kit/stage";
import { CylinderGeometry, SphereGeometry, TorusGeometry } from "three";
import { buildCrown, Person } from "./view/people.ts";

/** Matchstick people around a firework that is already lit. */
export const poster: Poster = () => {
  const bomb = clay(
    tint(new SphereGeometry(0.42, 26, 18), "#2b2440", 0, 0.42, 0),
    tint(new CylinderGeometry(0.13, 0.15, 0.13, 14), "#e2ab4e", 0, 0.86, 0),
    tint(new TorusGeometry(0.17, 0.03, 6, 14, Math.PI * 0.75), "#ecd2a0", 0.17, 0.92, 0),
    tint(new SphereGeometry(0.09, 10, 8), "#ff6b3d", 0.31, 1.04, 0),
    tint(new SphereGeometry(0.05, 8, 6), "#ffe08a", 0.31, 1.04, 0.07),
    tint(new TorusGeometry(0.42, 0.035, 6, 28).rotateX(Math.PI / 2), "#ff6b3d", 0, 0.42, 0),
  );
  bomb.position.z = 0.3;
  const people = [0, 1].map((seat, i) => {
    const { group } = new Person(seat);
    // The parcel and the ring belong to a match.
    for (const part of [group.children[0]?.children[1], group.children.at(-1)]) if (part) part.visible = false;
    group.position.set(i === 0 ? -0.95 : 0.95, 0, -0.1);
    group.rotation.y = -Math.PI / 2 + (i === 0 ? 0.5 : -0.5);
    if (i === 0) {
      const crown = buildCrown();
      crown.position.y = 1.36;
      group.add(crown);
    }
    return group;
  });
  return [bomb, ...people];
};
