import { type Seat, seatIcon, seatLook } from "@gamerr/kit";
import { isLastDeal, isStanding, leader, type State } from "../sim/index.ts";
import { RULES } from "../sim/rules.ts";
import type { Text } from "../text/en.ts";
import "./hud.css";

/** Where a player's clock hangs, in pixels of the stage. */
export interface Slot {
  left: number;
  top: number;
  height: number;
  /** -1 for the left side of the dial, 1 for the right. */
  side: -1 | 1;
}

export const COLUMN = 404;

/** Seats fill the left side from the top, then the right side. */
export function slots(count: number): Slot[] {
  const rows = Math.ceil(count / 2);
  const height = Math.min(330, 972 / rows);
  return Array.from({ length: count }, (_, i): Slot => {
    const side = i < rows ? -1 : 1;
    const inColumn = side < 0 ? rows : count - rows;
    const row = side < 0 ? i : i - rows;
    return {
      side,
      left: side < 0 ? 96 : 1920 - 96 - COLUMN,
      top: 540 - (inColumn * height) / 2 + row * height,
      height,
    };
  });
}

interface Plate {
  root: HTMLElement;
  score: HTMLElement;
  plus: HTMLElement;
  count: HTMLElement;
}

export class Hud {
  readonly root = el("div", "cc-hud");
  private readonly sign = el("div", "cc-sign");
  private readonly clock = el("div", "cc-clock");
  private readonly plates = new Map<number, Plate>();
  private readonly names = new Map<number, string>();
  private readonly text: Text;
  private tick = 0;

  constructor(seats: readonly Seat[], text: Text) {
    this.text = text;
    this.root.append(this.sign, this.clock);
    const places = slots(seats.length);
    seats.forEach(({ id, name }, i) => {
      const slot = places[i] as Slot;
      const score = el("strong", "", "0");
      const plus = el("em", "", "");
      const count = el("div", `cc-count ${slot.side < 0 ? "left" : "right"}`, "");
      const root = el("div", "cc-plate", seatIcon(id), el("span", "cc-name", name), plus, score);
      root.style.cssText = `--c:${seatLook(id).color};left:${slot.left}px;top:${slot.top + slot.height - 66}px`;
      count.style.top = `${slot.top + slot.height - 134}px`;
      count.style[slot.side < 0 ? "left" : "right"] = `${96 + COLUMN - 60}px`;
      this.names.set(id, name);
      this.plates.set(id, { root, score, plus, count });
      this.root.append(root, count);
    });
  }

  /** Returns true once for each of the last ten seconds. */
  update(state: Readonly<State>): boolean {
    const standing = isStanding(state);
    const scoring = state.phase === "score" || state.phase === "over";
    const ahead = leader(state);
    if (setText(this.sign, this.words(state, standing))) fit(this.sign);
    this.sign.classList.toggle("alarm", standing);
    this.sign.classList.toggle("glad", scoring);
    for (const p of state.players) {
      const plate = this.plates.get(p.seat) as Plate;
      const paid = scoring && state.playoff === 0;
      setText(plate.score, String(p.score));
      setText(plate.plus, paid && p.gained > 0 ? `+${p.gained}` : "");
      const plays = state.active.includes(p.seat);
      setText(plate.count, plays ? String(p.hand.length) : "");
      plate.count.classList.toggle("few", plays && p.hand.length <= 1);
      plate.count.classList.toggle("none", !plays);
      plate.root.classList.toggle("ahead", p.seat === ahead);
      plate.root.classList.toggle("won", scoring && state.winners.includes(p.seat));
      plate.root.classList.toggle("off", !plays);
    }
    const left = state.phase === "play" && !standing ? Math.ceil(state.clock) : 0;
    const shown = left > 0 && left <= 10 ? left : 0;
    this.clock.classList.toggle("show", shown > 0);
    if (shown === this.tick) return false;
    this.tick = shown;
    if (shown > 0) setText(this.clock, String(shown));
    return shown > 0;
  }

  private words(state: Readonly<State>, standing: boolean): string {
    switch (state.phase) {
      case "intro":
        if (state.playoff > 0) return this.text.tie;
        if (isLastDeal(state)) return this.text.lastDeal;
        return state.deals > 1 ? this.text.deal(state.deal + 1, state.deals) : this.text.getRid;
      case "play": {
        if (standing) {
          const last = state.table.filter((t) => state.players.some((p) => p.seat === t.seat && p.hand.length === 0));
          const who = last.length === 1 ? this.names.get((last[0] as { seat: number }).seat) : undefined;
          return this.text.stop(state.hour, who);
        }
        return this.text.play(state.hour, ((state.hour - 1 + RULES.reach) % RULES.hours) + 1);
      }
      default:
        if (state.winners.length === 0) return state.playoff > 0 ? this.text.timeFewerWin : this.text.timeFewerMore;
        if (state.winners.length > 1) return this.text.twoStood;
        return this.text.outOfCards(this.names.get(state.winners[0] as number) ?? "");
    }
  }
}

/** Text always goes in as text, never as HTML. */
function el(tag: string, className: string, ...children: (Node | string)[]): HTMLElement {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

/** Returns true when the text changed. */
function setText(node: HTMLElement, text: string): boolean {
  if (node.textContent === text) return false;
  node.textContent = text;
  return true;
}

/** Makes the letters smaller when a line is too long for its box. */
function fit(node: HTMLElement): void {
  node.style.fontSize = "";
  if (node.scrollWidth <= node.clientWidth) return;
  // The padding keeps its size, so the letters shrink by a little more than the box asks for.
  const share = (node.clientWidth / node.scrollWidth) * 0.95;
  node.style.fontSize = `${Math.floor(Number.parseFloat(getComputedStyle(node).fontSize) * share)}px`;
}
