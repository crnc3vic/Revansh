import { type Seat, seatIcon, seatLook } from "@gamerr/kit";
import { el, setText } from "@gamerr/kit/dom";
import { bowlerOf, isDouble, isPlayed, type Pin, type State } from "../sim/index.ts";
import { RULES } from "../sim/rules.ts";
import type { Text } from "../text/en.ts";
import "./hud.css";

interface Tag {
  root: HTMLElement;
  mark: HTMLElement;
}

/** Painted boards: scores in seat order, a name for every pin, who bowls, and what came of it. */
export class Hud {
  readonly root = el("div", "dp-hud");
  private readonly names: ReadonlyMap<number, string>;
  private readonly cells = new Map<number, { cell: HTMLElement; score: HTMLElement; shown: number }>();
  private readonly tags = new Map<number, Tag>();
  private readonly round = el("div", "dp-round");
  private readonly bowler = el("div", "dp-bowler");
  private readonly task = el("div", "dp-task");
  private readonly taskText = el("span");
  private readonly clock = el("strong");
  private readonly verdict = el("div", "dp-verdict");
  private readonly call = el("div", "dp-call");
  private readonly text: Text;
  private callFor = 0;
  private shown = "";

  constructor(seats: readonly Seat[], text: Text) {
    this.text = text;
    this.names = new Map(seats.map((s) => [s.id, s.name]));
    const row = el("div", "dp-scores");
    const tags = el("div", "dp-tags");
    for (const { id, name } of seats) {
      const score = el("strong", "", "0");
      const cell = el("div", "dp-cell", seatIcon(id), score, el("span", "", name));
      cell.style.setProperty("--c", seatLook(id).color);
      row.append(cell);
      this.cells.set(id, { cell, score, shown: 0 });
      const mark = el("em");
      const tag = el("div", "dp-tag", seatIcon(id), el("span", "", name), mark);
      tag.style.setProperty("--c", seatLook(id).color);
      tags.append(tag);
      this.tags.set(id, { root: tag, mark });
    }
    this.task.append(this.taskText, this.clock);
    this.root.append(tags, row, this.round, this.bowler, this.task, this.verdict, this.call);
  }

  name(seat: number): string {
    return this.names.get(seat) ?? this.text.wood;
  }

  say(text: string, seconds: number): void {
    setText(this.call, text);
    this.call.classList.remove("show");
    void this.call.offsetWidth;
    this.call.classList.add("show");
    this.callFor = seconds;
  }

