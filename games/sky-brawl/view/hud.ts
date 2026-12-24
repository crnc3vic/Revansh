import { type Seat, seatIcon, seatLook } from "@gamerr/kit";
import { inPlay, leader, lightness, type State, type Wind } from "../sim/index.ts";
import { RULES } from "../sim/rules.ts";
import type { Text } from "../text/en.ts";
import "./hud.css";

const NS = "http://www.w3.org/2000/svg";

interface Card {
  root: HTMLElement;
  points: HTMLElement;
  weight: HTMLElement;
}

/** The wind board, the clock, one card for each player, and one message at a time. */
export class Hud {
  readonly root = element("div", "up-hud");
  private readonly board = element("div", "up-board");
  private readonly clock = element("b", "up-clock");
  private readonly now: Pane;
  private readonly next: Pane;
  private readonly bar = element("i", "up-bar");
  private readonly call = element("div", "up-call");
  private readonly callBig = element("b", "");
  private readonly callSmall = element("span", "");
  private readonly curtain = element("div", "up-curtain");
  private readonly cards: Card[];
  private readonly text: Text;
  private callFor = 0;

  constructor(seats: readonly Seat[], text: Text) {
    this.text = text;
    this.now = pane(text.now);
    this.next = pane(text.next);
    this.next.root.append(this.bar);
    this.board.append(this.now.root, this.clock, this.next.root);
    const row = element("div", "up-cards");
    this.cards = seats.map(({ id, name }) => {
      const root = element("div", "up-card");
      root.style.setProperty("--c", seatLook(id).color);
      const label = element("span", "up-name");
      label.textContent = name;
      const points = element("b", "up-points");
      const weight = element("i", "");
      const track = element("div", "up-weight");
      track.append(weight);
      root.append(seatIcon(id), label, points, brassWeight(), track);
      row.append(root);
      return { root, points, weight };
    });
    this.call.append(this.callBig, this.callSmall);
    this.root.append(this.curtain, this.board, row, this.call);
  }

  say(big: string, small = "", seconds = 1.5, color = "#fff4dc"): void {
    this.callBig.textContent = big;
    this.callSmall.textContent = small;
    this.call.style.setProperty("--c", color);
    replay(this.call, "show");
    this.callFor = seconds;
  }

  update(state: Readonly<State>, dt: number): void {
    if (this.callFor > 0) {
      this.callFor -= dt;
      if (this.callFor <= 0) this.call.classList.remove("show");
    }
    // Hides the change from one roof to the next.
    const closing =
      state.phase === "between" ? 1 - state.clock / 0.35 : state.phase === "ready" ? state.clock / 0.4 - 3 : 0;
    this.curtain.style.opacity = String(Math.min(1, Math.max(0, closing)));

    const left = state.phase === "play" ? Math.max(0, Math.ceil(state.clock)) : 0;
    const late = !state.storm && state.phase === "play" && left <= 10;
    const text = state.storm
      ? this.text.storm
      : state.phase === "ready"
        ? this.text.ready
        : state.phase !== "play"
          ? this.text.time
          : late
            ? String(left)
            : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
    if (this.clock.textContent !== text) this.clock.textContent = text;
    this.clock.classList.toggle("late", late);
    this.clock.classList.toggle("word", state.storm || state.phase !== "play");

    const behind = state.players.some((p) => inPlay(p) && Math.abs(p.x) < 10.5 && p.y > 11.8);
    this.board.classList.toggle("clear", behind);
    show(this.now, state.wind);
    this.next.root.style.visibility = state.storm ? "hidden" : "";
    const known = !state.storm && state.phase === "play" && state.change <= RULES.forecast;
    show(this.next, known ? state.next : null);
    this.next.root.classList.toggle("known", known);
    this.bar.style.transform = `scaleX(${known ? state.change / RULES.forecast : 0})`;

    const first = leader(state);
    state.players.forEach((p, i) => {
      const card = this.cards[i];
      if (!card) return;
      const points = String(p.points);
      if (card.points.textContent !== points) {
        const up = Number(card.points.textContent || 0) < p.points;
        card.points.textContent = points;
        if (up) replay(card.root, "pop");
      }
      card.weight.style.transform = `scaleX(${1 - lightness(p) * 0.92})`;
      card.root.classList.toggle("light", lightness(p) > 0.66 && inPlay(p));
      card.root.classList.toggle("out", !inPlay(p));
      card.root.classList.toggle("first", p === first);
    });
  }
}

/** The kind of weight that a grocer puts on a scale. It says what the bar next to it measures. */
function brassWeight(): Element {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", "up-brass");
  const path = document.createElementNS(NS, "path");
  path.setAttribute("d", "M9 8A4 4 0 1 1 15 8H18L22 22H2L6 8Z");
  path.setAttribute("fill", "#f0b43c");
  svg.append(path);
  return svg;
}

interface Pane {
  root: HTMLElement;
  sign: HTMLElement;
  key: string;
}

function pane(title: string): Pane {
  const root = element("div", "up-pane");
  const label = element("span", "");
  label.textContent = title;
  const sign = element("div", "up-sign");
  root.append(label, sign);
  return { root, sign, key: "?" };
}

function show(p: Pane, wind: Wind | null): void {
  const strength = wind ? Math.min(3, Math.floor(wind.strength)) : 0;
  const key = wind ? `${wind.x},${wind.up},${strength}` : "";
  if (key === p.key) return;
  p.key = key;
  p.sign.replaceChildren(...(wind ? [arrows(wind, strength)] : []));
}

/** One arrow for a breeze, two for a gale, three for the storm. A level line for no wind. */
function arrows(wind: Wind, strength: number): Element {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 96 40");
  const draw = (d: string) => {
    const path = document.createElementNS(NS, "path");
    path.setAttribute("d", d);
    svg.append(path);
  };
  if (strength === 0 || (wind.x === 0 && wind.up === 0)) {
    draw("M26 20H70");
    return svg;
  }
  if (wind.up) {
    for (const x of [30, 66]) draw(`M${x} 35V7M${x - 11} 17L${x} 6L${x + 11} 17`);
    return svg;
  }
  for (let i = 0; i < strength; i++) {
    const x = 48 + (i - (strength - 1) / 2) * 26;
    draw(wind.x > 0 ? `M${x - 9} 5L${x + 9} 20L${x - 9} 35` : `M${x + 9} 5L${x - 9} 20L${x + 9} 35`);
  }
  return svg;
}

function replay(el: HTMLElement, name: string): void {
  el.classList.remove(name);
  void el.offsetWidth;
  el.classList.add(name);
}

function element(tag: string, className: string): HTMLElement {
  const el = document.createElement(tag);
  if (className) el.className = className;
  return el;
}
