import { grouped, plural } from "@gamerr/kit";
import type { Text } from "./en.ts";

export const cs: Text = {
  title: "Hlas lidu",
  tagline: "Kolik lidí ze sta by řeklo ano?",
  how: {
    goal: "Odhadni, kolik lidí ze sta řeklo v opravdovém průzkumu ano.",
    play: "Jsi na řadě? Posuň ručičku. Jinak tipuj, jestli je správné číslo vyšší, nebo nižší.",
    tip: "Za „Mnohem víc“ a „Mnohem míň“ bereš dvojnásobek, jen když je tip hodně vedle.",
  },
  awards: {
    bullseye: "Přímo do černého",
    mindReader: "Čte lidem myšlenky",
    doubter: "Ví to líp",
    farSight: "Cítí to na sto honů",
    ownWay: "Proti proudu",
  },
  options: {
    turns: { name: "Tahů/os.", values: { auto: "Auto", "1": "1", "2": "2", "3": "3" } },
    time: { name: "Čas", values: { usual: "Běžný", long: "Dvojnásobný" } },
  },

  // Phone
  watching: "Sleduješ hru",
  yourTurn: "Jsi na řadě!",
  yourTurnText: "Tentokrát nastavíš ručičku ty.",
  nextUp: (name: string) => `${name} nastavuje ručičku`,
  thinkAlong: "Co myslíš ty?",
  setNeedle: "Kolik procent?",
  lock: "Tak to je",
  locked: (n: number) => `Tvůj tip je ${n} %`,
  othersJudge: "Teď ostatní hádají, jestli je to víc, nebo míň.",
  isItMore: (n: number) => `Víc, nebo míň než ${n} %?`,
  yourIdea: (n: number) => `Tvůj odhad je ${n} %`,
  sides: ["Mnohem míň", "Míň", "Víc", "Mnohem víc"],
  farAway: (points: number, off: number) => `${points} b. za rozdíl přes ${off}`,
  points: (n: number) => `${grouped("cs", n)} ${points(n)}`,
  youSay: "Tvůj tip",
  lookAtTv: "Mrkni na televizi",
  noPoints: "Bez bodů",
  off: (n: number) => (n === 0 ? "Přesně!" : `Vedle o ${n}.`),
  total: (n: number) => `Celkem ${grouped("cs", n)} ${points(n)}`,
  tie: "Remíza na špici!",
  theyPlayOn: "Rozhodne ještě jedna otázka.",
  nearestWins: "Ještě jedna otázka. Vyhraje nejbližší tip.",
  youWereNearest: "Tvůj tip je nejblíž!",
  wasNearest: (name: string) => `Nejblíž je ${name}`,

  // TV
  turnOf: (n: number, of: number) => `Tah ${n} z ${of}`,
  isGuessing: "nastavuje ručičku",
  higherOrLower: "Víc, nebo míň?",
  tooSlow: "Bez tipu nejsou body. Jedeme dál!",
  asked: (by: string, size: number, date: string) => `${by} · počet dotázaných ${grouped("cs", size)} · ${date}`,
  tieAtTheTop: "Remíza. Vyhraje nejbližší tip",
};

const points = (n: number) => plural("cs", n, { one: "bod", few: "body", other: "bodů" });
