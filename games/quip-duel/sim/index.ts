import {
  type Action,
  chosen,
  createRng,
  type Emit,
  giveAwards,
  type Input,
  isRude,
  type Lang,
  type MatchSetup,
  type Result,
  type Rng,
  rank,
  STEP,
  sameText,
  shuffle,
} from "@gamerr/kit";
import { readTime, resultTime } from "../timing.ts";
import { draw, pairsIn } from "./pairs.ts";
import { deck, packLang, packOf } from "./prompts.ts";
import { OPTIONS, RULES } from "./rules.ts";
import { tidy } from "./text.ts";

export type Phase = "intro" | "write" | "read" | "vote" | "result" | "scores" | "over";
export type Refusal = "rude" | "empty";
/**
 * How a duel ended. `sweep`: one answer got every vote. `alone`: only one answer was left to vote for, so its
 * writer gets everything. `same`: both told the same joke. `nobody`: there was no answer, or no vote.
 */
export type Ending = "won" | "tied" | "sweep" | "alone" | "same" | "nobody";

/** What one player answers to one prompt. */
export interface Entry {
  seat: number;
  lines: string[];
  /** All lines in one text, for the phones. Written when time is up. */
  text: string;
  /** The game's own lines for this writer. */
  ready: string[];
  reheated: boolean;
  /** Typed, but not sent. */
  draft: string;
  refused: Refusal | null;
  tries: number;
  /** Seats of the players and of the audience that chose it. */
  votes: number[];
  percent: number;
  points: number;
}

export interface Duel {
  /** The finished prompt, with its name in it. It is in the language of the match, like all answers. */
  prompt: string;
  /** Lines in one answer. */
  lines: number;
  /** In the order in which the TV shows them, left to right. */
  entries: Entry[];
  /** The entries that people can vote for. */
  open: number[];
  ending: Ending | null;
}

export interface Player {
  seat: number;
  name: string;
  bot: boolean;
  score: number;
  /** Prompts that were about this player. */
  named: number;
  votes: number;
  fromAudience: number;
  sweeps: number;
  reheats: number;
  sameJokes: number;
  /** Votes for an answer that won. */
  taste: number;
  /** How often this player finished writing first. */
  firsts: number;
  /** Decides what is still equal after everything else. */
  lot: number;
}

export interface State {
  rng: Rng;
  /** Players read each other's jokes, so a match has one language. */
  lang: Lang;
  filter: boolean;
  /** Ids of prompts that are still to come. */
  prompts: string[];
  sets: string[];
  used: string[];
  /** Rounds of duels, then one round for all in a full match. */
  rounds: number;
  /** Every time for input counts this often. */
  slow: number;
  /** From 0. Equal to `rounds` in the decider. */
  round: number;
  phase: Phase;
  /** Seconds since the phase began. */
  age: number;
  /** Seconds left. Runs a little below zero, see `RULES.grace`. */
  clock: number;
  duels: Duel[];
  /** The duel that is on now. */
  at: number;
  /** Pairs that have met. */
  met: string[];
  players: Player[];
  /** Seats of connected phones that only vote. */
  audience: number[];
  /** Who won the decider. */
  best: number | null;
}

export const playerAt = (state: Readonly<State>, seat: number) => state.players.find((p) => p.seat === seat);
export const duelNow = (state: Readonly<State>) => state.duels[state.at] as Duel;
export const inDecider = (state: Readonly<State>) => state.round === state.rounds;
/** The last round of a full match: one prompt for all, and an answer has three lines. */
export const isSetRound = (state: Readonly<State>) => state.rounds > 1 && state.round === state.rounds - 1;
/** The decider is only for the win, so it pays nothing. */
export function times(state: Readonly<State>): number {
  if (inDecider(state)) return 0;
  return state.round === 0 ? RULES.firstRound : RULES.laterRounds;
}

export interface Task {
  duel: Duel;
  entry: Entry;
  id: string;
}

