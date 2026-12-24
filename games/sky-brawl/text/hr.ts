import { plural } from "@gamerr/kit";
import type { Text } from "./en.ts";

const points = (n: number) => `${n} ${plural("hr", n, { one: "bod", few: "boda", other: "bodova" })}`;

export const hr: Text = {
  title: "Propuh",
  tagline: "Kišobrani, krovovi i vjetar koji navija za jednu stranu.",
  how: {
    goal: "Pometi suparnike s krova. Ako padneš bez tuđe pomoći, gubiš bod.",
    play: "Kreći se palicom. Dodirni Udri za udarac. Drži Skoči i lebdi.",
    tip: "Od svakog je udarca igrač lakši, pa leti dalje. Pazi na vjetar!",
  },
  awards: {
    mostSwatsLanded: "Kišobran bez milosti",
    crownThief: "Krađa krune",
    longestUnderTheUmbrella: "Najduže pod kišobranom",
    bestFencer: "Majstorsko mačevanje",
    mostFrequentFlyer: "Zlatna kartica za letove",
    bouncer: "Krov samo s pozivnicom",
    feetOnTheRoof: "S obje noge na krovu",
  },
  roofs: { bakeryRow: "Pekarska ulica", theGap: "Procjep", clockTower: "Toranj sa satom" },

  watching: "Gledaš",
  stormCall: "Oluja!",
  stormWait: "Izjednačeni se bore za prvo mjesto.",
  points,
  pointsLight: (n) => `${points(n)}, vjetar te već nosi`,
  pointsFeather: (n) => `${points(n)}, težiš kao pero`,
  jump: "Skoči",
  swat: "Udri",

  now: "Sad",
  next: "Zatim",
  ready: "Pozor",
  time: "Kraj",
  go: "Kreni!",
  roof: (n, of) => `Krov ${n} od ${of}`,
  roofsToGo: (n) =>
    n === 1 ? "Još jedan krov" : `Još ${n} ${plural("hr", n, { one: "krov", few: "krova", other: "krovova" })}`,
  leads: (name) => `${name} vodi`,
  allSquare: "Izjednačeno",
  tie: "Izjednačeno!",
  stormDecides: "Oluja odlučuje",
  storm: "Oluja",
  stormRule: "Tko zadnji ostane na krovu, pobjeđuje",
  wins: (name) => `${name} pobjeđuje!`,
  crownDown: "Kruna pada!",
  takesCrown: (name, n) => `${name} uzima ${points(n)}`,
  bakery: "KRUH I KIFLE",
};
