import { createRng, rand } from "@gamerr/kit";
import { CanvasTexture, SRGBColorSpace, type Texture } from "three";
import { type BlockMap, FIELD, type Rect } from "../sim/maps.ts";

/** An island at noon: pale stone, burnt clay, pine green and a deep sea. Players are brighter than all of it. */
export const PAINT = {
  stone: "#cbb896",
  stoneDark: "#96836a",
  grout: "#8a775d",
  paving: "#b9a582",
  clay: "#b9532f",
  wood: "#c08a4c",
  bark: "#73492c",
  darkWood: "#4e3423",
  iron: "#3b4247",
  sea: "#12617d",
  deep: "#0b4763",
  foam: "#d9efe6",
  leaf: "#5b7146",
  pine: "#2f4f3d",
  olive: "#87916a",
  lavender: "#7d6ba8",
  bloom: "#c8397c",
  cream: "#f6ead0",
  ink: "#1d2a30",
} as const;

/** The three doors. Each has its own sign as well. */
export const DOORS = ["#1d7f86", "#d99a1c", "#8e2f3f"] as const;

/** The ground that the texture covers. */
export const GROUND: Rect = { x: 0, z: 4.4, w: 32, d: 12 };
const PX = 32;

/** Worn paving stones, with the shade that houses and stands leave on them. */
export function paving(map: BlockMap): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = GROUND.w * 2 * PX;
  canvas.height = GROUND.d * 2 * PX;
  const g = canvas.getContext("2d") as CanvasRenderingContext2D;
  const px = (x: number) => (x - GROUND.x + GROUND.w) * PX;
  const pz = (z: number) => (z - GROUND.z + GROUND.d) * PX;
  const rng = createRng(map.id.length * 77 + map.pier);
  g.fillStyle = PAINT.grout;
  g.fillRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; ) {
    const h = 26 + rand(rng) * 16;
    for (let x = -rand(rng) * 40; x < canvas.width; ) {
      const w = 34 + rand(rng) * 44;
      const light = 60 + rand(rng) * 9;
      g.fillStyle = `hsl(${36 + rand(rng) * 7} ${24 + rand(rng) * 9}% ${light}%)`;
      g.beginPath();
      g.roundRect(x + 1.5, y + 1.5, w - 3, h - 3, 6);
      g.fill();
      if (rand(rng) < 0.22) {
        g.fillStyle = "rgb(110 86 58 / 0.13)";
        g.fillRect(x + 4 + rand(rng) * w * 0.4, y + 4, w * 0.4, h * 0.5);
      }
      x += w;
    }
    y += h;
  }
  // Big soft patches, so that the ground is not one even grey.
  for (let i = 0; i < 34; i++) {
    const x = rand(rng) * canvas.width;
    const y = rand(rng) * canvas.height;
    const r = 120 + rand(rng) * 240;
    const patch = g.createRadialGradient(x, y, 0, x, y, r);
    const warm = i % 2 === 0;
    patch.addColorStop(0, warm ? "rgb(255 226 170 / 0.16)" : "rgb(86 74 70 / 0.16)");
    patch.addColorStop(1, "rgb(128 110 90 / 0)");
    g.fillStyle = patch;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const shade = (r: Rect, grow: number, strength: number) => {
    g.save();
    g.shadowColor = `rgb(48 32 30 / ${strength})`;
    g.shadowBlur = 34;
    g.fillStyle = "rgb(70 52 44)";
    g.fillRect(px(r.x - r.w - grow), pz(r.z - r.d - grow), (r.w + grow) * 2 * PX, (r.d + grow) * 2 * PX);
    g.restore();
  };
  for (const r of [...map.plots, ...map.stands, map.saw, ...map.walls]) shade(r, -0.15, 0.75);
  // Earth beds along the sides and in front.
  g.fillStyle = "#6f5a3d";
  g.fillRect(0, 0, px(FIELD.left - 0.4), canvas.height);
  g.fillRect(px(FIELD.right + 0.4), 0, canvas.width, canvas.height);
  g.fillRect(0, pz(FIELD.front + 0.5), canvas.width, canvas.height);
  for (let i = 0; i < 1500; i++) {
    const side = i % 3;
    const x =
      side === 0
        ? rand(rng) * px(FIELD.left - 0.6)
        : side === 1
          ? px(FIELD.right + 0.6) + rand(rng) * 340
          : rand(rng) * canvas.width;
    const y = side === 2 ? pz(FIELD.front + 0.7) + rand(rng) * 200 : rand(rng) * canvas.height;
    g.fillStyle = ["#5c6b3a", "#7a7d48", "#83694a", "#4f5c34"][i % 4] as string;
    g.beginPath();
    g.ellipse(x, y, 5 + rand(rng) * 14, 3 + rand(rng) * 7, rand(rng) * 3, 0, 7);
    g.fill();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** A round white spot. `edge` is how far out it starts to fade, 0 to 1. */
export function softSpot(edge = 0): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const g = canvas.getContext("2d") as CanvasRenderingContext2D;
  const fade = g.createRadialGradient(32, 32, 2 + edge * 28, 32, 32, 32);
  fade.addColorStop(0, "rgb(255 255 255 / 1)");
  fade.addColorStop(0.5, "rgb(255 255 255 / 0.55)");
  fade.addColorStop(1, "rgb(255 255 255 / 0)");
  g.fillStyle = fade;
  g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(canvas);
}
