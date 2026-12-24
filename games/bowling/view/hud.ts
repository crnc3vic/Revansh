import { type Seat, seatIcon, seatLook } from "@gamerr/kit";
import { inRolloff, isLast, leader, type State } from "../sim/index.ts";
import { RULES } from "../sim/rules.ts";
import type { Text } from "../text/en.ts";
import "./hud.css";

const CROWN = "M2 20L1 6L7.5 11L12 3L16.5 11L23 6L22 20Z";
/** A curl, the sign of a spin. */
const CURL = "M12 12C12 9 16 9 16 12.5C16 17 8.5 17.5 8 12C7.5 5 18 4 20 12C21 18 16 21.5 11 21";

/** Where a lane is on the stage, in pixels. */
export interface Spot {
  /** Above the pins, below the ball, and beside the middle of the lane. */
  top: number;
  bottom: number;
  bottomY: number;
}

interface Tile {
  card: HTMLElement;
  score: HTMLElement;
  marks: HTMLElement[];
  curls: Element[];
  clock: HTMLElement;
  bar: HTMLElement;
  left: HTMLElement;
  benders: HTMLElement;
  pop: HTMLElement;
  bent: string;
}

/** A card above each lane, a clock below it, and the signs of those who bent it. */
export class Hud {
  readonly root = make("div", "hs-hud");
  private readonly tiles = new Map<number, Tile>();
  private readonly frame = make("div", "hs-frame");
  private readonly call = make("div", "hs-call");
  private readonly text: Text;
  private callFor = 0;

  constructor(seats: readonly Seat[], frames: number, spots: readonly Spot[], width: number, text: Text) {
    this.text = text;
    this.root.append(make("div", "hs-shade"));
    const pops: HTMLElement[] = [];
    seats.forEach(({ id, name }, i) => {
      const spot = spots[i] as Spot;
      const card = make("div", "hs-card");
      card.style.cssText = `left:${spot.top}px;width:${width}px`;
      card.style.setProperty("--c", seatLook(id).color);
      const score = make("strong", "");
      const label = make("span", "");
      label.textContent = name;
      const row = make("div", "hs-marks");
      const marks = Array.from({ length: frames }, () => make("i", ""));
      row.append(...marks);
      const curls = Array.from({ length: RULES.spins }, () => curl());
      const held = make("div", "hs-curls");
      held.append(...curls);
      card.append(seatIcon(id), score, label, held, row, crown());
      const clock = make("div", "hs-clock");
      clock.style.cssText = `left:${spot.bottom}px;top:${spot.bottomY}px`;
      clock.style.setProperty("--c", seatLook(id).color);
      const bar = make("i", "");
      const left = make("strong", "");
      clock.append(bar, left);
      const benders = make("div", "hs-benders");
      const pop = make("b", "hs-pop");
      pop.style.fontSize = `${Math.min(66, Math.round(width * 0.245))}px`;
      this.root.append(card, clock, benders);
      pops.push(pop);
      this.tiles.set(id, { card, score, marks, curls, clock, bar, left, benders, pop, bent: "" });
    });
    this.root.append(this.frame, ...pops, this.call);
  }

  say(text: string, seconds = 1.5): void {
    this.call.textContent = text;
    replay(this.call, "show");
    this.callFor = seconds;
  }

  /** One message for each lane at a time. `x` and `y` are in stage pixels. */
  pop(seat: number, x: number, y: number, text: string, color: string, big: boolean): void {
    const el = this.tiles.get(seat)?.pop;
    if (!el) return;
    el.textContent = text;
    el.style.color = color;
    const at = (dy: number, size: number) => `translate(${x}px, ${y + dy}px) scale(${size})`;
    for (const a of el.getAnimations()) a.cancel();
    el.animate(
      [
        { opacity: 0, transform: at(24, 0.4) },
        { opacity: 1, transform: at(0, 1.2), offset: 0.14 },
        { opacity: 1, transform: at(-8, 1), offset: 0.75 },
        { opacity: 0, transform: at(-34, 0.95) },
      ],
      { duration: big ? 1900 : 1400, easing: "ease-out" },
    );
  }

