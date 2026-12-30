import type {
  Action,
  BoardLayout,
  BoardTab,
  ChoicesLayout,
  DrawLayout,
  FlickLayout,
  HandLayout,
  Layout,
  PadLayout,
  PadSample,
  Picture,
  SliderLayout,
  TextLayout,
  UpMessage,
} from "@gamerr/kit";
import { clamp, grouped, MAX_STROKE_NUMBERS, paintDrawing, seatLook, shapePath, unpackDrawing } from "@gamerr/kit";
import { badge, h } from "../shared/dom.ts";
import { phoneLang, text as words } from "./language.ts";
import { Stick } from "./stick.ts";

const REPEAT_MS = 100;
/** Between two samples of a moving thumb. Some phones report 120 moves a second, more than the server lets through. */
const MOVE_MS = 12;
const DRAFT_MS = 400;
const SLIDE_MS = 60;
/** After a finger leaves a slider, its own last value may still be on the way to the TV and back. */
const SLIDE_REST_MS = 500;
/** After the last Undo the whole page goes out once. Every tap on its own would be too many messages. */
const UNDO_MS = 400;
/** A new question ignores touches for this long. They were meant for the screen before it. */
const SETTLE_MS = 250;
/** Pixels that count as one phone height, so that the same flick throws equally far on every phone. */
const FLICK_HEIGHT = 660;
/** The drawing in progress, so that a reload does not show an empty page while the TV keeps the ink. */
const DRAWING = "gamerr:drawing";
/** Pixels of a drawing's canvas, along each side. */
const PAGE = 800;
/** With one line only, a touch shorter than this was a slip. A share of the page. */
const SLIP = 0.03;

type Send = (message: UpMessage) => void;
/** Changes a screen that is already there, so that no finger is lifted. Returns false when a new one is needed. */
type Update = (layout: Layout) => boolean;
/** Returns false when the sample could not leave. */
type SendPad = (sample: PadSample, urgent: boolean) => boolean;

/** Shows the controls of the running game and sends what the player does. */
export class Controls {
  private readonly send: Send;
  private readonly sendPad: SendPad;
  private key = "";
  private x = 0;
  private y = 0;
  private held = 0;
  private a = 0;
  private b = 0;
  private seq = 0;
  private dirty = false;
  private lastSent = 0;
  private active = false;
  private update: Update | null = null;
  /** Forgets the fingers on the pad. */
  private lift: (() => void)[] = [];

  constructor(send: Send, sendPad: SendPad) {
    this.send = send;
    this.sendPad = sendPad;
    const loop = () => {
      requestAnimationFrame(loop);
      this.flush();
    };
    requestAnimationFrame(loop);
    const letGo = () => this.release();
    window.addEventListener("blur", letGo);
    window.addEventListener("pagehide", letGo);
    document.addEventListener("visibilitychange", () => document.hidden && letGo());
    this.keyboard();
  }

  show(app: HTMLElement, layout: Layout, seat: number): void {
    const key = JSON.stringify(layout);
    if (key === this.key) return;
    this.key = key;
    if (this.update?.(layout)) return;
    this.release();
    this.lift = [];
    if (layout.kind !== "draw") sessionStorage.removeItem(DRAWING);
    this.active = layout.kind === "pad";
    app.className = `app play on-${layout.kind}`;
    this.update = this.build(app, layout, seat);
  }

  private build(app: HTMLElement, layout: Layout, seat: number): Update | null {
    const act = (a: Action) => this.send({ k: "a", a });
    switch (layout.kind) {
      case "wait":
        app.replaceChildren(
          h(
            "div",
            { class: "wait" },
            badge(seat, "badge huge") as unknown as Node,
            h("h1", {}, layout.title),
            layout.text && h("p", {}, layout.text),
          ),
        );
        return null;
      case "pad":
        return this.pad(app, layout, seat);
      case "choices":
        choices(app, layout, act);
        return null;
      case "flick":
        return flick(app, layout, act);
      case "text":
        return text(app, layout, act);
      case "slider":
        return slider(app, layout, act);
      case "draw":
        return draw(app, layout, act);
      case "hand":
        return hand(app, layout, act);
      case "board":
        board(app, layout, act);
        return null;
    }
  }

  hide(): void {
    sessionStorage.removeItem(DRAWING);
    if (this.key === "") return;
    this.release();
    this.active = false;
    this.key = "";
    this.update = null;
  }

  /** Lets go of everything, and tells the TV at once. */
  release(): void {
    this.x = this.y = this.held = 0;
    for (const lift of this.lift) lift();
    this.flush(true);
  }

  private flush(now = false): void {
    if (!this.active) return;
    const time = performance.now();
    if (!now && time - this.lastSent < (this.dirty ? MOVE_MS : REPEAT_MS)) return;
    this.lastSent = time;
    const sample: PadSample = [round(this.x), round(this.y), this.held, this.a, this.b, this.seq++];
    this.dirty = !this.sendPad(sample, now);
  }

