import { plural } from "@gamerr/kit";
import type { Text } from "./en.ts";

export const cs: Text = {
  title: "Za pět dvanáct",
  tagline: "Zbav se všech karet. Ta poslední se musí udržet na ciferníku.",
  how: {
    goal: "Zbav se karet dřív než ostatní. Poslední karta musí zůstat na ciferníku.",
    play: "Klepni na rozsvícenou kartu. Až hodiny znovu odbijí, karta se zahraje.",
    tip: "Máš stejné číslo? Klepni na svou kartu a ta právě zahraná se vrátí soupeři.",
  },
  awards: {
    lastCardHero: "Nezdolná poslední karta",
    loudestKnocker: "Postrach ciferníku",
    knockedAbout: "Vrátit odesílateli",
    busiestHands: "Plné ruce práce",
    cardCollector: "Půl balíčku v ruce",
    goodSport: "Fér hra",
  },
  cuckoo: "Kukačka",

  playoff: "Rozhodující kolo",
  watchPlayoff: "Sleduj televizi. Teď se rozhodne!",
  yourLastCard: "Tvoje poslední karta!",
  holdYourBreath: "Teď se musí udržet. Ani nedýchej.",
  upNext: "Na řadě",
  waits: "Vybráno. Čeká",
  later: "Později",
  anyHour: "Vždy sedí",
  yourCards: "Klepni na rozsvícenou",
  tooManyTaps: "Moc klepání! Počkej",
  knockItDown: "Shoď ji!",
  nobodyHas: (hour) => `To nikdo nemá číslo ${hour}?`,
  lookAtTv: "Sleduj televizi.",
  lastCardStood: "Poslední karta se udržela!",
  cardsLeft: (n) => `V ruce: ${n} ${plural("cs", n, { one: "karta", few: "karty", other: "karet" })}`,

  play: (from, to) => `Hraj od ${from} do ${to}`,

  tie: "Remíza! Ještě krátké kolo",
  lastDeal: "Poslední kolo za dvojnásobek",
  deal: (n, of) => `Kolo ${n} z ${of}`,
  getRid: "Zbav se všech karet",
  stop: (hour, name) => (name === undefined ? `Máš ${hour}? Shoď je!` : `${name} končí! Kdo má ${hour}?`),
  timeFewerWin: "Čas! Míň karet vyhrává",
  timeFewerMore: "Čas! Míň karet, víc bodů",
  twoStood: "Udržely se dvě karty!",
  outOfCards: (name) => `${name} už nemá karty!`,
};
