import { plural } from "@gamerr/kit";
import type { Text } from "./en.ts";

const LIST = new Intl.ListFormat("cs");

export const cs: Text = {
  title: "Povídačky",
  tagline: "Doplň pravdivou větu výmyslem a nachytej ostatní.",
  how: {
    goal: "Body získáš za odhalení pravdy i za každého, kdo ti sedne na lep.",
    play: "Napiš do mezery uvěřitelnou lež. Pak klepni na odpověď, které věříš.",
    tip: "Piš, jako by to bylo z učebnice. Na očividný vtip nikdo neskočí.",
  },
  awards: {
    smoothestLiar: "Lže, jako když tiskne",
    truthHound: "Čich na pravdu",
    readsFaces: "Čte ve tvářích",
    neverBlinked: "Ani nemrkne",
    borrowedTongue: "Cizí peří",
    changedTheStoryMost: "Pokaždé jiná verze",
    tooHonestForThis: "Poctivost sama",
  },

  options: {
    questions: { name: "Otázky", values: { "5": "5", "7": "7", "10": "10" } },
    time: { name: "Čas", values: { usual: "Běžný", long: "Dvojnásobný" } },
    pointing: { name: "Autor lži", values: { off: "Ne", on: "Ano" } },
  },

  // Phone
  watching: "Sleduješ hru",
  lastQuestion: "Poslední otázka",
  countsDouble: "Všechno se počítá dvakrát.",
  thinkOfALie: "Vymysli pořádnou lež.",
  lieIsIn: "Lež odeslána",
  enough: "Stačí!",
  weLieForYou: "Teď lžeme za tebe.",
  betterLie: "Lepší lež",
  yourLie: "Tvoje lež",
  gotABetterOne: (lie: string) => `„${lie}“ už máme. Napadá tě něco lepšího?`,
  refused: {
    true: "To už je skoro pravda! Vymysli něco jiného.",
    rude: "Slušně, prosím. Zkus jinou lež.",
    empty: "Tohle se nedá přečíst. Zkus písmena.",
  },
  whichIsTrue: "Co je pravda?",
  lookAtTv: "Sleduj televizi",
  foundTruth: "Trefa! To je pravda.",
  // About as long as `whoWrote`, so that a glance from the side gives nothing away.
  blameSomeone: "Tvoje! Sval to na někoho",
  points: (n: number) => `+${n} ${points(n)}`,
  noPoints: "Bez bodů",
  believedYou: (n) => `Na tvůj výmysl ${believed(n)}.`,
  believedOurs: (n) => `Na náš výmysl ${believed(n)}.`,
  pointedRight: "Přesně! To je viník.",
  pointedWrong: "Vedle. Někdo jiný.",
  fooledBy: (names: string[]) => `${LIST.format(names)} tě napálí.`,
  fooledByUs: "Naše lež tě dostala.",
  nextTime: "Tak příště!",
  tie: "Remíza na špici!",
  theyPlayOn: "O vítězství rozhodne ještě jedna otázka.",
  wrong: "Vedle!",
  outOfDecider: "V rozstřelu končíš.",
  readTheFact: "Remíza! Čti zadání",
  firstTapRule: "První správná odpověď vyhrává. Chyba tě vyřadí.",
  whichIsTrueQuick: "Rychle! Co je pravda?",
  youGotIt: "Trefa!",
  nobodyGotIt: "Nikdo se netrefil",
  gotIt: (name: string) => `${name} se trefuje`,

  lieForMe: "Lžete za mě",

  // Phone and TV
  question: (n: number) => `Otázka ${n}`,
  whoWrote: "Kdo si tu lež vymyslel?",

  // TV
  questionOf: (n: number, of: number) => `Otázka ${n} z ${of}`,
  tieAtTheTop: "Remíza na špici",
  doublePoints: "Dvojnásobné body",
  writeALie: "Napiš lež, která zní jako pravda",
  lastDouble: "Naposledy! Body se násobí dvěma",
  isTrue: "Pravda",
  writtenBy: (_writers: number) => "Za touhle lží stojí",
  houseLie: "Lež od hry",
  firstTapWins: "První správná odpověď vyhrává. Chyba tě vyřadí.",
  believedBy: (players) => (players === 1 ? "Na lep skáče" : "Na lep skáčou"),
};

const points = (n: number) => plural("cs", n, { one: "bod", few: "body", other: "bodů" });

const believed = (n: number) =>
  `${plural("cs", n, { one: "skočil", few: "skočili", other: "skočilo" })} ${n} ${plural("cs", n, { one: "hráč", few: "hráči", other: "hráčů" })}`;
