import {
  type AnyGame,
  type FromServer,
  fingerprint,
  InputReader,
  type Lang,
  MAX_PHONES,
  Match,
  settle,
} from "@gamerr/kit";
import { Socket } from "../shared/socket.ts";
import type { MatchCopy, Scene, Shown, StepNote } from "./broadcast.ts";
import { GAMES } from "./games.ts";
import { Pacer } from "./pacer.ts";
import { type Figure, Picture } from "./picture.ts";

/** A TV that was hidden or stuck for three seconds takes a new copy instead of playing all of it. */
const TOO_MANY = 180;
const ASK_AGAIN_MS = 2000;
/** Slow enough for the server, which counts wrong codes for a whole home. */
const TRY_AGAIN_MS = 10_000;
/** When this page was loaded again because files were missing. */
const LOADED = "gamerr:watch-loaded";

type Entry = Exclude<Shown, { k: "steps" }> | { k: "step"; match: number; note: StepNote };

/**
 * Shows the room of a TV that is somewhere else. That one runs the evening. This one gets the inputs of every step,
 * plays the same match with them, and draws it here.
 */
export class Follower extends Picture {
  readonly follows = true;
  readonly otherTvs = 0;
  roomLang: Lang | null = null;
  turns = true;
  private pickerSeat = -1;

  /** What has arrived and is not shown yet, in order. */
  private queue: Entry[] = [];
  /** How many steps are among it. */
  private waiting = 0;
  private readonly pacer = new Pacer();
  private reader = new InputReader();
  /** The match on the screen, by its number. */
  private matchId = 0;
  /** A match that this TV cannot show. */
  private skipped = 0;
  /** The match and the step that come next on the wire, or null until there is a complete copy. */
  private next: { match: number; step: number } | null = null;
  private held = false;
  /** The beginning of a message that comes in parts. */
  private parts = "";
  private asked = 0;
  private readonly socket: Socket | null;

  /** `code` is empty until somebody has typed one. */
  constructor(code: string) {
    super();
    this.code = code;
    if (!code) {
      this.trouble = "code";
      this.socket = null;
      return;
    }
    this.socket = new Socket(
      () => ({ t: "watch", code }),
      (message) => this.receive(message),
      (online) => {
        this.online = online;
        this.lose();
        this.onChange();
      },
    );
  }

  get picker(): Figure | null {
    return this.people[this.pickerSeat] ?? null;
  }

  protected get rules(): Readonly<Record<string, string>> {
    return this.match?.setup.options ?? {};
  }

  /** `hold` says that the game has no picture yet. The match goes on meanwhile, as it does on the other TV. */
  tick(dt: number, hold = false): void {
    if (this.socket && this.online && !this.trouble && !this.next && Date.now() - this.asked > ASK_AGAIN_MS) this.ask();
    this.show();
    // The first steps come before the news that the countdown is over. After news no step needs to wait for more.
    const live = this.phase === "playing" || this.phase === "countdown";
    const running = live && !this.held && this.next !== null && this.queue.length === this.waiting;
    if (running || this.waiting > 0) {
      for (let left = this.pacer.due(dt, this.waiting, running); left > 0 && this.waiting > 0; left--) {
        this.step();
        this.show();
      }
    } else this.pacer.restart();
    this.ahead = this.pacer.ahead;
    if (hold) this.events = [];
    if (!this.held && (this.phase === "how" || this.phase === "countdown")) this.timer = Math.max(0, this.timer - dt);
  }

  /** This TV cannot show the match. The others play on. */
  toLobby(): void {
    this.skipped = this.matchId;
    this.rest();
    this.onChange();
  }

  loadAgain(): boolean {
    if (Date.now() - Number(sessionStorage.getItem(LOADED) ?? 0) < 60_000) return false;
    sessionStorage.setItem(LOADED, String(Date.now()));
    location.reload();
    return true;
  }

  private receive(message: FromServer): void {
    switch (message.t) {
      case "watching":
        this.code = message.code;
        this.asked = Date.now();
        this.lose();
        return;
      case "tv":
        this.lose();
        this.trouble = message.on ? null : "tv-away";
        this.asked = Date.now();
        this.onChange();
        return;
      case "show":
        this.parts += message.d;
        if (message.more) return;
        this.take();
        return;
      case "error":
        this.lose();
        this.trouble = message.error;
        this.onChange();
        // The other TV may bring its room back. Somebody who was sent away stays away.
        if (message.error !== "removed") setTimeout(() => this.socket?.reopen(), TRY_AGAIN_MS);
        return;
    }
  }

