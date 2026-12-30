import { plural } from "@gamerr/kit";
import type { Text } from "./en.ts";

export const cs: Text = {
  title: "Světelná léčka",
  tagline: "Chyť ostatní do pasti z vlastního světla. Pak jim ukradni to jejich.",
  how: {
    goal: "Zůstaň na hladině, když se ostatní potopí. Za náraz do tvého světla máš víc bodů.",
    play: "Loď pluje sama. Zatáčej doleva a doprava a vyhýbej se cizímu světlu.",
    tip: "Pluj těsně podél cizího světla. Přivlastníš si ho a dobiješ Turbo.",
  },
  awards: {
    bestTrap: "Nejlepší past",
    lightThief: "Krade světlo",
    scariestGhost: "Nejděsivější duch",
    unsinkable: "Pořád na hladině",
    fullSteam: "Plnou parou",
    nineLives: "Devět životů",
    shoreHugger: "Pořád u břehu",
    calmCaptain: "Ledový klid",
  },
  lagoons: {
    stillWater: "Klidná hladina",
    twoSisters: "Dvě sestry",
    steppingStones: "Kamenný brod",
    oldLighthouse: "Starý maják",
  },

  points: (n) => `${n} ${plural("cs", n, { one: "bod", few: "body", other: "bodů" })}`,
  gained: (n) => `V tomhle kole +${n}.`,
  gainedNothing: "Tentokrát bez bodu.",
  burst: "Turbo",
  noShield: "Jeď těsně podél cizího světla: nabiješ štít",
  shield: "Štít: jeden náraz přežiješ",
  ghost: "Jsi duch! Kradni světlo dál",

  round: (n, of) => `Kolo ${n} z ${of}`,
  decider: "Rozstřel",
  deciderCall: "Rozstřel!",
  double: "Dvojnásobné body",
  lastLight: "Poslední světlo!",
  afterRound: (n) => `Po ${n}. kole`,
  afterLastRound: "Po posledním kole",
};
