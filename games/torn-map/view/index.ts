import { clamp, damp, type GameEvent, seatLook, type View, type ViewContext } from "@gamerr/kit";
import { STAGE_HEIGHT, STAGE_WIDTH, Stage } from "@gamerr/kit/stage";
import {
  Color,
  DirectionalLight,
  HemisphereLight,
  type Material,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  type Texture,
  Vector3,
} from "three";
import type { State } from "../sim/index.ts";
import { type Maze, middle } from "../sim/maze.ts";
import { RULES } from "../sim/rules.ts";
import { Board } from "./board.ts";
import { Effects } from "./effects.ts";
import { Gate, Traveller } from "./figures.ts";
import { Hud } from "./hud.ts";
import { brush, light, parchment, table } from "./paper.ts";
import { SONGS } from "./song.ts";

const FOV = 20;
/** Between straight down and the way the camera looks. */
const TILT = 0.6;
const WARM = "#ffb35c";
const GOLD = ["#ffd36b", "#fff1c4", "#ff9a3d"];
const INK = ["#3a2a20", "#5b4231", "#ff8a3c"];

export function createView(ctx: ViewContext): View<State> {
  return new MapView(ctx);
}

class MapView implements View<State> {
  private readonly ctx: ViewContext;
  private readonly stage: Stage;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(FOV, STAGE_WIDTH / STAGE_HEIGHT, 5, 80);
  private readonly pictures: Record<"paper" | "table" | "light" | "brush", Texture>;
  private readonly crew = new Map<number, Traveller>();
  private readonly gate = new Gate();
  private readonly beyond: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly desk: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly effects: Effects;
  private readonly hud: Hud;
  private readonly spot = new Vector3();
  private board: Board | null = null;
  private maze: Maze | null = null;
  private time = 0;
  private shake = 0;
  private won = false;
  private song = -1;
  private beat = 99;

  constructor(ctx: ViewContext) {
    this.ctx = ctx;
    this.stage = new Stage(ctx.root, ctx.quality);
    this.scene.background = new Color("#0a0f13");
    this.pictures = { paper: parchment(), table: table(), light: light(), brush: brush() };
    this.effects = new Effects(this.pictures.light, ctx.quality === "low" ? 40 : 110);
    const key = new DirectionalLight("#ffe2b8", 1.9);
    key.position.set(-4, 9, 6);
    this.desk = new Mesh(new PlaneGeometry(26, 16.25), new MeshBasicMaterial({ map: this.pictures.table }));
    this.desk.rotation.x = -Math.PI / 2;
    this.desk.position.y = -0.12;
    this.beyond = new Mesh(new PlaneGeometry(0.94, 1), new MeshBasicMaterial({ color: "#ffcf7a" }));
    this.gate.group.add(this.beyond);
    this.beyond.position.set(0, 0.5, -0.09);
    this.scene.add(
      key,
      new HemisphereLight("#cfe0ff", "#a8683a", 1.15),
      this.desk,
      this.gate.group,
      this.effects.group,
    );
    for (const { id } of ctx.seats) {
      const one = new Traveller(id);
      this.crew.set(id, one);
      this.scene.add(one.group);
    }
    this.hud = new Hud(ctx.seats, ctx.lang);
    ctx.root.append(this.hud.root);
    ctx.audio.intensity = 0;
  }

  render(state: Readonly<State>, dt: number, ahead: number, events: readonly GameEvent[]): void {
    this.time += dt;
    if (state.maze !== this.maze) this.enter(state);
    for (const event of events) this.react(event);
    this.moveCamera(state, dt);

    const { x, y } = middle(state.maze, state.maze.exit);
    const moving = state.phase === "play" ? ahead : 0;
    this.won = state.phase === "won" || (state.phase === "over" && state.time > 0);
    const { won } = this;
    const dark = state.phase === "lost" || (state.phase === "over" && state.time <= 0);
    for (const p of state.players) {
      const one = this.crew.get(p.seat) as Traveller;
      const { w, h } = state.maze;
      const place = ((state.players.indexOf(p) + 1) * w) / (state.players.length + 1);
      if (won) one.celebrate(place, h * 0.78, dt, this.time);
      else one.update(p, dt, moving, this.time, dark);
      const flicker = 1 + Math.sin(this.time * 11 + p.seat * 2) * 0.05 + Math.sin(this.time * 23 + p.seat) * 0.03;
      const power =
        one.glow *
        (dark ? 0.08 : p.brought && !won ? 0.05 : 0.4 / Math.sqrt(Math.max(2, state.players.length))) *
        flicker *
        1.25;
      const { x: lx, z: lz } = one.group.position;
      this.effects.light(lx, lz, 1.55 * flicker, WARM, power);
    }
    this.gate.update(state.doorOpen, dt);
    const wide = this.gate.openness;
    this.beyond.material.color.set("#ffcf7a").multiplyScalar(dark ? 0.2 : 0.35 + wide * 0.65);
    this.effects.light(x, y - 0.3, 1.3 + wide * 1.6, "#ff9a3d", dark ? 0 : 0.25 + wide * 0.3);
    if (won && Math.random() < dt * 9)
      this.effects.burst(Math.random() * state.maze.w, 1.4, Math.random() * state.maze.h, 5, GOLD, 0.7);
    this.board?.update(state, dt, this.time);
    this.effects.update(dt, this.time);
    this.listen(state);
    this.hud.update(state, dt, this.project, this.tall);
    this.stage.draw(this.scene, this.camera, dt);
  }

