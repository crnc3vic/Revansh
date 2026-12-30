import { type Seat, seatIcon, seatLook } from "@gamerr/kit";
import { wordIn } from "@gamerr/kit/doodles";
import { clue, isFinal, type Player, type State, secret, sideOf } from "../sim/index.ts";
import type { Text } from "../text/en.ts";
import { FRAMES } from "./gallery.ts";
import { Wall } from "./wall.ts";
import "./hud.css";

const BUBBLE_SECONDS = 3.5;

interface Place {
  bubble: HTMLElement;
  plate: HTMLElement;
  score: HTMLElement;
  gain: HTMLElement;
  /** Seconds that the bubble stays, or less than 0. */
  left: number;
  heard: number;
  solved: boolean;
}

/** Everything that people read: the clue, the clock, guesses, names and scores. */
export class Hud {
  readonly root = el("div", "bs-hud");
  private readonly text: Text;
  private readonly names: Map<number, string>;
  private readonly clue = el("div", "bs-clue");
  private readonly clock = el("div", "bs-clock");
  private readonly time = el("strong", "");
  private readonly ring: SVGCircleElement;
  private readonly round = el("div", "bs-round");
  private readonly call = el("div", "bs-call");
  private readonly news = el("div", "bs-news");
  private readonly tags = [el("div", "bs-tag"), el("div", "bs-tag")] as const;
  private readonly places = new Map<number, Place>();
  private readonly wall: Wall;
  private clueKey = "";
  private phaseKey = "";
  private callFor = 0;

  constructor(seats: readonly Seat[], spots: ReadonlyMap<number, number>, width: number, text: Text) {
    this.text = text;
    this.names = new Map(seats.map((s) => [s.id, s.name]));
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", "0 0 100 100");
    for (const name of ["face", "rest"]) {
      const c = document.createElementNS(SVG, "circle");
      for (const [k, v] of Object.entries({ cx: 50, cy: 50, r: 43, class: name, pathLength: 100 }))
        c.setAttribute(k, `${v}`);
      svg.append(c);
    }
    this.ring = svg.lastElementChild as SVGCircleElement;
    this.clock.append(svg, this.time);
    this.wall = new Wall(this.names, text);
    this.root.append(this.clue, this.clock, this.round, ...this.tags, this.wall.root);
    this.tags.forEach((tag, i) => {
      tag.style.left = `${(FRAMES[i as 0 | 1] as { x: number }).x}px`;
    });
    for (const { id, name } of seats) {
      const bubble = el("div", "bs-bubble");
      const plate = el("div", "bs-plate");
      const score = el("strong", "");
      const gain = el("div", "bs-gain");
      plate.append(el("span", "", name), score);
      for (const part of [bubble, plate, gain]) {
        part.style.left = `${spots.get(id)}px`;
        part.style.setProperty("--c", seatLook(id).color);
        part.style.setProperty("--ink", seatLook(id).ink);
      }
      plate.style.width = `${width - 14}px`;
      bubble.style.maxWidth = `${width + 50}px`;
      this.root.append(plate, bubble, gain);
      this.places.set(id, { bubble, plate, score, gain, left: -1, heard: 0, solved: false });
    }
    this.root.append(this.call, this.news);
  }

  say(text: string, seconds = 1.5): void {
    this.call.textContent = text;
    this.call.classList.remove("show");
    void this.call.offsetWidth;
    this.call.classList.add("show");
    this.callFor = seconds;
  }

  update(state: Readonly<State>, dt: number): void {
    if (this.callFor > 0) {
      this.callFor -= dt;
      if (this.callFor <= 0) this.call.classList.remove("show");
    }
    const key = `${state.round}${state.phase}`;
    if (key !== this.phaseKey) {
      this.phaseKey = key;
      this.root.dataset.phase = state.phase;
      this.turnPage(state);
    }
    this.showClue(state);
    this.wall.update(state);
    const running = state.phase === "draw";
    const left = Math.max(0, state.left);
    setText(this.time, running ? `${Math.ceil(left)}` : "");
    this.ring.style.strokeDashoffset = `${running ? 100 - (left / state.drawSeconds) * 100 : 0}`;
    this.clock.classList.toggle("late", running && left <= 10);
    for (const p of state.players) this.showPlayer(state, p, dt);
  }

