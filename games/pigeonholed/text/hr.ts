import { plural } from "@gamerr/kit";
import type { Text } from "./en.ts";

const points = (n: number) => `${n} ${plural("hr", n, { one: "bod", few: "boda", other: "bodova" })}`;

export const hr: Text = {
  title: "Ptičica mi je rekla",
  tagline: "O kome je riječ? Golubovi imaju svoje mišljenje.",
  how: {
    goal: "Pogodi što drugi misle o tebi. Točne procjene su bodovi.",
    play: "Daj dva tajna glasa onome tko odgovara pitanju. Zatim procijeni koliko ih dobivaš ti.",
    tip: "Nitko nikad ne sazna tko je za koga glasao, zato iskreno.",
  },
  awards: {
    favourite: "Najdraže mjesto za slijetanje",
    spotless: "Bez ijednog pera",
    knowsThemselves: "Pogled u zrcalo",
    readsTheRoom: "Cijeli trg na dlanu",
    noDoubts: "Bez trunke sumnje",
    gossip: "Gradski trač",
    quickThumb: "Najbrže mišljenje",
    setInStone: "Čvrsto kao kamen",
  },

  options: {
    questions: { name: "Pitanja", values: { ready: "Gotova", own: "Pišemo sami" } },
    rounds: { name: "Runde", values: { "5": "5", "8": "8", "12": "12" } },
  },

  roundOf: (n, of) => `${n}. pitanje od ${of}`,
  lastRound: "Zadnje pitanje",
  isWriting: (name) => `${name} piše pitanje`,
  guesses: { most: "Najviše", some: "Nešto", none: "Ništa" },
  points: (n) => `+${points(n)}`,

  lookAtTv: "Pogled na TV",
  aboutOneOfYou: "Bit će o nekome od vas.",
  yourTurn: "Napiši pitanje o ovoj ekipi",
  whoIs: "Tko bi …?",
  useReady: "Uzmi gotovo pitanje",
  refused: {
    rude: "Bez prostota.",
    empty: "Ovo nitko ne može pročitati.",
  },
  firstVote: "Tko najbolje odgovara? Prvi glas",
  secondVote: "Drugi glas: ista osoba ili druga",
  again: "Opet: oba glasa",
  howManyForYou: "Koliko glasova dobivaš ti?",
  pays: points,
  whoGetsMost: "Bonus: tko dobiva najviše?",
  me: "Ja",
  allSent: "Sve je predano!",
  othersVote: "Ostali još razmišljaju.",
  noPoints: "Bez bodova",
  youGot: (n) => (n === 0 ? "Nemaš nijedan glas." : `Tvoji glasovi: ${n}.`),
  noGuess: "Nema tvoje procjene.",
  youAreNext: "Ti pišeš sljedeće pitanje!",
  thatIsAll: "To je to!",

  bonusRound: "Bonus: pogodi i tko dobiva najviše",
  voteNow: "Glasaj na mobitelu",
  said: "kaže",
  names: "bira",
  askedBy: (name) => `pita ${name}`,
};
