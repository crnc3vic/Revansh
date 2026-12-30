/**
 * What a phone shows and what it sends back.
 *
 * A layout is plain data. It goes only to the phone it was made for, so it is the right place
 * for secrets such as a hand of cards or a hidden role.
 */
export type Layout =
  | WaitLayout
  | PadLayout
  | ChoicesLayout
  | FlickLayout
  | TextLayout
  | SliderLayout
  | DrawLayout
  | HandLayout
  | BoardLayout;

/** Nothing to do right now. Say why, and give the player something to look at. */
export interface WaitLayout {
  kind: "wait";
  title: string;
  text?: string;
}

/**
 * Thumb stick on the left, up to two buttons on the right. Labels, `aOff`, `bOff` and the note may change at any
 * moment without lifting a thumb. Another stick, or a button that comes or goes, builds a new pad.
 */
export interface PadLayout {
  kind: "pad";
  stick: "xy" | "x" | "none";
  /** What the button does right now, such as "Throw" with full hands and "Dash" with empty ones. */
  a?: string;
  b?: string;
  /** The button does nothing now. It looks dim, but a press still arrives, because the match may have moved on. */
  aOff?: boolean;
  bOff?: boolean;
  /** One short line, such as the item the player holds. */
  note?: string;
  /** Stands above the thumbs, for something that only this player may see, such as a piece of a map. It may change. */
  picture?: Picture;
}

export interface ChoicesLayout {
  kind: "choices";
  /** Change this for every new question, so that the phone forgets the last answer. */
  id: string;
  title?: string;
  /** What the screen is about, such as a secret word or a prompt. It stands large under the title. */
  word?: string;
  options: (string | ChoiceOption)[];
  /** Locks the buttons and highlights this one. */
  picked?: number;
  /** `row` puts up to three short options beside each other, for a choice between left and right. */
  look?: "list" | "grid" | "row";
}

export interface ChoiceOption {
  text: string;
  /** Smaller, under the text. */
  detail?: string;
  /** Shows the colour and shape of this seat, when the option is a player. */
  seat?: number;
}

/** One flick on the glass. Used for throwing, putting and shooting. */
export interface FlickLayout {
  kind: "flick";
  id: string;
  title: string;
  hint?: string;
}

export interface TextLayout {
  kind: "text";
  id: string;
  /** Leave it out when the word says it all. */
  title?: string;
  /** What the screen is about, such as a secret word or a prompt. It stands large under the title. */
  word?: string;
  placeholder?: string;
  maxLength: number;
  /** Also sends what is typed so far, marked `draft`. Use the last one when the clock ends. */
  drafts?: boolean;
  /** One extra button, such as a ready-made answer. It arrives as a `card` action with the card "". */
  button?: string;
  /** Words to look at while typing, such as the ones that a clue is for. They cannot be tapped. */
  cards?: HandCard[];
  /** A line between two opposites with a mark on it, from 0 to 100, that only this player may see. */
  scale?: { low: string; high: string; at: number };
  /** Stands above the field, for a drawing that only this player may see. */
  picture?: Picture;
  /**
   * Asks for a whole number from 0 on: a keyboard of digits, and `maxLength` counts digits. The action's value
   * holds digits only, whatever the language. `year` shows them without marks between the thousands.
   */
  number?: { unit?: string; year?: true };
}

/** A drawing on its way to a phone. */
export interface Picture {
  /** Made by `packDrawing`. */
  ink: string;
  /** The colours that the numbers in `Drawing.colors` mean. */
  colors: readonly string[];
}

/** A line from 0 to 100. The value arrives as `slide` actions while the finger moves, so there is nothing to send. */
export interface SliderLayout {
  kind: "slider";
  id: string;
  title: string;
  /** What the screen is about, such as a secret word or a prompt. It stands large under the title. */
  word?: string;
  /** Where the knob stands. Change it when somebody else moves a shared one: it follows unless a finger is on it. */
  value: number;
  /** Behind the value, such as "%". */
  unit?: string;
  /** Names of the two ends. Without them the ends say 0 and 100. */
  low?: string;
  high?: string;
  /** Leaves out the number, when only the place matters. */
  bare?: true;
  /** The knob no longer moves. */
  locked?: boolean;
  /** One button below, such as "Lock". It arrives as a `card` action with the card "". */
  button?: string;
}

/**
 * A hand of cards. Unlike `choices` it stays open: the player may play any card at any moment. The phone
 * shows a card as played only once it has left the layout, so the game decides what counts.
 */
