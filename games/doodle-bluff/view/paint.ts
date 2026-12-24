import { createRng, rand, randRange, TAU } from "@gamerr/kit";
import { CanvasTexture, SRGBColorSpace } from "three";

/** The drawing's patch of rock, in stage pixels. */
export const PATCH = { x: 460, y: 402, size: 690 };

function canvas(width: number, height: number, paint: (c: CanvasRenderingContext2D) => void): CanvasTexture {
  const el = document.createElement("canvas");
  el.width = width;
  el.height = height;
  paint(el.getContext("2d") as CanvasRenderingContext2D);
  const texture = new CanvasTexture(el);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** A picture of a ball lit by a fire below and a cold cave mouth behind. The material looks up its light there. */
export const fireLight = () =>
  canvas(256, 256, (c) => {
    const base = c.createRadialGradient(112, 92, 10, 128, 128, 142);
    base.addColorStop(0, "#fff6e6");
    base.addColorStop(0.42, "#e9d3bd");
    base.addColorStop(0.75, "#9c7a6c");
    base.addColorStop(1, "#4d3a40");
    c.fillStyle = base;
    c.fillRect(0, 0, 256, 256);
    const warm = c.createRadialGradient(60, 236, 6, 60, 236, 130);
    warm.addColorStop(0, "rgba(255,150,60,0.75)");
    warm.addColorStop(1, "rgba(255,120,40,0)");
    c.fillStyle = warm;
    c.fillRect(0, 0, 256, 256);
    const cold = c.createRadialGradient(238, 50, 4, 238, 50, 80);
    cold.addColorStop(0, "rgba(130,190,230,0.75)");
    cold.addColorStop(1, "rgba(90,150,200,0)");
    c.fillStyle = cold;
    c.fillRect(0, 0, 256, 256);
  });

/** The cave: rough rock, old paintings in the dark, and one pale patch to draw on. Measured in stage pixels. */
export const wall = () =>
  canvas(1760, 1040, (c) => {
    const rng = createRng(11);
    const r = (min: number, max: number) => randRange(rng, min, max);
    c.scale(0.8, 0.8);
    c.translate(140, 110);
    c.fillStyle = "#4a3021";
    c.fillRect(-140, -110, 2200, 1300);
    // Facets of rock, large ones first.
    for (let i = 0; i < 620; i++) {
      const size = i < 60 ? r(160, 380) : i < 240 ? r(50, 150) : r(12, 50);
      const x = r(-140, 2060);
      const y = r(-110, 1190);
      const turn = r(0, TAU);
      c.beginPath();
      const corners = 5 + Math.floor(rand(rng) * 3);
      for (let k = 0; k < corners; k++) {
        const a = turn + (k / corners) * TAU;
        const d = size * r(0.55, 1);
        c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.72);
      }
      c.closePath();
      c.globalAlpha = r(0.05, 0.16);
      c.fillStyle = rand(rng) < 0.5 ? "#7d5233" : "#26160f";
      c.fill();
      c.globalAlpha *= 0.9;
      c.strokeStyle = "#a87848";
      c.lineWidth = 2;
      c.stroke();
    }
    c.globalAlpha = 1;
    for (let i = 0; i < 16; i++) crack(c, r(-100, 2000), r(-100, 760), r(120, 340), r);
    oldPaintings(c);
    patch(c, r);
    light(c);
  });

function crack(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  length: number,
  r: (a: number, b: number) => number,
): void {
  let a = r(0.6, 2.4);
  c.beginPath();
  c.moveTo(x, y);
  for (let d = 0; d < length; d += 26) {
    a += r(-0.7, 0.7);
    x += Math.cos(a) * 26;
    y += Math.sin(a) * 26;
    c.lineTo(x, y);
  }
  c.strokeStyle = "rgba(18,9,6,0.55)";
  c.lineWidth = r(2, 5);
  c.stroke();
}

