import { seatLook, shapePoints } from "@gamerr/kit";
import { CanvasTexture, SRGBColorSpace } from "three";
import { RULES } from "../sim/rules.ts";

const BURNT = "#3b2018";

function canvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const el = document.createElement("canvas");
  el.width = el.height = size;
  return [el, el.getContext("2d") as CanvasRenderingContext2D];
}

function finish(el: HTMLCanvasElement): CanvasTexture {
  const map = new CanvasTexture(el);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

/** Year rings that wobble together, as in a real tree. */
function grain(pen: CanvasRenderingContext2D, size: number, count: number, ink: string): void {
  const half = size / 2;
  pen.strokeStyle = ink;
  for (let i = 1; i < count; i++) {
    const r = (i / count) ** 0.92 * half;
    pen.lineWidth = (0.6 + Math.random() * 1.6) * (size / 1024);
    pen.globalAlpha = 0.12 + Math.random() * 0.26;
    pen.beginPath();
    for (let a = 0; a <= 72; a++) {
      const turn = (a / 72) * Math.PI * 2;
      const wave = 1 + 0.018 * Math.sin(turn * 3 + 1) + 0.011 * Math.sin(turn * 7 + i * 0.05);
      pen.lineTo(half + Math.cos(turn) * r * wave, half + Math.sin(turn) * r * wave);
    }
    pen.stroke();
  }
  pen.globalAlpha = 1;
}

/** The face of a target: raw wood with stained rings and burnt lines and numbers. */
export function targetFace(radius: number, times: number): CanvasTexture {
  const size = 1024;
  const half = size / 2;
  const [el, pen] = canvas(size);
  const stains = ["#8f2f22", "#e9cf9c", "#b0643c", "#ecd3a2"];
  for (let i = RULES.rings.length - 1; i >= 0; i--) {
    const to = Math.min(1, (RULES.rings[i] as { to: number }).to);
    pen.fillStyle = stains[i] as string;
    pen.beginPath();
    pen.arc(half, half, to * half, 0, Math.PI * 2);
    pen.fill();
  }
  grain(pen, size, 46, "#5a3018");
  // Cracks from drying, thin and few.
  pen.strokeStyle = BURNT;
  pen.globalAlpha = 0.55;
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + Math.random() * 0.5;
    const from = 0.78 + Math.random() * 0.1;
    pen.lineWidth = 2 + Math.random() * 4;
    pen.beginPath();
    pen.moveTo(half + Math.cos(a) * half, half + Math.sin(a) * half);
    pen.lineTo(half + Math.cos(a + 0.03) * half * from, half + Math.sin(a + 0.03) * half * from);
    pen.stroke();
  }
  pen.globalAlpha = 1;
  pen.lineWidth = 11;
  for (const { to } of RULES.rings) {
    if (to > 1) continue;
    pen.beginPath();
    pen.arc(half, half, to * half, 0, Math.PI * 2);
    pen.stroke();
  }
  // Numbers have the same size on the wall whatever the size of the slice, while they fit.
  const tall = Math.min(0.2, 0.42 / radius) * size * 0.62;
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.font = `900 ${tall}px "Archivo Variable", sans-serif`;
  let inner = 0;
  for (const { to, points } of RULES.rings) {
    const outer = Math.min(1, to);
    const r = inner === 0 ? 0 : ((inner + outer) / 2) * half;
    pen.fillStyle = inner === 0 ? "#f3dcae" : BURNT;
    for (const a of inner === 0 ? [0] : [0, Math.PI]) {
      pen.save();
      pen.translate(half + Math.sin(a) * r, half - Math.cos(a) * r);
      pen.fillText(String(points * times), 0, 0);
      pen.restore();
    }
    inner = outer;
  }
  return finish(el);
}

/** Plain end grain for the wood pile. */
export function logFace(): CanvasTexture {
  const [el, pen] = canvas(256);
  pen.fillStyle = "#ffffff";
  pen.fillRect(0, 0, 256, 256);
  grain(pen, 256, 13, "#1c2a33");
  pen.strokeStyle = "#54646c";
  pen.lineWidth = 12;
  pen.beginPath();
  pen.arc(128, 128, 122, 0, Math.PI * 2);
  pen.stroke();
  return finish(el);
}

/** A golden knot with its number. */
export function knotFace(times: number): CanvasTexture {
  const [el, pen] = canvas(256);
  pen.fillStyle = "#ffcf4d";
  pen.beginPath();
  pen.arc(128, 128, 122, 0, Math.PI * 2);
  pen.fill();
  pen.lineWidth = 14;
  pen.strokeStyle = BURNT;
  pen.stroke();
  pen.fillStyle = BURNT;
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.font = '900 150px "Archivo Variable", sans-serif';
  pen.fillText(String(RULES.knotPoints * times), 128, 138);
  return finish(el);
}

/** A seat's shape on a dark coin. The second picture has a golden rim, for the leader. */
export function badgeFace(seat: number, crowned: boolean): CanvasTexture {
  const { color, shape } = seatLook(seat);
  const [el, pen] = canvas(128);
  pen.fillStyle = "#1a1512";
  pen.beginPath();
  pen.arc(64, 64, 62, 0, Math.PI * 2);
  pen.fill();
  if (crowned) {
    pen.strokeStyle = "#ffcf4d";
    pen.lineWidth = 11;
    pen.beginPath();
    pen.arc(64, 64, 56, 0, Math.PI * 2);
    pen.stroke();
  }
  pen.fillStyle = color;
  pen.beginPath();
  for (const [x, y] of shapePoints(shape)) pen.lineTo(64 + x * 37, 64 - y * 37);
  pen.fill();
  return finish(el);
}
