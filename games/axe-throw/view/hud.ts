import { type Seat, seatLook, shapePath } from "@gamerr/kit";
import { STAGE_HEIGHT, STAGE_WIDTH } from "@gamerr/kit/stage";
import { crown, inPlayoff, isFinale, type State, targetOf, worth } from "../sim/index.ts";
import { RULES } from "../sim/rules.ts";
import type { Text } from "../text/en.ts";
import "./hud.css";

const POPS = 32;
const SVG = "http://www.w3.org/2000/svg";

interface Tile {
  root: HTMLElement;
  score: HTMLElement;
  next: HTMLElement;
}

/** Name of the target, the bell clock, one plate for each player, and numbers that pop up. */
export class Hud {
  readonly root = make("div", "sd-hud");
  private readonly name = make("h2", "");
  private readonly part = make("p", "");
  private readonly clock = make("div", "sd-clock");
  private readonly seconds = make("strong", "");
  private readonly pips = Array.from({ length: RULES.bells }, () => make("i", ""));
  private readonly call = make("div", "sd-call");
  private readonly tiles = new Map<number, Tile>();
  private readonly pops = Array.from({ length: POPS }, () => make("b", "sd-pop"));
  private readonly text: Text;
  private nextPop = 0;
  private callFor = 0;

  constructor(seats: readonly Seat[], text: Text) {
    this.text = text;
    const title = make("div", "sd-title");
    title.append(this.name, this.part);
    const pips = make("div", "sd-pips");
    pips.append(...this.pips);
    this.clock.append(this.seconds, pips);
    const row = make("div", "sd-tiles");
    for (const { id, name } of seats) {
      const root = make("div", "sd-tile");
      const label = make("span", "");
      label.textContent = name;
      const score = make("strong", "");
      const next = make("em", "");
      root.style.setProperty("--c", seatLook(id).color);
      root.append(
        icon(shapePath(seatLook(id).shape), seatLook(id).color, ""),
        score,
        label,
        next,
        icon("M2 20L1 6L7.5 11L12 3L16.5 11L23 6L22 20Z", "#ffcf4d", "sd-crown"),
      );
      this.tiles.set(id, { root, score, next });
      row.append(root);
    }
    this.root.append(make("div", "sd-shade"), title, this.clock, row, ...this.pops, this.call);
  }

  say(text: string, seconds = 1.5): void {
    this.call.textContent = text;
    replay(this.call, "show");
    this.callFor = seconds;
  }

  /** `x` and `y` are in stage pixels. */
  pop(x: number, y: number, text: string, color: string): void {
    const el = this.pops[this.nextPop] as HTMLElement;
    this.nextPop = (this.nextPop + 1) % POPS;
    el.textContent = text;
    el.style.color = color;
    const at = (dy: number, size: number) => `translate(${x}px, ${y + dy}px) scale(${size})`;
    el.getAnimations().forEach((a) => {
      a.cancel();
    });
    el.animate(
      [
        { opacity: 0, transform: at(10, 0.4) },
        { opacity: 1, transform: at(-24, 1.15), offset: 0.15 },
        { opacity: 1, transform: at(-40, 1), offset: 0.7 },
        { opacity: 0, transform: at(-80, 0.9) },
      ],
      { duration: 1300, easing: "ease-out" },
    );
  }

  paid(seat: number): void {
    const tile = this.tiles.get(seat);
    if (tile) replay(tile.root, "paid");
  }

  update(state: Readonly<State>, dt: number): void {
    if (this.callFor > 0) {
      this.callFor -= dt;
      if (this.callFor <= 0) this.call.classList.remove("show");
    }
    const finale = isFinale(state) && !state.playoff;
    setText(this.name, state.playoff ? this.text.playoffName : this.text.targets[targetOf(state).id].name);
    const count = state.order.length;
    const part = count === 1 ? this.text.oneTarget : this.text.target(state.round + 1, count);
    setText(this.part, state.playoff ? this.text.closest : finale ? this.text.doublePoints : part);
    const running = state.phase === "throw" || state.phase === "playoff";
    const left = Math.ceil(Math.max(0, state.clock));
    setText(this.seconds, running ? String(left) : "–");
    this.clock.classList.toggle("soon", running && left <= 3);
    this.pips.forEach((pip, i) => {
      pip.style.visibility = state.playoff ? "hidden" : "";
      pip.classList.toggle("done", state.phase === "table" || i < state.bell);
    });
    const leader = crown(state);
    const times = finale ? RULES.lastTimes : 1;
    for (const p of state.players) {
      const tile = this.tiles.get(p.seat);
      if (!tile) continue;
      let next = 0;
      if (state.phase === "throw") for (const a of state.axes) if (a.seat === p.seat) next += worth(state, a) * times;
      setText(tile.score, String(p.score));
      setText(tile.next, next > 0 ? `+${next}` : "");
      tile.root.classList.toggle("crowned", p.seat === leader);
      tile.root.classList.toggle("out", state.playoff && !inPlayoff(state, p));
    }
  }

  /** Middle of a player's plate in stage pixels. Their axes start there. */
  plateX(index: number): number {
    const step = 204 + 14;
    return STAGE_WIDTH / 2 + (index - (this.tiles.size - 1) / 2) * step;
  }
}

export const toStage = (x: number, y: number): [number, number] => [
  ((x + 1) / 2) * STAGE_WIDTH,
  ((1 - y) / 2) * STAGE_HEIGHT,
];

function make(tag: string, className: string): HTMLElement {
  const el = document.createElement(tag);
  if (className) el.className = className;
  return el;
}

function setText(el: HTMLElement, value: string): void {
  if (el.textContent !== value) el.textContent = value;
}

function replay(el: HTMLElement, className: string): void {
  el.classList.remove(className);
  void el.offsetWidth;
  el.classList.add(className);
}

function icon(d: string, fill: string, className: string): Element {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  if (className) svg.setAttribute("class", className);
  const path = document.createElementNS(SVG, "path");
  path.setAttribute("d", d);
  path.setAttribute("fill", fill);
  path.setAttribute("stroke", "#1a1512");
  path.setAttribute("stroke-width", "1.7");
  path.setAttribute("stroke-linejoin", "round");
  svg.append(path);
  return svg;
}
