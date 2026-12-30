import {
  type Action,
  chosen,
  createRng,
  type Emit,
  giveAwards,
  type Input,
  isRude,
  type MatchSetup,
  type Result,
  type Rng,
  rank,
  STEP,
  shuffle,
} from "@gamerr/kit";
import { OPTIONS, RULES } from "./rules.ts";
import { easyTraps, keep, offerAgain, type Pick, table } from "./solve.ts";
import { bit, breaks, broken, isRule, type RuleId, rulesFor } from "./traps.ts";
import {
  categoryOf,
  hasGoodLetters,
  isWord,
  meant,
  pickCategories,
  sameWord,
  type WordLang,
  wordLang,
} from "./words.ts";

export type Phase =
  "setup" | "again" | "ready" | "turn" | "bet" | "verdict" | "reveal" | "scores" | "duel" | "duelEnd" | "over";
export type Card = "rush" | "jinx" | "blackout";
export const CARDS: readonly Card[] = ["rush", "jinx", "blackout"];
export type Bet = "clean" | "trapped";
export type Refusal = "letters" | "unknown" | "used" | "rude" | "jinx" | "breaks";
/** What a player has open on the phone in place of the usual buttons. */
export type Sheet =
  | { screen: "list" }
  | { screen: "who" }
  | { screen: "letter" }
  | { screen: "rule"; target: number; rule: RuleId | null };

export interface Player {
  seat: number;
  name: string;
  bot: boolean;
  score: number;

  offers: RuleId[];
  sheet: Sheet | null;
  /** Rules that this player has crossed out. Only their own phone shows them. */
  crossed: RuleId[];
  /** Wrong accusations of this round. Only their own phone shows them. */
  misses: { owner: number; rule: RuleId }[];
  accusations: number;
  /** Has accused somebody in this turn. */
  accused: boolean;
  /** Sabotage cards that are left for the match. */
  cards: Card[];
  /** Chose a letter that is not allowed. No other try before the next turn. */
  jinxed: boolean;

  bet: Bet | null;
  objects: boolean;
  /** What this turn brought. Set with the verdict. */
  won: number;

  /** For the awards. */
  cracks: number;
  wrong: number;
  cleanWords: number;
  caught: number;
  hits: number;
  /** Decides what is still equal after everything else. */
  lot: number;
}

export interface Trap {
  owner: number;
  rule: RuleId;
  /** The words that it caught. */
  caught: string[];
  cracked: { by: number /** So many words were in the log. */; after: number } | null;
  /** Points that the owner gets at the reveal. */
  points: number;
}

export type Ending = "clean" | "trapped" | "void" | "timeout";

export interface Entry {
  seat: number;
  word: string;
  /** How many traps the word broke. Null when the others did not accept it. */
  count: number | null;
}

export interface Sabotage {
  seat: number;
  card: Card;
  letter: string | null;
}

export interface News {
  kind: "crack" | "wrong";
  seat: number;
  /** Only for a crack. Nobody else learns more about a wrong accusation. */
  owner: number | null;
  rule: RuleId | null;
  age: number;
}

export interface State {
  rng: Rng;
  /** Never changes, so that the mood of a bot lasts. */
  luck: number;
  filter: boolean;
  /** The language of the words: the one of the TV. The phones can show the rest in another one. */
  lang: WordLang;
  /** Every time for input counts this often. */
  slow: number;
  sabotageOn: boolean;
  /** One category for each round. */
  categories: string[];
  rounds: number;
  round: number;
  turnsEach: number;
  phase: Phase;
  /** Seconds since the phase began. */
  age: number;
  /** Seconds left. Runs a little below zero, see `RULES.grace`. */
  clock: number;
  players: Player[];

  /** From the oldest to the newest. */
  traps: Trap[];
  /** Who has to choose a trap now. */
  choosing: number[];
  /** How often traps were chosen again in this round. */
  again: number;

