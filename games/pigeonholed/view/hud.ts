import { type Lang, type Seat, seatIcon, seatLook } from "@gamerr/kit";
import { el, setText } from "@gamerr/kit/dom";
import { nameOf, questionFor } from "../phone.ts";
import { isLast, type Player, type State, taskOf, voteTime, writerOf } from "../sim/index.ts";
import { RULES } from "../sim/rules.ts";
import type { Text } from "../text/en.ts";
import { guessesAt, landed, payAt } from "../timing.ts";
import "./hud.css";

/** What stands above and below one statue. */
interface Column {
  plate: HTMLElement;
  score: HTMLElement;
  plus: HTMLElement;
  sign: HTMLElement;
  count: HTMLElement;
  guess: HTMLElement;
  tip: HTMLElement;
}

/** All text on the TV. */
export class Hud {
  readonly root = el("div", "ph-hud");
  private readonly board = el("div", "ph-board");
  private readonly middle = el("div", "ph-middle");
  private readonly clock = el("div", "ph-clock");
  private readonly bar = el("div", "ph-bar");
  private readonly columns = new Map<number, Column>();
  private readonly text: Text;
  private readonly lang: Lang;
  private shown = "";
  private tick = -1;

  constructor(seats: readonly Seat[], text: Text, lang: Lang) {
    this.text = text;
    this.lang = lang;
    this.root.append(this.board, this.middle, this.bar, this.clock);
    for (const { id, name } of seats) {
      const score = el("strong", "", "0");
      const plus = el("em");
      const plate = el("div", "ph-plate", seatIcon(id), el("span", "ph-name", name), score, el("i", "", el("b")), plus);
      const count = el("strong", "", "0");
      const guess = el("span", "ph-guess");
      const tip = el("span", "ph-tip");
      const sign = el("div", "ph-sign", count, guess, tip);
      plate.style.setProperty("--c", seatLook(id).color);
      this.columns.set(id, { plate, score, plus, sign, count, guess, tip });
      this.root.append(plate, sign);
    }
    this.root.classList.toggle("crowded", seats.length > 6);
    this.root.style.setProperty("--plate", `${Math.min(290, Math.floor(1728 / seats.length) - 12)}px`);
  }

  /** Puts a player's texts above and below their statue. */
  place(seat: number, x: number): void {
    const column = this.columns.get(seat);
    if (column) for (const node of [column.plate, column.sign]) node.style.transform = `translateX(${x.toFixed(1)}px)`;
  }

  /** Returns true once for each of the last five seconds. */
  update(state: Readonly<State>): boolean {
    const { phase, age, landings } = state;
    const total = landings.length;
    const reveal = phase === "reveal" || phase === "over";
    const paid = phase === "over" || (reveal && age >= payAt(total));
    this.root.classList.toggle("guessed", phase === "over" || (reveal && age >= guessesAt(total)));
    this.root.classList.toggle("paid", paid);
    const key = `${phase}${state.round}`;
    if (key !== this.shown) {
      this.shown = key;
      this.root.dataset.phase = phase;
      this.build(state);
    }
    const down = phase === "over" ? total : landed(total, age);
    for (const p of state.players) {
      const column = this.columns.get(p.seat);
      if (!column) continue;
      setText(column.score, String(paid || !reveal ? p.score : p.score - p.gained));
      if (paid && p.gained > 0) setText(column.plus, `+${p.gained}`);
      column.plate.classList.toggle("plus", paid && p.gained > 0);
      column.plate.classList.toggle("done", phase === "vote" && taskOf(state, p) === null);
      if (reveal) setText(column.count, String(landings.slice(0, down).filter((s) => s === p.seat).length));
    }
    return this.time(state);
  }

  private time(state: Readonly<State>): boolean {
    const total = state.phase === "write" ? RULES.write : state.phase === "vote" ? voteTime(state) : 0;
    const left = Math.max(0, state.clock);
    this.bar.style.transform = `scaleX(${total > 0 ? (left / total).toFixed(4) : 0})`;
    const seconds = total > 0 && left <= 10 && left > 0 ? Math.ceil(left) : -1;
    if (seconds === this.tick) return false;
    this.tick = seconds;
    this.clock.classList.toggle("show", seconds > 0);
    if (seconds > 0) setText(this.clock, String(seconds));
    return seconds > 0 && seconds <= 5;
  }

  private build(state: Readonly<State>): void {
    const { text, lang } = this;
    const { phase, question } = state;
    const round = isLast(state) ? text.lastRound : text.roundOf(state.round + 1, state.rounds);
    const words = questionFor(state, lang);
    const by = question && "by" in question ? text.askedBy(nameOf(state, question.by, lang)) : "";
    this.board.replaceChildren(el("small", "", [round, by].filter(Boolean).join(" · ")), el("p", "", words));
    this.board.classList.toggle("long", words.length > 52);
    this.middle.replaceChildren();
    if (phase === "write")
      this.middle.append(
        el("small", "", round),
        el("h2", "", text.isWriting(nameOf(state, writerOf(state) as number, lang))),
        el("p", "", text.aboutOneOfYou),
      );
    if (phase === "vote") this.middle.append(el("p", "", isLast(state) ? text.bonusRound : text.voteNow));
    if (phase === "reveal") for (const p of state.players) this.sign(p);
  }

  /** What a player said, and whether it was right. The marks show once the points are paid. */
  private sign(p: Readonly<Player>): void {
    const column = this.columns.get(p.seat);
    if (!column) return;
    const right = p.guess === p.truth;
    column.guess.className = `ph-guess ${right ? "right" : "wrong"}`;
    column.guess.replaceChildren(p.guess ? this.text.guesses[p.guess] : "–", el("b"));
    column.tip.className = `ph-tip ${p.tipRight ? "right" : "wrong"}`;
    column.tip.replaceChildren(...(p.tip === null ? [] : [seatIcon(p.tip), el("b")]));
  }
}
