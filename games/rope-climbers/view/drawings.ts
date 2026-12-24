import { seatLook, shapePoints } from "@gamerr/kit";
import { BRASS, CREAM, INK, RED } from "./palette.ts";
import type { Drawing, Pen } from "./sheet.ts";

const LINE = 0.075;

function shape(c: Pen, fill: string, path: (c: Pen) => void, line = LINE): void {
  c.beginPath();
  path(c);
  c.closePath();
  if (line > 0) {
    c.lineWidth = line * 2;
    c.strokeStyle = INK;
    c.stroke();
  }
  c.fillStyle = fill;
  c.fill();
}

function stroke(c: Pen, color: string, width: number, path: (c: Pen) => void): void {
  c.beginPath();
  path(c);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}

const poly =
  (...p: number[]) =>
  (c: Pen) => {
    for (let i = 0; i < p.length; i += 2) c.lineTo(p[i] as number, p[i + 1] as number);
  };

const dot = (x: number, y: number, r: number) => (c: Pen) => c.arc(x, y, r, 0, Math.PI * 2);

/** Darkens the shape that was just drawn, on one side. */
function shade(c: Pen, outline: (c: Pen) => void, part: (c: Pen) => void, color: string): void {
  c.save();
  c.beginPath();
  outline(c);
  c.clip();
  c.beginPath();
  part(c);
  c.fillStyle = color;
  c.fill();
  c.restore();
}

const DIM = "rgba(42,36,51,0.24)";

export type GoatPart = "body" | "head" | "dazed" | "leg" | "marker";

