import { plural } from "@gamerr/kit";
import type { Text } from "./en.ts";
export const cs: Text = {
  title: "Odrazem o zeď",
  tagline: "Tanky mezi kontejnery. Za zásah odrazem bereš dvojnásobek.",
  how: {
    goal: "Trefuj soupeře. Zásah odrazem od zdi platí dvakrát.",
    play: "Řiď páčkou. Podrž Pal a otáčej dělem. Puštěním vystřelíš.",
    tip: "Při míření nemůžeš jet. Nejdřív se schovej do krytu.",
  },
  awards: {
    bankManager: "Mistr odrazů",
    straightShooter: "Přímá trefa",
    crownThief: "Zloděj koruny",
    ownWorstEnemy: "Sám sobě nepřítelem",
    shellStopper: "Lapač střel",
    crateCollector: "Sběratel beden",
    bestScrapSupplier: "Král šrotiště",
    keptThePaintClean: "Ani škrábanec",
  },
  yards: {
    pierOne: "První molo",
    crossDock: "Překladiště",
    bottleneck: "Úzké hrdlo",
    slipway: "Skluz",
    lights: "Pod reflektory",
  },

  // Phone
  watching: "Přihlížíš",
  fire: "Pal",
  points: (n: number) => `${n} ${plural("cs", n, { one: "bod", few: "body", other: "bodů" })}`,
  nextYard: "Čeká tě další bojiště.",
  thatWasIt: "A je dobojováno.",
  lastInLight: "Vyhrává poslední tank ve světle.",
  steerCrane: "Ovládej jeřáb",
  special: {
    splitter: "Tříštivá střela se po odrazu rozdělí na tři",
    superball: "Hopík letí rychle a 7× se odrazí",
    drill: "Vrták proletí jednou zdí",
  },
  loaded: (n: number) => `Nabito: ${n}`,
  loading: "Nabíjím",

  // Phone and TV
  decider: "Rozstřel",

  // TV
  go: "Pal!",
  stayInLight: "Zůstaň ve světle!",
  rushCall: "Smršť! 5 odrazů",
  rush: "Smršť",
  yard: (n: number, of: number) => `Bojiště ${n}/${of}`,
  oneYard: "Jedno bojiště",
  afterYard: (n: number, of: number) => `Po bitvě ${n} z ${of}`,

  bank: (points: string) => `${points} Odrazem!`,
  oops: (points: string) => `${points} Ouha`,
};
