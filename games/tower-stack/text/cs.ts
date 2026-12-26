import type { Text } from "./en.ts";

export const cs: Text = {
  title: "Kufry do nebe",
  tagline: "Všechna zavazadla na jednu hromadu. Jak vysoko to půjde?",
  how: {
    goal: "Naskládej kufry co nejvýš. Čím výš leží, tím víc bodů získáš.",
    play: "Páčkou posouvej hák. Otočit natočí zavazadlo, Pustit ho shodí.",
    tip: "Vlaky věží otřesou. Co se udrží až do konce, boduje ještě jednou.",
  },

  watching: "Sleduješ hru",
  turn: "Otočit",
  drop: "Pustit",
  next: (piece: string) => `Na řadě: ${piece}`,
  pieces: {
    suitcase: "Kufr",
    trunk: "Lodní kufr",
    skis: "Obal na lyže",
    hats: "Krabice na klobouky",
    briefcase: "Aktovka",
    doctor: "Lékařská brašna",
    cello: "Pouzdro na violoncello",
  },

  sites: {
    trolley: { name: "Vozík", hint: "Dosáhni až ke zvonku" },
    carts: { name: "Dva vozíky", hint: "Přemosti mezeru" },
    shunter: { name: "Posunovací lokomotiva", hint: "Ani na chvíli se nezastaví" },
    scales: { name: "Váhy", hint: "Udrž rovnováhu" },
  },
  round: (round: number, of: number) => (of > 1 ? `Kolo ${round} z ${of}` : "Jedno kolo"),
  closedClock: "Zavřeno",
  topple: "Padá to!",
  train: { big: "Jede vlak!", small: "Bude to drncat" },
  touch: "Ani hnout!",
  bell: { big: (name: string) => `${name} zvoní!`, small: (bonus: number) => `+${bonus} za zvonek` },
  closed: { big: "Háky stojí", small: "Udrží se to?" },
  stands: "Drží to!",
  gone: "Všechno je pryč!",

  awards: {
    bells: "Zvoní ostošest",
    highest: "Nejvyšší náklad",
    wrecked: "Demoliční jeřáb",
    steady: "Pevná ruka",
    busy: "Nejvíc nákladu",
    lost: "Ztráty a nálezy",
    solid: "Pevné základy",
    other: "Cestuje nalehko",
  },
};
