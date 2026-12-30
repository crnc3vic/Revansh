import { damp, seatLook, shapePoints } from "@gamerr/kit";
import {
  type BufferGeometry,
  CapsuleGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  type ColorRepresentation,
  ConeGeometry,
  CylinderGeometry,
  DataTexture,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  SplineCurve,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export type Mood = "calm" | "busy" | "smug" | "puzzled" | "straight" | "glee" | "caught" | "sad";

const CREAM = "#f0e2c8";
const NAVY = "#20304a";
const WOOD = "#9a6238";
const MOUTH = "#5a1420";

interface Face {
  /** How far the jaw hangs open, and how lopsided the mouth is. */
  jaw: number;
  smirk: number;
  /** How far the left and the right lid are closed, 0 to 1. */
  lids: readonly [number, number];
  /** Head to the side. */
  tilt: number;
  /** How far the arms are raised. */
  arms: number;
}

const FACES: Record<Mood, Face> = {
  calm: { jaw: 0.05, smirk: 0, lids: [0.3, 0.3], tilt: 0, arms: 0.1 },
  busy: { jaw: 0.1, smirk: 0.05, lids: [0.42, 0.42], tilt: 0.06, arms: 0.5 },
  smug: { jaw: 0.12, smirk: 0.16, lids: [0.52, 0.52], tilt: -0.1, arms: 0.2 },
  puzzled: { jaw: 0.07, smirk: -0.13, lids: [0.05, 0.5], tilt: 0.17, arms: 0.35 },
  straight: { jaw: 0, smirk: 0, lids: [0.46, 0.46], tilt: 0, arms: 0 },
  glee: { jaw: 0.6, smirk: 0, lids: [0.12, 0.12], tilt: 0, arms: 1.75 },
  caught: { jaw: 0.24, smirk: 0.16, lids: [0, 0], tilt: 0.12, arms: 0.8 },
  sad: { jaw: 0.03, smirk: 0, lids: [0.56, 0.56], tilt: 0.2, arms: 0 },
};

const EYES = [-0.33, 0.33] as const;
/** How far behind the middle of the head the mouth turns. */
const HINGE = 0.62;

/** What all puppets share: felt, and the parts that look the same on each. Freed once, with the view. */
export class Workshop {
  readonly fibres = fibres();
  readonly felt = feltMaterial(this.fibres);
  readonly shiny = new MeshStandardMaterial({ vertexColors: true, roughness: 0.3 });
  readonly pupils = merge(
    EYES.flatMap((x) => [
      tint(new SphereGeometry(0.125, 14, 10).scale(1, 1.1, 0.55), "#17151b", x, 0, 0),
      tint(new SphereGeometry(0.035, 8, 6), "#ffffff", x + 0.04, 0.05, 0.06),
    ]),
  );

  dispose(): void {
    for (const thing of [this.fibres, this.felt, this.shiny, this.pupils]) thing.dispose();
  }
}

/** One player: a felt hand puppet with a mouth that opens, headphones and its own hair, on a wooden stool. */
export class Puppet {
  readonly group = new Group();
  mood: Mood = "calm";
  /** Where the eyes look, -1 to 1. */
  lookX = 0;
  lookY = 0;
  /** Seconds of jumping left, and of talking left. */
  hop = 0;
  talk = 0;
  private readonly head = new Group();
  /** The upper half of the head, which tips back when the mouth opens. */
  private readonly top = new Group();
  private readonly jaw = new Group();
  private readonly sitter = new Group();
  private readonly pupils: Mesh;
  private readonly lids: [Mesh, Mesh];
  private readonly arms: [Group, Group];
  private readonly own: BufferGeometry[] = [];
  private readonly phase: number;
  private time = 0;

  constructor(seat: number, shop: Workshop, shadow: boolean) {
    this.phase = seat * 1.7;
    const { color } = seatLook(seat);
    const felt = new Color(color).lerp(new Color("#c8a080"), 0.06);
    const deep = felt.clone().multiplyScalar(0.62);

    const add = (to: Group, geometry: BufferGeometry, material = shop.felt) => {
      const mesh = new Mesh(geometry, material);
      mesh.castShadow = shadow;
      mesh.receiveShadow = shadow;
      this.own.push(geometry);
      to.add(mesh);
      return mesh;
    };

    add(this.group, stool());
    add(
      this.sitter,
      merge([
        tint(
          turned([
            [0.02, 0.9],
            [0.56, 0.9],
            [0.69, 1.02],
            [0.68, 1.25],
            [0.5, 1.65],
            [0.34, 1.95],
          ]),
          felt,
        ),
        ...badge(seat, color, deep),
      ]),
    );

    // The upper half of the head ends at the mouth, and the lower half hangs on a hinge at the back.
    add(
      this.top,
      merge([
        tint(new SphereGeometry(0.98, 30, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.92, 0.86), felt),
        tint(new CircleGeometry(0.96, 28).rotateX(Math.PI / 2).scale(1, 1, 0.86), MOUTH, 0, 0.004, 0),
        ...EYES.map((x) => tint(new SphereGeometry(0.31, 20, 14), "#fffaf0", x, 0.82, 0.4)),
        tint(new SphereGeometry(0.17, 14, 10).scale(1.15, 0.95, 1), deep, 0, 0.36, 0.86),
        ...headphones(),
        ...hair(seat, felt, deep),
      ]).translate(0, 0, HINGE),
    );
    add(
      this.jaw,
      merge([
        tint(
          new SphereGeometry(0.95, 30, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1, 0.5, 0.88),
          felt,
          0,
          0,
          HINGE,
        ),
        tint(new CircleGeometry(0.93, 28).rotateX(-Math.PI / 2).scale(1, 1, 0.88), MOUTH, 0, -0.004, HINGE),
        tint(new SphereGeometry(0.42, 16, 8).scale(1, 0.2, 1.1), "#e0697a", 0, 0.02, 0.92),
      ]),
    );
    this.top.position.z = -HINGE;
    this.jaw.position.set(0, -0.01, -HINGE);
    this.pupils = new Mesh(shop.pupils, shop.shiny);
    this.pupils.position.set(0, 0.82, 0.66 + HINGE);
    const lid = tint(new SphereGeometry(0.335, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), deep);
    this.lids = [add(this.top, lid), add(this.top, lid)];
    this.lids.forEach((mesh, i) => {
      mesh.position.set(EYES[i] as number, 0.82, 0.4 + HINGE);
      mesh.castShadow = false;
    });
    this.top.add(this.pupils);
    this.head.add(this.top, this.jaw);
    this.head.position.y = 2.18;

    const sleeve = arm(felt, deep);
    this.arms = [new Group(), new Group()];
    this.arms.forEach((group, i) => {
      add(group, sleeve);
      group.position.set(i === 0 ? -0.44 : 0.44, 1.68, 0.05);
      // The same arm on the other side.
      if (i === 0) group.rotation.y = Math.PI;
      this.sitter.add(group);
    });
    this.sitter.add(this.head);
    this.group.add(this.sitter);
  }

  update(dt: number, still: boolean): void {
    this.time += dt;
    const t = this.time + this.phase;
    const face = FACES[this.mood];
    const quick = damp(13, dt);
    const slow = damp(7, dt);
    const sway = still ? 0 : 1;
    this.talk = Math.max(0, this.talk - dt);
    this.hop = Math.max(0, this.hop - dt);

    const flap = this.talk > 0 || this.mood === "glee" ? Math.abs(Math.sin(t * 11)) : 0;
    const open = this.talk > 0 ? 0.08 + flap * 0.4 : face.jaw + flap * 0.14 * sway;
    this.jaw.rotation.x += (open * 0.4 - this.jaw.rotation.x) * quick;
    this.top.rotation.x += (-open * 0.6 - this.top.rotation.x) * quick;
    this.jaw.rotation.z += (face.smirk - this.jaw.rotation.z) * quick;
    const blink = t % 4.1 < 0.13;
    this.lids.forEach((lid, i) => {
      const closed = blink ? 1 : (face.lids[i] as number);
      // At 0 the lid lies on the back of the ball, at 1 it covers the front.
      lid.rotation.x += (-0.75 + closed * 1.65 - lid.rotation.x) * (blink ? 0.7 : quick);
    });
    this.pupils.position.x += (this.lookX * 0.13 - this.pupils.position.x) * quick;
    this.pupils.position.y += (0.8 + this.lookY * 0.13 - this.pupils.position.y) * quick;

    const nod = this.mood === "busy" ? 0.2 + Math.sin(t * 4) * 0.04 * sway : this.mood === "sad" ? 0.24 : 0;
    this.head.rotation.x += (nod - this.lookY * 0.1 - this.head.rotation.x) * slow;
    this.head.rotation.y += (this.lookX * 0.42 - this.head.rotation.y) * slow;
    this.head.rotation.z += (face.tilt + Math.sin(t * 1.3) * 0.03 * sway - this.head.rotation.z) * slow;
    this.sitter.rotation.z = Math.sin(t * 0.9) * 0.025 * sway;
    this.arms.forEach((group, i) => {
      const wave = this.mood === "glee" || this.mood === "busy" ? Math.sin(t * 9 + i * 2) * 0.16 * sway : 0;
      group.rotation.z += (face.arms + wave - group.rotation.z) * quick;
    });
    const jump = still ? 0 : Math.abs(Math.sin(this.hop * 7)) * Math.min(1, this.hop);
    this.sitter.position.y = jump * 0.2;
    // Felt gives a little when it lands.
    this.sitter.scale.set(1 - jump * 0.05, 1 + jump * 0.07, 1);
  }

  dispose(): void {
    for (const geometry of this.own) geometry.dispose();
  }
}

/** Eight heads of hair, so that the outlines differ as well as the colours. The top of the head is at y = 0.9. */
function hair(seat: number, felt: Color, deep: Color): BufferGeometry[] {
  switch (seat) {
    case 0: // mohawk
      return Array.from({ length: 6 }, (_, i) => {
        const a = -0.5 + i * 0.36;
        return tint(
          new ConeGeometry(0.2, 0.66, 10).translate(0, 1.16, 0).rotateX(-a),
          i % 2 ? CREAM : deep,
          0,
          0,
          -0.05,
        );
      });
    case 1: // flat top of yarn
      return Array.from({ length: 13 }, (_, i) =>
        tint(
          new CapsuleGeometry(0.12, 0.42, 3, 8),
          i % 2 ? deep : NAVY,
          Math.sin(i * 2.4) * (0.14 + i * 0.035),
          1.12,
          -0.28 + Math.cos(i * 2.4) * (0.1 + i * 0.018),
        ),
      );
    case 2: // one tuft with a pompom
      return [tint(new ConeGeometry(0.46, 0.6, 20), deep, 0, 1.08, -0.24), ...pompom(0.25, CREAM, 0, 1.36, -0.24)];
    case 3: // antennae
      return [-1, 1].flatMap((s) => [
        tint(
          new TubeGeometry(
            new CatmullRomCurve3([
              new Vector3(s * 0.3, 0.75, -0.25),
              new Vector3(s * 0.42, 1.15, -0.25),
              new Vector3(s * 0.82, 1.3, -0.25),
            ]),
            10,
            0.055,
            8,
          ),
          deep,
        ),
        ...pompom(0.19, "#edae49", s * 0.88, 1.36, -0.25),
      ]);
    case 4: // two buns
      return [-1, 1].flatMap((s) => [
        ...pompom(0.42, deep, s * 0.62, 1.08, -0.25),
        tint(new TorusGeometry(0.2, 0.06, 8, 18), CREAM, s * 0.45, 0.84, 0),
      ]);
    case 5: // long ears
      return [-1, 1].flatMap((s) => [
        tint(new CapsuleGeometry(0.2, 0.6, 4, 12).scale(1, 1, 0.55).rotateZ(-s * 0.4), felt, s * 0.5, 1.2, -0.3),
        tint(new CapsuleGeometry(0.1, 0.45, 4, 10).scale(1, 1, 0.4).rotateZ(-s * 0.4), CREAM, s * 0.5, 1.2, -0.2),
      ]);
    case 6: // curls
      return Array.from({ length: 15 }, (_, i) => {
        const a = (i / 15) * Math.PI;
        const r = i % 2 ? 1.02 : 0.86;
        return tint(new SphereGeometry(0.21, 10, 8), i % 3 ? deep : "#edae49", Math.cos(a) * r, Math.sin(a) * r, -0.34);
      });
    default: // a parting like a mop
      return Array.from({ length: 12 }, (_, i) => {
        const a = -1.25 + (i / 11) * 2.5;
        return tint(
          new CapsuleGeometry(0.11, 0.55, 3, 8).rotateZ(-a * 0.95),
          i % 2 ? "#d1495b" : "#a8303f",
          Math.sin(a) * 0.95,
          Math.cos(a) * 0.36 + 0.72,
          -0.22,
        );
      });
  }
}

/** A ball of yarn ends. */
const pompom = (r: number, color: ColorRepresentation, x: number, y: number, z: number): BufferGeometry[] =>
  Array.from({ length: 9 }, (_, i) => {
    const up = 1 - (i / 8) * 2;
    const flat = Math.sqrt(1 - up * up);
    const a = i * 2.4;
    return tint(
      new SphereGeometry(r * 0.62, 9, 7),
      color,
      x + Math.cos(a) * flat * r * 0.5,
      y + up * r * 0.5,
      z + Math.sin(a) * flat * r * 0.5,
    );
  });

const headphones = (): BufferGeometry[] => [
  tint(new TorusGeometry(1.04, 0.065, 8, 30, Math.PI), NAVY, 0, 0.06, -0.08),
  ...[-1, 1].flatMap((s) => [
    tint(new CylinderGeometry(0.3, 0.3, 0.17, 20).rotateZ(Math.PI / 2), NAVY, s * 1.03, 0.1, -0.08),
    tint(new CylinderGeometry(0.17, 0.17, 0.05, 16).rotateZ(Math.PI / 2), "#edae49", s * 1.13, 0.1, -0.08),
  ]),
];

/** Hangs from the shoulder at 0, 0 and points to the right. */
function arm(felt: Color, deep: Color): BufferGeometry {
  const line = new CatmullRomCurve3([
    new Vector3(0, 0, 0),
    new Vector3(0.3, -0.16, 0.1),
    new Vector3(0.42, -0.56, 0.24),
  ]);
  return merge([
    tint(new TubeGeometry(line, 10, 0.12, 10), felt),
    tint(new SphereGeometry(0.17, 12, 9).scale(1, 1.1, 0.8), deep, 0.43, -0.7, 0.27),
    tint(new CapsuleGeometry(0.055, 0.12, 3, 8).rotateZ(0.9), deep, 0.28, -0.66, 0.33),
  ]);
}

function stool(): BufferGeometry {
  return merge([
    tint(new CylinderGeometry(0.62, 0.6, 0.13, 28), WOOD, 0, 0.84, 0),
    tint(new TorusGeometry(0.4, 0.035, 6, 24).rotateX(Math.PI / 2), "#6e4326", 0, 0.34, 0),
    ...[0.5, 2.6, 4.7].map((a) => {
      const foot = new Vector3(Math.sin(a) * 0.56, 0, Math.cos(a) * 0.56);
      const top = new Vector3(Math.sin(a) * 0.36, 0.8, Math.cos(a) * 0.36);
      return tint(new TubeGeometry(new CatmullRomCurve3([foot, top]), 1, 0.055, 8), "#7d4d2b");
    }),
  ]);
}

/** A patch with the shape of the seat, sewn onto the belly. */
function badge(seat: number, color: string, deep: Color): BufferGeometry[] {
  const place = (g: BufferGeometry, lift: number) => g.rotateX(-0.2).translate(0, 1.29, 0.68 + lift);
  const stitches = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    return tint(
      place(
        new CapsuleGeometry(0.012, 0.05, 2, 5).rotateZ(a).translate(Math.cos(a) * 0.29, Math.sin(a) * 0.29, 0),
        0.03,
      ),
      deep,
    );
  });
  const outline = new Shape(shapePoints(seatLook(seat).shape).map(([x, y]) => new Vector2(x * 0.21, y * 0.21)));
  return [
    tint(place(new CylinderGeometry(0.34, 0.34, 0.03, 28).rotateX(Math.PI / 2), 0), CREAM),
    tint(place(new ShapeGeometry(outline), 0.024), seat === 7 ? "#1b1a17" : color),
    ...stitches,
  ];
}