/** One goat, looking right. The coat has its player's colour. */
export function goatDrawings(seat: number): Record<GoatPart, Drawing> {
  const { color, ink, shape: mark } = seatLook(seat);
  const wool = seat === 7 ? "#d9c7a6" : CREAM;
  const barrel = (c: Pen) => {
    c.moveTo(-0.62, 0.02);
    c.bezierCurveTo(-0.66, 0.42, -0.3, 0.44, 0, 0.38);
    c.bezierCurveTo(0.36, 0.34, 0.66, 0.46, 0.66, 0.06);
    c.bezierCurveTo(0.66, -0.3, 0.42, -0.36, 0.2, -0.33);
    c.bezierCurveTo(-0.1, -0.29, -0.58, -0.36, -0.62, 0.02);
  };
  const face = (dazed: boolean) => (c: Pen) => {
    // Far horn, near horn.
    for (const [dx, tone] of [
      [0.1, "#8a6a4a"],
      [0, "#c29a62"],
    ] as const) {
      shape(c, tone, (p) => {
        p.moveTo(0.1 + dx, 0.42);
        p.bezierCurveTo(0.08 + dx, 0.86, -0.22 + dx, 0.98, -0.46 + dx, 0.78);
        p.bezierCurveTo(-0.2 + dx, 0.84, -0.12 + dx, 0.66, -0.1 + dx, 0.42);
      });
    }
    const skull = (p: Pen) => {
      p.moveTo(-0.24, -0.24);
      p.bezierCurveTo(-0.26, 0.1, -0.2, 0.46, 0.08, 0.48);
      p.bezierCurveTo(0.3, 0.48, 0.42, 0.3, 0.6, 0.14);
      p.bezierCurveTo(0.7, 0.02, 0.6, -0.12, 0.44, -0.08);
      p.bezierCurveTo(0.3, -0.04, 0.2, -0.02, 0.14, -0.26);
    };
    shape(c, wool, skull);
    shade(c, skull, poly(-0.4, -0.4, 0.7, -0.4, 0.7, -0.02, 0.2, 0.04, -0.4, 0.1), DIM);
    shape(c, wool, poly(0.4, -0.08, 0.3, -0.4, 0.22, -0.06), LINE * 0.8);
    shape(c, wool, (p) => {
      p.moveTo(-0.08, 0.3);
      p.quadraticCurveTo(-0.44, 0.36, -0.46, 0.12);
      p.quadraticCurveTo(-0.22, 0.08, -0.06, 0.18);
    });
    if (dazed) {
      stroke(c, INK, 0.08, (p) => {
        p.moveTo(0.1, 0.18);
        p.lineTo(0.28, 0.36);
        p.moveTo(0.28, 0.18);
        p.lineTo(0.1, 0.36);
      });
      shape(c, "#f08a8a", poly(0.46, -0.06, 0.58, -0.3, 0.68, -0.22, 0.62, 0), LINE * 0.7);
    } else {
      shape(c, "#fff", dot(0.19, 0.26, 0.115), 0.035);
      shape(c, INK, dot(0.225, 0.25, 0.06), 0);
    }
    shape(c, INK, dot(0.57, 0.08, 0.035), 0);
  };
  return {
    body: {
      box: [-0.95, -0.55, 1.75, 1.15],
      draw(c) {
        shape(c, wool, (p) => {
          p.moveTo(-0.5, 0.2);
          p.quadraticCurveTo(-0.7, 0.55, -0.86, 0.36);
          p.quadraticCurveTo(-0.8, 0.14, -0.52, 0.06);
        });
        shape(c, color, barrel);
        shade(c, barrel, poly(-0.8, -0.5, 0.8, -0.5, 0.8, -0.02, 0.2, -0.1, -0.8, -0.04), DIM);
        // Fringe of the coat.
        c.save();
        c.beginPath();
        barrel(c);
        c.clip();
        for (let i = 0; i < 7; i++) shape(c, wool, dot(-0.6 + i * 0.2, -0.36, 0.12), 0.03);
        c.restore();
        // The harness that carries the rope.
        stroke(c, INK, 0.17, (p) => {
          p.moveTo(0.02, 0.38);
          p.lineTo(-0.02, -0.3);
        });
        stroke(c, CREAM, 0.08, (p) => {
          p.moveTo(0.02, 0.38);
          p.lineTo(-0.02, -0.3);
        });
        shape(c, BRASS, dot(0.02, 0.06, 0.12), 0.05);
      },
    },
    head: { box: [-0.6, -0.5, 1.4, 1.5], draw: face(false) },
    dazed: { box: [-0.6, -0.5, 1.4, 1.5], draw: face(true) },
    leg: {
      box: [-0.2, -0.56, 0.4, 0.72],
      draw(c) {
        shape(c, wool, poly(-0.09, 0.06, 0.1, 0.06, 0.07, -0.32, -0.06, -0.32));
        shape(c, INK, poly(-0.08, -0.3, 0.08, -0.3, 0.11, -0.44, -0.08, -0.44), 0.03);
      },
    },
    marker: {
      box: [-0.6, -0.6, 1.2, 1.2],
      draw(c) {
        const outline = (p: Pen) => {
          for (const [x, y] of shapePoints(mark)) p.lineTo(x * 0.4, y * 0.4);
        };
        c.beginPath();
        outline(c);
        c.closePath();
        c.lineWidth = 0.32;
        c.strokeStyle = INK;
        c.stroke();
        c.lineWidth = 0.17;
        c.strokeStyle = ink === "#1b1a17" ? CREAM : ink;
        c.stroke();
        c.fillStyle = color;
        c.fill();
      },
    },
  };
}

export type Prop =
  | "slab"
  | "wood"
  | "gondola"
  | "cheese"
  | "hay"
  | "thorns"
  | "bell"
  | "pole"
  | "cloth"
  | "pine"
  | "snowPine"
  | "boulder"
  | "tuft"
  | "flower"
  | "cloud"
  | "star"
  | "eagle"
  | "station"
  | "cabin"
  | "windsock"
  | "puff"
  | "streak"
  | "cowbell"
  | "chalet";

const pine = (light: string, dark: string, snow: boolean) => (c: Pen) => {
  shape(c, "#7a4a35", poly(-0.12, 0, 0.12, 0, 0.12, 0.6, -0.12, 0.6));
  for (const [y, w] of [
    [0.4, 0.95],
    [1.15, 0.78],
    [1.9, 0.56],
  ] as const) {
    shape(c, dark, poly(-w, y, w, y, 0, y + 1.35));
    shape(c, light, poly(-w * 0.94, y + 0.03, -w * 0.12, y + 0.03, 0, y + 1.28), 0);
    if (snow)
      shape(
        c,
        "#fff6ee",
        poly(-w * 0.5, y + 0.66, -w * 0.2, y + 0.5, 0, y + 0.72, w * 0.3, y + 0.52, w * 0.5, y + 0.66, 0, y + 1.34),
        0,
      );
  }
};