  private take(): void {
    const text = this.parts;
    this.parts = "";
    let shown: Shown;
    try {
      shown = JSON.parse(text) as Shown;
    } catch {
      // A part is missing.
      this.lose();
      this.ask();
      return;
    }
    if (shown.k === "all") {
      this.next = { match: shown.match?.id ?? 0, step: shown.match?.steps ?? 0 };
      this.queue.push(shown);
      return;
    }
    // Everything before the first complete copy is a part of it.
    if (!this.next) return;
    if (shown.k === "match") this.next = { match: shown.match.id, step: shown.match.steps };
    if (shown.k !== "steps") {
      this.queue.push(shown);
      return;
    }
    const { match, from, notes } = shown;
    if (match !== this.next.match || from !== this.next.step) {
      this.lose();
      this.ask();
      return;
    }
    this.next.step += notes.length;
    this.waiting += notes.length;
    for (const note of notes) this.queue.push({ k: "step", match, note });
    // A hidden page draws nothing, so nothing is played. It asks for a copy when it is visible again.
    if (this.waiting > TOO_MANY) this.lose();
  }

  /** The thread is lost: nothing counts until a complete copy arrives. The last picture stays. */
  private lose(): void {
    this.next = null;
    this.parts = "";
    this.queue = [];
    this.waiting = 0;
    this.pacer.restart();
  }

  private ask(): void {
    this.asked = Date.now();
    this.socket?.send({ t: "again" });
  }

  /** Shows everything up to the next step. */
  private show(): void {
    for (let first = this.queue[0]; first && first.k !== "step"; first = this.queue[0]) {
      this.queue.shift();
      if (first.k === "hop") this.onHop(first.seat);
      else {
        if (first.k !== "scene" && first.match) this.open(first.match);
        if (first.k !== "match") this.set(first.scene, first.timer);
      }
    }
  }

  private step(): void {
    const entry = this.queue.shift();
    if (entry?.k !== "step") return;
    this.waiting--;
    const [changes, hash] = entry.note;
    const inputs = this.reader.read(changes);
    if (!this.match || entry.match !== this.matchId) return;
    this.match.play(inputs, (event) => this.events.push(event));
    // Browsers may round sines differently. A new copy puts it right before anybody sees it.
    if (hash !== undefined && hash !== fingerprint(this.match.state)) this.ask();
  }

  private open({ id, game, setup, steps, state, held }: MatchCopy): void {
    this.reader = new InputReader(held);
    if (id === this.matchId && this.match) {
      settle(this.match.state, state);
      this.match.steps = steps;
      this.match.result = this.match.game.result(this.match.state);
      return;
    }
    const found = GAMES.find((g) => g.id === game);
    this.matchId = id;
    this.match = found && id !== this.skipped ? new Match<object>(found as AnyGame, setup, "normal", state) : null;
    if (this.match) this.match.steps = steps;
    this.events = [];
  }

  private set(scene: Scene, timer: number): void {
    const game = GAMES.find((g) => g.id === scene.game);
    if (scene.build !== this.socket?.build || !game) {
      // Either page may be the old one. The other TV loads its new one between two matches.
      if (this.socket?.outdated) location.reload();
      this.rest();
      this.onChange();
      return;
    }
    if (scene.match === 0) {
      this.match = null;
      this.matchId = 0;
      this.events = [];
    } else if (!this.match) {
      this.rest();
      this.onChange();
      return;
    }
    this.trouble = null;
    this.game = game;
    this.phase = scene.phase;
    this.timer = timer;
    this.held = scene.held;
    this.hostSeat = scene.host;
    this.roomLang = scene.roomLang;
    this.pickerSeat = scene.picker;
    this.turns = scene.turns;
    const { lang, bots, length, muted, menuOpen, howSeconds, result } = scene;
    Object.assign(this, { lang, bots, length, muted, menuOpen, howSeconds, result });
    this.people = Array.from({ length: MAX_PHONES }, () => null);
    for (const person of scene.people) this.people[person.seat] = person;
    this.wishes.clear();
    for (const [seat, wish] of scene.wishes) this.wishes.set(seat, wish);
    this.onChange();
  }

  /** Nothing to show until the next match. */
  private rest(): void {
    this.match = null;
    this.result = null;
    this.menuOpen = false;
    this.phase = "connecting";
    this.trouble = "next-game";
  }
}