  /** Another thumb on a button that is already down is one more press. */
  private press(button: "a" | "b", down: boolean): void {
    const bit = button === "a" ? 1 : 2;
    if (down) {
      this.held |= bit;
      this[button]++;
    } else if ((this.held & bit) === 0) return;
    else this.held &= ~bit;
    this.dirty = true;
    this.flush(true);
  }

  private pad(app: HTMLElement, layout: PadLayout, seat: number): Update {
    const ids = (["a", "b"] as const).filter((id) => layout[id] !== undefined);
    const note = h("p", { class: "note" });
    const labels = ids.map((id) => ({ id, label: h("span") }));
    const buttons = labels.map(({ id, label }) => h("div", { class: `button ${id}`, "data-control": id }, label));
    const picture = seen();
    const update: Update = (next) => {
      if (next.kind !== "pad" || next.stick !== layout.stick) return false;
      if ((["a", "b"] as const).some((id) => (next[id] === undefined) !== (layout[id] === undefined))) return false;
      note.textContent = next.note ?? "";
      picture.show(next.picture);
      labels.forEach(({ id, label }, i) => {
        const name = next[id] ?? "";
        label.textContent = name;
        label.style.setProperty("--letters", String(longestWord(name)));
        buttons[i]?.classList.toggle("off", next[`${id}Off`] === true);
      });
      return true;
    };
    update(layout);
    app.replaceChildren(
      h("div", { class: "who" }, badge(seat) as unknown as Node, note),
      picture.canvas,
      h(
        "div",
        { class: "pad" },
        layout.stick !== "none" && this.stick(layout.stick),
        buttons.length > 0 && this.buttons(ids, buttons),
      ),
    );
    return update;
  }

  /** The stick appears where the thumb lands, see stick.ts. */
  private stick(axes: "xy" | "x"): HTMLElement {
    const knob = h("div", { class: "knob" });
    const base = h("div", { class: `base ${axes}` }, knob);
    const zone = h("div", { class: "stick", "data-control": "stick" }, base);
    const stick = new Stick(axes);
    let finger = -1;
    /** A finger that landed while another one steers. */
    let second: PointerEvent | null = null;
    let box = zone.getBoundingClientRect();
    const show = () => {
      base.style.transform = `translate(${stick.homeX - box.left}px, ${stick.homeY - box.top}px)`;
      knob.style.transform = `translate(${stick.dx}px, ${stick.dy}px)`;
      this.x = stick.x;
      this.y = stick.y;
      this.dirty = true;
      // At once: on some phones the next picture is 33 ms away.
      this.flush();
    };
    const start = (event: PointerEvent) => {
      finger = event.pointerId;
      capture(zone, event);
      box = zone.getBoundingClientRect();
      stick.land(event.clientX, event.clientY);
      zone.classList.add("live");
      show();
    };
    const letGo = () => {
      finger = -1;
      second = null;
      zone.classList.remove("live");
      knob.style.transform = "";
      base.style.transform = "";
    };
    this.lift.push(letGo);
    keepGestures(zone);
    zone.addEventListener("pointerdown", (event) => {
      // A finger that only rests on the glass gives way to the thumb.
      if (finger === -1 || (stick.x === 0 && stick.y === 0)) start(event);
      else second = event;
    });
    zone.addEventListener("touchstart", (event) => {
      // The phone never said that the first finger left, so the stick would stay tilted for good.
      if (second && event.targetTouches.length === 1) start(second);
      second = null;
    });
    zone.addEventListener("pointermove", (event) => {
      if (event.pointerId === finger) {
        stick.move(event.clientX, event.clientY, { width: innerWidth, height: innerHeight });
        show();
      }
      // A thumb that stayed on the glass through a pause steers again when it moves.
      else if (finger === -1 && event.buttons > 0) start(event);
    });
    const end = (event: PointerEvent) => {
      if (event.pointerId !== finger) return;
      letGo();
      this.x = this.y = 0;
      this.dirty = true;
      this.flush(true);
    };
    zone.addEventListener("pointerup", end);
    zone.addEventListener("pointercancel", end);
    return zone;
  }

  /**
   * Round buttons, for the eye. For the thumb the whole side is live: a touch presses the button that it is
   * closest to, so nobody has to look down and hit a circle.
   */
  private buttons(ids: ("a" | "b")[], els: HTMLElement[]): HTMLElement {
    const zone = h("div", { class: `buttons n${ids.length}` }, ...els);
    /** Which button each finger holds. */
    const fingers = new Map<number, number>();
    this.lift.push(() => {
      fingers.clear();
      for (const el of els) el.classList.remove("down");
    });
    const closest = (event: PointerEvent) => {
      const gaps = els.map((el) => {
        const { left, top, width, height } = el.getBoundingClientRect();
        return Math.hypot(event.clientX - left - width / 2, event.clientY - top - height / 2) - width / 2;
      });
      return gaps.indexOf(Math.min(...gaps));
    };
    keepGestures(zone);
    zone.addEventListener("pointerdown", (event) => {
      const at = closest(event);
      fingers.set(event.pointerId, at);
      capture(zone, event);
      els[at]?.classList.add("down");
      tick();
      this.press(ids[at] as "a" | "b", true);
    });
    const end = (event: PointerEvent) => {
      const at = fingers.get(event.pointerId);
      fingers.delete(event.pointerId);
      if (at === undefined || [...fingers.values()].includes(at)) return;
      els[at]?.classList.remove("down");
      this.press(ids[at] as "a" | "b", false);
    };
    zone.addEventListener("pointerup", end);
    zone.addEventListener("pointercancel", end);
    return zone;
  }

