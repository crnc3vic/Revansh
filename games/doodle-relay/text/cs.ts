import { plural } from "@gamerr/kit";
import type { Text } from "./en.ts";
export const cs: Text = {
  title: "Kreslená tichá pošta",
  tagline: "Nakresli, uhodni, pošli dál. Co z toho asi na konci vyleze?",
  how: {
    goal: "Doruč slova beze změny a získej hlasy za své kresby.",
    play: "Na telefonu nakresli zadané slovo. Pak napiš, co vidíš na cizím obrázku.",
    tip: "Hrajete všichni najednou. Chyby nevadí, za tu nejvtipnější dostaneš hlasy.",
  },
  awards: {
    bestDrawing: "Kresba dne",
    funniestMistake: "Nejvtipnější omyl",
    reliablePost: "Spolehlivá pošta",
    mostLoved: "Miláček publika",
    biggestFan: "Největší fanoušek",
    mostInk: "Nejvíc inkoustu",
    goodSport: "Fér hra",
  },

  options: { time: { name: "Čas", values: { usual: "Běžný", long: "Delší" } } },

  // Phone
  watching: "Sleduješ hru",
  draw: "Nakresli",
  drawNothing: "Nikdo nevěděl. Překvap nás!",
  done: "Hotovo",
  whatIsIt: "Co je to?",
  emptyPage: "Prázdný papír! Co by to tak mohlo být?",
  yourGuess: "Tvůj tip",
  tooRude: "Slušně, prosím. Zkus to jinak.",
  sent: "Dopis je zapečetěný",
  waitingFor: (names: string) => `Ještě pracují: ${names}`,
  soon: "Ostatní ještě pracují.",
  posting: "Pošta je na cestě",
  look: "Mrkni na televizi",
  heartsSoon: "Za chvíli tu můžeš rozdávat srdíčka.",
  giveHearts: "Klepni na to, co se ti líbí",
  drew: (name: string) => `Kresba od hráče ${name}`,
  quote: (words: string) => `„${words}“`,
  voteDrawing: "Který obrázek je nejlepší?",
  voteMistake: "Který omyl je nejvtipnější?",
  onlyYours: "Zbývají jen tvoje díla. Hlasují ostatní.",
  bestDrawing: "Tvůj obrázek je nejlepší!",
  bestMistake: "Tvůj omyl je nejvtipnější!",
  votes: (n: number) => `Máš ${n} ${votes(n)}.`,

  // TV
  drawNow: "Nakresli, co stojí v dopise",
  guessNow: "Co ti přišlo? Napiš to",
  step: (n: number, of: number) => `Krok ${n} z ${of}`,
  stepDraw: "Kresli",
  stepGuess: "Hádej",
  stepShow: "Otevři",
  letter: (n: number, of: number) => `Dopis ${n} z ${of}`,
  theWord: "Původní zadání",
  delivered: "Doručeno!",
  deliveredEach: (points: string) => `${points} bodů pro každého, kdo pomohl`,
  lost: "Ztraceno cestou",
  became: (from: string, to: string) => `Z „${from}“ je „${to}“`,
  wasMeant: (word: string) => `původně: ${word}`,
  winnerDrawing: "Nejlepší obrázek",
  winnerMistake: "Nejvtipnější omyl",
  noVotes: "Nikdo nehlasoval",
};

const votes = (n: number) => plural("cs", n, { one: "hlas", few: "hlasy", other: "hlasů" });
