export const MAX_SEATS = 8;
/** Phones beyond the players. They hold the seats from `MAX_SEATS` on, and vote in games that have an audience. */
export const MAX_AUDIENCE = 24;
export const MAX_PHONES = MAX_SEATS + MAX_AUDIENCE;

export type ShapeName = "circle" | "square" | "triangle" | "diamond" | "star" | "hexagon" | "cross" | "drop";

export interface SeatLook {
  color: string;
  /** Readable text colour on top of `color`. */
  ink: string;
  shape: ShapeName;
}

/** Every seat has a colour and a shape. Always show both, because colour alone fails for some players. */
export const SEAT_LOOKS: readonly SeatLook[] = [
  { color: "#f2442e", ink: "#fff8ec", shape: "circle" },
  { color: "#2f6fed", ink: "#fff8ec", shape: "square" },
  { color: "#ffc42e", ink: "#1b1a17", shape: "triangle" },
  { color: "#1fa35c", ink: "#fff8ec", shape: "diamond" },
  { color: "#ff86c8", ink: "#1b1a17", shape: "star" },
  { color: "#38d3e8", ink: "#1b1a17", shape: "hexagon" },
  { color: "#8b4fe0", ink: "#fff8ec", shape: "cross" },
  { color: "#f7f1e3", ink: "#1b1a17", shape: "drop" },
];

/** The audience has one look, so that nobody in it is mistaken for a player. */
const AUDIENCE_LOOK: SeatLook = { color: "#522a6b", ink: "#fff8ec", shape: "circle" };

export const seatLook = (seat: number): SeatLook => SEAT_LOOKS[seat] ?? AUDIENCE_LOOK;

/** Outline of a seat's shape in a box from -1 to 1, with y pointing up. */
export function shapePoints(shape: ShapeName): [number, number][] {
  const ring = (count: number, turn: number, radius: (i: number) => number) =>
    Array.from({ length: count }, (_, i): [number, number] => {
      const a = turn + (i / count) * Math.PI * 2;
      return [Math.cos(a) * radius(i), Math.sin(a) * radius(i)];
    });
  switch (shape) {
    case "circle":
      return ring(56, 0, () => 0.92);
    case "square":
      return ring(4, Math.PI / 4, () => 1.12);
    case "triangle":
      return ring(3, Math.PI / 2, () => 1.1).map(([x, y]) => [x, y - 0.18]);
    case "diamond":
      return [
        [0, 1.05],
        [-0.78, 0],
        [0, -1.05],
        [0.78, 0],
      ];
    case "star":
      return ring(10, Math.PI / 2, (i) => (i % 2 === 0 ? 1.1 : 0.5));
    case "hexagon":
      return ring(6, 0, () => 1);
    case "cross": {
      const w = 0.34;
      return [
        [w, 1],
        [-w, 1],
        [-w, w],
        [-1, w],
        [-1, -w],
        [-w, -w],
        [-w, -1],
        [w, -1],
        [w, -w],
        [1, -w],
        [1, w],
        [w, w],
      ];
    }
    case "drop":
      return [
        [0, 1.1],
        ...ring(22, Math.PI * 0.83, () => 0.72)
          .filter(([, y]) => y < 0.45)
          .map(([x, y]): [number, number] => [x, y - 0.25]),
      ];
  }
}

/** The same outline as an SVG path in a `0 0 24 24` view box. */
export function shapePath(shape: ShapeName): string {
  const points = shapePoints(shape).map(([x, y]) => `${(12 + x * 10).toFixed(2)} ${(12 - y * 10).toFixed(2)}`);
  return `M${points.join("L")}Z`;
}

/** A seat's shape in its colour, as an SVG element. Its size comes from your CSS. */
export function seatIcon(seat: number): SVGSVGElement {
  const ns = "http://www.w3.org/2000/svg";
  const { color, ink, shape } = seatLook(seat);
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", shapePath(shape));
  path.setAttribute("fill", color);
  path.setAttribute("stroke", ink);
  path.setAttribute("stroke-width", "1.6");
  path.setAttribute("stroke-linejoin", "round");
  svg.append(path);
  return svg;
}