/** What this player has to write next, or null. The id changes with every line and every refusal. */
export function taskOf(state: Readonly<State>, seat: number): Task | null {
  for (const [i, duel] of state.duels.entries()) {
    const entry = duel.entries.find((e) => e.seat === seat);
    if (entry && entry.lines.length < duel.lines)
      return { duel, entry, id: `w${state.round}-${i}-${entry.lines.length}-${entry.tries}` };
  }
  return null;
}

export const writeTime = (state: Readonly<State>): number =>
  (inDecider(state) ? RULES.writeDecider : isSetRound(state) ? RULES.writeSet : RULES.write) * state.slow;

export const voteTime = (state: Readonly<State>): number =>
  (duelNow(state).lines > 1 ? RULES.voteSet : RULES.vote) * state.slow;

export const voteId = (state: Readonly<State>) => `v${state.round}-${state.at}`;

/** The entries that this seat may vote for. Never its own, and none at all when that leaves no choice. */
export function choicesFor(state: Readonly<State>, seat: number): number[] {
  const { entries, open } = duelNow(state);
  const choices = open.filter((i) => entries[i]?.seat !== seat);
  return choices.length > 1 ? choices : [];
}

/** The entry that this seat voted for, or -1. */
export const voteOf = (duel: Readonly<Duel>, seat: number) => duel.entries.findIndex((e) => e.votes.includes(seat));

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const lang = packLang(setup.lang);
  const pack = packOf(lang);
  const options = chosen(OPTIONS, setup.options);
  const seen = setup.seen ?? [];
  const lots = shuffle(
    rng,
    setup.seats.map((_, i) => i),
  );
  const state: State = {
    rng,
    lang,
    filter: setup.filter !== false,
    prompts: deck(rng, pack.prompts, seen),
    sets: deck(rng, pack.sets, seen),
    used: [],
    rounds: setup.length === "quick" ? 1 : Number(options.duels) + 1,
    slow: options.time === "long" ? 2 : 1,
    round: -1,
    phase: "intro",
    age: 0,
    clock: 0,
    duels: [],
    at: 0,
    met: [],
    players: setup.seats.map(({ id, name, bot }, i) => ({
      seat: id,
      name,
      bot,
      score: 0,
      named: 0,
      votes: 0,
      fromAudience: 0,
      sweeps: 0,
      reheats: 0,
      sameJokes: 0,
      taste: 0,
      firsts: 0,
      lot: lots[i] as number,
    })),
    audience: [],
    best: null,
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
  state.at = 0;
  const seats = state.players.map((p) => p.seat);
  if (isSetRound(state)) {
    state.duels = [setDuel(state, shuffle(state.rng, seats))];
  } else {
    const groups = draw(state.rng, seats, state.met);
    state.met.push(...groups.flatMap(pairsIn));
    state.duels = groups.map((group) => duel(state, group));
  }
  enter(state, "intro", RULES.intro);
}

const entry = (seat: number, ready: readonly string[]): Entry => ({
  seat,
  lines: [],
  text: "",
  ready: [...ready],
  reheated: false,
  draft: "",
  refused: null,
  tries: 0,
  votes: [],
  percent: 0,
  points: 0,
});

