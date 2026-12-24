import { CanvasTexture, RepeatWrapping, SRGBColorSpace, type Texture } from "three";

/** Colours of the bathhouse. All muted, so that the players stand out. */
export const PAINT = {
  deck: "#b9a98c",
  coping: "#d9cdb2",
  water: "#0b4a58",
  glaze: "#d8d3bf",
  sea: "#9db7b4",
  clay: "#8f5a41",
  navy: "#22405c",
  brass: "#c99a45",
  cream: "#fbf1da",
  ink: "#142423",
};

function canvas(size: number, draw: (g: CanvasRenderingContext2D) => void): Texture {
  const el = document.createElement("canvas");
  el.width = el.height = size;
  draw(el.getContext("2d") as CanvasRenderingContext2D);
  const texture = new CanvasTexture(el);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function hexagon(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    g.lineTo(x + Math.sin(a) * r, y + Math.cos(a) * r);
  }
  g.closePath();
}

/** Face of a glazed tile: a hand-painted star with a border. White is where the tile keeps its own colour. */
export function glazeFace(): Texture {
  return canvas(256, (g) => {
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, 256, 256);
    g.translate(128, 128);
    g.strokeStyle = "#5d7f8e";
    g.lineWidth = 6;
    hexagon(g, 0, 0, 104);
    g.stroke();
    g.lineWidth = 2.5;
    hexagon(g, 0, 0, 93);
    g.stroke();
    for (let i = 0; i < 6; i++) {
      g.save();
      g.rotate((i / 6) * Math.PI * 2);
      g.fillStyle = "#5d7f8e";
      g.beginPath();
      g.moveTo(0, 14);
      g.quadraticCurveTo(24, 40, 0, 72);
      g.quadraticCurveTo(-24, 40, 0, 14);
      g.fill();
      g.fillStyle = "#c48f6d";
      g.beginPath();
      g.arc(0, 82, 5, 0, 7);
      g.fill();
      g.rotate(Math.PI / 6);
      g.fillStyle = "#94acae";
      g.beginPath();
      g.moveTo(0, 22);
      g.quadraticCurveTo(10, 40, 0, 60);
      g.quadraticCurveTo(-10, 40, 0, 22);
      g.fill();
      g.restore();
    }
    g.fillStyle = "#c48f6d";
    g.beginPath();
    g.arc(0, 0, 11, 0, 7);
    g.fill();
    // Uneven glaze.
    for (let i = 0; i < 500; i++) {
      g.fillStyle = `rgba(40,60,60,${Math.random() * 0.05})`;
      const r = Math.random() * 5;
      g.beginPath();
      g.arc(Math.random() * 256 - 128, Math.random() * 256 - 128, r, 0, 7);
      g.fill();
    }
  });
}

/** Cracks from the middle to the rim, on nothing. */
export function crackFace(): Texture {
  return canvas(256, (g) => {
    g.translate(128, 128);
    g.lineCap = "round";
    const arms = 7;
    for (let i = 0; i < arms; i++) {
      let a = (i / arms) * Math.PI * 2 + (i % 2) * 0.3;
      let x = 0;
      let y = 0;
      let width = 11;
      for (let k = 0; k < 6; k++) {
        const nx = x + Math.cos(a) * 20;
        const ny = y + Math.sin(a) * 20;
        g.strokeStyle = "#1c1512";
        g.lineWidth = width;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(nx, ny);
        g.stroke();
        if (k === 2 || k === 4) {
          const b = a + (i % 2 ? 1 : -1) * 0.9;
          g.lineWidth = width * 0.6;
          g.beginPath();
          g.moveTo(nx, ny);
          g.lineTo(nx + Math.cos(b) * 24, ny + Math.sin(b) * 24);
          g.stroke();
        }
        x = nx;
        y = ny;
        width *= 0.84;
        a += Math.sin(i * 12.9 + k * 7.7) * 0.7;
      }
    }
    g.fillStyle = "#1c1512";
    g.beginPath();
    g.arc(0, 0, 13, 0, 7);
    g.fill();
  });
}

/** Small square floor tiles for the deck. */
export function smallTiles(base: string, line: string, accent: string, count: number): Texture {
  const texture = canvas(256, (g) => {
    g.fillStyle = line;
    g.fillRect(0, 0, 256, 256);
    const size = 256 / count;
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        g.globalAlpha = 0.86 + Math.random() * 0.14;
        g.fillStyle = (r + c) % 4 === 0 && r % 2 === 0 ? accent : base;
        g.fillRect(c * size + 1.5, r * size + 1.5, size - 3, size - 3);
      }
    }
  });
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}

export function softDot(): Texture {
  return canvas(64, (g) => {
    const fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    fade.addColorStop(0, "rgba(255,255,255,1)");
    fade.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = fade;
    g.fillRect(0, 0, 64, 64);
  });
}
