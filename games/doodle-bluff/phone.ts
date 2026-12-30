import { inLang, type Lang, type Layout } from "@gamerr/kit";
import {
  artistOf,
  choicesFor,
  drawId,
  duelId,
  duelOpen,
  fallen,
  offersNow,
  type Player,
  payAt,
  pickId,
  playerAt,
  type State,
  secret,
  voteId,
  writeId,
} from "./sim/index.ts";
import { promptOf } from "./sim/prompts.ts";
import { RULES } from "./sim/rules.ts";
import type { Text } from "./text/en.ts";
import { texts } from "./text/index.ts";

const wait = (title: string, text?: string): Layout => ({ kind: "wait", title, ...(text ? { text } : {}) });

export function controls(state: Readonly<State>, seat: number, lang: Lang): Layout {
  const text = texts.in(lang);
  const me = playerAt(state, seat);
  if (!me) return wait(text.watching);
  const artist = artistOf(state) === seat;
  const mySecret = () => inLang(secret(state).words, lang).text;
  switch (state.phase) {
    case "pick":
      if (!artist) return wait(text.getReady, text.picking(nameOf(state, artistOf(state))));
      return {
        kind: "choices",
        id: pickId(state),
        title: text.pick,
        options: offersNow(state).map((id) => inLang(promptOf(id).words, lang).text.toUpperCase()),
      };
    case "draw":
      if (artist) return { kind: "draw", id: drawId(state), title: text.draw, word: mySecret() };
      if (me.sends >= RULES.sends) return me.title ? wait(text.allSent, me.title) : wait(text.enough, text.weWrite);
      return {
        kind: "text",
        id: writeId(state, me),
        title: writeTitle(text, me),
        placeholder: me.title ? text.betterTitle : text.yourTitle,
        maxLength: RULES.maxLength,
        drafts: true,
      };
    case "vote": {
      // The id stays, so the phone keeps the drawing.
      if (artist) return { kind: "draw", id: drawId(state), title: text.drawMore, word: mySecret(), keep: true };
      const choices = choicesFor(state, seat);
      return {
        kind: "choices",
        id: voteId(state),
        title: text.vote,
        options: choices.map((i) => state.cards[i]?.text as string),
        ...(me.vote === null ? {} : { picked: choices.indexOf(me.vote) }),
        look: choices.length > 5 ? "grid" : "list",
      };
    }
    case "reveal": {
      // Nobody reads the result in their hand before the TV shows it.
      if (fallen(state) < state.order.length || state.age < payAt(state)) return wait(text.look);
      const points = me.gained > 0 ? text.points(me.gained) : text.noPoints;
      if (artist) return wait(me.gained > 0 ? text.yourSecret : text.nobodyFound, points);
      if (me.vote === null) return wait(text.tooLate, points);
      return wait(state.cards[me.vote]?.truth ? text.foundIt : text.wrong, points);
    }
    case "duel":
      if (!state.duel.tied.includes(seat)) return wait(text.tieTitle, text.tieWatch);
      if (state.duel.out.includes(seat)) return wait(text.out, text.outText);
      if (!duelOpen(state)) return wait(text.tieReady, text.tieRule);
      return {
        kind: "choices",
        id: duelId(state),
        title: text.tieVote,
        options: state.cards.map((c) => c.text),
      };
    case "duelEnd":
    case "over":
      if (state.duel.count === 0) return wait(text.look);
      if (state.duel.winner === seat) return wait(text.youWin);
      return wait(state.duel.winner === null ? text.nobody : text.gotIt(nameOf(state, state.duel.winner)));
  }
}

const nameOf = (state: Readonly<State>, seat: number | null): string => playerAt(state, seat ?? -1)?.name ?? "";

function writeTitle(text: Text, me: Readonly<Player>): string {
  if (me.refused === "true") return text.tooTrue;
  if (me.refused === "rude") return text.tooRude;
  if (me.refused === "empty") return text.unreadable;
  return me.title ? text.isIn(me.title) : text.write;
}
