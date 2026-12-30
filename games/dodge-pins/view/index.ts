import { clamp, damp, type GameEvent, lerp, mix, seatLook, type View, type ViewContext } from "@gamerr/kit";
import { Stage } from "@gamerr/kit/stage";
import {
  type BufferGeometry,
  CircleGeometry,
  Color,
  DirectionalLight,
  HemisphereLight,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhongMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  RingGeometry,
  Scene,
  SphereGeometry,
  type Texture,
  Vector3,
} from "three";
import { ballZ, bowlerOf, hopTime, isDouble, isPlayed, pathX, rowSpots, type State } from "../sim/index.ts";
import { RULES } from "../sim/rules.ts";
import type { Text } from "../text/en.ts";
import { texts } from "../text/index.ts";
import { Body, colorOf, type Face, Faces, lacquer, pinGeometry, TALL, woodGeometry } from "./figures.ts";
import { Hud } from "./hud.ts";
import { ballTexture, FAIR } from "./paint.ts";
import { END, Fair, SIDE } from "./set.ts";
import { SONG } from "./song.ts";

/** Feel, not rules. */
const LOOK = {
  ball: 0.46,
  far: 18,
  high: 3.6,
  fov: 13.6,
  closeFov: 11.6,
  hop: 0.46,
  /** A pin that the ball hits flies off at this speed. */
  fling: 3.1,
  rise: 2.7,
  gravity: 9.8,
  sinkSeconds: 0.32,
};
const SCRAPS = 80;
const UP = new Vector3(0, 1, 0);

interface Scrap {
  at: Vector3;
  speed: Vector3;
  life: number;
  color: Color;
}

export function createView(ctx: ViewContext): View<State> {
  return new Pier(ctx);
}

class Pier implements View<State> {
  private readonly ctx: ViewContext;
  private readonly text: Text;
  private readonly stage: Stage;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(LOOK.fov, 16 / 9, 1, 60);
  private readonly fair = new Fair();
  private readonly bodies = new Map<number, Body>();
  private readonly woods: Body[];
  private readonly faces: Faces;
  private readonly ball: Mesh;
  private readonly balls = new Map<number, Texture>();
  private readonly shadows: InstancedMesh;
  private readonly rings: InstancedMesh;
  private readonly paper: InstancedMesh;
  private readonly scraps: Scrap[];
  private nextScrap = 0;
  private readonly hud: Hud;
  private readonly face: Face = { x: 0, y: 0, fear: 0, joy: 0, dizzy: false, time: 0 };
  private readonly matrix = new Matrix4();
  private readonly turn = new Quaternion();
  private readonly spin = new Quaternion();
  private readonly axis = new Vector3();
  private readonly at = new Vector3();
  private readonly size = new Vector3();
  private readonly ballAt = new Vector3();
  private ballLift = 0;
  private time = 0;
  private shake = 0;
  private zoom = 0;
  private lookX = 0;
  private drum = 0;
  private splashed = 0;
  private ringsFor = -1;

