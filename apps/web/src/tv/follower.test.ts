import { createRng, type FromServer, fingerprint, type MenuCommand, rand, STEP, type ToServer } from "@gamerr/kit";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { type Peer, Rooms } from "../../../server/src/rooms.ts";
import { Follower } from "./follower.ts";
import { Session } from "./session.ts";

let rooms: Rooms;
/** Milliseconds that a message to the next TV takes, at least and at most. */
let delay: [number, number] = [0, 0];
/** Messages to TVs that follow are lost while this is true. */
let losing = false;
const rng = createRng(5);

/** A connection to the real rooms, over a network that is slow but keeps the order. */
class Wire implements Peer {
  static readonly OPEN = 1;
  static readonly CONNECTING = 0;
  static all: Wire[] = [];
  readyState = 0;
  bufferedAmount = 0;
  address = "home";
  bytes = 0;
  onopen: () => void = () => {};
  onmessage: (event: { data: string }) => void = () => {};
  onclose: () => void = () => {};
  private readonly delay = delay;
  private line: { at: number; text: string }[] = [];

  constructor() {
    Wire.all.push(this);
    setTimeout(() => {
      this.readyState = 1;
      // The part of a peer that rooms call has the same name as the page's.
      const peer: Peer = { address: "home", send: (m) => this.deliver(m), close: () => this.cut() };
      this.peer = peer;
      peer.send({ t: "version", version: "one" });
      this.onopen();
    }, 1);
  }
  private peer: Peer | null = null;

  send(message: string | FromServer): void {
    const text = message as string;
    expect(new TextEncoder().encode(text).length).toBeLessThan(16 * 1024);
    if (this.peer) rooms.receive(this.peer, JSON.parse(text) as ToServer);
  }
  close(): void {
    this.cut();
  }
  cut(): void {
    if (this.readyState === 3) return;
    this.readyState = 3;
    if (this.peer) rooms.leave(this.peer);
    this.onclose();
  }
  arrive(): void {
    while (this.line[0] && this.line[0].at <= Date.now()) {
      const { text } = this.line.shift() as { text: string };
      if (this.readyState === 1) this.onmessage({ data: text });
    }
  }
  private deliver(message: FromServer): void {
    if (losing && message.t === "show") return;
    const text = JSON.stringify(message);
    this.bytes += text.length;
    const [least, most] = this.delay;
    const at = Math.max(this.line.at(-1)?.at ?? 0, Date.now() + least + rand(rng) * (most - least));
    this.line.push({ at, text });
  }
}

const memory = () => {
  const items = new Map<string, string>();
  return {
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => items.set(k, v),
    removeItem: (k: string) => items.delete(k),
  };
};

let main: Session;
let phones: FakePhone[];

class FakePhone implements Peer {
  address = "sofa";
  send(): void {}
  close(): void {}
  constructor(name: string) {
    rooms.receive(this, { t: "join", code: main.code, name });
  }
  tap(m: MenuCommand): void {
    rooms.receive(this, { t: "up", d: { k: "m", m } });
  }
  seq = 0;
  steer(x: number): void {
    rooms.receive(this, { t: "up", d: { k: "i", v: [x, -x / 2, 0, 0, 0, ++this.seq] } });
  }
}

let others: Follower[] = [];

/** Pictures on all TVs, 60 a second. */
function pass(seconds: number, each: () => void = () => {}): void {
  for (let i = 0; i < seconds * 60; i++) {
    vi.advanceTimersByTime(STEP * 1000);
    for (const [k, phone] of phones.entries()) phone.steer(Math.sin(i / 20 + k));
    for (const wire of Wire.all) wire.arrive();
    main.tick(STEP);
    main.events = [];
    for (const wire of Wire.all) wire.arrive();
    for (const other of others) {
      other.tick(STEP);
      other.events = [];
    }
    each();
  }
}

const follow = (code = main.code) => {
  const other = new Follower(code);
  others.push(other);
  return other;
};

function play(game: string): void {
  phones[0]?.tap({ do: "pick", game });
  phones[0]?.tap({ do: "length", length: "quick" });
  phones[0]?.tap({ do: "start" });
  for (const phone of phones) phone.tap({ do: "ready" });
  pass(3.5);
  expect(main.phase).toBe("playing");
}

const hash = (tv: Session | Follower) => fingerprint(tv.match?.state);

