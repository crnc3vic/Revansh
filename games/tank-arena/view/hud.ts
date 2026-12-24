import { type Seat, seatIcon, seatLook } from "@gamerr/kit";
import { crown, isRush, rounds, type State, standing } from "../sim/index.ts";
import { RULES } from "../sim/rules.ts";
import type { Text } from "../text/en.ts";
import "./hud.css";

const FLOATS = 8;

/** Scores in seat order, the clock, calls in the middle, points where they were won, and the table. */
export class Hud {
  readonly root = element("div", "ry-hud");
  private readonly clock = element("div", "ry-clock");
  private readonly time = element("strong", "");
  private readonly round = element("span", "");
  private readonly call = element("div", "ry-call");
  private readonly table = element("div", "ry-table");
  private readonly tiles = new Map<number, { tile: HTMLElement; score: HTMLElement }>();
  private readonly floats: { el: HTMLElement; life: number }[] = [];
  private readonly seats: readonly Seat[];
  private readonly text: Text;
  private nextFloat = 0;
  private callFor = 0;
  private phase = "";

  constructor(seats: readonly Seat[], text: Text) {
    this.seats = seats;
    this.text = text;
    const scores = element("div", "ry-scores");
    for (const { id } of seats) {
      const tile = element("div", "ry-tile");
      const score = element("strong", "");
      tile.style.setProperty("--c", seatLook(id).color);
      tile.append(seatIcon(id), score, crownIcon());
      this.tiles.set(id, { tile, score });
      scores.append(tile);
    }
    this.clock.append(this.time, this.round);
    this.root.append(scores, this.clock, this.call, this.table);
    for (let i = 0; i < FLOATS; i++) {
      const el = element("div", "ry-float");
      this.floats.push({ el, life: 0 });
      this.root.append(el);
    }
  }

  name(seat: number | undefined): string {
    return this.seats.find((s) => s.id === seat)?.name ?? "";
  }

  say(text: string, seconds = 1.3): void {
    this.call.textContent = text;
    this.call.classList.toggle("long", text.length > 11);
    restart(this.call);
    this.callFor = seconds;
  }

  /** Shows points at a place on the stage, in pixels. */
  float(text: string, seat: number, x: number, y: number): void {
    const float = this.floats[this.nextFloat] as { el: HTMLElement; life: number };
    this.nextFloat = (this.nextFloat + 1) % FLOATS;
    const look = seatLook(seat);
    float.el.textContent = text;
    float.el.style.left = `${Math.max(170, Math.min(1750, x))}px`;
    float.el.style.top = `${Math.max(190, y)}px`;
    float.el.style.color = look.ink;
    float.el.style.background = look.color;
    float.life = 1.2;
    restart(float.el);
  }

  update(state: Readonly<State>, dt: number): void {
    if (this.callFor > 0) {
      this.callFor -= dt;
      if (this.callFor <= 0) this.call.classList.remove("show");
    }
    for (const float of this.floats) {
      if (float.life <= 0) continue;
      float.life -= dt;
      if (float.life <= 0) float.el.classList.remove("show");
    }
    const leader = crown(state);
    for (const tank of state.tanks) {
      const { tile, score } = this.tiles.get(tank.seat) as { tile: HTMLElement; score: HTMLElement };
      setText(score, String(tank.score));
      tile.classList.toggle("lead", tank.seat === leader);
      tile.classList.toggle("gone", tank.status === "out");
    }
    if (state.phase === "intro" || state.phase === "fight") {
      const full = state.finalists
        ? RULES.deciderSeconds
        : state.length === "quick"
          ? RULES.quickSeconds
          : RULES.roundSeconds;
      const left = state.phase === "intro" ? full : state.finalists ? full - state.clock : state.clock;
      const seconds = Math.max(0, Math.ceil(left));
      setText(this.time, `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`);
    } else if (!state.finalists) setText(this.time, "0:00");
    setText(
      this.round,
      state.finalists
        ? this.text.decider
        : isRush(state)
          ? this.text.rush
          : rounds(state) > 1
            ? this.text.yard(state.round + 1, rounds(state))
            : this.text.oneYard,
    );
    this.clock.classList.toggle("rush", isRush(state) || state.finalists !== null);
    if (state.phase !== this.phase) {
      this.phase = state.phase;
      this.root.dataset.phase = state.phase === "table" && !state.finalists && state.winner === null ? "table" : "";
      if (this.root.dataset.phase) this.showTable(state);
    }
  }

  private showTable(state: Readonly<State>): void {
    const title = element("h2", "");
    title.textContent = this.text.afterYard(state.round + 1, rounds(state));
    const list = element("ol", "");
    for (const tank of standing(state)) {
      const row = element("li", "");
      const name = element("span", "");
      name.textContent = this.name(tank.seat);
      const score = element("strong", "");
      score.textContent = String(tank.score);
      row.append(seatIcon(tank.seat), name, score);
      list.append(row);
    }
    this.table.replaceChildren(title, list);
  }
}

function restart(el: HTMLElement): void {
  el.classList.remove("show");
  void el.offsetWidth;
  el.classList.add("show");
}

function element(tag: string, className: string): HTMLElement {
  const el = document.createElement(tag);
  if (className) el.className = className;
  return el;
}

function setText(el: HTMLElement, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

function crownIcon(): Element {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", "ry-crown");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", "M3 19L2 7L8 12L12 4L16 12L22 7L21 19Z");
  path.setAttribute("fill", "#f2b01e");
  path.setAttribute("stroke", "#1c2126");
  path.setAttribute("stroke-width", "1.6");
  path.setAttribute("stroke-linejoin", "round");
  svg.append(path);
  return svg;
}