  /** Seats in the order of their turns in this round. */
  order: number[];
  /** Index into `order`, -1 before the first turn. */
  turn: number;
  sabotage: Sabotage | null;
  /** For the next turn. */
  planned: Sabotage | null;
  draft: string;
  /** The active player has begun to type. */
  typed: boolean;
  tries: number;
  refused: Refusal | null;
  word: string | null;
  ending: Ending | null;
  /** Traps that the word broke. */
  count: number;
  log: Entry[];
  news: News | null;

  duel: { tied: number[]; rules: RuleId[]; winner: number | null; word: string | null };
  /** How often each of the tied players was refused, and why. */
  duelTries: { seat: number; tries: number; why: Refusal | null; draft: string }[];
}

export const playerAt = (state: Readonly<State>, seat: number) => state.players.find((p) => p.seat === seat);
export const trapOf = (state: Readonly<State>, seat: number) => state.traps.find((t) => t.owner === seat);
export const categoryNow = (state: Readonly<State>) => categoryOf(state.categories[state.round] as string);
/** Words of the category in the language of this match. */
export const wordsNow = (state: Readonly<State>): readonly string[] => categoryNow(state).words[state.lang];
/** Whether the word was played in this round. */
export const isUsed = (state: Readonly<State>, word: string): boolean =>
  state.log.some((e) => sameWord(e.word, word, state.lang));
export const activeSeat = (state: Readonly<State>): number | null =>
  ["turn", "bet", "verdict"].includes(state.phase) ? (state.order[state.turn] as number) : null;
export const isDouble = (state: Readonly<State>) => state.rounds > 1 && state.round + 1 === state.rounds;
export const worth = (state: Readonly<State>, points: number) => points * (isDouble(state) ? 2 : 1);

/** The word before this one, for the trap that looks at it. */
const wordBefore = (state: Readonly<State>, at = state.log.length): string | null => state.log[at - 1]?.word ?? null;

/** Whom a sabotage card played now would hit. Null when no card is accepted. */
export function victim(state: Readonly<State>): number | null {
  if (!state.sabotageOn) return null;
  if (state.phase === "turn") return state.typed || state.sabotage ? null : (state.order[state.turn] as number);
  if (state.phase === "ready" || state.phase === "verdict")
    return state.planned ? null : (state.order[state.turn + 1] ?? null);
  return null;
}

export const canSabotage = (state: Readonly<State>, p: Readonly<Player>): boolean => {
  const seat = victim(state);
  return seat !== null && seat !== p.seat && p.cards.length > 0;
};

export const canAccuse = (state: Readonly<State>, p: Readonly<Player>): boolean =>
  activeSeat(state) !== null && p.accusations > 0 && !p.accused && suspects(state, p).length > 0;

/** Players with a trap that nobody has cracked. */
export const suspects = (state: Readonly<State>, p: Readonly<Player>): number[] =>
  state.players.filter((o) => o.seat !== p.seat && trapOf(state, o.seat)?.cracked === null).map((o) => o.seat);

/** Letters that at least three unused words of the list begin with. */
export function letters(state: Readonly<State>, clean = false): string[] {
  const seat = victim(state);
  const others = state.traps.filter((t) => t.owner !== seat && !t.cracked).reduce((bits, t) => bits | bit(t.rule), 0);
  const before = wordBefore(state);
  const count = new Map<string, number>();
  for (const word of wordsNow(state)) {
    if (isUsed(state, word) || (clean && broken(word, before, state.lang) & others)) continue;
    count.set(word[0] as string, (count.get(word[0] as string) ?? 0) + 1);
  }
  return [...count]
    .filter(([, n]) => n >= RULES.jinxWords)
    .map(([letter]) => letter)
    .sort((a, b) => a.localeCompare(b, state.lang));
}

/** The log is hidden while a blackout lasts. */
export const isDark = (state: Readonly<State>) =>
  state.sabotage?.card === "blackout" && (state.phase === "turn" || state.phase === "bet");

