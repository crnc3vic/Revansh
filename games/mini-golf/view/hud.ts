import { type Seat, seatLook, shapePath } from "@gamerr/kit";
import { STAGE_HEIGHT, STAGE_WIDTH } from "@gamerr/kit/stage";
import { holeOf, isPlaying, type State, times } from "../sim/index.ts";
import type { Text } from "../text/en.ts";
import "./hud.css";

const POPS = 24;
const CROWN = "M2 20L1 6L7.5 11L12 3L16.5 11L23 6L22 20Z";

interface Tile {
  root: HTMLElement;
  score: HTMLElement;
}

/** One cloth label for each player, the clock, the card before a hole and the table after it. */
export class Hud {
  readonly root = make("div", "sg-hud");
  private readonly tiles = new Map<number, Tile>();
  private readonly clock = make("div", "sg-clock sg-label");
  private readonly name = make("div", "sg-name sg-label");
  private readonly part = make("p", "");
  private readonly title = make("h2", "");
  private readonly tip = make("h3", "");
  private readonly call = make("div", "sg-call");
  private readonly table = make("div", "sg-table sg-label");
  private readonly pops = Array.from({ length: POPS }, () => make("b", "sg-pop"));
  private readonly seats: readonly Seat[];
  private readonly text: Text;
  private nextPop = 0;
  private callFor = 0;
  private phase = "";

  constructor(seats: readonly Seat[], text: Text) {
    this.text = text;
    this.seats = seats;
    const row = make("div", "sg-tiles");
    for (const { id, name } of seats) {
      const root = make("div", "sg-tile sg-label");
      root.style.setProperty("--c", seatLook(id).color);
      const score = make("strong", "");
      const label = make("span", "");
      label.textContent = name;
      root.append(sign(id), score, label, icon(CROWN, "#ffd257", "sg-crown"));
      this.tiles.set(id, { root, score });
      row.append(root);
    }
    const card = make("div", "sg-card sg-label");
    card.append(this.part, this.title, this.tip);
    this.root.append(make("div", "sg-shade"), row, this.clock, this.name, card, this.table, ...this.pops, this.call);
  }

  say(text: string, seconds = 1): void {
    this.call.textContent = text;
    replay(this.call, "show");
    this.callFor = seconds;
  }

  /** `x` and `y` run from -1 to 1 across the stage, as the camera gives them. */
  pop(x: number, y: number, text: string, color: string): void {
    const el = this.pops[this.nextPop] as HTMLElement;
    this.nextPop = (this.nextPop + 1) % POPS;
    el.textContent = text;
    el.style.color = color;
    const [left, top] = [((x + 1) / 2) * STAGE_WIDTH, ((1 - y) / 2) * STAGE_HEIGHT];
    const at = (up: number, size: number) => `translate(${left}px, ${top - up}px) scale(${size})`;
    for (const a of el.getAnimations()) a.cancel();
    el.animate(
      [
        { opacity: 0, transform: at(0, 0.4) },
        { opacity: 1, transform: at(50, 1.2), offset: 0.15 },
        { opacity: 1, transform: at(70, 1), offset: 0.7 },
        { opacity: 0, transform: at(110, 0.9) },
      ],
      { duration: 1400, easing: "ease-out" },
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
    if (state.phase !== this.phase) {
      this.phase = state.phase;
      this.root.dataset.phase = state.phase;
      const hole = this.text.holes[holeOf(state).id];
      const at = [state.hole + 1, state.order.length] as const;
      setText(this.title, hole.name);
      setText(this.tip, hole.tip);
      setText(this.part, state.playoff ? this.text.tied : this.text.hole(...at));
      setText(
        this.name,
        state.playoff ? hole.name : times(state) > 1 ? this.text.holeDouble(...at) : this.text.hole(...at),
      );
      if (state.phase === "table") this.standings(state);
    }
    const running = state.phase === "play";
    const left = Math.ceil(Math.max(0, state.clock));
    setText(this.clock, running ? String(left) : "–");
    this.clock.classList.toggle("soon", running && left <= 10);
    for (const p of state.players) {
      const tile = this.tiles.get(p.seat);
      if (!tile) continue;
      setText(tile.score, String(p.score));
      tile.root.classList.toggle("home", p.place > 0);
      tile.root.classList.toggle("out", !isPlaying(state, p));
      tile.root.classList.toggle("crowned", state.crown === p.seat);
    }
  }

  private standings(state: Readonly<State>): void {
    const rows = [...state.players]
      .sort((a, b) => b.score - a.score)
      .map((p) => {
        const row = make("div", "sg-row");
        const name = make("span", "");
        name.textContent = this.seats.find((s) => s.id === p.seat)?.name ?? "";
        const neat = make("small", "");
        neat.textContent = p.neat ? this.text.fewestPutts : "";
        const gained = make("em", "");
        gained.textContent = p.gained > 0 ? `+${p.gained}` : "";
        const score = make("strong", "");
        score.textContent = String(p.score);
        row.append(sign(p.seat), name, neat, gained, score);
        return row;
      });
    this.table.replaceChildren(...rows);
  }
}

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

const sign = (seat: number) => icon(shapePath(seatLook(seat).shape), seatLook(seat).color, "");

function icon(d: string, fill: string, className: string): Element {
  const make = (tag: string) => document.createElementNS("http://www.w3.org/2000/svg", tag);
  const svg = make("svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  if (className) svg.setAttribute("class", className);
  const path = make("path");
  for (const [key, value] of Object.entries({ d, fill, stroke: "#2a1a2c", "stroke-width": "1.7" }))
    path.setAttribute(key, value);
  path.setAttribute("stroke-linejoin", "round");
  svg.append(path);
  return svg;
}
