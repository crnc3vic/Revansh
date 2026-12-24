import { CanvasTexture, RepeatWrapping, SRGBColorSpace, type Texture } from "three";
import type { Theme } from "../sim/islands.ts";

export const PAINT = {
  cream: "#fff3da",
  ink: "#17343b",
  clay: "#b0694a",
  wood: "#8a6a48",
  leaf: "#5f7d4c",
  blossom: "#e3a5a4",
  gold: "#ffc229",
  grey: "#8f979b",
};

/** The colours of a kind of island. Muted, so that the players stand out. */
export interface Look {
  floor: string;
  /** Every second tile is a little different. */
  floor2: string;
  side: string;
  wall: string;
  roof: string;
  bench: string;
  plank: string;
  sea: string;
  /** Height of the sea below the ground. */
  depth: number;
  paving: "stone" | "wood" | "earth";
}

export const LOOKS: Record<Theme, Look> = {
  yard: {
    floor: "#d8cbb0",
    floor2: "#cfc1a4",
    side: "#a8977a",
    wall: "#e6dcc6",
    roof: "#b26a4b",
    bench: "#b3a78f",
    plank: "#a98a62",
    sea: "#17798c",
    depth: 1.3,
    paving: "stone",
  },
  harbour: {
    floor: "#bca98a",
    floor2: "#b19d7e",
    side: "#6d5a45",
    wall: "#d6d0c2",
    roof: "#5d8792",
    bench: "#8d99a0",
    plank: "#93754f",
    sea: "#126f86",
    depth: 1.1,
    paving: "wood",
  },
  cliff: {
    floor: "#cdb9a5",
    floor2: "#c4ae98",
    side: "#94755f",
    wall: "#b99f8a",
    roof: "#d3c0ac",
    bench: "#a98f7a",
    plank: "#9b7a52",
    sea: "#135a74",
    depth: 9,
    paving: "stone",
  },
  garden: {
    floor: "#b9b184",
    floor2: "#b0a879",
    side: "#8c6b4c",
    wall: "#d5cab2",
    roof: "#c2b698",
    bench: "#66804f",
    plank: "#a08058",
    sea: "#1c7787",
    depth: 1.2,
    paving: "earth",
  },
};

/** Shades of white that are laid over a colour. One texture covers 4 by 4 tiles. */
export function paving(kind: Look["paving"]): Texture {
  const size = 512;
  const el = document.createElement("canvas");
  el.width = el.height = size;
  const g = el.getContext("2d") as CanvasRenderingContext2D;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, size, size);
  const r = Math.random;
  if (kind === "stone") {
    // Worn slabs in rows, each with its own shade and a soft joint.
    for (let y = 0; y < size; y += 64) {
      for (let x = (y / 64) % 2 ? -40 : 0; x < size; ) {
        const w = 64 + Math.floor(r() * 3) * 22;
        const shade = 226 + Math.floor(r() * 29);
        g.fillStyle = "#c9bda6";
        g.fillRect(x, y, w, 64);
        g.fillStyle = `rgb(${shade},${shade},${shade - 4})`;
        g.beginPath();
        g.roundRect(x + 2, y + 2, w - 4, 60, 9);
        g.fill();
        x += w;
      }
    }
  } else if (kind === "wood") {
    for (let x = 0; x < size; x += 32) {
      const shade = 214 + Math.floor(r() * 41);
      g.fillStyle = `rgb(${shade},${shade},${shade - 6})`;
      g.fillRect(x, 0, 32, size);
      g.fillStyle = "rgba(60,40,20,0.38)";
      g.fillRect(x, 0, 3, size);
      const cut = r() * size;
      g.fillRect(x, cut, 32, 3);
      g.fillStyle = "rgba(50,35,20,0.5)";
      for (const dy of [9, -9]) for (const dx of [9, 25]) g.fillRect(x + dx - 1, cut + dy, 3, 3);
      g.strokeStyle = "rgba(80,60,40,0.13)";
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.moveTo(x + 6 + i * 9, 0);
        g.lineTo(x + 5 + i * 9 + r() * 4, size);
        g.stroke();
      }
    }
  } else {
    for (let i = 0; i < 900; i++) {
      const dark = r() < 0.6;
      g.fillStyle = dark ? "rgba(90,80,40,0.10)" : "rgba(255,250,210,0.2)";
      g.beginPath();
      g.ellipse(r() * size, r() * size, 3 + r() * 16, 2 + r() * 8, r() * 3, 0, 7);
      g.fill();
    }
    g.strokeStyle = "rgba(70,95,40,0.4)";
    g.lineWidth = 3;
    for (let i = 0; i < 90; i++) {
      const x = r() * size;
      const y = r() * size;
      for (const d of [-5, 0, 5]) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + d, y - 11);
        g.stroke();
      }
    }
  }
  const texture = new CanvasTexture(el);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}
