import { plural } from "@gamerr/kit";
import type { Text } from "./en.ts";

export const cs: Text = {
  title: "Papírová rallye",
  tagline: "Osm autíček, jeden papírový ostrov a žádné brzdy.",
  how: {
    goal: "Dojeď v každém závodě před ostatními. Vyhrává, kdo má nejvíc bodů.",
    play: "Auto jede samo. Ty jen zatáčej a v zatáčkách drž tlačítko Smyk.",
    tip: "Když pustíš Smyk, zrychlíš. Stejně ti pomůže jízda těsně za soupeřem.",
  },
  awards: {
    fastestLap: "Nejrychlejší kolo",
    mostBumps: "Nejvíc karambolů",
    driftRoyalty: "Královský smyk",
    bestTailgater: "Pořád v závěsu",
    tookTheScenicRoute: "Vyhlídková jízda",
    mostRescued: "Stálý zákazník odtahovky",
    cleanDriver: "Čistá jízda",
  },
  tracks: { clayBay: "Hliněná zátoka", pineLoop: "Borový okruh", nightShift: "Noční směna" },

  watching: "Sleduješ hru",
  points: (n) => `${n} ${plural("cs", n, { one: "bod", few: "body", other: "bodů" })}`,
  nextTrack: "Chystá se další trať.",
  thatWasAll: "To byl poslední závod.",
  drift: "Smyk",
  place: (n) => `${n}. místo`,

  go: "Start!",
  lap: (n, of) => `Kolo ${n}/${of}`,
  lastLap: "Poslední kolo!",
  afterRace: (n, of) => `Po ${n}. závodě z ${of}`,
  lastRaceDone: "Poslední závod je za námi",
};
