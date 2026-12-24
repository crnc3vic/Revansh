import { grouped, plural } from "@gamerr/kit";
import type { Text } from "./en.ts";

const points = (n: number) => `${grouped("hr", n)} ${plural("hr", n, { one: "bod", few: "boda", other: "bodova" })}`;

export const hr: Text = {
  title: "Od njih sto",
  tagline: "Koliko bi ih reklo da?",
  how: {
    goal: "Pogodi koliko je ljudi od sto reklo da u pravoj anketi.",
    play: "Na redu si? Pomakni klizač. Inače reci je li ih više ili manje.",
    tip: "„Puno više“ i „puno manje“ donose duplo, ali samo kad je pokušaj daleko.",
  },
  awards: {
    bullseye: "Pogodak u sridu",
    mindReader: "Čita misli narodu",
    doubter: "Zna bolje",
    farSight: "Nanjušeno izdaleka",
    ownWay: "Jedan u sto",
  },
  options: {
    turns: { name: "Krugovi", values: { auto: "Sami od sebe", "1": "1", "2": "2", "3": "3" } },
    time: { name: "Vrijeme", values: { usual: "Obično", long: "Duplo" } },
  },

  watching: "Gledaš",
  yourTurn: "Ti si na redu!",
  yourTurnText: "Sad ti namještaš kazaljku.",
  nextUp: (name) => `Na redu: ${name}`,
  thinkAlong: "A što ti misliš?",
  setNeedle: "Koliko posto?",
  lock: "To je to",
  locked: (n) => `Tvoj odgovor: ${n} %`,
  othersJudge: "Sad ostali kažu je li više ili manje.",
  isItMore: (n) => `Više ili manje od ${n} %?`,
  yourIdea: (n) => `Ti misliš: ${n} %`,
  sides: ["Puno manje", "Manje", "Više", "Puno više"],
  farAway: (n, off) => `${points(n)} ako je razlika veća od ${off}`,
  points,
  youSay: "Kažeš",
  lookAtTv: "Gledaj u TV",
  noPoints: "Bez bodova",
  off: (n) => (n === 0 ? "Točno u postotak!" : `Razlika: ${n}.`),
  total: (n) => `Ukupno ${points(n)}`,
  tie: "Izjednačeno na vrhu!",
  theyPlayOn: "Odlučuje još jedno pitanje.",
  nearestWins: "Još jedno pitanje. Najbliži odgovor pobjeđuje.",
  youWereNearest: "Tvoj odgovor je najbliži!",
  wasNearest: (name) => `Najbliži odgovor: ${name}`,

  turnOf: (n, of) => `${n}. potez od ${of}`,
  isGuessing: "namješta kazaljku",
  higherOrLower: "Više ili manje?",
  tooSlow: "Nema odgovora, nema bodova. Idemo dalje!",
  asked: (by, size, date) => `${by}, ${date}, broj ispitanika: ${grouped("hr", size)}`,
  tieAtTheTop: "Izjednačeno: najbliži odgovor pobjeđuje",
};
