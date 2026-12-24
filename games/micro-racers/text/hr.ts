import { plural } from "@gamerr/kit";
import type { Text } from "./en.ts";

export const hr: Text = {
  title: "Papirnati reli",
  tagline: "Osam malih auta, jedan papirnati otok i nijedna kočnica.",
  how: {
    goal: "Završi svaku utrku prije ostalih. Najviše bodova pobjeđuje.",
    play: "Auto vozi sam. Skreći, a kroz zavoje drži Drift.",
    tip: "Pusti Drift nakon zavoja i ubrzaj. Tik iza suparnika također ideš brže.",
  },
  awards: {
    fastestLap: "Najbrži krug",
    mostBumps: "Najviše sudara",
    driftRoyalty: "Kraljevski drift",
    bestTailgater: "Vječno za petama",
    tookTheScenicRoute: "Vožnja kroz prirodu",
    mostRescued: "Stalna mušterija vučne službe",
    cleanDriver: "Vožnja za čistu peticu",
  },
  tracks: { clayBay: "Glinena uvala", pineLoop: "Borov krug", nightShift: "Noćna smjena" },

  watching: "Gledaš",
  points: (n) => `${n} ${plural("hr", n, { one: "bod", few: "boda", other: "bodova" })}`,
  nextTrack: "Slijedi nova staza.",
  thatWasAll: "To je bila zadnja utrka.",
  drift: "Drift",
  place: (n) => `${n}. mjesto`,

  go: "Kreni!",
  lap: (n, of) => `Krug ${n}/${of}`,
  lastLap: "Zadnji krug!",
  afterRace: (n, of) => `Nakon ${n}. utrke od ${of}`,
  lastRaceDone: "Gotova je zadnja utrka",
};
