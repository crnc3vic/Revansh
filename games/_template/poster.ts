import { seatLook } from "@gamerr/kit";
import { clay, tint } from "@gamerr/kit/clay";
import type { Poster } from "@gamerr/kit/stage";
import { SphereGeometry } from "three";

/** What the lobby shows. Use the figures of your view here. */
export const poster: Poster = () =>
  [0, 1, 2].map((seat) => {
    const ball = clay(tint(new SphereGeometry(0.8, 28, 18), seatLook(seat).color, 0, 0.8, 0));
    ball.position.set((seat - 1) * 1.5, 0, seat === 1 ? 0.6 : 0);
    return ball;
  });
