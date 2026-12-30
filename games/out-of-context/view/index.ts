import { clamp, damp, type GameEvent, type View, type ViewContext } from "@gamerr/kit";
import { QUALITY, Stage } from "@gamerr/kit/stage";
import { Color, HemisphereLight, PCFShadowMap, PerspectiveCamera, PointLight, Scene, SpotLight, Vector3 } from "three";
import { authorNow, fallback, isDone, type Player, type State } from "../sim/index.ts";
import { RULES } from "../sim/rules.ts";
import { texts } from "../text/index.ts";
import { Hud } from "./hud.ts";
import { type Mood, Puppet, Workshop } from "./puppet.ts";
import { SONG } from "./song.ts";
import { FLOOR, LAMP, Studio } from "./studio.ts";

/** How large puppets may be, so that their hair ends below the cards. */
const SIZE = 0.93;
/** Room that a puppet with its headphones needs beside its neighbours. */
const WIDTH = 2.42;
const NOTES = [262, 294, 330, 392, 440, 523, 587, 659];

export const createView = (ctx: ViewContext): View<State> => new StudioView(ctx);

class StudioView implements View<State> {
  private readonly ctx: ViewContext;
  private readonly stage: Stage;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(22, 16 / 9, 5, 60);
  private readonly shop = new Workshop();
  private readonly studio: Studio;
  private readonly puppets = new Map<number, Puppet>();
  private readonly spot = new PointLight("#ffd9a0", 0, 8, 1.3);
  private readonly hud: Hud;
  private readonly point = new Vector3();
  private readonly spacing: number;
  private readonly size: number;
  private glance = 0;

  constructor(ctx: ViewContext) {
    this.ctx = ctx;
    this.stage = new Stage(ctx.root, ctx.quality);
    const { renderer } = this.stage;
    const { shadowMap } = QUALITY[ctx.quality];
    renderer.shadowMap.type = PCFShadowMap;
    this.studio = new Studio(this.shop, shadowMap > 0);
    this.scene.background = new Color("#0f1826");

    const lamp = new SpotLight("#ffd2a0", 560, 40, 1.15, 0.7, 1.5);
    lamp.position.set(LAMP.x + 1.6, LAMP.y + 2.2, 9);
    lamp.target.position.set(1.5, -2.6, -1);
    lamp.castShadow = shadowMap > 0;
    lamp.shadow.mapSize.set(shadowMap || 1, shadowMap || 1);
    lamp.shadow.camera.near = 3;
    lamp.shadow.camera.far = 26;
    lamp.shadow.normalBias = 0.05;
    const pool = new PointLight("#ffbf70", 26, 9, 1.4);
    pool.position.set(LAMP.x, LAMP.y - 0.7, LAMP.z + 0.6);
    this.scene.add(
      this.studio.group,
      lamp,
      lamp.target,
      pool,
      new HemisphereLight("#a4bcf0", "#5a3a50", 1.45),
      this.spot,
    );
    this.camera.position.set(0, 1.4, 27.8);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateMatrixWorld();

    this.hud = new Hud(ctx.seats, texts.in(ctx.lang), ctx.lang);
    this.spacing = Math.min(3.7, 17.2 / ctx.seats.length);
    this.size = Math.min(SIZE, this.spacing / WIDTH);
    ctx.seats.forEach(({ id }, i) => {
      const puppet = new Puppet(id, this.shop, shadowMap > 0);
      puppet.group.position.set((i - (ctx.seats.length - 1) / 2) * this.spacing, FLOOR, 0);
      puppet.group.scale.setScalar(this.size);
      puppet.group.rotation.y = -puppet.group.position.x / this.camera.position.z;
      this.puppets.set(id, puppet);
      this.scene.add(puppet.group);
      this.point.set(puppet.group.position.x, FLOOR, 0).project(this.camera);
      this.hud.place(id, (0.5 + this.point.x / 2) * 1920);
    });
    ctx.root.append(this.hud.root);
    renderer.compile(this.scene, this.camera);
    ctx.audio.intensity = 0;
    ctx.audio.play(SONG);
  }

  render(state: Readonly<State>, dt: number, _ahead: number, events: readonly GameEvent[]): void {
    for (const event of events) this.hear(event);
    if (this.hud.update(state)) this.ctx.audio.tone({ freq: 740, to: 700, time: 0.06, wave: "square", gain: 0.08 });

    const onAir = state.phase === "guess" || state.phase === "reveal";
    const star = onAir ? authorNow(state).seat : state.phase === "duelEnd" ? champion(state) : null;
    const starX = star === null ? null : this.xOf(star);
    this.studio.live = onAir;
    this.studio.update(dt, this.ctx.reducedMotion);
    const { mike } = this.studio;
    // Off the air the microphone waits beside the row.
    const mikeX = starX === null ? -(this.spacing * (state.players.length / 2) + 0.35) : starX - this.spacing / 2;
    mike.position.x += (Math.max(-8.6, mikeX) - mike.position.x) * damp(6, dt);
    mike.position.y = FLOOR;
    mike.position.z = 0.9;
    mike.scale.setScalar(this.size);
    this.spot.intensity += ((starX === null ? 0 : 34) - this.spot.intensity) * damp(7, dt);
    if (starX !== null) this.spot.position.set(starX, 0.4, 4.2);

    this.glance -= dt;
    const newGlance = this.glance <= 0;
    if (newGlance) this.glance = 0.6 + Math.random();
    for (const p of state.players) {
      const puppet = this.puppets.get(p.seat);
      if (!puppet) continue;
      puppet.mood = moodOf(state, p);
      const x = puppet.group.position.x;
      if (puppet.mood === "busy") {
        puppet.lookX = 0;
        puppet.lookY = -1;
      } else if (starX !== null && star !== p.seat && (state.phase !== "guess" || p.guess !== null)) {
        puppet.lookX = clamp((starX - x) / 3, -1, 1);
        puppet.lookY = 0;
      } else if (newGlance && Math.random() < 0.55) {
        // Glances are pure chance. They must never say anything about the question.
        puppet.lookX = Math.random() * 2 - 1;
        puppet.lookY =
          state.phase === "guess" && star !== p.seat ? 0.7 + Math.random() * 0.3 : Math.random() * 0.6 - 0.2;
      }
      puppet.update(dt, this.ctx.reducedMotion);
    }
    this.stage.draw(this.scene, this.camera, dt);
  }

