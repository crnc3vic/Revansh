import { type ChoiceOption, colorName, type HandCard, inLang, type Lang, type Layout } from "@gamerr/kit";
import {
  activeSeat,
  CARDS,
  canAccuse,
  canSabotage,
  categoryNow,
  duelId,
  duelOpen,
  letterId,
  letters,
  listId,
  mainId,
  type Player,
  playerAt,
  type Refusal,
  ruleId,
  type State,
  setupId,
  suspects,
  trapOf,
  victim,
  whoId,
  wordId,
  wordsNow,
} from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";
import { breaks, type Rule, type RuleId, rulesFor } from "./sim/traps.ts";
import type { WordLang } from "./sim/words.ts";
import { type Text, texts } from "./text/index.ts";

/** Each kind of rule has its own paper, so that a player finds a rule among 24. */
const PAPER: Record<Rule["group"], string> = {
  letter: "#f6e7c4",
  start: "#cfe6f2",
  end: "#d9ecc6",
  length: "#f7d3c2",
  double: "#e6d8f3",
  vowels: "#fbe08e",
};
const INK = {
  accuse: "#c8372d",
  list: "#33415c",
  card: "#7a4fc0",
  clean: "#1d8a56",
  trapped: "#c8372d",
  object: "#33415c",
};
/** Pictures in a square of 24. */
const ICONS = {
  accuse: "M2 9h11V5.500a2 2 0 0 1 4 0V9h3a2 2 0 0 1 2 2v5a4 4 0 0 1-4 4h-6a4 4 0 0 1-3.500-2H8v-4H2Z",
  list: "M4 3h16v18H4ZM7 7v2h10V7ZM7 11v2h10v-2ZM7 15v2h6v-2Z",
  rush: "M6 2h12v3l-4.500 7 4.500 7v3H6v-3l4.500-7L6 5ZM9 5l3 4.600L15 5Z",
  jinx: "M12 4C6.500 4 2.500 8.500 1 12c1.500 3.500 5.500 8 11 8s9.500-4.500 11-8c-1.500-3.500-5.500-8-11-8Zm0 3.500a4.500 4.500 0 1 1 0 9 4.500 4.500 0 0 1 0-9Z",
  blackout: "M15 2A10 10 0 1 0 22 15.500 8.500 8.500 0 0 1 15 2Z",
  clean: "M3 12.500 6 9.500l4 4L18.500 5l3 3L10 19.500Z",
  trapped: "M5 2.500 12 9.500l7-7L21.500 5l-7 7 7 7-2.500 2.500-7-7-7 7L2.500 19l7-7-7-7Z",
  object:
    "M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22Zm0 3.200a7.800 7.800 0 0 1 4.700 1.600L5.800 16.700A7.800 7.800 0 0 1 12 4.200Zm0 15.600a7.800 7.800 0 0 1-4.700-1.600L18.200 7.300A7.800 7.800 0 0 1 12 19.800Z",
};

const wait = (title: string, text?: string): Layout => ({ kind: "wait", title, ...(text ? { text } : {}) });

export function controls(state: Readonly<State>, seat: number, lang: Lang): Layout {
  const text = texts.in(lang);
  const me = playerAt(state, seat);
  if (!me) return wait(text.lookAtTv);
  const trap = trapOf(state, seat);
  switch (state.phase) {
    case "setup":
    case "again":
      if (state.choosing.includes(seat)) return choose(state, me, lang);
      return wait(trap ? text.yourTrap(text.rules[trap.rule]) : text.lookAtTv, text.others);
    case "ready":
    case "turn":
    case "bet":
    case "verdict":
      if (me.sheet) return sheet(state, me, lang);
      return state.phase === "turn" && seat === activeSeat(state) ? write(state, me, text) : usual(state, me, lang);
    case "reveal":
    case "scores": {
      const points = text.points(me.score);
      return wait(points, trap && `${text.yourTrapCaught(trap.caught.length)} · +${trap.points}`);
    }
    case "duel":
      return race(state, seat, text);
    case "duelEnd":
    case "over":
      if (state.duel.winner === null) return wait(text.points(me.score));
      if (state.duel.winner === seat) return wait(text.youWereFirst);
      return wait(text.wasFirst(nameOf(state, state.duel.winner, lang)));
  }
}

