import { type FromServer, MAX_PHONES, type ToServer } from "@gamerr/kit";
import { beforeEach, describe, expect, it } from "vitest";
import { type Peer, Rooms } from "./rooms.ts";

class FakePeer implements Peer {
  address: string;
  got: FromServer[] = [];
  closed = false;
  constructor(address = "10.0.0.1") {
    this.address = address;
  }
  send(message: FromServer): void {
    this.got.push(message);
  }
  close(): void {
    this.closed = true;
  }
  last<T extends FromServer["t"]>(t: T): Extract<FromServer, { t: T }> | undefined {
    return this.got.filter((m) => m.t === t).at(-1) as Extract<FromServer, { t: T }> | undefined;
  }
}

let now = 0;
let rooms: Rooms;
let tv: FakePeer;
let code: string;

beforeEach(() => {
  now = 0;
  rooms = new Rooms(() => now);
  tv = new FakePeer("tv");
  rooms.receive(tv, { t: "host" });
  code = tv.last("room")?.code as string;
});

function join(name: string, token?: string, address?: string): FakePeer {
  const peer = new FakePeer(address);
  rooms.receive(peer, { t: "join", code, name, ...(token ? { token } : {}) });
  return peer;
}

describe("joining", () => {
  it("gives seats in order and tells the TV", () => {
    expect(join("Ana").last("joined")?.seat).toBe(0);
    expect(join("Ivo").last("joined")?.seat).toBe(1);
    expect(tv.last("seat")).toEqual({ t: "seat", seat: 1, name: "Ivo", state: "on" });
  });

  it("puts a ninth phone in the audience, and in a free player's seat once the TV asks", () => {
    const phones = Array.from({ length: 8 }, (_, i) => join(`P${i}`));
    const ninth = join("Late");
    const tenth = join("Later");
    expect(ninth.last("joined")?.seat).toBe(8);
    expect(tv.last("seat")).toEqual({ t: "seat", seat: 9, name: "Later", state: "on" });
    rooms.receive(phones[3] as FakePeer, { t: "leave" });
    rooms.sweep();
    expect(ninth.last("joined")?.seat).toBe(8);
    rooms.receive(ninth, { t: "fill" });
    expect(ninth.last("joined")?.seat).toBe(8);
    rooms.receive(tv, { t: "fill" });
    expect(ninth.last("joined")).toMatchObject({ seat: 3, name: "Late" });
    expect(tenth.last("joined")?.seat).toBe(9);
    expect(tv.got.slice(-3)).toEqual([
      { t: "seat", seat: 3, name: "", state: "gone" },
      { t: "seat", seat: 8, name: "Late", state: "gone" },
      { t: "seat", seat: 3, name: "Late", state: "on" },
    ]);
    rooms.receive(ninth, { t: "up", d: "hello" });
    expect(tv.last("from")).toEqual({ t: "from", seat: 3, d: "hello" });
  });

  it("moves up whoever came first, whatever the seat", () => {
    const phones = Array.from({ length: 8 }, (_, i) => join(`P${i}`));
    const early = join("Early");
    now += 1000;
    const second = join("Second");
    rooms.receive(early, { t: "leave" });
    now += 1000;
    const third = join("Third");
    expect(third.last("joined")?.seat).toBe(8);
    rooms.receive(phones[0] as FakePeer, { t: "leave" });
    rooms.receive(tv, { t: "fill" });
    expect(second.last("joined")?.seat).toBe(0);
    expect(third.last("joined")?.seat).toBe(8);
  });

  it("keeps the seat of a phone that is away for a moment, and gives it away after a minute", () => {
    const phones = Array.from({ length: 8 }, (_, i) => join(`P${i}`));
    const ninth = join("Late");
    const token = phones[3]?.last("joined")?.token as string;
    rooms.leave(phones[3] as FakePeer);
    now += 30_000;
    rooms.receive(tv, { t: "fill" });
    expect(ninth.last("joined")?.seat).toBe(8);
    expect(join("P3", token).last("joined")?.seat).toBe(3);
    rooms.leave(phones[5] as FakePeer);
    now += 61_000;
    rooms.receive(tv, { t: "fill" });
    expect(ninth.last("joined")?.seat).toBe(5);
    expect(join("P5", phones[5]?.last("joined")?.token).last("joined")?.seat).toBe(8);
  });

  it("gives a newcomer the seat of an absent guest before that of an absent player", () => {
    const phones = Array.from({ length: MAX_PHONES }, (_, i) => join(`P${i}`));
    rooms.leave(phones[20] as FakePeer);
    rooms.leave(phones[3] as FakePeer);
    expect(join("New").last("joined")?.seat).toBe(20);
  });

  it("refuses a phone when the audience is full as well", () => {
    for (let i = 0; i < MAX_PHONES; i++) expect(join(`P${i}`).last("joined")?.seat).toBe(i);
    expect(join("Late").last("error")?.error).toBe("full");
  });

  it("stops someone who guesses codes, and still lets others in", () => {
    const guesser = new FakePeer("6.6.6.6");
    for (let i = 0; i < 25; i++) rooms.receive(guesser, { t: "join", code: "ZZZZ", name: "x" });
    expect(guesser.last("error")?.error).toBe("slow-down");
    rooms.receive(guesser, { t: "join", code, name: "x" });
    expect(guesser.last("joined")).toBeUndefined();
    expect(join("Ana").last("joined")).toBeDefined();
  });

  it("survives broken messages", () => {
    const peer = new FakePeer();
    for (const bad of [
      { t: "join" },
      { t: "join", code: 5, name: {} },
      { t: "host", code: [], token: 1 },
      { t: "nope" },
      { t: 1 },
    ]) {
      expect(() => rooms.receive(peer, bad as never)).not.toThrow();
    }
  });
});

