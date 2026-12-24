import { type Lang, type Seat, seatIcon, seatLook } from "@gamerr/kit";
import { artistOf, fallen, hasAnswered, isLast, payAt, playerAt, rounds, type State, votersOf } from "../sim/index.ts";
import { RULES } from "../sim/rules.ts";
import type { Text } from "../text/en.ts";
import { texts } from "../text/index.ts";
import "./hud.css";

interface Slab {
  root: HTMLElement;
  by: HTMLElement;
  fans: HTMLElement;
}

/** Everything that people read: who draws, the clock, the titles, names and scores. */
export class Hud {
  readonly root = el("div", "ml-hud");
  private readonly text: Text;
  private readonly round = el("div", "ml-round");
  private readonly clock = el("div", "ml-clock");
  private readonly head = el("div", "ml-head");
  private readonly task = el("div", "ml-task");
  private readonly slabs = el("div", "ml-slabs");
  private readonly sticks = el("div", "ml-sticks");
  private readonly plates = new Map<number, { root: HTMLElement; score: HTMLElement; gain: HTMLElement }>();
  private cards: Slab[] = [];
  private key = "";
  private down = -1;
  /** The drawing whose titles hang now. */
  private hung = "";

  constructor(seats: readonly Seat[], spots: ReadonlyMap<number, number>, width: number, lang: Lang) {
    this.text = texts.in(lang);
    for (let i = 0; i < RULES.extraLines; i++) this.sticks.append(el("i", ""));
    this.root.append(this.round, this.clock, this.head, this.task, this.slabs, this.sticks);
    for (const { id, name } of seats) {
      const root = el("div", "ml-plate");
      const score = el("strong", "");
      const gain = el("div", "ml-gain");
      root.append(el("span", "", name), score);
      for (const part of [root, gain]) {
        part.style.left = `${spots.get(id)}px`;
        part.style.setProperty("--c", seatLook(id).color);
        part.style.setProperty("--ink", seatLook(id).ink);
      }
      root.style.width = `${width - 14}px`;
      this.root.append(root, gain);
      this.plates.set(id, { root, score, gain });
    }
  }

  update(state: Readonly<State>): void {
    const key = `${state.round}|${state.phase}|${state.duel.count}`;
    if (key !== this.key) {
      this.key = key;
      this.turnPage(state);
    }
    const timed = state.phase === "draw" || state.phase === "vote";
    const left = Math.max(0, Math.ceil(state.clock));
    setText(this.clock, timed ? `${left}` : "");
    this.clock.classList.toggle("late", timed && left <= 10);
    this.sticks.classList.toggle("show", state.phase === "vote");
    [...this.sticks.children].forEach((stick, i) => {
      stick.classList.toggle("used", i >= RULES.extraLines - state.extra);
    });
    if (state.phase === "reveal") this.fall(state);
    const paid = state.phase === "reveal" && state.age >= payAt(state);
    const hideGain = state.phase === "reveal" && !paid;
    const scores = state.players.map((p) => p.score - (hideGain ? p.gained : 0));
    const best = Math.max(...scores);
    state.players.forEach((p, i) => {
      const plate = this.plates.get(p.seat);
      if (!plate) return;
      // The new score waits for its moment, or it would tell the end of the story.
      setText(plate.score, `${scores[i]}`);
      plate.root.classList.toggle("leads", best > 0 && scores[i] === best);
      plate.root.classList.toggle("done", hasAnswered(state, p));
      plate.root.classList.toggle(
        "out",
        state.phase === "duel" && (!state.duel.tied.includes(p.seat) || state.duel.out.includes(p.seat)),
      );
      plate.gain.classList.toggle("show", paid && p.gained > 0);
      if (paid) setText(plate.gain, `+${p.gained}`);
    });
  }

  /** What changes only when a phase begins. */
  private turnPage(state: Readonly<State>): void {
    const { text } = this;
    const duel = state.phase === "duel" || state.phase === "duelEnd";
    this.root.dataset.phase = state.phase;
    this.down = -1;
    if (state.phase === "over") return;
    setText(
      this.round,
      duel ? text.decider : isLast(state) ? text.lastDrawing : text.drawing(state.round + 1, rounds(state)),
    );
    const artist = artistOf(state);
    const name = (seat: number) => playerAt(state, seat)?.name ?? "";
    if (duel || artist === null) this.head.replaceChildren(el("span", "", text.wallDraws));
    else {
      this.head.replaceChildren(
        seatIcon(artist),
        el("b", "", name(artist)),
        el("span", "", state.phase === "pick" ? text.choosing : state.phase === "reveal" ? "" : text.isDrawing),
      );
    }
    const winner = state.duel.winner;
    setText(
      this.task,
      {
        pick: "",
        draw: text.writeNow,
        vote: text.whichTrue,
        reveal: text.whoBelieved,
        duel: text.firstTap,
        duelEnd: winner === null ? text.nobody : text.gotIt(name(winner)),
      }[state.phase],
    );
    if (state.phase === "pick" || state.phase === "draw") {
      this.slabs.replaceChildren();
      this.cards = [];
    }
    // A TV that was busy may never draw the start of a vote, so the slabs do not wait for that phase.
    const drawing = `${state.round}|${state.duel.count}`;
    if (state.cards.length > 0 && drawing !== this.hung) {
      this.hung = drawing;
      this.hang(state);
    }
    if (state.phase === "duelEnd")
      state.cards.forEach((card, i) => {
        this.cards[i]?.root.classList.add(card.truth ? "true" : "fell");
      });
    if (state.phase === "reveal")
      state.cards.forEach((_, i) => {
        this.cards[i]?.fans.replaceChildren(...votersOf(state, i).map(seatIcon));
      });
  }

  private hang(state: Readonly<State>): void {
    this.slabs.classList.toggle("many", state.cards.length > 5);
    this.cards = state.cards.map((card, i) => {
      const root = el("div", `ml-slab s${i % 4}`);
      const words = el("div", "ml-words", card.text);
      const by = el("div", "ml-by");
      const fans = el("div", "ml-fans");
      const foot = el("div", "ml-foot");
      foot.append(by, fans);
      root.append(words, foot);
      root.style.animationDelay = `${i * 0.06}s`;
      return { root, by, fans };
    });
    this.slabs.replaceChildren(...this.cards.map((c) => c.root));
  }

  /** Believed lies fall one by one. With the truth, every other writer is named too. */
  private fall(state: Readonly<State>): void {
    const down = fallen(state);
    if (down === this.down) return;
    this.down = down;
    const all = down === state.order.length;
    state.cards.forEach((card, i) => {
      const slab = this.cards[i] as Slab;
      const at = state.order.indexOf(i);
      if (card.truth) {
        if (!all) return;
        slab.root.classList.add("true");
        slab.by.textContent = this.text.theTruth;
        return;
      }
      if (at >= 0 ? at >= down : !all) return;
      slab.root.classList.add(at >= 0 ? "fell" : "unseen");
      if (slab.by.childNodes.length > 0) return;
      if (card.authors.length === 0) slab.by.textContent = at >= 0 ? this.text.ourLie : this.text.notSeen;
      for (const seat of card.authors)
        slab.by.append(seatIcon(seat), el("span", "", playerAt(state, seat)?.name ?? ""));
    });
  }
}

function el(tag: string, className: string, text?: string): HTMLElement {
  const made = document.createElement(tag);
  if (className) made.className = className;
  if (text) made.textContent = text;
  return made;
}

function setText(node: HTMLElement, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}
