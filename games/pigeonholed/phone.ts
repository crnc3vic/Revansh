import { colorName, inLang, type Lang, type Layout } from "@gamerr/kit";
import {
  GUESSES,
  othersOf,
  type Player,
  playerAt,
  type State,
  type Task,
  taskOf,
  writeId,
  writerOf,
} from "./sim/index.ts";
import { questionAt } from "./sim/questions.ts";
import { RULES } from "./sim/rules.ts";
import type { Text } from "./text/en.ts";
import { texts } from "./text/index.ts";
import { payAt } from "./timing.ts";

const wait = (title: string, text?: string): Layout => ({ kind: "wait", title, ...(text ? { text } : {}) });

export function controls(state: Readonly<State>, seat: number, lang: Lang): Layout {
  const text = texts.in(lang);
  const me = playerAt(state, seat);
  if (!me) return wait(text.lookAtTv);
  switch (state.phase) {
    case "write": {
      const writer = writerOf(state) as number;
      if (writer !== seat) return wait(text.isWriting(nameOf(state, writer, lang)), text.aboutOneOfYou);
      return {
        kind: "text",
        id: writeId(state),
        title: state.refused ? text.refused[state.refused] : text.yourTurn,
        placeholder: text.whoIs,
        maxLength: RULES.maxLength,
        drafts: true,
        button: text.useReady,
      };
    }
    case "read":
      return wait(text.lookAtTv);
    case "vote": {
      const task = taskOf(state, me);
      return task ? asking(state, me, task, text, lang) : wait(text.allSent, text.othersVote);
    }
    case "reveal": {
      if (state.age < payAt(state.landings.length)) return wait(text.lookAtTv);
      const next = writerOf(state, state.round + 1) === seat;
      const got = me.guess === null ? text.noGuess : text.youGot(me.got);
      return wait(me.gained > 0 ? text.points(me.gained) : text.noPoints, next ? `${got} ${text.youAreNext}` : got);
    }
    case "over":
      return wait(text.thatIsAll);
  }
}

function asking(state: Readonly<State>, me: Readonly<Player>, task: Task, text: Text, lang: Lang): Layout {
  const word = questionFor(state, lang);
  if (task.kind === "guess")
    return {
      kind: "choices",
      id: task.id,
      title: text.howManyForYou,
      word,
      options: GUESSES.map((g) => ({ text: text.guesses[g], detail: text.pays(RULES.pays[g]) })),
      look: "list",
    };
  const voting = task.kind === "vote";
  const seats = voting ? othersOf(state, me.seat) : state.players.map((p) => p.seat);
  return {
    kind: "choices",
    id: task.id,
    title: !voting ? text.whoGetsMost : me.votes.length === 0 ? text.firstVote : text.secondVote,
    word,
    options: seats.map((seat) => ({
      text: seat === me.seat ? text.me : nameOf(state, seat, lang),
      seat,
      ...(voting && me.votes.includes(seat) ? { detail: text.again } : {}),
    })),
    look: "grid",
  };
}

/** The question of this round in the language of whoever reads it, or in the words of its writer. */
export function questionFor(state: Readonly<State>, lang: Lang): string {
  const { question } = state;
  if (!question) return "";
  return "id" in question ? inLang(questionAt(question.id), lang) : question.text;
}

/** Two players can have the same name. */
export function nameOf(state: Readonly<State>, seat: number, lang: Lang): string {
  const name = playerAt(state, seat)?.name ?? "";
  const twice = state.players.filter((p) => p.name === name).length > 1;
  return twice ? `${name} (${colorName(seat, lang)})` : name;
}
