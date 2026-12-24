import type { Poster } from "@gamerr/kit/stage";
import { buildCar } from "./view/car.ts";

/** Three enamel cars that want through the same corner. */
export const poster: Poster = () =>
  [0, 1, 2].map((seat, i) => {
    const { group, beam } = buildCar(seat);
    beam.visible = false;
    group.position.set([0.9, -1.3, 0.6][i] as number, 0, [2.2, 0, -2.2][i] as number);
    group.rotation.y = -0.75 + i * 0.12;
    return group;
  });
