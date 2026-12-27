import { randomBytes, randomInt } from "node:crypto";
import {
  CODE_LENGTH,
  CODE_LETTERS,
  cleanCode,
  cleanText,
  type FromServer,
  MAX_NAME,
  MAX_PHONES,
  MAX_SEATS,
  type ToServer,
} from "../../../packages/kit/src/index.ts";

/** The part of a WebSocket that rooms need. Tests pass a fake one. */
export interface Peer {
  /** Where the connection comes from, for limits. */
  address: string;
  send(message: FromServer): void;
  close(): void;
}

interface SeatHolder {
  token: string;
  name: string;
  peer: Peer | null;
  /** When this phone came first. The audience moves up in this order. */
  arrived: number;
  address: string;
}

interface Room {
  code: string;
  token: string;
  tv: Peer | null;
  /** Where the TV is. */
  address: string;
  /** First the players, then the audience. */
  seats: (SeatHolder | null)[];
  /** Since when nobody has been connected in each player's seat. */
  vacantSince: number[];
  /** Tokens, and addresses away from the TV's, that the host has sent out. */
  removed: Set<string>;
  /** The TV brought this room back after the server had lost it. */
  restored: boolean;
  /** Time at which nobody was left, or null while someone is connected. */
  emptySince: number | null;
}

type Role = { room: Room; seat: number | "tv" };

const ROOM_LIFETIME = 10 * 60_000;
/** A player whose phone is away for longer may lose the seat to somebody in the audience. */
const SEAT_KEPT = 60_000;
const WRONG_CODES_PER_MINUTE = 20;
const ROOMS_PER_MINUTE = 10;
const ROOMS_PER_ADDRESS = 20;
const MAX_ROOMS = 5000;

/**
 * What one connection may send, a second. Up to BURST seconds' worth of bytes may come at once.
 * A busy lobby with 30 phones needs 1.7 MB: every tap changes a screen of 9 KB on all of them. A lost screen stays
 * lost, because the TV sends each one only once.
 */
const PHONE_LIMIT = { messages: 150, bytes: 20_000 };
const TV_LIMIT = { messages: 1500, bytes: 2_000_000 };
const BURST = 10;

const isSeat = (seat: unknown) => Number.isInteger(seat) && (seat as number) >= 0 && (seat as number) < MAX_PHONES;

const newToken = () => randomBytes(16).toString("base64url");

/** Rooms, codes and seats. Passes game messages along without reading them. */
export class Rooms {
  private readonly rooms = new Map<string, Room>();
  private readonly roles = new Map<Peer, Role>();
  private readonly recent = new Map<string, { since: number; count: number }>();
  private readonly budget = new Map<Peer, { messages: number; bytes: number; at: number }>();
  private readonly now: () => number;
  private readonly maxRooms: number;

  constructor(now: () => number = Date.now, maxRooms = MAX_ROOMS) {
    this.now = now;
    this.maxRooms = maxRooms;
  }

  get size(): number {
    return this.rooms.size;
  }

  /** Whether this connection hosts a room or sits in one. */
  has(peer: Peer): boolean {
    return this.roles.has(peer);
  }

  /** Ask this before reading a message. False means that the connection sends too much, and the message is lost. */
  allows(peer: Peer, bytes: number): boolean {
    const limit = this.roles.get(peer)?.seat === "tv" ? TV_LIMIT : PHONE_LIMIT;
    const now = this.now();
    const left = this.budget.get(peer) ?? { messages: limit.messages, bytes: limit.bytes * BURST, at: now };
    const seconds = (now - left.at) / 1000;
    left.messages = Math.min(limit.messages, left.messages + seconds * limit.messages);
    left.bytes = Math.min(limit.bytes * BURST, left.bytes + seconds * limit.bytes);
    left.at = now;
    this.budget.set(peer, left);
    if (left.messages < 1 || left.bytes < bytes) return false;
    left.messages--;
    left.bytes -= bytes;
    return true;
  }

  receive(peer: Peer, message: ToServer): void {
    const role = this.roles.get(peer);
    if (!role) {
      if (message.t === "host") this.host(peer, message.code, message.token);
      else if (message.t === "join") this.join(peer, message);
      return;
    }
    const { room, seat } = role;
    if (seat === "tv") {
      // Another key than a seat's, such as "every", would replace a part of the array.
      if ((message.t === "to" || message.t === "kick") && !isSeat(message.seat)) return;
      if (message.t === "to") this.pass(peer, room.seats[message.seat]?.peer, { t: "down", d: message.d });
      else if (message.t === "kick") this.kick(room, message.seat);
      else if (message.t === "fill") this.fill(room);
    } else if (message.t === "up") {
      this.pass(peer, room.tv, { t: "from", seat, d: message.d });
    } else if (message.t === "leave") {
      this.free(room, seat);
    }
  }

