import { createRng, randInt, randRange } from "@gamerr/kit";

const LETTERS = ["#f6ecd6", "#e9d3a6", "#d9b57c", "#cfe0dd", "#f1c9b8"];

/** The sorting office at night: a wall of pigeonholes, two lamps and a long counter. */
export function paintOffice(c: CanvasRenderingContext2D): void {
  const rng = createRng(5);
  const wall = c.createLinearGradient(0, 0, 0, 880);
  wall.addColorStop(0, "#143b3d");
  wall.addColorStop(1, "#1f5a57");
  c.fillStyle = wall;
  c.fillRect(0, 0, 1920, 1080);

  // Pigeonholes from edge to edge, with the post that nobody has sorted.
  const [w, h] = [148, 112];
  for (let row = 0; row < 8; row++) {
    for (let column = -1; column < 14; column++) {
      const x = column * w + 6;
      const y = row * h - 4;
      const hole = c.createLinearGradient(0, y, 0, y + h);
      hole.addColorStop(0, "#0a2324");
      hole.addColorStop(1, "#123536");
      c.fillStyle = hole;
      c.fillRect(x, y, w - 12, h - 12);
      const count = randInt(rng, 5);
      for (let i = 0; i < count; i++) {
        c.save();
        c.translate(x + randRange(rng, 18, w - 34), y + h - 12);
        c.rotate(randRange(rng, -0.22, 0.22));
        c.globalAlpha = 0.55;
        c.fillStyle = LETTERS[randInt(rng, LETTERS.length)] as string;
        const tall = randRange(rng, 38, 76);
        c.fillRect(-9, -tall, randRange(rng, 10, 24), tall);
        c.restore();
      }
      if (randInt(rng, 7) === 0) parcel(c, x + 22, y + h - 12, randRange(rng, 58, 84), randRange(rng, 40, 60));
      c.fillStyle = "#2a6e69";
      c.fillRect(x - 12, y, 12, h);
      c.fillStyle = "#37847d";
      c.fillRect(x - 12, y + h - 12, w, 12);
      c.fillStyle = "rgba(0,0,0,0.25)";
      c.fillRect(x, y + h - 12, w - 12, 4);
      c.fillStyle = "#c99a45";
      c.fillRect(x + 48, y + h - 10, 40, 8);
    }
  }
  const dim = c.createRadialGradient(960, 420, 200, 960, 480, 1150);
  dim.addColorStop(0, "rgba(6,20,22,0.35)");
  dim.addColorStop(1, "rgba(6,16,20,0.88)");
  c.fillStyle = dim;
  c.fillRect(0, 0, 1920, 1080);
  for (const x of [330, 1590]) lamp(c, x);

  const counter = c.createLinearGradient(0, 930, 0, 1080);
  counter.addColorStop(0, "#a8683a");
  counter.addColorStop(0.12, "#7c4525");
  counter.addColorStop(1, "#4a2614");
  c.fillStyle = counter;
  c.fillRect(0, 930, 1920, 150);
  c.fillStyle = "#d99a5b";
  c.fillRect(0, 926, 1920, 8);
  c.strokeStyle = "rgba(40,18,8,0.35)";
  c.lineWidth = 3;
  for (let i = 0; i < 26; i++) {
    const y = randRange(rng, 948, 1076);
    const x = randRange(rng, -100, 1800);
    c.beginPath();
    c.moveTo(x, y);
    c.bezierCurveTo(x + 90, y - 7, x + 200, y + 7, x + randRange(rng, 260, 520), y);
    c.stroke();
  }
}

function parcel(c: CanvasRenderingContext2D, x: number, ground: number, w: number, h: number): void {
  c.fillStyle = "#8a6238";
  c.fillRect(x, ground - h, w, h);
  c.fillStyle = "#b03a2e";
  c.fillRect(x + w * 0.44, ground - h, 7, h);
  c.fillRect(x, ground - h * 0.55, w, 6);
}

function lamp(c: CanvasRenderingContext2D, x: number): void {
  const glow = c.createRadialGradient(x, 150, 10, x, 260, 620);
  glow.addColorStop(0, "rgba(255,208,120,0.62)");
  glow.addColorStop(0.35, "rgba(255,180,90,0.2)");
  glow.addColorStop(1, "rgba(255,170,80,0)");
  c.globalCompositeOperation = "lighter";
  c.fillStyle = glow;
  c.fillRect(x - 640, 0, 1280, 930);
  c.globalCompositeOperation = "source-over";
  c.fillStyle = "#0c1f22";
  c.fillRect(x - 3, 0, 6, 70);
  c.beginPath();
  c.moveTo(x - 24, 68);
  c.lineTo(x + 24, 68);
  c.quadraticCurveTo(x + 96, 92, x + 112, 146);
  c.lineTo(x - 112, 146);
  c.quadraticCurveTo(x - 96, 92, x - 24, 68);
  c.fillStyle = "#b7382c";
  c.fill();
  c.fillStyle = "#ffe9b0";
  c.beginPath();
  c.ellipse(x, 147, 74, 15, 0, 0, Math.PI * 2);
  c.fill();
}
