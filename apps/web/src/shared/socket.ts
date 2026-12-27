import type { FromServer, ToServer } from "@gamerr/kit";

/** The build that the server had when this page first connected, so the one this page belongs to. */
let ownVersion = "";

/** A WebSocket that reconnects by itself. `hello` runs on every new connection. */
export class Socket {
  /** The server has been updated since this page was loaded. */
  outdated = false;
  private ws: WebSocket | null = null;
  private tries = 0;
  private closed = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private readonly hello: () => ToServer | null;
  private readonly onMessage: (message: FromServer) => void;
  private readonly onState: (connected: boolean) => void;

  constructor(
    hello: () => ToServer | null,
    onMessage: (message: FromServer) => void,
    onState: (connected: boolean) => void,
  ) {
    this.hello = hello;
    this.onMessage = onMessage;
    this.onState = onState;
    this.open();
    // iPhones cut the connection when they lock. Come back the moment the page is visible again.
    const wake = () => document.visibilityState === "visible" && this.wake();
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("pageshow", wake);
    window.addEventListener("online", wake);
  }

  send(message: ToServer): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(message));
  }

  get connected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  /** The build that this page belongs to. */
  get build(): string {
    return ownVersion;
  }

  /** Bytes that are waiting. Above zero for long means that the network cannot keep up. */
  get waiting(): number {
    return this.ws?.bufferedAmount ?? 0;
  }

  close(): void {
    this.closed = true;
    clearTimeout(this.timer);
    this.ws?.close();
  }

  /** Says hello again on a fresh connection. */
  reopen(): void {
    if (this.closed) return;
    clearTimeout(this.timer);
    const old = this.ws;
    this.open();
    old?.close();
  }

  private wake(): void {
    if (this.closed || this.ws?.readyState === WebSocket.OPEN || this.ws?.readyState === WebSocket.CONNECTING) return;
    clearTimeout(this.timer);
    this.tries = 0;
    this.open();
  }

  private open(): void {
    const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`);
    this.ws = ws;
    ws.onopen = () => {
      this.tries = 0;
      this.onState(true);
      const hello = this.hello();
      if (hello) this.send(hello);
    };
    ws.onmessage = (event) => {
      const message = JSON.parse(event.data as string) as FromServer;
      if (message.t !== "version") return this.onMessage(message);
      ownVersion ||= message.version;
      this.outdated = message.version !== ownVersion;
    };
    ws.onclose = () => {
      if (this.ws !== ws || this.closed) return;
      this.onState(false);
      this.timer = setTimeout(() => this.open(), Math.min(4000, 250 * 2 ** this.tries++));
    };
  }
}