  /** Lets developers play on a computer: arrows or WASD, space for A, shift for B. */
  private keyboard(): void {
    const down = new Set<string>();
    const change = (event: KeyboardEvent, on: boolean) => {
      if (!this.active || event.repeat || event.target instanceof HTMLInputElement) return;
      if (on) down.add(event.code);
      else down.delete(event.code);
      const has = (...codes: string[]) => (codes.some((c) => down.has(c)) ? 1 : 0);
      this.x = has("ArrowRight", "KeyD") - has("ArrowLeft", "KeyA");
      this.y = has("ArrowUp", "KeyW") - has("ArrowDown", "KeyS");
      this.dirty = true;
      if (event.code === "Space") this.press("a", on);
      if (event.key === "Shift") this.press("b", on);
    };
    window.addEventListener("keydown", (e) => change(e, true));
    window.addEventListener("keyup", (e) => change(e, false));
    window.addEventListener("blur", () => down.clear());
  }
}

const round = (v: number) => Math.round(v * 127) / 127;

function capture(el: HTMLElement, event: PointerEvent): void {
  try {
    el.setPointerCapture(event.pointerId);
  } catch {
    // The finger has already left the glass.
  }
}

/** A short click in the hand, on phones that can vibrate. It says that the touch landed. */
function tick(): void {
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(8);
}

/** Stops the browser from reading a thumb on the pad as a swipe back, a zoom or a long press. */
function keepGestures(el: HTMLElement): void {
  el.addEventListener("touchstart", (event) => event.preventDefault(), { passive: false });
}

const longestWord = (text: string) => Math.max(1, ...text.split(/\s+/).map((part) => part.length));

/** Fills a heading: the title, and the word that everything is about. A long word or a sentence is smaller. */
function headline(el: HTMLElement, { title, word }: { title?: string; word?: string }): void {
  if (!word) {
    el.textContent = title ?? "";
    return;
  }
  const size = word.length > 48 ? 22 : word.length > 24 ? 27 : word.length > 14 ? 34 : 42;
  el.replaceChildren(
    ...(title ? [h("span", { class: "over" }, title)] : []),
    h("strong", { class: "word", "--size": `${size}px`, "--letters": longestWord(word) }, word),
  );
}

const scrolls = (list: HTMLElement) => list.scrollHeight > list.clientHeight + 1;

function choices(app: HTMLElement, layout: ChoicesLayout, act: (a: Action) => void): void {
  const scrolled = app.querySelector(".choices")?.scrollTop ?? 0;
  const shown = performance.now();
  const choose = (value: number) => {
    if (performance.now() - shown < SETTLE_MS || buttons.some((b) => b.classList.contains("on"))) return;
    buttons[value]?.classList.add("on");
    tick();
    act({ type: "choice", id: layout.id, value });
  };
  const buttons = layout.options.map((option, value) => {
    const { text, detail, seat } = typeof option === "string" ? { text: option } : option;
    return h(
      "button",
      {
        class: `choice${layout.picked === value ? " on" : ""}`,
        disabled: layout.picked !== undefined,
        "data-control": "choice",
        // Touching is faster than a full tap. In a list that scrolls, a touch may be the start of a swipe.
        pointerdown: () => !scrolls(list) && choose(value),
        click: () => choose(value),
      },
      seat !== undefined && (badge(seat) as unknown as Node),
      h("span", {}, text, detail && h("small", {}, detail)),
    );
  });
  const many = buttons.length > 8 ? " many lots" : buttons.length > 4 ? " many" : "";
  // Names are short, so more than five players fit beside each other without scrolling.
  const names =
    buttons.length > 5 && layout.options.every((o) => typeof o !== "string" && o.seat !== undefined && !o.detail);
  const list = h("div", { class: `choices ${names ? "grid" : (layout.look ?? "list")}${many}` }, ...buttons);
  const title = h("h2");
  headline(title, layout);
  app.replaceChildren(h("div", { class: "ask" }, title, list));
  if (layout.picked !== undefined) list.scrollTop = scrolled;
}

/**
 * Every card keeps its place for the whole deal. A card that leaves makes a gap and a new card fills one, so
 * nothing slides under a thumb that is on its way.
 */
