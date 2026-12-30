import { type Lang, type Seat, seatIcon, seatLook } from "@gamerr/kit";
import { el, picture, setText } from "@gamerr/kit/dom";
import { nameOf, whyWins } from "../phone.ts";
import { authorNow, duelOpen, guessersOf, isDone, type State } from "../sim/index.ts";
import { RULES } from "../sim/rules.ts";
import type { Text } from "../text/en.ts";
import "./hud.css";

/** The size of an answer that is short enough, in pixels. The same as in the style sheet. */
const LARGEST = 104;
const LETTERS = ["A", "B", "C"];

/** All text on the TV. It is rebuilt only when a part begins; in between, classes change. */
export class Hud {
  readonly root = el("div", "oc-hud");
  private readonly stage = el("div", "oc-cards");
  private readonly label = el("div", "oc-round");
  private readonly hand = el("i", "oc-hand");
  private readonly seconds = el("b", "");
  private readonly clock = el("div", "oc-clock", dial(), this.hand, this.seconds);
  private readonly plates = new Map<number, { root: HTMLElement; score: HTMLElement; plus: HTMLElement }>();
  /** The little cards on the line, one for each player, while everybody writes. */
  private readonly slips = new Map<number, HTMLElement>();
  private readonly line = el("div", "oc-line", rope());
  private readonly text: Text;
  private readonly lang: Lang;
  private shown = "";
  private tick = -1;

  constructor(seats: readonly Seat[], text: Text, lang: Lang) {
    this.text = text;
    this.lang = lang;
    this.root.style.setProperty("--paper", `url(${paper()})`);
    this.root.append(this.line, this.stage, this.label, this.clock);
    for (const { id, name } of seats) {
      const score = el("strong", "", "0");
      const plus = el("em", "");
      const root = el("div", "oc-plate", seatIcon(id), el("span", "oc-name", name), score, plus);
      root.style.setProperty("--c", seatLook(id).color);
      const slip = el("div", "oc-slip", seatIcon(id), el("span", "", "…"));
      this.plates.set(id, { root, score, plus });
      this.slips.set(id, slip);
      this.line.append(slip);
      this.root.append(root);
    }
    this.root.style.setProperty("--plate", `${Math.min(344, Math.floor(1728 / seats.length) - 12)}px`);
    if (seats.length > 5) this.root.classList.add("many");
  }

  /** Puts a player's plate and card in line with the puppet. */
  place(seat: number, x: number): void {
    const move = `translateX(${x.toFixed(1)}px)`;
    const [plate, slip] = [this.plates.get(seat), this.slips.get(seat)];
    if (plate) plate.root.style.transform = move;
    // The rope hangs lower in the middle.
    if (slip) slip.style.transform = `${move} translateY(${(26 * (1 - ((x - 960) / 960) ** 2)).toFixed(1)}px)`;
  }

  /** Returns true once for each of the last five seconds. */
  update(state: Readonly<State>): boolean {
    const { classList } = this.root;
    classList.toggle("marked", state.marked || state.phase === "duelEnd");
    classList.toggle("paid", state.paid);
    classList.toggle("open", state.phase !== "duel" || duelOpen(state));
    const key = `${state.phase}${state.round}.${state.turn}`;
    if (key !== this.shown && state.phase !== "over") {
      this.shown = key;
      this.root.dataset.phase = state.phase;
      this.build(state);
    }
    if (state.paid && state.verdict) {
      const n = state.players.length - 1 - guessersOf(state, authorNow(state).asked).length;
      const stamp = this.stage.querySelector(".oc-stamp");
      if (stamp) setText(stamp, state.verdict === "fooled" ? this.text.fooled(n) : this.text[state.verdict]);
    }
    const top = Math.max(1, ...state.players.map((p) => p.score));
    const asks = state.phase === "write" || state.phase === "guess";
    const author = state.phase === "guess" || state.phase === "reveal" ? authorNow(state) : null;
    for (const p of state.players) {
      const plate = this.plates.get(p.seat);
      if (!plate) continue;
      setText(plate.score, String(p.score));
      if (p.gained > 0) setText(plate.plus, `+${p.gained}`);
      plate.plus.classList.toggle("show", p.gained > 0);
      const done = asks && p !== author && isDone(state, p);
      plate.root.classList.toggle("done", done);
      plate.root.classList.toggle("on", p === author);
      plate.root.classList.toggle("lead", p.score === top);
      const slip = this.slips.get(p.seat);
      slip?.classList.toggle("done", done);
      if (slip?.lastChild) setText(slip.lastChild as Element, done ? "✓" : "…");
    }
    return this.time(state);
  }

  private time(state: Readonly<State>): boolean {
    const total = { write: RULES.write, guess: RULES.guess, duel: RULES.duel }[state.phase as "write"];
    const running = total !== undefined && duelOpen(state) === (state.phase === "duel");
    const left = Math.max(0, state.clock);
    this.hand.style.transform = `rotate(${running ? ((1 - left / total) * 360).toFixed(1) : 0}deg)`;
    const seconds = running && left <= 10 && left > 0 ? Math.ceil(left) : -1;
    if (seconds === this.tick) return false;
    this.tick = seconds;
    this.clock.classList.toggle("late", seconds > 0);
    if (seconds > 0) setText(this.seconds, String(seconds));
    return seconds > 0 && seconds <= 5;
  }

