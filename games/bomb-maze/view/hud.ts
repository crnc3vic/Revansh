import { type Seat, seatIcon, seatLook } from "@gamerr/kit";
import { leader, playSeconds, rounds, type State, tiedAtTop } from "../sim/index.ts";
import type { Text } from "../text/en.ts";
import "./hud.css";

/** Scores in seat order, the clock, calls, and the points table between rounds. */
export class Hud {
  readonly root = element("div", "fu-hud");
  private readonly clock = element("div", "fu-clock");
  private readonly call = element("div", "fu-call");
  private readonly table = element("div", "fu-table");
  private readonly chips = new Map<number, { root: HTMLElement; score: HTMLElement }>();
  private readonly pops: { el: HTMLElement; left: number }[];
  private readonly seats: readonly Seat[];
  private readonly text: Text;
  private callFor = 0;
  private shownPhase = "";

  constructor(seats: readonly Seat[], text: Text) {
    this.seats = seats;
    this.text = text;
    const list = element("ol", "fu-scores");
    for (const { id, name } of seats) {
      const root = element("li", "");
      root.style.setProperty("--c", seatLook(id).color);
      const label = element("span", "fu-name");
      label.textContent = name;
      const score = element("strong", "");
      root.append(seatIcon(id), label, score);
      this.chips.set(id, { root, score });
      list.append(root);
    }
    list.classList.toggle("many", seats.length > 4);
    this.pops = Array.from({ length: 8 }, () => ({ el: element("div", "fu-pop"), left: 0 }));
    this.root.append(list, this.clock, ...this.pops.map((p) => p.el), this.call, this.table);
  }

  name(seat: number): string {
    return this.seats.find((s) => s.id === seat)?.name ?? "";
  }

  say(text: string, seconds = 1.4, under = "", color = "#fff3da"): void {
    const small = element("small", "");
    small.textContent = under;
    this.call.replaceChildren(text, small);
    this.call.style.setProperty("--c", color);
    this.call.classList.remove("show");
    void this.call.offsetWidth;
    this.call.classList.add("show");
    this.callFor = seconds;
  }

  /** Points that fly up from a place on the stage, in pixels. */
  pop(text: string, seat: number, x: number, y: number): void {
    const free = this.pops.reduce((a, b) => (b.left < a.left ? b : a));
    const { color, ink } = seatLook(seat);
    free.left = 1.1;
    free.el.textContent = text;
    free.el.style.cssText = `left:${x.toFixed(0)}px;top:${y.toFixed(0)}px;color:${color};--ink:${ink}`;
    free.el.classList.remove("show");
    void free.el.offsetWidth;
    free.el.classList.add("show");
  }

  update(state: Readonly<State>, dt: number): void {
    if (this.callFor > 0) {
      this.callFor -= dt;
      if (this.callFor <= 0) this.call.classList.remove("show");
    }
    for (const p of this.pops) p.left -= dt;
    const best = leader(state);
    for (const p of state.players) {
      const chip = this.chips.get(p.seat);
      if (!chip) continue;
      setText(chip.score, String(p.score));
      chip.root.classList.toggle("lead", p === best);
      chip.root.classList.toggle("down", !p.alive);
    }
    const left = playSeconds(state) - state.clock;
    const last = state.phase === "play" && left <= 10;
    this.clock.classList.toggle("last", last || state.phase === "lights");
    setText(
      this.clock,
      state.phase === "play"
        ? last
          ? String(Math.max(1, Math.ceil(left)))
          : `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, "0")}`
        : state.phase === "lights"
          ? this.text.lightsOut
          : state.decider
            ? this.text.decider
            : this.text.round(state.round + 1, rounds(state)),
    );
    this.clock.classList.toggle("long", (this.clock.textContent ?? "").length > 10);
    if (state.phase !== this.shownPhase) {
      this.shownPhase = state.phase;
      this.root.dataset.phase = state.phase;
      if (state.phase === "table") this.showTable(state);
    }
  }

  private showTable(state: Readonly<State>): void {
    const more = rounds(state) - state.round - 1;
    const title = element("h2", "");
    title.textContent =
      more > 1
        ? this.text.afterRound(state.round + 1, rounds(state))
        : more === 1
          ? this.text.nextDouble
          : tiedAtTop(state).length > 0
            ? this.text.tieDecider
            : this.text.thatWasIt;
    const list = element("ol", "");
    for (const p of [...state.players].sort((a, b) => b.score - a.score)) {
      const row = element("li", "");
      const name = element("span", "");
      name.textContent = this.name(p.seat);
      const score = element("strong", "");
      score.textContent = String(p.score);
      row.append(seatIcon(p.seat), name, score);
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
