import { type Seat, seatIcon, seatLook } from "@gamerr/kit";
import { best, missBy, type State, toGo } from "../sim/index.ts";
import type { Text } from "../text/en.ts";
import "./hud.css";

interface Chip {
  root: HTMLElement;
  left: HTMLElement;
  cards: HTMLElement;
  played: HTMLElement;
}

/** Text over the garden: one chip for each player, the clock, a tag at each die, and calls. */
export class Hud {
  readonly root = element("div", "hh-hud");
  private readonly clock = element("div", "hh-clock");
  private readonly call = element("div", "hh-call");
  private readonly tip = element("div", "hh-tip");
  private readonly chips = new Map<number, Chip>();
  private readonly tags = Array.from({ length: 5 }, () => element("div", "hh-tag"));
  private readonly pops = Array.from({ length: 8 }, () => ({ el: element("div", "hh-pop"), left: 0 }));
  private readonly seats: readonly Seat[];
  private readonly text: Text;
  private callFor = 0;
  private drawn = "";

  constructor(seats: readonly Seat[], text: Text) {
    this.seats = seats;
    this.text = text;
    const list = element("ol", "hh-chips");
    for (const { id, name } of seats) {
      const { color, ink } = seatLook(id);
      const root = element("li", "");
      root.style.setProperty("--c", color);
      root.style.setProperty("--ink", ink);
      const label = element("span", "hh-name");
      label.textContent = name;
      const left = element("strong", "");
      const cards = element("i", "");
      const played = element("em", "");
      root.append(seatIcon(id), label, cards, left, played);
      this.chips.set(id, { root, left, cards, played });
      list.append(root);
    }
    list.classList.toggle("many", seats.length > 4);
    this.root.append(list, this.clock, this.tip, ...this.tags, ...this.pops.map((p) => p.el), this.call);
  }

  name(seat: number): string {
    return this.seats.find((s) => s.id === seat)?.name ?? "";
  }

  say(text: string, seconds: number, under = "", color = "#fff3d6"): void {
    const small = element("small", "");
    small.textContent = under;
    this.call.replaceChildren(text, small);
    this.call.style.setProperty("--c", color);
    this.call.classList.remove("show");
    void this.call.offsetWidth;
    this.call.classList.add("show");
    this.callFor = seconds;
  }

  /** Puts the tag of a die at a place on the stage, in pixels. */
  placeTag(i: number, x: number, y: number): void {
    const el = this.tags[i];
    if (el) el.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px) translateX(-50%)`;
  }

  pop(text: string, seat: number, x: number, y: number): void {
    const free = this.pops.reduce((a, b) => (b.left < a.left ? b : a));
    const { color, ink } = seatLook(seat);
    free.left = 1.2;
    free.el.textContent = text;
    free.el.style.cssText = `left:${x.toFixed(0)}px;top:${y.toFixed(0)}px;color:${color};--ink:${ink}`;
    free.el.classList.remove("show");
    void free.el.offsetWidth;
    free.el.classList.add("show");
  }

  /** Returns true when the clock shows a new number in its last seconds. */
  update(state: Readonly<State>, dt: number): boolean {
    if (this.callFor > 0) {
      this.callFor -= dt;
      if (this.callFor <= 0) this.call.classList.remove("show");
    }
    for (const p of this.pops) p.left -= dt;
    const front = best(state);
    const alone = state.players.filter((p) => p.pos === front).length === 1;
    for (const p of state.players) {
      const chip = this.chips.get(p.seat);
      if (!chip) continue;
      setText(chip.left, String(toGo(p)));
      chip.root.classList.toggle("lead", alone && p.pos === front);
      chip.root.classList.toggle("ready", state.phase === "choose" && p.ready);
      const count = p.hand.length;
      if (chip.cards.childElementCount !== count)
        chip.cards.replaceChildren(...Array.from({ length: count }, () => element("b", "")));
      const card = p.move?.card;
      const seen = card && (state.phase === "show" || state.phase === "hop" || state.phase === "zip");
      chip.played.classList.toggle("show", Boolean(seen));
      if (seen) setText(chip.played, this.text.cards[card].name);
    }

    const seconds = Math.max(0, Math.ceil(state.clock));
    const last = state.phase === "choose" && seconds <= 5 && !state.players.every((p) => p.ready);
    this.clock.classList.toggle("last", last);
    this.clock.classList.toggle("off", state.phase !== "choose");
    const ticked = last && this.clock.textContent !== String(seconds);
    if (state.phase === "choose") setText(this.clock, String(seconds));

    const roundsLeft = state.rounds - state.round;
    this.tip.classList.toggle("off", state.phase !== "roll" && state.phase !== "choose");
    if (state.phase === "roll" || state.phase === "choose")
      setText(
        this.tip,
        roundsLeft === 1
          ? this.text.lastRound
          : roundsLeft <= 4
            ? this.text.sunriseIn(roundsLeft)
            : state.phase === "roll" && state.round < 3
              ? this.text.firstToZero
              : this.text.takeInSecret,
      );
    this.showTags(state);
    return ticked;
  }

  private showTags(state: Readonly<State>): void {
    const open = state.phase === "show" || state.phase === "hop";
    const key = `${state.round}-${open}-${state.phase.startsWith("duel") || state.phase === "over"}`;
    if (key === this.drawn) return;
    this.drawn = key;
    const none = state.phase.startsWith("duel") || state.phase === "over";
    this.tags.forEach((el, i) => {
      const value = state.dice[i];
      const takers = open ? state.players.filter((p) => p.move?.die === i) : [];
      el.classList.toggle("off", none || value === undefined || (open && takers.length === 0));
      el.classList.toggle("open", takers.length > 0);
      el.classList.toggle("pair", takers.length > 1);
      if (takers.length === 0) {
        el.replaceChildren(String(value ?? ""));
        return;
      }
      el.replaceChildren(
        ...takers.map((p) => {
          const row = element("span", "");
          const steps = element("strong", "");
          steps.textContent = String(p.move?.steps ?? 0);
          row.append(seatIcon(p.seat), steps);
          return row;
        }),
      );
    });
  }

  /** How far off each leap of the decider was. */
  misses(state: Readonly<State>): string {
    const miss = missBy(state.duel, 0);
    return miss >= 99 ? this.text.nobodyLeapt : this.text.secondsOff(miss);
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