  private build(state: Readonly<State>): void {
    const { text } = this;
    const inDuel = state.duel.card !== null;
    const last = state.times > 1;
    this.label.replaceChildren(
      el("span", "", inDuel ? text.tie : last ? text.lastRound : text.round(state.round + 1, state.rounds)),
      ...(last && !inDuel ? [el("b", "", text.doublePoints)] : []),
    );
    for (const p of state.players)
      this.plates.get(p.seat)?.root.classList.toggle("off", inDuel && !state.duel.tied.includes(p.seat));
    this.stage.replaceChildren(...this.cards(state));
    // Some letters are three times as wide as others, so only the line itself knows its size.
    const line = this.stage.querySelector<HTMLElement>(".oc-answer h1, .oc-head h1");
    if (line && line.scrollWidth > line.clientWidth)
      line.style.fontSize = `${Math.floor((LARGEST * line.clientWidth) / line.scrollWidth) - 1}px`;
  }

  private cards(state: Readonly<State>): Node[] {
    const { text } = this;
    switch (state.phase) {
      case "intro":
        return [
          el(
            "div",
            "oc-card oc-head",
            el("h1", "", state.times > 1 ? text.lastRound : text.round(state.round + 1, state.rounds)),
            el("p", "", state.times > 1 ? text.doublePoints : text.secretQuestions),
          ),
        ];
      case "write":
        return [
          el(
            "div",
            "oc-card oc-head",
            el("h1", "", text.writeHead),
            el("p", "", text.secretQuestions),
            el("p", "oc-hint", text.writeHint),
          ),
        ];
      case "guess":
      case "reveal": {
        const author = authorNow(state);
        const voters = (i: number) => (state.phase === "reveal" ? guessersOf(state, i) : []);
        const note = state.phase === "reveal" && author.lent ? [el("div", "oc-lent", text.lent)] : [];
        return this.puzzle(
          author.questions,
          author.asked,
          voters,
          [seatIcon(author.seat), text.answers(nameOf(state, author.seat, this.lang))],
          author.answer ?? "",
          state.phase === "guess" ? text.whatWasAsked : "",
          note,
        );
      }
      case "duel":
      case "duelEnd": {
        const { card, winner } = state.duel;
        if (!card) return [];
        const nobody = state.phase === "duelEnd" && winner === null;
        return this.puzzle(
          card.questions,
          card.asked,
          (i) => (state.phase === "duelEnd" ? guessersOf(state, i) : []),
          [nobody ? text.nobodyGotIt : text.studioAnswers],
          card.answer,
          winner !== null
            ? text.gotIt(nameOf(state, winner, this.lang))
            : nobody
              ? whyWins(state, text, this.lang)
              : text.firstTapWins,
          [],
        );
      }
      default:
        return [];
    }
  }

  /** The answer on top, and below it the three questions with those who chose them. */
  private puzzle(
    questions: readonly string[],
    asked: number,
    voters: (question: number) => number[],
    who: (Node | string)[],
    answer: string,
    ask: string,
    notes: HTMLElement[],
  ): Node[] {
    const small = questions.some((question) => question.length > 32) ? "small" : "";
    const cards = questions.map((question, i) => {
      const seats = voters(i).map(seatIcon);
      seats.forEach((icon, n) => {
        icon.style.setProperty("--n", String(n));
      });
      const card = el(
        "div",
        `oc-card oc-question ${i === asked ? "right" : "wrong"}`,
        el("i", "oc-letter", LETTERS[i] as string),
        el("span", small, question),
        el("div", "oc-voters", ...seats),
      );
      card.style.setProperty("--i", String(i));
      return card;
    });
    return [
      el("div", "oc-row", ...cards),
      el(
        "div",
        "oc-card oc-answer",
        el("p", "oc-who", ...who),
        el("h1", "", this.text.quote(answer)),
        el("p", "oc-ask", ask),
        el("div", "oc-stamp"),
        ...notes,
      ),
    ];
  }
}

/** The face of the wall clock. Its hand goes round once in the time of a part. */
const dial = () =>
  picture(
    "oc-dial",
    "0 0 200 200",
    `<circle cx="100" cy="100" r="97" fill="#edae49"/><circle cx="100" cy="100" r="85" fill="#f0e2c8"/>${Array.from(
      { length: 12 },
      (_, i) => `<path d="M100 24v${i % 3 ? 9 : 17}" transform="rotate(${i * 30} 100 100)"/>`,
    ).join("")}<g stroke="#20304a" stroke-width="7" stroke-linecap="round"></g>`,
  );

const rope = () =>
  picture(
    "oc-rope",
    "0 0 1920 60",
    `<path d="M0 6Q960 58 1920 6" fill="none" stroke="#c9b48c" stroke-width="5" stroke-dasharray="14 3"/>`,
  );

/** The grain of cheap paper, as a tile that lies over a colour. */
function paper(): string {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 180;
  const c = canvas.getContext("2d") as CanvasRenderingContext2D;
  for (let i = 0; i < 900; i++) {
    c.strokeStyle = i % 2 ? "rgb(110 80 40 / 0.09)" : "rgb(255 255 255 / 0.2)";
    const [x, y, a] = [Math.random() * 180, Math.random() * 180, Math.random() * 6.3];
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9);
    c.stroke();
  }
  return canvas.toDataURL();
}
