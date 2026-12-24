import { createRng, mix, type Rng, rand, randRange } from "@gamerr/kit";
import {
  type BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  TorusGeometry,
} from "three";
import type { Ledge, Roof } from "../sim/roofs.ts";
import type { Text } from "../text/en.ts";
import { CREAM, type Hour, INK } from "./palette.ts";
import { bar, block, merge, tint } from "./shapes.ts";

const FRONT = 2.3;
const BACK = -3.4;
const DEPTH = FRONT - BACK;
const MIDDLE = (FRONT + BACK) / 2;
const STREET = -15;

/** Moves the washing. Shared by all cloth of one roof. */
export interface Weather {
  uTime: { value: number };
  uWind: { value: number };
  uUp: { value: number };
}

const mixed = (a: string, b: string, t: number) => `#${new Color(a).lerp(new Color(b), t).getHexString()}`;

/** Colours the lower part of a geometry, as if it stood in haze. */
function sink(geometry: BufferGeometry, haze: string, from: number, to: number): BufferGeometry {
  const at = geometry.getAttribute("position");
  const colors = geometry.getAttribute("color");
  const h = new Color(haze);
  for (let i = 0; i < at.count; i++) {
    const t = Math.min(1, Math.max(0, (from - at.getY(i)) / (from - to)));
    colors.setXYZ(
      i,
      colors.getX(i) + (h.r - colors.getX(i)) * t,
      colors.getY(i) + (h.g - colors.getY(i)) * t,
      colors.getZ(i) + (h.b - colors.getZ(i)) * t,
    );
  }
  return geometry;
}

export function buildTown(roof: Roof, hour: Hour, index: number, weather: Weather, text: Text): Group {
  const rng = createRng(40 + index);
  const group = new Group();
  const solid: BufferGeometry[] = [];
  const glow: BufferGeometry[] = [];
  for (const l of roof.ledges) if (l.kind === "house") house(l, hour, rng, solid, glow, index);
  for (const v of roof.vents) chimney(v.x, v.y, hour, solid, glow);
  for (const l of roof.ledges) if (l.kind === "plank") plank(l, roof, solid);
  const walls = new Mesh(
    merge(solid.map((g) => sink(g, hour.haze, -4, -13))),
    new MeshLambertMaterial({ vertexColors: true }),
  );
  walls.castShadow = walls.receiveShadow = true;
  const lights = new Mesh(merge(glow), new MeshBasicMaterial({ vertexColors: true }));
  group.add(walls, lights, washing(roof, rng, weather), distance(hour, rng), sky(hour), mist(hour));
  if (index === 0) group.add(sign(text.bakery));
  return group;
}

