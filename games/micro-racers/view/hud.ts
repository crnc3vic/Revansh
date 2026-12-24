import { type Seat, seatIcon, seatLook } from "@gamerr/kit";
import { laps, races, running, type State, trackOf } from "../sim/index.ts";
import type { Text } from "../text/en.ts";
import "./hud.css";

/** Lap counter, running order and the points table between races. */
export class Hud {
  readonly root = document.createElement("div");
  private readonly lap = element("div", "pr-lap");
  private readonly list = element("ol", "pr-order");
  private readonly call = element("div", "pr-call");
  private readonly table = element("div", "pr-table");
  private readonly rows = new Map<number, HTMLElement>();
  private readonly seats: readonly Seat[];
  private readonly text: Text;
  private order = "";
  private callFor = 0;
  private shownPhase = "";

  constructor(seats: readonly Seat[], text: Text) {
    this.seats = seats;
    this.text = text;
    this.root.className = "pr-hud";
    this.root.append(this.lap, this.list, this.call, this.table);
    for (const { id } of seats) {
      const row = element("li", "");
      row.append(seatIcon(id));
      row.style.setProperty("--c", seatLook(id).color);
      this.rows.set(id, row);
      this.list.append(row);
    }
  }

  say(text: string, seconds = 1.4): void {
    this.call.textContent = text;
    this.call.classList.remove("show");
    void this.call.offsetWidth;
    this.call.classList.add("show");
    this.callFor = seconds;
  }

  update(state: Readonly<State>, dt: number): void {
    if (this.callFor > 0) {
      this.callFor -= dt;
      if (this.callFor <= 0) this.call.classList.remove("show");
    }
    const inOrder = running(state);
    const leader = inOrder[0];
    const track = trackOf(state);
    const lap = Math.min(laps(state), Math.max(1, Math.floor((leader?.progress ?? 0) / track.length) + 1));
    setText(
      this.lap,
      state.closing !== null ? `${Math.ceil(Math.max(0, state.closing))}` : this.text.lap(lap, laps(state)),
    );
    this.lap.classList.toggle("closing", state.closing !== null);
    const order = inOrder.map((c) => c.seat).join();
    if (order !== this.order) {
      this.order = order;
      inOrder.forEach((car, i) => {
        const row = this.rows.get(car.seat);
        if (row) row.style.transform = `translateX(${i * 92}px)`;
      });
    }
    for (const car of inOrder) this.rows.get(car.seat)?.classList.toggle("home", car.place > 0);
    if (state.phase !== this.shownPhase) {
      this.shownPhase = state.phase;
      this.root.dataset.phase = state.phase;
      if (state.phase === "table") this.showTable(state);
    }
  }

  private showTable(state: Readonly<State>): void {
    const last = state.race + 1 >= races(state);
    const cars = [...state.cars].sort((a, b) => b.score - a.score || a.lastPlace - b.lastPlace);
    const title = element("h2", "");
    title.textContent = last ? this.text.lastRaceDone : this.text.afterRace(state.race + 1, races(state));
    const list = element("ol", "");
    for (const car of cars) {
      const row = element("li", "");
      const name = element("span", "pr-name");
      name.textContent = this.seats.find((s) => s.id === car.seat)?.name ?? "";
      const score = element("strong", "");
      score.textContent = String(car.score);
      row.append(seatIcon(car.seat), name, score);
      list.append(row);
    }
    this.table.replaceChildren(title, list);
  }
}

function element(tag: string, className: string): HTMLElement {
  const el = document.createElement(tag);
  if (className) el.className = className;
  return el;
}

function setText(el: HTMLElement, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}
