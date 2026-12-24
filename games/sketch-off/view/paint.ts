import { CanvasTexture, SRGBColorSpace } from "three";

export function canvas(width: number, height: number, paint: (c: CanvasRenderingContext2D) => void): CanvasTexture {
  const el = document.createElement("canvas");
  el.width = width;
  el.height = height;
  paint(el.getContext("2d") as CanvasRenderingContext2D);
  const texture = new CanvasTexture(el);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** A picture of a lit ball. The material looks up its light there, so nothing has to be calculated on the TV. */
export const ball = (stops: [number, string][], glint: string) =>
  canvas(256, 256, (c) => {
    const base = c.createRadialGradient(128, 40, 8, 128, 128, 140);
    for (const [at, color] of stops) base.addColorStop(at, color);
    c.fillStyle = base;
    c.fillRect(0, 0, 256, 256);
    // Light from the picture lamps above, and a thin rim from the wall.
    const spot = c.createRadialGradient(118, 46, 2, 118, 46, 52);
    spot.addColorStop(0, glint);
    spot.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = spot;
    c.fillRect(0, 0, 256, 256);
  });

export const gold = () =>
  ball(
    [
      [0, "#ffeeb0"],
      [0.28, "#e9b548"],
      [0.55, "#a9701f"],
      [0.72, "#5e3710"],
      [0.86, "#c98a35"],
      [1, "#4a2a0e"],
    ],
    "rgba(255,252,230,0.95)",
  );

export const clay = () =>
  ball(
    [
      [0, "#ffffff"],
      [0.35, "#e4dcd8"],
      [0.7, "#8d7d80"],
      [0.9, "#54454c"],
      [1, "#7d6468"],
    ],
    "rgba(255,248,235,0.5)",
  );

const WALL = { light: "#7c2430", dark: "#641a27", motif: "#8a2e39" };

/** The gallery wall: patterned paper, a wooden lower part, and pools of light over the two pictures. */
export const wall = (frames: readonly { x: number; y: number; half: number }[]) =>
  canvas(1760, 1040, (c) => {
    c.fillStyle = WALL.dark;
    c.fillRect(0, 0, 1760, 1040);
    for (let x = 0; x < 1760; x += 88) {
      c.fillStyle = WALL.light;
      c.globalAlpha = 0.35;
      c.fillRect(x, 0, 44, 1040);
      c.globalAlpha = 0.55;
      c.fillStyle = WALL.motif;
      for (let y = (x / 88) % 2 === 0 ? 0 : 52; y < 1040; y += 104) leaf(c, x + 22, y);
    }
    c.globalAlpha = 1;
    // Everything below is measured in stage pixels, moved by the margin around the stage.
    const scale = 1760 / 2200;
    c.scale(scale, scale);
    c.translate(140, 110);
    for (const { x, y, half } of frames) {
      c.globalCompositeOperation = "lighter";
      const pool = c.createRadialGradient(x, y - half, 40, x, y - half * 0.2, half * 1.75);
      pool.addColorStop(0, "rgba(255,196,120,0.55)");
      pool.addColorStop(0.55, "rgba(255,150,90,0.2)");
      pool.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = pool;
      c.fillRect(-140, -110, 2200, 1300);
      c.globalCompositeOperation = "source-over";
      // The shadow of the frame.
      c.save();
      c.shadowColor = "rgba(20,2,8,0.85)";
      c.shadowBlur = 50 * scale;
      c.shadowOffsetY = 30 * scale;
      c.fillStyle = "#2a0a10";
      c.fillRect(x - half + 8, y - half + 8, half * 2 - 16, half * 2 - 16);
      c.restore();
    }
    const wood = c.createLinearGradient(0, 800, 0, 1080);
    wood.addColorStop(0, "#3b1c17");
    wood.addColorStop(1, "#1a0b0b");
    c.fillStyle = wood;
    c.fillRect(-140, 800, 2200, 390);
    c.fillStyle = "#6d3a28";
    c.fillRect(-140, 792, 2200, 9);
    c.fillStyle = "#241010";
    c.fillRect(-140, 808, 2200, 5);
    for (let x = -120; x < 2060; x += 240) {
      c.strokeStyle = "#56291f";
      c.lineWidth = 4;
      c.strokeRect(x, 834, 200, 200);
      c.strokeStyle = "#170909";
      c.strokeRect(x + 5, 839, 200, 200);
    }
    const edge = c.createRadialGradient(960, 480, 620, 960, 520, 1330);
    edge.addColorStop(0, "rgba(16,2,8,0)");
    edge.addColorStop(1, "rgba(16,2,8,0.88)");
    c.fillStyle = edge;
    c.fillRect(-140, -110, 2200, 1300);
  });

function leaf(c: CanvasRenderingContext2D, x: number, y: number): void {
  c.beginPath();
  for (const side of [-1, 1]) {
    c.moveTo(x, y - 34);
    c.bezierCurveTo(x + side * 6, y - 18, x + side * 20, y - 12, x + side * 14, y + 4);
    c.bezierCurveTo(x + side * 10, y + 14, x + side * 3, y + 6, x, y + 24);
    c.moveTo(x, y + 28);
    c.bezierCurveTo(x + side * 14, y + 24, x + side * 18, y + 36, x + side * 8, y + 40);
    c.bezierCurveTo(x + side * 4, y + 40, x + side * 2, y + 34, x, y + 28);
  }
  c.fill();
}

/** Primed linen, with the shadow of the frame along its top and left edge. */
export const linen = () =>
  canvas(512, 512, (c) => {
    c.fillStyle = "#f3e8d0";
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 512; i += 4) {
      c.fillStyle = `rgba(120,90,50,${0.03 + ((i * 7919) % 13) / 400})`;
      c.fillRect(i, 0, 2, 512);
      c.fillRect(0, i, 512, 2);
    }
    for (const [x, y] of [
      [0, 60],
      [40, 0],
    ] as const) {
      const shade = c.createLinearGradient(0, 0, x, y);
      shade.addColorStop(0, "rgba(70,40,20,0.5)");
      shade.addColorStop(1, "rgba(70,40,20,0)");
      c.fillStyle = shade;
      c.fillRect(0, 0, 512, 512);
    }
  });

/** One soft beam from a picture lamp. */
export const beam = () =>
  canvas(128, 256, (c) => {
    const down = c.createLinearGradient(0, 0, 0, 256);
    down.addColorStop(0, "rgba(255,214,150,0.5)");
    down.addColorStop(1, "rgba(255,190,120,0)");
    c.fillStyle = down;
    c.filter = "blur(7px)";
    c.beginPath();
    c.moveTo(50, 0);
    c.lineTo(78, 0);
    c.lineTo(120, 256);
    c.lineTo(8, 256);
    c.fill();
  });
