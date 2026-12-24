import { createRng, lerp, rand, randRange, TAU } from "@gamerr/kit";
import type { Quality } from "@gamerr/kit/stage";
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PMREMGenerator,
  Points,
  PointsMaterial,
  Quaternion,
  RepeatWrapping,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  type Texture,
  Vector3,
  type WebGLRenderer,
} from "three";
import type { Stone } from "../sim/board.ts";
import { RULES } from "../sim/rules.ts";
import { merge, tint } from "./shapes.ts";
import { LILY, POND, STONES } from "./track.ts";

const UP = new Vector3(0, 1, 0);

/** Everything that does not move by the rules: moss, stones, pond, plants and fireflies. */
export class Garden {
  readonly group = new Group();
  readonly environment: Texture;
  private readonly water: Texture;
  private readonly flies: Points;
  private readonly flyHome: Float32Array;
  private readonly petals: Group;
  private readonly glow: Mesh<PlaneGeometry, MeshBasicMaterial>;

  constructor(renderer: WebGLRenderer, path: readonly Stone[], start: number, quality: Quality) {
    this.environment = reflections(renderer);
    const rng = createRng(77);
    const ground = new Mesh(new PlaneGeometry(30, 22), new MeshStandardMaterial({ map: moss(), roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.group.add(ground);

    this.water = ripples();
    this.group.add(...pond(this.water));
    this.group.add(...stones(path, start));
    this.petals = lily();
    this.group.add(this.petals);
    this.group.add(...plants(rng, quality));

    this.glow = new Mesh(
      new PlaneGeometry(4.6, 4.6),
      new MeshBasicMaterial({
        map: softDot("#ffe2a8"),
        transparent: true,
        opacity: 0.4,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.glow.rotation.x = -Math.PI / 2;
    this.glow.position.set(LILY.x, 0.09, LILY.z);
    this.group.add(this.glow);

    const count = { best: 70, high: 70, medium: 40, low: 20 }[quality];
    this.flyHome = Float32Array.from({ length: count * 3 }, (_, i) =>
      i % 3 === 0 ? randRange(rng, -9.5, 9.5) : i % 3 === 1 ? randRange(rng, 0.4, 2) : randRange(rng, -5.6, 5.6),
    );
    const flies = new BufferGeometry();
    flies.setAttribute("position", new BufferAttribute(this.flyHome.slice(), 3));
    this.flies = new Points(
      flies,
      new PointsMaterial({
        map: softDot("#fff0a0"),
        size: 0.26,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.flies.frustumCulled = false;
    this.group.add(this.flies);
  }

  /** `dawn` goes from 0 at night to 1 at sunrise. */
  update(time: number, dawn: number): void {
    this.water.offset.set(time * 0.012, Math.sin(time * 0.2) * 0.03);
    this.petals.position.y = 0.06 + Math.sin(time * 1.1) * 0.025;
    this.glow.material.opacity = 0.42 + Math.sin(time * 2) * 0.08;
    const at = this.flies.geometry.getAttribute("position") as BufferAttribute;
    for (let i = 0; i < at.count; i++) {
      const [x, y, z] = [0, 1, 2].map((k) => this.flyHome[i * 3 + k] as number) as [number, number, number];
      at.setXYZ(
        i,
        x + Math.sin(time * 0.5 + i) * 0.7,
        y + Math.sin(time * 0.9 + i * 2) * 0.3,
        z + Math.cos(time * 0.4 + i * 3) * 0.6,
      );
    }
    at.needsUpdate = true;
    (this.flies.material as PointsMaterial).opacity = lerp(0.95, 0.25, dawn);
  }

  dispose(): void {
    this.environment.dispose();
  }
}

/** A lawn at night, seen in the glaze of the frogs: a large soft moon, warm lamps, dark ground. */
function reflections(renderer: WebGLRenderer): Texture {
  const scene = new Scene();
  const room = new Mesh(
    new SphereGeometry(10, 16, 12),
    new MeshBasicMaterial({ color: new Color("#2b5468"), side: BackSide }),
  );
  const light = (color: string, power: number, w: number, h: number, x: number, y: number, z: number) => {
    const mesh = new Mesh(
      new PlaneGeometry(w, h),
      new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power), side: DoubleSide }),
    );
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    return mesh;
  };
  const floor = new Mesh(
    new CircleGeometry(9.9, 16).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ color: "#14261f" }),
  );
  floor.position.y = -1;
  scene.add(
    room,
    floor,
    light("#e4f0ff", 9, 3.4, 3.4, -4, 7, -2),
    light("#ffc987", 5, 2, 1, 7, 2.5, 2),
    light("#a9d4ea", 1.6, 9, 3, 0, 5, 7),
  );
  const maker = new PMREMGenerator(renderer);
  const texture = maker.fromScene(scene, 0.03).texture;
  maker.dispose();
  scene.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.geometry.dispose();
    o.material.dispose();
  });
  return texture;
}

function paper(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  return [canvas, canvas.getContext("2d") as CanvasRenderingContext2D];
}

function texture(canvas: HTMLCanvasElement): CanvasTexture {
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
}

function moss(): Texture {
  const [canvas, pen] = paper(1024);
  const rng = createRng(5);
  pen.fillStyle = "#2c5a45";
  pen.fillRect(0, 0, 1024, 1024);
  const shades = ["#24503f", "#356a4c", "#1f4438", "#42774f", "#2f6350"];
  for (let i = 0; i < 5200; i++) {
    pen.globalAlpha = 0.1 + rand(rng) * 0.22;
    pen.fillStyle = shades[i % shades.length] as string;
    const r = i < 260 ? randRange(rng, 24, 80) : randRange(rng, 1.5, 7);
    pen.beginPath();
    pen.ellipse(rand(rng) * 1024, rand(rng) * 1024, r, r * 0.7, rand(rng) * 3, 0, TAU);
    pen.fill();
  }
  // Darker towards the edges, so that the eye stays on the path.
  pen.globalAlpha = 1;
  const shade = pen.createRadialGradient(512, 512, 250, 512, 512, 640);
  shade.addColorStop(0, "rgba(8,24,26,0)");
  shade.addColorStop(1, "rgba(8,24,26,0.75)");
  pen.fillStyle = shade;
  pen.fillRect(0, 0, 1024, 1024);
  return texture(canvas);
}

function ripples(): Texture {
  const [canvas, pen] = paper(512);
  const rng = createRng(9);
  pen.fillStyle = "#1a5664";
  pen.fillRect(0, 0, 512, 512);
  pen.lineCap = "round";
  for (let i = 0; i < 150; i++) {
    const x = rand(rng) * 512;
    const y = rand(rng) * 512;
    const w = randRange(rng, 20, 90);
    pen.globalAlpha = 0.12 + rand(rng) * 0.2;
    pen.strokeStyle = i % 3 === 0 ? "#6fb9bd" : "#0e3c4a";
    pen.lineWidth = randRange(rng, 2, 5);
    // Drawn on both sides of the seam, because the picture repeats.
    for (const dx of [0, -512]) {
      pen.beginPath();
      pen.ellipse(x + dx, y, w, w * 0.16, 0, 0.2, 2.6);
      pen.stroke();
    }
  }
  const map = texture(canvas);
  map.wrapS = map.wrapT = RepeatWrapping;
  return map;
}

function softDot(color: string): Texture {
  const [canvas, pen] = paper(128);
  const shade = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
  const { r, g, b } = new Color(color).convertLinearToSRGB();
  const at = (a: number) => `rgba(${r * 255},${g * 255},${b * 255},${a})`;
  shade.addColorStop(0, at(1));
  shade.addColorStop(0.18, at(0.6));
  shade.addColorStop(0.5, at(0.16));
  shade.addColorStop(1, at(0));
  pen.fillStyle = shade;
  pen.fillRect(0, 0, 128, 128);
  return texture(canvas);
}

/** The sign on a special stone. */
function sign(text: string, color: string): Texture {
  const [canvas, pen] = paper(128);
  pen.font = "900 78px 'Archivo Variable', Archivo, sans-serif";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillStyle = color;
  pen.fillText(text, 62, 70);
  return texture(canvas);
}

function pond(water: Texture): Mesh[] {
  const surface = new CircleGeometry(1, 64);
  const at = surface.getAttribute("position");
  for (let i = 1; i < at.count; i++) {
    const a = Math.atan2(at.getY(i), at.getX(i));
    const bend = (v: number) => Math.sign(v) * Math.abs(v) ** 0.7;
    const wave = 1 + Math.sin(a * 5) * 0.025;
    at.setXY(i, bend(Math.cos(a)) * POND.x * wave, bend(Math.sin(a)) * POND.z * wave);
  }
  surface.rotateX(-Math.PI / 2);
  const pool = new Mesh(surface, new MeshStandardMaterial({ map: water, roughness: 0.14 }));
  pool.position.y = 0.03;
  pool.receiveShadow = true;
  const rng = createRng(21);
  const count = 74;
  const rim = new InstancedMesh(
    new IcosahedronGeometry(0.17, 1),
    new MeshStandardMaterial({ roughness: 0.85, flatShading: true }),
    count,
  );
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const color = new Color();
  for (let i = 0; i < count; i++) {
    const k = 1 + (((i / count) * 64) | 0);
    const size = randRange(rng, 0.8, 1.45);
    turn.setFromAxisAngle(UP, rand(rng) * TAU);
    matrix.compose(
      new Vector3(at.getX(k) * 1.015, 0.03, at.getZ(k) * 1.03),
      turn,
      new Vector3(size * 1.2, size * 0.75, size),
    );
    rim.setMatrixAt(i, matrix);
    rim.setColorAt(i, color.set("#7f9390").multiplyScalar(randRange(rng, 0.6, 1)));
  }
  rim.receiveShadow = true;
  return [pool, rim];
}

function stones(path: readonly Stone[], start: number): (Mesh | InstancedMesh)[] {
  const slab = new CylinderGeometry(0.47, 0.53, 0.16, 18, 1).translate(0, 0.02, 0);
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const color = new Color();
  const rng = createRng(13);
  const many = (geometry: BufferGeometry, material: MeshStandardMaterial | MeshBasicMaterial, spots: number[]) => {
    const mesh = new InstancedMesh(geometry, material, Math.max(1, spots.length));
    mesh.count = spots.length;
    spots.forEach((n, i) => {
      const { x, z } = STONES[n] as { x: number; z: number };
      mesh.setMatrixAt(i, matrix.makeTranslation(x, 0, z));
    });
    mesh.receiveShadow = true;
    return mesh;
  };
  const all = path.map((_, i) => i).filter((i) => i >= start && i < RULES.goal);
  const of = (kind: Stone) => all.filter((i) => path[i] === kind && i > start);

  const slabs = many(slab, new MeshStandardMaterial({ roughness: 0.75 }), all);
  all.forEach((n, i) => {
    const { x, z } = STONES[n] as { x: number; z: number };
    turn.setFromAxisAngle(UP, rand(rng) * TAU);
    slabs.setMatrixAt(
      i,
      matrix.compose(
        new Vector3(x, 0, z),
        turn,
        new Vector3(randRange(rng, 0.94, 1.06), 1, randRange(rng, 0.94, 1.06)),
      ),
    );
    slabs.setColorAt(i, color.set(n === start ? "#f0dfb4" : "#a9b8b0").multiplyScalar(randRange(rng, 0.82, 1)));
  });

  const painted = (roughness: number) => new MeshStandardMaterial({ vertexColors: true, roughness });
  const cap = many(
    merge([
      tint(new SphereGeometry(0.56, 24, 8, 0, TAU, 0, Math.PI / 2).scale(1, 0.36, 1), "#d9774a", 0, 0.08, 0),
      ...Array.from({ length: 7 }, (_, i) =>
        tint(
          new SphereGeometry(0.075, 7, 4).scale(1, 0.4, 1),
          "#fbeed2",
          Math.cos((i / 7) * TAU) * 0.44,
          0.2,
          Math.sin((i / 7) * TAU) * 0.44,
        ),
      ),
    ]),
    painted(0.35),
    of("toadstool"),
  );
  const slick = many(
    merge([
      tint(new SphereGeometry(0.5, 22, 6, 0, TAU, 0, Math.PI / 2).scale(1.05, 0.12, 0.98), "#93b83c", 0, 0.09, 0),
      ...[
        [0.5, 0.2, 0.13],
        [-0.48, -0.2, 0.15],
        [-0.2, 0.5, 0.11],
        [0.3, -0.46, 0.1],
      ].map(([x, z, r]) =>
        tint(new SphereGeometry(r, 12, 6).scale(1, 0.4, 1), "#a9cc4c", x as number, 0.05, z as number),
      ),
    ]),
    painted(0.08),
    of("slime"),
  );
  const lamp = many(
    merge([
      tint(new CylinderGeometry(0.06, 0.09, 0.22, 8), "#8f9a94", 0, 0.2, -0.42),
      tint(new CylinderGeometry(0.2, 0.17, 0.06, 6), "#8f9a94", 0, 0.33, -0.42),
      tint(new ConeGeometry(0.29, 0.17, 6), "#7d8a86", 0, 0.66, -0.42),
    ]),
    painted(0.8),
    of("lantern"),
  );
  lamp.castShadow = true;
  const flame = many(
    new CylinderGeometry(0.135, 0.135, 0.22, 6).translate(0, 0.47, -0.42),
    new MeshBasicMaterial({ color: "#ffd37a" }),
    of("lantern"),
  );
  const halo = many(
    new PlaneGeometry(2.1, 2.1).rotateX(-Math.PI / 2).translate(0, 0.12, -0.1),
    new MeshBasicMaterial({
      map: softDot("#ffb95a"),
      transparent: true,
      opacity: 0.75,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
    of("lantern"),
  );
  const label = (text: string, ink: string, y: number, kind: Stone) =>
    many(
      new PlaneGeometry(0.8, 0.8).rotateX(-Math.PI / 2 + 0.25).translate(0, y, 0),
      new MeshBasicMaterial({ map: sign(text, ink), transparent: true, depthWrite: false }),
      of(kind),
    );
  return [
    slabs,
    cap,
    slick,
    lamp,
    flame,
    halo,
    label(`+${RULES.toadstool}`, "#3a1508", 0.32, "toadstool"),
    label(`−${RULES.slime}`, "#1f2f08", 0.24, "slime"),
  ];
}

function lily(): Group {
  const group = new Group();
  const leaf = new Mesh(
    new CylinderGeometry(1.12, 1.06, 0.06, 36, 1, false, 0.2, TAU - 0.4),
    new MeshStandardMaterial({ color: "#58a06c", roughness: 0.45 }),
  );
  leaf.rotation.y = -0.9;
  leaf.receiveShadow = true;
  const petal = () => new SphereGeometry(0.34, 10, 6).scale(1.35, 0.22, 0.62);
  const petals: BufferGeometry[] = [];
  for (const [count, tilt, far, color] of [
    [10, 0.25, 0.62, "#e8b7c8"],
    [8, 0.6, 0.42, "#f6d9e2"],
  ] as const)
    for (let i = 0; i < count; i++)
      petals.push(
        tint(
          petal()
            .rotateZ(tilt)
            .translate(far, 0.16 + tilt * 0.12, 0)
            .rotateY((i / count) * TAU + tilt),
          color,
        ),
      );
  petals.push(tint(new SphereGeometry(0.24, 14, 8).scale(1, 0.4, 1), "#ffd35c", 0, 0.14, 0));
  const flower = new Mesh(
    merge(petals),
    new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, emissive: "#c98a9c", emissiveIntensity: 0.35 }),
  );
  flower.castShadow = true;
  group.add(leaf, flower);
  group.position.set(LILY.x, 0.06, LILY.z);
  return group;
}

/** Grass, ferns and flowers wherever there is no path and no water. */
function plants(rng: { s: number }, quality: Quality): InstancedMesh[] {
  const clear = (x: number, z: number, gap: number) =>
    (Math.abs(x) / (POND.x + 0.5)) ** 3 + (Math.abs(z) / (POND.z + 0.45)) ** 3 > 1 &&
    STONES.every((s) => Math.hypot(s.x - x, s.z - z) > gap);
  const spread = (count: number, gap: number, wide: number, deep: number): [number, number][] => {
    const spots: [number, number][] = [];
    for (let tries = 0; spots.length < count && tries < count * 30; tries++) {
      const x = randRange(rng, -wide, wide);
      const z = randRange(rng, -deep, deep);
      if (clear(x, z, gap)) spots.push([x, z]);
    }
    return spots;
  };
  const blade = (lean: number, turn: number, height: number) =>
    new ConeGeometry(0.035, height, 3, 1, true)
      .translate(0, height / 2, 0)
      .rotateZ(lean)
      .rotateY(turn);
  const tuft = merge([0, 1, 2, 3, 4].map((i) => tint(blade(0.42, i * 1.26, 0.3 + (i % 3) * 0.06), "#ffffff")));
  const fern = merge(
    Array.from({ length: 9 }, (_, i) =>
      tint(
        new SphereGeometry(0.5, 6, 4)
          .scale(1, 0.09, 0.2)
          .translate(0.45, 0, 0)
          .rotateZ(0.5 + (i % 3) * 0.16)
          .rotateY((i / 9) * TAU),
        i % 2 ? "#ffffff" : "#c8dccb",
      ),
    ),
  );
  const flower = merge([
    ...[0, 1, 2, 3, 4].map((i) =>
      tint(
        new SphereGeometry(0.07, 5, 3)
          .scale(1.2, 0.4, 0.8)
          .translate(0.09, 0.22, 0)
          .rotateY((i / 5) * TAU),
        "#ffffff",
      ),
    ),
    tint(new SphereGeometry(0.045, 6, 4), "#ffcf5a", 0, 0.24, 0),
  ]);
  const plant = (geometry: BufferGeometry, spots: [number, number][], shades: string[], low: number, high: number) => {
    const mesh = new InstancedMesh(
      geometry,
      new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
      spots.length,
    );
    const matrix = new Matrix4();
    const turn = new Quaternion();
    const color = new Color();
    spots.forEach(([x, z], i) => {
      const size = randRange(rng, low, high);
      turn.setFromAxisAngle(UP, rand(rng) * TAU);
      mesh.setMatrixAt(i, matrix.compose(new Vector3(x, 0, z), turn, new Vector3(size, size, size)));
      mesh.setColorAt(i, color.set(shades[i % shades.length] as string));
    });
    mesh.receiveShadow = true;
    return mesh;
  };
  const many = { best: 1, high: 1, medium: 0.6, low: 0.35 }[quality];
  const edge = spread(200, 1.25, 11.5, 7).filter(([x, z]) => Math.abs(x) > 9.4 || z < -5.4 || z > 5.5);
  const ferns = plant(fern, edge.slice(0, 60), ["#2f7350", "#3d8a5a", "#246048"], 0.8, 1.5);
  ferns.castShadow = true;
  return [
    plant(tuft, spread(Math.round(900 * many), 0.62, 11, 6.6), ["#3f8a58", "#54a066", "#2f7450"], 0.6, 1.15),
    ferns,
    plant(flower, spread(Math.round(90 * many), 0.66, 10.5, 6), ["#cfe0f2", "#e6d3ee", "#f2ead0"], 0.8, 1.2),
  ];
}