function hand(app: HTMLElement, layout: HandLayout, act: (a: Action) => void): Update {
  const play = (card: string, el: HTMLElement) => {
    act({ type: "card", id: layout.id, card });
    tick();
    // Only says that the tap was felt. The card leaves when the TV agrees.
    el.classList.remove("tapped");
    void el.offsetWidth;
    el.classList.add("tapped");
  };
  /** Plays at the touch, or at the tap when a touch could be the start of a swipe. */
  const press = (card: string, waits: () => boolean) => {
    let played = false;
    return {
      pointerdown: (event: Event) => {
        played = !waits();
        if (played) play(card, event.currentTarget as HTMLElement);
      },
      click: (event: Event) => {
        if (!played) play(card, event.currentTarget as HTMLElement);
        played = false;
      },
    };
  };
  const title = h("h2");
  const list = h("div", { class: "hand" });
  const button = h("button", { class: "big", "data-control": "card", ...press("", () => false) });
  let places: (string | null)[] = [];
  const update: Update = (next) => {
    if (next.kind !== "hand" || next.id !== layout.id) return false;
    headline(title, next);
    button.textContent = next.button ?? "";
    button.hidden = !next.button;
    const cards = new Map(next.cards.map((c) => [c.key, c]));
    places = places.map((key) => (key !== null && cards.has(key) ? key : null));
    for (const key of cards.keys()) {
      if (places.includes(key)) continue;
      const gap = places.indexOf(null);
      if (gap < 0) places.push(key);
      else places[gap] = key;
    }
    const { scrollTop } = list;
    list.classList.toggle("words", next.look === "words");
    list.style.setProperty("--columns", String(next.look === "words" || places.length <= 9 ? 3 : 4));
    list.replaceChildren(
      ...places.map((key) => {
        const c = key === null ? undefined : cards.get(key);
        if (!c) return h("div", { class: "card gone" });
        return h(
          "button",
          {
            class: `card${c.off ? " off" : ""}${c.on ? " on" : ""}`,
            "aria-pressed": c.on === undefined ? undefined : String(c.on),
            "--card": c.color,
            "data-control": "card",
            ...press(c.key, () => scrolls(list)),
          },
          c.icon ? svg("svg", { viewBox: "0 0 24 24" }, svg("path", { d: c.icon })) : h("strong", {}, c.face),
          c.text && h("small", {}, c.text),
        );
      }),
    );
    list.scrollTop = scrollTop;
    return true;
  };
  app.replaceChildren(h("div", { class: "ask" }, title, list, button));
  update(layout);
  return update;
}

const SVG = "http://www.w3.org/2000/svg";
/** A drawing that only this player may see. */
function seen(): { canvas: HTMLCanvasElement; show(picture: Picture | undefined): void } {
  const canvas = h("canvas", { class: "paper seen", width: PAGE, height: PAGE }) as HTMLCanvasElement;
  let drawn = "";
  return {
    canvas,
    show(picture) {
      canvas.hidden = !picture;
      const { ink = "", colors = [] } = picture ?? {};
      if (ink === drawn) return;
      drawn = ink;
      const c = canvas.getContext("2d") as CanvasRenderingContext2D;
      c.clearRect(0, 0, PAGE, PAGE);
      paintDrawing(c, unpackDrawing(ink), PAGE, colors);
    },
  };
}

/** Size of a hexagon in the picture, corner to centre, for a width of 100. */
const CORNER = 100 / Math.sqrt(3);

function svg(tag: string, props: Record<string, string | number>, ...children: Node[]): SVGElement {
  const el = document.createElementNS(SVG, tag);
  for (const [key, value] of Object.entries(props)) el.setAttribute(key, String(value));
  el.append(...children);
  return el;
}

