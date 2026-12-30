/** Everything that people read in this game. The other languages have the same shape. */
export const en = {
  title: "Torn Map",
  tagline: "Your phone knows the way. Just not yours.",
  how: {
    goal: "Together: everybody finds their own key and gets out before the clock runs out.",
    play: "Walk with the stick. Your phone has a piece of the map: guide whoever walks there.",
    tip: "Colour and shape on the floor show who has the map there. Ask that person!",
  },
  awards: {
    guide: "Busiest piece of map",
    bumps: "Knows every wall",
    falls: "Hole inspector",
    firstKey: "First key",
    firstOut: "First out of the door",
    walk: "The scenic route",
    careful: "Not one bump",
    goodCompany: "Good company",
  },
  outcomes: {
    out: "Everybody is out!",
    lost: "Lost in the maze",
    lostDeep: "Lost in the deep",
  },

  watching: "Watching",
  watchTv: "Watch the TV",

  /** On the phone, above the piece of map. */
  look: "Your piece of the map. Guide whoever walks here!",
  lookAll: "You have the whole map. Find your key on it!",
  lookNone: "You have no map. Ask the others for the way!",
  find: "Find your key. Ask who has it on their map!",
  findAlone: "Find your key. It has your colour and shape.",
  bring: "You have your key. Now go to the door!",
  fallen: "A hole! You are climbing out",
  waiting: (n: number) => (n === 1 ? "1 key is still missing. Guide!" : `${n} keys are still missing. Guide!`),
  waitingAlone: (n: number) =>
    n === 1 ? "1 key is still missing. Wait here" : `${n} keys are still missing. Wait here`,
  goOut: "The door is open. Go through!",
  through: "You are out! Guide the others",
  next: "All out! The next maze is larger",

  /** On the TV. */
  maze: (n: number, of: number) => `Maze ${n}/${of}`,
  mapOf: (name: string) => `Map: ${name}`,
  start: "Your phones hold the map",
  startSub: "Colour and shape show who has which piece",
  go: "Find your keys!",
  goSub: "Shout to each other",
  open: "The door is open!",
  clear: "Everybody is through!",
  clearSub: "The next maze is larger",
  won: "Everybody is out!",
  lost: "Time is up!",
  hurry: "30 seconds left!",
};

export type Text = typeof en;
