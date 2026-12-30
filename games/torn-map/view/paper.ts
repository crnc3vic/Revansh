import { mix } from "@gamerr/kit";
import { CanvasTexture, SRGBColorSpace } from "three";

/** Paper between the maze and its torn edge, in squares. */
export const MARGIN = 0.75;

const canvas = (w: number, h: number, paint: (c: CanvasRenderingContext2D) => void): CanvasTexture => {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  paint(el.getContext("2d") as CanvasRenderingContext2D);
  const texture = new CanvasTexture(el);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
};
let grain = 0;
const any = (from: number, to: number) => from + (to - from) * mix(71, ++grain);

/** An old parchment with ragged, scorched edges. The rest of the picture is empty. */
export function parchment(): CanvasTexture {
  const [w, h] = [1792, 1120];
  return canvas(w, h, (c) => {
    grain = 0;
    const edge = (inset: number, wild: number) => {
      c.beginPath();
      const side = (x1: number, y1: number, x2: number, y2: number, nx: number, ny: number) => {
        const long = Math.hypot(x2 - x1, y2 - y1);
        let deep = 0;
        for (let at = 0; at < long; at += any(6, 26)) {
          deep = deep * 0.75 + any(-1, 1) * wild;
          // Here and there a small tear goes further in.
          const rip = any(0, 1) < 0.02 ? wild * 1.6 : 0;
          const d = inset + deep + rip;
          c.lineTo(x1 + ((x2 - x1) * at) / long + nx * d, y1 + ((y2 - y1) * at) / long + ny * d);
        }
      };
      side(inset, 0, w - inset, 0, 0, 1);
      side(w, inset, w, h - inset, -1, 0);
      side(w - inset, h, inset, h, 0, -1);
      side(0, h - inset, 0, inset, 1, 0);
      c.closePath();
    };
    edge(26, 9);
    c.fillStyle = "#4b2c18";
    c.fill();
    edge(33, 9);
    c.save();
    c.clip();
    c.fillStyle = "#ecd7ae";
    c.fillRect(0, 0, w, h);
    // Clouds of age.
    for (let n = 0; n < 90; n++) {
      const [x, y, r] = [any(0, w), any(0, h), any(60, 330)];
      const cloud = c.createRadialGradient(x, y, 0, x, y, r);
      const tone = n % 3 === 0 ? "255,240,205" : n % 3 === 1 ? "176,124,66" : "206,164,104";
      cloud.addColorStop(0, `rgba(${tone},0.16)`);
      cloud.addColorStop(1, `rgba(${tone},0)`);
      c.fillStyle = cloud;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Fibres.
    c.lineWidth = 1.4;
    for (let n = 0; n < 1500; n++) {
      const [x, y, a, l] = [any(0, w), any(0, h), any(-0.5, 0.5), any(8, 44)];
      c.strokeStyle = n % 2 ? "rgba(110,70,34,0.10)" : "rgba(255,246,220,0.16)";
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      c.stroke();
    }
    // Folds, light on one side and dark on the other.
    for (const [x1, y1, x2, y2] of [
      [w / 3, 0, w / 3 + 14, h],
      [(w * 2) / 3 + 10, 0, (w * 2) / 3 - 8, h],
      [0, h / 2 - 8, w, h / 2 + 6],
    ] as const)
      for (const [shift, tone] of [
        [0, "rgba(92,54,24,0.20)"],
        [4, "rgba(255,248,224,0.30)"],
      ] as const) {
        c.strokeStyle = tone;
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(x1 + shift, y1 + shift);
        c.lineTo(x2 + shift, y2 + shift);
        c.stroke();
      }
    // The rings of two mugs.
    for (const [x, y, r] of [
      [w * 0.86, h * 0.8, 84],
      [w * 0.13, h * 0.22, 70],
    ] as const) {
      c.strokeStyle = "rgba(120,70,30,0.17)";
      c.lineWidth = 9;
      c.beginPath();
      c.arc(x, y, r, any(0, 1), any(5.2, 6.1));
      c.stroke();
    }
    // Scorched towards the edge.
    for (const [x1, y1, x2, y2] of [
      [0, 0, 130, 0],
      [w, 0, w - 130, 0],
      [0, 0, 0, 120],
      [0, h, 0, h - 120],
    ] as const) {
      const burn = c.createLinearGradient(x1, y1, x2, y2);
      burn.addColorStop(0, "rgba(92,50,20,0.78)");
      burn.addColorStop(0.45, "rgba(120,72,32,0.26)");
      burn.addColorStop(1, "rgba(120,72,32,0)");
      c.fillStyle = burn;
      c.fillRect(0, 0, w, h);
    }
    c.restore();
  });
}

/** Dark planks under the map, with the light falling off to the sides. */
export function table(): CanvasTexture {
  return canvas(1024, 640, (c) => {
    grain = 400;
    for (let row = 0; row < 5; row++) {
      const y = row * 128;
      c.fillStyle = ["#22343c", "#1e2f37", "#253840", "#1d2d35", "#213239"][row] as string;
      c.fillRect(0, y, 1024, 128);
      for (let n = 0; n < 46; n++) {
        const [at, x, l] = [y + any(4, 124), any(-100, 1000), any(80, 420)];
        c.strokeStyle = n % 3 ? "rgba(8,16,22,0.30)" : "rgba(120,150,150,0.10)";
        c.lineWidth = any(0.8, 2.6);
        c.beginPath();
        c.moveTo(x, at);
        c.bezierCurveTo(x + l / 3, at + any(-6, 6), x + (l * 2) / 3, at + any(-6, 6), x + l, at);
        c.stroke();
      }
      c.fillStyle = "rgba(4,9,13,0.85)";
      c.fillRect(0, y, 1024, 4);
    }
    const dark = c.createRadialGradient(512, 320, 200, 512, 320, 640);
    dark.addColorStop(0, "rgba(5,9,13,0)");
    dark.addColorStop(1, "rgba(5,9,13,0.92)");
    c.fillStyle = dark;
    c.fillRect(0, 0, 1024, 640);
  });
}

/** Pixels of one square on the sheet with the names. */
const SQUARE = 128;

/** Names in the top left corners of the zones, for a sheet that lies on the whole maze. */
export function names(
  w: number,
  h: number,
  font: string,
  zones: readonly { x: number; y: number; w: number; text: string }[],
): CanvasTexture {
  return canvas(w * SQUARE, h * SQUARE, (c) => {
    // Larger mazes are seen from further away.
    c.font = `800 ${Math.round(15 + 1.6 * w)}px ${font}`;
    c.textBaseline = "top";
    c.fillStyle = "#3a2a20";
    for (const zone of zones) {
      const room = zone.w * SQUARE - 24;
      const wide = Math.min(1, room / c.measureText(zone.text).width);
      // The camera looks from the side, so the letters are taller than they seem.
      c.setTransform(wide, 0, 0, 1.25, zone.x * SQUARE + 13, zone.y * SQUARE + 12);
      c.fillText(zone.text, 0, 0);
    }
  });
}

/** A round light that ends softly. */
export function light(): CanvasTexture {
  return canvas(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.35, "rgba(255,255,255,0.52)");
    g.addColorStop(0.7, "rgba(255,255,255,0.13)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
}

/** One stroke of a dry brush, white, to be coloured. */
export function brush(): CanvasTexture {
  return canvas(256, 48, (c) => {
    grain = 900;
    for (let n = 0; n < 26; n++) {
      const y = 9 + n * 1.2;
      c.strokeStyle = `rgba(255,255,255,${any(0.45, 1)})`;
      c.lineWidth = 2.2;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(any(6, 22), y + any(-2, 2));
      c.bezierCurveTo(80, y + any(-4, 2), 170, y + any(-2, 4), any(226, 250), y + any(-3, 3));
      c.stroke();
    }
  });
}
