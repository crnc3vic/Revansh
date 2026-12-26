import { grouped } from "@gamerr/kit";
import type { Text } from "./en.ts";

const chips = (n: number) => grouped("cs", n);

export const cs: Text = {
  title: "Sázka na číslo",
  tagline: "Tipni si číslo a pak vsaď na nejlepší odhad.",
  how: {
    goal: "Sázej chytře a nasbírej nejvíc žetonů.",
    play: "Napiš svůj tip. Pak vsaď žetony na odhady, kterým věříš. Klidně i na cizí.",
    tip: "Vyhrává nejbližší tip, který nepřestřelí. Radši trochu uber.",
  },
  awards: {
    sharpGuess: "Čísla v malíku",
    bigFish: "Pořádný úlovek",
    allIn: "Nervy ze železa",
    doubter: "Nevěří nikomu",
    twoHooks: "Dvě želízka v ohni",
    calmSea: "Ledový klid",
  },
  options: {
    questions: { name: "Otázky", values: { "5": "5", "7": "7", "10": "10" } },
    time: { name: "Čas", values: { usual: "Běžný", long: "Dvojnásobný" } },
    bank: { name: "Sázka do", values: { quarter: "Čtvrtina", half: "Polovina", all: "Všechno" } },
  },

  // Phone
  watching: "Sleduješ hru",
  inTheBank: (n: number) => `V banku máš ${chips(n)}`,
  change: (n: string) => `Tvůj tip je ${n}. Změnit?`,
  guessIs: (n: string) => `Tvůj tip je ${n}`,
  firstChip: "První žeton zdarma. Který tip je nejlepší?",
  secondChip: "Druhý žeton zdarma. Stejný tip, nebo jiný?",
  yours: "tvůj tip",
  chipHere: "1 žeton",
  addFromBank: (field: string) => `Přisadíš z banku na „${field}“?`,
  nothing: "Nic",
  onlyFree: "jen žetony zdarma",
  canWin: (n: number) => `výhra ${chips(n)}`,
  betsAreIn: "Sázky přijaty",
  placed: (n: number, field: string) => `${chips(n)} na „${field}“.`,
  lookAtTv: "Mrkni na televizi",
  nothingWon: "Bez výhry",
  yourGuessWon: "Tvůj tip byl nejlepší!",
  yourBetWon: "Sázka vyšla!",
  nextTime: "Tak příště!",
  tie: "Remíza na špici!",
  theyPlayOn: "O výhře rozhodne ještě jedno číslo.",
  nearestWins: "Ještě jedno číslo. Vyhraje nejbližší tip.",
  youWereNearest: "Tvůj tip je nejblíž!",
  wasNearest: (name: string) => `Nejblíž je ${name}`,

  // Phone and TV
  question: (n: number) => `Otázka ${n}`,
  lastQuestion: "Poslední otázka",
  nobodyGuessed: "Nikdo netipoval. Jedeme dál!",
  pays: (odds: number) => `${odds} ku 1`,
  allTooHigh: "Všichni přestřelili",

  // TV
  questionOf: (n: number, of: number) => `Otázka ${n} z ${of}`,
  guessNow: "Tipni si číslo",
  betNow: "Který tip je nejblíž a nepřestřelil?",
  everything: "Teď můžeš vsadit všechno",
  answer: "Odpověď",
  source: "Zdroj",
  tieAtTheTop: "Remíza. Vyhraje nejbližší tip",
};
