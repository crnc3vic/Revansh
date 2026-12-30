import { plural } from "@gamerr/kit";
import type { Text } from "./en.ts";

const missing = (n: number) =>
  `Ještě ${plural("cs", n, { one: "chybí", few: "chybějí", other: "chybí" })} ${n} ${plural("cs", n, { one: "klíč", few: "klíče", other: "klíčů" })}.`;

export const cs: Text = {
  title: "Roztržená mapa",
  tagline: "Tvůj mobil zná cestu. Jen ne tu tvoji.",
  how: {
    goal: "Společně: každý najde svůj klíč a všichni vyjdou, než vyprší čas.",
    play: "Pohybuj se páčkou. V mobilu máš kus mapy: naváděj všechny, kdo tam chodí.",
    tip: "Barva a tvar na podlaze ukazují, kdo má mapu toho místa. Zeptej se ho!",
  },
  awards: {
    guide: "Nejžádanější kus mapy",
    bumps: "Zná každou zeď",
    falls: "Inspekce děr",
    firstKey: "První klíč",
    firstOut: "Nejrychlejší odchod",
    walk: "Vyhlídková trasa",
    careful: "Ani jedna rána do zdi",
    goodCompany: "Opora party",
  },
  outcomes: {
    out: "Všichni jsou venku!",
    lost: "Ztraceni v bludišti",
    lostDeep: "Ztraceni v hlubinách",
  },

  watching: "Sleduješ hru",
  watchTv: "Sleduj televizi",

  look: "Tvůj kus mapy. Naváděj všechny, kdo tu chodí!",
  lookAll: "Máš celou mapu. Najdi na ní svůj klíč!",
  lookNone: "Nemáš mapu. Ptej se ostatních na cestu!",
  find: "Najdi svůj klíč. Ptej se, kdo ho má na mapě!",
  findAlone: "Najdi svůj klíč. Má tvou barvu a tvar.",
  bring: "Máš klíč. Teď běž ke dveřím!",
  fallen: "Díra! Lezeš ven",
  waiting: (n) => `${missing(n)} Naváděj!`,
  waitingAlone: (n) => `${missing(n)} Čekej tady`,
  goOut: "Dveře jsou otevřené. Projdi!",
  through: "Jsi venku! Naváděj ostatní",
  next: "Všichni jsou venku! Další bludiště je větší",

  maze: (n, of) => `Bludiště ${n}/${of}`,
  mapOf: (name) => `Mapa: ${name}`,
  start: "Mapu máte v mobilech",
  startSub: "Barva a tvar ukazují, kdo má který kus",
  go: "Najděte své klíče!",
  goSub: "Volejte na sebe",
  open: "Dveře jsou otevřené!",
  clear: "Všichni jsou venku!",
  clearSub: "Další bludiště je větší",
  won: "Všichni jsou venku!",
  lost: "Čas vypršel!",
  hurry: "Ještě 30 sekund!",
};
