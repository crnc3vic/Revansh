import { type Seat, seatLook, shapePath } from "@gamerr/kit";
import { isLastRound, lagoonOf, rounds, type State } from "../sim/index.ts";
import type { Text } from "../text/en.ts";
import "./hud.css";

interface Plate {
  root: HTMLElement;
  score: HTMLElement;
}

/** Scores in seat order, the round, short calls, points that pop up, and the table between rounds. */
export class Hud {
  readonly root = element("div", "ag-hud");
  private readonly plates = new Map<number, Plate>();
  private readonly round = element("div", "ag-round");
  private readonly call = element("div", "ag-call");
  private readonly table = element("div", "ag-table");
  private readonly pops = Array.from({ length: 8 }, () => element("div", "ag-pop"));
  private readonly seats: readonly Seat[];
  private readonly text: Text;
  private callFor = 0;
  private nextPop = 0;
  private phase = "";

  constructor(seats: readonly Seat[], text: Text) {
    this.seats = seats;
    this.text = text;
    const row = element("div", "ag-scores");
    for (const { id } of seats) {
      const root = element("div", "ag-plate");
      root.style.setProperty("--c", seatLook(id).color);
      const score = element("strong", "");
      root.append(icon(id), score, crown());
      this.plates.set(id, { root, score });
      row.append(root);
    }
    this.root.append(row, this.round, this.call, ...this.pops, this.table);
  }

  say(text: string, seconds = 1.6): void {
    this.call.textContent = text;
    replay(this.call);
    this.callFor = seconds;
  }

  /** Points where something happened. `x` and `y` are stage pixels. */
  pop(text: string, seat: number, x: number, y: number): void {
    const el = this.pops[this.nextPop++ % this.pops.length] as HTMLElement;
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.color = seatLook(seat).color;
    replay(el);
  }

  update(state: Readonly<State>, dt: number): void {
    if (this.callFor > 0) {
      this.callFor -= dt;
      if (this.callFor <= 0) this.call.classList.remove("show");
    }
    for (const boat of state.boats) {
      const plate = this.plates.get(boat.seat) as Plate;
      setText(plate.score, String(boat.score));
      plate.root.classList.toggle("sunk", !boat.afloat);
      plate.root.classList.toggle("leads", boat.seat === state.crown);
    }
    setText(this.round, state.finalists ? this.text.decider : this.text.round(state.round + 1, rounds(state)));
    if (state.phase === this.phase) return;
    this.phase = state.phase;
    this.root.dataset.phase = state.phase;
    if (state.phase === "table") this.showTable(state);
    if (state.phase === "ready")
      this.say(
        state.finalists
          ? this.text.deciderCall
          : isLastRound(state)
            ? this.text.double
            : this.text.lagoons[lagoonOf(state).id],
        1.9,
      );
  }

  private showTable(state: Readonly<State>): void {
    const title = element("h2", "");
    title.textContent = state.finalists
      ? this.text.decider
      : isLastRound(state)
        ? this.text.afterLastRound
        : this.text.afterRound(state.round + 1);
    const list = element("ol", "");
    for (const boat of [...state.boats].sort((a, b) => b.score - a.score)) {
      const row = element("li", "");
      const name = element("span", "ag-name");
      name.textContent = this.seats.find((s) => s.id === boat.seat)?.name ?? "";
      const gained = element("em", "");
      gained.textContent = boat.gained > 0 ? `+${boat.gained}` : "";
      const score = element("strong", "");
      score.textContent = String(boat.score);
      row.append(icon(boat.seat), name, gained, score);
      list.append(row);
    }
    this.table.replaceChildren(title, list);
  }
}

function replay(el: HTMLElement): void {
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

function drawing(d: string, fill: string, edge: string): SVGSVGElement {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", d);
  path.setAttribute("fill", fill);
  path.setAttribute("stroke", edge);
  path.setAttribute("stroke-width", "1.6");
  path.setAttribute("stroke-linejoin", "round");
  svg.append(path);
  return svg;
}

const icon = (seat: number) => drawing(shapePath(seatLook(seat).shape), seatLook(seat).color, "#10222b");

function crown(): SVGSVGElement {
  const svg = drawing("M3 19L21 19L22 7L16.5 12L12 4L7.5 12L2 7Z", "#ffd45e", "#10222b");
  svg.classList.add("ag-crown");
  return svg;
}