/** Seconds for typing in this turn. */
export const turnTime = (state: Readonly<State>) =>
  state.sabotage?.card === "rush" ? RULES.rush : RULES.turn * state.slow;

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const options = chosen(OPTIONS, setup.options);
  const count = setup.seats.length;
  const quick = setup.length === "quick";
  const rounds = quick ? 1 : count <= RULES.fewPlayers ? RULES.roundsFew : RULES.roundsMany;
  const lots = shuffle(
    rng,
    setup.seats.map((_, i) => i),
  );
  const state: State = {
    rng,
    luck: setup.seed,
    filter: setup.filter !== false,
    lang: wordLang(setup.lang),
    slow: options.time === "double" ? 2 : 1,
    sabotageOn: options.cards === "on",
    categories: pickCategories(rng, rounds, setup.seen ?? [], setup.filter !== false),
    rounds,
    round: -1,
    turnsEach: quick && count > 4 ? RULES.quickTurns : RULES.turns,
    phase: "setup",
    age: 0,
    clock: 0,
    players: setup.seats.map(({ id, name, bot }, i) => ({
      seat: id,
      name,
      bot,
      score: 0,
      offers: [],
      sheet: null,
      crossed: [],
      misses: [],
      accusations: 0,
      accused: false,
      cards: [...CARDS],
      jinxed: false,
      bet: null,
      objects: false,
      won: 0,
      cracks: 0,
      wrong: 0,
      cleanWords: 0,
      caught: 0,
      hits: 0,
      lot: lots[i] as number,
    })),
    traps: [],
    choosing: [],
    again: 0,
    order: [],
    turn: -1,
    sabotage: null,
    planned: null,
    draft: "",
    typed: false,
    tries: 0,
    refused: null,
    word: null,
    ending: null,
    count: 0,
    log: [],
    news: null,
    duel: { tied: [], rules: [], winner: null, word: null },
    duelTries: [],
  };
  startRound(state);
  return state;
}

function enter(state: State, phase: Phase, seconds: number): void {
  state.phase = phase;
  state.age = 0;
  state.clock = seconds;
}

function startRound(state: State): void {
  state.round++;
  state.traps = [];
  state.again = 0;
  state.turn = -1;
  state.sabotage = null;
  state.planned = null;
  state.word = null;
  state.ending = null;
  state.log = [];
  state.news = null;
  // The order of the first round is drawn. Later, whoever has the fewest points begins.
  const seats = [...state.players]
    .sort((a, b) => (state.round > 0 ? a.score - b.score : 0) || a.lot - b.lot)
    .map((p) => p.seat);
  state.order = Array.from({ length: state.turnsEach }, () => seats).flat();
  const rules = shuffle(
    state.rng,
    rulesFor(state.lang).map((r) => r.id),
  );
  for (const p of state.players) {
    p.offers = rules.splice(0, RULES.options);
    p.sheet = null;
    p.crossed = [];
    p.misses = [];
    p.accusations = RULES.accusations;
    p.accused = false;
    p.jinxed = false;
    p.bet = null;
    p.objects = false;
    p.won = 0;
  }
  state.choosing = state.players.map((p) => p.seat);
  enter(state, "setup", RULES.setup * state.slow);
}

