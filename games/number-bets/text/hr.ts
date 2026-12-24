import { grouped } from "@gamerr/kit";
import type { Text } from "./en.ts";

const chips = (n: number) => grouped("hr", n);

export const hr: Text = {
  title: "Sve na broj",
  tagline: "Pogađaj broj, pa se kladi na najbolji pokušaj.",
  how: {
    goal: "Zaradi žetone dobrim okladama. Najviše žetona pobjeđuje.",
    play: "Upiši svoj broj. Zatim stavi žetone na brojeve kojima vjeruješ, i na tuđe.",
    tip: "Pobjeđuje najbliži broj koji nije prevelik. Malo premalo je dobro.",
  },
  awards: {
    sharpGuess: "Brojke u malom prstu",
    bigFish: "Najveća riba u mreži",
    allIn: "Živci od čelika",
    doubter: "Ne vjeruje nikome",
    twoHooks: "Dvije udice u moru",
    calmSea: "Mirno more",
  },
  options: {
    questions: { name: "Pitanja", values: { "5": "5", "7": "7", "10": "10" } },
    time: { name: "Vrijeme", values: { usual: "Obično", long: "Duplo" } },
    bank: { name: "Ulog do", values: { quarter: "Četvrtine", half: "Polovice", all: "Svega" } },
  },

  watching: "Gledaš",
  inTheBank: (n) => `U banci: ${chips(n)}`,
  change: (n) => `Tvoj broj: ${n}. Mijenjaš?`,
  guessIs: (n) => `Tvoj broj: ${n}`,
  firstChip: "1. besplatni žeton: koji je broj najbolji?",
  secondChip: "2. besplatni žeton: isti broj ili drugi?",
  yours: "tvoj",
  chipHere: "1 žeton",
  addFromBank: (field) => `Dodaješ iz banke na „${field}“?`,
  nothing: "Ništa",
  onlyFree: "samo besplatni žetoni",
  canWin: (n) => `donosi ${chips(n)}`,
  betsAreIn: "Žetoni su na stolu",
  placed: (n, field) => `${chips(n)} na „${field}“.`,
  lookAtTv: "Pogled na TV",
  nothingWon: "Bez dobitka",
  yourGuessWon: "Tvoj je broj najbolji!",
  yourBetWon: "Žetoni su na pravom mjestu.",
  nextTime: "Drugi put!",
  tie: "Izjednačeno na vrhu!",
  theyPlayOn: "O pobjedi odlučuje još jedan broj.",
  nearestWins: "Još jedan broj. Najbliži pobjeđuje.",
  youWereNearest: "Tvoj je broj najbliži!",
  wasNearest: (name) => `Najbliži broj: ${name}`,

  question: (n) => `${n}. pitanje`,
  lastQuestion: "Zadnje pitanje",
  nobodyGuessed: "Nitko ne pogađa. Idemo dalje!",
  pays: (odds) => `${odds} za 1`,
  allTooHigh: "Svi su preveliki",

  questionOf: (n, of) => `${n}. pitanje od ${of}`,
  guessNow: "Pogodi broj",
  betNow: "Koji je najbolji, a nije prevelik?",
  everything: "Sad možeš uložiti sve",
  answer: "Odgovor",
  source: "Izvor",
  tieAtTheTop: "Izjednačeno: najbliži pobjeđuje",
};
