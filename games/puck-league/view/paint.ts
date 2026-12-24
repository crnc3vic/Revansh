import { createRng, type Rng, randRange } from "@gamerr/kit";
import { CanvasTexture, MirroredRepeatWrapping, SRGBColorSpace } from "three";
import { RULES } from "../sim/rules.ts";

const PER_UNIT = 46;
export const BRASS = "#d9a441";
export const IVORY = "#fff1d6";
export const EBONY = "#1a1413";

const NIGHT = ["#1c4a68", "#25597a", "#173d57", "#2f6888"];
const DAY = ["#b5793f", "#a66b34", "#c48a4e", "#985e2c"];

/** The table top as one picture: two suns of veneer that start at the gates, with brass lines. */
export function tableTop(): CanvasTexture {
  const { halfX, halfZ } = RULES;
  const canvas = document.createElement("canvas");
  canvas.width = halfX * 2 * PER_UNIT;
  canvas.height = halfZ * 2 * PER_UNIT;
  const g = canvas.getContext("2d") as CanvasRenderingContext2D;
  g.scale(PER_UNIT, PER_UNIT);
  g.translate(halfX, halfZ);
  const rng = createRng(5);
  for (const side of [-1, 1]) {
    g.save();
    g.beginPath();
    g.rect(side < 0 ? -halfX : 0, -halfZ, halfX, halfZ * 2);
    g.clip();
    rays(g, side, side < 0 ? NIGHT : DAY, rng);
    g.restore();
  }
  lines(g);
  // The lamp hangs over the middle, so the corners are darker.
  const shade = g.createRadialGradient(0, 0, 8, 0, 0, 27);
  shade.addColorStop(0, "rgba(20,10,5,0)");
  shade.addColorStop(1, "rgba(16,8,8,0.62)");
  g.fillStyle = shade;
  g.fillRect(-halfX, -halfZ, halfX * 2, halfZ * 2);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function rays(g: CanvasRenderingContext2D, side: number, tones: string[], rng: Rng): void {
  const count = 13;
  g.translate(side * (RULES.halfX + 3), 0);
  g.scale(-side, 1);
  for (let i = 0; i < count; i++) {
    const from = ((i / count) * 2 - 1) * 1.45;
    const to = (((i + 1) / count) * 2 - 1) * 1.45;
    g.save();
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.cos(from) * 60, Math.sin(from) * 60);
    g.lineTo(Math.cos(to) * 60, Math.sin(to) * 60);
    g.clip();
    g.rotate((from + to) / 2);
    grain(g, tones[(i * 3) % tones.length] as string, rng);
    g.restore();
    g.strokeStyle = "rgba(15,8,5,0.55)";
    g.lineWidth = 0.05;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.cos(from) * 60, Math.sin(from) * 60);
    g.stroke();
  }
}

/** Long wavy lines, as in cut wood. They run along x. */
function grain(g: CanvasRenderingContext2D, tone: string, rng: Rng): void {
  g.fillStyle = tone;
  g.fillRect(0, -8, 60, 16);
  for (let k = 0; k < 130; k++) {
    const y = randRange(rng, -5, 5);
    const x = randRange(rng, -6, 26);
    const length = randRange(rng, 5, 24);
    const wave = randRange(rng, -0.25, 0.25);
    const dark = randRange(rng, 0, 1) < 0.62;
    g.strokeStyle = dark
      ? `rgba(20,10,4,${randRange(rng, 0.05, 0.2)})`
      : `rgba(255,232,190,${randRange(rng, 0.03, 0.11)})`;
    g.lineWidth = randRange(rng, 0.02, 0.09);
    g.beginPath();
    g.moveTo(x, y);
    g.bezierCurveTo(x + length * 0.3, y + wave, x + length * 0.7, y - wave, x + length, y + wave * 0.5);
    g.stroke();
  }
}

