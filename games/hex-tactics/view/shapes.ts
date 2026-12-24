import { seatLook, shapePoints } from "@gamerr/kit";
import {
  type BufferGeometry,
  CanvasTexture,
  Color,
  Float32BufferAttribute,
  LatheGeometry,
  type Material,
  type Object3D,
  SRGBColorSpace,
  type Texture,
  Vector2,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** From the centre of a hexagon to its corner, for hexagons that are 1 wide. */
export const CORNER = 1 / Math.sqrt(3);
/** Height of the lawn. The gnomes stand on it. */
export const TOP = 0.3;

/** Moves a part into place and gives it one colour, ready for `merge`. */
export function tint(geometry: BufferGeometry, color: string, x = 0, y = 0, z = 0): BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  if (flat !== geometry) geometry.dispose();
  flat.translate(x, y, z);
  const { r, g, b } = new Color(color);
  const count = flat.getAttribute("position").count;
  flat.setAttribute("color", new Float32BufferAttribute(Array.from({ length: count }, () => [r, g, b]).flat(), 3));
  return flat;
}

export function merge(parts: BufferGeometry[]): BufferGeometry {
  const whole = mergeGeometries(parts) as BufferGeometry;
  for (const part of parts) part.dispose();
  return whole;
}

/** A hexagon with points towards the viewer, from its outline as [radius, height] pairs, bottom first. */
export function hexagon(outline: readonly (readonly [number, number])[]): BufferGeometry {
  const lathe = new LatheGeometry(
    outline.map(([r, y]) => new Vector2(r, y)),
    6,
  );
  const flat = lathe.toNonIndexed();
  lathe.dispose();
  flat.computeVertexNormals();
  return flat;
}

/** A small flag with the shape of a seat, so that nobody has to go by colour. */
export function flagPicture(seat: number): Texture {
  const { color, ink, shape } = seatLook(seat);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const pen = canvas.getContext("2d") as CanvasRenderingContext2D;
  pen.fillStyle = color;
  pen.fillRect(0, 0, 128, 128);
  pen.fillStyle = ink;
  pen.beginPath();
  for (const [x, y] of shapePoints(shape)) pen.lineTo(64 + x * 42, 64 - y * 42);
  pen.fill();
  const picture = new CanvasTexture(canvas);
  picture.colorSpace = SRGBColorSpace;
  return picture;
}

export function signPicture(text: string): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 96;
  const pen = canvas.getContext("2d") as CanvasRenderingContext2D;
  pen.fillStyle = "#ffd75e";
  pen.fillRect(0, 0, 128, 96);
  pen.fillStyle = "#2b1a14";
  pen.font = "900 82px 'Archivo Variable', sans-serif";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillText(text, 62, 53);
  const picture = new CanvasTexture(canvas);
  picture.colorSpace = SRGBColorSpace;
  return picture;
}

export function free(root: Object3D): void {
  root.traverse((o) => {
    const { geometry, material } = o as { geometry?: BufferGeometry; material?: Material | Material[] };
    geometry?.dispose();
    for (const m of material ? [material].flat() : []) {
      (m as Material & { map?: Texture | null }).map?.dispose();
      m.dispose();
    }
    (o as { dispose?: () => void }).dispose?.();
  });
}
