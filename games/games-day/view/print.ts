import { createRng, rand } from "@gamerr/kit";
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";
import { TIN } from "./model.ts";

type Pen = CanvasRenderingContext2D;

/** Everything flat in this world is "printed" on tin: drawn once into a texture. */
export function print(width: number, height: number, draw: (pen: Pen) => void, repeat = false): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d") as Pen);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  if (repeat) texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}

export const FONT = '"Archivo Variable", system-ui, sans-serif';

/** Sets the font at this size, or smaller when the words are wider than `most`. */
export function fitFont(pen: Pen, style: string, size: number, words: string, most: number): void {
  const font = (px: number) => `${style} ${px}px ${FONT}`;
  pen.font = font(size);
  const wide = pen.measureText(words).width;
  if (wide > most) pen.font = font((size * most) / wide);
}

/** The dots of an old printing press, getting smaller from one side to the other. */
export function dots(
  pen: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  from: number,
  to: number,
): void {
  const gap = 12;
  pen.fillStyle = color;
  for (let row = 0; row * gap < h; row++) {
    for (let col = 0; col * gap < w; col++) {
      const r = (from + ((to - from) * row * gap) / h) * gap * 0.62;
      if (r <= 0.4) continue;
      pen.beginPath();
      pen.arc(x + col * gap + (row % 2) * (gap / 2), y + row * gap, r, 0, 7);
      pen.fill();
    }
  }
}

/** Scratches and tiny chips. Old toys have been played with. */
export function wear(pen: Pen, w: number, h: number, amount: number, seed = 3): void {
  const rng = createRng(seed);
  for (let i = 0; i < amount; i++) {
    pen.strokeStyle = rand(rng) < 0.5 ? "rgba(255,240,210,0.13)" : "rgba(8,16,20,0.16)";
    pen.lineWidth = 0.6 + rand(rng) * 1.4;
    const x = rand(rng) * w;
    const y = rand(rng) * h;
    const a = rand(rng) * 0.7 - 0.35;
    const length = 8 + rand(rng) * 60;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + Math.cos(a) * length, y + Math.sin(a) * length);
    pen.stroke();
  }
}

/** Rows of printed spectators in the colours of an old poster. */
export function crowd(): CanvasTexture {
  const w = 1024;
  const h = 384;
  return print(
    w,
    h,
    (pen) => {
      pen.fillStyle = "#1b3338";
      pen.fillRect(0, 0, w, h);
      const rng = createRng(21);
      const coats = ["#8a4a3a", "#3f6d68", "#a98747", "#5a5f78", "#7b3f49", "#4c7a5c", "#b59b72"];
      const skins = ["#e2bd92", "#c99a6c", "#8f6244", "#f0d5b0", "#6e4a34"];
      const pick = (list: string[]) => list[Math.floor(rand(rng) * list.length)] as string;
      for (let row = 0; row < 5; row++) {
        const y = 66 + row * 74;
        for (let i = 0; i < 16; i++) {
          const x = i * 64 + (row % 2) * 32 + 16 + rand(rng) * 10;
          // Drawn twice, so that the picture repeats without a seam.
          const coat = pick(coats);
          const skin = pick(skins);
          const hat = rand(rng);
          const hatColor = pick(coats);
          for (const at of [x, x - w]) {
            pen.fillStyle = coat;
            pen.beginPath();
            pen.ellipse(at, y + 40, 28, 34, 0, 0, 7);
            pen.fill();
            pen.fillStyle = skin;
            pen.beginPath();
            pen.arc(at, y, 17, 0, 7);
            pen.fill();
            pen.fillStyle = TIN.dark;
            pen.fillRect(at - 7, y - 2, 4, 5);
            pen.fillRect(at + 4, y - 2, 4, 5);
            pen.fillRect(at - 4, y + 7, 9, 2.5);
            if (hat > 0.75) continue;
            pen.fillStyle = hatColor;
            pen.beginPath();
            pen.arc(at, y - 5, 17.5, Math.PI, 0);
            pen.fill();
            if (hat < 0.35) pen.fillRect(at - 25, y - 8, 50, 5);
          }
        }
      }
      dots(pen, 0, 0, w, h, "rgba(12,24,28,0.5)", 0.75, 0);
    },
    true,
  );
}

