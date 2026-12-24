import type { Poster } from "@gamerr/kit/stage";
import { Mesh } from "three";
import { feltMaterial, feltTexture } from "./view/felt.ts";
import { Sock, Wool } from "./view/sock.ts";
import { THINGS } from "./view/things.ts";

/** Two socks beside a laundry basket. */
export const poster: Poster = () => {
  const basket = new Mesh(THINGS.basket(), feltMaterial(feltTexture()));
  basket.scale.setScalar(0.74);
  basket.position.set(0, 0.74, -0.7);
  const wool = new Wool();
  const socks = [0, 1].map((seat, i) => {
    const { group } = new Sock(seat, wool, false);
    // The crossed eyes are for those who have fallen.
    const [, open, cross] = group.children;
    open?.position.set(0, 1.02, 0.25);
    if (cross) cross.visible = false;
    group.position.set(i === 0 ? -0.82 : 0.82, 0, 0.5);
    if (i === 1) group.scale.x = -1;
    return group;
  });
  return [basket, ...socks];
};
