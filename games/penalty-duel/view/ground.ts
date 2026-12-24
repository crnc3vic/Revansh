import { createRng, rand } from "@gamerr/kit";
import {
  BoxGeometry,
  type BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SphereGeometry,
  SRGBColorSpace,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RULES } from "../sim/rules.ts";
import type { Text } from "../text/en.ts";
import { grass, ink, net, outline } from "./ink.ts";

const CROWD = ["#c9583f", "#e0a04f", "#efdcb4", "#3f7f7a", "#2f5f66", "#a8443f", "#d8c08a", "#5c8f84"];

export interface Ground {
  group: Group;
  net: ReturnType<typeof net>;
}

/** The pitch, the goal, the boards and the crowd. */
export function buildGround(crowdSize: number, text: Text): Ground {
  const group = new Group();
  const pitch = new Mesh(new PlaneGeometry(80, 44).rotateX(-Math.PI / 2), grass(RULES.halfWidth, RULES.distance));
  pitch.position.set(0, 0, 14);
  const { goal, frame } = buildGoal();
  group.add(pitch, ...stand(crowdSize), boards(text), ...frame, goal);
  return { group, net: goal.material as ReturnType<typeof net> };
}

function buildGoal() {
  const { halfWidth: w, height: h, ball } = RULES;
  const r = ball * 0.6;
  const posts = [
    ...[-1, 1].flatMap((side) => [
      new CylinderGeometry(r, r, h, 14).translate(side * w, h / 2, 0),
      new CylinderGeometry(0.045, 0.045, 2.05, 8).rotateX(Math.PI / 2).translate(side * w, 0.05, -1),
      new CylinderGeometry(0.045, 0.045, h, 8).rotateX(-0.2).translate(side * w, h / 2 - 0.05, -1.8),
      new CylinderGeometry(0.045, 0.045, 1.5, 8).rotateX(Math.PI / 2).translate(side * w, h, -0.75),
    ]),
    new CylinderGeometry(r, r, w * 2 + r * 2, 14).rotateZ(Math.PI / 2).translate(0, h, 0),
  ];
  const shape = mergeGeometries(posts) as BufferGeometry;
  const frame = [new Mesh(shape, ink({ color: "#fffaf0" })), new Mesh(shape, outline(0.03))];

  // The net hangs from the bar, runs back, and falls to the ground.
  const wall = new PlaneGeometry(w * 2, h, 40, 14);
  const at = wall.getAttribute("position");
  const top = 1.5;
  const bottom = 2.05;
  for (let i = 0; i < at.count; i++) {
    const y = at.getY(i) + h / 2;
    at.setXYZ(i, at.getX(i), y, -bottom + ((bottom - top) * y) / h);
  }
  metres(wall, "x", "y");
  const roof = new PlaneGeometry(w * 2, top, 40, 4).rotateX(-Math.PI / 2).translate(0, h, -top / 2);
  metres(roof, "x", "z");
  const sides = [-1, 1].map((side) => {
    const sheet = new PlaneGeometry(top + 0.25, h, 4, 8)
      .rotateY(Math.PI / 2)
      .translate(side * w, h / 2, -(top + 0.25) / 2);
    metres(sheet, "z", "y");
    return sheet;
  });
  const goal = new Mesh(mergeGeometries([wall, roof, ...sides]) as BufferGeometry, net());
  goal.renderOrder = 1;
  return { goal, frame };
}

/** Texture coordinates in metres, so that every mesh of the net has the same size. */
function metres(geometry: BufferGeometry, u: "x" | "y" | "z", v: "x" | "y" | "z"): void {
  const at = geometry.getAttribute("position");
  const pick = (i: number, axis: "x" | "y" | "z") =>
    axis === "x" ? at.getX(i) : axis === "y" ? at.getY(i) : at.getZ(i);
  const uv = Array.from({ length: at.count }, (_, i) => [pick(i, u), pick(i, v)]).flat();
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
}

/** One long printed board. It is pale, so that every shirt stands out in front of it. */
function boards({ title, slogan }: Text): Mesh {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 128;
  const pen = canvas.getContext("2d") as CanvasRenderingContext2D;
  pen.fillStyle = "#b9d6c6";
  pen.fillRect(0, 0, 2048, 128);
  pen.fillStyle = "#93bdae";
  pen.fillRect(0, 0, 2048, 10);
  pen.fillRect(0, 118, 2048, 10);
  pen.fillStyle = "#6fa295";
  pen.font = "900 78px 'Archivo Variable', Archivo, sans-serif";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  [title, slogan, title].forEach((text, i) => {
    pen.fillText(text.toUpperCase(), 341 + i * 683, 68, 620);
  });
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  const board = new Mesh(new PlaneGeometry(44, 2.75), new MeshBasicMaterial({ map: texture }));
  board.position.set(0, 1.37, -5.5);
  return board;
}

function stand(size: number): (Mesh | InstancedMesh)[] {
  const rows = 6;
  const steps = Array.from({ length: rows }, (_, r) =>
    new BoxGeometry(70, 1.1, 1.5).translate(0, 2.35 + r * 0.82, -6.6 - r * 1.35),
  );
  const terrace = new Mesh(mergeGeometries(steps) as BufferGeometry, ink({ color: "#2c5a5d" }));

  const person = mergeGeometries([
    new SphereGeometry(0.2, 8, 6).translate(0, 0.86, 0),
    new CylinderGeometry(0.17, 0.3, 0.62, 8, 1, true).translate(0, 0.36, 0),
  ]) as BufferGeometry;
  const crowd = new InstancedMesh(person, ink({ bob: true }), size);
  const rng = createRng(11);
  const matrix = new Matrix4();
  const color = new Color();
  const across = Math.ceil(size / rows);
  for (let i = 0; i < size; i++) {
    const row = i % rows;
    const x = ((Math.floor(i / rows) + 0.5) / across - 0.5) * 42 + (rand(rng) - 0.5) * 0.4 + (row % 2) * 0.25;
    matrix.makeTranslation(x, 2.9 + row * 0.82, -6.4 - row * 1.35);
    crowd.setMatrixAt(i, matrix);
    crowd.setColorAt(
      i,
      color.set(CROWD[Math.floor(rand(rng) * CROWD.length)] as string).multiplyScalar(1 - row * 0.045),
    );
  }
  crowd.frustumCulled = false;
  return [terrace, crowd];
}
