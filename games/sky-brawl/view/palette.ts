/** Three hours of one evening, one for each roof, and the storm. */
export interface Hour {
  /** Sky from top to horizon. */
  sky: [string, string, string];
  sun: string;
  /** Height of the sun, and its size. */
  sunAt: [number, number, number];
  haze: string;
  far: string;
  near: string;
  wall: string;
  wallLow: string;
  trim: string;
  tile: string;
  tileDark: string;
  glass: string;
  key: string;
  keyPower: number;
  fill: string;
  ground: string;
  fillPower: number;
}

const GOLD: Hour = {
  sky: ["#2f7c93", "#8fbfb0", "#ffd9a0"],
  sun: "#fff0c4",
  sunAt: [-13, 3, 3.4],
  haze: "#f6cf9d",
  far: "#a9b7a6",
  near: "#5f7f86",
  wall: "#c98b62",
  wallLow: "#a86f58",
  trim: "#f6e6c6",
  tile: "#a5492f",
  tileDark: "#8a3a29",
  glass: "#ffd98a",
  key: "#ffe6bd",
  keyPower: 3,
  fill: "#a9d4dc",
  ground: "#b06a4a",
  fillPower: 1.25,
};

const DUSK: Hour = {
  sky: ["#27305f", "#a0527c", "#ffab74"],
  sun: "#ffd3a1",
  sunAt: [12, 0, 4.4],
  haze: "#e58c7a",
  far: "#8c5a80",
  near: "#4c3f6b",
  wall: "#4f7a86",
  wallLow: "#3f5574",
  trim: "#f3dcc4",
  tile: "#6b3a55",
  tileDark: "#582f4a",
  glass: "#ffcf73",
  key: "#ffd0a6",
  keyPower: 2.7,
  fill: "#a8a4e6",
  ground: "#7d4560",
  fillPower: 1.35,
};

const NIGHT: Hour = {
  sky: ["#0d1a30", "#1f4159", "#5b8890"],
  sun: "#dbeef0",
  sunAt: [9, 11, 1.9],
  haze: "#3f6875",
  far: "#33586a",
  near: "#1d3547",
  wall: "#6d5a66",
  wallLow: "#3b4256",
  trim: "#d9dccb",
  tile: "#39495a",
  tileDark: "#2e3b4b",
  glass: "#ffc861",
  key: "#d5ebf5",
  keyPower: 2.6,
  fill: "#86b0d0",
  ground: "#3d4a5c",
  fillPower: 1.5,
};

/** The first roof again, under heavy clouds. */
const STORM: Hour = {
  sky: ["#1b262c", "#3d5557", "#8a9a7e"],
  sun: "#c9d3b4",
  sunAt: [-13, 3, 2.6],
  haze: "#5d7370",
  far: "#5b7271",
  near: "#2c4249",
  wall: "#8a5b4a",
  wallLow: "#5b4a4c",
  trim: "#d5d3bd",
  tile: "#6d3329",
  tileDark: "#582a25",
  glass: "#ffcf73",
  key: "#dbe6d8",
  keyPower: 2.4,
  fill: "#93b3b5",
  ground: "#5a4a45",
  fillPower: 1.6,
};

/** One for each roof, and the last one for the storm. */
export const HOURS: readonly Hour[] = [GOLD, DUSK, NIGHT, STORM];
export const CREAM = "#fff4dc";
export const INK = "#1c2233";
export const BRASS = "#f0b43c";