/** A map of hexagons, as large as the phone allows. The TV's answer shows what a tap did. */
function board(app: HTMLElement, layout: BoardLayout, act: (a: Action) => void): void {
  const tap = (key: string) => (event: Event) => {
    tick();
    act({ type: "card", id: layout.id, card: key });
    const el = event.currentTarget as Element;
    el.classList.remove("touched");
    void el.getBoundingClientRect();
    el.classList.add("touched");
  };
  const xs = layout.cells.map((c) => c.x * 100);
  const ys = layout.cells.map((c) => c.y * 100);
  const [left, top] = [Math.min(...xs) - 54, Math.min(...ys) - CORNER - 4];
  const map = svg("svg", {
    class: "map",
    viewBox: `${left} ${top} ${Math.max(...xs) + 54 - left} ${Math.max(...ys) + CORNER + 4 - top}`,
  });
  const outline = Array.from({ length: 6 }, (_, i) => {
    const a = ((i + 0.5) * Math.PI) / 3;
    return `${(Math.cos(a) * CORNER * 0.96).toFixed(1)},${(Math.sin(a) * CORNER * 0.96).toFixed(1)}`;
  }).join(" ");
  const picture = (path: string, size: number, y: number, fill: string) =>
    svg("path", {
      d: path,
      fill,
      "fill-rule": "evenodd",
      transform: `translate(${-size / 2} ${y - size / 2}) scale(${size / 24})`,
    });
  // The chosen hexagons come last, so that their thick line lies on top.
  const weight = (c: BoardTab) => (c.mark === "on" || c.mark === "goal" ? 1 : 0);
  for (const cell of [...layout.cells].sort((a, b) => weight(a) - weight(b))) {
    const look = cell.seat === undefined ? null : seatLook(cell.seat);
    const g = svg(
      "g",
      {
        class: `cell ${cell.mark ?? "far"}`,
        transform: `translate(${cell.x * 100} ${cell.y * 100})`,
        ...(cell.mark ? { "data-control": "cell" } : {}),
      },
      svg("polygon", { points: outline, fill: cell.color ?? "var(--ground-2)" }),
    );
    if (look) g.append(svg("circle", { r: 37, fill: look.color, stroke: look.ink, "stroke-width": 3 }));
    if (cell.icon) g.append(picture(cell.icon, look ? 44 : 52, cell.text ? -6 : 0, look?.ink ?? "#fff8ec"));
    if (look && !cell.text)
      g.append(
        svg("circle", { cx: 27, cy: 27, r: 15, fill: look.ink }),
        svg("path", { d: shapePath(look.shape), fill: look.color, transform: "translate(15 15)" }),
      );
    if (cell.text) {
      const words = svg("text", { y: 27, "text-anchor": "middle", fill: look?.ink ?? "#fff8ec" });
      words.textContent = cell.text;
      g.append(words);
    }
    g.addEventListener("pointerdown", tap(cell.key));
    map.append(g);
  }
  const tabs = layout.tabs?.map((t) =>
    h(
      "button",
      { class: `tab ${t.mark ?? ""}`, "data-control": "card", pointerdown: tap(t.key) },
      t.icon && svg("svg", { viewBox: "0 0 24 24" }, svg("path", { d: t.icon, "fill-rule": "evenodd" })),
      t.text,
    ),
  );
  app.replaceChildren(
    h(
      "div",
      { class: "ask board" },
      h(
        "div",
        { class: "board-top" },
        layout.title && h("h2", {}, layout.title),
        tabs && h("div", { class: "tabs" }, ...tabs),
        layout.note && h("p", {}, layout.note),
      ),
      map,
      layout.button && h("button", { class: "big", "data-control": "card", pointerdown: tap("") }, layout.button),
    ),
  );
}

/** Measures one flick: its direction, its speed at release, and how much its path bends. */
function flick(app: HTMLElement, layout: FlickLayout, act: (a: Action) => void): Update {
  const dot = h("div", { class: "puck" });
  const title = h("h2");
  const hint = h("p");
  const pad = h(
    "div",
    { class: "flick", "data-control": "flick" },
    h("div", {}, title, hint),
    h("div", { class: "track" }, svg("svg", { viewBox: "0 0 24 40" }, svg("path", { d: "M4 13 12 5l8 8M12 6v30" }))),
    dot,
  );
  let shown = layout;
  let missed: ReturnType<typeof setTimeout> | undefined;
  const write = () => {
    title.textContent = shown.title;
    hint.textContent = missed ? words().flickMore : (shown.hint ?? "");
    pad.classList.toggle("missed", missed !== undefined);
  };
  /** Too short or downwards. Without a word the player would think that the phone is broken. */
  const miss = () => {
    clearTimeout(missed);
    missed = setTimeout(() => {
      missed = undefined;
      write();
    }, 1600);
    write();
  };
  let path: { x: number; y: number; t: number }[] = [];
  let finger = -1;
  const add = (event: PointerEvent) => {
    path.push({ x: event.clientX, y: event.clientY, t: event.timeStamp });
    dot.style.transform = `translate(${event.clientX}px, ${event.clientY}px)`;
  };
  pad.addEventListener("pointerdown", (event) => {
    if (finger !== -1) return;
    finger = event.pointerId;
    capture(pad, event);
    path = [];
    pad.classList.remove("thrown");
    add(event);
    pad.classList.add("live");
  });
  pad.addEventListener("pointermove", (event) => {
    if (event.pointerId === finger) add(event);
  });
  const end = (event: PointerEvent, cancelled: boolean) => {
    if (event.pointerId !== finger) return;
    finger = -1;
    pad.classList.remove("live");
    const last = path.at(-1);
    // Only the last 120 ms count, so players can aim slowly and then flick.
    const recent = last ? path.filter((p) => last.t - p.t <= 120) : [];
    const first = recent[0];
    if (cancelled || !first || !last) return;
    const dx = last.x - first.x;
    const dy = first.y - last.y;
    const distance = Math.hypot(dx, dy);
    if (last.t - first.t < 8 || distance < 24 || dy <= 0) return miss();
    const middle = recent[recent.length >> 1] as { x: number; y: number };
    const bend = ((middle.x - first.x) * dy - (first.y - middle.y) * dx) / distance;
    clearTimeout(missed);
    missed = undefined;
    write();
    tick();
    pad.classList.add("thrown");
    dot.style.transform = `translate(${last.x + dx * 6}px, ${last.y - dy * 6}px)`;
    act({
      type: "flick",
      id: layout.id,
      angle: Math.atan2(dx, dy),
      speed: clamp(distance / FLICK_HEIGHT / ((last.t - first.t) / 1000), 0, 10),
      curve: clamp((-bend / distance) * 4, -1, 1),
    });
  };
  pad.addEventListener("pointerup", (e) => end(e, false));
  pad.addEventListener("pointercancel", (e) => end(e, true));
  write();
  app.replaceChildren(pad);
  return (next) => {
    if (next.kind !== "flick" || next.id !== layout.id) return false;
    shown = next;
    write();
    return true;
  };
}

