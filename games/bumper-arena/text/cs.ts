import { plural } from "@gamerr/kit";
import type { Text } from "./en.ts";

export const cs: Text = {
  title: "Hroší strkanice",
  tagline: "Strč kamarády do vany a hlídej si, kam šlapeš.",
  how: {
    goal: "Strkej soupeře do vody a vydrž ze všech nejdéle v suchu.",
    play: "Pohybuj se páčkou. Podrž Strčit, ať nabereš sílu, a pak pusť.",
    tip: "Při plné síle se pod tebou po dopadu prolomí podlaha. Nezastavuj se!",
  },
  awards: {
    crownThief: "Zloděj korun",
    lastOneDry: "Poslední v suchu",
    biggestBelly: "Největší pupek",
    floorBreaker: "Demolice podlahy",
    gapLeaper: "Skokan přes propasti",
    keenestSwimmer: "Vášnivý plavec",
    driestFeet: "Nejsušší nohy",
    cleanestHippo: "Nejčistší hroch",
  },
  floors: { bigBath: "Velká vana", plughole: "Výlevka", twinTubs: "Dvě vany", cross: "Kříž" },

  watching: "Sleduješ hru",
  shove: "Strčit",
  points: (n) => `${n} ${plural("cs", n, { one: "bod", few: "body", other: "bodů" })}`,
  lastRoundNext: "Čeká tě poslední kolo.",
  nextFloor: "Chystá se další podlaha.",
  lastDry: "V suchu už jsi jen ty!",
  out: "Jsi ze hry. Zaplav si!",
  stayDry: "Zůstaň v suchu!",
  watchDecider: "Sleduj rozstřel",
  swim: (seconds) => `Plav! Zpátky za ${seconds}`,
  splash: "Žbluňk!",

  lastStand: "Kdo zůstane v suchu?",

  go: "Strkej!",
  deciderCall: "Rozstřel!",
  decider: "Rozstřel",
  deciderPrize: "Kdo zůstane v suchu, bere vše",
  standPrize: (points) => `Poslední v suchu bere ${points}`,
  winsStand: (points) => `zůstává v suchu  ${points}`,
  winsDecider: "vyhrává rozstřel",
  round: (n, of) => `Kolo ${n}/${of}`,
  afterRound: (n, of) => `Po ${n}. kole z ${of}`,
  lastRoundPrize: (points) => `Poslední kolo! Poslední v suchu bere ${points}`,
};
