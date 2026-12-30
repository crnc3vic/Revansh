import { plural } from "@gamerr/kit";
import type { Text } from "./en.ts";

export const hr: Text = {
  title: "Zadnja ura",
  tagline: "Riješi se karata. Zadnja mora preživjeti.",
  how: {
    goal: "Riješi se karata prije svih. Zadnja mora ostati na satu.",
    play: "Dodirni svijetlu kartu. Sat je igra kad sljedeći put otkuca.",
    tip: "Imaš isti broj kao karta na satu? Dodirni svoju i vrati je vlasniku.",
  },
  awards: {
    lastCardHero: "Čelična zadnja karta",
    loudestKnocker: "Kugla za rušenje",
    knockedAbout: "Vraćeno pošiljatelju",
    busiestHands: "Pune ruke posla",
    cardCollector: "Pola špila u ruci",
    goodSport: "Fair play",
  },
  cuckoo: "Kukavica",

  playoff: "Doigravanje",
  watchPlayoff: "Pogled na TV: pobjeđuje netko od njih.",
  yourLastCard: "Zadnja karta!",
  holdYourBreath: "Mora preživjeti. Ne diši.",
  upNext: "Sljedeća",
  waits: "Odabrana. Čeka",
  later: "Kasnije",
  anyHour: "Uvijek ide",
  yourCards: "Dodirni svijetlu kartu",
  tooManyTaps: "Previše tapkanja! Čekaj",
  knockItDown: "Sruši je!",
  nobodyHas: (hour) => `Zar nitko nema ${hour}?`,
  lookAtTv: "Pogled na TV.",
  lastCardStood: "Zadnja karta preživljava!",
  cardsLeft: (n) => `U ruci: ${n} ${plural("hr", n, { one: "karta", few: "karte", other: "karata" })}`,

  play: (from, to) => `Igraj od ${from} do ${to}`,

  tie: "Izjednačeno! Kratka runda",
  lastDeal: "Zadnja runda: dupli bodovi",
  deal: (n, of) => `${n}. runda od ${of}`,
  getRid: "Riješi se svojih karata",
  stop: (hour, name) => (name === undefined ? `Tko ima ${hour}? Bježe nam!` : `Tko ima ${hour}? ${name} bježi!`),
  timeFewerWin: "Kraj! Manje karata pobjeđuje",
  timeFewerMore: "Kraj! Manje karata, više bodova",
  twoStood: "Stoji više zadnjih karata!",
  outOfCards: (name) => `${name} ostaje bez karata!`,
};
