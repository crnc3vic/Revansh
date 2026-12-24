import { createRng, randRange } from "@gamerr/kit";

/** The board on the barn door, in stage pixels. */
export const DOOR = { x: 610, y: 58, size: 700 };

/** A barn on a hill at night: a dark door to draw on, a lantern on each side, and grass for the flock. */
export function paintBarn(c: CanvasRenderingContext2D): void {
  const rng = createRng(11);
  const sky = c.createLinearGradient(0, 0, 0, 860);
  sky.addColorStop(0, "#071a2b");
  sky.addColorStop(0.6, "#124150");
  sky.addColorStop(1, "#2a6b63");
  c.fillStyle = sky;
  c.fillRect(0, 0, 1920, 1080);
  for (let i = 0; i < 150; i++) {
    c.globalAlpha = randRange(rng, 0.25, 0.9);
    c.fillStyle = "#fff6d8";
    const size = randRange(rng, 1.5, 4.5);
    c.fillRect(randRange(rng, 0, 1920), randRange(rng, 0, 560), size, size);
  }
  c.globalAlpha = 1;
  hill(c, "#0f3d3f", 640, 90, 0.0036, 1.2);
  hill(c, "#0c3133", 720, 60, 0.0052, 4);

  // The barn. Its roof goes beyond the top of the picture.
  const [left, right, ground] = [DOOR.x - 150, DOOR.x + DOOR.size + 150, 846];
  c.fillStyle = "#8f2a20";
  c.fillRect(left, 0, right - left, ground);
  for (let x = left, i = 0; x < right; x += 40, i++) {
    c.fillStyle = ["#a83226", "#9d2e23", "#b0382a", "#96291f"][(i * 3) % 4] as string;
    c.fillRect(x, 0, 37, ground);
    c.fillStyle = "rgba(60,10,8,0.35)";
    for (let k = 0; k < 4; k++)
      c.fillRect(x + randRange(rng, 6, 28), randRange(rng, 0, 800), 3, randRange(rng, 24, 90));
  }
  c.fillStyle = "#5e1a14";
  c.fillRect(left - 16, 0, 16, ground);
  c.fillRect(right, 0, 16, ground);
  c.fillStyle = "#f3e9d2";
  const frame = 26;
  c.fillRect(DOOR.x - frame, DOOR.y - frame, DOOR.size + frame * 2, ground - DOOR.y + frame);
  c.fillStyle = "#1d2a2b";
  c.fillRect(DOOR.x, DOOR.y, DOOR.size, DOOR.size);
  c.save();
  c.beginPath();
  c.rect(DOOR.x, DOOR.y, DOOR.size, DOOR.size);
  c.clip();
  for (let i = 0; i < 5; i++) {
    c.fillStyle = i % 2 ? "rgba(255,255,255,0.018)" : "rgba(0,0,0,0.09)";
    c.fillRect(DOOR.x + i * 140, DOOR.y, 140, DOOR.size);
    c.fillStyle = "rgba(0,0,0,0.3)";
    c.fillRect(DOOR.x + i * 140 - 2, DOOR.y, 4, DOOR.size);
  }
  // What the last flock left behind when it wiped the door.
  c.strokeStyle = "rgba(240,245,235,0.022)";
  c.lineWidth = 60;
  for (let i = 0; i < 7; i++) {
    c.beginPath();
    c.moveTo(DOOR.x + randRange(rng, -50, 300), DOOR.y + randRange(rng, 0, 700));
    c.quadraticCurveTo(960, DOOR.y + randRange(rng, 0, 700), 1350, DOOR.y + randRange(rng, 0, 700));
    c.stroke();
  }
  c.restore();
  c.fillStyle = "#b52e22";
  c.fillRect(DOOR.x, DOOR.y + DOOR.size + 14, DOOR.size, ground - DOOR.y - DOOR.size);

  for (const x of [left + 62, right - 62]) lantern(c, x);

  const grass = c.createLinearGradient(0, 800, 0, 1080);
  grass.addColorStop(0, "#2f7a48");
  grass.addColorStop(0.4, "#1f5f3b");
  grass.addColorStop(1, "#123f2b");
  c.fillStyle = grass;
  c.beginPath();
  c.moveTo(0, 850);
  c.bezierCurveTo(500, 815, 1400, 815, 1920, 850);
  c.lineTo(1920, 1080);
  c.lineTo(0, 1080);
  c.fill();
  for (let i = 0; i < 420; i++) {
    const [x, y] = [randRange(rng, 0, 1920), randRange(rng, 846, 1080)];
    c.fillStyle = i % 3 ? "rgba(12,48,32,0.5)" : "rgba(120,190,110,0.4)";
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 4, y - randRange(rng, 12, 30));
    c.lineTo(x + 8, y);
    c.fill();
  }
}

function hill(c: CanvasRenderingContext2D, color: string, y: number, high: number, wide: number, shift: number): void {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, 1080);
  for (let x = 0; x <= 1920; x += 20) c.lineTo(x, y + Math.sin(x * wide + shift) * high);
  c.lineTo(1920, 1080);
  c.fill();
}

function lantern(c: CanvasRenderingContext2D, x: number): void {
  const y = 250;
  const glow = c.createRadialGradient(x, y, 8, x, y, 420);
  glow.addColorStop(0, "rgba(255,206,110,0.75)");
  glow.addColorStop(0.3, "rgba(255,170,80,0.24)");
  glow.addColorStop(1, "rgba(255,160,70,0)");
  c.globalCompositeOperation = "lighter";
  c.fillStyle = glow;
  c.fillRect(x - 420, y - 420, 840, 840);
  c.globalCompositeOperation = "source-over";
  c.strokeStyle = "#14191c";
  c.lineWidth = 6;
  c.beginPath();
  c.arc(x, y - 52, 24, Math.PI, 0);
  c.stroke();
  c.fillStyle = "#14191c";
  c.fillRect(x - 32, y - 54, 64, 14);
  c.fillRect(x - 32, y + 44, 64, 14);
  c.fillStyle = "#ffe3a0";
  c.fillRect(x - 24, y - 40, 48, 84);
  c.fillStyle = "#ff9d3c";
  c.beginPath();
  c.ellipse(x, y + 14, 10, 22, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#14191c";
  c.fillRect(x - 26, y - 40, 5, 84);
  c.fillRect(x + 21, y - 40, 5, 84);
}