export const PROPS: Record<Prop, Drawing> = {
  slab: {
    box: [-1.6, -0.85, 3.2, 1],
    draw(c) {
      const rock = poly(-1.5, 0, 1.5, 0, 1.32, -0.34, 0.7, -0.5, 0.2, -0.72, -0.5, -0.52, -1.25, -0.4);
      shape(c, "#cbb7a6", rock);
      shade(c, rock, poly(-1.6, -0.2, 0, -0.26, 1.6, -0.16, 1.6, -1, -1.6, -1), "#8b7480");
      stroke(c, INK, 0.06, (p) => {
        p.moveTo(-0.5, 0);
        p.lineTo(-0.36, -0.2);
        p.lineTo(-0.52, -0.38);
        p.moveTo(0.44, 0);
        p.lineTo(0.62, -0.16);
        p.lineTo(0.5, -0.34);
        p.lineTo(0.66, -0.46);
      });
    },
  },
  wood: {
    box: [-1.6, -0.6, 3.2, 0.75],
    draw(c) {
      shape(c, "#8a5638", poly(-1.2, -0.2, -0.95, -0.2, -0.95, -0.46, -1.2, -0.46));
      shape(c, "#8a5638", poly(0.95, -0.2, 1.2, -0.2, 1.2, -0.46, 0.95, -0.46));
      shape(c, "#c98a4e", poly(-1.5, 0, 1.5, 0, 1.5, -0.26, -1.5, -0.26));
      shape(c, "#9c6238", poly(-1.5, -0.15, 1.5, -0.15, 1.5, -0.26, -1.5, -0.26), 0);
      for (const x of [-0.75, 0, 0.75])
        stroke(c, INK, 0.05, (p) => {
          p.moveTo(x, 0);
          p.lineTo(x, -0.26);
        });
    },
  },
  gondola: {
    box: [-1.9, -2.5, 3.8, 2.65],
    draw(c) {
      shape(c, RED, poly(-1.45, -0.3, 1.45, -0.3, 1.3, -2.3, -1.3, -2.3));
      shape(c, "#a82f26", poly(-1.39, -1.55, 1.39, -1.55, 1.3, -2.3, -1.3, -2.3), 0);
      for (const x of [-1.02, -0.3, 0.42])
        shape(c, "#bfe3e0", poly(x, -0.6, x + 0.58, -0.6, x + 0.56, -1.36, x + 0.02, -1.36));
      shape(c, CREAM, poly(-1.4, -1.66, 1.4, -1.66, 1.38, -1.86, -1.38, -1.86), 0);
      shape(c, INK, poly(-1.75, 0, 1.75, 0, 1.6, -0.3, -1.6, -0.3));
      shape(c, "#6d5f78", poly(-1.72, 0, 1.72, 0, 1.68, -0.1, -1.68, -0.1), 0);
    },
  },
  cheese: {
    box: [-0.9, -0.9, 1.8, 1.8],
    draw(c) {
      shape(c, "#d98a2b", dot(0, 0, 0.75));
      shape(c, "#ffd257", dot(0, 0, 0.62), 0);
      shape(c, "#e0a02f", dot(0.24, 0.24, 0.15), 0.03);
      shape(c, "#e0a02f", dot(-0.3, 0.1, 0.11), 0.03);
      shape(c, "#e0a02f", dot(0.02, -0.34, 0.13), 0.03);
      shape(c, "#e0a02f", dot(-0.12, 0.42, 0.07), 0.03);
      shape(c, CREAM, poly(0, 0, 0.72, -0.08, 0.56, -0.48), 0.05);
    },
  },
  hay: {
    box: [-1.15, -0.1, 2.3, 1.05],
    draw(c) {
      const bale = (p: Pen) => {
        p.moveTo(-0.98, 0);
        p.quadraticCurveTo(-1.08, 0.72, -0.5, 0.74);
        p.quadraticCurveTo(0, 0.86, 0.5, 0.74);
        p.quadraticCurveTo(1.08, 0.72, 0.98, 0);
      };
      shape(c, "#f4c24d", bale);
      shade(c, bale, poly(-1.2, -0.1, 1.2, -0.1, 1.2, 0.26, -1.2, 0.32), "#cf9330");
      for (let i = 0; i < 9; i++)
        stroke(c, "#a86f22", 0.045, (p) => {
          p.moveTo(-0.8 + i * 0.2, 0.12);
          p.lineTo(-0.7 + i * 0.18, 0.6 - (i % 3) * 0.1);
        });
      stroke(c, RED, 0.09, (p) => {
        p.moveTo(-0.45, 0.02);
        p.lineTo(-0.42, 0.72);
        p.moveTo(0.45, 0.02);
        p.lineTo(0.42, 0.72);
      });
    },
  },
  thorns: {
    box: [-0.7, -0.1, 1.4, 1],
    draw(c) {
      const points: number[] = [];
      for (let i = 0; i <= 14; i++) {
        const a = Math.PI * (1 - i / 14);
        const r = i % 2 === 0 ? 0.5 : 0.72;
        points.push(Math.cos(a) * r * 0.86, Math.sin(a) * r);
      }
      shape(c, "#5b2f58", poly(...points));
      stroke(c, "#a3477c", 0.07, (p) => {
        p.arc(-0.14, 0, 0.32, 0.3, 2.6);
        p.moveTo(0.42, 0.06);
        p.arc(0.2, 0.02, 0.22, 0.2, 2.8);
      });
      shape(c, RED, dot(-0.2, 0.38, 0.06), 0.02);
      shape(c, RED, dot(0.24, 0.26, 0.06), 0.02);
    },
  },
  bell: {
    box: [-0.55, -0.6, 1.1, 1.2],
    draw(c) {
      shape(c, INK, dot(0.02, -0.4, 0.12), 0);
      const cup = (p: Pen) => {
        p.moveTo(-0.4, -0.34);
        p.quadraticCurveTo(-0.24, -0.1, -0.22, 0.16);
        p.quadraticCurveTo(-0.16, 0.4, 0, 0.4);
        p.quadraticCurveTo(0.16, 0.4, 0.22, 0.16);
        p.quadraticCurveTo(0.24, -0.1, 0.4, -0.34);
      };
      shape(c, "#ffcb45", cup);
      shade(c, cup, poly(0.06, 0.5, 0.5, 0.5, 0.5, -0.5, 0.12, -0.5), "#d98f22");
      stroke(c, INK, 0.07, (p) => p.arc(0, 0.44, 0.08, 0, 7));
    },
  },
  cowbell: {
    box: [-0.35, -0.5, 0.7, 0.75],
    draw(c) {
      stroke(c, RED, 0.12, (p) => {
        p.moveTo(-0.2, 0.18);
        p.lineTo(0.2, 0.18);
      });
      shape(c, INK, dot(0, -0.34, 0.08), 0);
      shape(c, "#ffcb45", poly(-0.13, 0.12, 0.13, 0.12, 0.25, -0.3, -0.25, -0.3), 0.055);
      shape(c, "#d98f22", poly(0.03, 0.12, 0.13, 0.12, 0.25, -0.3, 0.08, -0.3), 0);
    },
  },
  pole: {
    box: [-0.25, -0.1, 0.5, 3.2],
    draw(c) {
      shape(c, "#c98a4e", poly(-0.07, 0, 0.07, 0, 0.07, 2.8, -0.07, 2.8));
      shape(c, BRASS, dot(0, 2.88, 0.12), 0.05);
    },
  },
  cloth: {
    box: [-0.1, -0.6, 1.7, 1.2],
    draw(c) {
      shape(c, RED, poly(0, 0.48, 1.4, 0.02, 0, -0.46));
      shape(c, CREAM, poly(0, 0.18, 0.92, 0.17, 1.38, 0.02, 0.95, -0.13, 0, -0.16), 0);
    },
  },
  pine: { box: [-1.1, -0.1, 2.2, 3.5], draw: pine("#5d8c68", "#2d5753", false) },
  snowPine: { box: [-1.1, -0.1, 2.2, 3.5], draw: pine("#7286a8", "#3b4470", true) },
  boulder: {
    box: [-0.8, -0.1, 1.6, 1.1],
    draw(c) {
      shape(c, "#cdb8a2", poly(-0.68, 0, -0.56, 0.5, -0.1, 0.84, 0.36, 0.66, 0.68, 0));
      shape(c, "#8f7577", poly(-0.02, 0, 0.12, 0.42, -0.1, 0.84, 0.36, 0.66, 0.68, 0), 0);
    },
  },
  tuft: {
    box: [-0.4, -0.05, 0.8, 0.6],
    draw(c) {
      shape(c, "#64893c", poly(-0.28, 0, -0.32, 0.3, -0.14, 0.12, -0.02, 0.46, 0.08, 0.14, 0.3, 0.34, 0.26, 0), 0.03);
    },
  },
  flower: {
    box: [-0.25, -0.05, 0.5, 0.75],
    draw(c) {
      stroke(c, "#4d6b33", 0.06, (p) => {
        p.moveTo(0, 0);
        p.lineTo(0, 0.42);
      });
      for (let i = 0; i < 5; i++)
        shape(c, "#fff8ec", dot(Math.cos(i * 1.257) * 0.11, 0.48 + Math.sin(i * 1.257) * 0.11, 0.075), 0.02);
      shape(c, BRASS, dot(0, 0.48, 0.06), 0);
    },
  },
  cloud: {
    box: [-2.6, -0.1, 5.2, 1.7],
    draw(c) {
      c.globalAlpha = 0.9;
      shape(
        c,
        "#fff6e4",
        (p) => {
          p.moveTo(-2.4, 0);
          p.bezierCurveTo(-2.5, 0.5, -1.7, 0.7, -1.4, 0.5);
          p.bezierCurveTo(-1.2, 1.3, -0.1, 1.5, 0.2, 0.9);
          p.bezierCurveTo(0.7, 1.3, 1.4, 1, 1.4, 0.5);
          p.bezierCurveTo(1.9, 0.7, 2.5, 0.4, 2.4, 0);
        },
        0,
      );
    },
  },
  star: {
    box: [-0.3, -0.3, 0.6, 0.6],
    draw(c) {
      const p: number[] = [];
      for (let i = 0; i < 10; i++) {
        const a = Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 === 0 ? 0.22 : 0.1;
        p.push(Math.cos(a) * r, Math.sin(a) * r);
      }
      shape(c, "#ffd94f", poly(...p), 0.045);
    },
  },
  eagle: {
    box: [-3, -1.2, 6, 2.6],
    draw(c) {
      shape(
        c,
        "#6b4636",
        poly(-0.4, 0.1, -1.4, 1.15, -2.8, 0.7, -2.3, 0.45, -2.5, 0.2, -1.9, 0.12, -1.9, -0.12, -0.5, -0.4),
      );
      shape(c, "#8a5b41", poly(0.3, 0.1, 1.2, 1.2, 2.8, 0.8, 2.3, 0.5, 2.5, 0.26, 1.9, 0.16, 1.9, -0.1, 0.4, -0.4));
      shape(c, "#7b5040", poly(-0.6, 0, 0, 0.3, 0.6, 0, 0.36, -0.6, 0, -0.9, -0.36, -0.6));
      shape(c, CREAM, dot(0.1, 0.36, 0.3));
      shape(c, BRASS, poly(0.32, 0.5, 0.74, 0.28, 0.32, 0.2));
      shape(c, INK, dot(0.2, 0.42, 0.05), 0);
      for (const x of [-0.3, 0.2])
        stroke(c, BRASS, 0.12, (p) => {
          p.moveTo(x, -0.7);
          p.lineTo(x, -1.05);
        });
    },
  },
  station: {
    box: [-3.6, -0.1, 7.2, 5.6],
    draw(c) {
      shape(c, "#c98a4e", poly(-2.8, 0, 2.8, 0, 2.8, 3.1, -2.8, 3.1));
      shape(c, "#9c6238", poly(1.2, 0, 2.8, 0, 2.8, 3.1, 1.2, 3.1), 0);
      for (const y of [0.62, 1.24, 1.86, 2.48])
        stroke(c, "rgba(42,36,51,0.35)", 0.05, (p) => {
          p.moveTo(-2.8, y);
          p.lineTo(2.8, y);
        });
      shape(c, INK, poly(-1.9, 0, 0.3, 0, 0.3, 2.2, -1.9, 2.2));
      shape(c, "#ffd98a", poly(1.2, 1, 2.2, 1, 2.2, 1.9, 1.2, 1.9));
      shape(c, RED, poly(-3.4, 2.9, 3.4, 2.9, 0.2, 5));
      shape(c, "#fff6ee", poly(-3.4, 2.9, -2.6, 3.42, -1.6, 3.3, -0.9, 3.9, 0.1, 3.7, 0.9, 4.1, 0.2, 5), 0);
      shape(c, CREAM, dot(0, 3.6, 0.48));
      stroke(c, INK, 0.08, (p) => {
        p.moveTo(0, 3.94);
        p.lineTo(0, 3.6);
        p.lineTo(0.22, 3.48);
      });
    },
  },
  cabin: {
    box: [-2.4, -0.2, 4.8, 4.7],
    draw(c) {
      shape(c, INK, poly(-0.1, 2.6, 0.1, 2.6, 0.1, 4.2, -0.1, 4.2), 0);
      shape(c, INK, poly(-0.6, 4.1, 0.6, 4.1, 0.6, 4.35, -0.6, 4.35), 0);
      shape(c, RED, (p) => {
        p.moveTo(-2, 0.3);
        p.quadraticCurveTo(-2.2, 2.6, -1.6, 2.6);
        p.lineTo(1.6, 2.6);
        p.quadraticCurveTo(2.2, 2.6, 2, 0.3);
        p.quadraticCurveTo(1.9, 0, 1.6, 0);
        p.lineTo(-1.6, 0);
        p.quadraticCurveTo(-1.9, 0, -2, 0.3);
      });
      shape(c, CREAM, poly(-2.02, 0.75, 2.02, 0.75, 2.01, 0.98, -2.01, 0.98), 0);
      for (const x of [-1.72, -0.52, 0.68]) shape(c, "#ffe3a0", poly(x, 1.2, x + 1.04, 1.2, x + 1, 2.3, x + 0.04, 2.3));
    },
  },
  windsock: {
    box: [-0.1, -0.35, 1.9, 0.7],
    draw(c) {
      shape(c, RED, poly(0, 0.26, 1.6, 0.12, 1.6, -0.12, 0, -0.26));
      shape(c, CREAM, poly(0.4, 0.225, 0.8, 0.19, 0.8, -0.19, 0.4, -0.225), 0);
      shape(c, CREAM, poly(1.2, 0.155, 1.6, 0.12, 1.6, -0.12, 1.2, -0.155), 0);
    },
  },
  puff: { box: [-0.5, -0.5, 1, 1], draw: (c) => shape(c, "#fff6e4", dot(0, 0, 0.44), 0) },
  streak: {
    box: [-1.5, -0.06, 3, 0.12],
    draw: (c) => shape(c, "#fffaf0", poly(-1.45, 0, -0.6, 0.04, 1.45, 0, -0.6, -0.04), 0),
  },
  chalet: {
    box: [-1.9, -0.1, 3.8, 2.9],
    draw(c) {
      shape(c, CREAM, poly(-1.3, 0, 1.3, 0, 1.3, 0.9, -1.3, 0.9));
      shape(c, "#a5663c", poly(-1.3, 0.8, 1.3, 0.8, 1.3, 1.4, 0, 2.2, -1.3, 1.4));
      shape(c, "#6e3b2c", poly(-1.75, 1.05, 0, 2.6, 1.75, 1.05, 1.6, 0.9, 0, 2.2, -1.6, 0.9));
      shape(c, INK, poly(-0.3, 0, 0.2, 0, 0.2, 0.68, -0.3, 0.68), 0);
      for (const x of [-1, 0.6]) shape(c, "#ffd98a", poly(x, 0.95, x + 0.42, 0.95, x + 0.42, 1.3, x, 1.3), 0.05);
    },
  },
};
