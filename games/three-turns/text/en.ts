import { plural } from "@gamerr/kit";

export const en = {
  title: "Three Turns",
  tagline: "The same cards three times: many words, one word, no words.",
  how: {
    goal: "Your team has to guess more cards than the other team.",
    play: "On stage? Describe the card on your phone. Your team shouts, you tap “Got it!”",
    tip: "First use any words, then only one word, and at the end only act.",
  },
  awards: {
    star: "Star of the evening",
    lightning: "Quick as lightning",
    whistle: "Strictest critic",
    foul: "Made up the rules",
    picky: "Picky about roles",
    poet: "House playwright",
    extra: "Best supporting role",
  },
  options: {
    time: { name: "Time", values: { usual: "Usual", double: "Double" } },
    cards: { name: "Cards", values: { own: "We write", ready: "Ready-made" } },
  },
  teams: { comics: "The Comics", tragics: "The Tragics" },

  // Phones
  youAre: (team: string) => `You play for ${team}`,
  writeCard: (n: number, of: number) => `Card ${n} of ${of}: a person, an animal, a thing`,
  another: "Not that one, please. Another card:",
  examples: "Our neighbour's parrot",
  noIdea: "No more ideas",
  thanks: "Thanks! Tell nobody.",
  act: (n: number) => `Act ${n}`,
  rules: ["Use any words, but no part of the card.", "Say one single word for each card.", "Not a word! Only act."] as [
    string,
    string,
    string,
  ],
  yourTurn: "You are on!",
  start: "Start the clock",
  next: (name: string) => `${name} is on next`,
  youShout: "You guess. Shout it out!",
  youWatch: "Watch closely. You can call a foul.",
  shout: "Shout what it is!",
  watchThem: "Do they play fair?",
  got: "Got it!",
  skip: "Skip",
  lastCard: "Last card:",
  foul: "Foul!",
  whistled: "Foul called",
  inTurn: (n: number) => plural("en", n, { one: `${n} card for you`, other: `${n} cards for you` }),
  lookAtTv: "Eyes on the TV",
  weWin: "Applause for you!",
  theyWin: "The others got more applause",

  // TV
  writing: "Write your cards",
  written: (n: number) => plural("en", n, { one: `${n} card in the hat`, other: `${n} cards in the hat` }),
  onStage: (name: string) => `${name} is on stage`,
  getReady: (name: string) => `${name}, step on stage!`,
  left: (n: number) => plural("en", n, { one: "card left", other: "cards left" }),
  turnOver: (name: string, n: number) =>
    plural("en", n, { one: `${name} got ${n} card`, other: `${name} got ${n} cards` }),
  allGuessed: "All cards guessed!",
  taken: (card: string) => `Foul! ${card} goes back`,
  wins: (team: string) => `${team} win!`,
  hardest: "These took the longest",
  seconds: (n: number) => `${n} s`,
};

export type Text = typeof en;
