import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { Readable } from "node:stream";
import { beforeEach, describe, expect, it, test } from "vitest";
import { answerTo, Homes, newProof, readHome, TELL_EVERY, tellPublicServer } from "./homes.ts";

const PROOF = "151.7.8.9:40123";
const HOME = `192.168.1.20:5173 ${PROOF}`;
const FOUND = [{ at: "192.168.1.20:5173", proof: PROOF }];
let now = 0;
let homes: Homes;

beforeEach(() => {
  now = 1000;
  homes = new Homes(() => now);
});

describe("home servers on the public server", () => {
  it("are offered to the same internet address only", () => {
    expect(homes.tell("2.2.2.2", HOME)).toBe(true);
    expect(homes.of("2.2.2.2")).toEqual(FOUND);
    expect(homes.of("3.3.3.3")).toEqual([]);
  });

  it("are all named when neighbours share the address, for the page to check", () => {
    homes.tell("2.2.2.2", HOME);
    homes.tell("2.2.2.2", `192.168.1.30:5173 ${PROOF}`);
    expect(homes.of("2.2.2.2").map(({ at }) => at)).toEqual(["192.168.1.20:5173", "192.168.1.30:5173"]);
  });

  it("stay while they keep telling, and are forgotten soon after they stop", () => {
    homes.tell("2.2.2.2", HOME);
    now += 2 * TELL_EVERY;
    expect(homes.of("2.2.2.2")).toEqual(FOUND);
    homes.tell("2.2.2.2", HOME);
    now += 2 * TELL_EVERY;
    expect(homes.of("2.2.2.2")).toEqual(FOUND);
    now += TELL_EVERY;
    expect(homes.of("2.2.2.2")).toEqual([]);
    homes.tell("4.4.4.4", HOME);
    now += 3 * TELL_EVERY;
    homes.sweep();
    expect(homes.size).toBe(0);
  });

  it("must be inside a home network and have a proof", () => {
    const places = ["8.8.8.8:80", "example.com:80", "192.168.1.20", "192.168.1.20:5173/x", ""];
    const broken = ["192.168.1.20:5173", `${HOME} x`, "192.168.1.20:5173 x", "192.168.1.20:5173 1.2.3.4:0"];
    for (const home of [...places.map((at) => `${at} ${PROOF}`), ...broken])
      expect(homes.tell("2.2.2.2", home), home).toBe(false);
    expect(homes.size).toBe(0);
  });

  it("are limited for each internet address and in all", () => {
    for (let i = 1; i <= 10; i++) expect(homes.tell("2.2.2.2", `10.0.0.${i}:5173 ${PROOF}`)).toBe(i <= 8);
    for (let i = 0; i < 10_050; i++) homes.tell(`visitor ${i}`, HOME);
    expect(homes.size).toBe(10_000);
    // Whoever is known already stays known.
    expect(homes.tell("visitor 1", HOME)).toBe(true);
  });
});

test("stops reading what is longer than an address", async () => {
  const from = (...parts: string[]) => readHome(Readable.from(parts) as unknown as IncomingMessage);
  expect(await from(HOME.slice(0, 9), HOME.slice(9))).toBe(HOME);
  expect(await from("1".repeat(44))).toBeNull();
});

test("a home server tells its address, and nothing else", async () => {
  const seen: unknown[] = [];
  const server = createServer(async (req, res) => {
    seen.push([req.method, req.url, Object.keys(req.headers).sort().join(), await readHome(req)]);
    res.end();
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  // Only IPv4 reaches this server. The attempt over IPv6 fails without a sound.
  tellPublicServer(new URL(`http://localhost:${(server.address() as AddressInfo).port}/any`), HOME);
  await expect.poll(() => seen).toEqual([["POST", "/home", "connection,content-length,host", HOME]]);
  server.close();
});

describe("the check whether a visitor can reach this server", () => {
  const question = Buffer.from("000100002112a442b7e7a701bc34d686fa87dfae", "hex");

  it("is answered as in the example of the standard", () => {
    // RFC 5769, 2.2: the question's number, and the answer for 192.0.2.1:32853.
    const answer = answerTo(question, "192.0.2.1:32853")?.toString("hex");
    expect(answer).toBe("0101000c2112a442b7e7a701bc34d686fa87dfae002000080001a147e112a643");
  });

  it("is not answered when it is something else", () => {
    expect(answerTo(Buffer.from("hello"), PROOF)).toBeNull();
    expect(answerTo(Buffer.alloc(200), PROOF)).toBeNull();
  });

  it("has a proof that the public server accepts", () => {
    for (let i = 0; i < 200; i++) expect(homes.tell(`visitor ${i}`, `192.168.1.20:5173 ${newProof()}`)).toBe(true);
  });
});
