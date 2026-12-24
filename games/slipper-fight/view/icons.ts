import { CanvasTexture, SRGBColorSpace } from "three";
import { JARS, type JarKind } from "../sim/rules.ts";

const ring = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const slipper = (x: number, y: number) =>
  `M${x - 3} ${y - 5}a3 4 0 0 1 6 0c0 2-1 3-1 5s1 2 1 4a3 3 0 0 1-6 0c0-2 1-2 1-4s-1-3-1-5z`;

/** One path for each jar, in a box of 24 by 24, filled with the even-odd rule. */
export const ICONS: Record<JarKind, string> = {
  fire: "M12 1c1 5 7 7 7 13.5A7 7 0 0 1 12 22a7 7 0 0 1-7-7.500c0-3.500 2.500-5 2.500-8.500 2 1 3 2.500 3.200 4.500C12 8 12.500 5 12 1z",
  ice: "M10.800 1.500h2.400v21h-2.400zM2.300 7.800l1.200-2.100 18.200 10.500-1.200 2.100zM20.500 5.700l1.200 2.100L3.500 18.300l-1.200-2.100z",
  boom: "M12 1l2.500 5.500L20 4l-2 5.500 5 2.500-5 2.500 2 5.500-5.500-2.500L12 23l-2.500-5.500L4 20l2-5.500L1 12l5-2.500L4 4l5.500 2.500z",
  sale: ring(12, 5, 2.8) + ring(5, 9, 2.4) + ring(19, 9, 2.4) + ring(3.5, 16, 2.1) + ring(20.5, 16, 2.1),
  pair: slipper(7, 12) + slipper(17, 12),
  ghost: `M12 2a7.500 7.500 0 0 0-7.500 7.500V22l2.500-2 2.500 2 2.500-2 2.500 2 2.500-2 2.500 2V9.500A7.500 7.500 0 0 0 12 2z${ring(9.2, 10, 1.5)}${ring(14.8, 10, 1.5)}`,
  call: "M12 2L1.500 12H5v9h5v-6h4v6h5v-9h3.500z",
  string: "M3 21c0-9 5-14 12-14V2l8 7.500-8 7.500v-5c-5 0-8 3-8 9z",
  pot: "M4.500 11h15l-2.500 11H7zM12 10C7.500 10 5 7 5 2.500c3.500 0 6 1.200 7 3.500 1-2.300 3.500-3.500 7-3.500C19 7 16.500 10 12 10z",
  twin: `${ring(7, 6.5, 3.5)}${ring(17, 6.5, 3.5)}M1.500 21c0-6 2-9.500 5.500-9.500s4.500 2 4.500 9.500zM12.500 21c0-7.500 1-9.500 4.500-9.500s5.500 3.500 5.500 9.500z`,
  coffee:
    "M3 9h14v6a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6zM17 10h1.500a3.500 3.500 0 0 1 0 7H16v-2.200h2.300a1.300 1.300 0 0 0 0-2.600H17zM6.500 2h2v5h-2zM11.500 2h2v5h-2z",
  tray: "M12 1.500l9 3.200V11c0 6-4 9.500-9 11.500C7 20.500 3 17 3 11V4.700z",
  line: "M12 9.500L7.500 2h9zM12 14.500l4.500 7.500h-9zM9.500 12L2 16.500v-9zM14.500 12L22 7.500v9z",
  glasses: `${ring(6.5, 13, 5.5)}${ring(6.5, 13, 3)}${ring(17.5, 13, 5.5)}${ring(17.5, 13, 3)}M10.500 10.500h3v2.200h-3z`,
};

/** Red hurts others, violet is a trick, green helps, yellow is for everyone at once. */
export const ICON_COLORS: Record<JarKind, string> = {
  fire: "#d8492b",
  ice: "#d8492b",
  boom: "#d8492b",
  sale: "#d8492b",
  pair: "#d8492b",
  ghost: "#d8492b",
  call: "#7a4bb8",
  string: "#7a4bb8",
  pot: "#7a4bb8",
  twin: "#7a4bb8",
  coffee: "#2c7d4f",
  tray: "#2c7d4f",
  line: "#b07a12",
  glasses: "#b07a12",
};

const CELL = 128;
const ACROSS = 4;

/** All pictures on one texture, each on a round plate. */
export function iconSheet(): CanvasTexture {
  const el = document.createElement("canvas");
  el.width = el.height = CELL * ACROSS;
  const g = el.getContext("2d") as CanvasRenderingContext2D;
  JARS.forEach((kind, i) => {
    g.save();
    g.translate(((i % ACROSS) + 0.5) * CELL, (Math.floor(i / ACROSS) + 0.5) * CELL);
    g.beginPath();
    g.arc(0, 0, 60, 0, 7);
    g.fillStyle = "#fff6e2";
    g.fill();
    g.beginPath();
    g.arc(0, 0, 51, 0, 7);
    g.fillStyle = ICON_COLORS[kind];
    g.fill();
    g.scale(2.9, 2.9);
    g.translate(-12, -12);
    g.fillStyle = "#fff6e2";
    g.fill(new Path2D(ICONS[kind]), "evenodd");
    g.restore();
  });
  const texture = new CanvasTexture(el);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Corners of one picture on the sheet: left, right, bottom, top. */
export function iconCorners(kind: JarKind): [number, number, number, number] {
  const i = JARS.indexOf(kind);
  const x = (i % ACROSS) / ACROSS;
  const y = 1 - Math.floor(i / ACROSS) / ACROSS;
  return [x, x + 1 / ACROSS, y - 1 / ACROSS, y];
}

export function iconElement(kind: JarKind): SVGSVGElement {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.style.setProperty("--plate", ICON_COLORS[kind]);
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", ICONS[kind]);
  path.setAttribute("fill-rule", "evenodd");
  path.setAttribute("fill", "#fff6e2");
  svg.append(path);
  return svg;
}