/** A prompt about a player goes only to others, and people come before bots. */
function duel(state: State, group: readonly number[]): Duel {
  const others = shuffle(
    state.rng,
    state.players.filter((p) => !group.includes(p.seat)),
  ).sort((a, b) => Number(a.bot) - Number(b.bot) || a.named - b.named);
  const { prompts } = packOf(state.lang);
  const find = (id: string) => prompts.find((p) => p.id === id);
  const next = state.prompts.findIndex((id) => others.length > 0 || !find(id)?.text.includes("{name}"));
  const [id] = state.prompts.splice(Math.max(0, next), 1) as [string];
  state.used.push(id);
  const { text, ready } = find(id) as { text: string; ready: string[] };
  const star = text.includes("{name}") ? others[0] : undefined;
  if (star) star.named++;
  const mine = shuffle(state.rng, ready);
  // Only a decider can have more writers than ready answers. The rest get answers to other questions.
  if (group.length > mine.length)
    mine.push(
      ...shuffle(
        state.rng,
        prompts.flatMap((p) => p.ready),
      ).filter((line, i, all) => all.indexOf(line) === i && !ready.includes(line)),
    );
  return {
    // A function, because a name may hold a "$".
    prompt: text.replace("{name}", () => star?.name ?? ""),
    lines: 1,
    entries: group.map((seat, i) => entry(seat, mine.slice(i, i + 1))),
    open: [],
    ending: null,
  };
}

function setDuel(state: State, group: readonly number[]): Duel {
  const id = state.sets.shift() as string;
  state.used.push(id);
  const prompt = packOf(state.lang).sets.find((p) => p.id === id) as { text: string; ready: string[][] };
  const mine = shuffle(state.rng, prompt.ready);
  // Everybody needs a set of their own, so the rest is mixed from the lines of all sets.
  const lines = prompt.ready.flat();
  const has = (set: readonly string[]) => mine.some((m) => m.every((line) => set.includes(line)));
  while (mine.length < group.length) {
    const set = shuffle(state.rng, lines).slice(0, RULES.setLines);
    if (new Set(set).size === RULES.setLines && !has(set)) mine.push(set);
  }
  return {
    prompt: prompt.text,
    lines: RULES.setLines,
    entries: group.map((seat, i) => entry(seat, mine[i] as string[])),
    open: [],
    ending: null,
  };
}

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  state.age += STEP;
  state.clock -= STEP;
  watchAudience(state, inputs);
  switch (state.phase) {
    case "intro":
      if (state.clock > 0) return;
      enter(state, "write", writeTime(state));
      emit({ type: "write" });
      return;
    case "write":
      for (const p of state.players) for (const action of inputs[p.seat]?.actions ?? []) write(state, p, action, emit);
      if (writingOver(state)) {
        for (const d of state.duels) close(state, d);
        startDuel(state, emit);
      }
      return;
    case "read":
      if (state.clock > 0) return;
      if (duelNow(state).open.length > 1) {
        enter(state, "vote", voteTime(state));
        emit({ type: "vote" });
      } else count(state, emit);
      return;
    case "vote":
      for (const seat of [...state.players.map((p) => p.seat), ...state.audience])
        for (const action of inputs[seat]?.actions ?? []) vote(state, seat, action, emit);
      if (votingOver(state)) count(state, emit);
      return;
    case "result":
      if (state.clock > 0) return;
      if (state.at + 1 < state.duels.length) {
        state.at++;
        startDuel(state, emit);
      } else if (inDecider(state)) enter(state, "over", 0);
      else if (state.round + 1 < state.rounds) {
        enter(state, "scores", RULES.scores);
        emit({ type: "scores" });
      } else finish(state, emit);
      return;
    case "scores":
      if (state.clock > 0) return;
      startRound(state);
      emit({ type: "intro" });
      return;
    case "over":
      return;
  }
}

/** Every connected phone has an input, so whoever has one and does not play is the audience. */
function watchAudience(state: State, inputs: readonly Input[]): void {
  const here: number[] = [];
  inputs.forEach((_, seat) => {
    if (!playerAt(state, seat)) here.push(seat);
  });
  state.audience = here;
}