/** The field stays while the question changes, so that the keyboard stays open. */
function text(app: HTMLElement, first: TextLayout, act: (a: Action) => void): Update {
  let layout = first;
  let draftTimer: ReturnType<typeof setTimeout> | undefined;
  const stopDraft = () => {
    clearTimeout(draftTimer);
    draftTimer = undefined;
  };
  /** What the TV gets: a number loses the marks between its thousands. */
  const typed = () => (layout.number ? field.value.replace(/\D/g, "") : field.value.trim());
  /** Keeps digits only and marks the thousands, with the cursor behind the same digit as before. */
  const group = () => {
    const behind = field.value.slice(field.selectionStart ?? field.value.length).replace(/\D/g, "").length;
    const digits = typed()
      .replace(/^0+(?=\d)/, "")
      .slice(0, layout.maxLength);
    field.value = digits && !layout.number?.year ? grouped(phoneLang(), Number(digits)) : digits;
    let at = field.value.length;
    for (let left = behind; left > 0 && at > 0; at--) if (/\d/.test(field.value[at - 1] as string)) left--;
    field.setSelectionRange(at, at);
  };
  const title = h("h2");
  const unit = h("span", { class: "unit" });
  const sent = h("p", { class: "sent", "aria-live": "polite" });
  const field = h("input", {
    class: "field",
    autocomplete: "off",
    enterkeyhint: "send",
    "data-control": "text",
    input: () => {
      if (layout.number) group();
      if (!layout.drafts || draftTimer) return;
      draftTimer = setTimeout(() => {
        draftTimer = undefined;
        if (field.isConnected) act({ type: "text", id: layout.id, value: typed(), draft: true });
      }, DRAFT_MS);
    },
  }) as HTMLInputElement;
  const extra = h("button", {
    class: "small",
    type: "button",
    "data-control": "card",
    mousedown: (e: Event) => e.preventDefault(),
    click: () => {
      stopDraft();
      act({ type: "card", id: layout.id, card: "" });
      tick();
    },
  });
  const cards = h("div", { class: "chips" });
  const low = h("span");
  const high = h("span");
  const scale = h("div", { class: "scale" }, h("i"), h("div", { class: "slider-ends" }, low, high));
  const picture = seen();
  const write = () => {
    cards.hidden = !layout.cards;
    cards.replaceChildren(
      ...(layout.cards ?? []).map((c) => h("span", { "--card": c.color }, c.face, c.text && h("small", {}, c.text))),
    );
    scale.hidden = !layout.scale;
    low.textContent = layout.scale?.low ?? "";
    high.textContent = layout.scale?.high ?? "";
    scale.style.setProperty("--at", `${layout.scale?.at ?? 0}%`);
    picture.show(layout.picture);
    extra.textContent = layout.button ?? "";
    extra.hidden = !layout.button;
    headline(title, layout);
    if (layout.number) field.removeAttribute("maxlength");
    else field.maxLength = layout.maxLength;
    field.inputMode = layout.number ? "numeric" : "text";
    field.classList.toggle("number", layout.number !== undefined);
    unit.textContent = layout.number?.unit ?? "";
    unit.hidden = !unit.textContent;
    field.placeholder = layout.placeholder ?? "";
    field.setAttribute("aria-label", layout.title ?? layout.word ?? "");
  };
  write();
  app.replaceChildren(
    h(
      "form",
      {
        class: "ask typing",
        submit: (event: Event) => {
          event.preventDefault();
          const value = typed();
          if (!value) return field.focus();
          stopDraft();
          act({ type: "text", id: layout.id, value });
          tick();
          sent.textContent = words().sent(field.value.trim());
          field.value = "";
        },
      },
      title,
      cards,
      scale,
      picture.canvas,
      h(
        "div",
        { class: "line" },
        h("div", { class: "entry" }, field, unit),
        // Without this the button would take the focus, and the keyboard would close after every guess.
        h("button", { class: "big", type: "submit", mousedown: (e: Event) => e.preventDefault() }, words().send),
        extra,
        sent,
      ),
    ),
  );
  return (next) => {
    if (next.kind !== "text") return false;
    if (next.id !== layout.id) {
      stopDraft();
      field.value = "";
      sent.textContent = "";
    }
    layout = next;
    write();
    return true;
  };
}

