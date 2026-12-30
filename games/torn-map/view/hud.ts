import { type Lang, type Seat, seatIcon, seatLook, shapePath } from "@gamerr/kit";
import { el, picture, setText } from "@gamerr/kit/dom";
import type { State } from "../sim/index.ts";
import type { Text } from "../text/en.ts";
import { texts } from "../text/index.ts";
import "./hud.css";

/** Turns a place in the maze into pixels of the stage. */
type Project = (x: number, y: number, z: number) => { left: number; top: number };

/** The clock, the keys, one message at a time, and the names on the map. */
export class Hud {
  readonly root = el("div", "tm-hud");
  readonly text: Text;
  private readonly seconds = el("strong");
  private readonly place = el("span");
  private readonly clock = el("div", "tm-clock", this.seconds, this.place);
  private readonly cost = el("div", "tm-cost");
  private readonly keys = new Map<number, HTMLElement>();
  private readonly tags = new Map<number, HTMLElement>();
  private readonly words = el("div");
  private readonly call = el("div", "tm-call", this.words);
  private callFor = 0;

  constructor(seats: readonly Seat[], lang: Lang) {
    this.text = texts.in(lang);
    const row = el("ol", "tm-keys");
    const tags = el("div");
    for (const { id, name } of seats) {
      const { color, shape } = seatLook(id);
      const key = el("li");
      key.append(
        picture(
          "",
          "0 0 24 39",
          `<path d="M12 18v19M12 36h6M12 30h5" stroke="#e8a93c" stroke-width="3.4" fill="none"/>
          <path d="${shapePath(shape)}" fill="${color}" stroke="#f3e3c3" stroke-width="1.5" stroke-linejoin="round"/>
          <path class="tick" d="M11 31l4 4l8-10" stroke="#1c2b33" stroke-width="7" fill="none"/>
          <path class="tick" d="M11 31l4 4l8-10" stroke="#8fe0a0" stroke-width="3.6" fill="none"/>`,
        ),
      );
      this.keys.set(id, key);
      row.append(key);
      const tag = el("div", "tm-name", el("div", "", seatIcon(id), el("span", "", name)));
      this.tags.set(id, tag);
      tags.append(tag);
    }
    this.root.append(tags, this.clock, this.cost, row, this.call);
  }

  say(text: string, seconds: number, under = "", big = false): void {
    this.words.replaceChildren(text, ...(under ? [el("small", "", under)] : []));
    this.call.classList.toggle("big", big);
    this.call.classList.add("show");
    this.callFor = seconds;
  }

  /** The clock lost time. */
  fine(seconds: number): void {
    setText(this.cost, `−${seconds}`);
    this.cost.classList.remove("show");
    void this.cost.offsetWidth;
    this.cost.classList.add("show");
  }

  update(state: Readonly<State>, dt: number, project: Project, tall: (seat: number) => number): void {
    // The match shows the maze during the countdown too, so the first message waits for its end.
    if (this.callFor > 0 && state.phase !== "look") {
      this.callFor -= dt;
      if (this.callFor <= 0) this.call.classList.remove("show");
    }
    setText(this.seconds, String(Math.ceil(state.time)));
    this.clock.classList.toggle("low", state.time < 20 && state.phase === "play");
    setText(this.place, state.plan.length > 1 ? this.text.maze(state.depth + 1, state.plan.length) : "");
    for (const p of state.players) {
      const key = this.keys.get(p.seat) as HTMLElement;
      key.classList.toggle("has", p.hasKey);
      key.classList.toggle("in", p.brought);
      const tag = this.tags.get(p.seat) as HTMLElement;
      const high = tall(p.seat);
      const shown = high > 0 ? "" : "none";
      if (tag.style.display !== shown) tag.style.display = shown;
      tag.classList.toggle("small", p.brought);
      if (shown) continue;
      const { left, top } = project(p.x, high, p.y);
      tag.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
    }
  }
}
