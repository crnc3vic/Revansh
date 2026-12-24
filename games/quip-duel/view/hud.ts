import { type Lang, type Seat, seatIcon, seatLook } from "@gamerr/kit";
import { endingFor, nameOf, roundName } from "../phone.ts";
import {
  choicesFor,
  type Duel,
  duelNow,
  type Entry,
  isSetRound,
  playerAt,
  type State,
  times,
  voteTime,
  writeTime,
} from "../sim/index.ts";
import type { Text } from "../text/en.ts";
import { answerAt, NAME_AT, PAY_AT, VOTES_AT } from "../timing.ts";
import "./hud.css";

/** Middle of each answer in pixels, for two and for three of them. The writers stand left of the middle. */
export const columnsFor = (count: number): number[] => (count > 2 ? [381, 960, 1539] : [521, 1399]);
export const perchFor = (count: number): number => (count > 2 ? -170 : -260);

/** All text on the TV. It is rebuilt only when a part begins; in between, classes change. */
export class Hud {
  readonly root = el("div", "qd-hud");
  private readonly top = el("div", "qd-top");
  private readonly clock = el("div", "qd-clock");
  private readonly bar = el("div", "qd-bar");
  private readonly board = el("div", "qd-board");
  private readonly middle = el("div", "qd-middle");
  private readonly crowd = el("div", "qd-crowd");
  private readonly plates = new Map<number, { root: HTMLElement; score: HTMLElement; plus: HTMLElement }>();
  private readonly text: Text;
  private readonly lang: Lang;
  private papers: HTMLElement[] = [];
  private tally: HTMLElement | null = null;
  private shown = "";
  private tick = -1;

  constructor(seats: readonly Seat[], text: Text, lang: Lang) {
    this.text = text;
    this.lang = lang;
    this.root.append(this.top, this.bar, this.board, this.middle, this.crowd, this.clock);
    for (const { id, name } of seats) {
      const score = el("strong", "", "0");
      const plus = el("em", "");
      const root = el("div", "qd-plate", seatIcon(id), el("span", "qd-name", name), score, plus);
      root.style.setProperty("--c", seatLook(id).color);
      this.plates.set(id, { root, score, plus });
      this.root.append(root);
    }
    if (seats.length > 6) this.root.classList.add("crowded");
    this.root.style.setProperty("--plate", `${Math.min(290, Math.floor(1728 / seats.length) - 12)}px`);
  }

  /** Puts a player's name under their gull. */
  place(seat: number, x: number): void {
    const plate = this.plates.get(seat);
    if (plate) plate.root.style.transform = `translateX(${x.toFixed(1)}px)`;
  }

  /** Returns true once for each of the last five seconds. */
  update(state: Readonly<State>): boolean {
    const { phase, age } = state;
    const result = phase === "result";
    this.root.classList.toggle("counted", result && age >= VOTES_AT);
    this.root.classList.toggle("named", result && age >= NAME_AT);
    this.root.classList.toggle("paid", result && age >= PAY_AT);
    const key = `${phase}${state.round}-${state.at}`;
    if (key !== this.shown) {
      this.shown = key;
      this.root.dataset.phase = phase;
      this.root.classList.toggle("sets", duelNow(state).lines > 1 && duelNow(state).entries.length > 3);
      this.build(state);
    }
    const duel = duelNow(state);
    this.papers.forEach((paper, i) => {
      paper.classList.toggle("in", phase !== "read" || age >= answerAt(state, duel, i));
    });
    if (this.tally) {
      const seats = [...state.players.map((p) => p.seat), ...state.audience];
      const can = seats.filter((seat) => choicesFor(state, seat).length > 0).length;
      const votes = duel.entries.reduce((sum, e) => sum + e.votes.length, 0);
      setText(this.tally, this.text.votes(votes, Math.max(votes, can)));
    }
    setText(this.crowd, state.audience.length > 0 ? this.text.audience(state.audience.length) : "");
    const paid = !result || age >= PAY_AT;
    for (const p of state.players) {
      const plate = this.plates.get(p.seat);
      if (!plate) continue;
      const gained = result ? (duel.entries.find((e) => e.seat === p.seat)?.points ?? 0) : 0;
      setText(plate.score, String(paid ? p.score : p.score - gained));
      const plus = result && paid && gained > 0;
      if (plus) setText(plate.plus, `+${gained}`);
      plate.plus.classList.toggle("show", plus);
    }
    return this.time(state);
  }

