export const en = {
  title: "Overtime",
  tagline: "Two teams, one puck, and goals that grow.",
  how: {
    goal: "Your team wins a set with four goals. Get the puck into the other goal.",
    play: "Hold Shoot, aim with the stick, let go. No puck? Lunge steals it.",
    tip: "Each goal you score makes your own goal wider.",
  },
  awards: {
    topScorer: "Top scorer",
    brickWall: "Brick wall",
    bestPasser: "Best passer",
    pickpocket: "Pickpocket",
    scoredForTheWrongSide: "Scored for the wrong side",
    neverSharesThePuck: "Never shares the puck",
    lungesAtEverything: "Lunges at everything",
    goodCompany: "Good company",
  },
  teams: { owls: "Owls", roosters: "Roosters" },

  // Phone
  watching: "Watching",
  shoot: "Shoot",
  lunge: "Lunge",
  defendLeft: "defend left",
  defendRight: "defend right",

  // TV
  nextGoalWins: "Next goal wins",
  overtime: "Overtime!",
  goalsKeepOpening: "Both goals keep opening",
  winMatch: (team: string) => `${team} win!`,
  winSet: (team: string) => `${team} win the set`,
  set: (n: number) => `Set ${n}`,
  goal: "Goal!",
  scores: (name: string) => `${name} scores!`,
  ownGoal: "Own goal!",
  widerGoal: (team: string) => `${team} now defend a wider goal`,
};

export type Text = typeof en;
