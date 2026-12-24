import type { Poster } from "@gamerr/kit/stage";
import { buildHippo } from "./view/hippo.ts";

/** Three hippos in swim rings, about to barge. */
export const poster: Poster = () =>
  [0, 5, 2].map((seat, i) => {
    const { group, body, halo, crown } = buildHippo(seat);
    halo.visible = false;
    crown.visible = i === 0;
    body.rotation.z = i === 0 ? 0 : 0.12;
    group.position.set([0, -1.35, 1.35][i] as number, 0, i === 0 ? 1.1 : -0.8);
    group.rotation.y = -Math.PI / 2 + ([0, 0.7, -0.7][i] as number);
    return group;
  });