function choose(state: Readonly<State>, me: Readonly<Player>, lang: Lang): Layout {
  const text = texts.in(lang);
  return {
    kind: "choices",
    id: setupId(state),
    title: state.phase === "again" ? text.pickAgain : text.pickTrap,
    word: inLang(categoryNow(state), lang),
    options: me.offers.map((rule): ChoiceOption => {
      const caught = examples(rule, wordsNow(state), state.lang);
      return { text: text.rules[rule], ...(caught ? { detail: text.catches(caught) } : {}) };
    }),
  };
}

/** Two words of the category that this trap would catch. */
function examples(rule: RuleId, words: readonly string[], lang: WordLang): string {
  const found: string[] = [];
  for (const word of words) if (breaks(rule, word, null, lang) && found.push(word) === 2) break;
  return found.join(", ");
}

/** The own trap, small, because everybody around could look at the phone. */
function reminder(state: Readonly<State>, seat: number, text: Text): string {
  const trap = trapOf(state, seat);
  if (!trap) return "";
  return trap.cracked ? text.crackedTrap(text.rules[trap.rule]) : text.yourTrap(text.rules[trap.rule]);
}

const refusal = (state: Readonly<State>, text: Text, why: Refusal): string =>
  why === "letters" || why === "unknown" ? text.refused[why][state.lang] : text.refused[why];

function write(state: Readonly<State>, me: Readonly<Player>, text: Text): Layout {
  const { sabotage, refused } = state;
  const special =
    sabotage?.card === "jinx"
      ? text.jinxed((sabotage.letter as string).toUpperCase())
      : sabotage?.card === "rush"
        ? text.rushed
        : text.yourTurn;
  return {
    kind: "text",
    id: wordId(state),
    title: refused ? refusal(state, text, refused) : special,
    placeholder: text.oneWord[state.lang],
    maxLength: RULES.maxLetters,
    drafts: true,
    button: text.ruleList,
    cards: [{ key: "trap", face: reminder(state, me.seat, text), color: "#f6e7c4" }],
  };
}

/** Three cards for what this moment asks for, then two that stay. All keep their places, so no thumb has to search. */
function usual(state: Readonly<State>, me: Readonly<Player>, lang: Lang): Layout {
  const text = texts.in(lang);
  const betting = state.phase === "bet" && me.seat !== activeSeat(state);
  const mine = canSabotage(state, me);
  const cards: HandCard[] =
    betting || !state.sabotageOn
      ? (["clean", "trapped", "object"] as const).map((key) => ({
          key,
          face: "",
          icon: ICONS[key],
          text: text[key],
          color: INK[key],
          off: !betting,
          on: betting && (key === "object" ? me.objects : me.bet === key),
        }))
      : CARDS.map((card) => ({
          key: card,
          face: "",
          icon: ICONS[card],
          text: text.cards[card],
          color: INK.card,
          off: !mine || !me.cards.includes(card) || (card === "jinx" && me.jinxed),
        }));
  cards.push(
    {
      key: "accuse",
      face: "",
      icon: ICONS.accuse,
      text: text.accuse(me.accusations),
      color: INK.accuse,
      off: !canAccuse(state, me),
    },
    { key: "list", face: "", icon: ICONS.list, text: text.ruleList, color: INK.list },
  );
  return {
    kind: "hand",
    id: mainId(state),
    title: reminder(state, me.seat, text),
    word: headline(state, me, lang),
    cards,
  };
}

