import { plural } from "@gamerr/kit";
import type { Text } from "./en.ts";

const points = (n: number) => `${n} ${plural("hr", n, { one: "bod", few: "boda", other: "bodova" })}`;

export const hr: Text = {
  title: "Jeftina fora",
  tagline: "Dva odgovora, jedno pitanje. Publika plaća pomfritom.",
  how: {
    goal: "Nasmij ekipu. Glasovi za tvoje odgovore su bodovi.",
    play: "Upiši nešto smiješno na mobitelu. Zatim se dva odgovora sudare i ostali glasaju.",
    tip: "Tvoj je odgovor na TV-u? Šuti. Tko ga je napisao, vidi se poslije glasanja.",
  },
  awards: {
    wholeBag: "Cijela porcija",
    biggestPile: "Najveća hrpa pomfrita",
    audienceDarling: "Publici najdraža fora",
    greatMinds: "Dvije glave, ista fora",
    leftovers: "Jučerašnji ručak",
    quickBeak: "Najbrži kljun",
    goodTaste: "Nos za dobru foru",
    laughsAtOwnJokes: "Smijeh na vlastite fore",
  },

  options: {
    duels: { name: "Dvoboji", values: { "1": "1", "2": "2", "3": "3" } },
    time: { name: "Vrijeme", values: { usual: "Obično", long: "Duplo" } },
  },

  roundOf: (n, of) => (of === 1 ? "Jedna runda" : `${n}. runda od ${of}`),
  lastRound: "Zadnja runda",
  decider: "Doigravanje",
  paysTimes: (n) => (n === 1 ? "" : "Dupli bodovi"),
  points: (n) => `+${points(n)}`,
  noPoints: "Bez bodova",

  twoPrompts: "Stižu dva pitanja. Nasmij ekipu.",
  oneSet: "Svima isto pitanje. Daj tri odgovora.",
  oneLine: "Izjednačeno! Odlučuje jedno pitanje.",
  yourAnswer: "Tvoj odgovor",
  yourLine: (n, of) => `${n}. odgovor od ${of}`,
  reheat: "Podgrij staru foru (pola bodova)",
  refused: {
    rude: "Bez prostota.",
    empty: "Ovo nitko ne može pročitati.",
  },
  allSent: "Sve je predano!",
  othersWrite: "Ostali još pišu.",
  youVoteSoon: "Uskoro glasaš",
  theyWrite: "Igrači pišu.",
  lookAtTv: "Pogled na TV",
  yoursIsUp: "Tvoja fora je na redu",
  sayNothing: "Ni da pisneš.",
  whichIsFunnier: "Što je smješnije?",
  whichIsFunniest: "Što je najsmješnije?",
  voteIsIn: "Tvoj glas je predan",
  youLiked: (names) => `Tvoj glas dobiva: ${names.join(" i ")}.`,
  total: points,
  thatIsAll: "To je to!",

  writeNow: "Pogled na mobitel",
  writeSomethingFunny: "Napiši nešto smiješno",
  writeThree: "Svima isto pitanje: tri odgovora",
  voteNow: "Glasaj na mobitelu",
  votes: (n, of) => `Glasovi: ${n} od ${of}`,
  noAnswer: "Baš ništa",
  reheated: "Podgrijano: pola bodova",
  endings: {
    sweep: "Cijela porcija!",
    tied: "Izjednačeno!",
    alone: "Bez konkurencije, sve u kljun!",
    same: "Ista fora! Bez bodova",
    nobody: "Nitko ne dobiva ni krumpirić",
  },
  audience: (n) => `Publika: ${n}`,
  standings: "Poredak",
};
