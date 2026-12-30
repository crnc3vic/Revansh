import type { GameEvent, View, ViewContext } from "@gamerr/kit";
import { QUALITY, Stage } from "@gamerr/kit/stage";
import { DirectionalLight, HemisphereLight, PCFShadowMap, PerspectiveCamera, Scene } from "three";
import { type State, taskOf, writerOf } from "../sim/index.ts";
import { RULES } from "../sim/rules.ts";
import { texts } from "../text/index.ts";
import { guessesAt, landsAt, payAt } from "../timing.ts";
import { Hud } from "./hud.ts";
import { FLIGHT, Loft, Pigeon } from "./pigeon.ts";
import { SONG } from "./song.ts";
import { GROUND, LEDGE, LEDGE_Z, Square } from "./square.ts";
import { type Mood, perch, Quarry, Statue } from "./statue.ts";

const NOTES = [262, 294, 330, 392, 440, 523, 587, 659];

export const createView = (ctx: ViewContext): View<State> => new SquareView(ctx);

class SquareView implements View<State> {
  private readonly ctx: ViewContext;
  private readonly stage: Stage;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(22, 16 / 9, 5, 80);
  private readonly square = new Square();
  private readonly quarry = new Quarry();
  private readonly loft = new Loft();
  private readonly statues = new Map<number, { statue: Statue; x: number }>();
  private readonly pigeons: Pigeon[] = [];
  private readonly hud: Hud;
  private readonly size: number;
  private time = 0;
  private glance = 0;
  /** The moments of the show that have been heard in this round. */
  private heard = 0;

