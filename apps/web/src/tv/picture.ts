import {
  type AnyGame,
  type GameEvent,
  type Lang,
  MAX_PHONES,
  MAX_SEATS,
  type Match,
  type OptionRow,
  type Outcome,
  type Result,
  type TeamList,
  teamsReady,
} from "@gamerr/kit";
import { pages } from "../shared/text/index.ts";
import { GAMES } from "./games.ts";

export type Phase = "connecting" | "lobby" | "how" | "countdown" | "playing" | "results";

/** Why a TV that follows another one has nothing to show. */
export type Trouble = "code" | "no-room" | "slow-down" | "removed" | "full" | "tv-away" | "next-game";

/** What a TV shows of one phone. */
export interface Figure {
  seat: number;
  /** What everyone sees. The word filter may replace it. */
  name: string;
  connected: boolean;
  ready: boolean;
  /** Points over the whole evening. */
  points: number;
  /** Round trip between phone and TV in milliseconds, or null before the first measurement. */
  delay: number | null;
}

/** Easy to understand, and good with two people as well as with eight. */
const FIRST_GAME = "bumper-arena";

/** A round trip that players notice in an action game. */
const SLOW_MS = 120;

export const isSlow = (p: Figure): boolean => p.connected && p.delay !== null && p.delay > SLOW_MS;

/**
 * What a TV shows of an evening. On the TV that runs the room, `Session` decides all of it. On a TV elsewhere,
 * `Follower` takes it over from there.
 */
export abstract class Picture<P extends Figure = Figure> {
  phase: Phase = "connecting";
  code = "";
  online = false;
  /** By seat: first the players, then the audience. */
  people: (P | null)[] = Array.from({ length: MAX_PHONES }, () => null);
  game: AnyGame = GAMES.find((g) => g.id === FIRST_GAME) as AnyGame;
  /** By seat, the game that somebody would like to play next. */
  readonly wishes = new Map<number, string>();
  bots = true;
  length: "quick" | "full" = "full";
  muted = false;
  /** The language of the TV: English, until somebody picks another. It stays the same from the start of a match to its end. */
  lang: Lang = "en";
  // biome-ignore lint/suspicious/noExplicitAny: the state belongs to whichever game is running.
  match: Match<any> | null = null;
  result: Result | null = null;
  /** Seconds left in the how-to and countdown phases. */
  timer = 0;
  /** Seconds that the how-to had at its start. */
  howSeconds = 1;
  /** True while the host has the menu open during a match. */
  menuOpen = false;
  events: GameEvent[] = [];
  /** Time since the last simulation step, for smooth drawing. */
  ahead = 0;
  trouble: Trouble | null = null;
  onChange: () => void = () => {};
  /** A player did something in the lobby. True when it hit the beat, which the phone then feels. */
  onHop: (seat: number) => boolean = () => false;
  protected hostSeat = -1;

  /** True on a TV that shows the room of another one. */
  abstract readonly follows: boolean;
  /** How many other TVs show this room. */
  abstract readonly otherTvs: number;
  /** The language for phones that join, or null while nobody has brought one. */
  abstract readonly roomLang: Lang | null;
  /** Players take turns to pick the next game. Off, the host always picks. */
  abstract readonly turns: boolean;
  /** Who picks the next game and starts it. */
  abstract readonly picker: P | null;
  /** The rules of the picked game, by the ids of its options. */
  protected abstract readonly rules: Readonly<Record<string, string>>;

  /** Runs once per picture. `hold` stops the clocks while a game is still loading. */
  abstract tick(dt: number, hold?: boolean): void;
  /** Leaves a match that this TV cannot show. */
  abstract toLobby(): void;
  /** The files of the picked game did not load. False when a new page has just tried that. */
  abstract loadAgain(): boolean;

  get connected(): P[] {
    return this.people.filter((p): p is P => p?.connected === true);
  }

  /** Without the audience. */
  get players(): P[] {
    return this.connected.filter((p) => p.seat < MAX_SEATS);
  }

  get audience(): P[] {
    return this.connected.filter((p) => p.seat >= MAX_SEATS);
  }

  get host(): P | null {
    return this.people[this.hostSeat] ?? null;
  }

  seatName(seat: number): string {
    return this.match?.setup.seats.find((s) => s.id === seat)?.name ?? this.people[seat]?.name ?? "";
  }

  /** How a co-operative match ended, or null. */
  get outcome(): Outcome | null {
    return (this.result && this.match?.game.outcome?.(this.match.state)) ?? null;
  }

  /** Who won, for every screen. */
  headline(lang: Lang): string {
    const { outcome } = this;
    const { outcomes, teams } = this.game.texts.in(lang);
    if (outcome) return outcomes?.[outcome.id] ?? "";
    const first = this.result?.[0];
    if (!first) return "";
    const text = pages.in(lang);
    return first.team ? text.teamWins(teams?.[first.team.id] ?? "") : text.wins(this.seatName(first.seat));
  }

  /** Why a game cannot start, or null. */
  blocked(lang: Lang, game = this.game): string | null {
    const text = pages.in(lang);
    const count = this.players.length;
    const { min, max } = game.players;
    if (count > max) return text.tooMany(game.texts.in(lang).title, max);
    const { people = 1 } = game;
    if (count < people) return text.needsPeople(people);
    if (!this.bots && count < min) return text.tooFew(min);
    return null;
  }

  /** A team is too small, so the match waits for the host. */
  get uneven(): boolean {
    return this.game.teams !== undefined && this.match !== null && !teamsReady(this.match.setup.seats);
  }

  /** The seats that want the game of the last match again. */
  get again(): number[] {
    return [...this.wishes].flatMap(([seat, game]) => (game === this.game.id ? [seat] : []));
  }

  /** The teams that the next match will have, or null. */
  teamList(lang: Lang, seat?: number): TeamList | null {
    const { teams, texts } = this.game;
    if (!teams || !this.match) return null;
    const names = texts.in(lang).teams;
    const players = this.match.setup.seats.map(({ id, name, team }) => ({ seat: id, name, team: team ?? 0 }));
    const mine = players.find((p) => p.seat === seat)?.team;
    return {
      teams: teams.map(({ id, color }) => ({ name: names?.[id] ?? "", color })),
      players,
      uneven: this.uneven,
      ...(mine === undefined ? {} : { mine }),
    };
  }

  /** The options that count in a match of the picked length, in words. */
  protected optionRows(lang: Lang): OptionRow[] {
    const now = this.rules;
    const texts = this.game.texts.in(lang).options ?? {};
    return (this.game.options ?? [])
      .filter((o) => this.length === "full" || !o.onlyFull)
      .map(({ id, values, usual }) => ({
        id,
        name: texts[id]?.name ?? id,
        value: now[id] ?? usual,
        values: values.map((v) => [v, texts[id]?.values[v] ?? v]),
      }));
  }

  /** The rules that differ from the usual ones, for everybody to read before the match. */
  get changedRules(): string[] {
    const usual = new Map(this.game.options?.map((o) => [o.id, o.usual]));
    return this.optionRows(this.lang)
      .filter((o) => o.value !== usual.get(o.id))
      .map((o) => `${o.name}: ${o.values.find(([v]) => v === o.value)?.[1]}`);
  }
}