  /** What changes only when a phase begins. */
  private turnPage(state: Readonly<State>): void {
    const words = this.text;
    const artist = (side: 0 | 1) => state.pages[side].seat;
    setText(
      this.round,
      state.decider
        ? words.tieBreak
        : isFinal(state)
          ? words.finalDouble
          : words.roundOf(state.round + 1, state.rounds),
    );
    if (state.phase === "ready") {
      // Named by seat number, not by page. Who has which page stays a secret.
      const [a, b] = [artist(0), artist(1)].sort((x, y) => x - y) as [number, number];
      const who = el("div", "bs-who");
      who.append(
        seatIcon(a),
        el("span", "", this.name(a)),
        el("em", "", words.and),
        seatIcon(b),
        el("span", "", this.name(b)),
      );
      const head = state.decider ? words.decider : isFinal(state) ? words.finalRound : words.round(state.round + 1);
      const text = state.decider ? words.tied : isFinal(state) ? words.double : words.whose;
      this.news.replaceChildren(el("h2", "", head), who, el("p", "", text));
    }
    if (state.phase === "reveal") {
      state.pages.forEach((page, i) => {
        const tag = this.tags[i as 0 | 1];
        const line = el("div", "bs-by");
        line.append(seatIcon(page.seat), el("span", "", this.name(page.seat)));
        const fans = el("div", "bs-fans");
        fans.append(...page.fans.map(seatIcon));
        if (page.fans.length === 0) fans.textContent = words.nobody;
        else fans.append(el("span", "", words.votes(page.fans.length)));
        tag.replaceChildren(line, fans);
      });
    }
  }

  private showClue(state: Readonly<State>): void {
    const open = state.phase === "reveal" || state.phase === "done";
    const letters = state.phase === "ready" ? [] : open ? [...wordIn(secret(state), state.lang)] : clue(state);
    const key = `${state.round}|${open}|${letters.map((c) => c ?? "_").join("")}`;
    if (key === this.clueKey) return;
    this.clueKey = key;
    this.clue.replaceChildren(
      ...letters.map((c) =>
        el("span", c === " " ? "gap" : c ? "open" : "", c === null || c === " " ? "" : c.toUpperCase()),
      ),
    );
  }

  private showPlayer(state: Readonly<State>, p: Player, dt: number): void {
    const place = this.places.get(p.seat);
    if (!place) return;
    setText(place.score, `${p.score}`);
    place.plate.classList.toggle("leads", p.score > 0 && state.players.every((q) => q.score <= p.score));
    const artist = sideOf(state, p.seat) !== null;
    place.plate.classList.toggle("draws", artist && (state.phase === "draw" || state.phase === "ready"));
    const reveal = state.phase === "reveal" || state.phase === "prizes";
    place.gain.classList.toggle("show", reveal && p.gained > 0);
    if (reveal) setText(place.gain, `+${p.gained}`);
    const solved = p.solvedAt !== null && (state.phase === "draw" || state.phase === "votes");
    const heard = p.guess?.n ?? 0;
    if (solved !== place.solved) {
      place.solved = solved;
      place.left = -1;
      place.bubble.classList.toggle("right", solved);
      if (solved)
        setText(place.bubble, p.order === 1 ? this.text.first : p.order === 2 ? this.text.second : this.text.gotIt);
    } else if (heard > place.heard && p.guess) {
      setText(place.bubble, p.guess.text);
      place.left = BUBBLE_SECONDS;
      place.bubble.classList.remove("show");
      void place.bubble.offsetWidth;
    }
    place.heard = heard;
    place.left -= dt;
    place.bubble.classList.toggle("show", solved || (place.left > 0 && !reveal && state.phase !== "ready"));
  }

  private name(seat: number): string {
    return this.names.get(seat) ?? "";
  }
}

const SVG = "http://www.w3.org/2000/svg";

function el(tag: string, className: string, text?: string): HTMLElement {
  const made = document.createElement(tag);
  if (className) made.className = className;
  if (text) made.textContent = text;
  return made;
}

function setText(node: HTMLElement, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}