  /** Puts the name of a pin at a place of the stage: above the head in the back row, below the feet in front. */
  tag(pin: Pin, x: number, y: number, state: Readonly<State>, inAir: boolean): void {
    const tag = this.tags.get(pin.seat);
    if (!tag) return;
    const after = state.phase === "after" || state.phase === "over";
    const gained = state.players.find((p) => p.seat === pin.seat)?.gained ?? 0;
    // Only that somebody has chosen, never what.
    const chosen = state.phase === "choose" && pin.pick !== null;
    setText(tag.mark, after ? (gained > 0 ? `+${gained}` : "") : chosen ? "✓" : "");
    tag.root.classList.toggle("back", pin.row === 1);
    tag.root.classList.toggle("air", inAir);
    tag.root.classList.toggle("fell", pin.fell !== null);
    tag.root.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, ${pin.row === 1 ? "-100%" : "0"})`;
    tag.root.style.visibility = "visible";
  }

  /** The names go down with the pins. */
  hideTags(): void {
    for (const { root } of this.tags.values()) root.style.visibility = "hidden";
  }

  update(state: Readonly<State>, dt: number): void {
    if (this.callFor > 0) {
      this.callFor -= dt;
      if (this.callFor <= 0) this.call.classList.remove("show");
    }
    const bowler = bowlerOf(state);
    const after = state.phase === "after" || state.phase === "over";
    // The points arrive when the flying ones do.
    const waits = state.phase === "after" && state.t < 1.35;
    const now = (p: { score: number; gained: number }) => (waits ? p.score - p.gained : p.score);
    const most = Math.max(...state.players.map(now));
    for (const p of state.players) {
      const c = this.cells.get(p.seat);
      if (!c) continue;
      const score = now(p);
      if (c.shown !== score) {
        c.shown = score;
        setText(c.score, String(score));
        c.cell.classList.remove("up");
        void c.cell.offsetWidth;
        c.cell.classList.add("up");
      }
      c.cell.classList.toggle("leads", most > 0 && score === most);
      c.cell.classList.toggle("bowls", p.seat === bowler);
      c.cell.classList.toggle("out", state.tied !== null && !state.tied.includes(p.seat));
    }
    if (state.phase === "choose") {
      const left = Math.ceil(RULES.chooseSeconds - state.t);
      setText(this.clock, left <= 5 && state.ready === 0 ? String(Math.max(1, left)) : "");
      const missing = state.pins.filter((p) => isPlayed(p) && p.pick === null).map((p) => p.seat);
      if (!state.shot) missing.push(bowler);
      setText(
        this.taskText,
        state.tied
          ? this.text.fullRack
          : missing.length === 1 && state.t > 3
            ? this.text.waitingFor(this.name(missing[0] as number))
            : this.text.pinsChoose,
      );
    }
    this.bowler.classList.toggle("done", state.phase === "choose" && state.shot !== null);
    const key = `${state.ball} ${state.phase}`;
    if (key === this.shown) return;
    this.shown = key;
    this.root.dataset.phase = state.phase;
    if (state.phase === "line") {
      this.bowler.style.setProperty("--c", seatLook(bowler).color);
      this.bowler.replaceChildren(seatIcon(bowler), el("span", "", this.text.bowls(this.name(bowler))));
      this.hideTags();
      setText(this.round, roundName(state, this.text));
      this.round.classList.toggle("hot", isDouble(state) || state.tied !== null);
    }
    if (after) this.judge(state);
  }

  private judge(state: Readonly<State>): void {
    const { text } = this;
    const title = state.call === "down" ? text.gotPins(state.felled) : text.calls[state.call];
    const lines = [el("h2", "", title)];
    if (state.call === "domino" || state.call === "clear") lines.push(el("p", "", text.gotPins(state.felled)));
    const groups = new Map<string, string[]>();
    for (const p of state.pins) {
      if (p.fell !== "clash") continue;
      const spot = `${p.row} ${p.x}`;
      groups.set(spot, [...(groups.get(spot) ?? []), this.name(p.seat)]);
    }
    const crash = [...groups.values()].map((names) => text.clash(names)).join(", ");
    if (crash) lines.push(el("p", "", state.call === "clash" ? crash : `${text.calls.clash} ${crash}`));
    else if (state.shot?.lazy) lines.push(el("p", "", text.lazy));
    this.verdict.replaceChildren(...lines);
  }

  /** Points fly from the stage to the score of their owner. */
  fly(seat: number, points: number, x: number, y: number): void {
    const cell = this.cells.get(seat)?.cell;
    if (!cell || points <= 0) return;
    const coin = el("div", "dp-coin", `+${points}`);
    coin.style.setProperty("--c", seatLook(seat).color);
    const to = (cell.parentElement?.offsetLeft ?? 0) + cell.offsetLeft + cell.offsetWidth / 2;
    this.root.append(coin);
    coin
      .animate(
        [
          { transform: `translate(${x}px, ${y}px) scale(0.4)`, opacity: 0 },
          { transform: `translate(${x}px, ${y - 60}px) scale(1.25)`, opacity: 1, offset: 0.25 },
          { transform: `translate(${x}px, ${y - 60}px) scale(1)`, opacity: 1, offset: 0.5 },
          { transform: `translate(${to}px, 110px) scale(0.6)`, opacity: 1 },
        ],
        { duration: 1300, easing: "ease-in-out", fill: "forwards" },
      )
      .finished.then(
        () => coin.remove(),
        () => coin.remove(),
      );
  }
}

function roundName(state: Readonly<State>, text: Text): string {
  if (state.tied) return text.playoff;
  if (isDouble(state)) return text.lastRound;
  return state.rounds === 1 ? text.oneBallEach : text.round(state.round + 1, state.rounds);
}