/** Dark bench wood under a lamp. */
export function wood(): CanvasTexture {
  return print(
    1024,
    1024,
    (pen) => {
      pen.fillStyle = "#4a2f22";
      pen.fillRect(0, 0, 1024, 1024);
      const rng = createRng(5);
      for (let i = 0; i < 420; i++) {
        const y = rand(rng) * 1024;
        pen.strokeStyle = rand(rng) < 0.6 ? "rgba(20,10,6,0.22)" : "rgba(196,130,82,0.1)";
        pen.lineWidth = 1 + rand(rng) * 3;
        const lift = rand(rng) * 14;
        pen.beginPath();
        pen.moveTo(0, y);
        pen.bezierCurveTo(300, y + lift, 700, y - lift, 1024, y);
        pen.stroke();
      }
      pen.fillStyle = "rgba(10,5,3,0.75)";
      for (const y of [0, 340, 690]) pen.fillRect(0, y, 1024, 5);
    },
    true,
  );
}

/** The sign along the front of the stands. */
export function fascia(signs: readonly [string, string]): CanvasTexture {
  return print(
    1024,
    128,
    (pen) => {
      pen.fillStyle = TIN.brick;
      pen.fillRect(0, 0, 1024, 128);
      pen.fillStyle = TIN.cream;
      pen.fillRect(0, 0, 1024, 12);
      pen.fillRect(0, 116, 1024, 12);
      pen.textBaseline = "middle";
      pen.textAlign = "center";
      for (const [i, words] of signs.entries()) {
        fitFont(pen, "italic 900", 74, words, 430);
        pen.fillText(words, 256 + i * 512, 68);
      }
      pen.fillStyle = TIN.brass;
      for (const x of [0, 512, 1024]) star(pen, x, 66, 26);
      wear(pen, 1024, 128, 40);
    },
    true,
  );
}

export function star(pen: Pen, x: number, y: number, r: number): void {
  pen.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const d = i % 2 === 0 ? r : r * 0.45;
    pen.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  pen.fill();
}

const LANE = 64;

/** Ten units of running track, with a printed border on both sides. Repeats along the track. */
export function trackPrint(lanes: number, side: number): CanvasTexture {
  const edge = Math.round((side / 2) * LANE);
  const h = lanes * LANE + edge * 2;
  return print(
    640,
    h,
    (pen) => {
      pen.fillStyle = TIN.teal;
      pen.fillRect(0, 0, 640, h);
      for (const y of [0, h - edge]) {
        dots(pen, 0, y, 640, edge, "rgba(10,32,36,0.55)", y === 0 ? 0.8 : 0, y === 0 ? 0 : 0.8);
        pen.fillStyle = TIN.brass;
        const base = y === 0 ? edge - 14 : h - edge + 14;
        const tip = y === 0 ? -1 : 1;
        for (let i = 0; i < 10; i++) {
          pen.beginPath();
          pen.moveTo(i * 64 + 6, base);
          pen.lineTo(i * 64 + 58, base);
          pen.lineTo(i * 64 + 32, base + tip * 30);
          pen.fill();
        }
      }
      for (let i = 0; i < lanes; i++) {
        pen.fillStyle = i % 2 === 0 ? "#33424d" : "#2c3a45";
        pen.fillRect(0, edge + i * LANE, 640, LANE);
        pen.fillStyle = "rgba(243,227,192,0.13)";
        for (const x of [40, 360]) {
          const y = edge + i * LANE;
          pen.beginPath();
          pen.moveTo(x, y + 18);
          pen.lineTo(x + 30, y + LANE / 2);
          pen.lineTo(x, y + LANE - 18);
          pen.lineTo(x + 14, y + LANE - 18);
          pen.lineTo(x + 44, y + LANE / 2);
          pen.lineTo(x + 14, y + 18);
          pen.fill();
        }
      }
      pen.fillStyle = TIN.cream;
      for (let i = 0; i <= lanes; i++) {
        const thick = i === 0 || i === lanes ? 9 : 4;
        pen.fillRect(0, edge + i * LANE - thick / 2, 640, thick);
      }
      wear(pen, 640, h, 90);
    },
    true,
  );
}

/** Numbers for the edge of the track, in one row. Each takes a share of `1 / count`. */
export function numbers(labels: string[]): CanvasTexture {
  return print(labels.length * 160, 96, (pen) => {
    pen.font = `900 84px ${FONT}`;
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.fillStyle = TIN.cream;
    for (const [i, label] of labels.entries()) pen.fillText(label, i * 160 + 80, 52);
  });
}

