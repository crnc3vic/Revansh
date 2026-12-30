import { plural } from "@gamerr/kit";
import type { Kind } from "../sim/pieces.ts";
import type { Text } from "./en.ts";

const points = (n: number) => `${n} ${plural("cs", n, { one: "bod", few: "body", other: "bodů" })}`;

const things: Record<Kind, string> = {
  board: "Žehlicí prkno",
  basket: "Koš",
  cushion: "Matrace",
  shelf: "Police na kladce",
  button: "Ztracený knoflík",
  scissors: "Nůžky",
  cactus: "Kaktus",
  iron: "Horká žehlička",
  pegs: "Kolíčkomet",
  dryer: "Sušička",
  moth: "Mol",
};

const does: Record<Kind, string> = {
  board: "Postav se na něj nebo z něj udělej zeď.",
  basket: "Velký schod.",
  cushion: "Krásně pruží.",
  shelf: "Jezdí sem a tam. Naskoč!",
  button: "Dones ho domů pro body.",
  scissors: "Vystřihnou jednu věc z místnosti.",
  cactus: "Nesahat!",
  iron: "Spadne na každého, kdo pod ní proběhne.",
  pegs: "Střílí kolíčky.",
  dryer: "Vypadávají z ní míčky.",
  moth: "Poletuje sem a tam.",
};

export const cs: Text = {
  title: "Ponožky v pasti",
  tagline: "Společně postavte dráhu. Ať se na ní ostatní přerazí!",
  how: {
    goal: "Dostaň se do šuplíku. Když to zvládnou všichni, nikdo neboduje.",
    play: "Vezmi věc a někam ji polož. Pak doběhni a doskákej do šuplíku.",
    tip: "Nastraž pasti, které překonáš jen ty. Boduješ za každého, kdo se chytí.",
  },
  awards: {
    trapper: "Past za pastí",
    ownGoal: "Ve vlastní pasti",
    slider: "Nejlepší skluz",
    tailor: "Sbírka knoflíků",
    climber: "Leze po stěnách",
    diver: "Nejhlubší ponor",
    homebody: "První doma",
    lonely: "Pořád do páru",
  },
  options: {
    target: { name: "Cíl", values: { "15": "15", "24": "24", "40": "40" } },
    time: { name: "Čas", values: { short: "Krátký", usual: "Běžný", long: "Dlouhý" } },
    things: { name: "Předměty", values: { help: "Pomůcky", mixed: "Směs", traps: "Pasti" } },
    gravity: { name: "Gravitace", values: { moon: "Měsíční", usual: "Běžná", heavy: "Silná" } },
  },
  rooms: { laundry: "Prádelna", balcony: "Balkon", yard: "Dvůr" },
  things,

  // Phone
  watching: "Sleduješ hru",
  take: "Vzít",
  putDown: "Položit",
  turn: "Otočit",
  jump: "Skok",
  pickNote: "Vezmi si jednu věc",
  holding: (kind: Kind) => `${things[kind]}. ${does[kind]}`,
  getReady: "Počkej. Pak utíkej do šuplíku!",
  runNote: (n: number) => points(n),
  hasButton: "Máš knoflík. Honem domů!",
  limpNote: "Bez síly? Doplaz se do šuplíku!",
  homeNote: "Doma! Fandi poskakováním.",
  duelNote: "Kdo je první v šuplíku, vyhrává!",
  duelWatch: "Remíza! Rozhodne souboj dvou soupeřů.",
  overNote: "Hotovo!",

  // TV
  round: (n: number, of: number) => `Kolo ${n} z ${of}`,
  target: (n: number) => `Hraje se do ${n}`,
  pick: "Vezmi si jednu věc",
  place: "Postav ji do cesty",
  go: "Běž!",
  closing: "Šuplík se zavírá!",
  easy: "Moc snadné!",
  easySmall: "Všichni jsou doma. Žádné body.",
  hard: "Moc těžké!",
  hardSmall: "Nikdo není doma. Žádné body.",
  scored: (names: string) => `V cíli: ${names}!`,
  scoredMany: (n: number, of: number) => `V cíli: ${n} z ${of}`,
  moreTraps: "Příště víc pastí",
  moreHelp: "Příště víc pomůcek",
  duel: "Remíza!",
  duelSmall: "Kdo je první v šuplíku, vyhrává",
  duelShort: "První doma vítězí",
  wins: (name: string) => `Vítězí ${name}!`,
  reasons: {
    finish: "Doma",
    first: "První",
    second: "Druhé místo",
    third: "Třetí místo",
    only: "Jediná v cíli",
    caught: "Past",
    button: "Knoflík",
    comeback: "Návrat",
    slide: "Skluz",
  },
  caughtBy: (name: string) => `Za tou pastí je ${name}!`,
  ownTrap: "Vlastní past!",
};