describe("too many rooms", () => {
  const host = (address: string) => {
    const peer = new FakePeer(address);
    rooms.receive(peer, { t: "host" });
    return peer;
  };

  it("lets one address hold twenty rooms, and still lets others in", () => {
    for (let i = 0; i < 40; i++) {
      host("6.6.6.6");
      now += 10_000;
    }
    expect(rooms.size).toBe(21);
    expect(host("6.6.6.6").last("error")?.error).toBe("slow-down");
    expect(host("7.7.7.7").last("room")).toBeDefined();
  });

  it("stops at the limit of the server", () => {
    rooms = new Rooms(() => now, 2);
    expect(host("1").last("room")).toBeDefined();
    expect(host("2").last("room")).toBeDefined();
    expect(host("3").last("error")?.error).toBe("slow-down");
  });
});

describe("leaving and returning", () => {
  it("returns a phone to its own seat", () => {
    join("Ana");
    const ivo = join("Ivo");
    const token = ivo.last("joined")?.token as string;
    rooms.leave(ivo);
    expect(tv.last("seat")).toMatchObject({ seat: 1, state: "off" });
    expect(join("Ivo", token).last("joined")?.seat).toBe(1);
  });

  it("closes the old page when the same phone opens a second one", () => {
    const first = join("Ana");
    const second = join("Ana", first.last("joined")?.token);
    expect(first.closed).toBe(true);
    expect(second.last("joined")?.seat).toBe(0);
    rooms.leave(first);
    expect(tv.last("seat")?.state).toBe("on");
  });

  it("gives the TV its room back after a reload, with everyone seated", () => {
    const ana = join("Ana");
    const { token } = tv.last("room") as { token: string };
    rooms.leave(tv);
    expect(ana.last("tv")?.on).toBe(false);
    const again = new FakePeer("tv");
    rooms.receive(again, { t: "host", code, token });
    expect(again.last("room")?.code).toBe(code);
    expect(again.last("seat")).toMatchObject({ seat: 0, name: "Ana", state: "on" });
    expect(ana.last("tv")?.on).toBe(true);
  });

  it("does not give a room to someone with the wrong token", () => {
    const thief = new FakePeer();
    rooms.receive(thief, { t: "host", code, token: "guess" });
    expect(thief.last("room")?.code).not.toBe(code);
  });

  it("rebuilds a room after a restart, with everyone in their old seat", () => {
    join("Ana");
    join("Ivo");
    const room = tv.last("room") as { code: string; token: string };
    rooms = new Rooms(() => now);
    const early = new FakePeer();
    rooms.receive(early, { t: "join", code, name: "Ivo", token: "old", seat: 1 });
    expect(early.last("error")?.error).toBe("no-room");
    const again = new FakePeer("tv");
    rooms.receive(again, { t: "host", code: room.code, token: room.token });
    expect(again.last("room")).toEqual(room);
    const ivo = new FakePeer();
    rooms.receive(ivo, { t: "join", code, name: "Ivo", token: "old", seat: 1 });
    expect(ivo.last("joined")?.seat).toBe(1);
    expect(join("Ana").last("joined")?.seat).toBe(0);
  });

  it("keeps a removed player out", () => {
    const rude = join("Rude");
    const token = rude.last("joined")?.token as string;
    rooms.receive(tv, { t: "kick", seat: 0 });
    expect(rude.closed).toBe(true);
    expect(join("Rude", token).last("error")?.error).toBe("removed");
  });

  it("keeps a removed player from elsewhere out without the old token, but not the others there", () => {
    join("Rude", undefined, "6.6.6.6");
    const friend = join("Friend", undefined, "6.6.6.6").last("joined")?.token;
    rooms.receive(tv, { t: "kick", seat: 0 });
    expect(join("Rude", undefined, "6.6.6.6").last("error")?.error).toBe("removed");
    expect(join("Friend", friend, "6.6.6.6").last("joined")?.seat).toBe(1);
    expect(join("Ana").last("joined")?.seat).toBe(0);
  });

  it("lets a removed player's family in when they sit at the TV", () => {
    join("Rude", undefined, "tv");
    rooms.receive(tv, { t: "kick", seat: 0 });
    expect(join("Ana", undefined, "tv").last("joined")?.seat).toBe(0);
  });

  it("gives up the seat of a player who leaves, and lets them join again", () => {
    const ana = join("Ana");
    const token = ana.last("joined")?.token as string;
    rooms.receive(ana, { t: "leave" });
    expect(ana.closed).toBe(true);
    expect(ana.last("error")).toBeUndefined();
    expect(tv.last("seat")).toMatchObject({ seat: 0, state: "gone" });
    expect(join("Ana", token).last("joined")?.seat).toBe(0);
  });

  it("forgets a room ten minutes after everyone has left", () => {
    rooms.leave(tv);
    now += 9 * 60_000;
    rooms.sweep();
    expect(rooms.size).toBe(1);
    now += 2 * 60_000;
    rooms.sweep();
    expect(rooms.size).toBe(0);
  });
});