  dispose(): void {
    this.ctx.audio.play(null);
    for (const puppet of this.puppets.values()) puppet.dispose();
    this.studio.dispose(this.shop);
    this.shop.dispose();
    this.stage.dispose();
    this.hud.root.remove();
  }

  private xOf(seat: number): number {
    return this.puppets.get(seat)?.group.position.x ?? 0;
  }

  private hear(event: GameEvent): void {
    const { audio } = this.ctx;
    const { seat } = event;
    const puppet = seat === undefined ? undefined : this.puppets.get(seat);
    const note = NOTES[seat ?? 0] as number;
    const pan = seat === undefined ? 0 : this.xOf(seat) / 10;
    switch (event.type) {
      case "intro":
      case "write":
      case "duel":
        audio.intensity = event.type === "duel" ? 1 : 0;
        // Cards come down on their strings.
        audio.noise({ time: 0.3, from: 2600, to: 700, gain: 0.12 });
        audio.tone({ freq: 220, to: 330, time: 0.22, gain: 0.16, delay: 0.12 });
        break;
      case "guess":
        audio.intensity = 0.5;
        audio.noise({ time: 0.28, from: 2600, to: 800, gain: 0.1 });
        if (puppet) puppet.talk = 1.3;
        // The author says it in puppet language.
        for (let i = 0; i < 7; i++) {
          const freq = note * (0.8 + Math.random() * 0.6);
          audio.tone({
            freq,
            to: freq * (0.8 + Math.random() * 0.5),
            time: 0.12,
            gain: 0.13,
            delay: 0.1 + i * 0.17,
            pan,
          });
        }
        break;
      case "answered": {
        // A soft clap of felt hands, each player with their own pitch.
        const pitch = note * (0.97 + Math.random() * 0.06);
        audio.tone({ freq: pitch * 1.5, to: pitch, time: 0.1, gain: 0.2, pan });
        audio.noise({ time: 0.06, from: 1100, gain: 0.14, pan });
        if (puppet) puppet.hop = 0.45;
        break;
      }
      case "reveal":
        // A brush goes round and round on the snare, faster and faster, until the question is marked.
        audio.intensity = 0;
        for (let t = 0, wait = 0.17; t < RULES.markAt - 0.12; t += wait, wait *= 0.93)
          audio.noise({ time: 0.11, from: 1500 + t * 900, to: 3200, gain: 0.05 + t * 0.06, delay: t });
        break;
      case "marked":
        audio.noise({ time: 0.6, from: 5200, to: 2200, gain: 0.15 });
        for (const [i, freq] of [220, 330, 415].entries())
          audio.tone({ freq, time: 0.45, gain: 0.15, delay: i * 0.02 });
        break;
      case "paid": {
        const tune = { fooled: [392, 523, 659], tooEasy: [330, 294, 247], tooFar: [247, 208, 156] }[
          event.text as "fooled"
        ];
        for (const [i, freq] of (tune ?? []).entries())
          audio.tone({ freq, time: 0.24, wave: "square", gain: 0.07, delay: i * 0.12 });
        audio.noise({ time: 0.09, from: 420, gain: 0.3 });
        for (const [i, winner] of (event.buzz ?? []).entries()) {
          const freq = (NOTES[winner] as number) * 2;
          audio.tone({ freq, to: freq * 1.5, time: 0.14, gain: 0.1, delay: 0.1 + i * 0.06 });
          const happy = this.puppets.get(winner);
          if (happy) happy.hop = 1.2;
        }
        break;
      }
      case "out":
        audio.tone({ freq: 170, to: 95, time: 0.3, wave: "square", gain: 0.11, pan });
        break;
      case "duelEnd":
        audio.intensity = 0;
        if (puppet) puppet.hop = 2;
        for (const [i, freq] of (puppet ? [392, 494, 587, 784] : [294, 247]).entries())
          audio.tone({ freq, time: 0.4, wave: "square", gain: 0.09, delay: i * 0.1 });
        break;
    }
  }
}

/** Who has won the decider, also when nobody was right. */
const champion = (state: Readonly<State>): number => state.duel.winner ?? fallback(state).seat;

function moodOf(state: Readonly<State>, p: Readonly<Player>): Mood {
  switch (state.phase) {
    case "write":
      return p.answer === null ? "busy" : "smug";
    case "guess":
      if (p === authorNow(state)) return "straight";
      return isDone(state, p) ? "calm" : "puzzled";
    case "reveal": {
      const author = authorNow(state);
      if (!state.marked) return p === author ? "straight" : "calm";
      if (p !== author) return p.guess === author.asked ? "glee" : "caught";
      if (!state.paid) return "straight";
      return state.verdict === "fooled" ? "glee" : state.verdict === "tooEasy" ? "caught" : "sad";
    }
    case "duel":
      if (!state.duel.tied.includes(p.seat)) return "calm";
      return state.duel.out.includes(p.seat) ? "caught" : "puzzled";
    case "duelEnd":
      if (!state.duel.tied.includes(p.seat)) return "calm";
      return champion(state) === p.seat ? "glee" : "sad";
    default:
      return "calm";
  }
}