/** Ids for answers. A new one for each new question, so that late answers to an old one do not count. */
export const setupId = (state: Readonly<State>) => `s${state.round}-${state.again}`;
export const mainId = (state: Readonly<State>) => `m${state.round}`;
export const listId = (state: Readonly<State>) => `l${state.round}`;
export const whoId = (state: Readonly<State>, p: Readonly<Player>) => `w${state.round}-${suspects(state, p).join("")}`;
export const ruleId = (state: Readonly<State>, target: number) => `r${state.round}-${target}`;
export const letterId = (state: Readonly<State>) => `j${state.round}-${state.turn}`;
export const wordId = (state: Readonly<State>) => `t${state.round}-${state.turn}-${state.tries}`;
export const duelId = (state: Readonly<State>, seat: number) =>
  `d${state.duelTries.find((d) => d.seat === seat)?.tries ?? 0}`;

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  state.age += STEP;
  state.clock -= STEP;
  if (state.news) state.news.age += STEP;
  let acting = state.players.filter((p) => (inputs[p.seat]?.actions.length ?? 0) > 0);
  // Answers count in the order in which they arrive. In the same step, a lot decides and not the seat.
  if (acting.length > 1) acting = shuffle(state.rng, acting);
  for (const p of acting) for (const action of inputs[p.seat]?.actions ?? []) act(state, p, action, emit);

  switch (state.phase) {
    case "setup":
    case "again":
      if (state.choosing.length === 0 || state.clock <= -RULES.grace) setTraps(state, emit);
      return;
    case "ready":
      if (state.clock <= 0) startTurn(state, emit);
      return;
    case "turn": {
      if (state.clock > -RULES.grace) return;
      // What was typed when the time ends counts, if it is a word.
      const word = meant(state.draft, state.lang, wordsNow(state));
      if (word && refusal(state, word) === null) accept(state, word, emit);
      else {
        state.ending = "timeout";
        enter(state, "verdict", RULES.verdict);
        emit({ type: "timeout", seat: activeSeat(state) as number });
      }
      return;
    }
    case "bet": {
      const missing = state.players.some((p) => p.seat !== activeSeat(state) && p.bet === null);
      if (!missing) state.clock = Math.min(state.clock, RULES.allBet - RULES.grace);
      if (state.clock <= -RULES.grace) judge(state, emit);
      return;
    }
    case "verdict":
      if (state.clock > 0) return;
      if (state.turn + 1 < state.order.length) startTurn(state, emit);
      else reveal(state, emit);
      return;
    case "reveal":
      if (state.clock > 0) return;
      enter(state, "scores", RULES.scores);
      emit({ type: "scores" });
      return;
    case "scores":
      if (state.clock > 0) return;
      if (state.round + 1 < state.rounds) {
        startRound(state);
        emit({ type: "round" });
      } else finish(state, emit);
      return;
    case "duel":
      if (state.clock <= -RULES.grace) endDuel(state, null, emit);
      return;
    case "duelEnd":
      if (state.clock <= 0) enter(state, "over", 0);
      return;
    case "over":
      return;
  }
}

function act(state: State, p: Player, action: Action, emit: Emit): void {
  switch (state.phase) {
    case "setup":
    case "again":
      if (action.type === "choice" && action.id === setupId(state) && state.choosing.includes(p.seat)) {
        const rule = p.offers[action.value];
        if (!rule) return;
        choose(state, p.seat, rule);
        emit({ type: "chosen", seat: p.seat });
      }
      return;
    case "turn":
      if (p.seat === activeSeat(state) && action.type !== "choice" && action.id === wordId(state)) {
        if (action.type === "text") type(state, action.value, action.draft === true, emit);
        else if (action.type === "card") p.sheet = { screen: "list" };
        return;
      }
      break;
    case "duel":
      if (action.type === "text") duelWord(state, p, action, emit);
      return;
    case "ready":
    case "bet":
    case "verdict":
      break;
    default:
      return;
  }
  if (action.type === "choice") pickSuspect(state, p, action.id, action.value);
  else if (action.type === "card") tap(state, p, action.id, action.card, emit);
}

const choose = (state: State, owner: number, rule: RuleId): void => {
  state.traps.push({ owner, rule, caught: [], cracked: null, points: 0 });
  state.choosing = state.choosing.filter((seat) => seat !== owner);
};

/** Everybody has a trap. Those that make the round too hard are chosen again. */
function setTraps(state: State, emit: Emit): void {
  for (const seat of shuffle(state.rng, state.choosing)) {
    const { offers } = playerAt(state, seat) as Player;
    choose(state, seat, shuffle(state.rng, offers)[0] as RuleId);
  }
  const words = table(wordsNow(state), state.lang);
  const seats = state.players.map((p) => p.seat);
  const kept = keep(words, state.traps, seats);
  const owners = seats.filter((seat) => kept.every((k) => k.owner !== seat));
  if (owners.length > 0) {
    const not = state.traps.filter((t) => owners.includes(t.owner)).map((t) => t.rule);
    const offers = offerAgain(state.rng, state.lang, words, kept, owners, not, seats);
    if (offers) {
      state.traps = state.traps.filter((t) => !owners.includes(t.owner));
      for (const [seat, rules] of offers) (playerAt(state, seat) as Player).offers = rules;
      state.choosing = owners;
      state.again++;
      enter(state, "again", RULES.again * state.slow);
      emit({ type: "again", buzz: owners });
      return;
    }
    const easy: Pick[] = easyTraps(state.rng, state.lang, seats);
    state.traps = easy.map(({ owner, rule }) => ({ owner, rule, caught: [], cracked: null, points: 0 }));
  }
  enter(state, "ready", RULES.ready);
  emit({ type: "ready", seat: state.order[0] as number });
}

