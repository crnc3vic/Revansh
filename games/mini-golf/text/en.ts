export const en = {
  title: "Short Game",
  tagline: "Eight balls, one cup, and nobody waits for a turn.",
  how: {
    goal: "Get your ball into the cup early, and with few putts.",
    play: "Flick up. Your ball follows your arrow on the TV, and a faster flick goes further.",
    tip: "Nobody waits for a turn. Knock rivals' balls out of your way!",
  },
  awards: {
    holeInOne: "Hole in one",
    firstIn: "First in",
    crownRobber: "Crown robber",
    goldDigger: "Gold digger",
    teaBather: "Tea bather",
    bumperBall: "Bumper ball",
    steadyHand: "Steady hand",
    busyPutter: "Busy putter",
    goodSport: "Good sport",
  },
  holes: {
    buttonhole: { name: "Buttonhole", tip: "Buttons kick back" },
    dogEar: { name: "Dog Ear", tip: "Bank off the folded corner" },
    rulerOfAll: { name: "Ruler of All", tip: "Time the turning ruler" },
    teaBreak: { name: "Tea Break", tip: "Tea sends you back" },
    zipLine: { name: "Zip Line", tip: "Zips do the running" },
    deepPockets: { name: "Deep Pockets", tip: "The pocket is a shortcut" },
    theCrease: { name: "The Crease", tip: "Aim above the slope" },
    spoolParty: { name: "Spool Party", tip: "Slip past the spools" },
    theLastStitch: { name: "The Last Stitch", tip: "Double points" },
    playoff: { name: "Play-off", tip: "First ball in wins" },
  },

  // Phone
  watching: "Watching",
  points: (n: number) => (n === 1 ? "1 point" : `${n} points`),
  nextHole: "Next hole coming up.",
  thatWasAll: "That was the last hole.",
  playoff: "Play-off!",
  playoffRule: "First ball in wins the match.",
  youWin: "You win!",
  soClose: "So close!",
  /** For the first, second and third ball in. */
  places: ["First in!", "Second in!", "Third in!"],
  in: "In!",
  gained: (n: number) => `+${n} on this hole`,
  holeOver: "Hole over",
  stayedOut: "Your ball stayed out.",
  timeUp: "Time!",
  mayDrop: "Rolling balls may still drop.",
  flick: "Flick to putt",
  upIsArrow: "Up is your arrow's way.",

  // TV
  hole: (n: number, of: number) => `Hole ${n} of ${of}`,
  holeDouble: (n: number, of: number) => `Hole ${n} of ${of}, double points`,
  tied: "Tied at the top",
  fewestPutts: "Fewest putts",
  go: "Putt!",
  secondsLeft: (n: number) => `${n} seconds!`,
  time: "Time!",
  holeInOne: "Hole in one!",
};

export type Text = typeof en;
