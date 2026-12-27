import {
  fingerprint,
  type InputChange,
  InputWriter,
  type Lang,
  type Match,
  type MatchSetup,
  type Result,
  type ToServer,
} from "@gamerr/kit";
import type { Figure, Phase } from "./picture.ts";

/** Everything around a match that a TV shows. */
export interface Scene {
  /** The build of the page. The same match runs in the same way only with the same code. */
  build: string;
  /** The number of the match, or 0 without one. */
  match: number;
  phase: Phase;
  game: string;
  lang: Lang;
  roomLang: Lang | null;
  bots: boolean;
  length: "quick" | "full";
  muted: boolean;
  menuOpen: boolean;
  /** The clocks stand still. */
  held: boolean;
  howSeconds: number;
  host: number;
  /** Who picks the next game, or -1. */
  picker: number;
  turns: boolean;
  people: Figure[];
  wishes: [seat: number, game: string][];
  result: Result | null;
}

/** A match as it is right now. */
export interface MatchCopy {
  id: number;
  game: string;
  setup: MatchSetup;
  steps: number;
  state: object;
  held: InputChange[];
}

/** One step, and now and then a fingerprint of the state after it. */
export type StepNote = [changes: InputChange[], hash?: string];

/** From the TV that runs the room to the others. The server passes it on without reading it. */
export type Shown =
  /** To a TV that has just come or has lost track. */
  | { k: "all"; match: MatchCopy | null; scene: Scene; timer: number }
  | { k: "match"; match: MatchCopy }
  | { k: "scene"; scene: Scene; timer: number }
  /** `from` is the number of the first one. */
  | { k: "steps"; match: number; from: number; notes: StepNote[] }
  | { k: "hop"; seat: number };

/** Characters in one message. In the worst case each takes three bytes, and the server takes 16 KB. */
export const PART = 5000;
/** Five seconds. */
export const CHECK_EVERY = 300;
/** A copy of the match is long, so no TV gets one more often than this. It asks again by itself. */
const COPY_MS = 1000;

/** Tells the other TVs of a room what this one shows. Costs next to nothing while there are none. */
export class Broadcast {
  /** When each of them got its last copy. */
  private readonly tvs = new Map<number, number>();
  private readonly send: (message: ToServer) => void;
  private match: Match<object> | null = null;
  private matchId = 0;
  private writer = new InputWriter();
  private notes: StepNote[] = [];
  /** The scene that all of them have. */
  private known = "";

  constructor(send: (message: ToServer) => void) {
    this.send = send;
  }

  get size(): number {
    return this.tvs.size;
  }

  /** The connection is new, and the server says once more who is there. */
  forget(): void {
    this.tvs.clear();
  }

  leave(tv: number): void {
    this.tvs.delete(tv);
  }

  arrive(tv: number, scene: Omit<Scene, "match">, timer: number): void {
    const now = Date.now();
    if (now - (this.tvs.get(tv) ?? 0) < COPY_MS) return;
    // Nobody wrote the inputs down while there was no other TV.
    if (this.tvs.size === 0) this.writer = new InputWriter(this.match?.inputs);
    this.tvs.set(tv, now);
    const all: Shown = { k: "all", match: this.copy(), scene: this.numbered(scene), timer };
    this.tell(all, tv);
  }

  /** Call after every step of the match. */
  step(): void {
    const { match } = this;
    if (!match || this.tvs.size === 0) return;
    const changes = this.writer.write(match.inputs);
    this.notes.push(match.steps % CHECK_EVERY === 0 ? [changes, fingerprint(match.state)] : [changes]);
  }

  hop(seat: number): void {
    if (this.tvs.size > 0) this.tell({ k: "hop", seat });
  }

  /** Call when a match is dealt, and with null when it is over. */
  play(match: Match<object> | null): void {
    this.flush();
    this.match = match;
    this.writer = new InputWriter();
    if (!match) return;
    this.matchId++;
    const copy = this.copy();
    if (copy && this.tvs.size > 0) this.tell({ k: "match", match: copy });
  }

  /** Call at the end of every tick. The steps come first, because they led to the scene. */
  update(scene: () => Omit<Scene, "match">, timer: number): void {
    if (this.tvs.size === 0) return;
    this.flush();
    const now = this.numbered(scene());
    const text = JSON.stringify(now);
    if (text === this.known) return;
    this.known = text;
    this.tell({ k: "scene", scene: now, timer });
  }

  private flush(): void {
    const { match, notes } = this;
    if (!match || notes.length === 0) return;
    this.notes = [];
    this.tell({ k: "steps", match: this.matchId, from: match.steps - notes.length, notes });
  }

  private numbered(scene: Omit<Scene, "match">): Scene {
    return { ...scene, match: this.match ? this.matchId : 0 };
  }

  private copy(): MatchCopy | null {
    const { match } = this;
    if (!match) return null;
    // What this TV has shown on other evenings matters only to `create`, and is long.
    const { seen: _, ...setup } = match.setup;
    const { steps, state } = match;
    return { id: this.matchId, game: match.game.id, setup, steps, state, held: this.writer.held() };
  }

  private tell(shown: Shown, tv?: number): void {
    const text = JSON.stringify(shown);
    for (let at = 0; at < text.length; at += PART) {
      const more = at + PART < text.length;
      this.send({
        t: "show",
        d: text.slice(at, at + PART),
        ...(more ? { more } : {}),
        ...(tv === undefined ? {} : { tv }),
      });
    }
  }
}
