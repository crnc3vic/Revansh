import type { Kind, Plot, State } from "../sim/index.ts";
import { families, goal, housed, mapOf, needs, ready, STAGE } from "../sim/index.ts";
import type { Text } from "../text/en.ts";
import { DOORS, PAINT } from "./paint.ts";
import { SIGNS } from "./shapes.ts";
import "./hud.css";

const NS = "http://www.w3.org/2000/svg";
type Part = readonly [d: string, fill: string];

const HOUSE = "M3 11L12 3L21 11V21H3Z";
const STAR = "M12 2L15 9L22.5 9.6L16.8 14.5L18.6 22L12 18L5.4 22L7.2 14.5L1.5 9.6L9 9Z";
const ICONS: Record<string, Part[]> = {
  stone: [
    ["M2 12H11.4V20H2Z", "#e6d6b4"],
    ["M12.6 12H22V20H12.6Z", "#cdb98f"],
    ["M7 4H17V11H7Z", "#dac7a0"],
  ],
  beam: [
    ["M1 14L18 5L23 8L6 17Z", "#e0ab68"],
    ["M1 14L6 17V21L1 18Z", "#8a5a30"],
    ["M6 17L23 8V12L6 21Z", "#b67d42"],
  ],
  tiles: [
    ["M2 20V11A4.5 5 0 0 1 11 11V20Z", "#d4683c"],
    ["M13 20V11A4.5 5 0 0 1 22 11V20Z", "#b9532f"],
    ["M7.5 11V7A4.5 4.5 0 0 1 16.5 7V11Z", "#e07c4c"],
  ],
  hammer: [
    ["M10.4 9H13.6V23H10.4Z", "#b67d42"],
    ["M4 2.5H17L21 6.5L17 9.5H4Z", "#e8eef0"],
  ],
  rock: [["M2 20L4 11L9 5L15 6L21 12L22 20Z", "#a4967e"]],
  fire: [
    ["M12 1C14 7 20 9 20 15.5A8 8 0 0 1 4 15.5C4 11 7.5 10 8 6.5C10 8 11 5 12 1Z", "#f2662e"],
    ["M12 11C13.5 14 16 15 16 18A4 4 0 0 1 8 18C8 15.5 11 14 12 11Z", "#ffd25a"],
  ],
  phone: [
    ["M6 1H18V23H6Z", "#1d2a30"],
    ["M7.8 4H16.2V18.5H7.8Z", "#fff6dd"],
  ],
  gust: [
    [
      "M1 7H13A2.5 2.5 0 1 0 10.5 4.5L8.5 4.5A4.5 4.5 0 1 1 13 9H1ZM1 11H18A4 4 0 1 1 14 15H16A2 2 0 1 0 18 13H1ZM1 15H9A3.5 3.5 0 1 1 5.5 18.5H7.5A1.5 1.5 0 1 0 9 17H1Z",
      "#1d2a30",
    ],
  ],
  bolt: [["M14 1L4 14H11L9 23L20 9H13Z", "#1d2a30"]],
};

export function icon(name: string): SVGElement {
  return svg(ICONS[name] ?? [], true);
}

function svg(parts: readonly Part[], edge = false): SVGElement {
  const root = document.createElementNS(NS, "svg");
  root.setAttribute("viewBox", edge ? "-0.5 -0.5 25 25" : "0 0 24 24");
  for (const [d, fill] of parts) {
    const path = document.createElementNS(NS, "path");
    path.setAttribute("d", d);
    path.setAttribute("fill", fill);
    if (edge) {
      path.setAttribute("stroke", "#1d2a30");
      path.setAttribute("stroke-width", "1");
      path.setAttribute("stroke-linejoin", "round");
    }
    root.append(path);
  }
  return root;
}

function door(sign: number): SVGElement {
  const at = ([x, y]: [number, number]) => `${(12 + x * 8.4).toFixed(1)} ${(12 - y * 8.4).toFixed(1)}`;
  return svg([
    ["M1.5 24V5Q1.5 0 6.5 0H17.5Q22.5 0 22.5 5V24Z", DOORS[sign] as string],
    ...SIGNS[sign]!.map((points): Part => [`M${points.map(at).join("L")}Z`, PAINT.cream]),
  ]);
}

interface Plate {
  root: HTMLElement;
  row: HTMLElement;
  fill: HTMLElement;
  shows: string;
}

/** Homes, clock, what each house needs, and one message at a time. */
export class Hud {
  readonly root = element("div", "fc-hud");
  private readonly text: Text;
  private readonly dayText = element("div", "fc-day");
  private readonly homes = element("div", "fc-homes");
  private readonly pips: HTMLElement[] = [];
  private readonly need = element("div", "fc-need");
  private readonly clock = element("div", "fc-clock");
  private readonly warn = element("div", "fc-warn");
  private readonly warnText = element("span", "");
  private readonly say_ = element("div", "fc-say");
  private readonly card = element("div", "fc-card");
  private readonly cardTop = element("p", "");
  private readonly cardBig = element("h2", "");
  private readonly cardLow = element("p", "low");
  private readonly plates: HTMLElement = element("div", "fc-plates");
  private plots: Plate[] = [];
  private sayFor = 0;
  private cardFor = 0;
  private warned = "";

