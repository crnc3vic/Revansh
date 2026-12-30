import { plural } from "@gamerr/kit";
import type { Text } from "./en.ts";

const missing = (n: number) =>
  `${plural("hr", n, { one: "Nedostaje", few: "Nedostaju", other: "Nedostaje" })} još ${n} ${plural("hr", n, { one: "ključ", few: "ključa", other: "ključeva" })}.`;

export const hr: Text = {
  title: "Poderana karta",
  tagline: "Tvoj mobitel zna put. Samo ne tvoj.",
  how: {
    goal: "Zajedno: svatko nađe svoj ključ i svi izađu prije isteka vremena.",
    play: "Hodaj palicom. Na mobitelu je dio karte: vodi sve koji tamo hodaju.",
    tip: "Boja i oblik na podu kažu tko ima taj dio karte. Pitaj tu osobu!",
  },
  awards: {
    guide: "Najtraženiji dio karte",
    bumps: "Poznaje svaki zid",
    falls: "Inspekcija rupa",
    firstKey: "Prvi ključ",
    firstOut: "Najbrži izlazak",
    walk: "Razgledavanje labirinta",
    careful: "Bez ijednog udarca",
    goodCompany: "Dobro društvo",
  },
  outcomes: {
    out: "Svi su vani!",
    lost: "Izgubljeni u labirintu",
    lostDeep: "Izgubljeni u dubini",
  },

  watching: "Gledaš",
  watchTv: "Pogled na TV",

  look: "Tvoj dio karte. Vodi sve koji ovdje hodaju!",
  lookAll: "Imaš cijelu kartu. Nađi na njoj svoj ključ!",
  lookNone: "Nemaš kartu. Pitaj ostale za put!",
  find: "Nađi svoj ključ. Pitaj tko ga ima na karti!",
  findAlone: "Nađi svoj ključ. Ima tvoju boju i oblik.",
  bring: "Imaš ključ. Sad kreni do vrata!",
  fallen: "Rupa! Penješ se van",
  waiting: (n) => `${missing(n)} Vodi ostale!`,
  waitingAlone: (n) => `${missing(n)} Čekaj ovdje`,
  goOut: "Vrata su otvorena. Prođi!",
  through: "Vani si! Vodi ostale",
  next: "Svi su vani! Sljedeći labirint je veći",

  maze: (n, of) => `Labirint ${n}/${of}`,
  mapOf: (name) => `Karta: ${name}`,
  start: "Karta je na vašim mobitelima",
  startSub: "Boja i oblik kažu tko ima koji dio",
  go: "Nađite svoje ključeve!",
  goSub: "Dovikujte se",
  open: "Vrata su otvorena!",
  clear: "Svi su prošli!",
  clearSub: "Sljedeći labirint je veći",
  won: "Svi su vani!",
  lost: "Vrijeme je isteklo!",
  hurry: "Još 30 sekundi!",
};