function house(l: Ledge, hour: Hour, rng: Rng, solid: BufferGeometry[], glow: BufferGeometry[], index: number): void {
  const w = l.half * 2;
  const height = l.y - STREET;
  const tone = mixed(hour.wall, hour.wallLow, rand(rng) * 0.5);
  solid.push(block(tone, l.x, l.y - 0.6 - height / 2, MIDDLE, w - 0.5, height, DEPTH - 0.5));
  // The top: a pale edge that says "you can stand here", and tiles behind it.
  solid.push(block(hour.trim, l.x, l.y - 0.2, FRONT - 0.25, w + 0.5, 0.4, 0.55));
  solid.push(block(hour.trim, l.x, l.y - 0.62, FRONT - 0.4, w + 0.1, 0.45, 0.5));
  for (const side of [-1, 1])
    solid.push(block(hour.trim, l.x + side * (l.half + 0.05), l.y - 0.2, MIDDLE, 0.4, 0.4, DEPTH));
  const rows = 5;
  const columns = Math.round(w / 0.9);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < columns; c++) {
      const color = mixed(hour.tile, hour.tileDark, mix(index, r, c));
      const size = (w - 0.3) / columns;
      const z = BACK + 0.5 + (r * (DEPTH - 0.8)) / rows + 0.45;
      const tile = new PlaneGeometry(size - 0.07, (DEPTH - 0.8) / rows - 0.07).rotateX(-Math.PI / 2);
      solid.push(tint(tile, color, l.x - w / 2 + 0.15 + (c + 0.5) * size, l.y + 0.004 - mix(c, r) * 0.003, z));
    }
  solid.push(block(mixed(hour.tileDark, INK, 0.4), l.x, l.y - 0.13, MIDDLE, w - 0.2, 0.24, DEPTH - 0.6));
  // Brackets under the edge.
  const brackets = Math.round(w / 1.6);
  for (let i = 0; i <= brackets; i++)
    solid.push(
      block(hour.trim, l.x - l.half + 0.5 + (i * (w - 1)) / brackets, l.y - 1.1, FRONT - 0.2, 0.22, 0.55, 0.45),
    );
  const across = Math.max(1, Math.round((w - 1) / 3.4));
  for (let floor = 0; floor < 3; floor++)
    for (let i = 0; i < across; i++) {
      const x = l.x + ((i + 0.5) / across - 0.5) * (w - 1);
      const y = l.y - 3.4 - floor * 4;
      if (index === 2 && w > 10 && floor === 0) continue;
      if (index === 0 && floor === 0 && Math.abs(x) < 4.5) continue;
      pane(x, y, hour, rng, solid, glow);
    }
  if (index === 2 && w > 10) dial(l.x, l.y - 3.6, hour, solid, glow);
}

function pane(x: number, y: number, hour: Hour, rng: Rng, solid: BufferGeometry[], glow: BufferGeometry[]): void {
  const z = FRONT - 0.2;
  const lit = rand(rng) < 0.6;
  const shutter = mixed(hour.near, "#2f8f86", 0.4);
  solid.push(block(hour.trim, x, y, z, 1.6, 2.2, 0.18));
  const glass = new PlaneGeometry(1.24, 1.84);
  if (lit) glow.push(tint(glass, hour.glass, x, y, z + 0.1));
  else solid.push(tint(glass, mixed(hour.near, INK, 0.45), x, y, z + 0.1));
  solid.push(
    block(hour.trim, x, y, z + 0.1, 0.09, 1.84, 0.06),
    block(hour.trim, x, y + 0.2, z + 0.1, 1.24, 0.09, 0.06),
  );
  for (const side of [-1, 1]) solid.push(block(shutter, x + side * 1.12, y, z, 0.56, 2.1, 0.14));
  if (rand(rng) < 0.6) {
    solid.push(block("#8a4a34", x, y - 1.3, z + 0.3, 1.5, 0.35, 0.45));
    for (let i = 0; i < 5; i++)
      solid.push(tint(new ConeGeometry(0.2, 0.4, 5), i % 2 ? "#4f8a5b" : "#e2776a", x - 0.6 + i * 0.3, y - 1, z + 0.3));
  }
}

function dial(x: number, y: number, hour: Hour, solid: BufferGeometry[], glow: BufferGeometry[]): void {
  const z = FRONT - 0.2;
  glow.push(tint(new CircleGeometry(1.75, 40), mixed(CREAM, hour.glass, 0.35), x, y, z + 0.12));
  solid.push(tint(new TorusGeometry(1.8, 0.2, 8, 40), hour.trim, x, y, z + 0.1));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    glow.push(
      tint(new CircleGeometry(i % 3 ? 0.07 : 0.13, 10), INK, x + Math.cos(a) * 1.42, y + Math.sin(a) * 1.42, z + 0.14),
    );
  }
  glow.push(tint(new PlaneGeometry(0.14, 1.2).translate(0, 0.5, 0).rotateZ(0.5), INK, x, y, z + 0.15));
  glow.push(tint(new PlaneGeometry(0.18, 0.85).translate(0, 0.35, 0).rotateZ(-1.2), INK, x, y, z + 0.15));
}

