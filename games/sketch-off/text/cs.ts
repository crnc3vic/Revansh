import { plural } from "@gamerr/kit";
import type { Text } from "./en.ts";
export const cs: Text = {
  title: "Čáry máry",
  tagline: "Dva umělci, jedno zadání a místnost plná kritiků.",
  how: {
    goal: "Uhodni slovo co nejdřív. Kreslíš? Zařiď, ať ho ostatní poznají z tvého obrázku.",
    play: "Dva hráči kreslí na telefonech stejné slovo. Ostatní píšou, co vidí.",
    tip: "Hádat můžeš, kolikrát chceš. Do obrázků ale žádná písmena!",
  },
  awards: {
    sharpestEye: "Ostříží zrak",
    crowdFavourite: "Miláček publika",
    boldestGuesser: "Nejodvážnější tipy",
    fineArtExpert: "Znalec umění",
    fastestThinker: "Nejrychlejší úsudek",
    misunderstoodGenius: "Nepochopený génius",
  },

  // Phone
  watching: "Sleduješ hru",
  eyesUp: "Sleduj televizi",
  typeWhatYouSee: "Napiš, co vidíš. Čím dřív, tím víc bodů.",
  drawNext: "Příště kreslíš ty",
  yourPage: { 0: "Levá stránka je tvoje. Nikomu ani muk!", 1: "Pravá stránka je tvoje. Nikomu ani muk!" },
  drawThis: {
    0: "Na levou stránku nakresli",
    1: "Na pravou stránku nakresli",
  },
  whatIsIt: "Co je to?",
  yourGuess: "Tvůj tip",
  pensDown: "Tužky odložit!",
  timeIsUp: "Čas vypršel!",
  whichPage: "Ano! Který obrázek ti napověděl?",
  pages: { 0: "Levý", 1: "Pravý" },
  gotIt: "Trefa!",
  straightFace: "Hlavně se neprozraď. Ostatní ještě hádají.",
  gained: (n: number) => `+${n} ${points(n)}`,
  itWas: (word: string) => `Správně je ${word}`,
  nextIsYours: "Příště to vyjde.",
  whatAnEvening: "To byl ale večer.",

  // TV
  draw: "Kresli!",
  lastCall: "Poslední šance!",
  first: "První!",
  second: "Druhé!",
  tieBreak: "Rozstřel",
  finalDouble: "Poslední kolo ×2",
  roundOf: (n: number, of: number) => `Kolo ${n} z ${of}`,
  and: "a",
  decider: "Souboj kreslířů!",
  finalRound: "Poslední kolo",
  round: (n: number) => `${n}. kolo`,
  tied: "Remíza. Vyhraje obrázek s více hlasy.",
  double: "Jedno zadání, dva obrázky. Všechny body se počítají dvakrát!",
  whose: "Jedno zadání, dva obrázky. Který je čí?",
  nobody: "Nikoho to nepřesvědčilo",
  votes: (n: number) => `${n} ${votes(n)}`,
};

const points = (n: number) => plural("cs", n, { one: "bod", few: "body", other: "bodů" });
const votes = (n: number) => plural("cs", n, { one: "hlas", few: "hlasy", other: "hlasů" });
