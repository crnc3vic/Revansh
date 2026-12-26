import type { Text } from "./en.ts";

export const cs: Text = {
  title: "Na širokou bránu",
  tagline: "Dva týmy, jeden puk a branky, které rostou.",
  how: {
    goal: "Dostaň puk do soupeřovy branky. Set vyhrává tým, který dá jako první čtyři góly.",
    play: "Podrž tlačítko Střela, zamiř páčkou a pusť. Když nemáš puk, seber ho tlačítkem Výpad.",
    tip: "S každým gólem, který dáte, se vaše vlastní branka rozšíří.",
  },
  awards: {
    topScorer: "Nejvíc gólů",
    brickWall: "Betonová zeď",
    bestPasser: "Zlatá přihrávka",
    pickpocket: "Šikovné prsty",
    scoredForTheWrongSide: "Gól do špatné branky",
    neverSharesThePuck: "Puk nikomu nepůjčí",
    lungesAtEverything: "Výpad za výpadem",
    goodCompany: "Opora týmu",
  },
  teams: { owls: "Sovy", roosters: "Kohouti" },

  watching: "Sleduješ hru",
  shoot: "Střela",
  lunge: "Výpad",
  defendLeft: "bráníš vlevo",
  defendRight: "bráníš vpravo",

  nextGoalWins: "Rozhodne další gól",
  overtime: "Prodloužení!",
  goalsKeepOpening: "Obě branky se dál rozšiřují",
  winMatch: (team) => `${team} vyhrávají!`,
  winSet: (team) => `${team} vyhrávají set`,
  set: (n) => `${n}. set`,
  goal: "Gól!",
  scores: (name) => `${name} dává gól!`,
  ownGoal: "Vlastňák!",
  widerGoal: (team) => `${team} teď brání širší branku`,
};