/** A chimney in the street. Its warm air carries an open umbrella. */
function chimney(x: number, y: number, hour: Hour, solid: BufferGeometry[], glow: BufferGeometry[]): void {
  const brick = mixed(hour.tile, "#c9694a", 0.35);
  const height = y - STREET;
  solid.push(block(brick, x, y - height / 2 - 0.5, -0.3, 2.7, height, 2.6));
  for (let row = 0; row < 7; row++)
    for (let i = 0; i < 3; i++)
      if (mix(row, i, Math.round(x)) < 0.5)
        solid.push(
          block(
            mixed(brick, INK, 0.22),
            x - 0.85 + i * 0.85 + (row % 2) * 0.2 - 0.1,
            y - 1.5 - row * 0.62,
            1.02,
            0.6,
            0.3,
            0.05,
          ),
        );
  solid.push(block(hour.trim, x, y - 0.45, -0.3, 3.2, 0.45, 3.1));
  solid.push(tint(new CylinderGeometry(0.95, 1.15, 0.8, 18), brick, x, y + 0.1, -0.3));
  glow.push(tint(new CircleGeometry(0.85, 18).rotateX(-Math.PI / 2), "#ff9a4a", x, y + 0.52, -0.3));
}

const WOOD = "#b98552";

/** A board on poles, with a line for the washing below it. */
function plank(l: Ledge, roof: Roof, solid: BufferGeometry[]): void {
  solid.push(block("#e8c48c", l.x, l.y - 0.12, 0, l.half * 2, 0.24, 2));
  solid.push(block(WOOD, l.x, l.y - 0.3, 0.86, l.half * 2 + 0.1, 0.2, 0.2));
  for (let i = -1; i <= 1; i++) solid.push(block(WOOD, l.x + i * (l.half - 0.35), l.y - 0.3, 0, 0.22, 0.16, 1.9));
  solid.push(bar(CREAM, [l.x - l.half, l.y - 0.55, -0.3], [l.x + l.half, l.y - 0.55, -0.3], 0.035));
  for (const side of [-1, 1]) {
    const x = l.x + side * (l.half - 0.15);
    // Down to the house below, or to the nearest one.
    const houses = roof.ledges.filter((h) => h.kind === "house");
    const gap = (h: Ledge) => Math.max(0, Math.abs(x - h.x) - h.half);
    const base = houses.reduce((a, b) => (gap(b) < gap(a) ? b : a));
    const foot = Math.min(base.x + base.half - 0.2, Math.max(base.x - base.half + 0.2, x));
    solid.push(bar(WOOD, [x, l.y - 0.15, -0.8], [foot, base.y, -0.8], 0.11));
  }
}

const LINEN = ["#f3e6cc", "#d8dfd2", "#e9c9a6", "#b9cbd0", "#e6b8a2", "#f1ead9"];