  private time(state: Readonly<State>): boolean {
    const total = state.phase === "write" ? writeTime(state) : state.phase === "vote" ? voteTime(state) : 0;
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
    const { phase } = state;
    const { text } = this;
    const duel = duelNow(state);
    const pays = text.paysTimes(times(state));
    this.top.replaceChildren(
      el("span", "", roundName(state, text)),
      ...(phase !== "intro" && times(state) > 1 ? [el("b", "", pays)] : []),
    );
    this.papers = [];
    this.tally = null;
    this.board.textContent = duel.prompt;
    this.board.classList.toggle("long", duel.prompt.length > 62);
    switch (phase) {
      case "intro":
        this.middle.replaceChildren(
          el("h2", "qd-call", roundName(state, text)),
          ...(times(state) > 1 ? [el("p", "qd-pays", pays)] : []),
        );
        return;
      case "write":
        this.middle.replaceChildren(
          el("h2", "qd-call small", text.writeNow),
          el("p", "qd-pays", isSetRound(state) ? text.writeThree : text.writeSomethingFunny),
        );
        return;
      case "read":
      case "vote":
      case "result":
        this.papers = duel.entries.map((e, i) => this.paper(duel, e, i));
        if (phase === "vote") this.tally = el("span", "", "");
        this.middle.replaceChildren(
          ...this.papers,
          ...(this.tally ? [el("div", "qd-vote", el("strong", "", text.voteNow), this.tally)] : []),
          ...(phase === "result" ? this.outcome(state, duel) : []),
        );
        return;
      case "scores": {
        const order = [...state.players].sort((a, b) => b.score - a.score);
        this.middle.replaceChildren(
          el("h2", "qd-heading", text.standings),
          el(
            "div",
            "qd-table",
            ...order.map((p) => {
              const place = order.filter((o) => o.score > p.score).length + 1;
              return el(
                "div",
                place === 1 ? "first" : "",
                el("b", "", `${place}.`),
                seatIcon(p.seat),
                el("span", "", p.name),
                el("strong", "", String(p.score)),
              );
            }),
          ),
        );
        return;
      }
      case "over":
        this.middle.replaceChildren();
    }
  }

  private paper(duel: Readonly<Duel>, e: Readonly<Entry>, i: number): HTMLElement {
    const three = duel.entries.length > 2;
    const longest = Math.max(0, ...e.lines.map((line) => line.length));
    const size =
      duel.lines > 1 && duel.entries.length > 3
        ? "set"
        : duel.lines > 1
          ? three && longest > 15
            ? "tiny"
            : "small"
          : longest > (three ? 22 : 30)
            ? "small"
            : "";
    const lines = e.lines.length > 0 ? e.lines.map((line) => el("p", "", line)) : [el("p", "none", this.text.noAnswer)];
    const paper = el("div", `qd-paper ${size}`, ...lines);
    if (e.reheated && e.lines.length > 0) paper.append(el("i", "", this.text.reheated));
    this.stand(paper, duel, i);
    return paper;
  }

  /** What everybody waits for: how many votes, from whom, and who wrote it. */
  private outcome(state: Readonly<State>, duel: Readonly<Duel>): HTMLElement[] {
    const ending = endingFor(duel, this.text);
    const most = Math.max(...duel.entries.map((e) => e.percent));
    const infos = duel.entries.map((e, i) => {
      const players = e.votes.filter((seat) => playerAt(state, seat));
      const guests = e.votes.length - players.length;
      const info = el(
        "div",
        `qd-info ${e.percent === most && most > 0 && duel.ending !== "tied" ? "won" : ""}`,
        el(
          "div",
          "qd-sum",
          el("strong", "", duel.open.length > 0 ? `${e.percent}%` : "0"),
          ...(e.points > 0 ? [el("em", "", `+${e.points}`)] : []),
        ),
        el("div", "qd-writer", seatIcon(e.seat), el("span", "", nameOf(state, e.seat, this.lang))),
        el(
          "div",
          "qd-voters",
          ...players.map(seatIcon),
          ...(guests > 0 ? [el("span", "", this.text.audience(guests))] : []),
        ),
      );
      this.stand(info, duel, i);
      return info;
    });
    return [...infos, ...(ending ? [el("div", `qd-ending ${duel.ending}`, ending)] : [])];
  }

  private stand(node: HTMLElement, duel: Readonly<Duel>, i: number): void {
    const count = duel.entries.length;
    if (duel.lines > 1 && count > 3) {
      // Up to eight sets, in one row or two.
      const across = count > 4 ? 4 : count;
      const row = Math.floor(i / across);
      const inRow = Math.min(across, count - row * across);
      node.style.setProperty("--x", `${960 + ((i % across) - (inRow - 1) / 2) * 434}px`);
      node.style.setProperty("--y", `${count > 4 ? 282 + row * 208 : 330}px`);
      node.style.setProperty("--w", "420px");
      const longest = Math.max(...(duel.entries[i] as Entry).lines.map((line) => line.length));
      node.style.setProperty("--size", `${Math.min(37, Math.floor(SET_LINE / longest))}px`);
      node.classList.add("grid");
      return;
    }
    // A tie of many players makes a decider with more answers than there are crates.
    const middle = count > 3 ? 960 + (i - (count - 1) / 2) * (1740 / count) : (columnsFor(count)[i] as number);
    node.style.setProperty("--x", `${middle}px`);
    node.style.setProperty("--w", `${count > 3 ? Math.floor(1740 / count) - 14 : count > 2 ? 560 : 850}px`);
    node.classList.toggle("three", count === 3);
    node.classList.toggle("many", count > 3);
  }
}

/** Font size times letters that fit on one line of a card in the last round. */
const SET_LINE = 960;

/** Text always goes in as text, never as HTML. */
function el(tag: string, className: string, ...children: (Node | string)[]): HTMLElement {
  const node = document.createElement(tag);
  if (className) node.className = className.trim();
  node.append(...children);
  return node;
}

function setText(node: HTMLElement, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}
