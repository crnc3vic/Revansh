import { seatLook, shapePoints } from "@gamerr/kit";
import { CanvasTexture, SRGBColorSpace } from "three";

/** Muted colours of the fair. Only the players are bright. */
export const FAIR = {
  cream: "#f4e6cc",
  rust: "#c8553d",
  teal: "#2f5d62",
  gold: "#e9b44c",
  dusk: "#2a1f2d",
};

type Pen = CanvasRenderingContext2D;

function painted(width: number, height: number, paint: (pen: Pen) => void): CanvasTexture {
  const el = document.createElement("canvas");
  el.width = width;
  el.height = height;
  paint(el.getContext("2d") as Pen);
  const map = new CanvasTexture(el);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

/** Old boards across the pier, with a worn runner painted down the middle. The top of the picture is the far end. */
export function deckTexture(): CanvasTexture {
  return painted(1024, 2048, (pen) => {
    const boards = 44;
    const h = 2048 / boards;
    for (let i = 0; i < boards; i++) {
      pen.fillStyle = ["#9c7757", "#8f6b4e", "#a5805e", "#94704f", "#87644a"][(i * 7 + (i >> 2)) % 5] as string;
      pen.fillRect(0, i * h, 1024, h);
      pen.strokeStyle = "rgb(70 40 28 / 0.22)";
      pen.lineWidth = 2;
      for (let k = 0; k < 6; k++) {
        const y = (i + 0.15 + Math.random() * 0.7) * h;
        const x = Math.random() * 900;
        pen.beginPath();
        pen.moveTo(x, y);
        pen.quadraticCurveTo(x + 100, y + 5, x + 120 + Math.random() * 250, y);
        pen.stroke();
      }
    }
    // The runner, faded where people walk.
    const stripe = (x: number, w: number, color: string) => {
      pen.fillStyle = color;
      pen.fillRect(x, 0, w, 2048);
    };
    stripe(96, 26, "rgb(244 230 204 / 0.5)");
    stripe(902, 26, "rgb(244 230 204 / 0.5)");
    stripe(122, 780, "rgb(47 93 98 / 0.36)");
    // Arrows point at the pins.
    pen.fillStyle = "rgb(233 180 76 / 0.55)";
    for (const [x, y] of [
      [512, 760],
      [352, 830],
      [672, 830],
    ] as const) {
      pen.beginPath();
      pen.moveTo(x, y - 90);
      pen.lineTo(x + 34, y + 40);
      pen.lineTo(x, y + 14);
      pen.lineTo(x - 34, y + 40);
      pen.fill();
    }
    for (let i = 0; i < boards; i++) {
      pen.fillStyle = "rgb(42 24 28 / 0.75)";
      pen.fillRect(0, i * h, 1024, 4);
      pen.fillStyle = "rgb(255 236 200 / 0.12)";
      pen.fillRect(0, i * h + 4, 1024, 3);
      pen.fillStyle = "rgb(42 24 28 / 0.7)";
      for (const x of [52, 972]) {
        pen.beginPath();
        pen.arc(x, (i + 0.5) * h, 5, 0, 7);
        pen.fill();
      }
    }
    // Warm light of the bulbs on the pins, dusk towards the bowler.
    const light = pen.createLinearGradient(0, 0, 0, 2048);
    light.addColorStop(0, "rgb(255 214 150 / 0.28)");
    light.addColorStop(0.28, "rgb(255 214 150 / 0.2)");
    light.addColorStop(0.6, "rgb(42 31 45 / 0.25)");
    light.addColorStop(1, "rgb(42 31 45 / 0.6)");
    pen.fillStyle = light;
    pen.fillRect(0, 0, 1024, 2048);
  });
}

/** The painted cloth behind everything: a late sun, a big wheel and hills. */
export function skyTexture(): CanvasTexture {
  return painted(1536, 640, (pen) => {
    const sky = pen.createLinearGradient(0, 0, 0, 640);
    sky.addColorStop(0, "#33283f");
    sky.addColorStop(0.45, "#6b4753");
    sky.addColorStop(0.8, "#b8735a");
    pen.fillStyle = sky;
    pen.fillRect(0, 0, 1536, 640);
    // Rays of the sun, as on an old poster.
    pen.save();
    pen.translate(520, 470);
    for (let i = 0; i < 26; i++) {
      pen.rotate((Math.PI * 2) / 26);
      pen.fillStyle = "rgb(233 180 76 / 0.13)";
      pen.beginPath();
      pen.moveTo(0, 0);
      pen.lineTo(1300, -78);
      pen.lineTo(1300, 78);
      pen.fill();
    }
    pen.fillStyle = "#e2a65a";
    pen.beginPath();
    pen.arc(0, 0, 120, 0, 7);
    pen.fill();
    pen.restore();
    // Clouds cut out of card.
    pen.fillStyle = "rgb(244 230 204 / 0.2)";
    for (const [x, y, s] of [
      [250, 300, 1],
      [860, 250, 1.2],
      [1390, 330, 0.9],
    ] as const) {
      pen.beginPath();
      pen.ellipse(x, y, 95 * s, 17 * s, 0, 0, 7);
      pen.ellipse(x - 34 * s, y - 14 * s, 36 * s, 24 * s, 0, 0, 7);
      pen.ellipse(x + 18 * s, y - 22 * s, 42 * s, 32 * s, 0, 0, 7);
      pen.fill();
    }
    pen.fillStyle = "#4a3548";
    pen.beginPath();
    pen.moveTo(0, 640);
    pen.lineTo(0, 500);
    pen.bezierCurveTo(260, 420, 420, 540, 700, 505);
    pen.bezierCurveTo(960, 470, 1200, 540, 1536, 440);
    pen.lineTo(1536, 640);
    pen.fill();
    // The big wheel.
    pen.save();
    pen.translate(1110, 330);
    pen.strokeStyle = "#3a2a3c";
    pen.lineWidth = 12;
    pen.beginPath();
    pen.moveTo(-90, 220);
    pen.lineTo(0, 0);
    pen.lineTo(90, 220);
    pen.stroke();
    pen.lineWidth = 8;
    pen.beginPath();
    pen.arc(0, 0, 160, 0, 7);
    pen.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const [x, y] = [Math.cos(a) * 160, Math.sin(a) * 160];
      pen.lineWidth = 4;
      pen.beginPath();
      pen.moveTo(0, 0);
      pen.lineTo(x, y);
      pen.stroke();
      pen.fillStyle = [FAIR.rust, FAIR.cream, FAIR.teal][i % 3] as string;
      pen.fillRect(x - 15, y, 30, 24);
      pen.fillStyle = "#ffd98a";
      pen.beginPath();
      pen.arc(x, y, 7, 0, 7);
      pen.fill();
    }
    pen.restore();
  });
}