const turned = (points: [number, number][]) =>
  new LatheGeometry(new SplineCurve(points.map(([x, y]) => new Vector2(x, y))).getPoints(22), 32);

/** Gives a part one colour, and keeps what the felt needs: where its fibres run. */
export function tint(geometry: BufferGeometry, color: ColorRepresentation, x = 0, y = 0, z = 0): BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  if (flat !== geometry) geometry.dispose();
  flat.translate(x, y, z);
  const c = new Color(color);
  const values = new Float32Array(flat.getAttribute("position").count * 3);
  for (let i = 0; i < values.length; i += 3) c.toArray(values, i);
  flat.setAttribute("color", new Float32BufferAttribute(values, 3));
  return flat;
}

export function merge(parts: BufferGeometry[]): BufferGeometry {
  const whole = mergeGeometries(parts) as BufferGeometry;
  for (const part of parts) part.dispose();
  return whole;
}

/** Grey wool: short light and dark hairs in all directions. The same every time. */
function fibres(): DataTexture {
  const size = 128;
  const grey = new Float32Array(size * size).fill(0.86);
  let seed = 7;
  const next = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 1500; i++) {
    const a = next() * Math.PI * 2;
    const light = next() < 0.5 ? 0.11 : -0.12;
    let [x, y] = [next() * size, next() * size];
    for (let k = 0; k < 9; k++) {
      const at = (Math.floor(y + size) % size) * size + (Math.floor(x + size) % size);
      grey[at] = (grey[at] as number) + light;
      x += Math.cos(a + k * 0.09);
      y += Math.sin(a + k * 0.09);
    }
  }
  const data = new Uint8Array(size * size * 4);
  grey.forEach((g, i) => {
    const v = Math.max(120, Math.min(255, g * 255));
    data.set([v, v, v, 255], i * 4);
  });
  const texture = new DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(3, 2);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** Felt never shines, but its loose hairs catch light at the edges. */
export function feltMaterial(map: DataTexture): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 1, map });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `float fuzz = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.5);
      outgoingLight += diffuseColor.rgb * fuzz * 0.55;
      #include <opaque_fragment>`,
    );
  };
  return material;
}
