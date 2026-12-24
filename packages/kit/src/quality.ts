/** How richly a game is drawn. Every game on every TV finds its own level, up and down. */
export type Quality = "best" | "high" | "medium" | "low";

export interface QualitySettings {
  scale: number;
  shadowMap: number;
  antialias: boolean;
}

export const QUALITY: Record<Quality, QualitySettings> = {
  // Smooth edges cost an Nvidia Shield up to 11 ms a picture. Shadows and full sharpness fit without them.
  best: { scale: 1, shadowMap: 2048, antialias: true },
  high: { scale: 1, shadowMap: 2048, antialias: false },
  medium: { scale: 0.85, shadowMap: 1024, antialias: false },
  low: { scale: 0.67, shadowMap: 0, antialias: false },
};

const ORDER: Quality[] = ["best", "high", "medium", "low"];
const STORE = "gamerr:level:";
/** What the game that was played last has learned. A game that is new here starts from it. */
const LAST = "gamerr:level-last";

/** A page that was hidden gives one longer gap. So many in a row come from a TV that draws hardly anything. */
const LONG_GAP = 0.25;
const GAPS = 12;
/** Longer than a picture on a 50 Hz TV, which takes 20 ms. */
const LONGEST_PERIOD = 0.0205;
/** Loading makes the first pictures slow, and says nothing about the match. */
const LOADING_SECONDS = 3;
/** Average time of a picture that needs help at once, and for how long. */
const SLOW_FRAME = 0.0225;
const SLOW_SECONDS = 3;
/** "best" is a try on most TVs. It gets help when pictures take this much longer than the screen allows. */
const BEST_SLACK = 1.15;
const STEP_DOWN = 0.15;
const SMALLEST = 0.5;
/** Most pictures that may come late in a smooth match. */
const LATE_SHARE = 0.05;
/** A shorter match says little about a level that held. */
const ENOUGH_SECONDS = 40;
/** Good matches before a level that failed gets another chance. Doubles with every failure. */
const PATIENCE = 5;

/** Watches how long pictures take, and says how many pixels to draw. */
export class Pace {
  scale: number;
  /** Seconds that were watched so far. */
  seconds = 0;
  private readonly full: number;
  private readonly trying: boolean;
  private loading = LOADING_SECONDS;
  private average = 1 / 60;
  private slowFor = 0;
  /** Long gaps in a row. */
  private gaps = 0;
  /** How many pictures took each number of milliseconds. */
  private readonly times = new Uint32Array(251);

  constructor(quality: Quality) {
    this.scale = this.full = QUALITY[quality].scale;
    this.trying = quality === "best";
  }

  /** Milliseconds from one picture to the next on this screen. The fastest pictures show it. */
  private get period(): number {
    const count = this.times.reduce((sum, n) => sum + n, 0);
    let period = 0;
    for (let seen = 0; period < 250; period++) {
      seen += this.times[period] as number;
      if (seen > count / 10) break;
    }
    return Math.min(period, LONGEST_PERIOD * 1000);
  }

  /** Share of the pictures that missed their turn on the screen. */
  get late(): number {
    const count = this.times.reduce((sum, n) => sum + n, 0);
    if (count === 0) return 0;
    const limit = this.period * 1.4;
    return this.times.reduce((sum, n, ms) => sum + (ms > limit ? n : 0), 0) / count;
  }

  /** False when this level was too much for this TV. */
  get held(): boolean {
    return this.scale === this.full && this.late <= LATE_SHARE;
  }

  /** Even the fewest pixels were too many for a while, or nearly nothing was drawn at all. */
  get lost(): boolean {
    return this.gaps >= GAPS || (this.scale <= SMALLEST && this.slowFor >= SLOW_SECONDS);
  }

  /**
   * Returns true when the scale has changed. It only goes down, and only when the match really suffers,
   * because people see every change.
   */
  frame(dt: number): boolean {
    // Long gaps come from a hidden page, not from a slow GPU.
    this.gaps = dt > LONG_GAP ? this.gaps + 1 : 0;
    if (this.gaps > 0) return false;
    if (this.loading > 0) {
      this.loading -= dt;
      return false;
    }
    this.seconds += dt;
    this.times[Math.round(dt * 1000)]!++;
    this.average += (dt - this.average) * 0.05;
    const slow = this.trying ? Math.min(SLOW_FRAME, (this.period * BEST_SLACK) / 1000) : SLOW_FRAME;
    this.slowFor = this.average > slow ? this.slowFor + dt : 0;
    if (this.slowFor < SLOW_SECONDS || this.scale <= SMALLEST) return false;
    this.slowFor = 0;
    this.scale = Math.max(SMALLEST, this.scale - STEP_DOWN);
    return true;
  }
}

/** What a TV has learned about one game. */
export interface Learned {
  quality: Quality;
  /** How often each level was too much. */
  fails: Partial<Record<Quality, number>>;
  /** Good matches in a row. */
  good: number;
}

/** The level for the next match, after one that held or did not hold its level. */
export function learn({ quality, fails, good }: Learned, held: boolean): Learned {
  const at = ORDER.indexOf(quality);
  if (!held)
    return { quality: ORDER[at + 1] ?? quality, fails: { ...fails, [quality]: (fails[quality] ?? 0) + 1 }, good: 0 };
  const higher = ORDER[at - 1];
  const failed = higher ? (fails[higher] ?? 0) : 0;
  const needed = failed === 0 ? 1 : PATIENCE * 2 ** (failed - 1);
  return higher && good + 1 >= needed ? { quality: higher, fails, good: 0 } : { quality, fails, good: good + 1 };
}

/**
 * Where a game starts that this TV has not played: one level above the last game, because games differ.
 * "best" has to be earned, and a TV that failed it once does not try it in every game.
 */
export function firstTry(last: Learned | null): Learned {
  const best = last?.fails.best ?? 0;
  const at = last ? ORDER.indexOf(last.quality) - 1 : 1;
  return { quality: ORDER[Math.max(best > 0 ? 1 : 0, at)] as Quality, fails: best > 0 ? { best } : {}, good: 0 };
}

const read = (key: string) => JSON.parse(localStorage.getItem(key) ?? "null") as Learned | null;

function recall(game: string): Learned {
  return read(STORE + game) ?? firstTry(read(LAST));
}

export const savedQuality = (game: string): Quality => recall(game).quality;

/** Call when a match of this game is over. The lobby is no game, so it says nothing about games that are new here. */
export function rememberPace(game: string, pace: Pace, isGame = true): void {
  if (pace.held && pace.seconds < ENOUGH_SECONDS) return;
  const next = learn(recall(game), pace.held);
  localStorage.setItem(STORE + game, JSON.stringify(next));
  if (isGame) localStorage.setItem(LAST, JSON.stringify(next));
}