/** The light around a lamp. */
export function glowTexture(): CanvasTexture {
  return painted(64, 64, (pen) => {
    const light = pen.createRadialGradient(32, 32, 4, 32, 32, 32);
    light.addColorStop(0, "rgb(255 196 100 / 0.7)");
    light.addColorStop(0.35, "rgb(255 180 80 / 0.25)");
    light.addColorStop(1, "rgb(255 170 70 / 0)");
    pen.fillStyle = light;
    pen.fillRect(0, 0, 64, 64);
  });
}

/** A lacquered ball in the colour of its bowler, with the shape on two sides and a band around it. */
export function ballTexture(seat: number): CanvasTexture {
  const { color, ink, shape } = seatLook(seat);
  return painted(1024, 512, (pen) => {
    pen.fillStyle = color;
    pen.fillRect(0, 0, 1024, 512);
    pen.lineCap = "round";
    for (let i = 0; i < 26; i++) {
      pen.strokeStyle = i % 2 ? "rgb(255 255 255 / 0.13)" : "rgb(40 10 40 / 0.14)";
      pen.lineWidth = 8 + (i % 5) * 7;
      const x = (i * 211) % 1024;
      const y = (i * 97) % 512;
      pen.beginPath();
      pen.moveTo(x - 100, y);
      pen.bezierCurveTo(x, y - 90, x + 60, y + 90, x + 180, y - 20);
      pen.stroke();
    }
    for (const x of [256, 768]) {
      pen.fillStyle = ink;
      pen.beginPath();
      shapePoints(shape).forEach(([px, py], i) => {
        if (i === 0) pen.moveTo(x + px * 78, 256 - py * 78);
        else pen.lineTo(x + px * 78, 256 - py * 78);
      });
      pen.fill();
      pen.fillStyle = "#1c1220";
      for (const [dx, dy] of [
        [-28, 112],
        [28, 112],
        [0, 146],
      ] as const) {
        pen.beginPath();
        pen.ellipse(x + dx, 256 - dy, 17, 14, 0, 0, 7);
        pen.fill();
      }
    }
  });
}
