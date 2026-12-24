import { colorName, grouped, type Lang, type Layout } from "@gamerr/kit";
import {
  amounts,
  type Bet,
  betId,
  duelId,
  duelOpen,
  type Field,
  guessId,
  isLast,
  type Player,
  playerAt,
  questionNow,
  type State,
} from "./sim/index.ts";
import { type questionOf, wording } from "./sim/questions.ts";
import { RULES } from "./sim/rules.ts";
import { texts } from "./text/index.ts";

const wait = (title: string, text?: string): Layout => ({ kind: "wait", title, ...(text ? { text } : {}) });

export function controls(state: Readonly<State>, seat: number, lang: Lang): Layout {
  const text = texts.in(lang);
  const me = playerAt(state, seat);
  if (!me) return wait(text.watching);
  const money = (n: number) => grouped(lang, n);
  switch (state.phase) {
    case "intro":
      return wait(isLast(state) ? text.lastQuestion : text.question(state.round + 1), text.inTheBank(me.bank));
    case "guess": {
      const sent = me.guess === null ? null : numberText(state, me.guess, lang);
      if (sent !== null && me.sends >= RULES.sends) return wait(text.guessIs(sent));
      return number(state, guessId(state, me), sent === null ? wording(questionNow(state), lang) : text.change(sent));
    }
    case "skipped":
      return wait(text.nobodyGuessed);
    case "bet":
      return betting(state, me, lang);
    case "chips":
      return wait(text.lookAtTv);
    case "dive":
      if (!state.paid) return wait(text.lookAtTv);
      return wait(changeText(me.change, lang), why(state, me, lang));
    case "scores":
      return wait(text.inTheBank(me.bank), changeText(me.change, lang));
    case "duel":
      if (!state.duel.tied.includes(seat)) return wait(text.tie, text.theyPlayOn);
      if (me.guess !== null) return wait(text.guessIs(numberText(state, me.guess, lang)));
      if (!duelOpen(state)) return wait(text.tie, text.nearestWins);
      return number(state, duelId, wording(questionNow(state), lang));
    case "duelEnd":
    case "over":
      if (state.duel.winner === null) return wait(text.inTheBank(me.bank));
      if (state.duel.winner === seat) return wait(text.youWereNearest);
      return wait(text.wasNearest(nameOf(state, state.duel.winner, lang)));
  }

  function changeText(change: number, _: Lang): string {
    return change === 0 ? text.nothingWon : `${change > 0 ? "+" : "−"}${money(Math.abs(change))}`;
  }
}

function number(state: Readonly<State>, id: string, title: string): Layout {
  const { year, unit } = questionNow(state);
  return {
    kind: "text",
    id,
    title,
    maxLength: RULES.digits,
    drafts: true,
    number: { ...(unit ? { unit } : {}), ...(year ? { year: true as const } : {}) },
  };
}

function betting(state: Readonly<State>, me: Readonly<Player>, lang: Lang): Layout {
  const text = texts.in(lang);
  const id = betId(state, me);
  if (me.stage > 3) return wait(text.betsAreIn, summary(state, me, lang));
  if (me.stage < RULES.freeChips) {
    const on = (field: number) => me.bets.find((b) => b.field === field);
    return {
      kind: "choices",
      id,
      title: me.stage === 0 ? text.firstChip : text.secondChip,
      options: state.fields.map((f, i) => ({
        text: fieldText(state, f, lang),
        detail: [
          text.pays(f.odds),
          ...(f.authors.includes(me.seat) ? [text.yours] : []),
          ...(on(i) ? [text.chipHere] : []),
        ].join(" · "),
      })),
      look: state.fields.length > 5 ? "grid" : "list",
    };
  }
  const { field } = me.bets[me.stage - RULES.freeChips] as Bet;
  const { odds } = state.fields[field] as Field;
  return {
    kind: "choices",
    id,
    title: text.addFromBank(fieldText(state, state.fields[field] as Field, lang)),
    options: amounts(state, me).map((n) =>
      n === 0
        ? { text: text.nothing, detail: text.onlyFree }
        : { text: `+${grouped(lang, n)}`, detail: text.canWin(n * odds) },
    ),
    look: "list",
  };
}

function summary(state: Readonly<State>, me: Readonly<Player>, lang: Lang): string {
  return me.bets
    .map((b) => {
      const sum = b.free * RULES.chip + b.own;
      return texts.in(lang).placed(sum, fieldText(state, state.fields[b.field] as Field, lang));
    })
    .join(" ");
}

function why(state: Readonly<State>, me: Readonly<Player>, lang: Lang): string {
  const text = texts.in(lang);
  const lines: string[] = [];
  if (state.fields[state.won]?.authors.includes(me.seat)) lines.push(text.yourGuessWon);
  if (me.bets.some((b) => b.field === state.won)) lines.push(text.yourBetWon);
  return lines.join(" ") || text.nextTime;
}

export const numberText = (state: Readonly<State>, n: number, lang: Lang): string =>
  format(n, questionNow(state), lang);

const format = (n: number, q: ReturnType<typeof questionOf>, lang: Lang) => (q.year ? String(n) : grouped(lang, n));

export const fieldText = (state: Readonly<State>, f: Readonly<Field>, lang: Lang): string =>
  f.value === null ? texts.in(lang).allTooHigh : numberText(state, f.value, lang);

/** Two players can have the same name. */
export function nameOf(state: Readonly<State>, seat: number, lang: Lang): string {
  const name = playerAt(state, seat)?.name ?? "";
  const twice = state.players.filter((p) => p.name === name).length > 1;
  return twice ? `${name} (${colorName(seat, lang)})` : name;
}
