export const en = {
  // Phone: joining
  roomCode: "Room code",
  codeHint: "CODE",
  codeOnTv: "Code on the TV",
  /** Over the field for the code, for somebody who came without one. */
  openFirst: (address: string) => `First open ${address} on a TV or a computer. It shows the code.`,
  yourName: "Your name",
  join: "Join",
  joining: "Joining…",
  /** For iPhones: how to play without the bars of the browser. The names are those on an iPhone in this language. */
  hideBars: "Play on the full screen",
  hideBarsSteps: [
    "Tap Share, the square with an arrow. In Safari it can be behind the ••• button.",
    "Tap Add to Home Screen, then Add.",
    "Open Revansh from your home screen and type the code on the TV.",
  ],
  /** Suggested to a new player. At most 12 characters each. */
  names: [
    "Comet",
    "Badger",
    "Noodle",
    "Sparky",
    "Olive",
    "Bandit",
    "Peanut",
    "Falcon",
    "Muffin",
    "Tiger",
    "Pepper",
    "Moose",
  ],
  status: {
    reconnecting: "Reconnecting…",
    tvAway: "The TV is away. Waiting for it…",
    tvSilent: "The TV does not answer properly. Close Revansh on the TV and open it again.",
    full: "The room is full. You join when a seat opens.",
  },
  problems: {
    "no-room": "No room has that code. Check the TV.",
    "slow-down": "Too many tries. Wait a minute.",
    removed: "The host removed you from this room.",
  },

  // Phone: menus
  menu: "Menu",
  paused: "Paused",
  keepPlaying: "Keep playing",
  otherGame: "Pick another game",
  leave: "Leave the room",
  hasMenuOpen: (name: string) => `${name} has the menu open`,
  /** Turns the pictures on the phone into the three lines, and back. */
  readRules: "Read the rules",
  seePictures: "Show the pictures",
  /** Before the lines that explain a game. */
  howTo: { goal: "Goal", play: "Play", tip: "Tip" },
  /** Under the stick in the picture of the controls. */
  stick: { x: "Steer", xy: "Move" },
  ready: "Ready",
  waitingForOthers: "Waiting for the others",
  yourTeam: "Your team:",
  moveByTap: "Tap a name to move it",
  twoEach: "Each team needs two players",
  place: (n: number): string => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`,
  rematch: "Revansh!",
  /** On the button that goes back to the list of games, and as a line for everybody else. */
  nextPick: (name: string) => `Next to pick: ${name}`,
  yourPick: "Your turn: pick a game",
  skipTurn: "Skip this turn",
  whoPicks: "Who picks",
  takeTurns: "Take turns",
  onlyHost: "Only the host",
  settings: "Settings",
  pickGame: "Pick a game",
  tapWish: (name: string) => `Tap what you want to play. ${name} picks.`,
  wanted: "Wanted",
  kinds: {
    all: "All",
    action: "Action",
    talk: "Draw & talk",
    quiz: "Quiz",
    aim: "Aim",
    coop: "Together",
    table: "Tactics",
  },
  /** Above the few games that the list offers first. */
  tips: "Good picks",
  allGames: "All games",
  surprise: "Surprise me",
  played: "played",
  changeRules: "Change the rules",
  wantAgain: "For a rematch:",
  done: "Done",
  match: "Match",
  oneRound: "One round",
  full: "Full",
  bots: "Bots",
  botSkill: { off: "Off", easy: "Easy", normal: "Fair", hard: "Hard" },
  sound: "Sound",
  on: "On",
  off: "Off",
  rudeWords: "Rude words",
  block: "Block",
  allow: "Allow",
  phoneLanguage: "My phone",
  tvLanguage: "TV",
  language: "Language",
  removePlayer: "Remove a player",
  remove: "Remove",
  gameFacts: (players: string, minutes: number) => `${players} players, ${minutes} min`,
  votes: (n: number) => `${n} ${n === 1 ? "vote" : "votes"}`,
  ratings: "Ratings of the games",
  aboutRatings: "0 to 100, the weakest first. A guess until people vote.",
  howFun: (game: string) => `How much fun is ${game}?`,
  boring: "Boring",
  great: "Again!",
  onlyIn: (language: string) => `in ${language}`,
  start: "Start",
  /** On a button with the player's shape. The figure on the TV jumps. */
  jump: "Jump!",
  youAre: (color: string) => `You are ${color}`,
  next: (game: string, name: string) => `${name} starts: ${game}`,

  // Phone: controls
  send: "Send",
  /** Says only that it left the phone. The game decides whether it counts. */
  sent: (value: string) => `Sent: ${value}`,
  undo: "Undo",
  startAgain: "Start again",
  reallyStartAgain: "Wipe it all?",
  flickMore: "Longer, and upwards!",

  // What the TV tells a phone
  youAreIn: "You are in!",
  fromNextMatch: "You play from the next match.",
  youAreAudience: "You are in the audience",
  youVote: "You vote in this one.",
  whenSeatOpens: "You play as soon as a seat opens.",
  youWin: "You win!",
  yourTeamWins: (team: string) => `You win, ${team}!`,
  wins: (name: string) => `${name} wins`,
  teamWins: (team: string) => `${team} win!`,
  tooMany: (game: string, max: number) => `${game} is for up to ${max} players`,
  needsPeople: (n: number) => `Needs ${n} people with a phone`,
  tooFew: (min: number) => `Needs ${min} players, or turn bots on`,

  // How it works, for somebody who has just arrived
  tour: {
    title: "Your phone is the controller",
    steps: [
      "Scan the code with the camera of your phone.",
      "Pick a game on the phone.",
      "Play here, on the big screen.",
    ],
    allGames: "See all games",
    /** On a device with a touch screen, such as a tablet. */
    beController: "Use this device as a controller",
  },

  // The page that shows all games
  games: {
    title: "The games of Revansh",
    about: (n: number) =>
      `${n} party games for one big screen. Your phones are the controllers. Free, no account, nothing to install.`,
    steps: (address: string) => [
      `Open ${address} on a TV or a computer.`,
      "Scan the code there with your phone.",
      "Pick a game on the phone, and play on the big screen.",
    ],
    film: "All games in one minute",
    join: "I have a code",
    bigScreen: "Start on this screen",
  },

  // The Android TV app
  app: {
    update: (address: string) => `A new version of this app is ready: ${address}`,
    link: "Get the app for Android TV",
    title: "Revansh for Android TV",
    about: "For TVs and boxes with Android TV or Google TV.",
    download: "Download the app",
    version: (version: string) => `Version ${version}`,
    onTv: "Put it on your TV",
    steps: [
      "On the TV, open the Play Store and install the free app Downloader by AFTVnews.",
      "Open Downloader and type this address:",
      "If the TV asks, allow Downloader to install apps. Then choose Install.",
    ],
    stuck:
      "Does Downloader stay on “Connecting”? Update it in the Play Store, and check every letter of the address. Or download the file on your phone and send it to the TV with the free app Send files to TV.",
    again: "To update, do the same again.",
    others: "Other TVs, such as Samsung and LG, need no app. Open this address in the browser of the TV:",
    phones: "Phones need no app either. They scan the code on the TV.",
  },

  // The page about a server at home. `link` is on the TV.
  host: {
    link: "Want to play on your home server?",
    title: "Play on your home server",
    about: "Run Revansh on a computer of your own. It is free, answers faster, and works without internet.",
    onPhone: "Read this on your phone or computer",
    need: "What you need",
    needs: [
      "A computer that is on while you play: Mac, Windows or Linux.",
      "The same home network for the computer, the TV and the phones.",
    ],
    setUp: "Set it up",
    docker: "Install Docker, a free program that runs Revansh:",
    start: "Start Revansh with one command.",
    open: "Open the address of that computer in the browser of the TV, such as:",
    app: "The Revansh app for Android TV finds the server by itself.",
    github: "The steps on GitHub",
  },

  // A TV that shows the room of another one, such as in the home of friends
  others: {
    link: "Join the room of another TV",
    title: "Two homes, one game",
    own: "Open a room of my own",
    follows: "Same room as another TV",
    count: (n: number) => `Other TVs: ${n}`,
    trouble: {
      code: "Type the code that the other TV shows.",
      "no-room": "No room has that code. Check the other TV.",
      "slow-down": "Too many tries. Wait a minute.",
      removed: "The host removed somebody from this home.",
      full: "Enough other TVs show this room already.",
      "tv-away": "The other TV is away. Waiting for it…",
      "next-game": "This TV is back with the next game.",
    },
  },

  // TV
  soundHint: "Press OK on the remote for sound",
  scan: "Scan to play",
  orOpen: (address: string) => `or open ${address}`,
  unreachable: (port: string) =>
    `Phones can't open "localhost". Open this page with the address of this computer, such as http://192.168.1.20:${port}`,
  homeServer: "Home server",
  publicServer: "Public server",
  toPublicServer: "Go to the public server",
  joinCode: (link: string) => `Code to join: ${link}`,
  playerRange: (min: number, max: number) => `${min} to ${max} players`,
  roundCount: "1 round",
  minutes: (n: number) => `${n} min`,
  botsFillIn: "bots fill in",
  noBots: "no bots",
  connecting: "Connecting…",
  picks: (name: string) => `${name} picks the game and starts`,
  audience: (n: number) => `Audience: ${n}`,
  slowWifi: "slow Wi-Fi",
  points: (n: number) => `${n} pts`,
  tapReady: "Tap ready on your phone",
  waitingFor: (names: string) => `Waiting for ${names}`,
  winner: "Winner",
  bestPlayer: (headline: string) => `${headline} Best player:`,
  stars: (n: number) => `${n} of 3 stars`,
  canRematch: (name: string) => `${name} can start a rematch`,
  gameStopped: "That game stopped working. Pick another one.",
  /** Names of bots. At most 12 characters each. */
  botNames: ["Biscuit", "Turbo", "Pickles", "Domino", "Waffle", "Rocket", "Mango", "Ziggy"],
};

export type Text = typeof en;
