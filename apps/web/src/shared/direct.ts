/**
 * A direct connection between one phone and the TV. It is a shortcut and never a requirement: when a
 * network keeps devices apart, everything still travels through the server.
 *
 * No outside server helps to connect them, so it works on one home network only.
 */
export class Direct {
  private readonly pc = new RTCPeerConnection();
  private channel: RTCDataChannel | null = null;
  private readonly onMessage: (message: unknown) => void;

  private constructor(onMessage: (message: unknown) => void) {
    this.onMessage = onMessage;
  }

  /** The phone's side. `signal` carries the offer to the TV. The answer comes back to `accept`. */
  static async offer(signal: (sdp: string) => void, onMessage: (message: unknown) => void): Promise<Direct | null> {
    if (!("RTCPeerConnection" in globalThis)) return null;
    const direct = new Direct(onMessage);
    try {
      // Late inputs are useless, so nothing is sent twice and nothing waits for a lost message.
      direct.use(direct.pc.createDataChannel("input", { ordered: false, maxRetransmits: 0 }));
      await direct.pc.setLocalDescription(await direct.pc.createOffer());
      signal(await direct.describe());
      return direct;
    } catch {
      direct.close();
      return null;
    }
  }

  /** The TV's side. */
  static async answer(
    offer: string,
    signal: (sdp: string) => void,
    onMessage: (message: unknown) => void,
  ): Promise<Direct | null> {
    if (!("RTCPeerConnection" in globalThis)) return null;
    const direct = new Direct(onMessage);
    try {
      direct.pc.ondatachannel = (event) => direct.use(event.channel);
      await direct.pc.setRemoteDescription({ type: "offer", sdp: offer });
      await direct.pc.setLocalDescription(await direct.pc.createAnswer());
      signal(await direct.describe());
      return direct;
    } catch {
      direct.close();
      return null;
    }
  }

  async accept(answer: string): Promise<void> {
    try {
      await this.pc.setRemoteDescription({ type: "answer", sdp: answer });
    } catch {
      this.close();
    }
  }

  get open(): boolean {
    return this.channel?.readyState === "open" && this.pc.connectionState === "connected";
  }

  send(message: unknown): void {
    // A full queue means that the path is stuck. The server's path carries the state meanwhile.
    if (this.open && (this.channel as RTCDataChannel).bufferedAmount < 2000) {
      (this.channel as RTCDataChannel).send(JSON.stringify(message));
    }
  }

  close(): void {
    this.pc.close();
  }

  private use(channel: RTCDataChannel): void {
    this.channel = channel;
    channel.onmessage = (event) => {
      if (typeof event.data !== "string" || event.data.length > 1000) return;
      try {
        this.onMessage(JSON.parse(event.data));
      } catch {
        // Not ours.
      }
    };
  }

  /** Waits until this side knows its own addresses, at most a second. */
  private async describe(): Promise<string> {
    if (this.pc.iceGatheringState !== "complete") {
      await new Promise<void>((done) => {
        setTimeout(done, 1000);
        this.pc.addEventListener("icegatheringstatechange", () => {
          if (this.pc.iceGatheringState === "complete") done();
        });
      });
    }
    return this.pc.localDescription?.sdp ?? "";
  }
}
