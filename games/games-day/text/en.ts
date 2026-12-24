import type { MarkUnit } from "../sim/types.ts";

/** One mark in words, by its unit. */
type Marks = Readonly<Record<MarkUnit, (n: number) => string>>;

const seconds = (n: number) => `${n.toFixed(1)} s`;

const marks: Marks = {
  none: () => "–",
  time: (n) => `${n.toFixed(2)} s`,
  run: (n) => `${n} m`,
  throw: (n) => `${n.toFixed(1)} m`,
  points: (n) => `${n} pt`,
  tins: (n) => (n === 1 ? "1 tin" : `${n} tins`),
};

export const en = {
  title: "Tin Medal",
  tagline: "Wind-up athletes, four events, one last chase.",
  how: {
    goal: "Be first over the line in the final chase. Good results give you a head start.",
    play: "Each event has its own controls. Your phone shows them before it begins.",
    tip: "Do not hammer the buttons. The right moment beats a fast thumb.",
  },
  awards: {
    quickFeet: "Quick feet",
    strongArm: "Strong arm",
    steadyThumb: "Steady thumb",
    towerBuilder: "Tower builder",
    cleanHeels: "Clean heels",
    hurdleCollector: "Hurdle collector",
    earlyBird: "Early bird",
    goodSport: "Good sport",
  },
  /** A rule has at most ten words. */
  events: {
    dash: { name: "Tin Dash", rule: "Left, right, left. Step when your badge is full." },
    hammer: { name: "Hammer", rule: "Hold to spin. Let go to throw up the field." },
    stones: { name: "Stones", rule: "Flick to the middle. Knock rivals out." },
    tower: { name: "Tin Tower", rule: "Keep it upright. Add a tin when you dare." },
    chase: { name: "The Chase", rule: "Jump hurdles, duck bars. First home wins." },
  },
  marks,
  /** The same for the narrow cells along the top of the TV: at most 7 characters. */
  shortMarks: marks,
  seconds,

  // Phone
  watching: "Watching",
  headStart: (n: number) => `${seconds(n)} head start`,
  youWon: (n: number) => `You won ${seconds(n)}.`,
  next: (event: string) => `Next: ${event}.`,
  gold: "Gold!",
  whatAChase: "What a chase!",
  lookAtTv: "Look at the TV.",
  warmUp: "Warm up",
  /** When the last step of the Dash came. */
  pace: { early: "Too fast", good: "Good", late: "Too slow" },
  left: "Left",
  right: "Right",
  spin: "Spin",
  watchStones: "Watch your stones.",
  stone: (n: number, of: number) => `Stone ${n} of ${of}`,
  getReady: "Get ready",
  flickHint: "Flick up, towards the rings.",
  addTin: "Add tin",
  jump: "Jump",
  duck: "Duck",
  goIn: (n: number) => `Go in ${seconds(n)}`,

  // TV
  go: "Go!",
  theFinal: "The final",
  event: (n: number, of: number) => `Event ${n} of ${of}`,
  headStartHead: "Head start for the Chase",
  place: (n: number) => `${n}${["th", "st", "nd", "rd"][n] ?? "th"}`,
  miss: "Miss",
  dizzy: "Dizzy",

  // Printed on the scenery
  signs: ["TIN MEDAL", "GAMES DAY"] as readonly [string, string],
  finish: "FINISH",
  tins: { cocoa: "COCOA", sardines: "SARDINES", tea: "TEA", nails: "NAILS" },
};

export type Text = typeof en;
