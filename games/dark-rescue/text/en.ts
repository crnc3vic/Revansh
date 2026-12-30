export const en = {
  title: "Goat Down",
  tagline: "One dark mine, one stubborn goat, no volunteers.",
  how: {
    goal: "Together: find the goat, free her and bring her to the lift.",
    play: "Walk with the stick. Take a thing, and the other button uses it.",
    tip: "The goat walks only where there is light. But badgers see you better in it.",
  },
  awards: {
    helper: "Everyone's rescuer",
    doorstop: "Finest doorstop",
    goatFriend: "Friend of goats",
    lampBearer: "Keeper of the light",
    badgerSnack: "Badgers' favourite",
    pathfinder: "Pathfinder",
    loudBoots: "Loudest boots",
    whistler: "Never stops whistling",
    goodCompany: "Good company",
  },
  outcomes: {
    allOut: "Everybody got out!",
    someLeft: "The goat got out!",
    lost: "The goat stays down",
  },
  mines: {
    frontHall: "Front Hall",
    cartShed: "Cart Shed",
    saltStore: "Salt Store",
    steamWorks: "Steam Works",
    deepChoir: "Deep Choir",
    oldCrossing: "Old Crossing",
  },

  // Phone
  watching: "Watching",
  /** What the first button does with each thing in hand. At most 10 characters. */
  use: { none: "Whistle", lamp: "Light", bell: "Throw", rope: "Pull", horn: "Listen" },
  take: "Take",
  drop: "Put down",
  /** What to do with empty hands: while the goat is tied, and after. */
  find: "Find the goat and wait beside her",
  bring: "Whistle: the goat comes to you",
  hands: {
    lamp: "Lamp: light on or off",
    bell: "Bell: noise far away",
    rope: "Rope: pull a friend",
    horn: "Ear trumpet: hear the goat",
  },
  hears: (goat: string, badger: string) => `Goat ${goat}  Badger ${badger}`,
  down: "Down! Crawl to a friend",
  ready: "Remember the way!",
  saved: "The goat is out!",
  lost: "Lost in the dark",
  next: "The next mine is deeper.",
  again: "One more try.",
  thatWasAll: "Back to daylight.",
  watchTv: "Eyes on the TV",

  // TV
  depth: (n: number, of: number) => (of === 1 ? "The mine" : `Mine ${n} of ${of}`),
  goal: "Find the goat and bring her to the lift",
  onlyLight: "She walks only where there is light",
  secondTry: "Last try",
  oil: "Oil",
  tips: ["Stand on a plate to open its door", "The mole is blind. Walk softly", "Moths love lamps. Whistle!"],
  dark: "Lights out!",
  freed: "Now back to the lift!",
  scared: "It's too dark for the goat!",
  bolted: "The goat ran off!",
  lowOil: "The oil is running out!",
  liftWaits: "Everyone into the lift!",
  allOut: "Everybody out!",
  leftBehind: (name: string) => `${name} takes the stairs`,
  leftBehindMany: (n: number) => `${n} take the stairs`,
  oilGone: "Out of oil",
  allDown: "Everybody is down",
};

export type Text = typeof en;
