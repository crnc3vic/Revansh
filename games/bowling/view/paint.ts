import { seatLook, shapePoints } from "@gamerr/kit";
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";
import { RULES } from "../sim/rules.ts";

/** Muted colours of the room. The players and the brass are the only bright things. */
export const ROOM = {
  dark: "#0d2024",
  teal: "#17454b",
  sea: "#2a6b6c",
  plum: "#3b1b2b",
  wine: "#5b2436",
  brass: "#d9a441",
  cream: "#f6e7c8",
  coral: "#d8593a",
  walnut: "#5a3320",
};

function canvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const el = document.createElement("canvas");
  el.width = width;
  el.height = height;
  return [el, el.getContext("2d") as CanvasRenderingContext2D];
}

function finish(el: HTMLCanvasElement, repeat = false): CanvasTexture {
  const map = new CanvasTexture(el);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  if (repeat) map.wrapS = map.wrapT = RepeatWrapping;
  return map;
}

/** Narrow boards with arrows, dots and the light of the pin deck. The top of the picture is the pin end. */
export function laneTexture(from: number, to: number): CanvasTexture {
  const [w, h] = [256, 1024];
  const [el, pen] = canvas(w, h);
  const y = (z: number) => h * (1 - (z - from) / (to - from));
  const boards = 13;
  for (let i = 0; i < boards; i++) {
    const tone = ["#e3a45c", "#d8954d", "#e9b26c", "#cf8a45"][(i * 7) % 4] as string;
    pen.fillStyle = tone;
    pen.fillRect((i * w) / boards, 0, w / boards + 1, h);
    pen.globalAlpha = 0.16;
    pen.strokeStyle = "#7a4218";
    for (let k = 0; k < 5; k++) {
      const x = ((i + Math.random()) * w) / boards;
      const top = Math.random() * h;
      pen.beginPath();
      pen.moveTo(x, top);
      pen.lineTo(x + (Math.random() - 0.5) * 4, top + 80 + Math.random() * 260);
      pen.stroke();
    }
    pen.globalAlpha = 0.5;
    pen.fillStyle = "#8a4f22";
    pen.fillRect((i * w) / boards, 0, 1.5, h);
    pen.globalAlpha = 1;
  }
  // Boomerangs point the way.
  pen.fillStyle = "#7c2b22";
  for (let i = -2; i <= 2; i++) {
    const cx = w / 2 + (i * w) / 6;
    const cy = y(RULES.length * 0.34 - Math.abs(i) * 0.22);
    pen.beginPath();
    pen.moveTo(cx, cy - 26);
    pen.lineTo(cx + 13, cy + 16);
    pen.lineTo(cx, cy + 6);
    pen.lineTo(cx - 13, cy + 16);
    pen.fill();
  }
  // The foul line.
  pen.fillStyle = "#33160f";
  pen.fillRect(0, y(0.06), w, y(0) - y(0.06));
  // Lamps shine on the pins, and the rest lies in a warm half-light.
  const light = pen.createLinearGradient(0, 0, 0, h);
  light.addColorStop(0, "rgb(255 238 190 / 0.6)");
  light.addColorStop(0.17, "rgb(255 226 170 / 0.42)");
  light.addColorStop(0.32, "rgb(120 50 20 / 0.12)");
  light.addColorStop(0.7, "rgb(90 30 20 / 0.24)");
  light.addColorStop(1, "rgb(255 210 150 / 0.12)");
  pen.fillStyle = light;
  pen.fillRect(0, 0, w, h);
  return finish(el);
}