function headline(state: Readonly<State>, me: Readonly<Player>, lang: Lang): string {
  const text = texts.in(lang);
  const active = activeSeat(state);
  if (state.phase === "verdict") {
    if (state.ending === "void" || state.ending === "timeout") return text.stamps[state.ending as "void"];
    const won = me.won > 0 ? ` +${me.won}` : "";
    if (active === me.seat) return `${state.ending === "clean" ? text.clean : text.trapped}${won}`;
    return `${me.bet === null ? text.noBet : me.bet === state.ending ? text.right : text.badBet}${won}`;
  }
  if (state.phase === "bet") return active === me.seat ? text.theyBet : (state.word as string);
  if (me.jinxed) return text.wrongLetter;
  if (active !== null) return text.types(nameOf(state, active, lang));
  const first = state.order[0] as number;
  return first === me.seat ? text.yourTurn : text.next(nameOf(state, first, lang));
}

function sheet(state: Readonly<State>, me: Readonly<Player>, lang: Lang): Layout {
  const text = texts.in(lang);
  const open = me.sheet;
  const back = state.phase === "bet" && me.seat !== activeSeat(state) && !me.bet ? text.backToBet : text.back;
  const own = trapOf(state, me.seat)?.rule;
  switch (open?.screen) {
    case "who":
      return {
        kind: "choices",
        id: whoId(state, me),
        title: text.who,
        options: [...suspects(state, me).map((seat) => ({ text: nameOf(state, seat, lang), seat })), { text: back }],
      };
    case "letter": {
      const target = victim(state);
      return {
        kind: "hand",
        id: letterId(state),
        title: target === null ? "" : text.jinxTitle(nameOf(state, target, lang)),
        cards: letters(state).map((letter) => ({ key: letter, face: letter.toUpperCase(), color: PAPER.letter })),
        button: back,
        look: "words",
      };
    }
    case "rule": {
      const name = nameOf(state, open.target, lang);
      const missed = me.misses.filter((m) => m.owner === open.target).map((m) => m.rule);
      return {
        kind: "hand",
        id: ruleId(state, open.target),
        title: text.whichRule(name),
        cards: ruleCards(state, text, [...out(state, me), ...missed], open.rule),
        button: open.rule ? text.submit(name) : back,
        look: "words",
      };
    }
    default:
      return {
        kind: "hand",
        id: listId(state),
        title: text.crossOut,
        cards: ruleCards(state, text, out(state, me), own ?? null),
        button: back,
        look: "words",
      };
  }
}

/** Rules that this player has crossed out, and those that everybody has seen. */
const out = (state: Readonly<State>, me: Readonly<Player>): RuleId[] => [
  ...me.crossed,
  ...state.traps.filter((t) => t.cracked).map((t) => t.rule),
];

const ruleCards = (state: Readonly<State>, text: Text, crossed: readonly RuleId[], on: RuleId | null): HandCard[] =>
  rulesFor(state.lang).map(({ id, group }) => {
    const off = crossed.includes(id);
    return { key: id, face: text.rules[id], color: off ? "#bdb7aa" : PAPER[group], off, on: id === on };
  });

function race(state: Readonly<State>, seat: number, text: Text): Layout {
  const mine = state.duelTries.find((d) => d.seat === seat);
  if (!mine) return wait(text.tie, text.theyRace);
  if (!duelOpen(state)) return wait(text.tie, text.getReady[state.lang]);
  return {
    kind: "text",
    id: duelId(state, seat),
    title: mine.why ? refusal(state, text, mine.why) : text.raceNow[state.lang],
    placeholder: text.oneWord[state.lang],
    maxLength: RULES.maxLetters,
    cards: state.duel.rules.map((rule) => ({ key: rule, face: text.rules[rule], color: PAPER.letter })),
  };
}

/** Two players can have the same name. */
export function nameOf(state: Readonly<State>, seat: number, lang: Lang): string {
  const name = playerAt(state, seat)?.name ?? "";
  const twice = state.players.filter((p) => p.name === name).length > 1;
  return twice ? `${name} (${colorName(seat, lang)})` : name;
}
