import { clamp, type GameEvent } from "@gamerr/kit";
import type { Audio } from "@gamerr/kit/audio";

/** Leather, brass, wood and steam. */
export function play(audio: Audio, event: GameEvent): void {
  const power = event.power ?? 0.5;
  const pan = clamp((event.x ?? 0) / 14, -0.7, 0.7);
  const vary = 0.93 + Math.random() * 0.14;
  const voice = 1 + (event.seat ?? 0) * 0.055;
  const bell = (freq: number, gain: number, delay = 0, time = 1.6) => {
    for (const [ratio, share] of [
      [1, 1],
      [2.01, 0.5],
      [2.76, 0.3],
      [5.4, 0.12],
    ] as const)
      audio.tone({ freq: freq * ratio, time: time / Math.sqrt(ratio), wave: "sine", gain: gain * share, delay, pan });
  };
  switch (event.type) {
    case "go":
      // A short whistle.
      for (const freq of [740, 932]) audio.tone({ freq, to: freq * 1.05, time: 0.42, wave: "triangle", gain: 0.12 });
      audio.noise({ time: 0.4, from: 2600, to: 3200, gain: 0.05 });
      break;
    case "tick":
      audio.tone({ freq: 720 + power * 260, time: 0.07, wave: "square", gain: 0.06 });
      break;
    case "turn":
      audio.tone({ freq: 520 * voice * vary, to: 760 * voice, time: 0.06, gain: 0.07, pan });
      audio.noise({ time: 0.03, from: 3400, gain: 0.05, pan });
      break;
    case "deal":
      audio.tone({ freq: 392 * voice, time: 0.07, gain: 0.06, pan });
      audio.tone({ freq: 588 * voice, time: 0.09, gain: 0.06, delay: 0.06, pan });
      break;
    case "drop":
      // The clasp of the hook opens.
      audio.noise({ time: 0.04, from: 4200 * vary, to: 2400, sharpness: 3, gain: 0.12, pan });
      audio.tone({ freq: 640 * voice, to: 300 * voice, time: 0.22, wave: "sine", gain: 0.07, pan });
      break;
    case "land":
      audio.tone({ freq: (150 + power * 30) * vary * voice, to: 74, time: 0.15, gain: 0.18 + power * 0.2, pan });
      audio.noise({ time: 0.09, from: 900 * vary, to: 260, gain: 0.14 + power * 0.16, pan });
      if (Math.random() < 0.6)
        audio.noise({ time: 0.05, from: 5200 * vary, sharpness: 5, gain: 0.05, delay: 0.03, pan });
      break;
    case "firm":
      audio.tone({ freq: 660 * voice, time: 0.1, wave: "triangle", gain: 0.08, pan });
      audio.tone({ freq: 990 * voice, time: 0.16, wave: "triangle", gain: 0.07, delay: 0.07, pan });
      break;
    case "lost":
      audio.tone({ freq: 120 * vary, to: 55, time: 0.2, gain: 0.26, pan });
      audio.noise({ time: 0.22, from: 1500 * vary, to: 300, gain: 0.17, pan });
      break;
    case "topple":
      audio.tone({ freq: 90, to: 38, time: 0.7, gain: 0.4 });
      audio.noise({ time: 0.8, from: 1300, to: 160, gain: 0.3 });
      for (const [i, freq] of [330, 262, 208, 156].entries())
        audio.tone({ freq, to: freq * 0.94, time: 0.28, wave: "sawtooth", gain: 0.07, delay: 0.1 + i * 0.14 });
      break;
    case "touch":
      audio.tone({ freq: 587, to: 1175, time: 0.95, wave: "triangle", gain: 0.12 });
      break;
    case "warning":
      for (const delay of [0, 0.5, 1]) bell(1046, 0.09, delay, 0.5);
      break;
    case "train":
      for (const freq of [311, 392, 466])
        audio.tone({ freq, to: freq * 0.93, time: 0.9, wave: "sawtooth", gain: 0.06 });
      // Wheels over the gaps.
      for (let i = 0; i < 11; i++) {
        const swell = Math.sin(((i + 0.5) / 11) * Math.PI);
        audio.noise({ time: 0.07, from: 420, to: 160, gain: 0.1 + swell * 0.26, delay: i * 0.23 });
        audio.noise({ time: 0.06, from: 520, to: 200, gain: 0.08 + swell * 0.2, delay: i * 0.23 + 0.09 });
      }
      break;
    case "bell":
      for (const i of [0, 1, 2, 3]) bell(784, 0.24, i * 0.3);
      break;
    case "closed":
      bell(523, 0.2, 0, 1);
      break;
    case "coin":
      audio.tone({ freq: 440 * 2 ** (power * 1.6), time: 0.12, wave: "triangle", gain: 0.13, pan });
      break;
    case "round":
      audio.noise({ time: 0.7, from: 3000, to: 900, gain: 0.14 });
      break;
  }
}
