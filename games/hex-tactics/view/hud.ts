import { type Lang, type Seat, seatIcon, seatLook } from "@gamerr/kit";
import { ICONS } from "../icons.ts";
import { nameOf } from "../phone.ts";
import { type Gnome, isExtra, isLast, playerOf, type State } from "../sim/index.ts";
import { BUILDS, KINDS, RULES } from "../sim/rules.ts";
import { type Text, texts } from "../text/index.ts";
import "./hud.css";

interface Card {
  score: HTMLElement;
  gain: HTMLElement;
  tick: HTMLElement;
  crown: HTMLElement;
}

interface Tag {
  root: HTMLElement;
  pips: HTMLElement;
  drawn: string;
}

interface Pop {
  root: HTMLElement;
  x: number;
  y: number;
  t: number;
}

const POP = 1.1;

/** Everything that people read on the TV during a match. */
export class Hud {
  readonly root = make("div", "hb-hud");
  readonly text: Text;
  private readonly lang: Lang;
  private readonly cards = new Map<number, Card>();
  private readonly tags = new Map<number, Tag>();
  private readonly pops: Pop[];
  private readonly round = make("span", "");
  private readonly bar = make("i", "");
  private readonly count = make("div", "hb-count");
  private readonly call = make("div", "hb-call");
  private readonly panel = make("div", "hb-panel");
  private panelKey = "";
  private callFor = 0;

  constructor(seats: readonly Seat[], lang: Lang) {
    this.lang = lang;
    this.text = texts.in(lang);
    const sides = [make("ol", "hb-side left"), make("ol", "hb-side right")] as const;
    seats.forEach(({ id, name }, i) => {
      const root = make("li", "hb-card");
      root.style.setProperty("--c", seatLook(id).color);
      const label = make("span", "hb-name");
      label.textContent = name;
      const card = {
        score: make("strong", ""),
        gain: make("span", "hb-gain"),
        tick: make("span", "hb-tick"),
        crown: make("span", "hb-crown"),
      };
      root.append(seatIcon(id), label, card.score, card.gain, card.tick, card.crown);
      this.cards.set(id, card);
      sides[i < seats.length / 2 ? 0 : 1].append(root);
    });
    this.pops = Array.from({ length: 14 }, () => ({ root: make("div", "hb-pop"), x: 0, y: 0, t: POP }));
    const top = make("div", "hb-top");
    const track = make("div", "hb-bar");
    track.append(this.bar);
    top.append(this.round, track);
    const tagLayer = make("div", "");
    this.tagLayer = tagLayer;
    this.root.append(
      make("div", "hb-shade"),
      tagLayer,
      ...this.pops.map((p) => p.root),
      ...sides,
      top,
      this.count,
      this.panel,
      this.call,
    );
  }
  private readonly tagLayer: HTMLElement;

  say(text: string, seconds: number, under = "", color = "#ffd75e"): void {
    const small = make("small", "");
    small.textContent = under;
    this.call.replaceChildren(text, small);
    this.call.style.setProperty("--c", color);
    this.call.classList.add("show");
    this.callFor = seconds;
  }

  pop(text: string, x: number, y: number, color: string): void {
    const pop = this.pops.reduce((a, b) => (b.t > a.t ? b : a));
    // Two at one place would cover each other.
    const near = this.pops.filter((p) => p.t < 0.5 && Math.abs(p.x - x) < 60 && Math.abs(p.y - y) < 50).length;
    pop.root.textContent = text;
    pop.root.style.setProperty("--c", color);
    pop.x = x;
    pop.y = y - near * 52;
    pop.t = 0;
  }