  /** `beside` gives the place of the signs next to the middle of a bent lane. */
  update(state: Readonly<State>, dt: number, beside: (index: number) => [number, number]): void {
    if (this.callFor > 0) {
      this.callFor -= dt;
      if (this.callFor <= 0) this.call.classList.remove("show");
    }
    const off = state.phase === "rolloff";
    setText(
      this.frame,
      off
        ? this.text.rolloffFrame
        : isLast(state)
          ? this.text.lastFrameDouble
          : this.text.frame(state.frame + 1, state.frames),
    );
    this.frame.classList.toggle("gold", off || isLast(state));
    const best = leader(state);
    state.players.forEach((p, index) => {
      const tile = this.tiles.get(p.seat);
      if (!tile) return;
      if (tile.score.textContent !== String(p.score)) {
        if (tile.score.textContent) replay(tile.card, "paid");
        setText(tile.score, String(p.score));
      }
      tile.card.classList.toggle("crowned", p.seat === best);
      tile.card.classList.toggle("out", off && !inRolloff(state, p));
      tile.marks.forEach((mark, i) => {
        const name = p.frames[i]?.call ?? (i === state.frame && !off ? "now" : "");
        if (mark.className !== name) mark.className = name;
      });
      tile.curls.forEach((c, i) => {
        // A spin that is spent stays on the card until the lanes bend, or everyone would know who picked.
        c.classList.toggle("held", i < p.spins + (p.pick === -1 ? 0 : 1));
      });
      const full = p.ball === 1 ? RULES.secondClock : state.frame === 0 && !off ? RULES.openingClock : RULES.firstClock;
      const aiming = p.stage === "aim" && state.phase !== "between" && state.phase !== "over";
      tile.clock.classList.toggle("on", aiming);
      if (aiming) {
        const left = Math.ceil(p.clock);
        tile.bar.style.transform = `scaleX(${Math.max(0, p.clock / full).toFixed(3)})`;
        setText(tile.left, left <= 3 ? String(left) : "");
        tile.clock.classList.toggle("soon", left <= 3);
      }
      const signs = [...(p.crowned ? ["crown"] : []), ...p.benders].join();
      if (signs !== tile.bent) {
        tile.bent = signs;
        tile.benders.replaceChildren(...(p.crowned ? [crown("")] : []), ...p.benders.map((seat) => seatIcon(seat)));
      }
      if (signs !== "") {
        const [x, y] = beside(index);
        tile.benders.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
      }
    });
  }
}

function make(tag: string, className: string): HTMLElement {
  const el = document.createElement(tag);
  if (className) el.className = className;
  return el;
}

function setText(el: HTMLElement, value: string): void {
  if (el.textContent !== value) el.textContent = value;
}

function replay(el: HTMLElement, className: string): void {
  el.classList.remove(className);
  void el.offsetWidth;
  el.classList.add(className);
}

const crown = (name = "hs-crown") =>
  icon({ d: CROWN, fill: "#ffc84a", stroke: "#1c0f12", "stroke-width": "1.7" }, name);
const curl = () => icon({ d: CURL, fill: "none", stroke: "currentColor", "stroke-width": "3.4" }, "");

function icon(look: Record<string, string>, className: string): Element {
  const el = (tag: string) => document.createElementNS("http://www.w3.org/2000/svg", tag);
  const svg = el("svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  if (className) svg.setAttribute("class", className);
  const path = el("path");
  for (const [key, value] of Object.entries(look)) path.setAttribute(key, value);
  path.setAttribute("stroke-linecap", "round");
  path.setAttribute("stroke-linejoin", "round");
  svg.append(path);
  return svg;
}