beforeEach(() => {
  vi.useFakeTimers({ now: 1e12 });
  Wire.all = [];
  others = [];
  phones = [];
  delay = [0, 0];
  losing = false;
  rooms = new Rooms();
  const page = { addEventListener: () => {} };
  vi.stubGlobal("WebSocket", Wire);
  vi.stubGlobal("location", { protocol: "http:", host: "tv", reload: vi.fn() });
  vi.stubGlobal("document", page);
  vi.stubGlobal("window", page);
  vi.stubGlobal("sessionStorage", memory());
  vi.stubGlobal("localStorage", memory());
  main = new Session();
  pass(0.1);
  phones = [new FakePhone("Ana"), new FakePhone("Ivo")];
  delay = [40, 140];
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("shows the lobby of the other TV, and the other TV knows how many follow", () => {
  const other = follow();
  pass(0.5);
  expect(other.phase).toBe("lobby");
  expect(other.code).toBe(main.code);
  expect(other.players.map((p) => p.name)).toEqual(["Ana", "Ivo"]);
  expect(other.host?.name).toBe("Ana");
  expect(main.otherTvs).toBe(1);
  phones[0]?.tap({ do: "pick", game: "last-guest" });
  phones[1]?.tap({ do: "wish", game: "bowling" });
  pass(0.5);
  expect(other.game.id).toBe("last-guest");
  expect([...other.wishes]).toEqual([[1, "bowling"]]);
  expect([other.turns, other.picker?.name]).toEqual([true, "Ana"]);
  phones[0]?.tap({ do: "pass" });
  pass(0.5);
  expect(other.picker?.name).toBe("Ivo");
  phones[0]?.tap({ do: "turns", on: false });
  pass(0.5);
  expect([other.turns, other.picker?.name]).toEqual([false, "Ana"]);
});

it.each(["bumper-arena", "last-guest", "micro-racers"])("plays the same match of %s on every TV to its end", (game) => {
  const early = follow();
  pass(0.5);
  play(game);
  pass(8);
  const late = follow();
  pass(2);
  for (const other of [early, late]) {
    expect(other.phase).toBe("playing");
    // Hardly late: the network takes up to 140 ms.
    expect((main.match?.steps ?? 0) - (other.match?.steps ?? 0)).toBeLessThan(30);
  }
  // In a finished quiz question nothing moves, so look at every step on the way.
  const seen = new Map<number, string>();
  let compared = 0;
  // Bots against people who never answer take up to five minutes in last-guest.
  for (let i = 0; i < 600 && main.phase === "playing"; i++)
    pass(1, () => {
      if (main.match && main.match.steps % 60 === 0) seen.set(main.match.steps, hash(main));
      for (const { match } of others) {
        const known = match && seen.get(match.steps);
        if (!known) continue;
        expect(fingerprint(match.state)).toBe(known);
        compared++;
      }
    });
  expect(compared).toBeGreaterThan(20);
  pass(1);
  expect(main.phase).toBe("results");
  for (const other of others) {
    expect(other.phase).toBe("results");
    expect(other.result).toEqual(main.result);
    expect(other.match?.result).toEqual(main.result);
    expect(other.headline("en")).toBe(main.headline("en"));
    expect(other.players.map((p) => p.points)).toEqual(main.players.map((p) => p.points));
  }
});

it("waits while the host has the menu open, and goes back to the lobby", () => {
  const other = follow();
  pass(0.5);
  play("bumper-arena");
  phones[0]?.tap({ do: "pause", on: true });
  pass(0.5);
  expect(other.menuOpen).toBe(true);
  expect(hash(other)).toBe(hash(main));
  phones[0]?.tap({ do: "pause", on: false });
  pass(0.5);
  expect(other.menuOpen).toBe(false);
  phones[0]?.tap({ do: "lobby" });
  pass(0.5);
  expect(other.phase).toBe("lobby");
  expect(other.match).toBeNull();
});

it("finds back when messages were lost", () => {
  const other = follow();
  pass(0.5);
  play("bumper-arena");
  const shown = other.match;
  losing = true;
  pass(1);
  losing = false;
  pass(3);
  phones[0]?.tap({ do: "pause", on: true });
  pass(0.5);
  expect(hash(other)).toBe(hash(main));
  // The picture stays, because the match is the same object.
  expect(other.match).toBe(shown);
});

it("puts right what has drifted, without a new picture", () => {
  const other = follow();
  pass(0.5);
  play("bumper-arena");
  pass(1);
  const { match } = other;
  if (!match) throw new Error("no match");
  const { players } = match.state as { players: { x: number }[] };
  const first = players[0] as { x: number };
  first.x += 1e-9;
  pass(7);
  phones[0]?.tap({ do: "pause", on: true });
  pass(0.5);
  expect(hash(other)).toBe(hash(main));
  expect(other.match).toBe(match);
  // Neither does a view lose the things that it holds on to.
  expect(players[0]).toBe(first);
});

it("waits for the other TV when that one is away, and when this one was cut off", () => {
  const other = follow();
  pass(0.5);
  play("bumper-arena");
  Wire.all[0]?.cut();
  pass(0.15);
  expect(other.trouble).toBe("tv-away");
  pass(3);
  expect(other.trouble).toBeNull();
  expect(other.phase).toBe("playing");
  Wire.all[1]?.cut();
  pass(3);
  expect(main.otherTvs).toBe(1);
  phones[0]?.tap({ do: "pause", on: true });
  pass(0.5);
  expect(hash(other)).toBe(hash(main));
});

it("catches up after its page was hidden", () => {
  const other = follow();
  pass(0.5);
  play("bumper-arena");
  others = [];
  pass(20);
  others = [other];
  pass(3);
  expect((main.match?.steps ?? 0) - (other.match?.steps ?? 0)).toBeLessThan(30);
  phones[0]?.tap({ do: "pause", on: true });
  pass(0.5);
  expect(hash(other)).toBe(hash(main));
});

it("asks for a code, and says when there is no such room", () => {
  const empty = new Follower("");
  empty.tick(0.1);
  expect(empty.trouble).toBe("code");
  const wrong = follow("ZZZZ");
  pass(0.5);
  expect(wrong.trouble).toBe("no-room");
});

it("leaves out a match that it cannot draw, and is back for the next one", () => {
  const other = follow();
  pass(0.5);
  play("bumper-arena");
  other.toLobby();
  pass(1);
  expect(other.trouble).toBe("next-game");
  expect(other.match).toBeNull();
  phones[0]?.tap({ do: "lobby" });
  pass(0.5);
  expect(other.trouble).toBeNull();
  play("bumper-arena");
  expect(other.phase).toBe("playing");
});

it("needs little from the network", () => {
  follow();
  pass(0.5);
  play("bumper-arena");
  const before = Wire.all[1]?.bytes ?? 0;
  pass(10);
  const perSecond = ((Wire.all[1]?.bytes ?? 0) - before) / 10;
  expect(perSecond).toBeLessThan(60_000);
});
