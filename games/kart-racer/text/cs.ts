import { plural } from "@gamerr/kit";
import type { Text } from "./en.ts";

export const cs: Text = {
  title: "V závětří",
  tagline: "Schovej se za soupeře a pak kolem nich prosvišti.",
  how: {
    goal: "Projeď brankami před ostatními. Boduješ v každé brance i v cíli.",
    play: "Jeď těsně za soupeřem a šála ti poroste. Tlačítkem Turbo ji proměníš v rychlost.",
    tip: "Turbo si schovej těsně před branku. Překážky zdoláš tlačítkem Skok.",
  },
  awards: {
    firstThrough: "První v brance",
    scarfThief: "Krade šály",
    hangerOn: "Pořád v závěsu",
    faceInTheWind: "Vítr ve tváři",
    jumpingFlea: "Skáče jako blecha",
    demolition: "Demoliční četa",
    frequentFlyer: "Věčně ve vzduchu",
    heavyThumb: "Těžký palec",
    goodSport: "Fér hra",
  },
  roads: { saddlePass: "Horské sedlo", saltCoast: "Slané pobřeží", lanternValley: "Údolí luceren" },

  watching: "Sleduješ hru",
  points: (n) => `${n} ${plural("cs", n, { one: "bod", few: "body", other: "bodů" })}`,
  nextRoad: "Chystá se další etapa.",
  thatWasAll: "To byla poslední etapa.",
  boost: "Turbo",
  hop: "Skok",
  onBalloon: "Drž se!",

  go: "Start!",
  gate: (n, of) => `Branka ${n}/${of}`,
  finish: "Cíl",
  lastSprint: "Hurá do cíle!",
  afterStage: (n, of) => `Po ${n}. etapě z ${of}`,
  allDone: "Všechny etapy za námi",
};