function write(state: State, p: Player, action: Action, emit: Emit): void {
  const task = taskOf(state, p.seat);
  if (!task || action.id !== task.id) return;
  const { duel, entry } = task;
  if (action.type === "card" && action.card === "") {
    entry.lines.push(...entry.ready.slice(entry.lines.length));
    entry.reheated = true;
    p.reheats++;
  } else if (action.type === "text" && action.draft) {
    entry.draft = action.value;
    return;
  } else if (action.type === "text") {
    entry.draft = "";
    const { text, refused } = check(state, duel, action.value);
    entry.refused = refused;
    if (refused) {
      entry.tries++;
      emit({ type: "refused", seat: p.seat, buzz: [p.seat] });
      return;
    }
    entry.lines.push(text);
  } else return;
  entry.draft = "";
  entry.refused = null;
  const done = taskOf(state, p.seat) === null;
  if (done && state.players.every((o) => o === p || taskOf(state, o.seat))) p.firsts++;
  emit({ type: done ? "done" : "line", seat: p.seat });
}

function check(state: Readonly<State>, duel: Readonly<Duel>, raw: string): { text: string; refused: Refusal | null } {
  const text = tidy(raw, duel.lines > 1 ? RULES.maxLine : RULES.maxLength, state.lang);
  if (!/[\p{L}\p{N}\p{S}\p{P}]/u.test(text)) return { text, refused: "empty" };
  return { text, refused: state.filter && (isRude(raw) || isRude(text)) ? "rude" : null };
}

function writingOver(state: State): boolean {
  const writers = state.players.filter((p) => state.duels.some((d) => d.entries.some((e) => e.seat === p.seat)));
  const missing = writers.filter((p) => taskOf(state, p.seat));
  const waiting = writers.filter((p) => !p.bot && !missing.includes(p));
  if (missing.length === 0) state.clock = Math.min(state.clock, RULES.allDone - RULES.grace);
  // Bots do not mind waiting.
  else if (waiting.length > 0 && missing.length === 1)
    state.clock = Math.min(state.clock, RULES.lastWriter * state.slow);
  else if (waiting.length > 0 && missing.length * 2 <= writers.length)
    state.clock = Math.min(state.clock, RULES.halfWritten * state.slow);
  return state.clock <= -RULES.grace;
}

/** Time is up: takes what was typed so far, and sees which answers people can vote for. */
function close(state: State, duel: Duel): void {
  for (const e of duel.entries) {
    if (e.lines.length < duel.lines && e.draft) {
      const last = check(state, duel, e.draft);
      if (!last.refused) e.lines.push(last.text);
    }
    e.text = e.lines.join(" / ");
  }
  const { entries } = duel;
  const isSame = (e: Entry) => e.lines.length > 0 && entries.some((o) => o !== e && sameJoke(e, o, state.lang));
  duel.open = entries.flatMap((e, i) => (e.lines.length > 0 && !isSame(e) ? [i] : []));
  if (duel.open.length > 1) return;
  duel.ending = duel.open.length === 1 ? "alone" : entries.some(isSame) ? "same" : "nobody";
  for (const e of entries) if (isSame(e)) (playerAt(state, e.seat) as Player).sameJokes++;
}

const sameJoke = (a: Readonly<Entry>, b: Readonly<Entry>, lang: Lang) =>
  a.lines.length === b.lines.length && a.lines.every((line, i) => sameText(line, b.lines[i] as string, lang));

function startDuel(state: State, emit: Emit): void {
  enter(state, "read", readTime(state, duelNow(state)));
  emit({ type: "read" });
}

function vote(state: State, seat: number, action: Action, emit: Emit): void {
  if (action.type !== "choice" || action.id !== voteId(state) || voteOf(duelNow(state), seat) >= 0) return;
  const choice = choicesFor(state, seat)[action.value];
  if (choice === undefined) return;
  duelNow(state).entries[choice]?.votes.push(seat);
  // Without the seat: whoever does not vote is a writer, and the TV must not give that away.
  emit({ type: "voted" });
}

