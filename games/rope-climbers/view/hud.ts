import { clamp, type Seat, seatIcon, seatLook } from "@gamerr/kit";
import type { State } from "../sim/index.ts";
import { goal } from "../sim/index.ts";
import type { Mountain } from "../sim/sections.ts";
import "./hud.css";

const NS = "http://www.w3.org/2000/svg";
const [WIDE, HIGH, EDGE] = [430, 92, 34];

/** Bells, clock and the way to the summit on one sign, names at the start, and one message at a time. */
export class Hud {
  readonly root = element("div", "goat-hud");
  private readonly bells = element("div", "goat-bells");
  private readonly count = element("b", "");
  private readonly clock = element("div", "goat-clock");
  private readonly herd = element("i", "goat-herd");
  private readonly names = new Map<number, HTMLElement>();
  private readonly call = element("div", "goat-call");
  private readonly icon = element("div", "");
  private readonly big = element("b", "");
  private readonly small = element("span", "");
  private readonly trail: [number, number][];
  private readonly length: number;
  private callFor = 0;

  constructor(seats: readonly Seat[], m: Mountain) {
    const top = element("div", "goat-top");
    this.bells.append(bellIcon(), this.count);
    this.length = goal(m) + 4;
    const high = Math.max(1, ...m.flags.map((f) => f.y));
    this.trail = m.flags.map((f): [number, number] => [
      EDGE + (f.x / this.length) * (WIDE - EDGE * 2),
      HIGH - 20 - (f.y / high) * (HIGH - 42),
    ]);
    const trail = element("div", "goat-trail");
    trail.append(this.drawTrail(), this.herd);
    top.append(this.bells, this.clock, trail);
    for (const { id, name } of seats) {
      const label = element("div", "goat-name");
      label.textContent = name;
      label.style.setProperty("--c", seatLook(id).color);
      this.names.set(id, label);
      this.root.append(label);
    }
    this.call.append(this.icon, this.big, this.small);
    this.root.append(top, this.call);
  }

  say(big: string, small = "", seconds = 1.6, seat = -1): void {
    this.big.textContent = big;
    this.small.textContent = small;
    this.icon.replaceChildren(...(seat >= 0 ? [seatIcon(seat)] : []));
    this.icon.style.display = seat >= 0 ? "" : "none";
    this.big.style.gridColumn = seat >= 0 ? "" : "1 / -1";
    this.call.classList.toggle("guilty", seat >= 0);
    replay(this.call, "show");
    this.callFor = seconds;
  }

  update(state: Readonly<State>, dt: number): void {
    if (this.callFor > 0) {
      this.callFor -= dt;
      if (this.callFor <= 0) this.call.classList.remove("show");
    }
    const rung = `${state.bells.filter(Boolean).length}/${state.bells.length}`;
    if (this.count.textContent !== rung) {
      if (this.count.textContent) replay(this.bells, "pop");
      this.count.textContent = rung;
    }
    const left = Math.ceil(state.clock);
    const late = left <= 10;
    const text = late ? String(left) : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
    if (this.clock.textContent !== text) this.clock.textContent = text;
    this.clock.classList.toggle("late", late);

    const middle = state.goats.reduce((sum, g) => sum + g.x, 0) / state.goats.length;
    const x = EDGE + clamp(middle / this.length, 0, 1) * (WIDE - EDGE * 2);
    let y = this.trail[0]?.[1] ?? 0;
    for (let i = 1; i < this.trail.length; i++) {
      const [ax, ay] = this.trail[i - 1] as [number, number];
      const [bx, by] = this.trail[i] as [number, number];
      if (x >= ax) y = ay + (by - ay) * clamp((x - ax) / (bx - ax), 0, 1);
    }
    this.herd.style.transform = `translate(${x}px, ${y}px)`;
  }

  /** Puts a name on the stage, in pixels, or hides it. */
  name(seat: number, x: number, y: number, seen: boolean): void {
    const label = this.names.get(seat);
    if (!label) return;
    const opacity = seen ? "1" : "0";
    if (label.style.opacity !== opacity) label.style.opacity = opacity;
    if (seen) label.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
  }

  private drawTrail(): Element {
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${WIDE} ${HIGH}`);
    const line = document.createElementNS(NS, "path");
    line.setAttribute("d", `M${this.trail.map((p) => p.join(" ")).join("L")}`);
    line.setAttribute("fill", "none");
    line.setAttribute("stroke", "#8b7f9c");
    line.setAttribute("stroke-width", "7");
    line.setAttribute("stroke-linejoin", "round");
    svg.append(line);
    this.trail.forEach(([x, y], i) => {
      const last = i === this.trail.length - 1;
      const mark = document.createElementNS(NS, "path");
      mark.setAttribute("d", last ? `M${x} ${y + 6}V${y - 24}L${x + 24} ${y - 14}L${x} ${y - 5}` : `M${x - 5} ${y}h10`);
      mark.setAttribute("stroke", last ? "#ff6a4d" : "#fbf0d9");
      mark.setAttribute("fill", last ? "#ff6a4d" : "none");
      mark.setAttribute("stroke-width", last ? "5" : "10");
      svg.append(mark);
    });
    return svg;
  }
}

function bellIcon(): Element {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  const path = document.createElementNS(NS, "path");
  path.setAttribute(
    "d",
    "M12 1.5a2 2 0 0 1 2 2c3 1 4.4 3.700 4.600 7 .2 3.500 1.400 5.200 2.900 7H2.500c1.500-1.800 2.700-3.500 2.900-7 .2-3.300 1.600-6 4.600-7a2 2 0 0 1 2-2ZM9 19.500h6a3 3 0 0 1-6 0Z",
  );
  path.setAttribute("fill", "#ffcb45");
  svg.append(path);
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
