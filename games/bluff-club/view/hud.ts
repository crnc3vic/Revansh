import { type Lang, type Seat, seatIcon, seatLook } from "@gamerr/kit";
import { nameOf } from "../phone.ts";
import { factNow, type Player, playerAt, type State, times, votersOf } from "../sim/index.ts";
import { RULES } from "../sim/rules.ts";
import type { Text } from "../text/en.ts";
import "./hud.css";

/** All text on the TV. It is rebuilt only when a part begins; in between, classes change. */
export class Hud {
  readonly root = el("div", "bc-hud");
  private readonly top = el("div", "bc-top");
  private readonly clock = el("div", "bc-clock");
  private readonly bar = el("div", "bc-bar");
  private readonly board = el("div", "bc-board");
  private readonly middle = el("div", "bc-middle");
  private readonly flow = el("div", "bc-flow", this.board, this.middle);
  /** Where the text above the heads ends, in pixels. */
  bottom = 0;
  private readonly tags = new Map<number, HTMLElement>();
  private readonly plates = new Map<number, { root: HTMLElement; score: HTMLElement; plus: HTMLElement }>();
  private readonly text: Text;
  private readonly lang: Lang;
  private shown = "";
  private tick = -1;

  constructor(seats: readonly Seat[], text: Text, lang: Lang) {
    this.text = text;
    this.lang = lang;
    this.root.append(this.top, this.bar, this.flow, this.clock);
    for (const { id, name } of seats) {
      const score = el("strong", "", "0");
      const plus = el("em", "");
      const label = el("span", "bc-name", name);
      const root = el("div", "bc-plate", seatIcon(id), label, score, plus);
      root.style.setProperty("--c", seatLook(id).color);
      const tag = el("div", "bc-tag");
      this.plates.set(id, { root, score, plus });
      this.tags.set(id, tag);
      this.root.append(root, tag);
    }
    this.root.style.setProperty("--plate", `${Math.min(300, Math.floor(1728 / seats.length) - 12)}px`);
    if (seats.length > 6) this.root.classList.add("many");
  }

  /** Puts a player's name under their head. */
  place(seat: number, x: number): void {
    const plate = this.plates.get(seat);
    const tag = this.tags.get(seat);
    if (plate) plate.root.style.transform = `translateX(${x.toFixed(1)}px)`;
    if (tag) tag.style.transform = `translateX(${x.toFixed(1)}px)`;
  }

  /** Returns true once for each of the last five seconds. */
  update(state: Readonly<State>): boolean {
    // First the classes. Measuring the new text with the old ones would show secrets for a moment.
    this.root.classList.toggle("marked", (state.phase === "truth" && state.paid) || state.phase === "duelEnd");
    this.root.classList.toggle("named", state.phase === "lie" && state.paid);
    this.root.classList.toggle("open", state.phase !== "duel" || state.age >= RULES.duelRead);
    const key = `${state.phase}${state.round}.${state.turn}.${state.duel.count}`;
    if (key !== this.shown) {
      this.shown = key;
      this.root.dataset.phase = state.phase;
      this.build(state);
      this.bottom = this.flow.offsetTop + this.flow.offsetHeight;
    }
    for (const p of state.players) {
      const plate = this.plates.get(p.seat);
      if (!plate) continue;
      setText(plate.score, String(p.score));
      const plus = p.gained > 0;
      if (plus) setText(plate.plus, `+${p.gained}`);
      plate.plus.classList.toggle("show", plus);
    }
    return this.time(state);
  }

  private time(state: Readonly<State>): boolean {
    const total = { write: RULES.write, vote: RULES.vote, point: RULES.point, duel: RULES.duel }[
      state.phase as "write"
    ];
    const running = total !== undefined && !(state.phase === "duel" && state.age < RULES.duelRead);
    const left = Math.max(0, state.clock);
    this.bar.style.transform = `scaleX(${running ? (left / (total * state.slow)).toFixed(4) : 0})`;
    const seconds = running && left <= 10 && left > 0 ? Math.ceil(left) : -1;
    if (seconds === this.tick) return false;
    this.tick = seconds;
    this.clock.classList.toggle("show", seconds > 0);
    if (seconds > 0) setText(this.clock, String(seconds));
    return seconds > 0 && seconds <= 5;
  }

