import { type Seat, seatIcon, seatLook } from "@gamerr/kit";
import { leader, roadOf, type State, stages } from "../sim/index.ts";
import type { Text } from "../text/en.ts";
import "./hud.css";

/** Scores, the way to the next gate, points that pop up over karts, and the table between roads. */
export class Hud {
  readonly root = make("div", "sl-hud");
  private readonly gate = make("span", "");
  private readonly pays = make("span", "");
  private readonly way = make("i", "");
  private readonly call = make("div", "sl-call");
  private readonly table = make("div", "sl-table");
  private readonly plates = new Map<number, { plate: HTMLElement; score: HTMLElement }>();
  private readonly pops = new Map<number, { el: HTMLElement; left: number }>();
  private readonly seats: readonly Seat[];
  private readonly text: Text;
  private callFor = 0;
  private phase = "";

  constructor(seats: readonly Seat[], text: Text) {
    this.seats = seats;
    this.text = text;
    const top = make("div", "sl-top");
    const scores = make("ol", "sl-scores");
    for (const { id } of seats) {
      const plate = make("li", "");
      const score = make("b", "");
      plate.style.setProperty("--c", seatLook(id).color);
      plate.append(seatIcon(id), score);
      scores.append(plate);
      this.plates.set(id, { plate, score });
      const el = make("div", "sl-pop");
      el.style.setProperty("--c", seatLook(id).color);
      this.pops.set(id, { el, left: 0 });
      this.root.append(el);
    }
    const box = make("div", "sl-gate");
    const line = make("p", "");
    const bar = make("div", "sl-way");
    line.append(this.gate, this.pays);
    bar.append(this.way);
    box.append(line, bar);
    top.append(scores, box);
    this.root.append(top, this.call, this.table);
  }

  say(text: string, seconds = 1.3): void {
    this.call.textContent = text;
    this.call.classList.remove("show");
    void this.call.offsetWidth;
    this.call.classList.add("show");
    this.callFor = seconds;
  }

  pop(seat: number, text: string): void {
    const pop = this.pops.get(seat);
    if (!pop) return;
    pop.el.textContent = text;
    pop.left = 1.1;
  }

  /** `at` gives the place of a seat's kart on the stage, in pixels. */
  update(state: Readonly<State>, dt: number, pays: readonly number[], at: (seat: number) => [number, number]): void {
    if (this.callFor > 0) {
      this.callFor -= dt;
      if (this.callFor <= 0) this.call.classList.remove("show");
    }
    const road = roadOf(state);
    const front = leader(state);
    const next = Math.min(front.gate, road.gates.length - 1);
    const line = road.gates[next] as number;
    const before = next === 0 ? 0 : (road.gates[next - 1] as number);
    const last = next === road.gates.length - 1;
    write(this.gate, last ? this.text.finish : this.text.gate(next + 1, road.gates.length - 1));
    write(this.pays, `+${pays[0]}`);
    const share = Math.max(0, Math.min(1, (front.s - before) / (line - before)));
    this.way.style.transform = `scaleX(${share.toFixed(3)})`;
    const best = Math.max(...state.karts.map((k) => k.score));
    for (const kart of state.karts) {
      const plate = this.plates.get(kart.seat);
      if (!plate) continue;
      write(plate.score, String(kart.score));
      plate.plate.classList.toggle("first", best > 0 && kart.score === best);
    }
    const placed: [number, number][] = [];
    for (const [seat, pop] of this.pops) {
      if (pop.left <= 0) continue;
      pop.left -= dt;
      const place = at(seat);
      place[1] -= (1.1 - pop.left) * 46;
      // Karts in a pack are close together. Their points make a pile.
      while (placed.some(([x, y]) => Math.abs(x - place[0]) < 130 && Math.abs(y - place[1]) < 80)) place[1] -= 20;
      placed.push(place);
      pop.el.style.transform = `translate(${place[0].toFixed(0)}px, ${place[1].toFixed(0)}px) translate(-50%, -100%)`;
      pop.el.style.visibility = pop.left > 0 && state.phase === "race" ? "visible" : "hidden";
    }
    if (state.phase === this.phase) return;
    this.phase = state.phase;
    this.root.dataset.phase = state.phase === "over" ? "table" : state.phase;
    if (state.phase === "table") this.fill(state);
  }

  private fill(state: Readonly<State>): void {
    const last = state.stage + 1 >= stages(state);
    const title = make("h2", "");
    title.textContent = last ? this.text.allDone : this.text.afterStage(state.stage + 1, stages(state));
    const list = make("ol", "");
    for (const kart of [...state.karts].sort((a, b) => b.score - a.score || a.lastPlace - b.lastPlace)) {
      const row = make("li", "");
      const name = make("span", "");
      name.textContent = this.seats.find((s) => s.id === kart.seat)?.name ?? "";
      const score = make("strong", "");
      score.textContent = String(kart.score);
      row.append(seatIcon(kart.seat), name, score);
      list.append(row);
    }
    this.table.replaceChildren(title, list);
  }
}

function make(tag: string, className: string): HTMLElement {
  const el = document.createElement(tag);
  if (className) el.className = className;
  return el;
}

function write(el: HTMLElement, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}
