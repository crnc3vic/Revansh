import { plural } from "@gamerr/kit";
import type { Text } from "./en.ts";

export const hr: Text = {
  title: "Zavjetrina",
  tagline: "Sakrij se iza suparnika, pa proleti kraj njih.",
  how: {
    goal: "Prođi kroz vrata prije ostalih. Bodove donose sva vrata, ne samo cilj.",
    play: "Vozi tik iza suparnika i šal ti raste. Dodirni Sprint i potroši ga.",
    tip: "Čuvaj Sprint za trenutak pred vratima. Skok te nosi preko prepreka.",
  },
  awards: {
    firstThrough: "Vrata uvijek otvorena",
    scarfThief: "Krađa šalova",
    hangerOn: "Vječno u zavjetrini",
    faceInTheWind: "Vjetar u lice",
    jumpingFlea: "Skakutava buha",
    demolition: "Ekipa za rušenje",
    frequentFlyer: "Let balonom",
    heavyThumb: "Težak palac",
    goodSport: "Fair play",
  },
  roads: { saddlePass: "Planinsko sedlo", saltCoast: "Solna obala", lanternValley: "Dolina lampiona" },

  watching: "Gledaš",
  points: (n) => `${n} ${plural("hr", n, { one: "bod", few: "boda", other: "bodova" })}`,
  nextRoad: "Slijedi nova cesta.",
  thatWasAll: "To je bila zadnja cesta.",
  boost: "Sprint",
  hop: "Skok",
  onBalloon: "Drži se!",

  go: "Kreni!",
  gate: (n, of) => `Vrata ${n}/${of}`,
  finish: "Cilj",
  lastSprint: "Sprint do cilja!",
  afterStage: (n, of) => `Nakon ${n}. ceste od ${of}`,
  allDone: "Sve su ceste iza nas",
};