/** The throwing field. `px` is pixels per unit, `deep` the length of the field. */
export function fieldPrint(wide: number, deep: number, near: number): CanvasTexture {
  const px = 2048 / wide;
  const h = Math.round((deep + near) * px);
  return print(2048, h, (pen) => {
    const y = (d: number) => (deep - d) * px;
    for (let d = -10; d < deep; d += 10) {
      pen.fillStyle = (d / 10) % 2 === 0 ? "#1f5557" : "#1a494d";
      pen.fillRect(0, y(d + 10), 2048, 10 * px + 1);
      dots(pen, 0, y(d + 10), 2048, 10 * px, "rgba(9,30,33,0.42)", 0.7, 0);
    }
    pen.fillStyle = "#33424d";
    pen.fillRect(0, y(3), 2048, h);
    pen.fillStyle = TIN.cream;
    pen.fillRect(0, y(3) - 4, 2048, 8);
    pen.textAlign = "center";
    pen.textBaseline = "alphabetic";
    for (let d = 10; d < deep; d += 5) {
      const main = d % 10 === 0;
      pen.fillStyle = main ? TIN.cream : "rgba(243,227,192,0.35)";
      if (main) pen.fillRect(0, y(d) - 3, 2048, 6);
      else for (let x = 0; x < 2048; x += 48) pen.fillRect(x, y(d) - 2, 24, 4);
      if (!main) continue;
      pen.font = `900 ${3.4 * px}px ${FONT}`;
      for (const x of [0.07, 0.93]) pen.fillText(String(d), 2048 * x, y(d) - 14);
    }
    wear(pen, 2048, h, 260);
  });
}

/** The rings for Stones, on a round sheet. */
export function ringPrint(radius: number, rings: readonly { radius: number; points: number }[]): CanvasTexture {
  const half = 1024;
  const px = half / radius;
  return print(2048, 2048, (pen) => {
    pen.fillStyle = "#2a4854";
    pen.fillRect(0, 0, 2048, 2048);
    const disc = (r: number, color: string) => {
      pen.fillStyle = color;
      pen.beginPath();
      pen.arc(half, half, r * px, 0, 7);
      pen.fill();
    };
    // Thin lines towards the middle help to aim.
    pen.strokeStyle = "rgba(243,227,192,0.12)";
    pen.lineWidth = 3;
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      pen.beginPath();
      pen.moveTo(half, half);
      pen.lineTo(half + Math.cos(a) * half, half + Math.sin(a) * half);
      pen.stroke();
    }
    const colors = [TIN.cream, "#1d3640", TIN.brass];
    const wide = [...rings].reverse();
    wide.forEach((ring, i) => {
      disc(ring.radius + 0.14, TIN.dark);
      disc(ring.radius, colors[i % colors.length] as string);
    });
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    for (const [i, ring] of rings.entries()) {
      const inner = rings[i - 1]?.radius ?? 0;
      const at = i === 0 ? 0 : (inner + ring.radius) / 2;
      pen.fillStyle = i === 1 ? TIN.cream : TIN.dark;
      pen.font = `900 ${(i === 0 ? 1.7 : 1.35) * px}px ${FONT}`;
      for (const turn of i === 0 ? [0] : [0, 1, 2, 3])
        pen.fillText(
          String(ring.points),
          half + Math.sin((turn * Math.PI) / 2) * at * px,
          half + Math.cos((turn * Math.PI) / 2) * at * px + 4,
        );
    }
    pen.strokeStyle = TIN.brass;
    pen.lineWidth = 26;
    pen.beginPath();
    pen.arc(half, half, half - 60, 0, 7);
    pen.stroke();
    wear(pen, 2048, 2048, 420);
  });
}

/** A plain stage floor with a sunburst, for the towers and the podium. */
export function burstPrint(a: string, b: string): CanvasTexture {
  return print(1024, 1024, (pen) => {
    pen.fillStyle = a;
    pen.fillRect(0, 0, 1024, 1024);
    pen.fillStyle = b;
    for (let i = 0; i < 24; i += 2) {
      pen.beginPath();
      pen.moveTo(512, 512);
      pen.arc(512, 512, 800, ((i + 0.5) / 24) * Math.PI * 2, ((i + 1.5) / 24) * Math.PI * 2);
      pen.fill();
    }
    dots(pen, 0, 0, 1024, 1024, "rgba(8,26,30,0.4)", 0.6, 0.1);
    wear(pen, 1024, 1024, 160);
  });
}

/** Paper labels for the giant household tins behind the stands. */
export function label(title: string, base: string, band: string): CanvasTexture {
  return print(1024, 512, (pen) => {
    pen.fillStyle = base;
    pen.fillRect(0, 0, 1024, 512);
    pen.fillStyle = band;
    pen.fillRect(0, 150, 1024, 212);
    pen.fillStyle = TIN.brass;
    pen.fillRect(0, 138, 1024, 12);
    pen.fillRect(0, 362, 1024, 12);
    fitFont(pen, "italic 900", 128, title, 470);
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.fillStyle = base;
    pen.fillText(title, 256, 262);
    pen.fillText(title, 768, 262);
    dots(pen, 0, 374, 1024, 138, "rgba(10,20,24,0.3)", 0, 0.8);
    wear(pen, 1024, 512, 80);
  });
}
