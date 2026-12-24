import { type Seat, seatIcon, seatLook } from "@gamerr/kit";
import { crown, rounds, type State } from "../sim/index.ts";
import { RULES } from "../sim/rules.ts";
import type { Text } from "../text/en.ts";
import "./hud.css";

const CROWN = "M2 20L4 6L9 12L12 3L15 12L20 6L22 20Z";
const POPS = 10;
const POP_TIME = 1.1;

/** Points in seat order, the clock, short calls, and the table between rounds. */
export class Hud {
  readonly root = element("div", "sv-hud");
  private readonly clock = element("div", "sv-clock");
  private readonly call = element("div", "sv-call");
  private readonly big = element("b");
  private readonly small = element("span");
  private readonly table = element("div", "sv-table");
  private readonly plates = new Map<number, { root: HTMLElement; score: HTMLElement; shown: number }>();
  private readonly pops: { el: HTMLElement; life: number; x: number; y: number }[] = [];
  private readonly seats: readonly Seat[];
  private readonly text: Text;
  private nextPop = 0;
  private callFor = 0;
  private phase = "";

  constructor(seats: readonly Seat[], text: Text) {
    this.seats = seats;
    this.text = text;
    const row = element("div", "sv-seats");
    for (const { id } of seats) {
      const root = element("div", "sv-seat");
      root.style.setProperty("--c", seatLook(id).color);
      const score = element("span");
      root.append(seatIcon(id), score, crownIcon());
      row.append(root);
      this.plates.set(id, { root, score, shown: -1 });
    }
    this.call.append(this.big, this.small);
    this.root.append(row, this.clock, this.table);
    for (let i = 0; i < POPS; i++) {
      const el = element("div", "sv-pop");
      this.pops.push({ el, life: 0, x: 0, y: 0 });
      this.root.append(el);
    }
    this.root.append(this.call);
  }

  say(text: string, seconds = 1.2, more = ""): void {
    this.big.textContent = text;
    this.small.textContent = more;
    restart(this.call, "show");
    this.callFor = seconds;
  }

  /** Shows won points at a place on the stage. */
  pop(text: string, seat: number, x: number, y: number): void {
    const pop = this.pops[this.nextPop] as (typeof this.pops)[0];
    this.nextPop = (this.nextPop + 1) % POPS;
    const { color, ink } = seatLook(seat);
    pop.el.textContent = text;
    pop.el.style.setProperty("--c", color);
    pop.el.style.setProperty("--ink", ink);
    Object.assign(pop, { life: POP_TIME, x, y });
  }

  update(state: Readonly<State>, dt: number): void {
    if (this.callFor > 0) {
      this.callFor -= dt;
      if (this.callFor <= 0) this.call.classList.remove("show");
    }
    for (const pop of this.pops) {
      if (pop.life <= 0) continue;
      pop.life -= dt;
      const age = 1 - Math.max(0, pop.life) / POP_TIME;
      pop.el.style.opacity = pop.life <= 0 ? "0" : String(Math.min(1, (1 - age) * 3));
      const size = Math.min(1, age * 9) * (1 + 0.3 * Math.max(0, 1 - age * 5));
      pop.el.style.transform = `translate(${pop.x}px, ${pop.y - age * 70}px) translate(-50%, -50%) scale(${size})`;
    }
    const leader = crown(state);
    const stands = state.phase === "last" || state.phase === "won";
    for (const p of state.players) {
      const plate = this.plates.get(p.seat);
      if (!plate) continue;
      if (plate.shown !== p.score) {
        if (plate.shown >= 0) restart(plate.root, "bump");
        plate.shown = p.score;
        plate.score.textContent = String(p.score);
      }
      plate.root.classList.toggle("leads", p.seat === leader);
      plate.root.classList.toggle("out", stands && p.mode !== "dry");
    }
    const left = Math.ceil(state.clock);
    const open = state.phase === "open";
    const text = open ? `0:${String(left).padStart(2, "0")}` : this.text.round(state.round + 1, rounds(state));
    setText(this.clock, open && left <= 10 ? String(left) : state.decider ? this.text.decider : text);
    this.clock.classList.toggle("long", (this.clock.textContent?.length ?? 0) > 9);
    this.clock.classList.toggle("late", open && left <= 10);
    if (state.phase !== this.phase) {
      this.phase = state.phase;
      this.root.dataset.phase = state.phase;
      if (state.phase === "table") this.showTable(state);
    }
  }

  private showTable(state: Readonly<State>): void {
    const title = element("h2");
    title.textContent = this.text.afterRound(state.round + 1, rounds(state));
    const list = element("ol");
    for (const p of [...state.players].sort((a, b) => b.score - a.score)) {
      const row = element("li");
      const name = element("span");
      name.textContent = this.seats.find((s) => s.id === p.seat)?.name ?? "";
      const score = element("strong");
      score.textContent = String(p.score);
      row.append(seatIcon(p.seat), name, score);
      list.append(row);
    }
    this.table.replaceChildren(title, list);
    if (state.round + 2 === rounds(state)) {
      const more = element("p");
      more.textContent = this.text.lastRoundPrize(RULES.finalStandPoints);
      this.table.append(more);
    }
  }
}

function element(tag: string, className = ""): HTMLElement {
  const el = document.createElement(tag);
  if (className) el.className = className;
  return el;
}

function setText(el: HTMLElement, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

function restart(el: HTMLElement, name: string): void {
  el.classList.remove(name);
  void el.offsetWidth;
  el.classList.add(name);
}

function crownIcon(): SVGElement {
  const ns = "http://www.w3.org/2000/svg";
  const root = document.createElementNS(ns, "svg");
  root.setAttribute("viewBox", "0 0 24 24");
  root.setAttribute("class", "sv-crown");
  const path = document.createElementNS(ns, "path");
  const look = { d: CROWN, fill: "#ffc93c", stroke: "#142423", "stroke-width": "1.6", "stroke-linejoin": "round" };
  for (const [name, value] of Object.entries(look)) path.setAttribute(name, value);
  root.append(path);
  return root;
}