/** Carpet with boomerangs, atoms and small stars. */
export function carpetTexture(): CanvasTexture {
  const size = 512;
  const [el, pen] = canvas(size, size);
  pen.fillStyle = ROOM.plum;
  pen.fillRect(0, 0, size, size);
  const boomerang = (x: number, y: number, turn: number, color: string) => {
    pen.save();
    pen.translate(x, y);
    pen.rotate(turn);
    pen.fillStyle = color;
    pen.beginPath();
    pen.moveTo(-58, 34);
    pen.quadraticCurveTo(-24, -40, 0, -40);
    pen.quadraticCurveTo(24, -40, 58, 34);
    pen.quadraticCurveTo(62, 48, 46, 44);
    pen.quadraticCurveTo(14, 2, 0, 2);
    pen.quadraticCurveTo(-14, 2, -46, 44);
    pen.quadraticCurveTo(-62, 48, -58, 34);
    pen.fill();
    pen.restore();
  };
  const star = (x: number, y: number, r: number, color: string) => {
    pen.strokeStyle = color;
    pen.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 4;
      const far = i % 2 === 0 ? r : r * 0.5;
      pen.beginPath();
      pen.moveTo(x - Math.cos(a) * far, y - Math.sin(a) * far);
      pen.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far);
      pen.stroke();
    }
  };
  boomerang(120, 120, 0.3, "#6d2b3f");
  boomerang(380, 200, 2.4, "#1f4d52");
  boomerang(170, 380, 4.1, "#7a4a2c");
  boomerang(410, 430, 5.3, "#6d2b3f");
  star(260, 60, 26, "#8a6233");
  star(60, 260, 20, "#2d6163");
  star(290, 310, 22, "#8a6233");
  star(480, 320, 16, "#2d6163");
  star(300, 480, 18, "#8a6233");
  return finish(el, true);
}

/** The panel above the pins: leaning blocks and sunbursts. */
export function panelTexture(): CanvasTexture {
  const [w, h] = [1024, 256];
  const [el, pen] = canvas(w, h);
  pen.fillStyle = ROOM.teal;
  pen.fillRect(0, 0, w, h);
  const tones = [ROOM.sea, "#1d5257", ROOM.wine, "#8d5a2c", "#1d5257", ROOM.sea, "#235d60", ROOM.wine];
  tones.forEach((tone, i) => {
    const x = (i * w) / tones.length;
    pen.fillStyle = tone;
    pen.beginPath();
    pen.moveTo(x + 14, h);
    pen.lineTo(x + 50, 0);
    pen.lineTo(x + 114, 0);
    pen.lineTo(x + 78, h);
    pen.fill();
  });
  for (const [x, y, r] of [
    [256, 118, 74],
    [768, 138, 74],
  ] as const) {
    pen.strokeStyle = ROOM.brass;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const far = i % 2 === 0 ? r : r * 0.66;
      pen.lineWidth = i % 2 === 0 ? 5 : 3;
      pen.beginPath();
      pen.moveTo(x + Math.cos(a) * 20, y + Math.sin(a) * 20);
      pen.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far);
      pen.stroke();
      if (i % 2) continue;
      pen.fillStyle = ROOM.brass;
      pen.beginPath();
      pen.arc(x + Math.cos(a) * far, y + Math.sin(a) * far, 6, 0, 7);
      pen.fill();
    }
    pen.fillStyle = ROOM.coral;
    pen.beginPath();
    pen.arc(x, y, 18, 0, 7);
    pen.fill();
  }
  return finish(el, true);
}

/** A bowling ball with the player's shape on two sides and three finger holes. */
export function ballTexture(seat: number): CanvasTexture {
  const { color, ink, shape } = seatLook(seat);
  const [w, h] = [512, 256];
  const [el, pen] = canvas(w, h);
  pen.fillStyle = color;
  pen.fillRect(0, 0, w, h);
  // Swirls, as in cast resin.
  pen.strokeStyle = ink;
  pen.globalAlpha = 0.16;
  for (let i = 0; i < 9; i++) {
    pen.lineWidth = 3 + (i % 3) * 4;
    pen.beginPath();
    for (let x = 0; x <= w; x += 16) pen.lineTo(x, (i + 0.5) * 29 + Math.sin((x / w) * Math.PI * 4 + i) * 15);
    pen.stroke();
  }
  pen.globalAlpha = 1;
  pen.fillStyle = ink;
  for (const cx of [128, 384]) {
    pen.beginPath();
    for (const [x, y] of shapePoints(shape)) pen.lineTo(cx + x * 46, 128 - y * 46);
    pen.fill();
  }
  pen.fillStyle = "#1a1012";
  for (const [x, y] of [
    [240, 104],
    [272, 104],
    [256, 150],
  ] as const) {
    pen.beginPath();
    pen.arc(x, y, 12, 0, 7);
    pen.fill();
  }
  return finish(el);
}

/** A soft round spot, for shadows and light. */
export function softTexture(): CanvasTexture {
  const [el, pen] = canvas(128, 128);
  const g = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgb(255 255 255 / 1)");
  g.addColorStop(0.45, "rgb(255 255 255 / 0.5)");
  g.addColorStop(1, "rgb(255 255 255 / 0)");
  pen.fillStyle = g;
  pen.fillRect(0, 0, 128, 128);
  return finish(el);
}