function startTurn(state: State, emit: Emit): void {
  state.turn++;
  state.sabotage = state.planned;
  state.planned = null;
  state.draft = "";
  state.typed = false;
  state.tries = 0;
  state.refused = null;
  state.word = null;
  state.ending = null;
  state.count = 0;
  const active = state.order[state.turn] as number;
  for (const p of state.players) {
    p.accused = false;
    p.jinxed = false;
    p.bet = null;
    p.objects = false;
    p.won = 0;
    if (p.seat === active || p.sheet?.screen === "letter") p.sheet = null;
  }
  enter(state, "turn", 0);
  state.clock = turnTime(state);
  emit({ type: "turn", seat: active, buzz: [active] });
}

function refusal(state: Readonly<State>, word: string): Refusal | null {
  if (!hasGoodLetters(word, state.lang) || word.length < RULES.minLetters || word.length > RULES.maxLetters)
    return "letters";
  if (state.filter && isRude(word)) return "rude";
  if (!isWord(word, state.lang)) return "unknown";
  if (state.phase === "duel")
    return state.duel.rules.some((rule) => breaks(rule, word, null, state.lang)) ? "breaks" : null;
  if (isUsed(state, word)) return "used";
  if (state.sabotage?.letter && word[0] !== state.sabotage.letter) return "jinx";
  return null;
}

function type(state: State, value: string, draft: boolean, emit: Emit): void {
  if (value.trim() && !state.typed) {
    state.typed = true;
    // Too late for a letter now.
    for (const p of state.players) if (p.sheet?.screen === "letter") p.sheet = null;
  }
  state.draft = value;
  if (draft) return;
  const word = meant(value, state.lang, wordsNow(state));
  if (!word) return;
  const no = refusal(state, word);
  if (no === null) {
    accept(state, word, emit);
    return;
  }
  state.refused = no;
  state.draft = "";
  state.tries++;
  emit({ type: "refused", seat: activeSeat(state) as number, buzz: [activeSeat(state) as number] });
}

function accept(state: State, word: string, emit: Emit): void {
  state.word = word;
  const active = playerAt(state, activeSeat(state) as number) as Player;
  active.sheet = null;
  for (const p of state.players) if (p.sheet?.screen === "letter") p.sheet = null;
  enter(state, "bet", RULES.bet * state.slow);
  emit({ type: "word", seat: active.seat, buzz: state.players.filter((p) => p !== active).map((p) => p.seat) });
}

function judge(state: State, emit: Emit): void {
  const word = state.word as string;
  const active = playerAt(state, activeSeat(state) as number) as Player;
  const others = state.players.filter((p) => p !== active);
  if (others.filter((p) => p.objects).length * 2 > others.length) {
    state.ending = "void";
    state.log.push({ seat: active.seat, word, count: null });
  } else {
    const before = wordBefore(state);
    // A trap that was cracked during the bets no longer counts.
    const hit = state.traps.filter(
      (t) => t.owner !== active.seat && !t.cracked && breaks(t.rule, word, before, state.lang),
    );
    for (const trap of hit) {
      trap.caught.push(word);
      trap.points += worth(state, RULES.caught);
      (playerAt(state, trap.owner) as Player).caught++;
    }
    state.count = hit.length;
    state.ending = hit.length === 0 ? "clean" : "trapped";
    state.log.push({ seat: active.seat, word, count: hit.length });
    if (hit.length === 0) {
      gain(state, active, RULES.clean);
      active.cleanWords++;
    }
    for (const p of others) {
      if (p.bet !== state.ending) continue;
      gain(state, p, RULES.betRight);
      p.hits++;
    }
  }
  enter(state, "verdict", RULES.verdict);
  emit({ type: state.ending, seat: active.seat, power: Math.min(1, state.count / 3) });
}