  /** A message can be nested too deeply to write it again. That costs its sender the connection, not everybody. */
  private pass(from: Peer, to: Peer | null | undefined, message: FromServer): void {
    try {
      to?.send(message);
    } catch {
      from.close();
    }
  }

  leave(peer: Peer): void {
    const role = this.roles.get(peer);
    this.roles.delete(peer);
    this.budget.delete(peer);
    if (!role) return;
    const { room, seat } = role;
    if (seat === "tv") {
      if (room.tv !== peer) return;
      room.tv = null;
      for (const holder of room.seats) holder?.peer?.send({ t: "tv", on: false });
    } else {
      const holder = room.seats[seat];
      if (holder?.peer !== peer) return;
      holder.peer = null;
      room.vacantSince[seat] = this.now();
      room.tv?.send({ t: "seat", seat, name: holder.name, state: "off" });
    }
    if (!room.tv && room.seats.every((s) => !s?.peer)) room.emptySince = this.now();
  }

  /** Call now and then to forget rooms that nobody uses. */
  sweep(): void {
    const now = this.now();
    for (const [code, room] of this.rooms) {
      if (room.emptySince !== null && now - room.emptySince > ROOM_LIFETIME) this.rooms.delete(code);
    }
    for (const [key, entry] of this.recent) if (now - entry.since > 60_000) this.recent.delete(key);
  }

  private host(peer: Peer, code?: string, token?: string): void {
    const old = typeof code === "string" ? this.rooms.get(cleanCode(code)) : undefined;
    if (old && typeof token === "string" && token === old.token) {
      const previous = old.tv;
      old.tv = peer;
      old.address = peer.address;
      old.emptySince = null;
      this.roles.set(peer, { room: old, seat: "tv" });
      if (previous) {
        this.roles.delete(previous);
        previous.close();
      }
      peer.send({ t: "room", code: old.code, token: old.token });
      old.seats.forEach((holder, seat) => {
        if (!holder) return;
        peer.send({ t: "seat", seat, name: holder.name, state: holder.peer ? "on" : "off" });
        holder.peer?.send({ t: "tv", on: true });
      });
      return;
    }
    const full = this.rooms.size >= this.maxRooms || this.roomsOf(peer.address) >= ROOMS_PER_ADDRESS;
    if (full || this.tooMany(`room ${peer.address}`, ROOMS_PER_MINUTE)) {
      peer.send({ t: "error", error: "slow-down" });
      return;
    }
    // A TV that knows its code and token had a room here before a restart. Its players still see that code.
    const wanted = typeof code === "string" ? cleanCode(code) : "";
    const restored = wanted.length === CODE_LENGTH && !old && typeof token === "string" && /^[\w-]{22}$/.test(token);
    const room: Room = {
      code: restored ? wanted : this.freeCode(),
      token: restored ? (token as string) : newToken(),
      restored,
      tv: peer,
      address: peer.address,
      seats: Array.from({ length: MAX_PHONES }, () => null),
      vacantSince: Array.from({ length: MAX_SEATS }, () => this.now()),
      removed: new Set(),
      emptySince: null,
    };
    this.rooms.set(room.code, room);
    this.roles.set(peer, { room, seat: "tv" });
    peer.send({ t: "room", code: room.code, token: room.token });
  }

