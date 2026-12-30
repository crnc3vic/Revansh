import { damp } from "@gamerr/kit";
import {
  AdditiveBlending,
  BoxGeometry,
  type BufferGeometry,
  CapsuleGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector2,
} from "three";
import { merge, tint, type Workshop } from "./puppet.ts";

/** Where the lamp hangs. One unit is about 100 pixels at the puppets. */
export const LAMP = { x: -7.75, y: 2.75, z: 0.4 };
export const FLOOR = -3.72;
const PAD = 1.18;

/** The room: a wall of felt cushions that swallow every echo, a rug, one lamp, and the microphone. */
export class Studio {
  readonly group = new Group();
  readonly mike = new Group();
  private readonly lamp = new Group();
  private readonly wall: InstancedMesh;
  private readonly red: Mesh<BufferGeometry, MeshBasicMaterial>;
  private time = 0;
  /** The red light on the microphone: somebody's answer is on. */
  live = false;

  constructor(shop: Workshop, shadow: boolean) {
    const [columns, rows] = [22, 11];
    this.wall = new InstancedMesh(cushion(), shop.felt, columns * rows);
    const at = new Matrix4();
    const color = new Color();
    const tones = ["#1f3a72", "#193060", "#25437f", "#1c356a"];
    for (let i = 0; i < columns * rows; i++) {
      const [c, r] = [i % columns, Math.floor(i / columns)];
      at.makeRotationZ(((c + r) % 2) * (Math.PI / 2)).setPosition(
        (c - (columns - 1) / 2) * PAD,
        (r - (rows - 1) / 2) * PAD + 1.4,
        -3.4,
      );
      this.wall.setMatrixAt(i, at);
      this.wall.setColorAt(i, color.set(tones[(c * 5 + r * 3 + ((c * r) % 3)) % tones.length] as string));
    }
    this.wall.receiveShadow = shadow;

    const floor = new Mesh(
      merge([
        tint(new PlaneGeometry(30, 12).rotateX(-Math.PI / 2), "#33283a"),
        // A rug with a border.
        tint(new CircleGeometry(1, 80).rotateX(-Math.PI / 2).scale(10.4, 1, 3.2), "#c9b48c", 0, 0.02, 0),
        tint(new CircleGeometry(1, 80).rotateX(-Math.PI / 2).scale(10.1, 1, 2.95), "#8f3040", 0, 0.04, 0),
      ]),
      shop.felt,
    );
    floor.position.set(0, FLOOR, 0);
    floor.receiveShadow = shadow;

    const brass = "#c8912e";
    const shade = new Mesh(
      merge([
        tint(new CylinderGeometry(0.02, 0.02, 6, 6), "#101722", 0, 3.6, 0),
        tint(new CylinderGeometry(0.13, 0.17, 0.24, 16), brass, 0, 0.62, 0),
        tint(
          new LatheGeometry(
            [
              [0.14, 0.55],
              [0.3, 0.48],
              [0.62, 0.12],
              [0.8, -0.24],
              [0.84, -0.3],
            ].map(([x, y]) => new Vector2(x, y)),
            30,
          ),
          "#d1495b",
        ),
        tint(new TorusGeometry(0.84, 0.03, 6, 34).rotateX(Math.PI / 2), brass, 0, -0.3, 0),
      ]),
      new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: DoubleSide }),
    );
    const bulb = new Mesh(new SphereGeometry(0.24, 16, 12), new MeshBasicMaterial({ color: "#fff0c4" }));
    bulb.position.y = -0.14;
    const beam = new Mesh(
      cone(),
      new MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
        opacity: 0.34,
      }),
    );
    beam.position.set(0, -0.3, -0.3);
    this.lamp.add(shade, bulb, beam);
    this.lamp.position.set(LAMP.x, LAMP.y, LAMP.z);

    const stand = new Mesh(
      merge([
        tint(new CylinderGeometry(0.3, 0.34, 0.07, 24), "#1a2434", 0, 0.035, 0),
        tint(new CylinderGeometry(0.035, 0.035, 1.05, 10), brass, 0, 0.55, 0),
        tint(new CapsuleGeometry(0.2, 0.26, 6, 18), "#d9d4c8", 0, 1.34, 0),
        ...[-0.14, -0.05, 0.04, 0.13].map((y) =>
          tint(new TorusGeometry(0.205, 0.018, 6, 22).rotateX(Math.PI / 2), "#6d7480", 0, 1.34 + y, 0),
        ),
        tint(new BoxGeometry(0.05, 0.62, 0.06), brass, -0.24, 1.32, 0),
        tint(new BoxGeometry(0.05, 0.62, 0.06), brass, 0.24, 1.32, 0),
        tint(new CylinderGeometry(0.09, 0.09, 0.1, 14), "#1a2434", 0, 1.03, 0),
      ]),
      new MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.25 }),
    );
    stand.castShadow = shadow;
    this.red = new Mesh(new SphereGeometry(0.06, 10, 8), new MeshBasicMaterial());
    this.red.position.set(0, 1.03, 0.1);
    this.mike.add(stand, this.red);
    this.group.add(this.wall, floor, this.lamp, this.mike);
  }

  update(dt: number, still: boolean): void {
    this.time += dt;
    this.lamp.rotation.z = still ? 0 : Math.sin(this.time * 0.7) * 0.025;
    const { color } = this.red.material;
    color.lerp(this.live ? LIT : DARK, damp(8, dt));
  }

  dispose(shop: Workshop): void {
    this.wall.dispose();
    this.group.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      if (o.material !== shop.felt) o.material.dispose();
    });
  }
}

const LIT = new Color("#ff5a48");
const DARK = new Color("#3a1418");

/** A stuffed square with a seam around it. */
function cushion(): BufferGeometry {
  const plane = new PlaneGeometry(PAD, PAD, 8, 8);
  const p = plane.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const [x, y] = [(p.getX(i) / PAD) * 2, (p.getY(i) / PAD) * 2];
    const full = (1 - x ** 4) * (1 - y ** 4);
    // Three soft ribs, which turn with every second cushion.
    p.setZ(i, full * (0.24 + Math.cos(x * Math.PI * 1.5) * 0.07));
  }
  plane.computeVertexNormals();
  return tint(plane, "#ffffff");
}

/** Dusty light below the lamp, gone at its edges. */
function cone(): BufferGeometry {
  const light = new Color("#ffd391");
  const g = new PlaneGeometry(1, 1, 12, 10).toNonIndexed();
  const p = g.getAttribute("position");
  const colors: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const [across, down] = [p.getX(i) * 2, 0.5 - p.getY(i)];
    const power = (1 - across ** 2) ** 1.5 * (1 - down) ** 1.3;
    p.setXYZ(i, across * (0.7 + down * 2.3), -down * 5.6, 0);
    colors.push(light.r * power, light.g * power, light.b * power);
  }
  g.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return g;
}
