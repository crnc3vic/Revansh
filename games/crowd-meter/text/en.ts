import { grouped } from "@gamerr/kit";

export const en = {
  title: "Crowd Meter",
  tagline: "How many people out of a hundred would say yes?",
  how: {
    goal: "Guess how many people out of a hundred said yes in a real survey.",
    play: "Your turn? Move the slider. If not, say whether the truth is higher or lower.",
    tip: "“Much higher” and “much lower” pay double, but only if the guess is far off.",
  },
  awards: {
    bullseye: "Hit the mark",
    mindReader: "Reads the crowd's mind",
    doubter: "Knows better",
    farSight: "Smelled it from afar",
    ownWay: "One of a kind",
  },
  options: {
    turns: { name: "Turns each", values: { auto: "Automatic", "1": "1", "2": "2", "3": "3" } },
    time: { name: "Time", values: { usual: "Usual", long: "Double" } },
  },

  // Phone
  watching: "Watching",
  yourTurn: "Your turn!",
  yourTurnText: "You set the needle for this one.",
  nextUp: (name: string) => `${name} sets the needle`,
  thinkAlong: "What would you say?",
  setNeedle: "How many percent?",
  lock: "That's it",
  locked: (n: number) => `Your guess: ${n}%`,
  othersJudge: "Now the others say higher or lower.",
  isItMore: (n: number) => `Higher or lower than ${n}%?`,
  yourIdea: (n: number) => `You said ${n}%`,
  sides: ["Much lower", "Lower", "Higher", "Much higher"],
  farAway: (points: number, off: number) => `${points} points if more than ${off} away`,
  points: (n: number) => `${grouped("en", n)} points`,
  youSay: "You say",
  lookAtTv: "Look at the TV",
  noPoints: "No points",
  off: (n: number) => (n === 0 ? "Exactly right!" : `You were ${n} away.`),
  total: (n: number) => `${grouped("en", n)} points in all`,
  tie: "Tie at the top!",
  theyPlayOn: "One more question decides.",
  nearestWins: "One more question. The nearest wins.",
  youWereNearest: "You were nearest!",
  wasNearest: (name: string) => `${name} was nearest`,

  // TV
  turnOf: (n: number, of: number) => `Turn ${n} of ${of}`,
  isGuessing: "sets the needle",
  higherOrLower: "Higher or lower?",
  tooSlow: "No guess, no points. Next one!",
  asked: (by: string, size: number, date: string) => `${by} asked ${grouped("en", size)} people, ${date}`,
  tieAtTheTop: "Tie: the nearest wins",
};

export type Text = typeof en;