describe("passing messages", () => {
  it("sends a private screen to one phone only", () => {
    const ana = join("Ana");
    const ivo = join("Ivo");
    rooms.receive(tv, { t: "to", seat: 1, d: { k: "z", ms: 5 } });
    expect(ivo.last("down")).toBeDefined();
    expect(ana.last("down")).toBeUndefined();
  });

  it("does not let a phone speak for another seat or act as the TV", () => {
    const ana = join("Ana");
    const ivo = join("Ivo");
    rooms.receive(ana, { t: "to", seat: 1, d: { k: "z", ms: 5 } });
    rooms.receive(ana, { t: "kick", seat: 1 });
    expect(ivo.last("down")).toBeUndefined();
    expect(ivo.closed).toBe(false);
    rooms.receive(ana, { t: "up", d: "hello" });
    expect(tv.last("from")).toEqual({ t: "from", seat: 0, d: "hello" });
  });

  it("ignores a seat that is none", () => {
    const ana = join("Ana");
    for (const seat of ["every", "length", "0", -1, 0.5, MAX_PHONES, null, undefined]) {
      rooms.receive(tv, { t: "kick", seat } as unknown as ToServer);
      rooms.receive(tv, { t: "to", seat, d: "x" } as unknown as ToServer);
    }
    expect(ana.last("down")).toBeUndefined();
    expect(ana.closed).toBe(false);
    rooms.leave(tv);
    rooms.leave(ana);
    now += 11 * 60_000;
    rooms.sweep();
    expect(rooms.size).toBe(0);
  });

  it("closes only the sender of a message that is nested too deeply to pass on", () => {
    const ana = join("Ana");
    const ivo = join("Ivo");
    // Newer versions of Node can write such a message, so the error is made here.
    const deep = "[[[[" as never;
    const write = (message: FromServer) => {
      if ("d" in message && message.d === deep) throw new RangeError("Maximum call stack size exceeded");
    };
    tv.send = write;
    ivo.send = write;
    rooms.receive(ana, { t: "up", d: deep });
    expect([ana.closed, ivo.closed, tv.closed]).toEqual([true, false, false]);
    rooms.receive(tv, { t: "to", seat: 1, d: deep });
    expect([ivo.closed, tv.closed]).toEqual([false, true]);
  });

  it("drops a flood and recovers after a second", () => {
    const ana = join("Ana");
    const passed = Array.from({ length: 1000 }, () => rooms.allows(ana, 50)).filter(Boolean).length;
    expect(passed).toBeLessThan(200);
    now += 1000;
    expect(rooms.allows(ana, 50)).toBe(true);
  });

  it("loses no screen of a busy lobby", () => {
    for (let second = 0; second < 30; second++) {
      for (let i = 0; i < 190; i++) expect(rooms.allows(tv, 9200)).toBe(true);
      now += 1000;
    }
  });

  it("limits the bytes of large messages, and gives the TV more room", () => {
    const ana = join("Ana");
    const passed = (peer: FakePeer) =>
      Array.from({ length: 140 }, () => rooms.allows(peer, 16_000)).filter(Boolean).length;
    expect(passed(ana)).toBeLessThan(20);
    expect(passed(tv)).toBeGreaterThan(100);
    now += 1000;
    expect(rooms.allows(ana, 16_000)).toBe(true);
  });
});

