import { damp } from "@gamerr/kit";
import {
  BoxGeometry,
  BufferGeometry,
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhongMaterial,
  PlaneGeometry,
  Quaternion,
  RingGeometry,
  Scene,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three";
import { RULES } from "../sim/rules.ts";

/** One unit is one pixel of the stage. The middle of the screen is 0, 0, and y goes up. */
export const px = (x: number, y: number): [number, number] => [x - 960, 540 - y];

/** The dial: its middle and its size, in pixels. */
export const DIAL = { x: 960, y: 622, r: 290 };
/** Much lower, lower, higher, much higher. */
export const SIDE_COLORS = ["#2f7fd6", "#8cc8f2", "#ffc45e", "#ee6a2c"];

const ROWS = 4;
const SEATS = 25;
const FOLK = ROWS * SEATS;
const TICKS = 21;

const noise = (i: number) => {
  const s = Math.sin(i * 91.7 + 47.3) * 43758.5453;
  return s - Math.floor(s);
};

/** 0 lies on the left, 100 on the right. */
export const angleOf = (value: number) => Math.PI * (1 - value / 100);

/** A theatre at night: a hundred wooden people in rows, and a large meter that hangs above them. */
export class Hall {
  readonly scene = new Scene();
  /** The meter, which hangs there only once the question was read. */
  readonly meter = new Group();
  private readonly needle = new Group();
  private readonly zones: Mesh<BufferGeometry, MeshBasicMaterial>[];
  private readonly bodies: InstancedMesh;
  private readonly heads: InstancedMesh;
  private readonly eyes: InstancedMesh;
  private readonly cards: InstancedMesh;
  /** The order in which the people get up, so that they do not rise from left to right. */
  private readonly turn = Array.from({ length: FOLK }, (_, i) => i).sort((a, b) => noise(a) - noise(b));
  private readonly up = new Float32Array(FOLK);
  private time = 0;
  private at = 0;
  private zoned = "";
  /** Where the needle should be, from 0 to 100. */
  target = 50;
  /** The needle stands exactly there, without a swing of its own. */
  exact = false;
  /** How many people hold up a card. */
  count = 0;

  constructor() {
    const { scene } = this;
    scene.add(new HemisphereLight("#ffe9f0", "#4a1540", 1.7));
    const lamp = new DirectionalLight("#fff0d0", 2.3);
    lamp.position.set(-300, 700, 900);
    scene.add(lamp);
    this.curtain();
    this.steps();
    scene.add(this.meter);
    this.zones = SIDE_COLORS.map((color, i) => {
      const mesh = new Mesh<BufferGeometry, MeshBasicMaterial>(new BufferGeometry(), new MeshBasicMaterial({ color }));
      mesh.position.set(...px(DIAL.x, DIAL.y), 16 + i * 0.1);
      mesh.visible = false;
      this.meter.add(mesh);
      return mesh;
    });
    this.dial();

    const wood = () => new MeshPhongMaterial({ shininess: 40 });
    this.bodies = new InstancedMesh(new CapsuleGeometry(21, 34, 4, 12), wood(), FOLK);
    this.heads = new InstancedMesh(new SphereGeometry(19, 16, 12), wood(), FOLK);
    this.eyes = new InstancedMesh(
      new SphereGeometry(2.9, 8, 6),
      new MeshPhongMaterial({ color: "#2a1024", shininess: 90 }),
      FOLK * 2,
    );
    this.cards = new InstancedMesh(new BoxGeometry(34, 34, 4), new MeshPhongMaterial({ color: "#ffd84d" }), FOLK);
    const coats = ["#e2577f", "#3f9d95", "#f08a4b", "#6d6bd1", "#c94f4f", "#5f9f4e", "#b86bc4", "#3d83c4"];
    const skins = ["#ffd9b8", "#e9b48a", "#b97a50", "#8a5636", "#f6c79c"];
    for (let i = 0; i < FOLK; i++) {
      this.bodies.setColorAt(i, new Color(coats[Math.floor(noise(i + 5) * coats.length)] as string));
      this.heads.setColorAt(i, new Color(skins[Math.floor(noise(i + 400) * skins.length)] as string));
    }
    for (const mesh of [this.bodies, this.heads, this.eyes, this.cards]) {
      mesh.frustumCulled = false;
      scene.add(mesh);
    }
    this.seatAll(0);
  }

  get value(): number {
    return this.at;
  }

  /** Paints the four answers around a guess, or takes them away. */
  sides(guess: number | null): void {
    const key = String(guess);
    if (key === this.zoned) return;
    this.zoned = key;
    const cut = guess === null ? [] : [0, guess - RULES.far, guess, guess + RULES.far, 100];
    this.zones.forEach((mesh, i) => {
      const from = Math.min(100, Math.max(0, cut[i] ?? 0));
      const to = Math.min(100, Math.max(0, cut[i + 1] ?? 0));
      mesh.visible = to > from;
      if (!mesh.visible) return;
      mesh.geometry.dispose();
      const size = angleOf(from) - angleOf(to);
      mesh.geometry = new RingGeometry(
        DIAL.r - 74,
        DIAL.r - 8,
        Math.max(2, Math.ceil(size * 24)),
        1,
        angleOf(to),
        size,
      );
    });
  }

  update(dt: number, calm: boolean): void {
    this.time += dt;
    this.at = this.exact ? this.target : this.at + (this.target - this.at) * damp(12, dt);
    const shake = calm || this.exact ? 0 : Math.sin(this.time * 7) * 0.006;
    this.needle.rotation.z = angleOf(this.at) - Math.PI / 2 + shake;
    this.seatAll(calm ? 1 : dt);
  }

  dispose(): void {
    this.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      o.material.dispose();
      if (o instanceof InstancedMesh) o.dispose();
    });
  }

  private seatAll(dt: number): void {
    const m = new Matrix4();
    const still = new Quaternion();
    const tilt = new Quaternion();
    const z = new Vector3(0, 0, 1);
    const one = new Vector3(1, 1, 1);
    this.turn.forEach((i, place) => {
      const goal = place < this.count ? 1 : 0;
      const was = this.up[i] as number;
      const up = was + (goal - was) * Math.min(1, damp(14, dt));
      this.up[i] = up;
      const row = Math.floor(i / SEATS);
      const col = i % SEATS;
      const sway = Math.sin(this.time * (1.2 + noise(i) * 0.8) + i) * 2.4;
      const x = 26 + (col + (row % 2) * 0.5) * 76 + (noise(i + 70) - 0.5) * 12;
      const y = 758 + row * 47 - up * 24 + Math.abs(sway) * 0.6;
      const depth = 60 + row * 60;
      const [px0, py0] = px(x, y);
      tilt.setFromAxisAngle(z, sway * 0.018);
      this.bodies.setMatrixAt(i, m.compose(new Vector3(px0, py0 - 46, depth), tilt, one));
      this.heads.setMatrixAt(i, m.compose(new Vector3(px0 + sway * 0.5, py0, depth + 8), still, one));
      for (const side of [0, 1])
        this.eyes.setMatrixAt(
          i * 2 + side,
          m.compose(new Vector3(px0 + sway * 0.5 + (side ? 6.5 : -6.5), py0 + 2 + up * 3, depth + 26), still, one),
        );
      const size = Math.max(0.001, up);
      tilt.setFromAxisAngle(z, sway * 0.05 + (noise(i + 9) - 0.5) * 0.3);
      this.cards.setMatrixAt(
        i,
        m.compose(new Vector3(px0 + 14, py0 + 14 + up * 24, depth + 4), tilt, new Vector3(size, size, size)),
      );
    });
    for (const mesh of [this.bodies, this.heads, this.eyes, this.cards]) mesh.instanceMatrix.needsUpdate = true;
  }

  /** Velvet in folds, lighter in the middle where the lamps point. */
  private curtain(): void {
    const cloth = new PlaneGeometry(1960, 1100, 196, 1);
    const at = cloth.getAttribute("position");
    const colors: number[] = [];
    const dark = new Color("#3c0f2f");
    const light = new Color("#a32c57");
    for (let i = 0; i < at.count; i++) {
      const x = at.getX(i);
      const fold = 0.5 + 0.5 * Math.sin(x * 0.055 + Math.sin(x * 0.013) * 2);
      const near = Math.max(0, 1 - Math.abs(x) / 1150);
      const low = at.getY(i) < 0 ? 0.55 : 1;
      const c = dark.clone().lerp(light, (0.16 + fold * 0.52) * (0.35 + near * 0.65) * low);
      colors.push(c.r, c.g, c.b);
    }
    cloth.setAttribute("color", new Float32BufferAttribute(colors, 3));
    const mesh = new Mesh(cloth, new MeshBasicMaterial({ vertexColors: true }));
    mesh.position.z = -300;
    this.scene.add(mesh);
  }

  /** The benches on which the people sit. */
  private steps(): void {
    const colors = ["#6b2a3f", "#7c3448", "#8d3e50", "#9e4a59"];
    for (let row = 0; row < ROWS; row++) {
      const bench = new Mesh(
        new BoxGeometry(1960, 400, 20),
        new MeshPhongMaterial({ color: colors[row] as string, shininess: 8 }),
      );
      bench.position.set(...px(960, 806 + row * 47 + 200), 30 + row * 60);
      this.scene.add(bench);
    }
  }

  private dial(): void {
    const at = (mesh: Mesh, z: number) => {
      mesh.position.set(...px(DIAL.x, DIAL.y), z);
      this.meter.add(mesh);
      return mesh;
    };
    const brass = new MeshPhongMaterial({ color: "#e2ad48", shininess: 110 });
    at(new Mesh(new RingGeometry(0, DIAL.r, 72, 1, 0, Math.PI), new MeshBasicMaterial({ color: "#fff3dd" })), 10);
    at(new Mesh(new TorusGeometry(DIAL.r + 8, 15, 12, 90, Math.PI), brass), 20);
    const foot = new Mesh(new BoxGeometry(DIAL.r * 2 + 46, 34, 40), brass);
    at(foot, 20).position.y -= 14;
    const ink = new MeshBasicMaterial({ color: "#3b1630" });
    for (let i = 0; i < TICKS; i++) {
      const big = i % 5 === 0;
      const long = big ? 34 : 18;
      const tick = new Mesh(new PlaneGeometry(long, big ? 7 : 4), ink);
      const angle = angleOf((i / (TICKS - 1)) * 100);
      const r = DIAL.r - 8 - long / 2;
      tick.position.set(DIAL.x - 960 + Math.cos(angle) * r, 540 - DIAL.y + Math.max(3, Math.sin(angle) * r), 24);
      tick.rotation.z = angle;
      this.meter.add(tick);
    }
    const hand = new BufferGeometry();
    const tip = DIAL.r - 30;
    hand.setAttribute("position", new Float32BufferAttribute([-11, -26, 0, 11, -26, 0, 3, tip, 0, -3, tip, 0], 3));
    hand.setIndex([0, 1, 2, 0, 2, 3]);
    this.needle.add(new Mesh(hand, new MeshBasicMaterial({ color: "#c3203f" })));
    this.needle.position.set(...px(DIAL.x, DIAL.y), 40);
    this.meter.add(this.needle);
    const hub = at(new Mesh(new CylinderGeometry(30, 34, 24, 32), brass), 46);
    hub.rotation.x = Math.PI / 2;
  }
}
