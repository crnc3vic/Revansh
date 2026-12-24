import { expect, it } from "vitest";
import { type Beats, beatAt, beatSteps, RATE } from "./beats.ts";

/** A thump on every beat, with quieter ticks in between. */
function song(bpm: number, seconds: number, first = 0.3): Float32Array {
  const out = new Float32Array(seconds * RATE);
  const hit = (at: number, freq: number, gain: number) => {
    const start = Math.round(at * RATE);
    for (let i = 0; i < RATE * 0.12 && start + i < out.length; i++)
      out[start + i]! += gain * Math.exp(-i / (RATE * 0.03)) * Math.sin((2 * Math.PI * freq * i) / RATE);
  };
  for (let t = first; t < seconds; t += 60 / bpm) {
    hit(t, 70, 0.8);
    hit(t + 30 / bpm, 3000, 0.15);
  }
  return out;
}

const find = (samples: Float32Array): Beats | null => {
  const steps = beatSteps(samples);
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
  }
};

/** Seconds between a beat and the nearest thump. */
const miss = (time: number, bpm: number, first = 0.3) => {
  const beat = 60 / bpm;
  const off = (((time - first) % beat) + beat) % beat;
  return Math.min(off, beat - off);
};

it.each([84, 100, 123.4])("finds the beats at %d a minute", (bpm) => {
  const beats = find(song(bpm, 40)) as Beats;
  expect(beats.times.length).toBeGreaterThan((40 * bpm) / 60 - 4);
  for (const time of beats.times.slice(2, -2)) expect(miss(time, bpm)).toBeLessThan(0.03);
});

it("counts every second beat of fast music, so that nothing pulses three times a second", () => {
  const { times } = find(song(172, 40)) as Beats;
  const gap = ((times.at(-1) as number) - (times[0] as number)) / (times.length - 1);
  expect(gap).toBeCloseTo(120 / 172, 1);
});

it("starts on a strong beat", () => {
  const beat = 0.6;
  const samples = song(100, 40);
  // Every second thump, from the second one on, is much quieter.
  for (let i = 0; i < samples.length; i++) if (Math.floor((i / RATE - 0.25) / beat) % 2 === 0) samples[i]! *= 0.3;
  const { times } = find(samples) as Beats;
  expect(Math.round(((times[0] as number) - 0.3) / beat) % 2).toBe(1);
});

it("knows loud parts from quiet ones", () => {
  const samples = song(100, 40).map((v, i) => (i < 20 * RATE ? v * 0.2 : v));
  const { times, loud } = find(samples) as Beats;
  const at = (seconds: number) => loud[times.findIndex((t) => t > seconds)] as number;
  expect(at(10)).toBeLessThan(0.4);
  expect(at(30)).toBeGreaterThan(0.7);
});

it("gives up on silence", () => expect(find(new Float32Array(20 * RATE))).toBeNull());

it("counts beats between, before and after the known ones", () => {
  const times = [1, 2, 4, 5];
  expect(beatAt(times, 1)).toBe(0);
  expect(beatAt(times, 3)).toBe(1.5);
  expect(beatAt(times, 5)).toBe(3);
  expect(beatAt(times, 1 - 4 / 3)).toBeCloseTo(-1);
  expect(beatAt(times, 5 + 4 / 3)).toBeCloseTo(4);
  expect(beatAt([], 3)).toBe(0);
});
