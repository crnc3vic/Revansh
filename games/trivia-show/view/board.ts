import { type Lang, seatLook, shapePath } from "@gamerr/kit";
import {
  beats,
  clock,
  inDuel,
  isRight,
  NOBODY,
  nameOf,
  type Player,
  playerOf,
  type Question,
  roundOf,
  rounds,
  type State,
  stakes,
  total,
} from "../sim/index.ts";
import type { Text } from "../text/en.ts";
import { texts } from "../text/index.ts";
import { places } from "./space.ts";
import "./board.css";

/** Everything that people read: the question board, and a plate for each player. */
export class Board {
  readonly root = el("div", "bk");
  private readonly face = el("div", "bk-board");
  private readonly clock = el("div", "bk-clock");
  private readonly plates = new Map<number, Plate>();
  private readonly lang: Lang;
  private readonly text: Text;
  private key = "";

  constructor(state: Readonly<State>, lang: Lang) {
    this.lang = lang;
    this.text = texts.in(lang);
    this.root.append(this.face, this.clock);
    const { x, gap } = places(state.players.length);
    this.root.style.setProperty("--w", `${Math.min(280, gap * 100 - 14)}px`);
    this.root.classList.toggle("many", state.players.length > 5);
    state.players.forEach((p, i) => {
      const plate = new Plate(p, nameOf(state, p.seat, lang), this.text, 960 + (x[i] as number) * 100);
      this.plates.set(p.seat, plate);
      this.root.append(plate.root);
    });
  }

  update(state: Readonly<State>): void {
    const at = beats(state);
    const stage =
      state.phase !== "reveal" ? 0 : state.t < at.right ? 1 : state.t < at.calls ? 2 : state.t < at.points ? 3 : 4;
    // The board is built anew only when it says something else.
    const key = `${state.phase}/${state.round}/${state.asked}/${stage}/${state.topic}/${state.duels}`;
    if (key !== this.key) {
      this.key = key;
      this.face.className = `bk-board ${state.phase} s${stage}`;
      this.face.replaceChildren(...this.content(state, stage));
    }
    const left = Math.ceil(clock(state)?.left ?? 99);
    setText(this.clock, left <= 5 ? String(left) : "");
    const best = Math.max(...state.players.map((p) => p.score));
    // Scores have already changed in the simulation. The plates wait for the right moment.
    const hidden = state.phase === "reveal" && stage < 4;
    for (const p of state.players) {
      const plate = this.plates.get(p.seat) as Plate;
      plate.update(state, p, stage, hidden, p.score === best && state.asked > 1);
    }
  }

  private content(state: Readonly<State>, stage: number): Node[] {
    const { text } = this;
    switch (state.phase) {
      case "title":
        return this.title(state);
      case "pick": {
        const { picker } = state;
        const line = el("h2", "bk-line", icon(picker), text.picksTopic(nameOf(state, picker, this.lang)));
        const tiles = state.offer.map((topic) =>
          el("li", state.topic === topic ? "on" : state.topic ? "off" : "", text.topics[topic]),
        );
        return [el("p", "bk-small", text.rounds[roundOf(state).name]), line, el("ol", "bk-topics", ...tiles)];
      }
      case "end":
      case "over": {
        const winner = playerOf(state, state.winner ?? 0) as Player;
        return [
          el("p", "bk-small", text.brightest),
          el("h1", "bk-winner", icon(winner.seat), nameOf(state, winner.seat, this.lang)),
          el("p", "bk-sub", text.points(winner.score)),
        ];
      }
      default:
        return this.question(state, stage);
    }
  }

  private title(state: Readonly<State>): Node[] {
    const { text } = this;
    if (inDuel(state)) {
      const names = state.duel.map((seat) => el("span", "bk-who", icon(seat), nameOf(state, seat, this.lang)));
      return [el("p", "bk-small", text.tie), el("h1", "", ...names), el("p", "bk-sub", text.firstRightWins)];
    }
    const { name: key, worth } = roundOf(state);
    const name = text.rounds[key];
    const last = worth > 1;
    const count = state.round + 1 < rounds(state).length || !last ? text.round(state.round + 1) : text.countsDouble;
    if (state.topic) return [el("p", "bk-small", name), el("h1", "", text.topics[state.topic])];
    return [
      el("p", "bk-small", last ? text.holdOn : count),
      el("h1", "", name),
      el("p", "bk-sub", last ? count : state.only ? text.topics[state.only] : text.motto),
    ];
  }

