import { paintDrawing, seatIcon } from "@gamerr/kit";
import { wordIn } from "@gamerr/kit/doodles";
import type { State } from "../sim/index.ts";
import { type Show, showWords } from "../sim/show.ts";
import type { Text } from "../text/en.ts";

/** Pixels of a sheet. The TV shows it at no more than 400. */
const SHEET = 480;

/** The board of a show: first the two things to draw, then all pictures side by side. */
export class Wall {
  readonly root = el("div", "bs-wall");
  private readonly text: Text;
  private readonly names: ReadonlyMap<number, string>;
  private readonly time = el("strong", "");
  private key = "";

  constructor(names: ReadonlyMap<number, string>, text: Text) {
    this.names = names;
    this.text = text;
  }

  update(state: Readonly<State>): void {
    const { show, phase } = state;
    const on = show !== null && (phase === "call" || phase === "paint" || phase === "judge" || phase === "prizes");
    this.root.classList.toggle("show", on);
    if (!on) return;
    const left = Math.max(0, Math.ceil(state.left));
    const time = phase === "paint" || phase === "judge" ? `${left}` : "";
    if (this.time.textContent !== time) this.time.textContent = time;
    this.time.classList.toggle("late", left <= 5);
    const key = `${show.n}${phase}`;
    if (key === this.key) return;
    this.key = key;
    if (phase === "call" || phase === "paint") this.task(show, state.lang, phase === "call");
    else if (phase === "judge") this.hang(show);
    else this.prizes(show);
  }

  private task(show: Readonly<Show>, lang: State["lang"], first: boolean): void {
    const things = el("div", "bs-things");
    const [a, b] = showWords(show).map((w) => el("span", "", wordIn(w, lang))) as [HTMLElement, HTMLElement];
    things.append(a, el("em", "", "+"), b);
    this.root.replaceChildren(
      el("h2", "", this.text.everybodyDraws),
      things,
      ...(first ? [el("p", "", this.text.showText)] : []),
      this.time,
    );
  }

  private hang(show: Readonly<Show>): void {
    const sheets = el("div", "bs-sheets");
    const count = show.sheets.length;
    sheets.dataset.rows = count > 4 ? "2" : "1";
    sheets.style.setProperty("--columns", `${count > 4 ? Math.ceil(count / 2) : count}`);
    show.sheets.forEach((sheet, i) => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = SHEET;
      paintDrawing(canvas.getContext("2d") as CanvasRenderingContext2D, sheet, SHEET, ["#1c2748"]);
      const frame = el("div", "bs-sheet");
      frame.style.setProperty("--n", `${i}`);
      frame.append(canvas, el("b", "", `${i + 1}`));
      sheets.append(frame);
    });
    this.root.replaceChildren(el("h2", "", this.text.bestTv), sheets, this.time);
  }

  /** Who drew what, and who liked it. */
  private prizes(show: Readonly<Show>): void {
    // After a language change or a reload the pictures may not hang yet.
    if (!this.root.querySelector(".bs-sheet")) this.hang(show);
    const most = Math.max(1, ...show.sheets.map((s) => s.fans.length));
    this.root.querySelectorAll(".bs-sheet").forEach((frame, i) => {
      const sheet = show.sheets[i];
      if (!sheet) return;
      frame.classList.add(sheet.fans.length === most ? "best" : "rest");
      const by = el("div", "bs-artist");
      by.append(seatIcon(sheet.seat), el("span", "", this.names.get(sheet.seat) ?? ""));
      const fans = el("div", "bs-likes");
      fans.append(...sheet.fans.map(seatIcon));
      frame.append(by, fans);
    });
  }
}

function el(tag: string, className: string, text?: string): HTMLElement {
  const made = document.createElement(tag);
  if (className) made.className = className;
  if (text) made.textContent = text;
  return made;
}
