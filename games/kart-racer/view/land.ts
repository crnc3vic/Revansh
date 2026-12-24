import { createRng, type Rng, rand, randRange } from "@gamerr/kit";
import type { Steps } from "@gamerr/kit/stage";
import {
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three";
import type { Obstacle } from "../sim/index.ts";
import { AFTER, BEFORE, GAP, type Road, sample, VERGE } from "../sim/roads.ts";
import { RULES } from "../sim/rules.ts";
import type { Look } from "./looks.ts";
import { place } from "./place.ts";
import { merge, tint } from "./shapes.ts";

export const HAZE: [near: number, far: number] = [110, 430];
/** The road is cut into pieces of this length, so that only what is ahead gets drawn. */
const PIECE = 120;
const ACROSS = [0, 5, 13, 24, 38, 56, 80, 112];
const GORGE = 16;

export interface Land {
  root: Group;
  /** Moves with the camera. */
  sky: Group;
  /** Puts the obstacles on the road, once. They are drawn by lot when the karts line up. */
  lay(obstacles: readonly Obstacle[]): void;
  /** Hides what is behind the camera, or so far away that only haze is left of it. */
  show(camera: number, obstacles: readonly Obstacle[]): void;
}

/** Height of the land beside the road, `out` units away from the wall. One side climbs and the other falls. */
type Height = (s: number, side: number, out: number) => number;

function heights(rng: Rng, sea: boolean): Height {
  const w = Array.from({ length: 6 }, () => [randRange(rng, 0.012, 0.06), randRange(rng, 0.03, 0.12), rand(rng) * 7]);
  const turn = rand(rng) * 6;
  return (s, side, out) => {
    if (out <= 0) return 0;
    // At the coast the sea stays on the right.
    const lean = sea ? -0.75 * side + 0.15 * Math.sin(s * 0.007) : side * Math.sin(s * 0.0045 + turn) * 1.1;
    let bumps = 0;
    for (const [a, b, c] of w as [number, number, number][]) bumps += Math.sin(s * a + out * side * b + c);
    const rise = lean > 0 ? lean * 34 * (1 - Math.exp(-out / 55)) : lean * 26 * (1 - Math.exp(-out / 30));
    return rise + bumps * Math.min(1, out / 30) * (lean > 0 ? 2.1 : 1.1) - 0.4;
  };
}

export const inGorge = (road: Road, s: number) =>
  road.leaps.some((leap) => s > leap + 2.5 && s < leap + RULES.leapGap + 0.5);

/** Distances from the start line at which the land gets a row of points. The edges of gorges are sharp. */
function rows(road: Road, from: number, to: number): number[] {
  const out: number[] = [];
  for (let s = from; s <= to; s += 6) out.push(s);
  for (const leap of road.leaps)
    for (const edge of [leap + 2.4, leap + 2.6, leap + RULES.leapGap + 0.4, leap + RULES.leapGap + 0.6])
      if (edge > from && edge < to) out.push(edge);
  return out.sort((a, b) => a - b);
}

const HAZE_GLSL = `
  uniform vec3 haze; uniform vec2 far; varying float away;
  vec3 fade(vec3 c) { float f = clamp((away - far.x) / (far.y - far.x), 0.0, 1.0); return mix(c, haze, f * (2.0 - f)); }`;

function landMaterial(look: Look): ShaderMaterial {
  return new ShaderMaterial({
    side: DoubleSide,
    uniforms: {
      haze: { value: new Color(look.haze) },
      far: { value: HAZE },
      bands: { value: look.bands.map((c) => new Color(c)) },
      shade: { value: new Color(look.shade) },
    },
    vertexShader: `
      attribute float level; varying float h; varying vec3 at; varying float away; varying float lit;
      void main() {
        h = level; at = position;
        lit = dot(normal, normalize(vec3(-0.3, 0.62, -0.72)));
        vec4 v = modelViewMatrix * vec4(position, 1.0); away = -v.z; gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `
      uniform vec3 bands[5]; uniform vec3 shade; varying float h; varying vec3 at; varying float lit;
      ${HAZE_GLSL}
      void main() {
        float n = h + sin(at.x * 0.11 + sin(at.z * 0.07) * 2.0) * 1.3 + sin(at.z * 0.13 + at.x * 0.05) * 1.2;
        vec3 c = bands[0];
        c = mix(c, bands[1], step(-9.0, n));
        c = mix(c, bands[2], step(-1.5, n));
        c = mix(c, bands[3], step(9.0, n));
        c = mix(c, bands[4], step(20.0, n));
        float s = step(lit + sin(at.x * 0.3 + at.z * 0.23) * 0.05, 0.42);
        c = mix(c, mix(c, shade, 0.42), s);
        gl_FragColor = vec4(fade(c), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

function roadMaterial(look: Look): ShaderMaterial {
  return new ShaderMaterial({
    side: DoubleSide,
    uniforms: {
      haze: { value: new Color(look.haze) },
      far: { value: HAZE },
      road: { value: new Color(look.road) },
      line: { value: new Color(look.line) },
      verge: { value: new Color(look.verge) },
      wall: { value: new Color(look.wall) },
    },
    // way.x is the distance to the edge of the road, negative on the road. way.y is s, way.z is d.
    vertexShader: `
      attribute vec3 way; varying vec3 w; varying float away;
      void main() {
        w = way; vec4 v = modelViewMatrix * vec4(position, 1.0); away = -v.z; gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `
      uniform vec3 road, line, verge, wall; varying vec3 w;
      ${HAZE_GLSL}
      void main() {
        float wide = fwidth(w.x) + 0.001;
        float patchy = sin(w.y * 0.21 + sin(w.z * 0.6) * 1.4) + sin(w.y * 0.057 + w.z * 0.35);
        vec3 c = mix(road, road * 0.86, step(0.7, patchy));
        float dash = step(0.5, fract(w.y / 14.0)) * (1.0 - smoothstep(0.2, 0.2 + fwidth(w.z), abs(w.z)));
        c = mix(c, line, dash * 0.8);
        c = mix(c, line, smoothstep(-0.75 - wide, -0.75, w.x));
        c = mix(c, mix(verge, verge * 0.84, step(0.3, sin(w.y * 0.5) + sin(w.y * 0.17 + w.x))), step(0.0, w.x));
        // The wall is painted in blocks. It is the best sign of speed in the picture.
        c = mix(c, mix(wall, verge * 0.7, step(0.5, fract(w.y / 12.0))), step(${VERGE.toFixed(1)} + 0.01, w.x));
        gl_FragColor = vec4(fade(c), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

function landPiece(road: Road, height: Height, from: number, to: number, material: ShaderMaterial): Mesh {
  const list = rows(road, from, to);
  const position: number[] = [];
  const level: number[] = [];
  const index: number[] = [];
  const at = new Vector3();
  const cols = ACROSS.length * 2;
  list.forEach((s, r) => {
    const half = sample(road.half, s) + VERGE + 0.7;
    const gorge = inGorge(road, s);
    for (const side of [-1, 1]) {
      const reach = side < 0 ? [...ACROSS].reverse() : ACROSS;
      for (const out of reach) {
        const h = height(s, side, out) - (gorge ? GORGE + out * 0.1 : 0);
        place(road, s, side * (half + out), h, at);
        position.push(at.x, at.y, at.z);
        level.push(gorge ? -45 : h);
      }
    }
    if (r === 0) return;
    for (let c = 0; c + 1 < cols; c++) {
      // The road covers the gap in the middle, except in a gorge.
      const middle = c === ACROSS.length - 1;
      if (middle && !(gorge && inGorge(road, list[r - 1] as number))) continue;
      const a = (r - 1) * cols + c;
      const b = r * cols + c;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  });
  return finish(position, { level: [level, 1] }, index, material);
}

function roadPiece(road: Road, from: number, to: number, material: ShaderMaterial): Mesh {
  const list = rows(road, from, to);
  const position: number[] = [];
  const way: number[] = [];
  const index: number[] = [];
  const at = new Vector3();
  const cols = 11;
  list.forEach((s, r) => {
    const half = sample(road.half, s);
    const gorge = inGorge(road, s);
    const out = half + VERGE;
    const line: [d: number, h: number, edge: number][] = [
      [-out - 0.7, -3, 9],
      [-out - 0.7, 0.8, 9],
      [-out, 0.8, 9],
      [-out, 0, VERGE],
      [-half, 0, 0],
      [0, 0, -half],
      [half, 0, 0],
      [out, 0, VERGE],
      [out, 0.8, 9],
      [out + 0.7, 0.8, 9],
      [out + 0.7, -3, 9],
    ];
    for (const [d, h, edge] of line) {
      place(road, s, d, h, at);
      position.push(at.x, at.y, at.z);
      way.push(edge, s, d);
    }
    if (r === 0 || gorge || inGorge(road, list[r - 1] as number)) return;
    for (let c = 0; c + 1 < cols; c++) {
      const a = (r - 1) * cols + c;
      const b = r * cols + c;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  });
  return finish(position, { way: [way, 3] }, index, material);
}

function finish(
  position: number[],
  extra: Record<string, [number[], number]>,
  index: number[],
  material: ShaderMaterial,
): Mesh {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  for (const [name, [values, size]] of Object.entries(extra))
    geometry.setAttribute(name, new BufferAttribute(new Float32Array(values), size));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return new Mesh(geometry, material);
}

export function treeShape(look: Look): BufferGeometry {
  const [light, dark] = look.leaf;
  const trunk = (h: number, r: number) =>
    tint(new CylinderGeometry(r * 0.7, r, h, 6).translate(0, h / 2, 0), look.trunk);
  switch (look.tree) {
    case "pine":
      return merge([
        trunk(2, 0.4),
        ...[
          [2.6, 3.6, 3],
          [2, 3.2, 5.1],
          [1.3, 2.8, 7],
        ].map(([r, h, y]) => tint(new ConeGeometry(r, h, 9).translate(0, y as number, 0), light, dark)),
      ]);
    case "parasol":
      return merge([
        trunk(6, 0.42),
        tint(new SphereGeometry(3.3, 12, 7).scale(1, 0.42, 1).translate(0, 6.6, 0), light, dark),
        tint(new SphereGeometry(2, 10, 6).scale(1, 0.5, 1).translate(1.2, 7.6, 0.6), light, dark),
      ]);
    case "cypress":
      return merge([
        trunk(1.4, 0.3),
        tint(new SphereGeometry(1.35, 9, 10).scale(1, 3.9, 1).translate(0, 6, 0), light, dark),
      ]);
  }
}

function houseShape(look: Look): BufferGeometry {
  const night = look.obstacle === "pumpkin";
  const [wall, side, roof, roofDark] = night
    ? ["#7a4a78", "#4d2f63", "#33204f", "#231540"]
    : look.obstacle === "barrel"
      ? ["#fffdf4", "#bcd0d8", "#e0693f", "#b34a35"]
      : ["#f7ead0", "#c9ac8e", "#a8442f", "#77302c"];
  const pane = night ? "#ffc45e" : "#3c4a5c";
  const top = new CylinderGeometry(0.01, 4.3, 2.6, 4).rotateY(Math.PI / 4).scale(1.05, 1, 0.9);
  return merge([
    tint(new BoxGeometry(5.6, 4.6, 4.6).translate(0, 1.3, 0), wall, side),
    tint(top.translate(0, 4.9, 0), roof, roofDark),
    ...[-1.4, 1.4].flatMap((v) => [
      tint(new BoxGeometry(0.1, 1.2, 0.9).translate(-2.82, 2, v), pane),
      tint(new BoxGeometry(0.9, 1.2, 0.1).translate(v, 2, 2.32), pane),
      tint(new BoxGeometry(0.9, 1.2, 0.1).translate(v, 2, -2.32), pane),
    ]),
  ]);
}

export function obstacleShape(look: Look): BufferGeometry {
  switch (look.obstacle) {
    case "bale":
      return merge([
        tint(
          new CylinderGeometry(1.35, 1.35, 2.5, 14).rotateX(Math.PI / 2).translate(0, 1.35, 0),
          "#f0b93f",
          "#b97a2c",
        ),
        ...[-0.7, 0.7].map((z) => tint(new TorusGeometry(1.37, 0.09, 4, 16).translate(0, 1.35, z), "#8a4a2c")),
      ]);
    case "barrel":
      return merge([
        tint(new CylinderGeometry(1.05, 1.05, 2.4, 14).translate(0, 1.2, 0), "#e8553a", "#a7323a"),
        ...[0.35, 1.2, 2.05].map((y) => tint(new CylinderGeometry(1.13, 1.13, 0.24, 14).translate(0, y, 0), "#fffaf0")),
      ]);
    case "pumpkin":
      return merge([
        ...[0, 1, 2, 3, 4].map((i) => {
          const a = (i / 5) * Math.PI * 2;
          const slice = new SphereGeometry(0.95, 10, 8).scale(1, 1.05, 1);
          return tint(slice.translate(Math.cos(a) * 0.6, 1.05, Math.sin(a) * 0.6), "#ff9b2f", "#d2592b");
        }),
        tint(new CylinderGeometry(0.14, 0.22, 0.7, 6).translate(0, 2.2, 0), "#6fae5c"),
      ]);
  }
}

/** Everything that stands still: road, land, trees, houses, obstacles, sky. */
export function* buildLand(road: Road, look: Look, rich: boolean): Steps<Land> {
  const root = new Group();
  const rng = createRng(road.length + look.haze.charCodeAt(1) * 97);
  const sea = look.obstacle === "barrel";
  const height = heights(rng, sea);
  const land = landMaterial(look);
  const tar = roadMaterial(look);
  const print = new MeshBasicMaterial({ vertexColors: true });
  const dark = new MeshBasicMaterial({ color: look.shadow, transparent: true, opacity: 0.34, depthWrite: false });
  const tree = treeShape(look);
  const house = houseShape(look);
  const disc = new CircleGeometry(1, 14).rotateX(-Math.PI / 2);
  const lamp = tint(new SphereGeometry(0.62, 10, 8), "#ffe08a", "#ff9d3c");
  const pole = merge([tint(new CylinderGeometry(0.12, 0.16, 7).translate(0, 3.5, 0), look.trunk)]);
  const sign = merge([
    tint(new BoxGeometry(0.25, 2.6, 0.25).translate(0, 0.3, 0), look.trunk),
    tint(new BoxGeometry(0.2, 1.5, 2.4).translate(-0.15, 1.7, 0), look.line, look.line),
    tint(new BoxGeometry(0.05, 0.9, 1.6).translate(-0.28, 1.7, 0), "#e0523a"),
  ]);
  yield;

  const end = road.length + AFTER - 10;
  const at = new Vector3();
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const slope = new Vector3();
  const size = new Vector3();
  let piece = new Group();
  const pieces: { from: number; group: Group }[] = [];
  const put = (geometry: BufferGeometry, material: MeshBasicMaterial, all: Matrix4[]) => {
    if (all.length === 0) return;
    const mesh = new InstancedMesh(geometry, material, all.length);
    for (const [i, m] of all.entries()) mesh.setMatrixAt(i, m);
    mesh.computeBoundingSphere();
    piece.add(mesh);
  };

  for (let from = -BEFORE + GAP; from < end; from += PIECE) {
    const to = Math.min(from + PIECE, end);
    piece = new Group();
    pieces.push({ from, group: piece });
    root.add(piece);
    piece.add(landPiece(road, height, from, to, land));
    yield;
    piece.add(roadPiece(road, from, to, tar));
    yield;
    const trees: Matrix4[] = [];
    const houses: Matrix4[] = [];
    const shadows: Matrix4[] = [];
    const lamps: Matrix4[] = [];
    const poles: Matrix4[] = [];
    const signs: Matrix4[] = [];
    const stand = (list: Matrix4[], s: number, side: number, out: number, tall: number, foot: number) => {
      const half = sample(road.half, s) + VERGE + 0.7;
      const h = height(s, side, out);
      const beyond = height(s, side, out + 4);
      const along = height(s + 4, side, out);
      const a = sample(road.angle, s);
      place(road, s, side * (half + out), h - 0.2, at);
      matrix.compose(at, turn.setFromAxisAngle(up, rand(rng) * 6.3), size.setScalar(tall));
      list.push(matrix.clone());
      // The shadow lies on the slope, a little to the side of the sun.
      const climb = (sample(road.y, s + 4) - sample(road.y, s)) / 4 + (along - h) / 4;
      const tilt = ((beyond - h) / 4) * side;
      slope.set(-climb * Math.cos(a) + tilt * Math.sin(a), 1, -climb * Math.sin(a) - tilt * Math.cos(a)).normalize();
      at.addScaledVector(slope, 0.5);
      at.x += foot * 0.6;
      at.z += foot * 0.7;
      matrix.compose(at, turn.setFromUnitVectors(up, slope), size.set(foot * 1.5, 1, foot * 1.1));
      if (rich) shadows.push(matrix.clone());
    };
    for (let i = 0; i < (rich ? 42 : 24); i++) {
      const s = randRange(rng, from, to);
      const side = rand(rng) < 0.5 ? -1 : 1;
      const out = 3 + rand(rng) ** 1.7 * 85;
      if (road.leaps.some((l) => Math.abs(s - l - 12) < 20)) continue;
      if (sea && height(s, side, out) < -9) continue;
      // Trees stand in groups.
      if (Math.sin(s * 0.05 + side * 2) + Math.sin(s * 0.021 + out * 0.09) < -0.35) continue;
      stand(trees, s, side, out, randRange(rng, 0.75, 1.5), 2.2);
    }
    for (let i = 0; i < 2; i++) {
      const s = randRange(rng, from, to);
      const side = rand(rng) < 0.5 ? -1 : 1;
      const out = randRange(rng, 9, 30);
      if (height(s, side, out) < -8 || road.leaps.some((l) => Math.abs(s - l - 12) < 25)) continue;
      stand(houses, s, side, out, randRange(rng, 1, 1.5), 4);
    }
    if (look.obstacle === "pumpkin") {
      // Strings of lanterns across the road.
      for (let s = Math.ceil(from / 80) * 80; s < to; s += 80) {
        if (inGorge(road, s) || road.gates.some((g) => Math.abs(g - s) < 25)) continue;
        const half = sample(road.half, s) + VERGE + 0.4;
        for (const side of [-1, 1]) poles.push(new Matrix4().setPosition(place(road, s, side * half, 0, at)));
        for (let k = -3; k <= 3; k++) {
          const share = k / 3.4;
          lamps.push(new Matrix4().setPosition(place(road, s, share * half, 6.7 - (1 - share * share) * 1.3, at)));
        }
      }
    }
    for (const leap of road.leaps) {
      if (leap < from || leap >= to) continue;
      for (const back of [2, 14, 26])
        for (const side of [-1, 1]) {
          const half = sample(road.half, leap - back) + VERGE;
          place(road, leap - back, side * (half - 0.4), 1.2, at);
          matrix.compose(at, turn.setFromAxisAngle(up, -sample(road.angle, leap - back)), size.setScalar(1.25));
          signs.push(matrix.clone());
        }
    }
    put(tree, print, trees);
    put(house, print, houses);
    put(disc, dark, shadows);
    put(lamp, print, lamps);
    put(pole, print, poles);
    put(sign, print, signs);
    yield;
  }

  const shape = obstacleShape(look);
  const things: Mesh[] = [];
  const lay = ({ s, d }: Obstacle, i: number) => {
    const mesh = new Mesh(shape, print);
    place(road, s, d, 0, mesh.position);
    mesh.rotation.y = -sample(road.angle, s) + (i % 5) * 0.2;
    mesh.scale.setScalar(1.1);
    const foot = new Mesh(disc, dark);
    foot.scale.set(1.9, 1, 1.5);
    foot.position.set(0.7, 0.06, 0.8);
    mesh.add(foot);
    root.add(mesh);
    things.push(mesh);
  };

  return {
    root,
    sky: buildSky(look, rng, sea),
    lay: (obstacles) => obstacles.forEach(lay),
    show(camera, stand) {
      for (const { from, group } of pieces) group.visible = from + PIECE > camera - 10 && from < camera + HAZE[1];
      things.forEach((thing, i) => {
        const { s, hit } = stand[i] as Obstacle;
        thing.visible = !hit && s > camera - 10 && s < camera + 300;
      });
    },
  };
}

/** A graded sky, a ringed sun, three rows of mountains and the haze below. It never gets nearer. */
function buildSky(look: Look, rng: Rng, sea: boolean): Group {
  const sky = new Group();
  const dome = new Mesh(
    new SphereGeometry(900, 24, 16),
    new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      uniforms: {
        top: { value: new Color(look.skyTop) },
        low: { value: new Color(look.skyLow) },
        sun: { value: new Color(look.sun) },
        at: { value: new Vector3(Math.cos(look.sunAt[0]), look.sunAt[1], Math.sin(look.sunAt[0])).normalize() },
        size: { value: look.sunAt[2] },
      },
      vertexShader: `varying vec3 p;
        void main() { p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec3 top, low, sun, at; uniform float size; varying vec3 p;
        void main() {
          vec3 d = normalize(p);
          float h = clamp(d.y / 0.42, 0.0, 1.0);
          // The sky is printed in steps, softened a little.
          float stepped = floor(h * 7.0) / 7.0;
          vec3 c = mix(low, top, mix(stepped, h, 0.35));
          float far = distance(d, at) / size;
          c = mix(c, sun, 0.16 * step(far, 2.6) + 0.22 * step(far, 1.7));
          c = mix(c, sun, step(far, 1.0));
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  dome.renderOrder = -10;
  sky.add(dome);
  look.ridges.forEach((color, row) => {
    const radius = 820 - row * 60;
    const tall = [120, 82, 46][row] as number;
    const count = 220;
    const position: number[] = [];
    const index: number[] = [];
    const phase = Array.from({ length: 7 }, () => rand(rng) * 7);
    for (let i = 0; i <= count; i++) {
      const a = (i / count) * Math.PI * 2;
      let h = 0;
      // Sharp folds for mountains. Whole numbers of waves close the circle.
      [5, 9, 14, 23, 37].forEach((n, k) => {
        h += (1 - Math.abs(Math.sin(a * n * 0.5 + (phase[k] as number)))) / (1 + k * 0.9);
      });
      if (sea) h *= 0.35 + 0.3 * Math.max(0, -Math.sin(a - 0.4));
      const y = (i === count ? (position[1] as number) : h * tall * 0.42 - 6) as number;
      position.push(Math.cos(a) * radius, y, Math.sin(a) * radius, Math.cos(a) * radius, -120, Math.sin(a) * radius);
      if (i > 0) index.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2, i * 2 + 1, i * 2 - 1);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
    geometry.setIndex(index);
    const ridge = new Mesh(geometry, new MeshBasicMaterial({ color, side: DoubleSide, fog: false, depthWrite: false }));
    ridge.renderOrder = -9 + row;
    sky.add(ridge);
  });
  const floor = new Mesh(
    new CircleGeometry(880, 40).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ color: look.floor }),
  );
  // Below the camera, and so a little below the road.
  floor.position.y = sea ? -20 : -25;
  sky.add(floor);
  return sky;
}
