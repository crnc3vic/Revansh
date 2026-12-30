import { decimal, plural } from "@gamerr/kit";
import type { Text } from "./en.ts";

const seconds = (n: number) => `${decimal("cs", n)} s`;
const marks: Text["marks"] = {
  none: () => "–",
  time: (n) => `${decimal("cs", n, 2)} s`,
  run: (n) => `${n} m`,
  throw: (n) => `${decimal("cs", n)} m`,
  points: (n) => `${n} ${plural("cs", n, { one: "bod", few: "body", other: "bodů" })}`,
  tins: (n) => `${n} ${plural("cs", n, { one: "plechovka", few: "plechovky", other: "plechovek" })}`,
};

export const cs: Text = {
  title: "Plechová medaile",
  tagline: "Atleti na klíček, čtyři disciplíny a závěrečná stíhačka.",
  how: {
    goal: "Doběhni do cíle před ostatními. Dobré výsledky ti ve finále zajistí náskok.",
    play: "Každá disciplína se ovládá jinak. Před startem ti telefon ukáže, co dělat.",
    tip: "Nebuš do tlačítek. Správné načasování je víc než rychlý palec.",
  },
  awards: {
    quickFeet: "Rychlé nohy",
    strongArm: "Železná paže",
    steadyThumb: "Pevný palec",
    towerBuilder: "Stavba do nebe",
    cleanHeels: "Čistý přeskok",
    hurdleCollector: "Sbírka překážek",
    earlyBird: "Ranní ptáče",
    goodSport: "Fér hra",
  },
  events: {
    dash: { name: "Plechový sprint", rule: "Levá, pravá, levá. Vykroč, až se značka naplní." },
    hammer: { name: "Hod kladivem", rule: "Podržením kladivo roztoč. Pusť a hoď ho vpřed." },
    stones: { name: "Kameny", rule: "Švihni ke středu a vyraž cizí kameny." },
    tower: { name: "Plechová věž", rule: "Drž věž rovně. Troufneš si přidat plechovku?" },
    chase: { name: "Stíhačka", rule: "Přeskakuj překážky, podlézej tyče. První v cíli vyhrává." },
  },
  marks,
  shortMarks: { ...marks, points: String, tins: (n) => `${n} ks` },
  seconds,

  watching: "Sleduješ hru",
  headStart: (n) => `Náskok ${seconds(n)}`,
  youWon: (n) => `Získáváš ${seconds(n)}.`,
  next: (event) => `Na řadě je ${event}.`,
  gold: "Zlato!",
  whatAChase: "To byla stíhačka!",
  lookAtTv: "Sleduj televizi.",
  warmUp: "Rozcvička",
  pace: { early: "Moc rychle", good: "Akorát", late: "Moc pomalu" },
  left: "Levá",
  right: "Pravá",
  spin: "Roztočit",
  watchStones: "Sleduj své kameny.",
  stone: (n, of) => `Kámen ${n} z ${of}`,
  getReady: "Připrav se",
  flickHint: "Švihni prstem nahoru ke kruhům.",
  addTin: "Přidat",
  jump: "Skočit",
  duck: "Skrčit se",
  goIn: (n) => `Startuješ za ${seconds(n)}`,

  go: "Start!",
  theFinal: "Finále",
  event: (n, of) => `Disciplína ${n} z ${of}`,
  headStartHead: "Náskok do stíhačky",
  place: (n) => `${n}.`,
  miss: "Vedle",
  dizzy: "Motá se hlava",

  signs: ["PLECHOVÁ MEDAILE", "DEN SPORTU"],
  finish: "CÍL",
  tins: { cocoa: "KAKAO", sardines: "SARDINKY", tea: "ČAJ", nails: "HŘEBÍKY" },
};
