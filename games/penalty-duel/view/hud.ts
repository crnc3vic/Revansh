import { type Seat, seatLook, shapePath } from "@gamerr/kit";
import { isDouble, type State, shooterOf, sideKey, sideOf } from "../sim/index.ts";
import { RULES } from "../sim/rules.ts";
import type { Text } from "../text/en.ts";
import "./hud.css";

/** Scores in seat order, whose kick it is, and what came of it. */
export class Hud {
  readonly root = element("div", "td-hud");
  private readonly cells = new Map<number, { cell: HTMLElement; score: HTMLElement; gain: HTMLElement }>();
  private readonly round = element("div", "td-round");
  private readonly line = element("div", "td-line");
  private readonly lineText = element("span", "");
  private readonly clock = element("strong", "");
  private readonly call = element("div", "td-call");
  private readonly verdict = element("div", "td-verdict");
  private readonly seats: readonly Seat[];
  private readonly text: Text;
  private callFor = 0;
  private shown = "";

  constructor(seats: readonly Seat[], text: Text) {
    this.seats = seats;
    this.text = text;
    const row = element("div", "td-scores");
    for (const { id, name } of seats) {
      const cell = element("div", "td-cell");
      cell.style.setProperty("--c", seatLook(id).color);
      const label = element("span", "td-name");
      label.textContent = name;
      const score = element("strong", "");
      const gain = element("em", "");
      cell.append(icon(id), score, label, gain);
      row.append(cell);
      this.cells.set(id, { cell, score, gain });
    }
    this.line.append(this.lineText, this.clock);
    this.root.append(row, this.round, this.line, this.verdict, this.call);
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
    const shooter = shooterOf(state);
    for (const p of state.players) {
      const c = this.cells.get(p.seat);
      if (!c) continue;
      setText(c.score, String(p.score));
      setText(c.gain, p.gained > 0 ? `+${p.gained}` : "");
      c.cell.classList.toggle("kicks", p.seat === shooter);
      c.cell.classList.toggle("out", state.tied !== null && !state.tied.includes(p.seat));
    }
    const limit = state.phase === "tip" ? RULES.tipSeconds : state.phase === "aim" ? RULES.aimSeconds : 0;
    const left = Math.ceil(limit - state.t);
    setText(this.clock, limit > 0 && left <= 3 ? String(Math.max(1, left)) : "");
    const key = `${state.kick} ${state.phase}`;
    if (key === this.shown) return;
    this.shown = key;
    this.root.dataset.phase = state.phase;
    const name = this.seats.find((s) => s.id === shooter)?.name ?? "";
    this.line.style.setProperty("--c", seatLook(shooter).color);
    setText(this.round, roundName(state, this.text));
    this.round.classList.toggle("hot", isDouble(state) || state.tied !== null);
    setText(
      this.lineText,
      state.phase === "tip"
        ? this.text.whispers(name)
        : state.phase === "aim"
          ? this.text.takesAim(name)
          : this.text.checkYourTip,
    );
    if (state.phase === "after") this.judge(state);
  }

  private judge(state: Readonly<State>): void {
    const keepers = state.players.filter((p) => p.fate !== null);
    const beaten = keepers.filter((p) => p.fate === "beaten").length;
    const real = sideOf(state.shot?.x ?? 0);
    const { verdict, saidSides, ...text } = this.text;
    const title = element("h2", "");
    const line = element("p", "");
    if (state.outcome === "in") {
      title.textContent =
        beaten === 0
          ? verdict.saved
          : beaten === keepers.length
            ? keepers.length === 1
              ? verdict.goal
              : text.beatAll
            : text.beat(beaten, keepers.length);
    } else title.textContent = verdict[state.outcome ?? "wide"];
    line.textContent = state.shot?.auto
      ? text.justRolled
      : state.told === real
        ? text.saidTrue(saidSides[sideKey(state.told)])
        : text.saidFalse(saidSides[sideKey(state.told)], saidSides[sideKey(real)]);
    this.verdict.replaceChildren(title, line);
  }
}

function roundName(state: Readonly<State>, text: Text): string {
  if (state.tied) return text.suddenDeath;
  if (isDouble(state)) return text.lastRound;
  return state.rounds === 1 ? text.oneKickEach : text.round(state.round + 1, state.rounds);
}

function element(tag: string, className: string): HTMLElement {
  const el = document.createElement(tag);
  if (className) el.className = className;
  return el;
}

function setText(el: HTMLElement, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

function icon(seat: number): Element {
  const ns = "http://www.w3.org/2000/svg";
  const { color, shape } = seatLook(seat);
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", shapePath(shape));
  path.setAttribute("fill", color);
  path.setAttribute("stroke", "#17302f");
  path.setAttribute("stroke-width", "1.8");
  path.setAttribute("stroke-linejoin", "round");
  svg.append(path);
  return svg;
}