/** A knob on a line from 0 to 100. The whole field moves it, and two buttons move it by one. */
function slider(app: HTMLElement, first: SliderLayout, act: (a: Action) => void): Update {
  let layout = first;
  let value = first.value;
  let finger = -1;
  let restUntil = 0;
  let lastSent = 0;
  let waiting: ReturnType<typeof setTimeout> | undefined;
  const send = () => {
    clearTimeout(waiting);
    waiting = undefined;
    lastSent = performance.now();
    if (field.isConnected) act({ type: "slide", id: layout.id, value });
  };
  const title = h("h2");
  const number = h("output", { class: "slider-value" });
  const knob = h("div", { class: "slider-knob" });
  const rail = h("div", { class: "slider-rail" }, knob);
  const field = h("div", { class: "slider", role: "slider", tabindex: "0", "data-control": "slider" }, rail);
  field.setAttribute("aria-valuemin", "0");
  field.setAttribute("aria-valuemax", "100");
  const low = h("span");
  const high = h("span");
  const show = () => {
    number.textContent = `${value}${layout.unit ?? ""}`;
    field.style.setProperty("--at", `${value}%`);
    field.setAttribute("aria-valuenow", String(value));
  };
  const move = (next: number) => {
    const to = clamp(Math.round(next), 0, 100);
    if (layout.locked || to === value) return;
    value = to;
    restUntil = performance.now() + SLIDE_REST_MS;
    show();
    const wait = SLIDE_MS - (performance.now() - lastSent);
    if (wait <= 0) send();
    else waiting ??= setTimeout(send, wait);
  };
  const follow = (event: PointerEvent) => {
    const box = rail.getBoundingClientRect();
    move(((event.clientX - box.left) / box.width) * 100);
  };
  keepGestures(field);
  field.addEventListener("pointerdown", (event) => {
    if (finger !== -1 || layout.locked) return;
    finger = event.pointerId;
    capture(field, event);
    field.classList.add("live");
    tick();
    follow(event);
  });
  field.addEventListener("pointermove", (event) => {
    if (event.pointerId === finger) follow(event);
  });
  const end = (event: PointerEvent) => {
    if (event.pointerId !== finger) return;
    finger = -1;
    field.classList.remove("live");
    restUntil = performance.now() + SLIDE_REST_MS;
    setTimeout(settle, SLIDE_REST_MS + 10);
  };
  field.addEventListener("pointerup", end);
  field.addEventListener("pointercancel", end);
  field.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") move(value - 1);
    if (event.key === "ArrowRight") move(value + 1);
  });
  /** Takes the TV's value, unless this player is moving the knob right now. */
  const settle = () => {
    if (finger !== -1 || value === layout.value) return;
    if (performance.now() < restUntil) {
      setTimeout(settle, SLIDE_REST_MS);
      return;
    }
    value = layout.value;
    show();
  };
  const nudge = (by: number, sign: string) =>
    h("button", { class: "nudge", type: "button", "data-control": "nudge", click: () => move(value + by) }, sign);
  const nudges = [nudge(-1, "−"), nudge(1, "+")];
  const button = h("button", {
    class: "big",
    "data-control": "card",
    click: () => {
      if (waiting) send();
      act({ type: "card", id: layout.id, card: "" });
      tick();
    },
  }) as HTMLButtonElement;
  const write = () => {
    headline(title, layout);
    field.setAttribute("aria-label", layout.title);
    low.textContent = layout.low ?? `0${layout.unit ?? ""}`;
    high.textContent = layout.high ?? `100${layout.unit ?? ""}`;
    number.hidden = layout.bare === true;
    field.classList.toggle("locked", layout.locked === true);
    for (const el of nudges) (el as HTMLButtonElement).disabled = layout.locked === true;
    button.textContent = layout.button ?? "";
    button.hidden = !layout.button;
    show();
  };
  write();
  app.replaceChildren(
    h(
      "div",
      { class: "ask sliding" },
      title,
      h(
        "div",
        { class: "slider-box" },
        h("div", { class: "slider-top" }, nudges[0], number, nudges[1]),
        field,
        h("div", { class: "slider-ends" }, low, high),
      ),
      button,
    ),
  );
  return (next) => {
    if (next.kind !== "slider" || next.id !== layout.id) return false;
    layout = next;
    write();
    settle();
    return true;
  };
}

/** One line on the page, from touch to release. */
interface Line {
  points: number[];
  color: number;
}

