#!/usr/bin/env node
// Fills a server with rooms that play, and measures how long it holds messages.
// Usage: node tools/load.ts [--rooms 50] [--seconds 15] [--url ws://localhost:5173/ws]
// Start the server with TRUST_PROXY=1, because every room must seem to come from its own home.
import { parseArgs } from "node:util";
import { WebSocket } from "ws";
import type { FromServer, ToServer } from "../packages/kit/src/index.ts";

const { values } = parseArgs({
  options: {
    rooms: { type: "string", default: "50" },
    seconds: { type: "string", default: "15" },
    url: { type: "string", default: "ws://localhost:5173/ws" },
  },
});
const rooms = Number(values.rooms);
const PHONES = 8;
const delays: number[] = [];
let sent = 0;
const sockets: WebSocket[] = [];

const say = (ws: WebSocket, message: ToServer) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(message));
const connect = (room: number) =>
  new Promise<WebSocket>((done, fail) => {
    const headers = { "x-forwarded-for": `10.1.${room >> 8}.${room & 255}` };
    const ws = new WebSocket(values.url, { headers, perMessageDeflate: false });
    sockets.push(ws);
    ws.on("open", () => done(ws)).on("error", fail);
  });
const next = <T extends FromServer["t"]>(ws: WebSocket, t: T) =>
  new Promise<Extract<FromServer, { t: T }>>((done, fail) => {
    ws.on("message", (data) => {
      const message = JSON.parse(String(data)) as FromServer;
      if (message.t === t) done(message as Extract<FromServer, { t: T }>);
      else if (message.t === "error")
        fail(new Error(`The server refused: ${message.error}. Did you set TRUST_PROXY=1?`));
    });
  });

const phones: WebSocket[] = [];
for (let room = 0; room < rooms; room++) {
  const tv = await connect(room);
  const opened = next(tv, "room");
  say(tv, { t: "host" });
  const { code } = await opened;
  tv.on("message", (data) => {
    const message = JSON.parse(String(data)) as FromServer;
    if (message.t === "from") delays.push(performance.now() - (message.d as { v: number[] }).v[5]!);
  });
  await Promise.all(
    Array.from({ length: PHONES }, async (_, i) => {
      const phone = await connect(room);
      const joined = next(phone, "joined");
      say(phone, { t: "join", code, name: `P${i}` });
      await joined;
      phones.push(phone);
    }),
  );
}
console.log(`${rooms} rooms with ${PHONES} phones are open. Playing for ${values.seconds} s.`);

// Every phone moves its thumb all the time, 60 times a second. Real matches send less.
const GROUPS = 16;
let group = 0;
const clock = setInterval(
  () => {
    for (let i = group; i < phones.length; i += GROUPS) {
      say(phones[i]!, { t: "up", d: { k: "i", v: [0.5, 0, 1, 3, 0, performance.now()] } });
      sent++;
    }
    group = (group + 1) % GROUPS;
  },
  1000 / 60 / GROUPS,
);
await new Promise((done) => setTimeout(done, Number(values.seconds) * 1000));
clearInterval(clock);
await new Promise((done) => setTimeout(done, 500));
delays.sort((a, b) => a - b);
const at = (p: number) => (delays[Math.floor((delays.length - 1) * p)] ?? Number.NaN).toFixed(1);
console.log(`Sent ${sent} (${Math.round(sent / Number(values.seconds))} a second), arrived ${delays.length}.`);
console.log(`Delay in ms: median ${at(0.5)}, 95% ${at(0.95)}, 99% ${at(0.99)}, worst ${at(1)}.`);
for (const ws of sockets) ws.terminate();