  private build(state: Readonly<State>): void {
    const { phase } = state;
    const { text } = this;
    const fact = factNow(state);
    const inDuel = state.duel.count > 0;
    this.top.replaceChildren(
      el("span", "", inDuel ? text.tieAtTheTop : text.questionOf(state.round + 1, state.rounds)),
      ...(!inDuel && times(state) > 1 ? [el("b", "", text.doublePoints)] : []),
      ...(phase === "write" ? [el("strong", "", text.writeALie)] : []),
    );
    const right = state.cards.find((c) => c.truth)?.text ?? "";
    const known = phase === "scores" || phase === "duelEnd" || phase === "over";
    const [before, after] = fact.text.split("____") as [string, string];
    const gap = el("i", "bc-gap", phase === "truth" || known ? right : "\u00a0");
    if (known) gap.classList.add("filled");
    this.board.replaceChildren(before, gap, after);
    this.board.classList.toggle("long", fact.text.length > 72);
    for (const [seat, tag] of this.tags) {
      tag.replaceChildren(...this.tagFor(state, playerAt(state, seat) as Player));
      this.plates.get(seat)?.root.classList.toggle("off", phase.startsWith("duel") && !state.duel.tied.includes(seat));
    }
    this.middle.replaceChildren(...this.content(state));
  }

  private tagFor(state: Readonly<State>, p: Readonly<Player>): Node[] {
    if (state.phase !== "lie" || p.point === null || state.order[state.turn] !== state.big) return [];
    const writers = state.cards[state.big]?.authors ?? [];
    if (writers.includes(p.seat)) return [];
    return [el("div", writers.includes(p.point) ? "right" : "wrong", seatIcon(p.point))];
  }

  /** The answers with the players who chose them. The truth gets its mark when `marked` is set. */
  private answers(state: Readonly<State>): Node {
    return grid(
      state.cards.map((c, i) => {
        const card = el("div", `bc-card ${c.truth ? "truth" : "lie"}`, c.text, faces(votersOf(state, i), "bc-voters"));
        if (c.truth) card.dataset.mark = this.text.isTrue;
        return card;
      }),
    );
  }

  private ranking(state: Readonly<State>): Node {
    const best = [...state.players].sort((a, b) => b.score - a.score);
    const top = Math.max(1, best[0]?.score ?? 0);
    return el(
      "div",
      "bc-ranking",
      ...best.map((p) => {
        // Equal scores share a place.
        const place = 1 + best.filter((o) => o.score > p.score).length;
        const bar = el("div", "bc-score", el("strong", "", String(p.score)));
        bar.style.setProperty("--c", seatLook(p.seat).color);
        bar.style.setProperty("--ink", seatLook(p.seat).ink);
        bar.style.setProperty("--w", (p.score / top).toFixed(3));
        return el("div", "bc-row", el("b", "", `${place}.`), seatIcon(p.seat), el("span", "", p.name), bar);
      }),
    );
  }

  private content(state: Readonly<State>): Node[] {
    const { phase, cards } = state;
    const { text } = this;
    switch (phase) {
      case "intro":
        return [el("h2", "bc-call", times(state) > 1 ? text.lastDouble : text.question(state.round + 1))];
      case "write":
        return [];
      case "vote":
        return [grid(cards.map((c) => el("div", "bc-card", c.text)))];
      case "truth":
        return [this.answers(state)];
      case "scores":
        return [this.ranking(state)];
      case "point":
      case "lie": {
        const index = phase === "point" ? state.big : (state.order[state.turn] as number);
        const card = cards[index];
        if (!card) return [];
        const writers =
          card.authors.length > 0
            ? card.authors.map((s) => el("span", "", seatIcon(s), nameOf(state, s, this.lang)))
            : [el("span", "", text.houseLie)];
        return [
          el(
            "div",
            "bc-big",
            ...(phase === "point" ? [el("p", "", text.whoWrote)] : []),
            el("h2", card.text.length > 24 ? "small" : "", card.text),
            believers(votersOf(state, index), text),
            ...(phase === "lie"
              ? [el("p", "bc-reveal", text.writtenBy(card.authors.length)), el("div", "bc-writer", ...writers)]
              : []),
          ),
        ];
      }
      case "duel":
        return [el("p", "bc-first", text.firstTapWins), grid(cards.map((c) => el("div", "bc-card", c.text)))];
      case "duelEnd":
        return [this.answers(state)];
      case "over":
        return [];
    }
  }
}

function believers(seats: readonly number[], text: Text): HTMLElement {
  return el("div", "bc-believed", text.believedBy(seats.length), faces(seats, "bc-by"));
}

const faces = (seats: readonly number[], className: string) => el("div", className, ...seats.map(seatIcon));

function grid(cards: HTMLElement[]): HTMLElement {
  const box = el("div", `bc-grid ${cards.length > 4 ? "three" : "two"}`, ...cards);
  cards.forEach((card, i) => {
    card.style.setProperty("--i", String(i));
    if ((card.firstChild?.textContent?.length ?? 0) > 18) card.classList.add("small");
  });
  return box;
}

/** Text always goes in as text, never as HTML. */
function el(tag: string, className: string, ...children: (Node | string)[]): HTMLElement {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

function setText(node: HTMLElement, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}