  private question(state: Readonly<State>, stage: number): Node[] {
    const { text } = this;
    const { text: words, topic, level, options, right } = state.question as Question;
    const { right: worth, good } = stakes(state);
    const top = el("div", "bk-top");
    if (state.phase === "call")
      top.append(el("strong", "bk-ask", inDuel(state) ? text.whoTakesIt : text.callPays(good)));
    else if (inDuel(state)) top.append(el("span", "", text.tieBreak), el("strong", "", text.firstRightWins));
    else
      top.append(
        el("span", "", `${text.topics[topic]} · ${text.levels[level]}`),
        el(
          "span",
          "bk-prize",
          el("strong", "", String(worth)),
          ` ${text.forRight}`,
          el("strong", "", String(good)),
          ` ${text.forGoodCall}`,
        ),
      );
    const tiles = options.map((option, i) => {
      const chips = el("span", "bk-chips");
      if (stage > 0) {
        const fans = state.players.filter((p) => p.answer === i);
        chips.append(...fans.map((p) => icon(p.seat)));
        chips.classList.toggle("tight", fans.length > 3);
      }
      const mark = stage < 2 ? "" : i === right ? "right" : "wrong";
      return el("li", mark, el("span", "bk-option", option), chips);
    });
    const list = el("ol", "bk-options", ...tiles);
    if (state.phase === "read") list.classList.add("hidden");
    return [top, el("h2", `bk-question${words.length > 56 ? " long" : ""}`, words), list];
  }
}

class Plate {
  readonly root: HTMLElement;
  private readonly score = el("strong", "bk-score");
  private readonly note = el("div", "bk-note");
  private readonly gain = el("div", "bk-gain");
  private readonly text: Text;
  private shown: number;
  private noteKey = "";

  constructor(p: Readonly<Player>, name: string, text: Text, x: number) {
    this.text = text;
    this.shown = p.score;
    this.root = el(
      "div",
      "bk-plate",
      this.note,
      this.gain,
      el("div", "bk-name", icon(p.seat), el("span", "", name)),
      this.score,
    );
    this.root.style.left = `${x}px`;
    this.root.style.setProperty("--c", seatLook(p.seat).color);
  }

  update(state: Readonly<State>, p: Readonly<Player>, stage: number, hidden: boolean, leads: boolean): void {
    const goal = hidden ? p.score - total(p) : p.score;
    const gap = goal - this.shown;
    if (gap !== 0) this.shown += Math.sign(gap) * Math.min(Math.abs(gap), Math.max(1, Math.ceil(Math.abs(gap) / 9)));
    setText(this.score, String(this.shown));
    if (!hidden) this.root.classList.toggle("first", leads);
    const asking = state.phase === "answer" || state.phase === "call";
    const key = asking
      ? p.answer === null
        ? "thinking"
        : "in"
      : stage >= 3 && p.call !== NOBODY && p.call >= 0
        ? `call${stage}${p.call}`
        : "";
    if (key !== this.noteKey) {
      this.noteKey = key;
      this.note.className = `bk-note ${key.replace(/\d+/, "")}`;
      if (key === "in") this.note.replaceChildren(this.text.lockedIn);
      else if (key.startsWith("call")) {
        const target = playerOf(state, p.call);
        const good = target ? !isRight(state, target) || inDuel(state) : false;
        this.note.classList.add(good ? "good" : "bad");
        this.note.replaceChildren(inDuel(state) ? this.text.backs : this.text.doubts, icon(p.call));
      } else this.note.replaceChildren();
    }
    const points = total(p);
    const show = stage === 4 && points !== 0;
    setText(this.gain, show ? `${points > 0 ? "+" : "−"}${Math.abs(points)}` : "");
    this.gain.className = `bk-gain${show ? (points > 0 ? " up" : " down") : ""}`;
  }
}

function el(tag: string, className: string, ...children: (Node | string)[]): HTMLElement {
  const made = document.createElement(tag);
  if (className) made.className = className;
  made.append(...children);
  return made;
}

function setText(node: HTMLElement, value: string): void {
  if (node.textContent !== value) node.textContent = value;
}

function icon(seat: number): Element {
  const ns = "http://www.w3.org/2000/svg";
  const { color, ink, shape } = seatLook(seat);
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", shapePath(shape));
  path.setAttribute("fill", color);
  path.setAttribute("stroke", ink);
  path.setAttribute("stroke-width", "1.6");
  path.setAttribute("stroke-linejoin", "round");
  svg.append(path);
  return svg;
}
