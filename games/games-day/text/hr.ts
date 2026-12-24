import { decimal, plural } from "@gamerr/kit";
import type { Text } from "./en.ts";

const seconds = (n: number) => `${decimal("hr", n)} s`;

const marks: Text["marks"] = {
  none: () => "–",
  time: (n) => `${decimal("hr", n, 2)} s`,
  run: (n) => `${n} m`,
  throw: (n) => `${decimal("hr", n)} m`,
  points: (n) => `${n} ${plural("hr", n, { one: "bod", few: "boda", other: "bodova" })}`,
  tins: (n) => `${n} ${plural("hr", n, { one: "limenka", few: "limenke", other: "limenki" })}`,
};

export const hr: Text = {
  title: "Limena medalja",
  tagline: "Sportaši na navijanje, četiri discipline i jedna zadnja potjera.",
  how: {
    goal: "Stigni na cilj zadnje potjere prije svih. Dobri rezultati daju ti prednost.",
    play: "Svaka disciplina ima svoje kontrole. Mobitel ih pokaže prije početka.",
    tip: "Ne lupaj po gumbima. Pravi trenutak vrijedi više od brzog palca.",
  },
  awards: {
    quickFeet: "Brze noge",
    strongArm: "Čelična ruka",
    steadyThumb: "Miran palac",
    towerBuilder: "Gradnja bez dozvole",
    cleanHeels: "Let iznad prepona",
    hurdleCollector: "Zbirka srušenih prepona",
    earlyBird: "Tko rano rani",
    goodSport: "Fair play",
  },
  events: {
    dash: { name: "Limeni sprint", rule: "Lijeva, desna, lijeva. Korakni kad je značka puna." },
    hammer: { name: "Kladivo", rule: "Drži za vrtnju, pusti za bacanje ravno u polje." },
    stones: { name: "Kamenje", rule: "Lansiraj kamen u sredinu. Tuđe izbaci." },
    tower: { name: "Limeni toranj", rule: "Drži ga uspravno. Dodaj limenku kad se usudiš." },
    chase: { name: "Potjera", rule: "Preskači prepone, saginji se ispod šipki. Prvo mjesto nosi medalju." },
  },
  marks,
  // The cell shows whose mark it is and the event is known, so the long words can go.
  shortMarks: { ...marks, points: String, tins: (n) => `${n} kom.` },
  seconds,

  watching: "Gledaš",
  headStart: (n) => `Prednost: ${seconds(n)}`,
  youWon: (n) => `Osvajaš ${seconds(n)}.`,
  next: (event) => `Slijedi: ${event}.`,
  gold: "Zlato!",
  whatAChase: "Kakva potjera!",
  lookAtTv: "Pogled na TV.",
  warmUp: "Zagrijavanje",
  pace: { early: "Prebrzo", good: "Dobro", late: "Presporo" },
  left: "Lijeva",
  right: "Desna",
  spin: "Vrti",
  watchStones: "Prati svoje kamenje.",
  stone: (n, of) => `${n}. kamen od ${of}`,
  getReady: "Pripremi se",
  flickHint: "Povuci prstom gore, prema krugovima.",
  addTin: "Limenka",
  jump: "Skoči",
  duck: "Sagni se",
  goIn: (n) => `Krećeš za ${seconds(n)}`,

  go: "Kreni!",
  theFinal: "Finale",
  event: (n, of) => `${n}. disciplina od ${of}`,
  headStartHead: "Prednost u potjeri",
  place: (n) => `${n}.`,
  miss: "Promašaj",
  dizzy: "Vrtoglavica",

  signs: ["LIMENA MEDALJA", "DAN SPORTA"],
  finish: "CILJ",
  tins: { cocoa: "KAKAO", sardines: "SARDINE", tea: "KAVA", nails: "VIJCI" },
};
