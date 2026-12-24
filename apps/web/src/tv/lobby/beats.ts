/** Finds the beats of a recording, so that the lobby can move with whatever file the server has. */

/** One entry per beat. The first one is strong, and then every second one. */
export interface Beats {
  /** Seconds from the start. */
  times: number[];
  /** 0 to 1, against the loudest part of the recording. */
  loud: number[];
}

/** Samples per second that `findBeats` is made for. More would only take longer. */
export const RATE = 11025;
const HOP = 128;
const FRAMES = RATE / HOP;
/**
 * Beats per minute. Faster music counts every second beat, because figures that jump more often look nervous, and
 * nothing in the lobby may flash three times a second.
 */
const SLOWEST = 70;
const FASTEST = 140;
/** How strictly the beats keep their distance. */
const TIGHT = 400;

const mean = (list: ArrayLike<number>) => {
  let sum = 0;
  for (let i = 0; i < list.length; i++) sum += list[i] as number;
  return sum / Math.max(1, list.length);
};

/** Takes a moment, so it stops after every part of the work. Null when nothing in the sound repeats. */
export function* beatSteps(samples: Float32Array): Generator<void, Beats | null, void> {
  const count = Math.floor(samples.length / HOP);
  const level = new Float32Array(count);
  const thump = new Float32Array(count);
  /** How much louder each frame is than the one before, in the bass and in the rest. */
  const onset = new Float32Array(count);
  const smooth = 1 - Math.exp((-2 * Math.PI * 150) / RATE);
  let low = 0;
  let lower = 0;
  let bassBefore = 0;
  let restBefore = 0;
  for (let f = 0; f < count; f++) {
    let all = 0;
    let bass = 0;
    let rest = 0;
    for (let i = f * HOP; i < (f + 1) * HOP; i++) {
      const s = samples[i] as number;
      low += smooth * (s - low);
      lower += smooth * (low - lower);
      all += s * s;
      bass += lower * lower;
      rest += (s - low) * (s - low);
    }
    const bassNow = Math.log(1e-3 + Math.sqrt(bass / HOP));
    const restNow = Math.log(1e-3 + Math.sqrt(rest / HOP));
    thump[f] = bass;
    level[f] = Math.sqrt(all / HOP);
    if (f > 0) onset[f] = Math.max(0, bassNow - bassBefore) + 0.7 * Math.max(0, restNow - restBefore);
    bassBefore = bassNow;
    restBefore = restNow;
    if (f % 500 === 0) yield;
  }
  const middle = mean(onset);
  let spread = 0;
  for (const v of onset) spread += (v - middle) ** 2;
  spread = Math.sqrt(spread / Math.max(1, count));
  if (count < FRAMES * 4 || spread < 1e-3) return null;
  for (let f = 0; f < count; f++) onset[f] = ((onset[f] as number) - middle) / spread;

  let period = 0;
  let best = 0;
  for (let bpm = SLOWEST; bpm < FASTEST; bpm += 0.25) {
    const gap = (60 / bpm) * FRAMES;
    let score = 0;
    for (const times of [1, 2, 4]) {
      const whole = Math.floor(gap * times);
      const part = gap * times - whole;
      for (let f = 0; f + whole + 1 < count; f++)
        score +=
          (onset[f] as number) * ((onset[f + whole] as number) * (1 - part) + (onset[f + whole + 1] as number) * part);
    }
    if (score > best) {
      best = score;
      period = gap;
    }
    if (bpm % 4 === 0) yield;
  }
  if (period === 0) return null;

  // The best chain of beats that ends in each frame. A chain may drift with the music.
  const total = new Float32Array(count);
  const from = new Int32Array(count).fill(-1);
  for (let f = 0; f < count; f++) {
    let top = 0;
    for (let b = Math.max(0, Math.round(f - period * 2)); b <= f - period / 2; b++) {
      const score = (total[b] as number) - TIGHT * Math.log((f - b) / period) ** 2;
      if (score > top) {
        top = score;
        from[f] = b;
      }
    }
    total[f] = (onset[f] as number) + top;
    if (f % 500 === 0) yield;
  }
  let at = count - 1;
  for (let f = Math.max(0, Math.floor(count - period)); f < count; f++)
    if ((total[f] as number) > (total[at] as number)) at = f;
  const frames: number[] = [];
  for (; at >= 0; at = from[at] as number) frames.push(at);
  frames.reverse();
  // Whoever dances puts the weight on the beats with more bass.
  const weight = [0, 0];
  frames.forEach((f, i) => {
    weight[i % 2]! += mean(thump.subarray(f, f + 8));
  });
  if (weight[1]! > weight[0]!) frames.shift();

  // The last beat has too little sound after it for a fair measure.
  const loud = frames.map((f) => mean(level.subarray(Math.min(f, Math.floor(count - period)), Math.round(f + period))));
  const loudest = Math.max(...loud, 1e-6);
  return { times: frames.map((f) => round(f / FRAMES)), loud: loud.map((v) => round(v / loudest)) };
}

const round = (v: number) => Math.round(v * 1000) / 1000;

/** How many beats have passed at this moment, with the part of the next one. Goes on evenly before and after them. */
export function beatAt(times: readonly number[], seconds: number): number {
  const last = times.length - 1;
  if (last < 1) return 0;
  const start = times[0] as number;
  const end = times[last] as number;
  const even = (end - start) / last;
  if (seconds < start) return (seconds - start) / even;
  if (seconds >= end) return last + (seconds - end) / even;
  let low = 0;
  let high = last;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if ((times[mid] as number) <= seconds) low = mid;
    else high = mid;
  }
  return low + (seconds - (times[low] as number)) / ((times[high] as number) - (times[low] as number));
}

/** The beats of one file are kept in this browser, and nowhere else. */
const STORE = "gamerr:beats";

/** Works out the beats of the file at `url`, a little in every picture. Null without a file, or without beats. */
export async function loadBeats(url: string): Promise<Beats | null> {
  const answer = await fetch(url);
  if (answer.status !== 200) return null;
  const file = await answer.arrayBuffer();
  const id = fingerprint(new Uint8Array(file));
  const kept = JSON.parse(localStorage.getItem(STORE) ?? "null") as { id: string; beats: Beats | null } | null;
  if (kept?.id === id) return kept.beats;
  // This context never plays. It only makes the browser decode to few samples, which saves a TV's memory.
  const sound = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(file);
  const steps = beatSteps(sound.getChannelData(0));
  let beats: Beats | null = null;
  for (;;) {
    const { done, value } = steps.next();
    if (done) {
      beats = value;
      break;
    }
    await new Promise((next) => setTimeout(next, 0));
  }
  localStorage.setItem(STORE, JSON.stringify({ id, beats }));
  return beats;
}

/** Not for secrets: it only tells one file from another. */
function fingerprint(bytes: Uint8Array): string {
  let hash = 2166136261;
  for (let i = 0; i < bytes.length; i += 97) hash = Math.imul(hash ^ (bytes[i] as number), 16777619);
  return `${bytes.length}-${hash >>> 0}`;
}
