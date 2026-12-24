import { type Seat, seatIcon, seatLook } from "@gamerr/kit";
import { goal, hideRounds, inTeams, leader, type State } from "../sim/index.ts";
import { type JarKind, type Mode, RULES, TEAM_IDS } from "../sim/rules.ts";
import type { Text } from "../text/en.ts";
import { iconElement } from "./icons.ts";
import "./hud.css";

export const TEAM_COLORS = ["#ffb52e", "#4a6fa5"] as const;
const POPS = 10;
const POP_TIME = 1.2;

interface Plate {
  root: HTMLElement;
  score: HTMLElement;
  powers: HTMLElement;
  shown: number;
  held: string;
}

/** Points with the held powers below them, the target, short calls, and the vote. */
export class Hud {
  readonly root = element("div", "sf-hud");
  private readonly row = element("div", "sf-seats");
  private readonly clock = element("div", "sf-clock");
  private readonly call = element("div", "sf-call");
  private readonly big = element("b");
  private readonly small = element("span");
  private readonly vote = element("div", "sf-vote");
  private readonly plates = new Map<number, Plate>();
  private readonly teamScores: HTMLElement[] = [];
  private readonly pops: { el: HTMLElement; life: number; x: number; y: number }[] = [];
  private readonly seats: readonly Seat[];
  private readonly text: Text;
  private nextPop = 0;
  private callFor = 0;
  private built = "";
  private ballots = "";

  constructor(seats: readonly Seat[], text: Text) {
    this.seats = seats;
    this.text = text;
    this.call.append(this.big, this.small);
    this.root.append(this.row, this.clock, this.vote);
    for (let i = 0; i < POPS; i++) {
      const el = element("div", "sf-pop");
      this.pops.push({ el, life: 0, x: 0, y: 0 });
      this.root.append(el);
    }
    this.root.append(this.call);
  }

  say(text: string, seconds = 1.2, more = ""): void {
    this.big.textContent = text;
    this.big.classList.toggle("long", text.length > 13);
    this.small.textContent = more;
    restart(this.call, "show");
    this.callFor = seconds;
  }

  /** Shows a word at a place on the stage. */
  pop(text: string, seat: number, x: number, y: number): void {
    const pop = this.pops[this.nextPop] as (typeof this.pops)[0];
    this.nextPop = (this.nextPop + 1) % POPS;
    const { color, ink } = seatLook(seat);
    pop.el.textContent = text;
    pop.el.style.setProperty("--c", color);
    pop.el.style.setProperty("--ink", ink);
    Object.assign(pop, { life: POP_TIME, x, y });
  }

  update(state: Readonly<State>, dt: number): void {
    if (this.callFor > 0) {
      this.callFor -= dt;
      if (this.callFor <= 0) this.call.classList.remove("show");
    }
    for (const pop of this.pops) {
      if (pop.life <= 0) continue;
      pop.life -= dt;
      const age = 1 - Math.max(0, pop.life) / POP_TIME;
      pop.el.style.opacity = pop.life <= 0 ? "0" : String(Math.min(1, (1 - age) * 3));
      const size = Math.min(1, age * 9) * (1 + 0.3 * Math.max(0, 1 - age * 5));
      pop.el.style.transform = `translate(${pop.x}px, ${pop.y - age * 60}px) translate(-50%, -50%) scale(${size})`;
    }
    const voting = state.phase === "vote" || state.phase === "help";
    this.root.classList.toggle("voting", voting);
    if (voting) {
      this.showVote(state);
      return;
    }
    if (this.built !== state.mode) this.build(state);
    const best = leader(state);
    for (const p of state.players) {
      const plate = this.plates.get(p.seat);
      if (!plate) continue;
      if (plate.shown !== p.score) {
        if (plate.shown >= 0 && !inTeams(state)) restart(plate.root, "bump");
        plate.shown = p.score;
        plate.score.textContent = String(p.score);
      }
      plate.root.classList.toggle("leads", !inTeams(state) && p.seat === best);
      plate.root.classList.toggle("out", p.status === "out");
      const held = [...p.powers, ...(p.tray ? ["tray"] : [])].join();
      if (held !== plate.held) {
        plate.held = held;
        plate.powers.replaceChildren(...(held ? held.split(",").map((k) => iconElement(k as JarKind)) : []));
      }
    }
    this.teamScores.forEach((el, team) => {
      const n = String(state.teams[team]);
      if (el.textContent !== n) {
        el.textContent = n;
        restart(el, "bump");
      }
    });
    this.showClock(state);
  }

  private showClock(state: Readonly<State>): void {
    const { text } = this;
    const timed = state.phase === "fight" && state.clock > 0;
    const left = Math.ceil(state.clock);
    const label = state.finalists
      ? text.decider
      : timed && (left <= 10 || state.mode === "hide")
        ? String(left)
        : state.mode === "hide"
          ? text.round(state.round + 1, hideRounds(state.players.length, state.quick))
          : text.firstTo(goal(state));
    if (this.clock.textContent !== label) this.clock.textContent = label;
    this.clock.classList.toggle("late", timed && left <= 10 && !state.finalists);
  }

  private build(state: Readonly<State>): void {
    this.built = state.mode;
    this.plates.clear();
    this.teamScores.length = 0;
    const plate = (seat: number) => {
      const root = element("div", "sf-seat");
      root.style.setProperty("--c", seatLook(seat).color);
      const score = element("span");
      const powers = element("div", "sf-powers");
      const top = element("div", "sf-top");
      top.append(seatIcon(seat), ...(inTeams(state) ? [] : [score]));
      root.append(top, powers);
      this.plates.set(seat, { root, score, powers, shown: -1, held: "" });
      return root;
    };
    if (!inTeams(state)) {
      this.row.replaceChildren(...this.seats.map(({ id }) => plate(id)));
      return;
    }
    this.row.replaceChildren(
      ...TEAM_IDS.map((id, team) => {
        const side = element("div", "sf-team");
        side.style.setProperty("--t", TEAM_COLORS[team] as string);
        const name = element("small");
        name.textContent = this.text.teams[id];
        const score = element("strong");
        this.teamScores.push(score);
        const head = element("div", "sf-head");
        head.append(name, score);
        const members = element("div", "sf-members");
        members.append(...state.players.filter((p) => p.team === team).map((p) => plate(p.seat)));
        side.append(head, members);
        return side;
      }),
    );
  }

  private showVote(state: Readonly<State>): void {
    const left = Math.ceil(state.clock);
    const key = `${state.phase}${left}${state.votes.map((v) => v.value).join()}`;
    if (key === this.ballots) return;
    this.ballots = key;
    const { text } = this;
    const first = state.phase === "vote";
    const title = element("h2");
    title.textContent = first ? text.vote : text.voteHelp;
    const clock = element("em");
    clock.textContent = String(left);
    title.append(clock);
    const list = element("ul");
    const options = first ? state.modes.map((m: Mode) => text.modes[m]) : [text.noHelp, text.yesHelp];
    options.forEach((name, i) => {
      const item = element("li");
      const label = element("span");
      label.textContent = name;
      item.append(label, ...state.votes.filter((v) => v.value === i).map((v) => seatIcon(v.seat)));
      list.append(item);
    });
    this.vote.replaceChildren(title, list);
  }
}

export const readyCall = RULES.readyTime - 0.1;

function element(tag: string, className = ""): HTMLElement {
  const el = document.createElement(tag);
  if (className) el.className = className;
  return el;
}

function restart(el: HTMLElement, name: string): void {
  el.classList.remove(name);
  void el.offsetWidth;
  el.classList.add(name);
}
