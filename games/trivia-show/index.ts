import { defineGame, type Lang, type Layout } from "@gamerr/kit";
import { bot } from "./bots.ts";
import {
  answerId,
  beats,
  callId,
  create,
  inDuel,
  isRight,
  mayAnswer,
  mayCall,
  NOBODY,
  nameOf,
  optionsIn,
  type Player,
  pickId,
  playerOf,
  result,
  type State,
  settling,
  stakes,
  step,
  targets,
  total,
  UNDECIDED,
} from "./sim/index.ts";
import { OPTIONS } from "./sim/rules.ts";
import { texts } from "./text/index.ts";

export default defineGame<State>({
  id: "trivia-show",
  texts,
  players: { min: 2, max: 8 },
  fillTo: 4,
  kind: "quiz",
  minutes: 6,
  color: "#e9b44c",
  options: OPTIONS,
  create,
  step,
  result,
  bot,
  controls,
  shown: (state) => state.shown,
  loadView: () => import("./view/index.ts"),
});

const wait = (title: string, text?: string): Layout => ({ kind: "wait", title, ...(text ? { text } : {}) });
const signed = (points: number) => (points > 0 ? `+${points}` : `${points}`);

function controls(state: Readonly<State>, seat: number, lang: Lang): Layout {
  const text = texts.in(lang);
  const me = playerOf(state, seat);
  if (!me) return wait(text.watching);
  switch (state.phase) {
    case "pick":
      if (seat !== state.picker) return wait(text.topicTime, text.lastPlacePicks);
      return {
        kind: "choices",
        id: pickId(state),
        title: text.pickTopic,
        options: state.offer.map((topic) => text.topics[topic]),
        ...(state.topic ? { picked: state.offer.indexOf(state.topic) } : {}),
      };
    case "read": {
      if (inDuel(state)) return wait(mayAnswer(state, seat) ? text.beFirst : text.whoTakesIt, text.eyesOnTvLine);
      const { right, good } = stakes(state);
      return wait(text.eyesOnTv, text.worth(right, good));
    }
    case "answer":
    case "call":
      return play(state, me, lang);
    case "reveal":
      return state.t < beats(state).right ? wait(text.eyesOnTv) : outcome(state, me, lang);
    case "end":
    case "over":
      return state.winner === seat ? wait(text.youWin) : wait(text.points(me.score), text.whatAShow);
    default:
      return wait(text.points(me.score), text.eyesOnTvLine);
  }
}

function play(state: Readonly<State>, me: Readonly<Player>, lang: Lang): Layout {
  const text = texts.in(lang);
  const options = optionsIn(state, lang);
  const open = state.phase === "answer" && me.answer === null;
  if (mayAnswer(state, me.seat) && (open || (me.answer !== null && settling(state, me)))) {
    return {
      kind: "choices",
      id: answerId(state),
      title: inDuel(state) ? text.firstRightWins : text.yourAnswer,
      options,
      look: "grid",
      ...(me.answer === null ? {} : { picked: me.answer }),
    };
  }
  if (mayAnswer(state, me.seat) && settling(state, me)) return wait(text.tooLate, text.stillCall);
  if (mayCall(state, me.seat) && me.call === UNDECIDED) {
    const { good, bad } = stakes(state);
    const risk = Math.min(bad, me.score);
    const rivals = targets(state, me.seat);
    return {
      kind: "choices",
      id: callId(state),
      title: inDuel(state) ? text.whoWins : text.whoIsWrong(good, risk),
      options: [
        inDuel(state) ? text.noIdea : text.nobody,
        ...rivals.map((s) => ({ text: nameOf(state, s, lang), seat: s })),
      ],
      look: rivals.length > 4 ? "grid" : "list",
    };
  }
  const mine = me.answer === null ? text.noAnswer : (options[me.answer] as string);
  if (!mayCall(state, me.seat)) return wait(mine, text.lockedInLine);
  if (inDuel(state)) return wait(me.call === NOBODY ? text.noIdea : nameOf(state, me.call, lang), text.fingersCrossed);
  return wait(mine, me.call === NOBODY ? text.trustAll : text.youDoubt(nameOf(state, me.call, lang)));
}

function outcome(state: Readonly<State>, me: Readonly<Player>, lang: Lang): Layout {
  const text = texts.in(lang);
  if (inDuel(state)) {
    if (state.winner === null) return wait(text.stillTie, text.oneMore);
    return wait(state.winner === me.seat ? text.youDidIt : text.takesIt(nameOf(state, state.winner, lang)));
  }
  const verdict = isRight(state, me)
    ? text.right
    : text.itWas(optionsIn(state, lang)[state.question?.right ?? 0] as string);
  if (state.t < beats(state).points) return wait(verdict);
  const { call, doubts } = me.won;
  const story = [
    call > 0 ? text.goodCall(nameOf(state, me.call, lang)) : "",
    call < 0 ? text.badCall(nameOf(state, me.call, lang), -call) : "",
    doubts > 0 ? text.doubtersPaid(doubts) : "",
  ];
  return wait(signed(total(me)), [verdict.replace(/([^!?.])$/, "$1."), ...story].filter(Boolean).join(" "));
}
