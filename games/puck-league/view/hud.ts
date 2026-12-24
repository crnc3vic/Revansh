import { type Seat, seatIcon } from "@gamerr/kit";
import { type State, setsToPlay, TEAM_IDS, type Team } from "../sim/index.ts";
import type { Text } from "../text/en.ts";
import "./hud.css";

const NS = "http://www.w3.org/2000/svg";

/** Score, sets, clock and one message at a time. */
export class Hud {
  readonly root = element("div", "ot-hud");
  private readonly clock = element("div", "ot-clock");
  private readonly goals = [element("div", "ot-goals"), element("div", "ot-goals")] as const;
  private readonly sets: HTMLElement[][];
  private readonly call = element("div", "ot-call");
  private readonly callBig = element("b", "");
  private readonly callSmall = element("span", "");
  private readonly text: Text;
  private callFor = 0;

  constructor(seats: readonly Seat[], state: Readonly<State>, text: Text) {
    this.text = text;
    const board = element("div", "ot-board");
    const needed = Math.ceil(setsToPlay(state) / 2);
    this.sets = [[], []];
    const sides = ([0, 1] as const).map((team) => {
      const side = element("div", `ot-team t${team}`);
      const players = element("div", "ot-players");
      for (const { id } of seats)
        if (state.figures.some((f) => f.seat === id && f.team === team)) players.append(seatIcon(id));
      const label = element("div", "ot-label");
      const name = element("div", "ot-name");
      name.textContent = text.teams[TEAM_IDS[team]];
      label.append(name, players);
      const sets = element("div", "ot-sets");
      // A quick match has a single set, so there is nothing to count.
      if (needed > 1)
        for (let i = 0; i < needed; i++) {
          const pip = element("i", "");
          this.sets[team]?.push(pip);
          sets.append(pip);
        }
      side.append(crest(team), label, sets, this.goals[team]);
      return side;
    });
    board.append(sides[0] as HTMLElement, this.clock, sides[1] as HTMLElement);
    this.call.append(this.callBig, this.callSmall);
    this.root.append(board, this.call);
  }

  say(big: string, small = "", seconds = 1.4, color = "#fff1d6"): void {
    this.callBig.textContent = big;
    this.callSmall.textContent = small;
    this.call.style.setProperty("--c", color);
    replay(this.call, "show");
    this.callFor = seconds;
  }

  update(state: Readonly<State>, dt: number): void {
    if (this.callFor > 0) {
      this.callFor -= dt;
      if (this.callFor <= 0) this.call.classList.remove("show");
    }
    for (const team of [0, 1] as const) {
      const el = this.goals[team];
      const text = String(state.goals[team]);
      if (el.textContent !== text) {
        el.textContent = text;
        if (state.goals[team] > 0) replay(el, "pop");
      }
      this.sets[team]?.forEach((pip, i) => {
        pip.classList.toggle("won", i < state.setsWon[team]);
      });
    }
    const left = Math.ceil(state.clock);
    const late = !state.overtime && left <= 10;
    const text = state.overtime
      ? this.text.nextGoalWins
      : late
        ? String(left)
        : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
    if (this.clock.textContent !== text) this.clock.textContent = text;
    this.clock.classList.toggle("late", late);
    this.clock.classList.toggle("over", state.overtime);
  }
}

function replay(el: HTMLElement, name: string): void {
  el.classList.remove(name);
  void el.offsetWidth;
  el.classList.add(name);
}

function element(tag: string, className: string): HTMLElement {
  const el = document.createElement(tag);
  if (className) el.className = className;
  return el;
}

function svg(parts: readonly (readonly [d: string, fill: string, stroke?: string])[]): SVGElement {
  const root = document.createElementNS(NS, "svg");
  root.setAttribute("viewBox", "0 0 24 24");
  for (const [d, fill, stroke] of parts) {
    const path = document.createElementNS(NS, "path");
    path.setAttribute("d", d);
    path.setAttribute("fill", fill);
    if (stroke) {
      path.setAttribute("stroke", stroke);
      path.setAttribute("stroke-width", "1.6");
      path.setAttribute("stroke-linejoin", "round");
    }
    root.append(path);
  }
  return root;
}

const dot = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;

function crest(team: Team): SVGElement {
  const parts =
    team === 0
      ? ([
          ["M3 2L9 5H15L21 2L21 14A9 8.5 0 0 1 3 14Z", "#fff1d6"],
          [`${dot(8, 11, 3.6)}${dot(16, 11, 3.6)}`, "#223239"],
          [`${dot(8, 11, 1.5)}${dot(16, 11, 1.5)}`, "#fff1d6"],
          ["M10.4 14.5H13.6L12 18Z", "#d9a441"],
        ] as const)
      : ([
          [`${dot(7, 5, 2.4)}${dot(11, 3.8, 2.8)}${dot(15, 5, 2.4)}`, "#ffb489"],
          [dot(11, 13, 8), "#fff1d6"],
          ["M17 10L24 13L17 16Z", "#d9a441"],
          [dot(13.5, 11, 1.5), "#7e4a24"],
          ["M13 17A2.4 3 0 0 0 17.5 17Z", "#ffb489"],
        ] as const);
  const root = svg(parts);
  root.classList.add("ot-crest");
  return root;
}
