import { type Seat, seatIcon, seatLook } from "@gamerr/kit";
import { better, find, marks, type State } from "../sim/index.ts";
import { RULES } from "../sim/rules.ts";
import type { Text } from "../text/en.ts";
import "./hud.css";

interface Cell {
  root: HTMLElement;
  mark: HTMLElement;
}

/** The marks along the top, the clock, the card before an event and the board after it. */
export class Hud {
  readonly root = element("div", "tm-hud");
  private readonly strip = element("div", "tm-strip");
  private readonly clock = element("div", "tm-clock");
  private readonly call = element("div", "tm-call");
  private readonly card = element("div", "tm-card");
  private readonly board = element("div", "tm-board");
  private readonly ruler = element("div", "tm-ruler");
  private readonly pops: HTMLElement[] = [];
  private readonly cells = new Map<number, Cell>();
  private readonly pins = new Map<number, HTMLElement>();
  private readonly seats: readonly Seat[];
  private readonly text: Text;
  private nextPop = 0;
  private callFor = 0;
  private shown = "";

  constructor(seats: readonly Seat[], text: Text) {
    this.seats = seats;
    this.text = text;
    for (const { id, name } of seats) {
      const root = element("div", "tm-cell");
      const mark = element("b", "");
      const label = element("span", "");
      label.textContent = name;
      root.append(seatIcon(id), label, mark);
      root.style.setProperty("--c", seatLook(id).color);
      this.cells.set(id, { root, mark });
      this.strip.append(root);
      const pin = element("i", "");
      pin.append(seatIcon(id));
      this.pins.set(id, pin);
      this.ruler.append(pin);
    }
    this.strip.classList.toggle("roomy", seats.length <= 6);
    this.root.append(this.strip, this.clock, this.ruler, this.card, this.board, this.call);
    for (let i = 0; i < 10; i++) {
      const pop = element("div", "tm-pop");
      this.pops.push(pop);
      this.root.append(pop);
    }
  }

  say(text: string, seconds = 1.2): void {
    this.call.textContent = text;
    restart(this.call);
    this.callFor = seconds;
  }

  pop(text: string, x: number, y: number, seat: number): void {
    const pop = this.pops[this.nextPop++ % this.pops.length] as HTMLElement;
    const { color, ink } = seatLook(seat);
    pop.textContent = text;
    pop.style.cssText = `left:${Math.max(180, Math.min(1740, x))}px;top:${Math.max(200, y)}px;background:${color};color:${ink}`;
    restart(pop);
  }

  update(state: Readonly<State>, dt: number): void {
    if (this.callFor > 0) {
      this.callFor -= dt;
      if (this.callFor <= 0) this.call.classList.remove("show");
    }
    const key = `${state.at}${state.phase}`;
    if (key !== this.shown) {
      this.shown = key;
      this.root.dataset.phase = state.phase;
      this.root.dataset.event = state.contest.kind;
      if (state.phase === "intro") this.showCard(state);
      if (state.phase === "table") this.showBoard(state);
    }
    this.time(state);
    if (state.contest.kind === "chase") this.race(state);
    else {
      const all = marks(state.contest).sort(better);
      const best = all[0];
      for (const m of all) {
        const cell = this.cells.get(m.seat);
        if (!cell) continue;
        write(cell.mark, this.text.shortMarks[state.phase === "intro" ? "none" : m.unit](m.shown));
        cell.root.classList.toggle("first", best !== undefined && m.value > 0 && better(m, best) === 0);
      }
    }
  }

  private time(state: Readonly<State>): void {
    const c = state.contest;
    let text = "";
    let hot = false;
    if (state.phase === "play") {
      switch (c.kind) {
        case "dash":
          text = `${c.run + 1}/${RULES.dash.runs}`;
          break;
        case "stones":
          text = c.settling ? `${c.end + 1}/${RULES.stones.ends}` : String(Math.ceil(Math.max(0, c.clock)));
          hot = !c.settling && c.clock < 3;
          break;
        case "hammer":
        case "tower":
          text = String(Math.ceil(Math.max(0, c.clock)));
          hot = c.clock < 10;
          break;
        case "chase":
          if (c.closing !== null) text = String(Math.ceil(Math.max(0, c.closing)));
          hot = c.closing !== null;
      }
    }
    write(this.clock, text);
    this.clock.classList.toggle("hot", hot);
  }

  private race(state: Readonly<State>): void {
    const c = state.contest;
    if (c.kind !== "chase") return;
    const order = [...c.chasers].sort((a, b) => (a.home ?? 999) - (b.home ?? 999) || b.x - a.x || a.delay - b.delay);
    for (const [i, r] of order.entries()) {
      const cell = this.cells.get(r.seat);
      if (cell) {
        const wait = r.delay - c.clock;
        const waiting = state.phase === "intro" || wait > 0;
        write(cell.mark, waiting && r.delay > 0 ? `+${this.text.seconds(Math.max(0, wait))}` : this.text.place(i + 1));
        cell.root.classList.toggle("first", i === 0);
      }
      const pin = this.pins.get(r.seat);
      if (pin) {
        pin.style.transform = `translateX(${Math.min(1, r.x / c.length) * 1180}px)`;
        pin.style.zIndex = String(20 - i);
      }
    }
  }

  private showCard(state: Readonly<State>): void {
    const { name, rule } = this.text.events[state.contest.kind];
    const count = element("small", "");
    count.textContent =
      state.contest.kind === "chase" ? this.text.theFinal : this.text.event(state.at + 1, state.program.length - 1);
    const title = element("h2", "");
    title.textContent = name;
    const text = element("p", "");
    text.textContent = rule;
    this.card.replaceChildren(count, title, text);
  }

  private showBoard(state: Readonly<State>): void {
    const title = element("h2", "");
    title.textContent = this.text.events[state.contest.kind].name;
    const head = element("small", "");
    head.textContent = this.text.headStartHead;
    const list = element("ol", "");
    const most = Math.max(1, ...state.players.map((p) => p.start));
    for (const m of marks(state.contest).sort(better)) {
      const p = find(state, m.seat);
      const row = element("li", "");
      row.style.setProperty("--c", seatLook(m.seat).color);
      const name = element("span", "tm-name");
      name.textContent = this.seats.find((s) => s.id === m.seat)?.name ?? "";
      const mark = element("span", "tm-mark");
      mark.textContent = this.text.marks[m.unit](m.shown);
      const bar = element("div", "tm-bar");
      const old = element("i", "");
      old.style.width = `${((p.start - p.gain) / most) * 100}%`;
      const won = element("u", "");
      won.style.width = `${(p.gain / most) * 100}%`;
      bar.append(old, won);
      const total = element("b", "");
      total.textContent = this.text.seconds(p.start);
      row.append(seatIcon(m.seat), name, mark, bar, total);
      list.append(row);
    }
    this.board.replaceChildren(title, head, list);
  }
}

function element(tag: string, className: string): HTMLElement {
  const el = document.createElement(tag);
  if (className) el.className = className;
  return el;
}

function write(el: HTMLElement, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

/** Plays the entrance of an element again. */
function restart(el: HTMLElement): void {
  el.classList.remove("show");
  void el.offsetWidth;
  el.classList.add("show");
}
