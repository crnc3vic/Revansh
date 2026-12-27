import type { Input } from "./controls.ts";
import type { Emit, Game, MatchSetup, Result, Skill } from "./game.ts";
import { STEP } from "./game.ts";
import { MAX_SEATS } from "./players.ts";
import { createRng, type Rng } from "./random.ts";

/** Runs one match of any game, on the TV or without a screen in tests. */
export class Match<State> {
  readonly game: Game<State>;
  readonly setup: MatchSetup;
  readonly state: State;
  skill: Skill;
  steps = 0;
  result: Result | null = null;
  /** Seats that a bot plays now. A person who drops out is added, and removed on return. */
  readonly botSeats: Set<number>;
  private readonly botRng: Rng[];
  /** Connected phones that do not play. They count only in games with an audience. */
  readonly audience = new Set<number>();
  /** What every seat did in the last step. */
  readonly inputs: Input[] = [];

  /** `state` continues a match that already runs on another TV. */
  constructor(game: Game<State>, setup: MatchSetup, skill: Skill = "normal", state: State = game.create(setup)) {
    this.game = game;
    this.setup = setup;
    this.skill = skill;
    this.state = state;
    this.botSeats = new Set(setup.seats.filter((s) => s.bot).map((s) => s.id));
    this.botRng = Array.from({ length: MAX_SEATS }, (_, i) => createRng(setup.seed * 31 + i * 7919 + 1));
  }

  get seconds(): number {
    return this.steps * STEP;
  }

  /** `human` returns the input of a seat that a person plays. */
  step(human: (seat: number) => Input, emit: Emit): void {
    if (this.result) return;
    this.inputs.length = 0;
    for (const { id } of this.setup.seats) {
      this.inputs[id] = this.botSeats.has(id)
        ? this.game.bot(this.state, id, this.skill, this.botRng[id] as Rng)
        : human(id);
    }
    if (this.game.audience) for (const id of this.audience) this.inputs[id] = human(id);
    this.play(this.inputs, emit);
  }

  /** One step with inputs that are already known, as on a TV that follows another one. */
  play(inputs: readonly Input[], emit: Emit): void {
    if (this.result) return;
    this.game.step(this.state, inputs, emit);
    this.steps++;
    this.result = this.game.result(this.state);
  }
}
