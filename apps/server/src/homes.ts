import { randomInt } from "node:crypto";
import { createSocket } from "node:dgram";
import { type IncomingMessage, request as plainRequest } from "node:http";
import { request as secureRequest } from "node:https";
import { isIPv4 } from "node:net";
import { homeHost } from "./address.ts";

/** A home server says that it is there this often. */
export const TELL_EVERY = 60_000;
/** Two lost messages in a row do not hide a home server. */
const REMEMBERED = 2.5 * TELL_EVERY;
const PER_VISITOR = 8;
const MAX_VISITORS = 10_000;
/** Enough for two of the longest addresses, "255.255.255.255:65535", and a space. */
const LONGEST = 43;

export interface Home {
  /** Host and port in the home network. */
  at: string;
  /** What the server there answers to a check, see `answerChecks`. */
  proof: string;
}

/**
 * Which home servers run behind which internet address, on the public server. In memory only.
 *
 * Neighbours can share one internet address, so an entry is only a place to look at. The page goes there when the
 * server answers it with the right proof, which nothing outside of its home network can bring about.
 */
export class Homes {
  private readonly told = new Map<string, Map<string, number>>();
  private readonly now: () => number;

  constructor(now: () => number = Date.now) {
    this.now = now;
  }

  get size(): number {
    return this.told.size;
  }

  /** A server behind this internet address says where it is at home, and its proof: "192.168.1.20:5173 1.2.3.4:5". */
  tell(visitor: string, home: string): boolean {
    const [at, proof = "", ...rest] = home.split(" ");
    if (rest.length > 0 || homeHost(at) !== at || !isProof(proof)) return false;
    this.forget(visitor);
    const homes = this.told.get(visitor) ?? new Map<string, number>();
    if (!homes.has(home) && homes.size >= PER_VISITOR) return false;
    if (homes.size === 0 && this.told.size >= MAX_VISITORS) return false;
    homes.set(home, this.now() + REMEMBERED);
    this.told.set(visitor, homes);
    return true;
  }

  /** The servers that may be in the home of this visitor. */
  of(visitor: string): Home[] {
    this.forget(visitor);
    return [...(this.told.get(visitor)?.keys() ?? [])].map((home) => {
      const [at, proof] = home.split(" ") as [string, string];
      return { at, proof };
    });
  }

  /** Call now and then to forget servers that have stopped. */
  sweep(): void {
    for (const visitor of this.told.keys()) this.forget(visitor);
  }

  private forget(visitor: string): void {
    const homes = this.told.get(visitor);
    if (!homes) return;
    for (const [home, until] of homes) if (until <= this.now()) homes.delete(home);
    if (homes.size === 0) this.told.delete(visitor);
  }
}

function isProof(text: string): boolean {
  const [address = "", port = "", ...rest] = text.split(":");
  return rest.length === 0 && isIPv4(address) && /^[1-9]\d{0,4}$/.test(port) && Number(port) <= 65535;
}

/** A random number that looks like an internet address, because that is what the check can carry. */
export function newProof(): string {
  return `${randomInt(128, 169)}.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}:${randomInt(1024, 65536)}`;
}

/**
 * Lets the public page find out whether its visitor can reach this server. Browsers keep a page with HTTPS from
 * asking an address at home, except for one question: WebRTC may ask any STUN server "what is my address?"
 * (RFC 8489). This is such a server, on the same port as the pages but over UDP. It always answers with the proof.
 */
export function answerChecks(port: number, proof: string) {
  const socket = createSocket("udp4");
  socket.on("message", (question, from) => {
    const answer = answerTo(question, proof);
    if (answer) socket.send(answer, from.port, from.address);
  });
  // Without it, visitors stay on the public server. The games here do not need it.
  socket.on("error", (error) => console.warn(`TVs cannot switch to this server by themselves: ${error.message}`));
  socket.bind(port);
  return socket;
}

const COOKIE = 0x2112a442;

export function answerTo(question: Buffer, proof: string): Buffer | null {
  if (question.length < 20 || question.readUInt16BE(0) !== 0x0001 || question.readUInt32BE(4) !== COOKIE) return null;
  const [address = "", port] = proof.split(":");
  const answer = Buffer.alloc(32);
  answer.writeUInt16BE(0x0101, 0); // Success
  answer.writeUInt16BE(12, 2); // Bytes after the header
  question.copy(answer, 4, 4, 20); // Cookie and number of the question
  answer.writeUInt16BE(0x0020, 20); // "Your address is", hidden behind the cookie
  answer.writeUInt16BE(8, 22);
  answer.writeUInt16BE(1, 24); // IPv4
  answer.writeUInt16BE(Number(port) ^ (COOKIE >>> 16), 26);
  Buffer.from(address.split(".").map(Number)).copy(answer, 28);
  answer.writeUInt32BE((answer.readUInt32BE(28) ^ COOKIE) >>> 0, 28);
  return answer;
}

/** Reads what a home server tells. Null for anything longer than that. */
export async function readHome(req: IncomingMessage): Promise<string | null> {
  let text = "";
  try {
    for await (const chunk of req) {
      text += chunk;
      if (text.length > LONGEST) return null;
    }
  } catch {
    return null;
  }
  return text;
}

/**
 * Tells the public server where this one is. It goes out over IPv4 and over IPv6, because the public server
 * compares internet addresses, and a TV may use either. Nothing depends on it, so failures are silent.
 */
export function tellPublicServer(publicServer: URL, home: string): void {
  const request = publicServer.protocol === "https:" ? secureRequest : plainRequest;
  for (const family of [4, 6]) {
    const req = request(new URL("/home", publicServer), { method: "POST", family, timeout: 10_000 });
    req.on("response", (res) => res.resume());
    req.on("timeout", () => req.destroy());
    req.on("error", () => {});
    req.end(home);
  }
}
