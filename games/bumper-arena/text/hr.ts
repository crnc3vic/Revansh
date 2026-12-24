import { plural } from "@gamerr/kit";
import type { Text } from "./en.ts";

const points = (n: number) => `${n} ${plural("hr", n, { one: "bod", few: "boda", other: "bodova" })}`;

export const hr: Text = {
  title: "Guraj!",
  tagline: "Naguraj ekipu u bazen i pazi na pod.",
  how: {
    goal: "Naguraj druge u vodu i ostani na suhom dulje od svih.",
    play: "Kreći se palicom. Drži Guraj za zalet, pusti za nalet.",
    tip: "Puni zalet lomi pod na kojem završiš, zato se ne zaustavljaj.",
  },
  awards: {
    crownThief: "Lov na krunu",
    lastOneDry: "Suho do samog kraja",
    biggestBelly: "Trbuh za poštovanje",
    floorBreaker: "Račun za pločice",
    gapLeaper: "Skok preko rupe",
    keenestSwimmer: "Sezonska karta za bazen",
    driestFeet: "Suha stopala",
    cleanestHippo: "Čistoća je pola zdravlja",
  },
  floors: { bigBath: "Velika kada", plughole: "Odvod", twinTubs: "Dvije kade", cross: "Križanje" },

  watching: "Gledaš",
  shove: "Guraj",
  points,
  lastRoundNext: "Slijedi zadnja runda.",
  nextFloor: "Stiže novi pod.",
  lastDry: "Suha pobjeda!",
  out: "Ispadaš. Uživaj u kupanju!",
  stayDry: "Ostani na suhom!",
  watchDecider: "Gledaj doigravanje",
  swim: (seconds) => `Plivaj! Povratak za ${seconds}`,
  splash: "Pljus!",

  lastStand: "Zadnji otok!",

  go: "Guraj!",
  deciderCall: "Doigravanje!",
  decider: "Doigravanje",
  deciderPrize: "Tko ostane na suhom, uzima sve",
  standPrize: (n) => `Tko ostane na suhom, uzima ${points(n)}`,
  winsStand: (won) => `ostaje na suhom  ${won}`,
  winsDecider: "pobjeđuje u doigravanju",
  round: (n, of) => `Runda ${n}/${of}`,
  afterRound: (n, of) => `Nakon runde ${n}/${of}`,
  lastRoundPrize: (n) => `Zadnja runda: tko ostane na suhom, uzima ${points(n)}`,
};
