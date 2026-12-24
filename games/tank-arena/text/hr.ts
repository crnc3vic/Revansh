import { plural } from "@gamerr/kit";
import type { Text } from "./en.ts";

export const hr: Text = {
  title: "Rikošet",
  tagline: "Tenkovi u luci. Pogodak od zida vrijedi duplo.",
  how: {
    goal: "Pogađaj suparnike. Pogodak od zida vrijedi duplo.",
    play: "Vozi palicom. Drži Pucaj i okreći cijev, pusti za hitac.",
    tip: "Dok ciljaš, tenk stoji. Zato ciljaj iza zaklona.",
  },
  awards: {
    bankManager: "Petica iz geometrije",
    straightShooter: "Ravno u sridu",
    crownThief: "Lov na krunu",
    ownWorstEnemy: "Rikošet u vlastito čelo",
    shellStopper: "Protuzračna obrana",
    crateCollector: "Svi paketi moji",
    bestScrapSupplier: "Donacija starog željeza",
    keptThePaintClean: "Lak bez ogrebotine",
  },
  yards: {
    pierOne: "Prvi gat",
    crossDock: "Križni dok",
    bottleneck: "Usko grlo",
    slipway: "Navoz",
    lights: "Pod reflektorima",
  },

  watching: "Gledaš",
  fire: "Pucaj",
  points: (n) => `${n} ${plural("hr", n, { one: "bod", few: "boda", other: "bodova" })}`,
  nextYard: "Slijedi nova runda.",
  thatWasIt: "To je bilo to.",
  lastInLight: "Zadnji tenk na svjetlu uzima partiju.",
  steerCrane: "Upravljaj dizalicom",
  special: {
    splitter: "Trojka: od zida lete tri",
    superball: "Skočica: brza, 7 odbijanja",
    drill: "Svrdlo: prolazi kroz jedan zid",
  },
  loaded: (n) => `U cijevi: ${n}`,
  loading: "Punjenje",

  decider: "Doigravanje",

  go: "Paljba!",
  stayInLight: "Ostani na svjetlu!",
  rushCall: "Juriš! 5 odbijanja",
  rush: "Juriš",
  yard: (n, of) => `Runda ${n}/${of}`,
  oneYard: "Jedna runda",
  afterYard: (n, of) => `Nakon runde ${n}/${of}`,
  bank: (points) => `${points} Rikošet!`,
  oops: (points) => `${points} Ups`,
};
