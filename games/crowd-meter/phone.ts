import { colorName, type Lang, type Layout } from "@gamerr/kit";
import { active, duelOpen, type Player, playerAt, questionNow, type State, sideId, slideId } from "./sim/index.ts";
import { wording } from "./sim/questions.ts";
import { RULES } from "./sim/rules.ts";
import { texts } from "./text/index.ts";

const wait = (title: string, text?: string): Layout => ({ kind: "wait", title, ...(text ? { text } : {}) });

export function controls(state: Readonly<State>, seat: number, lang: Lang): Layout {
  const text = texts.in(lang);
  const me = playerAt(state, seat);
  if (!me) return wait(text.watching);
  const now = active(state);
  const mine = me === now;
  const slider = (title: string, button?: string): Layout => ({
    kind: "slider",
    id: slideId(state),
    title,
    value: me.value,
    unit: "%",
    ...(button ? { button } : {}),
  });
  const gained = me.gain > 0 ? `+${me.gain}` : text.noPoints;
  switch (state.phase) {
    case "question":
      return mine
        ? wait(text.yourTurn, text.yourTurnText)
        : wait(text.nextUp(nameOf(state, now.seat, lang)), text.total(me.score));
    case "guess":
      if (me.locked) return wait(text.locked(me.value), text.othersJudge);
      return mine ? slider(text.setNeedle, text.lock) : slider(text.thinkAlong);
    case "noGuess":
      return wait(text.tooSlow);
    case "challenge":
      if (mine) return wait(text.locked(me.value), text.othersJudge);
      if (me.side !== null) return wait(text.sides[me.side] as string, text.lookAtTv);
      return {
        kind: "choices",
        id: sideId(state),
        title: me.moved ? `${text.isItMore(now.value)} ${text.yourIdea(me.value)}.` : text.isItMore(now.value),
        options: text.sides.map((side, i) => ({
          text: side,
          detail: i === 0 || i === 3 ? text.farAway(RULES.rightFar, RULES.far) : text.points(RULES.right),
        })),
        look: "list",
      };
    case "reveal":
      if (!state.paid) return wait(text.lookAtTv);
      return wait(gained, mine ? text.off(Math.abs(me.value - questionNow(state).percent)) : undefined);
    case "scores":
      return wait(text.total(me.score), gained);
    case "duel":
      if (!state.duel.tied.includes(seat)) return wait(text.tie, text.theyPlayOn);
      if (me.locked) return wait(text.locked(me.value));
      if (!duelOpen(state)) return wait(text.tie, text.nearestWins);
      return slider(wording(questionNow(state), lang), text.lock);
    case "duelEnd":
    case "over":
      if (state.duel.winner === null) return wait(text.total(me.score));
      if (state.duel.winner === seat) return wait(text.youWereNearest);
      return wait(text.wasNearest(nameOf(state, state.duel.winner, lang)));
  }
}

/** Two players can have the same name. */
export function nameOf(state: Readonly<State>, seat: number, lang: Lang): string {
  const { name } = playerAt(state, seat) as Player;
  const twice = state.players.filter((p) => p.name === name).length > 1;
  return twice ? `${name} (${colorName(seat, lang)})` : name;
}
