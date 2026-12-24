import type { DownMessage, PadSample, UpMessage } from "@gamerr/kit";
import { Direct } from "../shared/direct.ts";
import type { Socket } from "../shared/socket.ts";

const RELAY_EVERY_MS = 100;
const PING_EVERY_MS = 2000;

/** How this phone reaches the TV: always through the server, and straight as well when the network allows it. */
export class Link {
  socket: Socket | null = null;
  private direct: Direct | null = null;
  private attempt = 0;
  private lastRelay = 0;
  private relayDelay: number | null = null;
  private directDelay: number | null = null;

  constructor() {
    setInterval(() => this.ping(), PING_EVERY_MS);
  }

  send(message: UpMessage): void {
    this.socket?.send({ t: "up", d: message });
  }

  /**
   * Sends the state of the pad. Both paths may carry the same sample, and the TV keeps the newest.
   * Returns false when the sample did not leave, so that the next one should follow at once.
   */
  pad(v: PadSample, urgent: boolean): boolean {
    const direct = this.direct?.open === true;
    if (direct) this.direct?.send({ k: "i", v });
    const now = performance.now();
    if (direct && !urgent && now - this.lastRelay < RELAY_EVERY_MS) return true;
    // When the network is behind, wait and send only the newest state.
    if (!urgent && (this.socket?.waiting ?? 0) > 2000) return direct;
    this.lastRelay = now;
    this.send({ k: "i", v });
    return true;
  }

  /** Call when the TV is there, also when it is there again. */
  async connect(): Promise<void> {
    this.disconnect();
    const attempt = this.attempt;
    const made = await Direct.offer(
      (sdp) => attempt === this.attempt && this.send({ k: "r", sdp }),
      (message) => {
        const t = (message as DownMessage & { t?: unknown }).t;
        if (typeof t === "number") this.directDelay = smooth(this.directDelay, performance.now() - t);
      },
    );
    if (attempt === this.attempt) this.direct = made;
    else made?.close();
  }

  disconnect(): void {
    this.attempt++;
    this.direct?.close();
    this.direct = null;
    this.directDelay = this.relayDelay = null;
  }

  answer(sdp: string): void {
    void this.direct?.accept(sdp);
  }

  pong(t: number): void {
    this.relayDelay = smooth(this.relayDelay, performance.now() - t);
  }

  private ping(): void {
    if (document.hidden || !this.socket) return;
    const direct = this.direct?.open === true;
    const delay = (direct ? this.directDelay : null) ?? this.relayDelay;
    const t = performance.now();
    this.send({ k: "p", t, ...(delay === null ? {} : { delay: Math.round(delay) }), direct });
    if (direct) this.direct?.send({ k: "p", t, direct });
  }
}

/** One slow answer says little, so the value moves a third of the way. */
const smooth = (old: number | null, value: number) => (old === null ? value : old + (value - old) / 3);
