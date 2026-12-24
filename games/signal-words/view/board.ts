import { type Lang, seatIcon } from "@gamerr/kit";
import { el, picture, setText } from "@gamerr/kit/dom";
import { nameOf, teamName } from "../phone.ts";
import { clueNow, giverOf, STOP, type State } from "../sim/index.ts";
import { RULES, TEAMS } from "../sim/rules.ts";
import type { Text } from "../text/en.ts";
import { sign } from "./dom.ts";

interface Flap {
  root: HTMLElement;
  votes: HTMLElement;
  hold: HTMLElement;
  shown: string;
}

/** The signal above, and the words on their flaps. */
export class Board {
  readonly root = el("div", "sw-board");
  /** True in the picture in which one of the last five seconds begins. */
  ticked = false;
  private readonly text: Text;
  private readonly lang: Lang;
  private readonly lead = el("p", "sw-lead");
  private readonly main = el("strong", "sw-main");
  private readonly pips = el("div", "sw-pips");
  private readonly clock = el("div", "sw-clock");
  private readonly turns = el("p", "sw-turns");
  private readonly bar = el("div", "sw-bar");
  private readonly grid = el("div", "sw-grid");
  private readonly stop = el("div", "sw-stop");
  private flaps: Flap[] = [];
  private second = -1;

  constructor(text: Text, lang: Lang) {
    this.text = text;
    this.lang = lang;
    const arm = picture(
      "sw-semaphore",
      "0 0 120 150",
      `<path d="M30 150V8" stroke="#0b0f1b" stroke-width="12"/>
       <g class="arm"><rect x="24" y="46" width="92" height="24" rx="3" fill="#e8483a"/><rect x="92" y="46" width="10" height="24" fill="#fff4dc"/></g>
       <circle class="red" cx="30" cy="96" r="13" fill="#ff5a48"/><circle class="green" cx="30" cy="128" r="13" fill="#54e08a"/>`,
    );
    this.root.append(
      el(
        "div",
        "sw-signal",
        arm,
        el("div", "sw-words", this.lead, el("div", "sw-line", this.main, this.pips)),
        el("div", "sw-time", this.turns, this.clock),
      ),
      this.bar,
      this.grid,
      this.stop,
    );
  }

  update(state: Readonly<State>): void {
    if (this.flaps.length === 0) this.build(state);
    const { root, text } = this;
    const { phase } = state;
    root.dataset.phase = phase;
    root.classList.toggle("given", state.given);
    root.classList.toggle("bang", state.how === "boiler");
    root.style.setProperty("--team", TEAMS[state.how ? (state.winner ?? 0) : state.side].color);
    this.signal(state);
    const guessing = phase === "guess";
    state.tiles.forEach((tile, i) => {
      const flap = this.flaps[i] as Flap;
      const voters = guessing ? state.votes.filter((v) => v.tile === i).map((v) => v.seat) : [];
      const key = `${tile.open} ${state.last === i} ${voters}`;
      if (key !== flap.shown) {
        flap.shown = key;
        // Only here does the picture learn what a word is worth.
        if (tile.open && !flap.root.classList.contains("open")) {
          flap.root.dataset.mark = String(tile.mark);
          flap.root.querySelector(".sw-back")?.prepend(sign(tile.mark));
        }
        flap.root.classList.toggle("open", tile.open);
        flap.root.classList.toggle("last", state.last === i && phase === "open");
        flap.root.classList.toggle("voted", voters.length > 0);
        flap.votes.replaceChildren(...voters.map(seatIcon));
      }
      const share = guessing && state.wanted === i ? Math.min(1, state.held / RULES.settle) : 0;
      flap.hold.style.transform = `scaleX(${share.toFixed(3)})`;
    });
    const stops = guessing ? state.votes.filter((v) => v.tile === STOP) : [];
    this.stop.classList.toggle("show", stops.length > 0);
    if (stops.length > 0) this.stop.replaceChildren(text.stopHere, ...stops.map((v) => seatIcon(v.seat)));
  }

  private build(state: Readonly<State>): void {
    this.grid.style.setProperty("--columns", String(state.size.columns));
    this.grid.style.setProperty("--rows", String(state.size.rows));
    this.flaps = state.tiles.map(({ word }) => {
      const votes = el("div", "sw-votes");
      const hold = el("div", "sw-hold");
      const front = el("div", "sw-front", el("span", "", word), hold, votes);
      return {
        root: el(
          "div",
          "sw-flap",
          front,
          el("div", word.length > 8 ? "sw-back long" : "sw-back", el("span", "", word)),
        ),
        votes,
        hold,
        shown: "",
      };
    });
    this.grid.replaceChildren(...this.flaps.map((f) => f.root));
  }

  private signal(state: Readonly<State>): void {
    const { text, lang } = this;
    const { phase } = state;
    const clue = clueNow(state);
    const giver = nameOf(state, giverOf(state, state.side).seat, lang);
    const team = teamName(state.side, lang);
    let [lead, main] = [team, ""];
    if (state.how === "boiler") [lead, main] = [text.bang, text.arrived(teamName(state.winner ?? 0, lang))];
    else if (state.how)
      [lead, main] = [
        state.how === "last-train" ? text.lastTrain : text.right,
        text.arrived(teamName(state.winner ?? 0, lang)),
      ];
    else if (phase === "intro") main = text.begins(team);
    else if (phase === "clue") main = text.sendsSignal(giver);
    else if (phase === "turn") main = text.endings[state.ending ?? "stop"];
    else if (clue) [lead, main] = [text.gives(giver), `${clue.word.toUpperCase()}  ${clue.number}`];
    setText(this.lead, lead);
    setText(this.main, main);
    this.main.classList.toggle("clue", clue !== null && (phase === "guess" || phase === "open") && !state.how);
    this.main.classList.toggle("long", main.length > 24);

    const slots = clue && !state.how && phase !== "turn" ? clue.number + RULES.extra : 0;
    if (this.pips.childElementCount !== slots)
      this.pips.replaceChildren(...Array.from({ length: slots }, (_, i) => el("i", i === slots - 1 ? "extra" : "")));
    for (const [i, pip] of [...this.pips.children].entries()) pip.classList.toggle("on", i < (clue?.found ?? 0));

    const left = state.size.turns - state.turn;
    setText(this.turns, state.how || phase === "intro" || left > 4 ? "" : text.turns(left));
    const total = phase === "clue" ? state.size.clue : phase === "guess" ? state.size.guess : 0;
    const seconds = total > 0 ? Math.max(0, Math.ceil(state.clock)) : -1;
    this.bar.style.transform = `scaleX(${total > 0 ? Math.max(0, state.clock / total).toFixed(4) : 0})`;
    this.ticked = seconds !== this.second && seconds > 0 && seconds <= 5;
    if (seconds !== this.second) {
      this.second = seconds;
      setText(this.clock, seconds >= 0 ? String(seconds) : "");
      this.clock.classList.toggle("low", seconds >= 0 && seconds <= 10);
    }
  }
}
