import type { Text } from "./en.ts";

export const cs: Text = {
  title: "Kdo za to může?",
  tagline: "Jedno lano, stádo koz a poslední lanovka. Kdo to zase zvoral?",
  how: {
    goal: "Dostaňte všechny kozy k lanovce, než vyprší čas.",
    play: "Spojuje vás jedno lano. Pohybuj se páčkou a skákej spolu s ostatními.",
    tip: "Někdo padá? Podrž Zapřít se a vytáhni ho nahoru.",
  },
  awards: {
    scapegoat: "Obětní kozel",
    anchor: "Opora stáda",
    bellRinger: "Zvoní ostošest",
    alarmClock: "Budíček",
    yoyo: "Živé jojo",
    seesStars: "Hvězdičky před očima",
    springLegs: "Pérka v nohách",
    herdAnimal: "Stádní pud",
  },
  outcomes: {
    missed: "Poslední lanovka vám ujela",
    caught: "Celé stádo stíhá poslední lanovku!",
    perfect: "Celé stádo nahoře i se zvonky!",
  },

  jump: "Skok",
  hold: "Zapřít se",
  tied: "Na laně",
  dangling: "Visíš! Klepej na Skok a šplhej",
  dizzy: "Motá se ti hlava. Pomůže šťouchnutí",
  blamed: "Za to můžeš ty",
  won: "Máme to!",
  lost: "Pozdě",
  fallen: "A padáme",

  start: "Chyťte poslední lanovku!",
  startSmall: "Všichni spolu až nahoru",
  fault: (name: string) => `Může za to ${name}!`,
  eagle: "Orel vás zachrání",
  eagleSmall: "Rovnou k další vlajce",
  again: ["Znovu od vlajky", "Tentokrát společně", "Na tři. Raz, dva…"],
  wind: "Fouká! Držte se!",
  hurry: "Honem!",
  bells: "Zvonky",
  summit: "Lanovka",
};
