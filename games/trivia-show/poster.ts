import type { Poster } from "@gamerr/kit/stage";
import { CanvasTexture } from "three";
import { Bulb } from "./view/bulb.ts";

function soft(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const c = canvas.getContext("2d") as CanvasRenderingContext2D;
  const light = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  light.addColorStop(0, "rgb(255 255 255 / 0.7)");
  light.addColorStop(1, "rgb(255 255 255 / 0)");
  c.fillStyle = light;
  c.fillRect(0, 0, 64, 64);
  return new CanvasTexture(canvas);
}

/** Three light bulbs. Two of them have an idea. */
export const poster: Poster = () =>
  [2, 0, 5].map((seat, i) => {
    const bulb = new Bulb(seat, 0, 1, soft());
    bulb.wanted = i === 1 ? 0.25 : 1;
    for (let n = 0; n < 30; n++) bulb.update(0.05, 0, true);
    bulb.group.position.set((i - 1) * 2, 0, i === 1 ? 0.9 : -0.4);
    return bulb.group;
  });
