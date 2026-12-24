import { describe, expect, it } from "vitest";
import { InputBuffer } from "./input-buffer.ts";
import { cleanCode, cleanText, type PadSample, readUp } from "./protocol.ts";
import { createRng, rand } from "./random.ts";

describe("readUp", () => {
  it("accepts and clamps a pad sample", () => {
    expect(readUp({ k: "i", v: [5, -0.5, 7, 1, 0, 9] })).toEqual({ k: "i", v: [1, -0.5, 3, 1, 0, 9] });
  });

  it("accepts an empty draft, because the player may delete everything", () => {
    const a = { type: "text", id: "t", value: "", draft: true };
    expect(readUp({ k: "a", a })).toEqual({ k: "a", a });
  });

  it("accepts a jump in the lobby", () => {
    expect(readUp({ k: "m", m: { do: "hop" } })).toEqual({ k: "m", m: { do: "hop" } });
  });

  it("rounds and clamps a slide", () => {
    const slide = (value: number) => readUp({ k: "a", a: { type: "slide", id: "s", value } });
    expect(slide(49.6)).toEqual({ k: "a", a: { type: "slide", id: "s", value: 50 } });
    expect(slide(1e9)).toEqual({ k: "a", a: { type: "slide", id: "s", value: 100 } });
  });

  it.each([
    null,
    "text",
    {},
    { k: "i", v: [1, 2] },
    { k: "i", v: [Number.NaN, 0, 0, 0, 0, 0] },
    { k: "i", v: ["1", 0, 0, 0, 0, 0] },
    { k: "i", v: [0, 0, 0, -1, 0, 0] },
    { k: "a", a: { type: "choice", id: "q", value: 1e9 } },
    { k: "a", a: { type: "choice", value: 1 } },
    { k: "a", a: { type: "stroke", id: "d", points: [0.1] } },
    { k: "a", a: { type: "stroke", id: "d", points: [0.1, 0.1], color: 8 } },
    { k: "a", a: { type: "stroke", id: "d", points: [0.1, 0.1], color: "red" } },
    { k: "a", a: { type: "stroke", id: "d", points: Array(1000).fill(0) } },
    { k: "a", a: { type: "text", id: "t", value: "   " } },
    { k: "a", a: { type: "card", id: "deal", card: 5 } },
    { k: "a", a: { type: "slide", id: "s", value: "50" } },
    { k: "a", a: { type: "slide", id: "s", value: Number.NaN } },
    { k: "m", m: { do: "explode" } },
    { k: "m", m: { do: "kick", seat: 99 } },
    { k: "m", m: { do: "rate", game: "bowling", value: 6, phone: "p12345678" } },
    { k: "m", m: { do: "rate", game: "bowling", value: 5, phone: "__proto__" } },
    { k: "p", t: "now" },
    { k: "r", sdp: 5 },
    { k: "r", sdp: "x".repeat(9000) },
  ])("rejects %j", (raw) => expect(readUp(raw)).toBeNull());
});

describe("text from people", () => {
  it("keeps letters of every language and emoji", () => expect(cleanText("Čđ 🦊", 12)).toBe("Čđ 🦊"));
  it("removes control and direction characters", () => expect(cleanText("a\u202eb\u0000c\n d", 12)).toBe("a b c d"));
  it.each(["\u3164", "\u2800\u00ad", " \u200d ", "\ufe0f"])("treats text that nobody can see as empty", (text) =>
    expect(cleanText(text, 12)).toBe(""),
  );
  it("keeps emoji that are joined from parts", () => expect(cleanText("👨‍👩‍👧", 12)).toBe("👨‍👩‍👧"));
  it("counts an emoji as one character", () => expect(cleanText("🦊🦊🦊", 2)).toBe("🦊🦊"));
  it("reads codes as people type them", () => expect(cleanCode(" bc-df x")).toBe("BCDF"));
});

describe("InputBuffer", () => {
  it("gets every press through a network that loses, repeats and shuffles messages", () => {
    const rng = createRng(7);
    for (let round = 0; round < 50; round++) {
      const buffer = new InputBuffer();
      const underway: { at: number; v: PadSample }[] = [{ at: 0, v: [0, 0, 0, 0, 0, 0] }];
      let presses = 0;
      let taken = 0;
      let seq = 1;
      for (let time = 0; time < 1200; time++) {
        const playing = time < 1000;
        const tap = playing && time % 30 === 0;
        if (tap) presses++;
        if (tap || time % 6 === 0) {
          const v: PadSample = [playing ? 1 : 0, 0, 0, presses, 0, seq++];
          // The direct path loses a third. The server's path is slower and loses nothing.
          if (rand(rng) > 0.33) underway.push({ at: time + rand(rng) * 8, v });
          underway.push({ at: time + 5 + rand(rng) * 15, v });
        }
        for (let i = underway.length - 1; i >= 0; i--) {
          const message = underway[i] as (typeof underway)[number];
          if (message.at > time) continue;
          underway.splice(i, 1);
          buffer.sample(message.v);
        }
        if (buffer.take().pressedA) taken++;
      }
      expect(taken).toBe(presses);
      expect(buffer.take().x).toBe(0);
    }
  });

  it("keeps a tap that began and ended between two samples", () => {
    const buffer = new InputBuffer();
    buffer.sample([0, 0, 0, 4, 0, 1]);
    buffer.sample([0, 0, 0, 5, 0, 2]);
    expect(buffer.take()).toMatchObject({ pressedA: true, a: true });
    expect(buffer.take()).toMatchObject({ pressedA: false, a: false });
  });

  it("does not take old presses for new ones when a phone connects", () => {
    const buffer = new InputBuffer();
    buffer.sample([0, 0, 0, 40, 0, 1]);
    expect(buffer.take().pressedA).toBe(false);
  });

  it("ignores samples that arrive late", () => {
    const buffer = new InputBuffer();
    buffer.sample([1, 0, 0, 0, 0, 5]);
    buffer.sample([-1, 0, 0, 0, 0, 4]);
    expect(buffer.take().x).toBe(1);
  });

  it("lets go of everything on release", () => {
    const buffer = new InputBuffer();
    buffer.sample([1, 1, 3, 0, 0, 5]);
    buffer.release();
    expect(buffer.take()).toMatchObject({ x: 0, y: 0, a: false, b: false });
  });
});