  constructor(state: Readonly<State>, text: Text) {
    this.text = text;
    const board = element("div", "fc-board");
    const row = element("div", "fc-row");
    const all = families(state);
    for (let i = 0; i < all; i++) {
      const pip = element("i", "");
      pip.append(svg([[HOUSE, "currentColor"]]));
      for (const stars of [1, 2, 3])
        if (goal(state, stars) === i + 1) {
          const star = element("b", "");
          star.append(svg([[STAR, "currentColor"]]));
          pip.append(star);
        }
      this.pips.push(pip);
      row.append(pip);
    }
    this.homes.append(row, this.need);
    board.append(this.dayText, this.homes, this.clock);
    this.card.append(this.cardTop, this.cardBig, this.cardLow);
    this.root.append(this.plates, board, this.warn, this.say_, this.card);
  }

  /** New plates for a new day. `at` gives the place of each house on the screen. */
  day(state: Readonly<State>, at: readonly { x: number; y: number }[]): void {
    this.plates.replaceChildren();
    this.plots = state.plots.map((_, i) => {
      const root = element("div", "fc-plate");
      root.style.left = `${at[i]!.x}px`;
      root.style.top = `${at[i]!.y}px`;
      const n = element("b", "");
      n.textContent = String(i + 1);
      const row = element("div", "fc-needs");
      const bar = element("div", "fc-bar");
      const fill = element("i", "");
      bar.append(fill);
      root.append(n, row, bar);
      this.plates.append(root);
      return { root, row, fill, shows: "" };
    });
    const quick = state.families.length === 1;
    this.dayText.textContent = quick ? this.text.maps[mapOf(state).id] : this.text.day(state.day + 1);
    this.show(
      quick ? "" : state.day === state.families.length - 1 ? this.text.lastDay : this.text.day(state.day + 1),
      this.text.maps[mapOf(state).id],
      this.text.families(state.plots.length),
      3,
    );
  }

  show(top: string, big: string, low: string, seconds: number): void {
    this.cardTop.textContent = top;
    this.cardBig.textContent = big;
    this.cardLow.textContent = low;
    this.cardFor = seconds;
    replay(this.card, "on");
  }

  say(words: string, name: string, seconds = 2.6): void {
    this.say_.replaceChildren(...(name ? [icon(name)] : []), document.createTextNode(words));
    this.sayFor = seconds;
    replay(this.say_, "on");
  }

  update(state: Readonly<State>, dt: number): void {
    if (this.sayFor > 0) {
      this.sayFor -= dt;
      if (this.sayFor <= 0) this.say_.classList.remove("on");
    }
    if (this.cardFor > 0) {
      this.cardFor -= dt;
      if (this.cardFor <= 0) this.card.classList.remove("on");
    }
    const count = housed(state);
    this.pips.forEach((pip, i) => {
      const on = i < count;
      if (on !== pip.classList.contains("on")) {
        pip.classList.toggle("on", on);
        if (on) replay(pip, "pop");
      }
    });
    const next = [1, 2, 3].find((n) => count < goal(state, n));
    const left = next ? goal(state, next) - count : 0;
    put(this.need, next === 1 ? this.text.need(left) : next ? this.text.nextStar(left) : this.text.allStars);

    const seconds = Math.ceil(state.phase === "work" ? state.clock : 0);
    this.clock.classList.toggle("off", state.phase !== "work");
    this.clock.classList.toggle("late", seconds <= 10);
    put(
      this.clock,
      seconds <= 10 ? String(seconds) : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`,
    );

    const soon = state.phase === "work" ? state.hazards.find((h) => h.warned && !h.done) : undefined;
    const shows = soon ? `${soon.kind}${Math.ceil(soon.at - state.now)}` : "";
    if (shows !== this.warned) {
      this.warned = shows;
      this.warn.classList.toggle("on", soon !== undefined);
      if (soon) {
        this.warnText.textContent = `${soon.kind === "gust" ? this.text.gust : this.text.bolt} ${Math.ceil(soon.at - state.now)}`;
        this.warn.replaceChildren(icon(soon.kind), this.warnText);
      }
    }
    state.plots.forEach((p, i) => {
      this.plate(this.plots[i], p, state.phase);
    });
  }

  private plate(plate: Plate | undefined, p: Readonly<Plot>, phase: State["phase"]): void {
    if (!plate) return;
    const n = needs(p);
    const hammer = ready(p);
    const shows =
      p.fire >= 0
        ? "fire"
        : p.stage === STAGE.done
          ? "done"
          : p.stage === STAGE.rubble
            ? "rock"
            : hammer
              ? "hammer"
              : p.stage === STAGE.door
                ? `door${p.told ? p.sign : "?"}`
                : `${n?.kind} ${p.have}/${n?.count}`;
    plate.fill.style.transform = `scaleX(${p.work})`;
    plate.root.classList.toggle("work", hammer && p.fire < 0);
    if (shows === plate.shows) return;
    plate.shows = shows;
    plate.root.classList.toggle("fire", p.fire >= 0);
    plate.root.classList.toggle("done", p.stage === STAGE.done && p.fire < 0);
    plate.root.classList.toggle("gone", phase === "over");
    const list: Node[] = [];
    if (p.fire >= 0) list.push(icon("fire"));
    else if (p.stage === STAGE.rubble) list.push(icon("rock"));
    else if (hammer) list.push(icon("hammer"));
    else if (p.stage === STAGE.door) {
      if (p.told) list.push(door(p.sign));
      else {
        const ask = element("em", "");
        ask.textContent = "?";
        list.push(ask, icon("phone"));
      }
    } else if (n)
      for (let i = 0; i < n.count; i++) {
        const part = icon(n.kind as Kind);
        if (i < p.have) part.classList.add("have");
        list.push(part);
      }
    plate.row.replaceChildren(...list);
    if (list.length > 0) replay(plate.row, "pop");
  }
}

function put(el: HTMLElement, words: string): void {
  if (el.textContent !== words) el.textContent = words;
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