/** Ochre animals, suns and hands from long ago, all our own. */
function oldPaintings(c: CanvasRenderingContext2D): void {
  c.lineCap = c.lineJoin = "round";
  const at = (x: number, y: number, size: number, turn: number, color: string, draw: () => void) => {
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    c.scale(size, size);
    c.fillStyle = c.strokeStyle = color;
    draw();
    c.restore();
  };
  const deer = () => {
    c.lineWidth = 0.09;
    c.beginPath();
    c.ellipse(0, 0, 0.62, 0.26, 0.05, 0, TAU);
    c.fill();
    c.beginPath();
    for (const x of [-0.48, -0.32, 0.34, 0.5]) {
      c.moveTo(x, 0.1);
      c.lineTo(x + (x < 0 ? -0.1 : 0.12), 0.75);
    }
    c.moveTo(0.5, -0.12);
    c.lineTo(0.82, -0.48);
    c.lineTo(1.02, -0.4);
    c.stroke();
    c.lineWidth = 0.05;
    c.beginPath();
    for (const lean of [-0.28, 0.12]) {
      c.moveTo(0.82, -0.5);
      c.quadraticCurveTo(0.82 + lean, -0.8, 0.86 + lean * 1.7, -1.1);
      c.moveTo(0.82 + lean * 0.6, -0.78);
      c.lineTo(1.02 + lean * 0.7, -0.98);
    }
    c.stroke();
  };
  const hand = () => {
    c.beginPath();
    c.ellipse(0, 0.1, 0.36, 0.4, 0, 0, TAU);
    c.fill();
    c.lineWidth = 0.17;
    c.beginPath();
    for (const [a, l] of [
      [-0.5, 0.85],
      [-0.17, 1],
      [0.14, 0.98],
      [0.46, 0.8],
      [1.25, 0.66],
    ] as const) {
      c.moveTo(Math.sin(a) * 0.25, 0.1 - Math.cos(a) * 0.25);
      c.lineTo(Math.sin(a) * l, 0.1 - Math.cos(a) * l);
    }
    c.stroke();
  };
  const spiral = () => {
    c.lineWidth = 0.09;
    c.beginPath();
    for (let a = 0; a < TAU * 2.6; a += 0.2) c.lineTo(Math.cos(a) * a * 0.055, Math.sin(a) * a * 0.055);
    c.stroke();
    c.beginPath();
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * TAU;
      c.moveTo(Math.cos(a) * 1.08, Math.sin(a) * 1.08);
      c.lineTo(Math.cos(a) * 1.36, Math.sin(a) * 1.36);
    }
    c.stroke();
  };
  at(1120, 190, 95, -0.06, "rgba(178,74,34,0.4)", deer);
  at(1390, 250, 120, 0.05, "rgba(196,120,50,0.34)", deer);
  at(1690, 170, 82, -0.12, "rgba(178,74,34,0.4)", deer);
  at(1610, 470, 84, 0.1, "rgba(222,160,84,0.3)", spiral);
  at(1000, 470, 66, 0.2, "rgba(222,160,84,0.3)", spiral);
  at(1270, 560, 105, -0.08, "rgba(150,58,30,0.42)", deer);
  at(1800, 640, 74, 0.25, "rgba(226,178,118,0.34)", hand);
  at(1050, 690, 62, -0.3, "rgba(170,70,36,0.42)", hand);
  at(42, 210, 54, -0.2, "rgba(226,178,118,0.4)", hand);
  at(36, 560, 50, 0.3, "rgba(170,70,36,0.45)", hand);
}

/** Smooth limestone with worn edges. */
function patch(c: CanvasRenderingContext2D, r: (a: number, b: number) => number): void {
  const { x, y, size } = PATCH;
  const half = size / 2;
  const edge = (grow: number) => {
    c.beginPath();
    for (let side = 0; side < 4; side++) {
      for (let k = 0; k < 9; k++) {
        const along = -half - grow + ((size + grow * 2) * k) / 9;
        const out = half + grow + r(-5, 9);
        const [px, py] = (
          [
            [along, -out],
            [out, along],
            [-along, out],
            [-out, -along],
          ] as const
        )[side] as readonly [number, number];
        c.lineTo(x + px, y + py);
      }
    }
    c.closePath();
  };
  c.save();
  c.shadowColor = "rgba(12,5,2,0.9)";
  c.shadowBlur = 34;
  c.fillStyle = "#8d6440";
  edge(15);
  c.fill();
  c.restore();
  c.save();
  edge(3);
  c.clip();
  const stone = c.createRadialGradient(x - 60, y + 60, 60, x, y, size * 0.78);
  stone.addColorStop(0, "#f4e2bd");
  stone.addColorStop(0.65, "#e6cc9b");
  stone.addColorStop(1, "#c39a63");
  c.fillStyle = stone;
  c.fillRect(x - half - 30, y - half - 30, size + 60, size + 60);
  for (let i = 0; i < 900; i++) {
    c.fillStyle = r(0, 1) < 0.5 ? "rgba(120,78,40,0.07)" : "rgba(255,244,214,0.12)";
    c.beginPath();
    c.ellipse(x + r(-half, half), y + r(-half, half), r(2, i < 60 ? 70 : 9), r(2, i < 60 ? 34 : 6), r(0, 3), 0, TAU);
    c.fill();
  }
  c.restore();
}

function light(c: CanvasRenderingContext2D): void {
  const pool = (x: number, y: number, size: number, color: string, mode: GlobalCompositeOperation) => {
    c.globalCompositeOperation = mode;
    const glow = c.createRadialGradient(x, y, 20, x, y, size);
    glow.addColorStop(0, color);
    glow.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = glow;
    c.fillRect(-140, -110, 2200, 1300);
    c.globalCompositeOperation = "source-over";
  };
  pool(960, 1120, 1000, "rgba(255,128,42,0.42)", "lighter");
  pool(1980, 60, 780, "rgba(52,104,146,0.5)", "lighter");
  const floor = c.createLinearGradient(0, 850, 0, 1010);
  floor.addColorStop(0, "rgba(20,11,8,0)");
  floor.addColorStop(1, "rgba(20,11,8,0.94)");
  c.fillStyle = floor;
  c.fillRect(-140, 850, 2200, 340);
  const edge = c.createRadialGradient(860, 520, 640, 960, 540, 1330);
  edge.addColorStop(0, "rgba(14,7,5,0)");
  edge.addColorStop(1, "rgba(14,7,5,0.9)");
  c.fillStyle = edge;
  c.fillRect(-140, -110, 2200, 1300);
}

/** A soft round glow, for the fire's breath on the wall and for embers. */
export const glow = (inner: string) =>
  canvas(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, inner);
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
