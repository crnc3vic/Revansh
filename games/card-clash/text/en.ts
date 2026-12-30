export const en = {
  title: "Second Hand",
  tagline: "Get rid of your cards. The last one has to survive.",
  how: {
    goal: "Get rid of your cards first. Your last card must stay on the clock.",
    play: "Tap a bright card. The clock plays it when it next strikes.",
    tip: "Same number as the card just played? Tap yours to send that card back.",
  },
  awards: {
    lastCardHero: "Last card hero",
    loudestKnocker: "Loudest knocker",
    knockedAbout: "Knocked about",
    busiestHands: "Busiest hands",
    cardCollector: "Card collector",
    goodSport: "Good sport",
  },
  cuckoo: "Cuckoo",

  // Phone
  playoff: "Play-off",
  watchPlayoff: "Watch the TV: one of them wins.",
  yourLastCard: "Your last card!",
  holdYourBreath: "It has to stand. Hold your breath.",
  upNext: "Up next",
  waits: "Chosen. Waits",
  later: "Later",
  anyHour: "Fits any",
  yourCards: "Tap a bright card",
  tooManyTaps: "Too many taps! Wait",
  knockItDown: "Knock it down!",
  nobodyHas: (hour: number) => `Nobody has a ${hour}?`,
  lookAtTv: "Look at the TV.",
  lastCardStood: "Your last card stood!",
  cardsLeft: (n: number) => (n === 1 ? "1 card left" : `${n} cards left`),

  // Phone and TV
  play: (from: number, to: number) => `Play ${from} to ${to}`,

  // TV. The sign at the top holds about 28 characters before it shrinks.
  tie: "Tie! One short deal decides",
  lastDeal: "Last deal: double points",
  deal: (n: number, of: number) => `Deal ${n} of ${of}`,
  getRid: "Get rid of your cards",
  /** Without a name when several last cards lie on the clock. */
  stop: (hour: number, name: string | undefined) => `Got a ${hour}? Stop ${name ?? "them"}!`,
  timeFewerWin: "Time! Fewer cards win",
  timeFewerMore: "Time! Fewer cards, more points",
  twoStood: "Two last cards stood!",
  outOfCards: (name: string) => `${name} is out of cards!`,
};

export type Text = typeof en;
