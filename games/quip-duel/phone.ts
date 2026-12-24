import { colorName, type Lang, type Layout } from "@gamerr/kit";
import {
  choicesFor,
  type Duel,
  duelNow,
  type Entry,
  inDecider,
  isSetRound,
  playerAt,
  type State,
  type Task,
  taskOf,
  voteId,
  voteOf,
} from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";
import type { Text } from "./text/en.ts";
import { texts } from "./text/index.ts";
import { NAME_AT, PAY_AT } from "./timing.ts";

const wait = (title: string, text?: string): Layout => ({ kind: "wait", title, ...(text ? { text } : {}) });

/** For players, and for the audience, which has a seat but no place in `state.players`. */
export function controls(state: Readonly<State>, seat: number, lang: Lang): Layout {
  const text = texts.in(lang);
  const me = playerAt(state, seat);
  const duel = duelNow(state);
  const mine = duel.entries.find((e) => e.seat === seat);
  switch (state.phase) {
    case "intro":
      if (!me) return wait(roundName(state, text), text.theyWrite);
      return wait(
        roundName(state, text),
        inDecider(state) ? text.oneLine : isSetRound(state) ? text.oneSet : text.twoPrompts,
      );
    case "write": {
      if (!me) return wait(text.youVoteSoon, text.theyWrite);
      const task = taskOf(state, seat);
      if (task) return writing(task, text);
      return duel.entries.length > 0 && state.duels.some((d) => d.entries.some((e) => e.seat === seat))
        ? wait(text.allSent, text.othersWrite)
        : wait(text.youVoteSoon, text.theyWrite);
    }
    case "read":
      return mine ? wait(text.yoursIsUp, text.sayNothing) : wait(text.lookAtTv);
    case "vote": {
      const choices = choicesFor(state, seat);
      if (choices.length === 0) return mine ? wait(text.yoursIsUp, text.sayNothing) : wait(text.lookAtTv);
      const picked = choices.indexOf(voteOf(duel, seat));
      return {
        kind: "choices",
        id: voteId(state),
        title: duel.entries.length > 2 ? text.whichIsFunniest : text.whichIsFunnier,
        word: duel.prompt,
        options: choices.map((i) => {
          const [first = "", ...rest] = (duel.entries[i] as Entry).lines;
          return rest.length > 0 ? { text: first, detail: rest.join(" / ") } : first;
        }),
        ...(picked < 0 ? {} : { picked }),
        look: "list",
      };
    }
    case "result": {
      if (state.age < (mine ? PAY_AT : NAME_AT)) return wait(text.lookAtTv);
      if (mine) {
        const lost = mine.points === 0 && (duel.ending === "sweep" || duel.ending === "alone");
        return wait(
          mine.points > 0 ? text.points(mine.points) : text.noPoints,
          lost ? undefined : endingFor(duel, text),
        );
      }
      const liked = duel.entries[voteOf(duel, seat)];
      return liked ? wait(text.voteIsIn, text.youLiked([nameOf(state, liked.seat, lang)])) : wait(text.lookAtTv);
    }
    case "scores":
      return me ? wait(text.total(me.score), roundName(state, text)) : wait(text.lookAtTv);
    case "over":
      return wait(text.thatIsAll);
  }
}

function writing({ duel, entry, id }: Task, text: Text): Layout {
  return {
    kind: "text",
    id,
    ...(entry.refused ? { title: text.refused[entry.refused] } : {}),
    word: duel.prompt,
    ...(entry.lines.length > 0 ? { cards: entry.lines.map((line, i) => ({ key: String(i), face: line })) } : {}),
    placeholder: duel.lines > 1 ? text.yourLine(entry.lines.length + 1, duel.lines) : text.yourAnswer,
    maxLength: duel.lines > 1 ? RULES.maxLine : RULES.maxLength,
    drafts: true,
    button: text.reheat,
  };
}

export function roundName(state: Readonly<State>, text: Text): string {
  if (inDecider(state)) return text.decider;
  return isSetRound(state) ? text.lastRound : text.roundOf(state.round + 1, state.rounds);
}

/** What was special about a duel, or an empty text. */
export function endingFor(duel: Readonly<Duel>, text: Text): string {
  return duel.ending === null || duel.ending === "won" ? "" : text.endings[duel.ending];
}

/** Two players can have the same name. */
export function nameOf(state: Readonly<State>, seat: number, lang: Lang): string {
  const name = playerAt(state, seat)?.name ?? "";
  const twice = state.players.filter((p) => p.name === name).length > 1;
  return twice ? `${name} (${colorName(seat, lang)})` : name;
}
