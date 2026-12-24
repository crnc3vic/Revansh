import { plural } from "@gamerr/kit";
import type { Text } from "./en.ts";

export const hr: Text = {
  title: "Jeka",
  tagline: "Trag koji viknu dvoje ne čuje nitko.",
  how: {
    goal: "Zajedno: pomozite jednom igraču da pogodi što više tajnih riječi.",
    play: "Upiši jednu riječ kao trag. Ako pogađaš, upiši tajnu riječ.",
    tip: "Jednaki se tragovi poništavaju. Ne piši ono što bi svatko napisao.",
  },
  awards: {
    ears: "Najveće uši",
    guide: "Vodič kroz mrak",
    twin: "Negdje ima blizanca",
    prophet: "Unaprijed sve zna",
    daring: "Prvo leti, onda gleda",
    careful: "Oprezan let",
    sleeper: "Prvak u visenju",
  },
  outcomes: {
    dark: "Špilja ostaje mračna",
    glow: "Špilja svijetli",
    bright: "Špilja blista!",
    blaze: "Cijela špilja sja!",
  },
  options: { time: { name: "Vrijeme", values: { usual: "Obično", double: "Dvostruko" } } },

  youGuess: "Ti pogađaš prvi put",
  guessHint: "Ostali vide tajnu riječ i šalju ti tragove.",
  youWrite: "Ti pišeš tragove",
  writeHint: "Svatko po jednu riječ. Nikome ne govori što pišeš.",
  oneClue: "Jedan trag za ovu riječ:",
  clueOf: (n) => `${n}. trag od 2 za ovu riječ:`,
  oneWord: "Jedna riječ",
  refused: {
    oneWord: "Samo jedna riječ, bez razmaka. Još jednom:",
    rude: "Ne tu riječ, molim. Još jednom:",
    close: "Preblizu tajnoj riječi. Još jednom:",
    again: "To je već tvoj trag. Neki drugi:",
  },
  full: "Špilja je puna tragova. Gledaj TV.",
  waitFor: (names) => `Još pišu: ${names}`,
  betClues: "Zatvori oči! Koliko će tragova ostati?",
  twin: (word) => `${word}: još se netko toga sjetio`,
  twinHint: "Jednaki se tragovi poništavaju.",
  noClue: "Ovaj put bez tvog traga.",
  through: "Tvoj je trag stigao!",
  whatIsIt: "Što je to?",
  answer: "Tvoj odgovor",
  pass: "Dalje",
  betGuess: "Hoće li šišmiš pogoditi?",
  yes: "Hoće!",
  no: "Ma neće",
  lookAtTv: "Pogled na TV",
  score: (n, of) => `${n} od ${of}`,

  best: (n) => `Vaš rekord: ${n}`,
  newBest: "Novi rekord!",
  closesEyes: (name) => `${name} leti u mraku`,
  writing: "Ostali pišu tragove",
  echoes: "Slušajte",
  met: (n) =>
    plural("hr", n, {
      one: `${n} trag je propao`,
      few: `${n} traga su propala`,
      other: `${n} tragova je propalo`,
    }),
  allThrough: "Svi su tragovi stigli",
  asks: (name) => `${name}, što je to?`,
  endings: { found: "Pogodak!", pass: "Idemo dalje", wrong: "Krivo!", silence: "Samo tišina" },
  said: (guess) => `Odgovor je bio ${guess}`,
  costs: "Propada još jedna riječ",
  costsPoint: "Gasi se jedan kristal",
  left: (n) =>
    n === 1
      ? "zadnja riječ"
      : plural("hr", n, { one: `još ${n} riječ`, few: `još ${n} riječi`, other: `još ${n} riječi` }),
};