function lines(g: CanvasRenderingContext2D): void {
  const { halfX, halfZ, corner } = RULES;
  const brass = (width: number, draw: () => void) => {
    for (const [color, w] of [
      ["rgba(15,8,5,0.6)", width + 0.12],
      [BRASS, width],
      ["rgba(255,240,200,0.5)", width * 0.3],
    ] as const) {
      g.strokeStyle = color;
      g.lineWidth = w;
      g.beginPath();
      draw();
      g.stroke();
    }
  };
  brass(0.16, () => g.roundRect(-halfX + 0.8, -halfZ + 0.8, halfX * 2 - 1.6, halfZ * 2 - 1.6, corner - 0.6));
  brass(0.16, () => {
    g.moveTo(0, -halfZ + 0.8);
    g.lineTo(0, halfZ - 0.8);
  });
  for (const side of [-1, 1]) {
    const gate = RULES.gate[0];
    brass(0.12, () =>
      g.ellipse(
        side * (halfX - 0.8),
        0,
        4.2,
        gate + 2.2,
        0,
        side < 0 ? -Math.PI / 2 : Math.PI / 2,
        side < 0 ? Math.PI / 2 : Math.PI * 1.5,
      ),
    );
  }
  // Middle: half moon, half sun.
  g.fillStyle = "#1d2a30";
  g.beginPath();
  g.arc(0, 0, 4, Math.PI / 2, Math.PI * 1.5);
  g.fill();
  g.fillStyle = "#8a5228";
  g.beginPath();
  g.arc(0, 0, 4, -Math.PI / 2, Math.PI / 2);
  g.fill();
  g.fillStyle = "#cfd6cf";
  g.beginPath();
  g.arc(0, 0, 2.5, Math.PI / 2, Math.PI * 1.5);
  g.fill();
  g.fillStyle = "#1d2a30";
  g.beginPath();
  g.ellipse(0, 0, 1.3, 2.5, 0, Math.PI / 2, Math.PI * 1.5);
  g.fill();
  g.fillStyle = "#e8b04c";
  g.beginPath();
  g.arc(0, 0, 1.9, -Math.PI / 2, Math.PI / 2);
  g.fill();
  for (let i = 0; i < 7; i++) {
    const a = ((i + 0.5) / 7 - 0.5) * Math.PI;
    g.beginPath();
    g.moveTo(Math.cos(a - 0.14) * 2.2, Math.sin(a - 0.14) * 2.2);
    g.lineTo(Math.cos(a) * 3.4, Math.sin(a) * 3.4);
    g.lineTo(Math.cos(a + 0.14) * 2.2, Math.sin(a + 0.14) * 2.2);
    g.fill();
  }
  brass(0.18, () => g.arc(0, 0, 4, 0, Math.PI * 2));
}

/** Walnut for the rim. */
export function walnut(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;
  const g = canvas.getContext("2d") as CanvasRenderingContext2D;
  g.scale(1024 / 40, 256 / 10);
  g.translate(0, 5);
  const rng = createRng(21);
  grain(g, "#5a3020", rng);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = MirroredRepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

/** Dark boards around the table, with a pool of lamp light. */
export function roomFloor(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 640;
  const g = canvas.getContext("2d") as CanvasRenderingContext2D;
  g.scale(1024 / 100, 640 / 62.5);
  const rng = createRng(9);
  for (let row = 0; row < 9; row++) {
    g.save();
    g.translate(0, row * 7);
    g.beginPath();
    g.rect(0, 0, 100, 6.9);
    g.clip();
    g.fillStyle = "#2a1c18";
    g.fillRect(0, 0, 100, 7);
    for (let k = 0; k < 4; k++) {
      g.save();
      g.translate(k * 25, 3.5);
      grain(g, row % 2 === 0 ? "#2b1d19" : "#251815", rng);
      g.restore();
    }
    g.restore();
  }
  const light = g.createRadialGradient(50, 31, 14, 50, 31, 54);
  light.addColorStop(0, "rgba(8,4,6,0)");
  light.addColorStop(1, "rgba(8,4,6,0.92)");
  g.fillStyle = light;
  g.fillRect(0, 0, 100, 62.5);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** A soft round spot, for glows and for shadows on small TVs. */
export function softSpot(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const g = canvas.getContext("2d") as CanvasRenderingContext2D;
  const spot = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  spot.addColorStop(0, "rgba(255,255,255,1)");
  spot.addColorStop(0.45, "rgba(255,255,255,0.45)");
  spot.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = spot;
  g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(canvas);
}
