import type { Text } from "./en.ts";

export const hr: Text = {
  title: "Produžetak",
  tagline: "Dvije ekipe, jedan pak i golovi koji rastu.",
  how: {
    goal: "Četiri gola donose set tvojoj ekipi. Ubaci pak u suparnička vrata.",
    play: "Drži Pucaj, ciljaj palicom i pusti. Bez paka ga otmi gumbom „Zaleti se“.",
    tip: "Svaki tvoj gol širi i tvoja vlastita vrata.",
  },
  awards: {
    topScorer: "Najbolji strijelac",
    brickWall: "Živi zid",
    bestPasser: "Zlatna asistencija",
    pickpocket: "Džepar",
    scoredForTheWrongSide: "Gol za krivu stranu",
    neverSharesThePuck: "Pak se ne posuđuje",
    lungesAtEverything: "Baca se na sve",
    goodCompany: "Dobro društvo",
  },
  teams: { owls: "Sove", roosters: "Pijetlovi" },

  watching: "Gledaš",
  shoot: "Pucaj",
  lunge: "Zaleti se",
  defendLeft: "brani lijevo",
  defendRight: "brani desno",

  nextGoalWins: "Idući gol odlučuje",
  overtime: "Produžetak!",
  goalsKeepOpening: "Oboja vrata se sve više šire",
  winMatch: (team) => `${team} pobjeđuju!`,
  winSet: (team) => `${team} uzimaju set`,
  set: (n) => `${n}. set`,
  goal: "Gol!",
  scores: (name) => `${name} zabija!`,
  ownGoal: "Autogol!",
  widerGoal: (team) => `${team} sad brane šira vrata`,
};