  dispose(): void {
    this.ctx.audio.play(null);
    this.board?.dispose();
    if (this.board) this.scene.remove(this.board.group);
    this.effects.dispose();
    this.scene.remove(this.effects.group);
    this.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      (o.material as Material).dispose();
    });
    for (const picture of Object.values(this.pictures)) picture.dispose();
    this.stage.dispose();
    this.hud.root.remove();
  }

  private enter(state: Readonly<State>): void {
    if (this.board) {
      this.scene.remove(this.board.group);
      this.board.dispose();
    }
    const { maze } = state;
    this.maze = maze;
    this.board = new Board(
      maze,
      this.pictures.paper,
      this.pictures.brush,
      (seat) => this.hud.text.mapOf(this.ctx.seats.find((s) => s.id === seat)?.name ?? ""),
      getComputedStyle(this.ctx.root).fontFamily,
    );
    this.scene.add(this.board.group);
    const at = middle(maze, maze.exit);
    this.gate.group.position.set(at.x, 0, -0.1);
    this.desk.position.set(maze.w / 2, -0.12, maze.h / 2);
    for (const one of this.crew.values()) one.reset();
    this.shake = 0;
    this.moveCamera(state, 0);
    const { text } = this.hud;
    this.hud.say(text.start, 0.01, text.startSub);
    this.pluck([57, 64, 69, 76], 0.09);
  }

  /** The whole maze fits under the row with the clock. */
  private moveCamera({ maze: { w, h } }: Readonly<State>, dt: number): void {
    const half = Math.tan((FOV * Math.PI) / 360);
    const wide = (w + 1.1) / (2 * half * (STAGE_WIDTH / STAGE_HEIGHT));
    const tall = ((h + 0.9) * Math.cos(TILT) + 0.6) / (2 * half * 0.86);
    const far = Math.max(wide, tall) + (h / 2) * Math.sin(TILT);
    this.shake = this.ctx.reducedMotion ? 0 : this.shake * (1 - damp(9, dt));
    const jolt = Math.sin(this.time * 70) * this.shake;
    const { camera } = this;
    camera.position.set(w / 2 + jolt, far * Math.cos(TILT), h / 2 + far * Math.sin(TILT));
    camera.lookAt(w / 2 + jolt, 0, h / 2);
    // Lower on the screen, so that the door does not stand behind the clock.
    camera.setViewOffset(STAGE_WIDTH, STAGE_HEIGHT, 0, -62, STAGE_WIDTH, STAGE_HEIGHT);
    camera.updateMatrixWorld();
  }

  private readonly project = (x: number, y: number, z: number) => {
    const { spot } = this;
    spot.set(x, y, z).project(this.camera);
    return { left: ((spot.x + 1) * STAGE_WIDTH) / 2, top: ((1 - spot.y) * STAGE_HEIGHT) / 2 };
  };

  private readonly tall = (seat: number) => (this.won ? 0 : (this.crew.get(seat)?.glow ?? 0) > 0.5 ? 0.92 : 0);

  private react(event: GameEvent): void {
    const { audio } = this.ctx;
    const { effects, hud } = this;
    const { type, seat = 0, x = 0, z = 0 } = event;
    const pan = clamp((x / (this.maze?.w ?? 8)) * 1.4 - 0.7, -0.7, 0.7);
    const wild = 1 + (Math.random() - 0.5) * 0.1;
    switch (type) {
      case "go":
        hud.say(hud.text.go, 2, hud.text.goSub);
        audio.noise({ time: 0.25, from: 500, to: 2200, gain: 0.16 });
        this.pluck([69, 76, 81], 0.06);
        break;
      case "bump":
        effects.burst(x, 0.1, z, 6, INK, 0.7);
        audio.tone({ freq: (170 + seat * 9) * wild, to: 85, time: 0.13, gain: 0.32, pan });
        audio.noise({ time: 0.2, from: 2600 * wild, to: 900, sharpness: 0.8, gain: 0.09, pan });
        break;
      case "key":
        effects.burst(x, 0.7, z, 20, [seatLook(seat).color, ...GOLD]);
        audio.noise({ time: 0.12, from: 5200, sharpness: 6, gain: 0.1, pan });
        this.pluck([76, 81, 85, 88], 0.07, pan);
        break;
      case "fall":
        this.shake = 0.06;
        effects.burst(x, 0.1, z, 18, ["#fbecc8", "#54331e", "#c9a672"], 1.2);
        hud.fine(RULES.fallCost);
        audio.noise({ time: 0.22, from: 3200, to: 700, gain: 0.26, pan });
        audio.tone({ freq: 620 * wild, to: 90, time: 0.75, gain: 0.3, pan });
        audio.tone({ freq: 74, time: 0.3, gain: 0.4, delay: 0.7, pan });
        break;
      case "climb":
        effects.burst(x, 0.1, z, 8, ["#fbecc8", "#c9a672"], 0.7);
        audio.tone({ freq: 240 * wild, to: 520, time: 0.18, gain: 0.24, pan });
        break;
      case "brought":
        effects.burst(x, 0.8, z - 0.3, 14, [seatLook(seat).color, ...GOLD]);
        audio.noise({ time: 0.05, from: 2400, sharpness: 4, gain: 0.3, pan });
        audio.tone({ freq: 210, to: 140, time: 0.12, gain: 0.34, delay: 0.07, pan });
        this.pluck([81, 88], 0.08, pan);
        break;
      case "open":
        this.shake = 0.05;
        effects.burst(x, 0.8, z - 0.4, 40, GOLD, 1.5);
        hud.say(hud.text.open, 2.2);
        audio.noise({ time: 0.8, from: 260, to: 620, sharpness: 5, gain: 0.3 });
        this.pluck([57, 64, 69, 73, 76, 81], 0.08);
        break;
      case "through":
        audio.tone({ freq: 440 + seat * 40, to: 880 + seat * 60, time: 0.22, gain: 0.2, pan });
        break;
      case "clear":
        hud.say(hud.text.clear, RULES.rest - 0.4, hud.text.clearSub);
        this.pluck([69, 73, 76, 81, 85, 88], 0.09);
        break;
      case "won":
        hud.say(hud.text.won, 99, "", true);
        audio.play(null);
        this.pluck([57, 64, 69, 73, 76, 81, 85, 88, 93], 0.1);
        break;
      case "lost":
        hud.say(hud.text.lost, 99, "", true);
        audio.play(null);
        [64, 60, 57, 45].forEach((note, i) => {
          audio.tone({ freq: hz(note), time: 0.7, gain: 0.3, delay: i * 0.28 });
        });
        audio.noise({ time: 1.4, from: 900, to: 180, gain: 0.16, delay: 0.9 });
        break;
    }
  }

  /** A few plucked strings, one after the other. */
  private pluck(notes: readonly number[], gap: number, pan = 0): void {
    notes.forEach((note, i) => {
      this.ctx.audio.tone({ freq: hz(note), time: 0.45, gain: 0.2, delay: i * gap, pan });
      this.ctx.audio.tone({ freq: hz(note + 12), wave: "square", time: 0.05, gain: 0.05, delay: i * gap, pan });
    });
  }

  /** The drum and the strings hurry with the clock. */
  private listen(state: Readonly<State>): void {
    const { audio } = this.ctx;
    if (state.phase !== "play") return;
    const song = state.time < 15 ? 2 : state.time < 40 ? 1 : 0;
    if (song !== this.song) {
      this.song = song;
      audio.play(SONGS[song] as (typeof SONGS)[number]);
    }
    audio.intensity = state.time < 15 ? 1 : state.time < 40 || state.doorOpen ? 0.6 : 0.2;
    const left = Math.ceil(state.time);
    if (left === 30 && this.beat > 30) this.hud.say(this.hud.text.hurry, 1.8);
    if (left <= 10 && left < this.beat) {
      audio.tone({ freq: 180, to: 90, time: 0.16, gain: 0.4 });
      audio.tone({ freq: left % 2 ? 980 : 830, time: 0.05, gain: 0.12 });
    }
    this.beat = left;
  }
}

const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);