/** Sheets and shirts under the planks. They show the wind to everyone who looks at the roof. */
function washing(roof: Roof, rng: Rng, weather: Weather): Mesh {
  const parts: BufferGeometry[] = [];
  for (const l of roof.ledges) {
    if (l.kind !== "plank") continue;
    let x = l.x - l.half + 0.3;
    while (x < l.x + l.half - 1) {
      const w = Math.min(randRange(rng, 0.9, 1.7), l.x + l.half - 0.25 - x);
      const h = randRange(rng, 1.3, 2.1);
      const top = l.y - 0.55;
      const color = LINEN[Math.floor(rand(rng) * LINEN.length)] as string;
      const sheet = tint(new PlaneGeometry(w, h, 5, 8), color, x + w / 2, top - h / 2, -0.3);
      const at = sheet.getAttribute("position");
      const colors = sheet.getAttribute("color");
      if (rand(rng) < 0.5) {
        // Two stripes near the hem.
        const stripe = new Color(mixed(color, "#a8503f", 0.6));
        for (let i = 0; i < at.count; i += 3) {
          const y = (at.getY(i) + at.getY(i + 1) + at.getY(i + 2)) / 3 - (top - h);
          if (y > h * 0.13 && y < h * 0.25)
            for (let k = 0; k < 3; k++) colors.setXYZ(i + k, stripe.r, stripe.g, stripe.b);
        }
      }
      const pin = new Float32Array(at.count * 2);
      const phase = rand(rng) * 6;
      for (let i = 0; i < at.count; i++) pin.set([top, phase], i * 2);
      sheet.setAttribute("aPin", new Float32BufferAttribute(pin, 2));
      parts.push(sheet);
      x += w + 0.15;
    }
  }
  const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, weather);
    shader.vertexShader =
      `attribute vec2 aPin;uniform float uTime;uniform float uWind;uniform float uUp;\n${shader.vertexShader}`.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
      float d = aPin.x - position.y;
      float force = abs(uWind) + uUp;
      float lean = clamp(uWind * 0.52, -1.25, 1.25) + sin(uTime * 1.7 + aPin.y) * (0.05 + uUp * 0.5);
      float wave = sin(uTime * (3.0 + force * 5.0) - d * 3.2 + aPin.y + position.x) * (0.05 + force * 0.09) * d;
      transformed.x += sin(lean) * d;
      transformed.y = aPin.x - cos(lean) * d * (1.0 - uUp * 0.35) + wave * abs(sin(lean));
      transformed.z += wave - uUp * d * 0.3;
      vColor.rgb *= 1.0 + wave * 0.9;`,
      );
  };
  const mesh = new Mesh(merge(parts), material);
  mesh.frustumCulled = false;
  return mesh;
}

/** Three rows of roofs behind each other, each paler than the one before it. */
function distance(hour: Hour, rng: Rng): Mesh {
  const parts: BufferGeometry[] = [];
  for (const [row, z, low, high, wide] of [
    [0, -46, 1, 6.5, 4],
    [1, -30, -2.5, 3, 4.6],
    [2, -17, -7, -1.5, 5.4],
  ] as const) {
    const color = mixed(hour.far, hour.near, row / 2);
    for (let x = -42; x < 42; ) {
      const w = randRange(rng, wide * 0.6, wide * 1.3);
      const top = randRange(rng, low, high);
      const cx = x + w / 2;
      const add = (g: BufferGeometry) => parts.push(sink(g, mixed(color, hour.haze, 0.85), top + 1, top - 11));
      add(tint(new PlaneGeometry(w + 0.1, 24, 1, 6), color, cx, top - 12, z));
      const kind = rand(rng);
      const dark = mixed(color, INK, 0.12);
      if (kind < 0.55) {
        const roof = new ConeGeometry((w / 2) * Math.SQRT2 * 1.06, w * 0.42, 4, 1, true)
          .rotateY(Math.PI / 4)
          .scale(1, 1, 0.05);
        add(tint(roof, dark, cx, top + w * 0.21, z + 0.1));
      } else if (kind < 0.7) {
        add(tint(new PlaneGeometry(w * 0.3, 3), color, cx, top + 1.5, z));
        add(tint(new ConeGeometry(w * 0.25, 2.6, 4, 1, true).scale(1, 1, 0.05), dark, cx, top + 4.2, z + 0.1));
      }
      if (kind < 0.8) add(tint(new PlaneGeometry(0.55, 1.6), dark, cx + w * 0.27, top + 1.1, z + 0.12));
      for (let i = 0; i < 5; i++)
        if (rand(rng) < 0.42) {
          const light = tint(
            new PlaneGeometry(0.36, 0.55),
            mixed(hour.glass, color, 0.25 + (2 - row) * 0.17),
            cx + (rand(rng) - 0.5) * (w - 1),
            top - 1 - Math.floor(rand(rng) * 4) * 1.4,
            z + 0.2,
          );
          parts.push(light);
        }
      x += w;
    }
  }
  return new Mesh(merge(parts), new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }));
}

function picture(width: number, height: number, draw: (g: CanvasRenderingContext2D) => void): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d") as CanvasRenderingContext2D);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** The evening sky as one painted picture: bands of colour, a sun with a halo, long brush clouds. */
function sky(hour: Hour): Mesh {
  const [w, h] = [1024, 576];
  const map = picture(w, h, (g) => {
    const shade = g.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, hour.sky[0]);
    shade.addColorStop(0.42, hour.sky[1]);
    shade.addColorStop(0.72, hour.sky[2]);
    shade.addColorStop(1, hour.haze);
    g.fillStyle = shade;
    g.fillRect(0, 0, w, h);
    const rng = createRng(7 + hour.sunAt[0]);
    const unit = w / 60;
    const sx = w / 2 + hour.sunAt[0] * unit;
    const sy = h * 0.52 - hour.sunAt[1] * unit;
    const r = hour.sunAt[2] * unit;
    const halo = g.createRadialGradient(sx, sy, r * 0.8, sx, sy, r * 5);
    halo.addColorStop(0, `${hour.sun}b0`);
    halo.addColorStop(0.35, `${hour.sun}40`);
    halo.addColorStop(1, `${hour.sun}00`);
    g.fillStyle = halo;
    g.fillRect(0, 0, w, h);
    g.fillStyle = hour.sun;
    g.beginPath();
    g.arc(sx, sy, r, 0, Math.PI * 2);
    g.fill();
    for (let i = 0; i < 26; i++) {
      const y = randRange(rng, h * 0.05, h * 0.6);
      const x = randRange(rng, -80, w);
      const length = randRange(rng, 90, 330);
      const thick = randRange(rng, 3, 13) * (0.5 + y / h);
      g.fillStyle = mixed(y < h * 0.3 ? hour.sky[1] : hour.sky[2], hour.sun, rand(rng) * 0.7);
      g.globalAlpha = randRange(rng, 0.14, 0.4);
      for (let k = 0; k < 4; k++) {
        g.beginPath();
        g.ellipse(
          x + length * (0.3 + k * 0.17),
          y + (k % 2) * thick * 0.6,
          length * (0.38 - k * 0.06),
          thick * (1 - k * 0.15),
          0,
          0,
          7,
        );
        g.fill();
      }
    }
    g.globalAlpha = 1;
  });
  const mesh = new Mesh(new PlaneGeometry(92, 52), new MeshBasicMaterial({ map, depthWrite: false }));
  mesh.position.set(0, 4, -60);
  mesh.renderOrder = -1;
  return mesh;
}

/** Evening mist in the street. It hides where the houses end. */
function mist(hour: Hour): Mesh {
  const map = picture(4, 128, (g) => {
    const shade = g.createLinearGradient(0, 0, 0, 128);
    shade.addColorStop(0, `${hour.haze}00`);
    shade.addColorStop(0.75, `${hour.haze}d8`);
    shade.addColorStop(1, `${hour.haze}ff`);
    g.fillStyle = shade;
    g.fillRect(0, 0, 4, 128);
  });
  const mesh = new Mesh(new PlaneGeometry(60, 9), new MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  mesh.position.set(0, -7.6, 3);
  return mesh;
}

function sign(words: string): Mesh {
  const map = picture(768, 160, (g) => {
    g.fillStyle = "#23484f";
    g.fillRect(0, 0, 768, 160);
    g.strokeStyle = "#f0c878";
    g.lineWidth = 8;
    g.strokeRect(14, 14, 740, 132);
    g.fillStyle = "#ffe9b8";
    const font = (size: number) => `800 ${size}px 'Archivo Variable', sans-serif`;
    g.font = font(96);
    g.font = font(Math.min(96, (96 * 690) / g.measureText(words).width));
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(words, 384, 86);
  });
  const mesh = new Mesh(new PlaneGeometry(8.4, 1.75), new MeshLambertMaterial({ map }));
  mesh.position.set(0, -2.6, FRONT + 0.05);
  return mesh;
}
