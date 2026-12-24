import type { Kind } from "../sim/pieces.ts";

const points = (n: number) => (n === 1 ? "1 point" : `${n} points`);

const things: Record<Kind, string> = {
  board: "Ironing board",
  basket: "Basket",
  cushion: "Mattress",
  shelf: "Pulley shelf",
  button: "Lost button",
  scissors: "Scissors",
  cactus: "Cactus",
  iron: "Hot iron",
  pegs: "Peg slinger",
  dryer: "Dryer",
  moth: "Moth",
};

const does: Record<Kind, string> = {
  board: "Stand on it, or turn it into a wall.",
  basket: "A big step.",
  cushion: "Bounces.",
  shelf: "Moves. Hop on.",
  button: "Carry it home for points.",
  scissors: "Cuts one thing out of the room.",
  cactus: "Do not touch.",
  iron: "Drops on whoever runs below.",
  pegs: "Shoots pegs.",
  dryer: "Rolls out balls.",
  moth: "Flies to and fro.",
};

export const en = {
  title: "Cold Feet",
  tagline: "Build the course together. Hope the others trip.",
  how: {
    goal: "Reach the drawer when others do not. If everybody makes it, nobody scores.",
    play: "Take a thing and put it in the room. Then run and jump to the drawer.",
    tip: "Build traps that you can pass and the others cannot. You score for each catch.",
  },
  awards: {
    trapper: "Best traps",
    ownGoal: "Caught by their own trap",
    slider: "Best slide",
    tailor: "Button collector",
    climber: "Wall climber",
    diver: "Deepest diver",
    homebody: "First to be home",
    lonely: "Still looking for a partner",
  },
  options: {
    target: { name: "Target", values: { "15": "15", "24": "24", "40": "40" } },
    time: { name: "Time", values: { short: "Short", usual: "Usual", long: "Long" } },
    things: { name: "Things", values: { help: "Kind", mixed: "Mixed", traps: "Mean" } },
    gravity: { name: "Gravity", values: { moon: "Moon", usual: "Usual", heavy: "Heavy" } },
  },
  rooms: { laundry: "Laundry room", balcony: "Balcony", yard: "Yard" },
  things,

  // Phone
  watching: "Watching",
  take: "Take",
  putDown: "Put down",
  turn: "Turn",
  jump: "Jump",
  pickNote: "Take one thing",
  holding: (kind: Kind) => `${things[kind]}. ${does[kind]}`,
  getReady: "Wait. Then run to the drawer!",
  runNote: (n: number) => points(n),
  hasButton: "You have the button. Get home!",
  limpNote: "You are limp. Flop to the drawer!",
  homeNote: "Home! Jump to cheer.",
  duelNote: "First to the drawer wins!",
  duelWatch: "A tie! Two others run for it.",
  overNote: "Done!",

  // TV
  round: (n: number, of: number) => `Round ${n} of ${of}`,
  target: (n: number) => `First to ${n}`,
  pick: "Take one thing",
  place: "Put it in the way",
  go: "Run!",
  closing: "The drawer closes!",
  easy: "Too easy!",
  easySmall: "Everybody made it. No points.",
  hard: "Too hard!",
  hardSmall: "Nobody made it. No points.",
  scored: (names: string) => `${names} made it!`,
  scoredMany: (n: number, of: number) => `${n} of ${of} made it`,
  moreTraps: "More traps next",
  moreHelp: "More help next",
  duel: "A tie!",
  duelSmall: "First to the drawer wins",
  duelShort: "First home wins",
  wins: (name: string) => `${name} wins!`,
  reasons: {
    finish: "Home",
    first: "First",
    second: "Second",
    third: "Third",
    only: "Only one",
    caught: "Trap",
    button: "Button",
    comeback: "Comeback",
    slide: "Slide",
  },
  caughtBy: (name: string) => `${name}'s trap!`,
  ownTrap: "Own trap!",
};

export type Text = typeof en;
