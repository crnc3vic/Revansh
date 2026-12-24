import type { Poster } from "@gamerr/kit/stage";
import { buildPerson } from "./view/person.ts";

/** Two people in raincoats who hang from their umbrellas. */
export const poster: Poster = () =>
  [0, 2].map((seat, i) => {
    const { group, arm, closed } = buildPerson(seat);
    closed.visible = false;
    arm.position.set(i === 0 ? 0.75 : -0.75, 1.7, 0.3);
    arm.rotation.z = Math.PI / 2 + (i === 0 ? 0.12 : -0.12);
    group.position.set(i === 0 ? -1.6 : 1.6, i === 0 ? 0 : 0.7, i === 0 ? 0.6 : -0.6);
    group.rotation.y = i === 0 ? 0.25 : -0.25;
    return group;
  });
