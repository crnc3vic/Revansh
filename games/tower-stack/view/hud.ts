import { type Seat, seatIcon, seatLook } from "@gamerr/kit";
import { type State, siteOf } from "../sim/index.ts";
import type { Text } from "../text/en.ts";
import "./hud.css";

interface Card {
  root: HTMLElement;
  score: HTMLElement;
  standing: HTMLElement;
}

const POPS = 26;

/** Cards at the bottom, the round on the left, the clock on the right, and points that rise from the luggage. */
export class Hud {
  readonly root = element("div", "tt-hud");
  private readonly cards = new Map<number, Card>();
  private readonly title = element("h2", "");
  private readonly hint = element("p", "");
  private readonly clock = element("div", "tt-clock");
  private readonly call = element("div", "tt-call");
  private readonly callBig = element("b", "");
  private readonly callSmall = element("span", "");
  private readonly pops: HTMLElement[];
  private readonly steam = element("div", "tt-steam");
  private pop = 0;
  private callFor = 0;
  private round = -1;

  private readonly text: Text;

  constructor(seats: readonly Seat[], text: Text) {
    this.text = text;
    const plate = element("div", "tt-title");
    plate.append(this.title, this.hint);
    const row = element("div", "tt-cards");
    row.classList.toggle("many", seats.length > 6);
    for (const { id, name } of seats) {
      const root = element("div", "tt-card");
      root.style.setProperty("--c", seatLook(id).color);
      const label = element("span", "");
      label.textContent = name;
      const score = element("strong", "");
      const standing = element("em", "");
      root.append(seatIcon(id), label, score, standing);
      row.append(root);
      this.cards.set(id, { root, score, standing });
    }
    this.call.append(this.callBig, this.callSmall);
    this.pops = Array.from({ length: POPS }, () => element("div", "tt-pop"));
    for (let i = 0; i < 9; i++) this.steam.append(element("i", ""));
    this.root.append(...this.pops, plate, this.clock, row, this.call, this.steam);
  }

  say(big: string, small = "", seconds = 1.6, color = "#f6e6c8"): void {
    this.callBig.textContent = big;
    this.callSmall.textContent = small;
    this.call.style.setProperty("--c", color);
    replay(this.call, "show");
    this.callFor = seconds;
  }

  /** Points at a place on the stage, in pixels. */
  rise(text: string, seat: number, x: number, y: number, big = false): void {
    const el = this.pops[this.pop] as HTMLElement;
    this.pop = (this.pop + 1) % POPS;
    el.textContent = text;
    el.style.color = seatLook(seat).color;
    el.style.left = `${Math.round(x)}px`;
    el.style.top = `${Math.round(y)}px`;
    el.classList.toggle("big", big);
    replay(el, "show");
  }

  blow(): void {
    replay(this.steam, "go");
  }

  /** `paid` is what each seat has been shown to earn so far in a payout. */
  update(state: Readonly<State>, dt: number, paid: ReadonlyMap<number, number> | null): void {
    if (this.callFor > 0) {
      this.callFor -= dt;
      if (this.callFor <= 0) this.call.classList.remove("show");
    }
    if (this.round !== state.round) {
      this.round = state.round;
      this.title.textContent = this.text.sites[siteOf(state)].name;
      this.hint.textContent = this.text.round(state.round + 1, state.sites.length);
    }
    let best = 0;
    const shown = state.players.map((p) => {
      const value = paid ? (paid.get(p.seat) ?? p.score) : p.score;
      best = Math.max(best, value);
      return value;
    });
    state.players.forEach((p, i) => {
      const card = this.cards.get(p.seat);
      if (!card) return;
      const value = shown[i] as number;
      const text = String(value);
      if (card.score.textContent !== text) {
        card.score.textContent = text;
        if (value > 0) replay(card.score, "bump");
      }
      const standing = paid ? "" : `+${p.standing}`;
      if (card.standing.textContent !== standing) card.standing.textContent = standing;
      card.root.classList.toggle("lead", value === best && best > 0);
    });
    const running = state.phase === "play";
    const left = Math.ceil(state.clock);
    const text = running
      ? String(left)
      : state.phase === "ready"
        ? String(left)
        : state.phase === "settle"
          ? this.text.closedClock
          : "";
    if (this.clock.textContent !== text) this.clock.textContent = text;
    this.clock.classList.toggle("late", running && left <= 10);
    this.clock.classList.toggle("word", state.phase === "settle");
    this.clock.classList.toggle("off", text === "");
  }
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