/** Adds or takes points. Nobody falls below zero. */
function gain(state: Readonly<State>, p: Player, points: number): void {
  const before = p.score;
  p.score = Math.max(0, p.score + worth(state, points));
  p.won += p.score - before;
}

function pickSuspect(state: State, p: Player, id: string, value: number): void {
  if (p.sheet?.screen !== "who" || id !== whoId(state, p)) return;
  const target = suspects(state, p)[value];
  p.sheet = target === undefined ? null : { screen: "rule", target, rule: null };
}

function tap(state: State, p: Player, id: string, card: string, emit: Emit): void {
  const { sheet } = p;
  if (!sheet) {
    if (id === mainId(state)) press(state, p, card, emit);
    return;
  }
  switch (sheet.screen) {
    case "list":
      if (id !== listId(state)) return;
      if (card === "") p.sheet = null;
      else if (isRule(card))
        p.crossed = p.crossed.includes(card) ? p.crossed.filter((r) => r !== card) : [...p.crossed, card];
      return;
    case "letter":
      if (id !== letterId(state)) return;
      p.sheet = null;
      if (card === "" || !letters(state).includes(card) || !canSabotage(state, p)) return;
      if (letters(state, true).includes(card)) sabotage(state, p, "jinx", card, emit);
      else p.jinxed = true;
      return;
    case "rule":
      if (id !== ruleId(state, sheet.target)) return;
      if (card !== "") {
        if (isRule(card)) sheet.rule = sheet.rule === card ? null : card;
        return;
      }
      if (sheet.rule && canAccuse(state, p)) accuse(state, p, sheet.target, sheet.rule, emit);
      else p.sheet = sheet.rule ? null : { screen: "who" };
      return;
  }
}

/** One of the usual buttons. */
function press(state: State, p: Player, card: string, emit: Emit): void {
  if (card === "accuse") {
    if (canAccuse(state, p)) p.sheet = { screen: "who" };
  } else if (card === "list") p.sheet = { screen: "list" };
  else if (state.phase === "bet" && p.seat !== activeSeat(state)) {
    if (card === "clean" || card === "trapped") {
      if (p.bet === null) emit({ type: "placed", seat: p.seat });
      p.bet = card;
    } else if (card === "object") {
      p.objects = !p.objects;
      if (p.objects) emit({ type: "object", seat: p.seat });
    }
  } else if (canSabotage(state, p) && p.cards.includes(card as Card)) {
    if (card !== "jinx") sabotage(state, p, card as Card, null, emit);
    else if (!p.jinxed) p.sheet = { screen: "letter" };
  }
}

function sabotage(state: State, p: Player, card: Card, letter: string | null, emit: Emit): void {
  const target = victim(state) as number;
  const played = { seat: p.seat, card, letter };
  p.cards = p.cards.filter((c) => c !== card);
  if (state.phase === "turn") {
    state.sabotage = played;
    if (card === "rush") state.clock = Math.min(state.clock, RULES.rush);
  } else state.planned = played;
  for (const o of state.players) if (o.sheet?.screen === "letter") o.sheet = null;
  emit({ type: "sabotage", seat: p.seat, text: card, buzz: [target] });
}

function accuse(state: State, p: Player, target: number, rule: RuleId, emit: Emit): void {
  const trap = trapOf(state, target);
  p.sheet = null;
  // Somebody else was faster, so this one costs nothing.
  if (!trap || trap.cracked) return;
  p.accusations--;
  p.accused = true;
  if (trap.rule !== rule) {
    gain(state, p, -RULES.wrong);
    p.wrong++;
    p.misses.push({ owner: target, rule });
    state.news = { kind: "wrong", seat: p.seat, owner: null, rule: null, age: 0 };
    emit({ type: "wrong", seat: p.seat, buzz: [p.seat] });
    return;
  }
  trap.cracked = { by: p.seat, after: state.log.length };
  gain(state, p, RULES.crack);
  p.cracks++;
  state.news = { kind: "crack", seat: p.seat, owner: target, rule, age: 0 };
  for (const o of state.players)
    if (o.sheet?.screen === "rule" && o.sheet.target === target)
      o.sheet = suspects(state, o).length > 0 ? { screen: "who" } : null;
    else if (o.sheet?.screen === "who" && suspects(state, o).length === 0) o.sheet = null;
  if (state.phase === "verdict") state.clock = Math.max(state.clock, RULES.crackShown);
  emit({ type: "crack", seat: p.seat, buzz: [p.seat, target] });
}