  private join(
    peer: Peer,
    { code: rawCode, name: rawName, token, seat: before }: Extract<ToServer, { t: "join" }>,
  ): void {
    const guesses = `join ${peer.address}`;
    if (this.count(guesses) >= WRONG_CODES_PER_MINUTE) {
      peer.send({ t: "error", error: "slow-down" });
      return;
    }
    const room = typeof rawCode === "string" ? this.rooms.get(cleanCode(rawCode)) : undefined;
    if (!room) {
      this.tooMany(guesses, WRONG_CODES_PER_MINUTE);
      peer.send({ t: "error", error: "no-room" });
      return;
    }
    let seat = typeof token === "string" ? room.seats.findIndex((s) => s?.token === token) : -1;
    if (seat < 0 && ((typeof token === "string" && room.removed.has(token)) || room.removed.has(peer.address))) {
      peer.send({ t: "error", error: "removed" });
      return;
    }
    // After a restart nobody is known. Phones say where they sat, so names and points stay with their owners.
    if (seat < 0 && room.restored && Number.isInteger(before) && room.seats[before as number] === null) {
      seat = before as number;
    }
    // The seats of the players come first, so whoever finds them all taken lands in the audience.
    if (seat < 0) seat = room.seats.indexOf(null);
    if (seat < 0) seat = room.seats.findIndex((s, i) => i >= MAX_SEATS && s?.peer === null);
    if (seat < 0) seat = room.seats.findIndex((s) => s?.peer === null);
    if (seat < 0) {
      peer.send({ t: "error", error: "full" });
      return;
    }
    const known = room.seats[seat];
    const holder: SeatHolder =
      known && known.token === token
        ? known
        : { token: newToken(), name: "", peer: null, arrived: this.now(), address: "" };
    const previous = holder.peer;
    holder.name = cleanText(rawName, MAX_NAME) || holder.name || `Player ${seat + 1}`;
    holder.peer = peer;
    holder.address = peer.address;
    room.seats[seat] = holder;
    room.emptySince = null;
    this.roles.set(peer, { room, seat });
    if (previous) {
      this.roles.delete(previous);
      previous.close();
    }
    peer.send({ t: "joined", seat, token: holder.token, name: holder.name });
    peer.send({ t: "tv", on: room.tv !== null });
    room.tv?.send({ t: "seat", seat, name: holder.name, state: "on" });
  }

  private kick(room: Room, seat: number): void {
    const holder = room.seats[seat];
    if (!holder) return;
    room.removed.add(holder.token);
    // Whoever plays from elsewhere could come back with a new token. Phones in the TV's own home share its address.
    if (holder.address !== room.address) room.removed.add(holder.address);
    holder.peer?.send({ t: "error", error: "removed" });
    this.free(room, seat);
  }

  /** Empties a seat for good, so that somebody else can have it. */
  private free(room: Room, seat: number): void {
    const holder = room.seats[seat];
    if (!holder) return;
    room.seats[seat] = null;
    if (holder.peer) {
      this.roles.delete(holder.peer);
      this.budget.delete(holder.peer);
      holder.peer.close();
    }
    if (!room.tv && room.seats.every((s) => !s?.peer)) room.emptySince = this.now();
    room.tv?.send({ t: "seat", seat, name: holder.name, state: "gone" });
  }

  /** Between two matches, players' seats that are free or were left long ago go to the audience. */
  private fill(room: Room): void {
    for (let seat = 0; seat < MAX_SEATS; seat++) {
      const holder = room.seats[seat];
      if (!holder || (!holder.peer && this.now() - (room.vacantSince[seat] as number) > SEAT_KEPT))
        this.promote(room, seat);
    }
  }

  /** Gives a player's seat to whoever has waited longest in the audience. */
  private promote(room: Room, seat: number): void {
    const waiting = room.seats.slice(MAX_SEATS).filter((s): s is SeatHolder => s?.peer != null);
    const [holder] = waiting.sort((a, b) => a.arrived - b.arrived);
    if (!holder?.peer) return;
    const from = room.seats.indexOf(holder);
    // Also when the server knows of nobody: after a restart the TV may still keep somebody's points here.
    room.tv?.send({ t: "seat", seat, name: room.seats[seat]?.name ?? "", state: "gone" });
    room.seats[from] = null;
    room.seats[seat] = holder;
    this.roles.set(holder.peer, { room, seat });
    holder.peer.send({ t: "joined", seat, token: holder.token, name: holder.name });
    holder.peer.send({ t: "tv", on: room.tv !== null });
    room.tv?.send({ t: "seat", seat: from, name: holder.name, state: "gone" });
    room.tv?.send({ t: "seat", seat, name: holder.name, state: "on" });
  }

  private freeCode(): string {
    for (;;) {
      const code = Array.from({ length: CODE_LENGTH }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join("");
      if (!this.rooms.has(code)) return code;
    }
  }

  private roomsOf(address: string): number {
    let count = 0;
    for (const room of this.rooms.values()) if (room.address === address) count++;
    return count;
  }

  private count(key: string): number {
    const entry = this.recent.get(key);
    return entry && this.now() - entry.since < 60_000 ? entry.count : 0;
  }

  private tooMany(key: string, limit: number): boolean {
    const count = this.count(key);
    if (count === 0) this.recent.set(key, { since: this.now(), count: 1 });
    else (this.recent.get(key) as { count: number }).count++;
    return count >= limit;
  }
}
