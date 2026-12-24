import { type Lang, type Seat, seatIcon, seatLook } from "@gamerr/kit";
import { depths, mine, type State } from "../sim/index.ts";
import type { ItemKind } from "../sim/mine.ts";
import { RULES } from "../sim/rules.ts";
import type { Text } from "../text/en.ts";
import { texts } from "../text/index.ts";
import "./hud.css";

const DROP = "M12 1C7 9 4 13 4 17a8 8 0 0 0 16 0C20 13 17 9 12 1Z";
const STAR = "M12 1.6 15.1 8.5 22.6 9.3 17 14.3 18.6 21.7 12 17.9 5.4 21.7 7 14.3 1.4 9.3 8.9 8.5Z";
const THINGS: Record<ItemKind, string> = {
  lamp: "M8 20h8M8 9h8v11H8ZM9 9l1-3h4l1 3M10 6a2 2 0 0 1 4 0M12 12v4",
  bell: "M6 18c2-2 2-4 2-7a4 4 0 0 1 8 0c0 3 0 5 2 7ZM12 18v3M12 4v3",
  rope: "M12 5a7 7 0 1 0 0 14 7 7 0 1 0 0-14M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6M18 16l3 5",
  horn: "M3 14c5 0 8-2 13-8v14C12 16 9 16 3 16ZM16 6c4 3 4 11 0 14",
};

/** Oil, crew, name of the mine, and one line at a time. */
export class Hud {
  readonly root = element("div", "gd-hud");
  readonly text: Text;
  private readonly oil = element("div", "gd-oil");
  private readonly level = element("i", "");
  private readonly mark = element("b", "");
  private readonly seconds = element("strong", "");
  private readonly place = element("div", "gd-place");
  private readonly chips = new Map<number, { root: HTMLElement; thing: SVGSVGElement; path: SVGPathElement }>();
  private readonly call = element("div", "gd-call");
  private readonly line = element("div", "gd-line");
  private readonly words = element("span", "");
  private readonly count = element("div", "gd-count");
  private readonly names: Map<number, string>;
  private callFor = 0;
  private lineFor = 0;

  constructor(seats: readonly Seat[], lang: Lang) {
    this.text = texts.in(lang);
    this.names = new Map(seats.map((s) => [s.id, s.name]));
    const tank = element("div", "gd-tank");
    this.mark.style.left = `${RULES.thrifty * 100}%`;
    tank.append(this.level, this.mark);
    this.oil.append(icon(DROP), tank, this.seconds);
    const crew = element("ol", "gd-crew");
    for (const { id } of seats) {
      const root = element("li", "");
      root.style.setProperty("--c", seatLook(id).color);
      const thing = icon("");
      thing.setAttribute("class", "thing");
      root.append(seatIcon(id), thing);
      this.chips.set(id, { root, thing, path: thing.firstChild as SVGPathElement });
      crew.append(root);
    }
    this.line.append(this.words);
    this.count.hidden = true;
    this.root.append(this.oil, crew, this.place, this.line, this.count, this.call);
  }

  name(seat: number): string {
    return this.names.get(seat) ?? "";
  }

  /** The one big message. */
  say(text: string, seconds: number, under = "", stars = -1): void {
    const small = element("small", "");
    small.textContent = under;
    this.call.replaceChildren(text, small);
    if (stars >= 0) {
      const row = element("div", "gd-stars");
      for (let n = 0; n < 3; n++) {
        const star = icon(STAR);
        star.setAttribute("class", n < stars ? "on" : "");
        star.style.setProperty("--d", `${0.4 + n * 0.45}s`);
        row.append(star);
      }
      this.call.append(row);
    }
    this.call.classList.remove("show");
    void this.call.offsetWidth;
    this.call.classList.add("show");
    this.callFor = seconds;
  }

  /** A short hint at the bottom. */
  hint(text: string, seconds = 2.6): void {
    this.words.textContent = text;
    this.line.classList.add("show");
    this.lineFor = seconds;
  }

  newMine(state: Readonly<State>): void {
    const { text } = this;
    const name = document.createElement("span");
    name.textContent = text.mines[mine(state).key as keyof Text["mines"]];
    const many = depths(state);
    this.place.replaceChildren(many > 1 ? `${state.depth + 1}/${many} ` : "", name);
  }

  /** `x` and `y`: where the lift is on the stage, in pixels. */
  update(state: Readonly<State>, dt: number, x: number, y: number): void {
    if (this.callFor > 0) {
      this.callFor -= dt;
      if (this.callFor <= 0) this.call.classList.remove("show");
    }
    if (this.lineFor > 0) {
      this.lineFor -= dt;
      if (this.lineFor <= 0) this.line.classList.remove("show");
    }
    this.level.style.transform = `scaleX(${(state.oil / state.fullOil).toFixed(3)})`;
    setText(this.seconds, String(Math.ceil(state.oil)));
    this.oil.classList.toggle("low", state.oil < 20 && state.phase === "play");
    for (const p of state.players) {
      const chip = this.chips.get(p.seat);
      if (!chip) continue;
      chip.root.classList.toggle("down", p.down > 0);
      const item = state.items[p.item];
      const d = item ? THINGS[item.kind] : "";
      if (chip.path.getAttribute("d") !== d) chip.path.setAttribute("d", d);
      chip.thing.style.display = item ? "" : "none";
    }
    const waits = state.phase === "play" && state.leaves > 0;
    this.count.hidden = !waits;
    if (!waits) return;
    setText(this.count, String(Math.ceil(state.leaves)));
    this.count.style.left = `${x.toFixed(0)}px`;
    this.count.style.top = `${y.toFixed(0)}px`;
  }
}

function icon(d: string): SVGSVGElement {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", d);
  svg.append(path);
  return svg;
}

function element(tag: string, className: string): HTMLElement {
  const el = document.createElement(tag);
  if (className) el.className = className;
  return el;
}

function setText(el: HTMLElement, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}