describe("another TV that shows the same room", () => {
  const watch = (address = "friends", as = code) => {
    const peer = new FakePeer(address);
    rooms.receive(peer, { t: "watch", code: as });
    return peer;
  };

  it("gets what the first TV shows, and nothing from phones", () => {
    const other = watch();
    const late = watch("cousins");
    expect(other.last("watching")).toEqual({ t: "watching", code });
    expect(other.last("tv")?.on).toBe(true);
    expect(tv.last("screen")).toEqual({ t: "screen", tv: 2, on: true });
    rooms.receive(tv, { t: "show", d: "for all" });
    rooms.receive(tv, { t: "show", d: "for one", more: true, tv: 2 });
    expect(other.last("show")).toEqual({ t: "show", d: "for all" });
    expect(late.last("show")).toEqual({ t: "show", d: "for one", more: true });
    const ana = join("Ana");
    rooms.receive(ana, { t: "show", d: "fake" });
    rooms.receive(ana, { t: "up", d: "hello" });
    expect(other.last("show")?.d).toBe("for all");
    expect(other.last("from")).toBeUndefined();
  });

  it("cannot act as the TV or as a phone", () => {
    const ana = join("Ana");
    const other = watch();
    for (const message of [
      { t: "kick", seat: 0 },
      { t: "to", seat: 0, d: { k: "z", ms: 5 } },
      { t: "show", d: "fake" },
      { t: "up", d: "fake" },
      { t: "leave" },
    ] as const)
      rooms.receive(other, message);
    expect(ana.last("down")).toBeUndefined();
    expect(ana.last("error")).toBeUndefined();
    expect(tv.last("from")).toBeUndefined();
  });

  it("asks for everything again, and learns when the first TV goes and returns", () => {
    const other = watch();
    const { token } = tv.last("room") as { token: string };
    tv.got.length = 0;
    rooms.receive(other, { t: "again" });
    expect(tv.got).toEqual([{ t: "screen", tv: 1, on: true }]);
    rooms.leave(tv);
    expect(other.last("tv")?.on).toBe(false);
    const back = new FakePeer("tv");
    rooms.receive(back, { t: "host", code, token });
    expect(other.last("tv")?.on).toBe(true);
    expect(back.last("screen")).toEqual({ t: "screen", tv: 1, on: true });
    rooms.leave(other);
    expect(back.last("screen")).toEqual({ t: "screen", tv: 1, on: false });
  });

  it("needs a right code and a free place, and does not keep a room alive", () => {
    expect(watch("friends", "ZZZZ").last("error")?.error).toBe("no-room");
    const all = Array.from({ length: 5 }, (_, i) => watch(`home ${i}`));
    expect(all[3]?.last("watching")).toBeDefined();
    expect(all[4]?.last("error")?.error).toBe("full");
    rooms.leave(tv);
    now += 11 * 60_000;
    rooms.sweep();
    expect(rooms.size).toBe(0);
    expect(all[0]?.closed).toBe(true);
    expect(rooms.has(all[0] as FakePeer)).toBe(false);
  });

  it("keeps its home welcome when the host removes one player there", () => {
    watch("friends");
    join("Rude", undefined, "friends");
    rooms.receive(tv, { t: "kick", seat: 0 });
    expect(join("Ana", undefined, "friends").last("joined")?.seat).toBe(0);
    join("Stranger", undefined, "elsewhere");
    rooms.receive(tv, { t: "kick", seat: 1 });
    expect(join("Again", undefined, "elsewhere").last("error")?.error).toBe("removed");
    expect(watch("elsewhere").last("error")?.error).toBe("removed");
  });
});