function draw(app: HTMLElement, layout: DrawLayout, act: (a: Action) => void): Update {
  const canvas = h("canvas", {
    class: "paper",
    "data-control": "draw",
    width: PAGE,
    height: PAGE,
  }) as HTMLCanvasElement;
  if (layout.paper) canvas.style.background = layout.paper;
  const pen = canvas.getContext("2d") as CanvasRenderingContext2D;
  const saved = JSON.parse(sessionStorage.getItem(DRAWING) ?? "null") as { id: string; lines: Line[] } | null;
  const lines = saved?.id === layout.id ? saved.lines : [];
  const save = () => sessionStorage.setItem(DRAWING, JSON.stringify({ id: layout.id, lines }));
  const { colors, once } = layout;
  let color = layout.pen ?? 0;
  const send = (points: number[], of = color) =>
    act({ type: "stroke", id: layout.id, points, ...(colors && points.length > 0 ? { color: of } : {}) });
  const finish = () => act({ type: "card", id: layout.id, card: "" });
  let under = layout.under ?? "";
  const paint = (some: readonly Line[]) =>
    paintDrawing(pen, { strokes: some.map((l) => l.points), colors: some.map((l) => l.color) }, PAGE, colors ?? []);
  const redraw = () => {
    pen.clearRect(0, 0, PAGE, PAGE);
    paintDrawing(pen, unpackDrawing(under), PAGE, colors ?? []);
    paint(lines);
  };
  redraw();
  /** The points that the TV does not have yet, after the last one that it has. */
  let points: number[] = [];
  let line: number[] = [];
  let finger = -1;
  // Long lines go out in pieces, so the TV can show them while they are drawn.
  const flush = () => {
    if (points.length < 2) return;
    send(points);
    save();
    points = points.slice(-2);
  };
  const add = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    const x = clamp((event.clientX - box.left) / box.width, 0, 1);
    const y = clamp((event.clientY - box.top) / box.height, 0, 1);
    const point = [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000];
    points.push(...point);
    line.push(...point);
    paint([{ points: line.slice(-4), color }]);
    if (points.length >= 24) flush();
  };
  canvas.addEventListener("pointerdown", (event) => {
    if (finger !== -1 || (once && lines.length > 0)) return;
    finger = event.pointerId;
    capture(canvas, event);
    if (undoing) sendPage();
    points = [];
    line = [];
    lines.push({ points: line, color });
    calm();
    add(event);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerId === finger) add(event);
  });
  const end = (event: PointerEvent) => {
    if (event.pointerId !== finger) return;
    finger = -1;
    const slip = once && line.length < 24 && lengthOf(line) < SLIP;
    if (slip) {
      lines.pop();
      redraw();
    } else flush();
    points = [];
    if (once && !slip) finish();
  };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);
  /** The TV knows how to wipe the page and how to add lines, so one line less is a wipe and the other lines. */
  let undoing: ReturnType<typeof setTimeout> | undefined;
  const sendPage = () => {
    clearTimeout(undoing);
    undoing = undefined;
    send([]);
    for (const whole of lines)
      for (let i = 0; i === 0 || i < whole.points.length - 2; i += MAX_STROKE_NUMBERS - 2)
        send(whole.points.slice(i, i + MAX_STROKE_NUMBERS), whole.color);
  };
  const undo = () => {
    if (finger !== -1 || lines.length === 0) return;
    calm();
    lines.pop();
    redraw();
    save();
    clearTimeout(undoing);
    undoing = setTimeout(sendPage, UNDO_MS);
  };
  let sure = false;
  const calm = () => {
    sure = false;
    wipe.textContent = words().startAgain;
  };
  const clear = () => {
    if (finger !== -1 || lines.length === 0) return;
    if (!sure) {
      sure = true;
      wipe.textContent = words().reallyStartAgain;
      return;
    }
    calm();
    clearTimeout(undoing);
    undoing = undefined;
    lines.length = 0;
    redraw();
    save();
    send([]);
  };
  const title = h("h2");
  const wipe = h("button", { class: "small", click: clear });
  const done = h("button", {
    class: "small done",
    "data-control": "card",
    click: () => {
      if (undoing) sendPage();
      tick();
      finish();
    },
  });
  const tools = h("div", { class: "tools" }, h("button", { class: "small", click: undo }, words().undo), wipe, done);
  const swatches = (colors && layout.pen === undefined ? colors : []).map((value, i) =>
    h("button", {
      class: "swatch",
      "aria-label": `${i + 1}`,
      "--swatch": value,
      pointerdown: () => {
        if (finger === -1) choose(i);
      },
    }),
  );
  const choose = (i: number) => {
    color = i;
    for (const [k, el] of swatches.entries()) el.classList.toggle("on", k === i);
  };
  choose(color);
  calm();
  const update: Update = (next) => {
    if (next.kind !== "draw" || next.id !== layout.id) return false;
    headline(title, next);
    done.textContent = next.button ?? "";
    done.hidden = !next.button;
    tools.hidden = next.keep === true || once === true;
    if ((next.under ?? "") !== under) {
      under = next.under ?? "";
      redraw();
    }
    return true;
  };
  update(layout);
  const palette = swatches.length > 0 && h("div", { class: "swatches" }, ...swatches);
  app.replaceChildren(h("div", { class: "ask drawing" }, title, canvas, palette, tools));
  return update;
}

function lengthOf(line: readonly number[]): number {
  let sum = 0;
  for (let i = 2; i < line.length; i += 2)
    sum += Math.hypot((line[i] as number) - (line[i - 2] as number), (line[i + 1] as number) - (line[i - 1] as number));
  return sum;
}
