import { plural } from "@gamerr/kit";
import type { Text } from "./en.ts";
export const cs: Text = {
  title: "Vetřelec",
  tagline: "Všichni znají slovo. Jeden z vás to ale jen předstírá.",
  how: {
    goal: "Najdi vetřelce, který nezná slovo. Jsi to ty? Hlavně se neprozraď.",
    play: "Každý přidá do obrázku jednu čáru. Pak se poradíte a hlasujete.",
    tip: "Ukaž, že slovo znáš, ale nenapověz vetřelci tolik, aby ho uhodl.",
  },
  awards: {
    perfectDisguise: "Dokonalé maskování",
    goodNose: "Dobrý čich",
    wronglyAccused: "Křivé obvinění",
    sureEarly: "Hned má jasno",
    longestLines: "Nejdelší čáry",
    goodSport: "Fér hra",
  },

  options: {
    rounds: { name: "Kola", values: { "3": "3", "5": "5", "7": "7" } },
    time: { name: "Čas", values: { usual: "Běžný", long: "Delší" } },
  },

  // Phone
  watching: "Sleduješ hru",
  youAreOut: "Jsi vetřelec! Dělej, že slovo znáš.",
  youKnow: "Ty slovo znáš. Někdo ale ne.",
  oneLine: (category: string, word: string) => `Jedním tahem. ${category}: ${word}`,
  known: (category: string, word: string) => `${category}: ${word}.`,
  whoIsIt: "Koho podezíráš?",
  youAreNext: "Teď jsi na řadě ty!",
  lineDone: "Tvoje čára je na dveřích",
  look: "Mrkni na televizi",
  readyToVote: "Chci hlasovat",
  waitForVote: "Podezření ještě můžeš změnit.",
  voteFor: "Kdo nezná slovo?",
  counting: "Počítají se hlasy.",
  caught: (name: string) => `Dopadený vetřelec: ${name}!`,
  oneGuess: "Ještě jeden pokus o výhru.",
  yourGuess: (category: string) => `Odhalili tě! Uhodni slovo a vyhraješ. ${category}`,
  theWord: "Hledané slovo",
  tooRude: "Slušně, prosím. Zkus to jinak.",
  points: (n: number) => `+${n} ${points(n)}`,
  wordWas: (word: string) => `Hledané slovo: ${word}`,

  // TV
  round: (n: number, of: number) => `Kolo ${n} z ${of}`,
  category: "Kategorie",
  next: (name: string) => `Na řadě: ${name}`,
  readPhone: "Přečti si zadání na telefonu. Nikomu ani muk.",
  oneDoesNotKnow: "Jeden z vás nezná slovo",
  draws: "kreslí jednu čáru",
  lap: (n: number, of: number) => `Tah ${n} z ${of}`,
  talk: "Poraďte se! Kdo nakreslil něco divného?",
  tapReady: "Až budeš chtít hlasovat, klepni na „Chci hlasovat“",
  vote: "Hlasuj na telefonu",
  outsiderIs: "Vetřelec je…",
  lastGuess: "Poslední šance uhodnout slovo a vyhrát",
  itWas: "Hledané slovo",
  outsiderWas: "Vetřelec",
  guessed: (word: string) => `„${word}“`,
  noGuess: "Bez tipu",
  escaped: "Prošlo to!",
  guessedIt: "Vetřelec je odhalen, ale slovo uhodl!",
  found: "Vetřelec odhalen!",
};

const points = (n: number) => plural("cs", n, { one: "bod", few: "body", other: "bodů" });