function votingOver(state: State): boolean {
  const duel = duelNow(state);
  const missing = state.players.filter((p) => choicesFor(state, p.seat).length > 0 && voteOf(duel, p.seat) < 0);
  const slow = state.audience.some((seat) => voteOf(duel, seat) < 0);
  if (missing.length === 0) state.clock = Math.min(state.clock, slow ? RULES.audience : RULES.allDone - RULES.grace);
  else if (missing.length === 1 && duel.entries.some((e) => e.votes.some((s) => playerAt(state, s)?.bot === false)))
    state.clock = Math.min(state.clock, (duel.lines > 1 ? RULES.lastVoterSet : RULES.lastVoter) * state.slow);
  return state.clock <= -RULES.grace;
}

/** Pays for one duel. */
function count(state: State, emit: Emit): void {
  const duel = duelNow(state);
  const { entries, open } = duel;
  const total = entries.reduce((sum, e) => sum + e.votes.length, 0);
  if (duel.ending === "alone") (entries[open[0] as number] as Entry).percent = 100;
  else if (duel.ending === null) {
    const most = Math.max(...entries.map((e) => e.votes.length));
    const leaders = entries.filter((e) => e.votes.length === most);
    if (total === 0) duel.ending = "nobody";
    else if (leaders.length > 1) duel.ending = "tied";
    else duel.ending = most === total && total >= RULES.sweepVotes ? "sweep" : "won";
    for (const e of entries) {
      const p = playerAt(state, e.seat) as Player;
      e.percent = total === 0 ? 0 : Math.round((e.votes.length / total) * 100);
      p.votes += e.votes.length;
      p.fromAudience += e.votes.filter((seat) => !playerAt(state, seat)).length;
      if (leaders.length > 1 || e !== leaders[0]) continue;
      if (!isSetRound(state)) e.points = duel.ending === "sweep" ? RULES.sweep : RULES.winner;
      if (duel.ending === "sweep") p.sweeps++;
      for (const seat of e.votes) {
        const fan = playerAt(state, seat);
        if (fan) fan.taste++;
      }
    }
  }
  for (const e of entries) {
    const points = (e.percent * RULES.percent + e.points) * times(state);
    e.points = Math.round(points * (e.reheated ? RULES.reheated : 1));
    (playerAt(state, e.seat) as Player).score += e.points;
  }
  if (inDecider(state)) {
    const top = Math.max(...entries.map((e) => e.percent));
    const leaders = entries.filter((e) => e.percent === top);
    if (top > 0 && leaders.length === 1) state.best = (leaders[0] as Entry).seat;
  }
  enter(state, "result", resultTime(state, duel));
  emit({ type: "result" });
}

/** A tie at the top is written out: one prompt, and all who are tied answer it. */
function finish(state: State, emit: Emit): void {
  const top = Math.max(...state.players.map((p) => p.score));
  const tied = state.players.filter((p) => p.score === top).map((p) => p.seat);
  if (tied.length < 2) {
    enter(state, "over", 0);
    return;
  }
  state.round = state.rounds;
  state.at = 0;
  state.duels = [duel(state, shuffle(state.rng, tied))];
  enter(state, "intro", RULES.intro);
  emit({ type: "intro" });
}

export const shown = (state: Readonly<State>): string[] => state.used;

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over") return null;
  const at = (seat: number) => playerAt(state, seat) as Player;
  const awards = giveAwards(
    state.players.map((p) => p.seat),
    [
      { id: "wholeBag", value: (s) => at(s).sweeps },
      { id: "biggestPile", value: (s) => at(s).votes },
      { id: "audienceDarling", value: (s) => at(s).fromAudience },
      { id: "greatMinds", value: (s) => at(s).sameJokes },
      { id: "leftovers", value: (s) => at(s).reheats },
      { id: "quickBeak", value: (s) => at(s).firsts },
      { id: "goodTaste", value: (s) => at(s).taste },
    ],
    "laughsAtOwnJokes",
  );
  return rank(
    state.players.map((p) => ({
      seat: p.seat,
      score: p.score,
      tiebreak: (p.seat === state.best ? 1e6 : 0) + p.votes * 100 + p.lot,
      award: awards.get(p.seat) as string,
    })),
  );
}
