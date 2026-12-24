import { Color } from "three";

export const INK = "#2a2433";
export const CREAM = "#fbf0d9";
export const BRASS = "#f0ae33";
export const RED = "#d8432c";

/** One part of the climb, as few flat inks as a poster would use. */
export interface Band {
  sky: [string, string];
  sun: string;
  far: [string, string, string];
  light: string;
  mid: string;
  dark: string;
  top: string;
  topDark: string;
  mist: string;
}

export const BANDS: readonly Band[] = [
  {
    sky: ["#5fb0bd", "#fbe6b4"],
    sun: "#fff6d8",
    far: ["#a9cbbb", "#7fb0a6", "#568c86"],
    light: "#dda066",
    mid: "#b9713f",
    dark: "#814b39",
    top: "#a3bd4f",
    topDark: "#64893c",
    mist: "#f4dcab",
  },
  {
    sky: ["#3c8db6", "#d8ebdf"],
    sun: "#fffbe8",
    far: ["#a5c1cb", "#7899ae", "#4f7089"],
    light: "#cdb095",
    mid: "#98756a",
    dark: "#5c4855",
    top: "#dcc58c",
    topDark: "#a98f62",
    mist: "#cfe2d8",
  },
  {
    sky: ["#3a3d78", "#fbb07c"],
    sun: "#ffe0a8",
    far: ["#cf97a1", "#956f99", "#574a80"],
    light: "#b79dba",
    mid: "#7c6a96",
    dark: "#453d68",
    top: "#fff6ee",
    topDark: "#d6cbe6",
    mist: "#f2b69b",
  },
];

/** Blends two bands. `at` counts bands, such as 1.3. */
export function bandAt(at: number, pick: (b: Band) => string, out: Color): Color {
  const low = Math.max(0, Math.min(BANDS.length - 1, Math.floor(at)));
  const high = Math.min(BANDS.length - 1, low + 1);
  return out.set(pick(BANDS[low] as Band)).lerp(other.set(pick(BANDS[high] as Band)), Math.max(0, at - low));
}

const other = new Color();