  /** The shape and health over a gnome. */
  tag(gnome: Readonly<Gnome>, health: number, x: number, y: number, size: number, shown: boolean): void {
    let tag = this.tags.get(gnome.id);
    if (!tag) {
      const root = make("div", "hb-tag");
      const pips = make("span", "");
      pips.style.cssText = "display:flex;gap:3px";
      root.append(seatIcon(gnome.seat), pips);
      this.tagLayer.append(root);
      tag = { root, pips, drawn: "" };
      this.tags.set(gnome.id, tag);
    }
    const drawn = shown ? `${gnome.kind}${Math.max(0, health)}` : "";
    if (drawn !== tag.drawn) {
      tag.drawn = drawn;
      tag.root.style.display = shown ? "" : "none";
      const most = BUILDS[gnome.kind].health;
      tag.pips.replaceChildren(...Array.from({ length: most }, (_, i) => make("i", i < health ? "full" : "")));
      tag.root.classList.toggle("low", health <= 1);
    }
    if (shown)
      tag.root.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translateX(-50%) scale(${size.toFixed(2)})`;
  }

  /** Returns true when the last seconds tick. */
  update(state: Readonly<State>, dt: number, scoreHidden: number): boolean {
    this.callFor -= dt;
    if (this.callFor <= 0) this.call.classList.remove("show");
    for (const p of this.pops) {
      if (p.t >= POP) continue;
      p.t += dt;
      const t = p.t / POP;
      const grow = Math.min(1, p.t * 9) * (1 + 0.25 * Math.max(0, 1 - p.t * 5));
      p.root.style.opacity = p.t >= POP ? "0" : `${Math.min(1, (1 - t) * 3)}`;
      p.root.style.transform = `translate(${p.x}px, ${p.y - t * 60}px) translate(-50%, -50%) scale(${grow.toFixed(2)})`;
    }

    const asks = state.phase === "vote" || state.phase === "bench" || state.phase === "guess";
    const planning = state.phase === "plan";
    const top = Math.max(...state.players.map((p) => p.score));
    for (const p of state.players) {
      const card = this.cards.get(p.seat) as Card;
      const paid = state.phase === "act" && state.beat === "score";
      const gain = (paid && scoreHidden <= 0) || state.phase === "reveal" ? p.gain : 0;
      set(card.score, `${scoreHidden > 0 && state.phase === "act" ? card.score.textContent : p.score}`);
      if (gain !== 0) set(card.gain, gain > 0 ? `+${gain}` : `−${-gain}`);
      card.gain.classList.toggle("show", gain !== 0);
      card.tick.classList.toggle("show", planning ? p.ready : asks && p.answer >= 0);
      card.crown.classList.toggle("show", top > 0 && p.score === top);
    }
    const before = state.phase === "intro" || state.phase === "vote" || state.phase === "bench";
    set(
      this.round,
      before
        ? this.text.title
        : isExtra(state)
          ? this.text.extraRound
          : isLast(state)
            ? this.text.lastRound
            : this.text.round(state.round, state.rounds),
    );
    this.bar.style.transform = `scaleX(${planning || asks ? (state.clock / state.span).toFixed(3) : 0})`;
    const ticks = planning && state.clock <= 10 ? String(Math.ceil(state.clock)) : "";
    const ticked = set(this.count, ticks) && ticks !== "";
    this.showPanel(state);
    return ticked;
  }

  private showPanel(state: Readonly<State>): void {
    const { text } = this;
    const key = ["vote", "bench", "guess", "reveal"].includes(state.phase) ? state.phase : "";
    if (key === this.panelKey) return;
    this.panelKey = key;
    this.panel.classList.toggle("show", key !== "");
    const say = (title: string, under: string, rows: HTMLElement[] = []) => {
      const h = make("h2", "");
      h.textContent = title;
      const p = make("p", "");
      p.textContent = under;
      this.panel.replaceChildren(h, ...(under ? [p] : []), ...rows);
    };
    if (key === "vote") say(text.voteTv, text.voteTvText);
    if (key === "guess") say(text.guessTv, text.guessTvText);
    if (key === "bench")
      say(
        text.benchTv,
        text.benchTvText,
        KINDS.map((kind) => {
          const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
          icon.setAttribute("viewBox", "0 0 24 24");
          icon.setAttribute("class", "hb-kind");
          const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
          path.setAttribute("d", ICONS[kind]);
          path.setAttribute("fill-rule", "evenodd");
          icon.append(path);
          return row(icon, text.kinds[kind], text.does[kind], "", false);
        }),
      );
    if (key === "reveal")
      say(
        text.secretsTv,
        "",
        state.players.flatMap((p) => {
          if (!p.secret) return [];
          const { kind, mark, done, guessed } = p.secret;
          const about = nameOf(state, mark, this.lang);
          const points = guessed ? RULES.caught : RULES.secret;
          const end = done ? `${guessed ? text.caught : text.done} +${points}` : text.notDone;
          const line = kind === "grudge" ? text.hadGrudge(about) : text.hadCrush(about);
          return [row(seatIcon(p.seat), playerOf(state, p.seat)?.name ?? "", line, end, done)];
        }),
      );
  }

  dispose(): void {
    this.root.remove();
  }
}

function row(icon: Element, name: string, line: string, end: string, good: boolean): HTMLElement {
  const root = make("div", "hb-row");
  const words = make("span", "");
  const bold = make("b", "");
  bold.textContent = name;
  words.append(bold, `: ${line}`);
  const last = make("em", good ? "good" : "");
  last.textContent = end;
  root.append(icon, words, last);
  return root;
}

function make(tag: string, className: string): HTMLElement {
  const el = document.createElement(tag);
  if (className) el.className = className;
  return el;
}

function set(el: HTMLElement, text: string): boolean {
  if (el.textContent === text) return false;
  el.textContent = text;
  return true;
}
