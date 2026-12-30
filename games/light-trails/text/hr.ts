import { plural } from "@gamerr/kit";
import type { Text } from "./en.ts";

export const hr: Text = {
  title: "Trag svjetla",
  tagline: "Zarobi prijatelje u svjetlu. Onda im ukradi njihovo.",
  how: {
    goal: "Ostani na vodi dok drugi tonu. Više vrijedi kad potonu u tvom svjetlu.",
    play: "Brod plovi sam. Skreći lijevo i desno i izbjegavaj tuđe svjetlo.",
    tip: "Plovi tik uz tuđe svjetlo: postaje tvoje i puni ti Turbo.",
  },
  awards: {
    bestTrap: "Majstorska zamka",
    lightThief: "Krađa struje",
    scariestGhost: "Strah i trepet s onog svijeta",
    unsinkable: "Pluta kao čep",
    fullSteam: "Punom parom",
    nineLives: "Devet života",
    shoreHugger: "Ljubav s obalom",
    calmCaptain: "Mirna plovidba",
  },
  lagoons: {
    stillWater: "Mirna voda",
    twoSisters: "Dvije sestre",
    steppingStones: "Kamen do kamena",
    oldLighthouse: "Stari svjetionik",
  },

  points: (n) => `${n} ${plural("hr", n, { one: "bod", few: "boda", other: "bodova" })}`,
  gained: (n) => `+${n} u ovoj rundi.`,
  gainedNothing: "U ovoj rundi ništa.",
  burst: "Turbo",
  noShield: "Vozi uz tuđe svjetlo: puniš štit",
  shield: "Štit: preživiš jedan sudar",
  ghost: "Sad si duh: kradi svjetlo dalje",

  round: (n, of) => `Runda ${n} od ${of}`,
  decider: "Doigravanje",
  deciderCall: "Doigravanje!",
  double: "Dupli bodovi",
  lastLight: "Zadnje svjetlo!",
  afterRound: (n) => `Nakon ${n}. runde`,
  afterLastRound: "Nakon zadnje runde",
};