  constructor(ctx: ViewContext) {
    this.ctx = ctx;
    this.stage = new Stage(ctx.root, ctx.quality);
    const { renderer } = this.stage;
    const { shadowMap } = QUALITY[ctx.quality];
    renderer.shadowMap.type = PCFShadowMap;
    const sun = new DirectionalLight("#fff1d2", 2.7);
    sun.position.set(-7, 10, 12);
    sun.castShadow = shadowMap > 0;
    sun.shadow.mapSize.set(shadowMap || 1, shadowMap || 1);
    Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 7, bottom: -7, near: 2, far: 34 });
    sun.shadow.normalBias = 0.04;
    this.scene.add(this.square.group, sun, new HemisphereLight("#e6f4ff", "#b08a62", 1.5));
    // At this distance one unit at z = 0 is 100 pixels, so the picture and the text share one measure.
    this.camera.position.set(0, 0, 27.78);

    this.hud = new Hud(ctx.seats, texts.in(ctx.lang), ctx.lang);
    const count = ctx.seats.length;
    const spacing = Math.min(3.2, 17.28 / count);
    this.size = Math.min(1.08, spacing / 2.02);
    ctx.seats.forEach(({ id }, i) => {
      const x = (i - (count - 1) / 2) * spacing;
      const statue = new Statue(id, this.quarry, shadowMap > 0);
      statue.group.position.set(x, GROUND, 0);
      statue.group.scale.setScalar(this.size);
      this.statues.set(id, { statue, x });
      this.scene.add(statue.group);
      this.hud.place(id, 960 + x * 100);
    });
    for (let i = 0; i < count * RULES.votes; i++) {
      const pigeon = new Pigeon(i, this.loft, shadowMap > 0);
      pigeon.group.position.set(i % 2 ? 13 : -13, 5, LEDGE_Z);
      this.pigeons.push(pigeon);
      this.scene.add(pigeon.group);
    }
    ctx.root.append(this.hud.root);
    renderer.compile(this.scene, this.camera);
    ctx.audio.intensity = 0;
    ctx.audio.play(SONG);
  }

  render(state: Readonly<State>, dt: number, _ahead: number, events: readonly GameEvent[]): void {
    for (const event of events) this.hear(event);
    this.show(state);
    if (this.hud.update(state)) this.ctx.audio.tone({ freq: 880, time: 0.07, wave: "square", gain: 0.1 });
    const still = this.ctx.reducedMotion;
    this.time += dt;
    this.square.update(still ? 0 : this.time);
    this.direct(state);

    this.glance -= dt;
    const look = this.glance <= 0;
    if (look) this.glance = 0.6 + Math.random() * 1.1;
    for (const p of state.players) {
      const { statue, x } = this.statues.get(p.seat) as { statue: Statue; x: number };
      statue.mood = moodOf(state, p.seat);
      const writer = state.phase === "write" ? this.statues.get(writerOf(state) ?? -1) : undefined;
      if (statue.mood === "watch") {
        // They follow the pigeon that is in the air.
        const bird = this.pigeons.find((b) => b.flying)?.group.position;
        statue.lookX = bird ? Math.max(-1, Math.min(1, (bird.x - x) / 5)) : 0;
        statue.lookY = 0.9;
      } else if (writer && writer.statue !== statue) {
        statue.lookX = Math.max(-1, Math.min(1, (writer.x - x) / 4));
        statue.lookY = 0;
      } else if (look && Math.random() < 0.5) {
        statue.lookX = Math.random() * 1.6 - 0.8;
        statue.lookY = Math.random() * 1.2 - 0.4;
      }
      statue.update(dt, still);
    }
    for (const pigeon of this.pigeons) pigeon.update(dt, still);
    this.stage.draw(this.scene, this.camera, dt);
  }

  /** Sends every pigeon to where the state wants it, so that a TV that joins later shows the same. */
  private direct(state: Readonly<State>): void {
    const { phase, age, landings } = state;
    const revealed = phase === "reveal" || phase === "over";
    const cast = revealed ? landings.length : state.players.reduce((sum, p) => sum + p.votes.length, 0);
    const taken = new Map<number, number>();
    this.pigeons.forEach((pigeon, i) => {
      const first = pigeon.goal === "";
      const target = landings[i];
      const spot = target === undefined ? 0 : (taken.get(target) ?? 0);
      if (target !== undefined) taken.set(target, spot + 1);
      pigeon.lift = 0;
      if (i >= cast) {
        pigeon.send("away", i % 2 ? 13 : -13, 5 + (i % 3), LEDGE_Z, 1, first);
      } else if (target !== undefined && (phase === "over" || age >= landsAt(landings.length, i) - FLIGHT)) {
        const home = this.statues.get(target);
        if (!home) return;
        const [x, y, z] = perch(target, spot);
        // Only the first three sit on the statue itself. The plinth does not jump.
        if (spot < 3 && !pigeon.flying) pigeon.lift = home.statue.lift * this.size;
        pigeon.send(
          `on ${target} ${state.round}`,
          home.x + x * this.size,
          GROUND + y * this.size,
          z * this.size,
          this.size * 1.12,
          first,
        );
      } else {
        // On the ledge they sit from the middle outwards.
        const side = i % 2 ? 1 : -1;
        pigeon.send(`ledge ${state.round}`, side * (0.55 + Math.floor(i / 2) * 1.1), LEDGE, LEDGE_Z, 1.2, first);
      }
    });
  }

  dispose(): void {
    this.ctx.audio.play(null);
    for (const { statue } of this.statues.values()) statue.dispose();
    this.quarry.dispose();
    this.loft.dispose();
    this.square.dispose();
    this.stage.dispose();
    this.hud.root.remove();
  }

  /** Sounds and jumps that belong to a moment inside the reveal. */
  private show(state: Readonly<State>): void {
    if (state.phase !== "reveal") return;
    const { audio } = this.ctx;
    const { landings, age } = state;
    const total = landings.length;
    while (this.heard < total && age >= landsAt(total, this.heard)) {
      const seat = landings[this.heard++] as number;
      const n = landings.slice(0, this.heard).filter((s) => s === seat).length;
      const freq = (NOTES[seat] as number) * (1 + n * 0.06);
      const pan = (this.statues.get(seat)?.x ?? 0) / 10;
      audio.tone({ freq, to: freq * 1.3, time: 0.1, gain: 0.2, pan });
      audio.noise({ time: 0.08, from: 1500, to: 600, gain: 0.12, pan });
    }
    if (this.heard === total && age >= guessesAt(total)) {
      this.heard++;
      audio.tone({ freq: 392, time: 0.12, gain: 0.16 });
      audio.tone({ freq: 523, time: 0.2, gain: 0.16, delay: 0.1 });
    }
    if (this.heard === total + 1 && age >= payAt(total)) {
      this.heard++;
      let n = 0;
      for (const p of state.players) {
        const entry = this.statues.get(p.seat);
        if (!entry) continue;
        const pan = entry.x / 10;
        if (p.gained > 0) {
          entry.statue.hop = 1.1;
          const freq = (NOTES[p.seat] as number) * 2;
          audio.tone({ freq, to: freq * 1.5, time: 0.16, gain: 0.14, delay: n * 0.08, pan });
        } else audio.noise({ time: 0.12, from: 500, to: 180, gain: 0.2, delay: n * 0.08, pan });
        n++;
      }
    }
  }

  /** Two notes that every town knows. */
  private coo(): void {
    this.ctx.audio.tone({ freq: 330, to: 392, time: 0.18, gain: 0.12 });
    this.ctx.audio.tone({ freq: 392, to: 311, time: 0.34, gain: 0.12, delay: 0.2 });
  }

  private hear(event: GameEvent): void {
    const { audio } = this.ctx;
    const pan = (this.statues.get(event.seat ?? -1)?.x ?? 0) / 10;
    const note = NOTES[event.seat ?? 0] as number;
    switch (event.type) {
      case "round":
      case "asked":
        audio.intensity = 0;
        audio.noise({ time: 0.4, from: 700, to: 2600, gain: 0.12 });
        this.coo();
        break;
      case "vote":
        audio.intensity = 0.5;
        audio.tone({ freq: 440, time: 0.12, gain: 0.16 });
        audio.tone({ freq: 659, time: 0.2, gain: 0.16, delay: 0.1 });
        break;
      case "voted":
        for (let i = 0; i < 4; i++) audio.noise({ time: 0.06, from: 900, to: 500, gain: 0.09, delay: i * 0.08 });
        break;
      case "done": {
        audio.tone({ freq: note, to: note * 0.7, time: 0.09, gain: 0.24, pan });
        audio.tone({ freq: note * 2, time: 0.14, gain: 0.14, pan, delay: 0.08 });
        const entry = this.statues.get(event.seat ?? -1);
        if (entry) entry.statue.hop = 0.5;
        break;
      }
      case "refused":
        audio.tone({ freq: 160, to: 95, time: 0.25, wave: "square", gain: 0.1, pan });
        break;
      case "reveal":
        audio.intensity = 0;
        this.heard = 0;
        break;
    }
  }
}

function moodOf(state: Readonly<State>, seat: number): Mood {
  const { phase, age, landings } = state;
  const p = state.players.find((o) => o.seat === seat);
  if (!p) return "calm";
  if (phase === "vote") return taskOf(state, p) ? "calm" : "glad";
  if (phase !== "reveal" && phase !== "over") return "calm";
  if (phase === "reveal" && age < payAt(landings.length)) return "watch";
  return p.gained > 0 ? "glad" : "sorry";
}