export interface HandLayout {
  kind: "hand";
  /** Change this for every deal. */
  id: string;
  title?: string;
  /** What the screen is about, such as a secret word or a prompt. It stands large under the title. */
  word?: string;
  cards: HandCard[];
  /** One extra button under the hand, such as "Draw". */
  button?: string;
  /** "words" is for up to 25 cards with a word on each. The colour then fills the card. */
  look?: "words";
}

export interface HandCard {
  /** Tells two equal cards apart. */
  key: string;
  /** Large, at most a few characters, or one word in the look for words. */
  face: string;
  /** Instead of the face: an SVG path in a square of 24. For a picture that is also on the TV. */
  icon?: string;
  /** Small, under the face. Say in words or a symbol what the colour means. */
  text?: string;
  color?: string;
  /** Cannot be played now. A tap still arrives, because the table may have changed meanwhile. */
  off?: boolean;
  /** Stands out, as the one that this player chose. */
  on?: boolean;
}

/**
 * A piece of a map made of hexagons. Like `hand` it stays open, and every tap arrives as a `card` action with
 * the key of what was tapped. For plans that rivals must not see. Send only the hexagons that matter now,
 * because they grow until they fill the phone: seven side by side are still easy to hit.
 */
export interface BoardLayout {
  kind: "board";
  /** Change this when old taps no longer count. */
  id: string;
  title?: string;
  /** One line that stays, such as a secret. */
  note?: string;
  /** A row above the map, such as the pieces that a player can give orders to. */
  tabs?: BoardTab[];
  cells: BoardCell[];
  /** One extra button under the map, such as "Ready". */
  button?: string;
}

export interface BoardTab {
  key: string;
  /** An SVG path in a box of 24 by 24. */
  icon?: string;
  text?: string;
  /** `on` is the chosen one, `can` can be tapped, and `goal` is where an order leads, or a tab that has one. */
  mark?: "on" | "can" | "goal";
}

export interface BoardCell extends BoardTab {
  /** Centre, in widths of a hexagon. Its points are at the top and bottom, so rows are 0.866 apart. y goes down. */
  x: number;
  y: number;
  color?: string;
  /** Draws the icon on this seat's colour, with its shape beside it. */
  seat?: number;
}

export interface DrawLayout {
  kind: "draw";
  /** The phone keeps the drawing while this stays the same, also when the title changes. */
  id: string;
  title: string;
  /** What the screen is about, such as a secret word or a prompt. It stands large under the title. */
  word?: string;
  /** Hides "Start again", when the drawing on the TV can no longer be wiped. */
  keep?: true;
  /** Colours to choose from, at most eight. Without them the ink is dark. */
  colors?: readonly string[];
  /** The only colour of `colors` that this player has. */
  pen?: number;
  /** Colour of the page. */
  paper?: string;
  /** What others have drawn on this page, made by `packDrawing`. It uses `colors` too. */
  under?: string;
  /** Only one line. When the finger leaves the glass, the phone sends a `card` action with the card "". */
  once?: true;
  /** One extra button, such as "Done". It arrives as a `card` action with the card "". */
  button?: string;
}

/** A one-off message from a phone, as opposed to a held stick or button. */
export type Action =
  | { type: "choice"; id: string; value: number }
  | {
      type: "flick";
      id: string;
      /** Direction in radians. 0 is straight ahead, positive is to the right. */
      angle: number;
      /** Finger speed at release, 0 to 10. 1 is 660 CSS pixels a second, on every phone and whichever way it is held. */
      speed: number;
      /** Sideways bend of the path, -1 to 1. */
      curve: number;
    }
  | { type: "text"; id: string; value: string; draft?: true }
  /** A whole number from 0 to 100. */
  | { type: "slide"; id: string; value: number }
  /** A card from the hand or a cell or tab of a board. `card` is its key, or "" for the extra button of any layout. */
  | { type: "card"; id: string; card: string }
  /** Points as x, y pairs from 0 to 1. An empty list means "clear the page". `color` counts from 0 in `colors`. */
  | { type: "stroke"; id: string; points: number[]; color?: number };

/** One seat's input for one simulation step. */
export interface Input {
  /** -1 left to 1 right. */
  x: number;
  /** -1 down to 1 up. */
  y: number;
  a: boolean;
  b: boolean;
  /** True only in the step in which the press arrived. */
  pressedA: boolean;
  pressedB: boolean;
  actions: readonly Action[];
}

export const NO_INPUT: Input = Object.freeze({
  x: 0,
  y: 0,
  a: false,
  b: false,
  pressedA: false,
  pressedB: false,
  actions: [],
});

export const input = (part: Partial<Input>): Input => ({ ...NO_INPUT, ...part });
