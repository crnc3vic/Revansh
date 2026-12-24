import {
  BoxGeometry,
  CanvasTexture,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from "three";
import { type Road, sample, VERGE } from "../sim/roads.ts";
import type { Look } from "./looks.ts";
import { place } from "./place.ts";
import { merge, tint } from "./shapes.ts";

/** A banner across the road. It says what the first karts get, and flies up when the first one is through. */
export class Gate {
  readonly root = new Group();
  private readonly banner = new Group();
  private readonly start: number;
  private up = 0;

  constructor(road: Road, s: number, look: Look, pays: readonly number[], finish: string | null) {
    const wide = (sample(road.half, s) + VERGE) * 2 + 1;
    place(road, s, 0, 0, this.root.position);
    this.root.rotation.y = -sample(road.angle, s);
    const posts = merge(
      [-1, 1].flatMap((side) => [
        tint(new CylinderGeometry(0.42, 0.5, 11, 10).translate(0, 5.5, (side * wide) / 2), "#fff3da", "#d8b9a0"),
        ...[2, 5, 8].map((y) =>
          tint(new CylinderGeometry(0.53, 0.53, 1.2, 10).translate(0, y, (side * wide) / 2), "#e0523a", "#a4363c"),
        ),
        tint(new BoxGeometry(0.1, 1.4, 2.4).translate(0, 11.4, (side * wide) / 2 + 1.2), "#e0523a"),
      ]),
    );
    const print = new MeshBasicMaterial({ vertexColors: true });
    const cloth = new Mesh(
      new PlaneGeometry(wide - 0.8, 3.4).rotateY(-Math.PI / 2),
      new MeshBasicMaterial({ map: paint(pays, finish, look), side: 2 }),
    );
    this.start = 8.2;
    this.banner.position.y = this.start;
    this.banner.add(cloth);
    const line = new Mesh(
      new PlaneGeometry(2.4, sample(road.half, s) * 2).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ map: checks(), polygonOffset: true, polygonOffsetFactor: -2 }),
    );
    line.position.y = 0.05;
    this.root.add(new Mesh(posts, print), this.banner, line);
  }

  update(passed: boolean, dt: number): void {
    if (!passed || this.up >= 1) return;
    this.up = Math.min(1, this.up + dt * 1.6);
    this.banner.position.y = this.start + this.up ** 2 * 26;
    this.banner.rotation.z = -this.up * 1.2;
    this.banner.visible = this.up < 1;
  }
}

function paint(pays: readonly number[], finish: string | null, look: Look): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 160;
  const g = canvas.getContext("2d") as CanvasRenderingContext2D;
  g.fillStyle = "#fff3da";
  g.fillRect(0, 0, 1024, 160);
  g.fillStyle = "#e0523a";
  g.fillRect(0, 0, 1024, 14);
  g.fillRect(0, 146, 1024, 14);
  g.textAlign = "center";
  g.textBaseline = "middle";
  const font = getComputedStyle(document.body).fontFamily;
  if (finish) {
    g.fillStyle = "#2a2230";
    g.font = `900 120px ${font}`;
    g.fillText(finish.toUpperCase(), 512, 84, 700);
    for (const from of [20, 868])
      for (let i = 0; i < 12; i++)
        if ((i + Math.floor(i / 4)) % 2) g.fillRect(from + (i % 4) * 34, 28 + Math.floor(i / 4) * 35, 34, 35);
  } else {
    const gap = 1024 / (pays.length + 1);
    pays.forEach((n, i) => {
      g.fillStyle = i === 0 ? "#e0523a" : look.shadow;
      g.font = `900 ${i === 0 ? 144 : 118}px ${font}`;
      g.fillText(`+${n}`, gap * (i + 1), 86);
    });
  }
  return texture(canvas);
}

function checks(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 16;
  canvas.height = 128;
  const g = canvas.getContext("2d") as CanvasRenderingContext2D;
  for (let i = 0; i < 32; i++) {
    g.fillStyle = (i + Math.floor(i / 2)) % 2 ? "#fff3da" : "#2a2230";
    g.fillRect((i % 2) * 8, Math.floor(i / 2) * 8, 8, 8);
  }
  return texture(canvas);
}

function texture(canvas: HTMLCanvasElement): CanvasTexture {
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