  constructor(ctx: ViewContext) {
    this.ctx = ctx;
    this.text = texts.in(ctx.lang);
    this.stage = new Stage(ctx.root, ctx.quality);
    this.scene.background = new Color(FAIR.dusk);
    const sun = new DirectionalLight("#ffe2b8", 2.3);
    sun.position.set(-3, 6, 8);
    this.scene.add(new HemisphereLight("#fff0dc", "#6a4a52", 1.9), sun, this.fair.group);

    const skin = lacquer();
    for (const { id } of ctx.seats) {
      this.bodies.set(id, new Body(this.scene, pinGeometry(id), skin));
      this.balls.set(id, ballTexture(id));
    }
    const wood = woodGeometry();
    this.woods = Array.from({ length: RULES.fullRack }, () => new Body(this.scene, wood, skin));
    this.faces = new Faces(this.scene);
    this.ball = new Mesh(
      new SphereGeometry(LOOK.ball, 36, 24),
      new MeshPhongMaterial({ map: this.balls.get(ctx.seats[0]?.id ?? 0), shininess: 100, specular: "#9a9a9a" }),
    );
    const flat = { transparent: true, depthWrite: false } as const;
    this.shadows = pool(
      new CircleGeometry(1, 24).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ ...flat, color: "#22121c", opacity: 0.42 }),
      10,
    );
    this.shadows.renderOrder = 2;
    this.rings = pool(
      new RingGeometry(0.3, 0.36, 36).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ ...flat, color: FAIR.cream, opacity: 0.6 }),
      13,
    );
    this.rings.renderOrder = 1;
    this.paper = pool(new PlaneGeometry(1, 1), new MeshBasicMaterial({ side: 2 }), SCRAPS);
    this.paper.setColorAt(0, new Color());
    this.scraps = Array.from({ length: SCRAPS }, () => ({
      at: new Vector3(),
      speed: new Vector3(),
      life: 0,
      color: new Color(),
    }));
    this.scene.add(this.ball, this.rings, this.shadows, this.paper);
    this.hud = new Hud(ctx.seats, this.text);
    ctx.root.append(this.hud.root);
    this.aim(0);
    this.stage.renderer.compile(this.scene, this.camera);
    for (const map of this.balls.values()) this.stage.renderer.initTexture(map);
    ctx.audio.intensity = 0;
    ctx.audio.play(SONG);
  }

  render(state: Readonly<State>, dt: number, ahead: number, events: readonly GameEvent[]): void {
    this.time += dt;
    const t = state.freeze > 0 ? state.t : state.t + ahead;
    for (const event of events) this.react(state, event);
    this.moveBall(state, t, dt);
    this.aim(dt, state);
    this.movePins(state, t);
    this.paint(state);
    this.movePaper(dt);
    this.roll(state, dt);
    this.fair.update(this.time, dt, isDouble(state) || state.tied ? 1 : 0, this.ctx.reducedMotion);
    this.hud.update(state, dt);
    this.stage.draw(this.scene, this.camera, dt);
  }

  dispose(): void {
    this.ctx.audio.play(null);
    this.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      (o.geometry as BufferGeometry).dispose();
      (o.material as MeshBasicMaterial).map?.dispose();
      (o.material as Material).dispose();
      if (o instanceof InstancedMesh) o.dispose();
    });
    for (const map of this.balls.values()) map.dispose();
    this.stage.dispose();
    this.hud.root.remove();
  }

  private moveBall(state: Readonly<State>, t: number, dt: number): void {
    const { ball, ballAt } = this;
    const { shot, phase } = state;
    const material = ball.material as MeshPhongMaterial;
    material.map = this.balls.get(bowlerOf(state)) ?? null;
    const before = ballAt.z;
    if (phase === "line" || phase === "choose" || !shot) {
      // It waits at the bottom of the picture, and grows restless once its bowler has flicked.
      const restless = shot && !this.ctx.reducedMotion ? 1 : 0;
      const roll = phase === "line" ? 1 - clamp(t / 0.7, 0, 1) : 0;
      ballAt.set(Math.sin(this.time * 1.3) * 0.05, LOOK.ball, RULES.length + roll * 1.6);
      ball.rotation.set(
        -0.8 - roll * 3 + Math.sin(this.time * 9) * 0.05 * restless,
        0,
        Math.sin(this.time * 1.3) * -0.1,
      );
      this.ballLift = 0;
    } else {
      const seconds = phase === "roll" ? t : RULES.pier / (RULES.length / shot.seconds) + t;
      const far = ballZ(shot, seconds);
      ballAt.set(pathX(shot, Math.min(far, RULES.pier + 0.4)), LOOK.ball, RULES.length - far);
      // It jumps over whoever lies in the way.
      let lift = 0;
      for (const pin of state.pins) {
        if (pin.fell !== "clash") continue;
        const dx = pin.x + pin.toX * 0.4 - ballAt.x;
        const dz = -pin.row * RULES.rowGap - ballAt.z;
        lift = Math.max(lift, 0.42 * Math.exp(-(dx * dx * 1.5 + dz * dz * 2.4)));
      }
      this.ballLift += (lift - this.ballLift) * damp(30, dt);
      const over = Math.max(0, END - ballAt.z);
      ballAt.y += this.ballLift - (over > 0 ? 5 * (over / (RULES.length / shot.seconds)) ** 2 : 0);
      if (ballAt.y < -0.7 && this.splashed !== state.ball) {
        this.splashed = state.ball;
        this.splash(ballAt.x, 1);
      }
      if (state.freeze <= 0)
        ball.quaternion.premultiply(
          this.spin.setFromAxisAngle(this.axis.set(-1, 0, 0), (before - ballAt.z) / LOOK.ball),
        );
    }
    ball.position.copy(ballAt);
    ball.visible = ballAt.y > -2;
  }

  private movePins(state: Readonly<State>, t: number): void {
    const { phase, shot, pins } = state;
    const calm = this.ctx.reducedMotion;
    const after = phase === "after" || phase === "over";
    let shade = 0;
    let woods = 0;
    for (const body of [...this.bodies.values(), ...this.woods]) body.root.visible = false;
    const hop = shot ? hopTime(shot) : 0;
    const u = phase === "roll" ? clamp((t - hop) / RULES.hopSeconds, 0, 1) : after ? 1 : 0;
    const since = phase === "roll" ? t - hop - RULES.hopSeconds : after ? 9 : -1;
    const sink = phase === "after" ? clamp((t - RULES.afterSeconds + LOOK.sinkSeconds) / LOOK.sinkSeconds, 0, 1) : 0;
    const fear = phase === "choose" ? 0.3 : phase === "roll" && shot ? clamp(0.4 + (t / shot.seconds) * 0.75, 0, 1) : 0;

    pins.forEach((pin, i) => {
      const played = isPlayed(pin);
      const body = played ? (this.bodies.get(pin.seat) as Body) : (this.woods[woods++] as Body);
      const { root } = body;
      root.visible = true;
      const mood = mix(state.ball, i, 5);
      const homeZ = -pin.row * RULES.rowGap;
      let x = lerp(pin.from, pin.x, u * u * (3 - 2 * u));
      let y = 0;
      let z = homeZ;
      let squash = 1;
      let tilt = 0;
      const { face } = this;
      Object.assign(face, { time: this.time + mood * 9, fear: played ? fear : 0, joy: 0, dizzy: false });

      if (phase === "line") {
        // Three hops from the nearer side of the pier.
        const side = pin.from < 0 || (pin.from === 0 && mood < 0.5) ? -1 : 1;
        const way = clamp((t - mood * 0.25) / (RULES.lineSeconds - 0.4), 0, 1);
        x = lerp(side * (SIDE + 1.6), pin.from, way);
        const arc = (way * 3) % 1;
        y = way < 1 ? Math.sin(arc * Math.PI) * 0.34 : 0;
        squash = way < 1 ? 1 - Math.max(0, 0.14 - arc) * 1.2 : 1;
        tilt = way < 1 ? side * 0.12 : 0;
      } else if (played && !pin.fell) {
        const shiver = calm ? 0 : phase === "roll" ? 0.012 * fear : 0;
        x += Math.sin(this.time * 61 + mood * 40) * shiver;
        squash = 1 + Math.sin(this.time * 3.4 + mood * 7) * 0.018;
        tilt = phase === "choose" ? Math.sin(this.time * 1.7 + mood * 9) * 0.045 : 0;
      }
      if (u > 0 && u < 1 && played) {
        const jump = pin.x === pin.from ? 0.24 : LOOK.hop;
        y = Math.sin(u * Math.PI) * jump;
        squash = 1 + Math.sin(u * Math.PI) * 0.1;
        tilt = (pin.from - pin.x) * 0.22 * Math.sin(u * Math.PI);
        // Those who change places pass each other.
        z += (pin.x - pin.from) * 0.28 * Math.sin(u * Math.PI);
      } else if (played && since >= 0 && since < 0.18 && !pin.fell)
        squash = 1 - Math.sin((since / 0.18) * Math.PI) * 0.16;

      if (after && !pin.fell && played) {
        face.joy = 1;
        const beat = Math.max(0, Math.sin(this.time * 7.5 + mood * 6));
        y = calm ? 0 : beat * 0.2;
        squash = 1 + (beat - 0.4) * 0.07;
      }
      root.quaternion.setFromAxisAngle(this.axis.set(0, 0, 1), tilt);
      if (pin.fell) {
        const down = pin.down;
        this.axis.set(-pin.toZ, 0, -pin.toX).normalize();
        face.dizzy = true;
        face.fear = 0.6;
        if (pin.fell === "ball") {
          const air = (2 * LOOK.rise) / LOOK.gravity;
          const fly = Math.min(down, air);
          const slide = down > air ? (1 - Math.exp(-(down - air) * 6)) * 0.25 : 0;
          x += pin.toX * (LOOK.fling * fly + slide);
          z -= pin.toZ * (LOOK.fling * fly + slide);
          const overboard = z < END - 0.1 || Math.abs(x) > SIDE;
          const f = overboard ? down : fly;
          y = Math.max(-3, LOOK.rise * f - (LOOK.gravity / 2) * f * f);
          const angle = overboard ? down * 11 : (fly / air) * (Math.PI * 2.5);
          root.quaternion.setFromAxisAngle(this.axis, angle);
          if (!overboard) y += 0.24 * (fly / air);
        } else {
          const speed = pin.fell === "clash" ? 0.3 : 0.38;
          const p = clamp(down / speed, 0, 1);
          const bounce =
            down > speed ? Math.exp(-(down - speed) * 7) * Math.abs(Math.sin((down - speed) * 16)) * 0.2 : 0;
          root.quaternion.setFromAxisAngle(this.axis, (p * p * Math.PI) / 2 - bounce);
          const slide = pin.fell === "clash" ? 0.32 : 0.1;
          x += pin.toX * slide * p;
          z -= pin.toZ * slide * p;
          y = 0.24 * p * p;
        }
      } else if (after || phase === "roll") {
        // Leans back from the ball as it comes near.
        const near = clamp(1 - Math.abs(this.ballAt.z - z) / 2.4, 0, 1);
        if (played && !after) root.rotateX(-0.22 * near);
      }
      y -= sink * sink * 1.7;
      root.position.set(x, y, z);
      root.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
      root.updateMatrixWorld();

      // Eyes follow the ball. While choosing, they also steal looks at the neighbours.
      const glance = phase === "choose" ? mix(state.ball, i, Math.floor(this.time * 1.4 + mood * 5)) : 1;
      const away = this.ballAt.z < z;
      face.x = after || away ? Math.sin(this.time * 2 + i) * 0.3 : clamp((this.ballAt.x - x) * 0.7, -1, 1);
      face.y = after || away ? 0 : -clamp(0.35 + this.ballAt.z * 0.05, 0, 0.8);
      if (glance < 0.4) {
        face.x = glance < 0.2 ? -1 : 1;
        face.y = 0;
      }
      if (played && y > -1.6) this.faces.draw(root, face);

      const onDeck = z > END && Math.abs(x) < SIDE && sink < 0.4;
      const thin = clamp(1 - y * 0.5, 0.35, 1) * (onDeck ? 1 : 0);
      this.matrix.compose(
        this.at.set(x, 0.012, z + 0.02),
        this.turn.identity(),
        this.size.set(0.34 * thin, 1, 0.3 * thin),
      );
      this.shadows.setMatrixAt(shade++, this.matrix);

      if (played) {
        // Names keep to the rows, so that they do not cover the pins behind or in front.
        const above = pin.row === 1;
        const inAir = (u > 0 && u < 1) || (phase === "line" && t < RULES.lineSeconds - 0.4);
        this.at.set(x, above ? TALL + 0.07 + Math.max(0, y) : 0, z + (above ? 0 : 0.32)).project(this.camera);
        this.hud.tag(pin, clamp((this.at.x + 1) * 960, 200, 1720), (1 - this.at.y) * 540, state, inAir);
      }
    });
    if (sink > 0.4) this.hud.hideTags();
    this.faces.finish();
    const { x, y, z } = this.ballAt;
    const s = z > END ? LOOK.ball * 1.08 * clamp(1.4 - y * 0.8, 0.4, 1) : 0;
    this.matrix.compose(this.at.set(x, 0.013, z), this.turn.identity(), this.size.set(s, 1, s * 0.92));
    this.shadows.setMatrixAt(shade++, this.matrix);
    this.shadows.count = shade;
    this.shadows.instanceMatrix.needsUpdate = true;
  }

  /** A ring for every spot that a pin can reach. */
  private paint(state: Readonly<State>): void {
    if (this.ringsFor === state.ball) return;
    this.ringsFor = state.ball;
    let count = 0;
    for (const row of [0, 1])
      for (const x of rowSpots(state.pins, row))
        this.rings.setMatrixAt(count++, this.matrix.makeTranslation(x, 0.008, -row * RULES.rowGap));
    this.rings.count = count;
    this.rings.instanceMatrix.needsUpdate = true;
  }

  private aim(dt: number, state?: Readonly<State>): void {
    const { camera } = this;
    const shot = state?.shot;
    const near = state && shot && !this.ctx.reducedMotion && state.phase === "roll" && state.t > shot.seconds * 0.8;
    const stay = state && !this.ctx.reducedMotion && state.phase === "after" && state.t < 1.1;
    // A quick cut in, and a slow way back.
    this.zoom += ((near || stay ? 1 : 0) - this.zoom) * damp(near ? 14 : 4, dt);
    this.lookX += ((near || stay ? clamp((shot?.x ?? 0) * 0.16, -0.35, 0.35) : 0) - this.lookX) * damp(8, dt);
    this.shake = Math.max(0, this.shake - dt * 1.6);
    const s = this.ctx.reducedMotion ? 0 : this.shake * this.shake * 0.12;
    camera.fov = lerp(LOOK.fov, LOOK.closeFov, this.zoom);
    camera.position.set(this.lookX + Math.sin(this.time * 71) * s, LOOK.high + Math.cos(this.time * 83) * s, LOOK.far);
    camera.lookAt(this.lookX, lerp(0.47, 0.5, this.zoom), 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  private burst(x: number, y: number, z: number, colors: string[], count: number, speed: number): void {
    const many = this.ctx.quality === "low" ? count / 2 : count;
    for (let i = 0; i < many; i++) {
      const scrap = this.scraps[this.nextScrap] as Scrap;
      this.nextScrap = (this.nextScrap + 1) % SCRAPS;
      scrap.at.set(x, y, z);
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random() * 0.8);
      scrap.speed.set(Math.cos(a) * s, speed * (0.5 + Math.random() * 0.9), Math.sin(a) * s * 0.7);
      scrap.life = 0.6 + Math.random() * 0.6;
      scrap.color.set(colors[i % colors.length] as string);
    }
  }

  private movePaper(dt: number): void {
    this.scraps.forEach((s, i) => {
      s.life -= dt;
      s.speed.y -= 9 * dt;
      s.at.addScaledVector(s.speed, dt);
      this.turn.setFromAxisAngle(UP, this.time * 7 + i);
      this.matrix.compose(s.at, this.turn, this.size.setScalar(s.life > 0 ? 0.1 * Math.min(1, s.life * 3) : 0));
      this.paper.setMatrixAt(i, this.matrix);
      this.paper.setColorAt(i, s.color);
    });
    this.paper.instanceMatrix.needsUpdate = true;
    if (this.paper.instanceColor) this.paper.instanceColor.needsUpdate = true;
  }

  private splash(x: number, power: number): void {
    const { audio } = this.ctx;
    this.fair.swell = Math.max(this.fair.swell, power);
    this.burst(x, 0.1, END - 0.5, ["#b9c3ae", "#6fa3a3", "#f4e6cc"], Math.round(22 * power), 2.6);
    audio.noise({ time: 0.55, from: 1700, to: 420, sharpness: 0.6, gain: 0.26 * power });
    audio.tone({ freq: 190, to: 60, time: 0.25, wave: "sine", gain: 0.3 * power });
  }

  /** A drum roll and the rumble of the boards while the ball rolls. */
  private roll(state: Readonly<State>, dt: number): void {
    if (state.phase !== "roll" || !state.shot || this.ballAt.z < END) return;
    this.drum -= dt;
    if (this.drum > 0) return;
    this.drum = 0.062;
    const { audio } = this.ctx;
    const u = clamp(state.t / state.shot.seconds, 0, 1);
    const pan = clamp(this.ballAt.x / 5, -0.6, 0.6);
    audio.noise({ time: 0.05, from: 1500 + Math.random() * 500, to: 700, gain: 0.05 + u * 0.09 });
    if (Math.random() < 0.55)
      audio.tone({ freq: 95 + Math.random() * 35, to: 70, time: 0.09, gain: 0.16 + u * 0.12, pan });
  }

  private react(state: Readonly<State>, event: GameEvent): void {
    const { audio } = this.ctx;
    const { x = 0, power = 0.5, seat = 0 } = event;
    const pan = clamp(x / 4, -0.7, 0.7);
    const wood = (delay = 0, high = 1) => {
      for (let i = 0; i < 3; i++) {
        const freq = (620 + Math.random() * 520) * high;
        const wait = delay + i * (0.03 + Math.random() * 0.05);
        audio.tone({ freq, to: freq * 0.7, time: 0.08, wave: "triangle", gain: 0.24, delay: wait, pan });
        audio.noise({ time: 0.05, from: 2600 * high, to: 900, gain: 0.2, delay: wait, pan });
      }
    };
    const tune = (notes: number[], gain = 0.09, gap = 0.1) => {
      for (const [i, freq] of notes.entries())
        audio.tone({ freq, time: 0.26, wave: "square", gain, delay: 0.1 + i * gap });
    };
    const pin = state.pins.find((p) => p.seat === seat);
    const rowZ = -(pin?.row ?? 0) * RULES.rowGap;
    switch (event.type) {
      case "chosen":
        audio.tone({ freq: 520 + seat * 45, to: 700 + seat * 45, time: 0.09, wave: "square", gain: 0.07 });
        break;
      case "roll":
        audio.noise({ time: 0.3, from: 300, to: 160, gain: 0.35 });
        audio.tone({ freq: 110, to: 55, time: 0.3, gain: 0.4 });
        break;
      case "hop":
        for (let i = 0; i < 3; i++)
          audio.tone({ freq: 300 + i * 90, to: 640 + i * 140, time: 0.2, wave: "square", gain: 0.06, delay: i * 0.03 });
        for (let i = 0; i < 3; i++)
          audio.noise({ time: 0.05, from: 900, to: 400, gain: 0.16, delay: RULES.hopSeconds + i * 0.02 });
        this.hud.say(this.text.hopCall, 0.7);
        break;
      case "clash":
        wood(0, 1.2);
        audio.tone({ freq: 330, to: 110, time: 0.3, wave: "square", gain: 0.12, pan });
        this.burst(x, 0.8, rowZ, [colorOf(seat).getStyle(), FAIR.cream, FAIR.gold], 14, 2.2);
        this.shake = Math.max(this.shake, 0.6);
        break;
      case "ball":
        wood();
        audio.noise({ time: 0.16, from: 900, to: 180, gain: 0.4, pan });
        audio.tone({ freq: 170, to: 60, time: 0.2, gain: 0.45, pan });
        this.burst(x, 0.5, rowZ, [colorOf(seat).getStyle(), FAIR.cream], 12, 2.6);
        this.shake = 1;
        break;
      case "domino":
        wood(0, 0.85);
        this.shake = Math.max(this.shake, 0.5);
        break;
      case "score":
        this.scored(state, event.text ?? "", power, tune);
        break;
      case "double":
      case "playoff":
        this.hud.say(event.type === "double" ? this.text.doublePoints : this.text.playoffCall, 1.6);
        audio.intensity = 1;
        tune([392, 523, 659, 784], 0.1);
        break;
    }
  }

  private scored(
    state: Readonly<State>,
    call: string,
    power: number,
    tune: (notes: number[], gain?: number, gap?: number) => void,
  ) {
    const { audio } = this.ctx;
    for (const p of state.players) {
      const pin = state.pins.find((q) => q.seat === p.seat);
      if (!pin) this.hud.fly(p.seat, p.gained, 960, 700);
      else {
        this.at.set(pin.x, 0.6, -pin.row * RULES.rowGap).project(this.camera);
        this.hud.fly(p.seat, p.gained, (this.at.x + 1) * 960, (1 - this.at.y) * 540);
      }
    }
    audio.noise({ time: 1.3, from: 700, to: 1100, sharpness: 0.5, gain: 0.08 + power * 0.14 });
    if (call === "stand") tune([523, 659, 784, 1047, 784, 1047], 0.08, 0.09);
    else if (call === "clear") {
      tune([523, 523, 659, 784, 1047, 1319], 0.12, 0.09);
      for (let i = 0; i < 3; i++) this.burst(-2 + i * 2, 1, 0.6, [seatLook(bowlerOf(state)).color, FAIR.gold], 20, 3.4);
    } else if (call === "clash") tune([392, 370, 349, 330], 0.09, 0.14);
    else tune([523, 659, 784], 0.09);
  }
}

function pool(geometry: BufferGeometry, material: Material, size: number): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, size);
  mesh.frustumCulled = false;
  const hidden = new Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < size; i++) mesh.setMatrixAt(i, hidden);
  return mesh;
}
