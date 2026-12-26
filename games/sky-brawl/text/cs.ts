import { plural } from "@gamerr/kit";
import type { Text } from "./en.ts";

const points = (n: number) => `${n} ${plural("cs", n, { one: "bod", few: "body", other: "bodů" })}`;

export const cs: Text = {
  title: "Vítr v zádech",
  tagline: "Deštníky, střechy a vítr, který si vybírá, komu fandí.",
  how: {
    goal: "Shoď soupeře ze střechy. Za vlastní pád ztrácíš bod.",
    play: "Pohybuj se páčkou. Úderem praštíš soupeře. Podrž Skok a poletíš.",
    tip: "Po každém zásahu vážíš míň a doletíš dál. Pozor na vítr!",
  },
  awards: {
    mostSwatsLanded: "Nejvíc tref",
    crownThief: "Krade korunu",
    longestUnderTheUmbrella: "Nejdéle pod deštníkem",
    bestFencer: "Šerm jako z filmu",
    mostFrequentFlyer: "Pořád ve vzduchu",
    bouncer: "Vyhazuje ze střechy",
    feetOnTheRoof: "Nohama na střeše",
  },
  roofs: { bakeryRow: "U pekárny", theGap: "Průrva", clockTower: "Hodinová věž" },

  // Phone
  watching: "Sleduješ hru",
  stormCall: "Bouřka!",
  stormWait: "O vítězství se utkají hráči se stejným skóre.",
  points,
  pointsLight: (n: number) => `${points(n)}, ztrácíš váhu`,
  pointsFeather: (n: number) => `${points(n)}, vážíš jako pírko`,
  jump: "Skok",
  swat: "Úder",

  // TV
  now: "Teď",
  next: "Pak",
  ready: "Pozor",
  time: "Čas",
  go: "Start!",
  roof: (n: number, of: number) => `Střecha ${n} z ${of}`,
  roofsToGo: (n: number) => `Zbývá střech: ${n}`,
  leads: (name: string) => `Vede ${name}`,
  allSquare: "Vyrovnáno",
  tie: "Remíza!",
  stormDecides: "Rozhodne bouřka",
  storm: "Bouřka",
  stormRule: "Vyhraje, kdo zůstane na střeše poslední",
  wins: (name: string) => `Vítězí ${name}!`,
  crownDown: "Koruna spadla!",
  takesCrown: (name: string, points: number) => `${name} získává ${points} b.`,

  bakery: "CHLÉB A HOUSKY",
};
