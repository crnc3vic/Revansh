import { createRng, rand, type SeatLook, shapePoints } from "@gamerr/kit";
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";

/** Pictures drawn once in code: felt, the cutting mat, rulers, balls. */
function canvas(width: number, height: number, draw: (pen: CanvasRenderingContext2D) => void): CanvasTexture {
  const el = document.createElement("canvas");
  el.width = width;
  el.height = height;
  draw(el.getContext("2d") as CanvasRenderingContext2D);
  const texture = new CanvasTexture(el);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Short hairs in all directions. Multiplied with the colour of the felt. */
export function feltTexture(): CanvasTexture {
  const texture = canvas(512, 512, (pen) => {
    pen.fillStyle = "#e9e9e9";
    pen.fillRect(0, 0, 512, 512);
    const rng = createRng(5);
    pen.lineWidth = 1.3;
    for (let i = 0; i < 15000; i++) {
      const light = rand(rng) > 0.5;
      pen.strokeStyle = light ? "rgba(255,255,255,0.32)" : "rgba(40,30,50,0.13)";
      const [x, y, a] = [rand(rng) * 512, rand(rng) * 512, rand(rng) * 7];
      const l = 4 + rand(rng) * 8;
      pen.beginPath();
      pen.moveTo(x, y);
      pen.quadraticCurveTo(
        x + Math.cos(a) * l,
        y + Math.sin(a) * l,
        x + Math.cos(a + 0.9) * l,
        y + Math.sin(a + 0.9) * l,
      );
      pen.stroke();
    }
  });
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(1 / 11, 1 / 11);
  return texture;
}

/** A cutting mat with a grid, as wide as `across` squares. */
export function matTexture(): CanvasTexture {
  return canvas(2048, 1280, (pen) => {
    pen.fillStyle = "#23373d";
    pen.fillRect(0, 0, 2048, 1280);
    const rng = createRng(9);
    for (let i = 0; i < 260; i++) {
      pen.strokeStyle = `rgba(${rand(rng) > 0.5 ? "190,220,215" : "10,20,24"},0.07)`;
      const [x, y, a] = [rand(rng) * 2048, rand(rng) * 1280, rand(rng) * 7];
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x + Math.cos(a) * 150, y + Math.sin(a) * 150);
      pen.stroke();
    }
    for (let i = 0; i <= 80; i++) {
      const strong = i % 5 === 0;
      pen.strokeStyle = strong ? "rgba(176,206,196,0.34)" : "rgba(176,206,196,0.13)";
      pen.lineWidth = strong ? 3 : 1.5;
      pen.beginPath();
      pen.moveTo(i * 25.6, 0);
      pen.lineTo(i * 25.6, 1280);
      pen.moveTo(0, i * 25.6);
      pen.lineTo(2048, i * 25.6);
      pen.stroke();
    }
  });
}

/** Light wood with marks along both edges. */
export function rulerTexture(): CanvasTexture {
  const texture = canvas(512, 64, (pen) => {
    pen.fillStyle = "#dcb578";
    pen.fillRect(0, 0, 512, 64);
    const rng = createRng(3);
    for (let i = 0; i < 90; i++) {
      pen.strokeStyle = `rgba(120,70,30,${0.05 + rand(rng) * 0.1})`;
      const y = rand(rng) * 64;
      pen.beginPath();
      pen.moveTo(rand(rng) * 400, y);
      pen.lineTo(rand(rng) * 200 + 312, y + 2);
      pen.stroke();
    }
    pen.fillStyle = "#4a2d1c";
    for (let i = 0; i < 40; i++) {
      const tall = i % 10 === 0 ? 30 : i % 5 === 0 ? 22 : 13;
      pen.fillRect(i * 12.8 + 4, 0, 3, tall);
      pen.fillRect(i * 12.8 + 4, 64 - tall * 0.5, 3, tall * 0.5);
    }
  });
  texture.wrapS = RepeatWrapping;
  return texture;
}

/** A dark hole that is lighter at its far wall. */
export function holeTexture(): CanvasTexture {
  return canvas(128, 128, (pen) => {
    pen.fillStyle = "#4b3a35";
    pen.fillRect(0, 0, 128, 128);
    const g = pen.createRadialGradient(64, 76, 30, 64, 70, 66);
    g.addColorStop(0, "#0c080b");
    g.addColorStop(0.75, "#120c10");
    g.addColorStop(1, "#4b3a35");
    pen.fillStyle = g;
    pen.fillRect(0, 0, 128, 128);
  });
}

/** The player's colour with their shape all around, so that a rolling ball is seen to roll. */
export function ballTexture({ color, ink, shape }: SeatLook): CanvasTexture {
  return canvas(512, 256, (pen) => {
    pen.fillStyle = color;
    pen.fillRect(0, 0, 512, 256);
    pen.fillStyle = ink;
    for (let i = 0; i < 4; i++) stamp(pen, shape, 64 + i * 128, 128, 30);
    pen.fillRect(0, 0, 512, 14);
    pen.fillRect(0, 242, 512, 14);
  });
}

function stamp(pen: CanvasRenderingContext2D, shape: SeatLook["shape"], x: number, y: number, size: number): void {
  pen.beginPath();
  shapePoints(shape).forEach(([px, py], i) => {
    if (i === 0) pen.moveTo(x + px * size, y - py * size);
    else pen.lineTo(x + px * size, y - py * size);
  });
  pen.fill();
}

/** White in the middle, clear at the edge. For soft shadows and light. */
export function softTexture(): CanvasTexture {
  return canvas(64, 64, (pen) => {
    const g = pen.createRadialGradient(32, 32, 4, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.45, "rgba(255,255,255,0.7)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    pen.fillStyle = g;
    pen.fillRect(0, 0, 64, 64);
  });
}
