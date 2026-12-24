import { plural } from "@gamerr/kit";
import type { Text } from "./en.ts";

const LIST = new Intl.ListFormat("hr");

export const hr: Text = {
  title: "Lovačke priče",
  tagline: "Dovrši istinitu priču lažju i prevari ekipu.",
  how: {
    goal: "Bodove donosi istina koju nađeš i laž u koju drugi povjeruju.",
    play: "Upiši laž koja bi mogla stajati u praznini. Zatim dodirni odgovor kojem vjeruješ.",
    tip: "Neka zvuči kao prava činjenica. Na prevelik vic nitko ne nasjeda.",
  },
  awards: {
    smoothestLiar: "Laže kao iz knjige",
    truthHound: "Njuh za istinu",
    readsFaces: "Čita lica",
    neverBlinked: "Ni da trepne",
    borrowedTongue: "Laže tuđim jezikom",
    changedTheStoryMost: "Svaki put druga priča",
    tooHonestForThis: "Prepoštena duša",
  },

  options: {
    questions: { name: "Pitanja", values: { "5": "5", "7": "7", "10": "10" } },
    time: { name: "Vrijeme", values: { usual: "Obično", long: "Duplo" } },
    pointing: { name: "Krivac", values: { off: "Ne traži se", on: "Traži se" } },
  },

  watching: "Gledaš",
  lastQuestion: "Zadnje pitanje",
  countsDouble: "Sve vrijedi duplo.",
  thinkOfALie: "Smisli dobru laž.",
  lieIsIn: "Tvoja laž je predana",
  enough: "Dosta!",
  weLieForYou: "Sad mi lažemo umjesto tebe.",
  betterLie: "Bolja laž",
  yourLie: "Tvoja laž",
  gotABetterOne: (lie) => `Laž „${lie}“ je predana. Imaš bolju?`,
  refused: {
    true: "Preblizu istini! Smisli nešto drugo.",
    rude: "Bez prostota. Smisli drugu laž.",
    empty: "Ovo nitko ne može pročitati. Probaj slovima.",
  },
  whichIsTrue: "Što je istina?",
  lookAtTv: "Pogled na TV",
  foundTruth: "To je istina!",
  blameSomeone: "Tvoja! Okrivi nekog",
  points: (n) => `+${n} ${plural("hr", n, { one: "bod", few: "boda", other: "bodova" })}`,
  noPoints: "Bez bodova",
  believedYou: (n) => `Na tvoju laž ${fallFor(n)}.`,
  believedOurs: (n) => `Na laž koju smo napisali za tebe ${fallFor(n)}.`,
  pointedRight: "Tvoj prst pokazuje na krivca.",
  pointedWrong: "Tvoj prst pokazuje na krivu osobu.",
  fooledBy: (names) => `Tebe vara${names.length > 1 ? "ju" : ""} ${LIST.format(names)}.`,
  fooledByUs: "Nasjedaš na laž kuće.",
  nextTime: "Drugi put!",
  tie: "Izjednačeno na vrhu!",
  theyPlayOn: "O pobjedi odlučuje još jedna činjenica.",
  wrong: "Krivo!",
  outOfDecider: "Ispadaš iz doigravanja.",
  readTheFact: "Izjednačeno! Čitaj činjenicu",
  firstTapRule: "Prvi točan odgovor pobjeđuje. Tko pogriješi, ispada.",
  whichIsTrueQuick: "Što je istina? Brzo!",
  youGotIt: "Pogodak!",
  nobodyGotIt: "Nitko ne pogađa",
  gotIt: (name) => `${name} pogađa`,

  lieForMe: "Laži umjesto mene",

  question: (n) => `${n}. pitanje`,
  whoWrote: "Tko je smislio laž?",

  questionOf: (n, of) => `${n}. pitanje od ${of}`,
  tieAtTheTop: "Izjednačeno na vrhu",
  doublePoints: "Dupli bodovi",
  writeALie: "Napiši laž koja zvuči kao istina",
  lastDouble: "Zadnje pitanje! Dupli bodovi",
  isTrue: "Istina",
  writtenBy: (writers) => (writers > 1 ? "Ovu laž potpisuju" : "Ovu laž potpisuje"),
  houseLie: "Laž kuće",
  firstTapWins: "Prvi točan odgovor pobjeđuje. Tko pogriješi, ispada.",
  believedBy: (players) => (players > 1 ? "Nasjedaju" : "Nasjeda"),
};

const fallFor = (n: number) =>
  `${plural("hr", n, { one: "nasjeda", few: "nasjedaju", other: "nasjeda" })} ${n} ${plural("hr", n, { one: "igrač", few: "igrača", other: "igrača" })}`;
