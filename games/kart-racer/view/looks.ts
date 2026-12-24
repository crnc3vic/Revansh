import type { RoadId } from "../sim/roads.ts";

/** Colours of one road, as on an old travel poster. */
export interface Look {
  skyTop: string;
  skyLow: string;
  haze: string;
  sun: string;
  /** Where the sun stands, as an angle in the world, and its height. */
  sunAt: [angle: number, height: number, size: number];
  /** Bands of the land, from the lowest to the highest. */
  bands: [string, string, string, string, string];
  /** Rows of far mountains, from the furthest to the nearest. */
  ridges: [string, string, string];
  floor: string;
  road: string;
  line: string;
  verge: string;
  wall: string;
  leaf: [light: string, dark: string];
  trunk: string;
  shadow: string;
  /** What the dark side of the land is mixed with. */
  shade: string;
  dust: string;
  obstacle: "bale" | "barrel" | "pumpkin";
  tree: "pine" | "parasol" | "cypress";
  /** Light on the karts. */
  light: string;
}

export const LOOKS: Record<RoadId, Look> = {
  saddlePass: {
    skyTop: "#4f9fb4",
    skyLow: "#fde9c0",
    haze: "#f2dcb4",
    sun: "#fff6dc",
    sunAt: [0.35, 0.2, 0.085],
    bands: ["#2d5f58", "#3f7a5c", "#6f9f5f", "#b9b56c", "#f3e6c6"],
    ridges: ["#d9cdb4", "#a9bdb0", "#6f9c9a"],
    floor: "#9fbda6",
    road: "#6a5960",
    line: "#fff1d0",
    verge: "#d9b26f",
    wall: "#f4e4bf",
    leaf: ["#2f7a5b", "#174a48"],
    trunk: "#5b3a35",
    shadow: "#23414a",
    shade: "#23414a",
    dust: "#f7e2b4",
    obstacle: "bale",
    tree: "pine",
    light: "#fff1d6",
  },
  saltCoast: {
    skyTop: "#1c93bd",
    skyLow: "#e2f3e2",
    haze: "#d3ece0",
    sun: "#ffffff",
    sunAt: [0.2, 0.42, 0.06],
    bands: ["#e2b978", "#f1d9a3", "#fff6e2", "#f0e2bb", "#8fb27a"],
    ridges: ["#b5dcdc", "#86c3c9", "#4fa5b2"],
    floor: "#17a3ab",
    road: "#77707f",
    line: "#fffaf0",
    verge: "#efc987",
    wall: "#fffdf5",
    leaf: ["#3f8f5a", "#1c5a55"],
    trunk: "#8a5a44",
    shadow: "#3d5a78",
    shade: "#d08a4a",
    dust: "#fff4d8",
    obstacle: "barrel",
    tree: "parasol",
    light: "#fffaf0",
  },
  lanternValley: {
    skyTop: "#2a1c52",
    skyLow: "#ff9d5c",
    haze: "#b9617a",
    sun: "#ffe0a0",
    sunAt: [0.1, 0.07, 0.12],
    bands: ["#2a1e4b", "#41275f", "#66346f", "#94486f", "#d06d6c"],
    ridges: ["#e07f66", "#a3506f", "#5f3268"],
    floor: "#6b3a6b",
    road: "#40325a",
    line: "#ffcf7a",
    verge: "#84476b",
    wall: "#e9a06a",
    leaf: ["#3f3a6e", "#1f1a42"],
    trunk: "#2b1d3a",
    shadow: "#170f30",
    shade: "#170f30",
    dust: "#f7b27a",
    obstacle: "pumpkin",
    tree: "cypress",
    light: "#ffe3c4",
  },
};