function reveal(state: State, emit: Emit): void {
  for (const trap of state.traps) {
    if (!trap.cracked && trap.caught.length > 0) trap.points += worth(state, RULES.uncracked);
    (playerAt(state, trap.owner) as Player).score += trap.points;
  }
  for (const p of state.players) p.sheet = null;
  state.sabotage = null;
  state.news = null;
  enter(state, "reveal", RULES.reveal + RULES.revealEach * state.players.length);
  emit({ type: "reveal" });
}

/** The match is over, unless the best are equal. They race for one last word. */
function finish(state: State, emit: Emit): void {
  const top = Math.max(...state.players.map((p) => p.score));
  const tied = state.players.filter((p) => p.score === top).map((p) => p.seat);
  if (tied.length === 1) {
    enter(state, "over", 0);
    return;
  }
  // One rule from three groups, so that they never ask for the opposite of each other.
  const groups = shuffle(state.rng, ["letter", "end", "double"] as const);
  const rules = groups.map((group) => {
    const of = rulesFor(state.lang).filter((r) => r.group === group);
    return (shuffle(state.rng, of)[0] as (typeof of)[number]).id;
  });
  state.duel = { tied, rules, winner: null, word: null };
  state.duelTries = tied.map((seat) => ({ seat, tries: 0, why: null, draft: "" }));
  enter(state, "duel", RULES.duelRead + RULES.duel * state.slow);
  emit({ type: "duel", buzz: tied });
}

export const duelOpen = (state: Readonly<State>) => state.phase === "duel" && state.age >= RULES.duelRead;

function duelWord(state: State, p: Player, action: Action & { type: "text" }, emit: Emit): void {
  const mine = state.duelTries.find((d) => d.seat === p.seat);
  if (!mine || !duelOpen(state) || action.id !== duelId(state, p.seat) || action.draft) return;
  const word = meant(action.value, state.lang, wordsNow(state));
  if (!word) return;
  mine.why = refusal(state, word);
  mine.tries++;
  if (mine.why === null) endDuel(state, { seat: p.seat, word }, emit);
  else emit({ type: "refused", seat: p.seat, buzz: [p.seat] });
}

function endDuel(state: State, won: { seat: number; word: string } | null, emit: Emit): void {
  const [best] = state.players
    .filter((p) => state.duel.tied.includes(p.seat))
    .sort((a, b) => b.cracks - a.cracks || b.cleanWords - a.cleanWords || b.lot - a.lot);
  state.duel.winner = won?.seat ?? (best as Player).seat;
  state.duel.word = won?.word ?? null;
  enter(state, "duelEnd", RULES.duelEnd);
  emit({ type: "duelEnd", seat: state.duel.winner, buzz: [state.duel.winner] });
}

export const shown = (state: Readonly<State>): string[] => state.categories.slice(0, state.round + 1);

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over") return null;
  const at = (seat: number) => playerAt(state, seat) as Player;
  const awards = giveAwards(
    state.players.map((p) => p.seat),
    [
      { id: "lawyer", value: (s) => at(s).cracks },
      { id: "spotless", value: (s) => at(s).cleanWords },
      { id: "smallPrint", value: (s) => at(s).caught },
      { id: "nose", value: (s) => at(s).hits },
      { id: "saboteur", value: (s) => (state.sabotageOn ? CARDS.length - at(s).cards.length : 0) },
      { id: "hasty", value: (s) => at(s).wrong },
    ],
    "paperwork",
  );
  return rank(
    state.players.map((p) => ({
      seat: p.seat,
      score: p.score,
      tiebreak: (p.seat === state.duel.winner ? 1e6 : 0) + p.cracks * 100 + p.lot,
      award: awards.get(p.seat) as string,
    })),
  );
}
