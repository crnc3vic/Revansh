import { plural } from "@gamerr/kit";
import type { Text } from "./en.ts";

const points = (n: number) => `${n} ${plural("cs", n, { one: "bod", few: "body", other: "bodů" })}`;

export const cs: Text = {
  title: "Holubi to vědí",
  tagline: "Na koho otázka sedí? Holubi už mají jasno.",
  how: {
    goal: "Poznej, co si o tobě myslí ostatní. Za správný odhad jsou body.",
    play: "Dej dva tajné hlasy tomu, na koho otázka sedí. Pak odhadni, kolik jich dostaneš.",
    tip: "Nikdo se nikdy nedozví, kdo pro koho hlasoval. Tak upřímně!",
  },
  awards: {
    favourite: "Nejoblíbenější bidýlko",
    spotless: "Ani pírko",
    knowsThemselves: "Pohled do zrcadla",
    readsTheRoom: "Celé náměstí na dlani",
    noDoubts: "Bez špetky pochybností",
    gossip: "Městská drbna",
    quickThumb: "Nejrychlejší názor",
    setInStone: "Vytesáno do kamene",
  },

  options: {
    questions: { name: "Otázky", values: { ready: "Hotové", own: "Píšeme sami" } },
    rounds: { name: "Kola", values: { "5": "5", "8": "8", "12": "12" } },
  },

  roundOf: (n, of) => `${n}. otázka z ${of}`,
  lastRound: "Poslední otázka",
  isWriting: (name) => `${name} píše otázku`,
  guesses: { most: "Nejvíc", some: "Něco", none: "Nic" },
  points: (n) => `+${points(n)}`,

  lookAtTv: "Sleduj televizi",
  aboutOneOfYou: "Bude o někom z vás.",
  yourTurn: "Napiš otázku o téhle partě",
  whoIs: "Kdo by …?",
  useReady: "Vzít hotovou otázku",
  refused: {
    rude: "Radši něco slušnějšího.",
    empty: "Tohle nikdo nepřečte.",
  },
  firstVote: "Na koho to sedí? První hlas",
  secondVote: "Druhý hlas: stejná osoba, nebo jiná",
  again: "Znovu: oba hlasy",
  howManyForYou: "Kolik hlasů dostaneš ty?",
  pays: points,
  whoGetsMost: "Bonus: kdo dostane nejvíc?",
  me: "Já",
  allSent: "Všechno odesláno!",
  othersVote: "Ostatní ještě přemýšlejí.",
  noPoints: "Bez bodů",
  youGot: (n) => (n === 0 ? "Nemáš žádný hlas." : `Tvoje hlasy: ${n}.`),
  noGuess: "Chybí tvůj odhad.",
  youAreNext: "Další otázku píšeš ty!",
  thatIsAll: "To je všechno!",

  bonusRound: "Bonus: tipni si i to, kdo dostane nejvíc",
  voteNow: "Hlasuj na mobilu",
  said: "říká",
  names: "vybírá",
  askedBy: (name) => `ptá se ${name}`,
};
