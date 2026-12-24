import { createRng, type Rng, randRange } from "@gamerr/kit";

type Paint = CanvasRenderingContext2D;

/** Where the guests walk in the corridor, in stage pixels. */
export const HALL = { left: 330, right: 1560, top: 508, bottom: 1036 };

export const laneHeight = (guests: number): number => Math.min(120, (HALL.bottom - HALL.top) / guests);
/** The guests' lanes stand in the middle of the floor. */
export const laneY = (lane: number, guests: number): number =>
  (HALL.top + HALL.bottom) / 2 + (lane + 1 - guests / 2) * laneHeight(guests);
export const stepX = (step: number, door: number): number => HALL.left + ((HALL.right - HALL.left) * step) / door;

/** The lobby: old mustard wallpaper, dark wood, a clock that is late, a window with the moon, and a teal carpet. */
export function paintLobby(c: Paint): void {
  const rng = createRng(21);
  wallpaper(c, 0, 760);
  wood(c, 0, 700, 1920, 110, rng);
  c.fillStyle = "#17696a";
  c.fillRect(0, 810, 1920, 270);
  for (let y = 0; y < 5; y++) {
    for (let x = -1; x < 14; x++) {
      c.fillStyle = (x + y) % 2 ? "rgba(255,214,120,0.12)" : "rgba(0,20,26,0.22)";
      diamond(c, x * 150 + (y % 2) * 75, 824 + y * 56, 66, 26);
    }
  }
  standingClock(c, 150, 800);
  moonWindow(c, 1655, 200, 200, 420);
  for (const x of [330, 1590]) glow(c, x, 60, 520, "255,190,90", 0.5);
  shade(c, 0.5);
}

/** The cellar with one bulb. */
export function paintDanger(c: Paint): void {
  const rng = createRng(8);
  c.fillStyle = "#12211f";
  c.fillRect(0, 0, 1920, 1080);
  for (let row = 0; row < 14; row++) {
    for (let column = -1; column < 16; column++) {
      const x = column * 128 + (row % 2) * 64;
      c.fillStyle = `hsl(${randRange(rng, 158, 172)} ${randRange(rng, 18, 30)}% ${randRange(rng, 15, 21)}%)`;
      c.fillRect(x + 3, row * 60 + 3, 122, 54);
      c.fillStyle = "rgba(255,255,255,0.03)";
      c.fillRect(x + 3, row * 60 + 3, 122, 6);
    }
  }
  c.fillStyle = "#0b1514";
  c.fillRect(0, 820, 1920, 260);
  for (let i = 0; i < 9; i++) {
    c.strokeStyle = "rgba(120,190,165,0.12)";
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(960 + (i - 4) * 150, 820);
    c.lineTo(960 + (i - 4) * 420, 1080);
    c.stroke();
  }
  for (const y of [880, 960]) c.fillRect(0, y, 1920, 4);
  for (const [x, y, turn] of [
    [0, 0, 0],
    [1920, 0, Math.PI / 2],
  ] as const)
    web(c, x, y, turn);
  glow(c, 960, 330, 900, "190,255,190", 0.42);
  shade(c, 0.75);
}

/** The corridor to the front door. `lanes` and `door` say how many guests and how many steps. */
export function paintHall(c: Paint, lanes: number, door: number): void {
  const rng = createRng(4);
  wallpaper(c, 0, 470);
  wood(c, 0, 440, 1920, 46, rng);
  c.fillStyle = "#3a2116";
  c.fillRect(0, 486, 1920, 594);
  for (let i = 0; i < 60; i++) {
    c.fillStyle = `rgba(${i % 2 ? "255,190,120" : "0,0,0"},0.05)`;
    c.fillRect(randRange(rng, -200, 1900), 486 + Math.floor(i / 6) * 60, randRange(rng, 200, 500), 57);
  }
  const high = laneHeight(lanes);
  for (let lane = 0; lane < lanes; lane++) {
    const y = laneY(lane, lanes) - high;
    c.fillStyle = lane % 2 ? "#17696a" : "#1b7676";
    c.fillRect(60, y + 3, HALL.right - 10, high - 6);
    c.fillStyle = "#e0ad3f";
    c.fillRect(60, y + 3, HALL.right - 10, 3);
    c.fillRect(60, y + high - 6, HALL.right - 10, 3);
  }
  const [top, bottom] = [laneY(0, lanes) - high, laneY(lanes - 1, lanes)];
  for (let step = 0; step <= door; step++) {
    const x = stepX(step, door);
    c.fillStyle = step === door ? "rgba(255,240,190,0.9)" : "rgba(255,226,160,0.28)";
    c.fillRect(x - (step === door ? 5 : 2), top + 3, step === door ? 10 : 4, bottom - top - 6);
  }
  // The way out. Moonlight falls in.
  const [x, w] = [1670, 190];
  c.fillStyle = "#24140d";
  c.fillRect(x - 24, 150, w + 48, bottom - 150);
  const night = c.createLinearGradient(0, 170, 0, bottom);
  night.addColorStop(0, "#1a3a63");
  night.addColorStop(0.7, "#7fb4cf");
  night.addColorStop(1, "#d8efe6");
  c.fillStyle = night;
  c.fillRect(x, 174, w, bottom - 174);
  c.fillStyle = "#fff6d5";
  c.beginPath();
  c.arc(x + 128, 250, 38, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#0f2a35";
  c.beginPath();
  c.moveTo(x, bottom);
  c.lineTo(x, bottom - 150);
  c.quadraticCurveTo(x + 90, bottom - 230, x + w, bottom - 130);
  c.lineTo(x + w, bottom);
  c.fill();
  c.fillStyle = "#e9dcae";
  c.beginPath();
  c.moveTo(x + 70, bottom);
  c.quadraticCurveTo(x + 130, bottom - 90, x + 84, bottom - 186);
  c.lineTo(x + 100, bottom - 188);
  c.quadraticCurveTo(x + 178, bottom - 90, x + 150, bottom);
  c.fill();
  glow(c, x + 60, (top + bottom) / 2, 560, "190,225,240", 0.42);
  shade(c, 0.4);
}

function wallpaper(c: Paint, y: number, h: number): void {
  c.fillStyle = "#8a6420";
  c.fillRect(0, y, 1920, h);
  for (let x = 0; x < 1920; x += 120) {
    c.fillStyle = "rgba(60,36,6,0.2)";
    c.fillRect(x, y, 60, h);
    for (let row = 0; row * 130 < h; row++) {
      c.fillStyle = "rgba(240,196,92,0.24)";
      const [px, py] = [x + 60 * (row % 2) + 30, y + row * 130 + 50];
      diamond(c, px, py, 16, 40);
      c.beginPath();
      c.ellipse(px - 20, py + 14, 13, 7, 0.7, 0, Math.PI * 2);
      c.ellipse(px + 20, py + 14, 13, 7, -0.7, 0, Math.PI * 2);
      c.fill();
    }
  }
}

function wood(c: Paint, x: number, y: number, w: number, h: number, rng: Rng): void {
  c.fillStyle = "#3f2415";
  c.fillRect(x, y, w, h);
  c.fillStyle = "#6a3f23";
  c.fillRect(x, y, w, 12);
  for (let i = 0; i < 40; i++) {
    c.fillStyle = "rgba(0,0,0,0.18)";
    c.fillRect(randRange(rng, 0, 1900), y + randRange(rng, 16, h - 4), randRange(rng, 60, 260), 3);
  }
}

function diamond(c: Paint, x: number, y: number, w: number, h: number): void {
  c.beginPath();
  c.moveTo(x, y - h);
  c.lineTo(x + w, y);
  c.lineTo(x, y + h);
  c.lineTo(x - w, y);
  c.fill();
}

function standingClock(c: Paint, x: number, ground: number): void {
  c.fillStyle = "#24130b";
  c.fillRect(x - 82, ground - 640, 164, 640);
  c.fillStyle = "#4b2a18";
  c.fillRect(x - 70, ground - 628, 140, 616);
  c.fillStyle = "#24130b";
  c.beginPath();
  c.moveTo(x - 96, ground - 632);
  c.quadraticCurveTo(x, ground - 730, x + 96, ground - 632);
  c.fill();
  c.fillStyle = "#f3e3bb";
  c.beginPath();
  c.arc(x, ground - 548, 58, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = "#24130b";
  c.lineWidth = 7;
  c.beginPath();
  c.moveTo(x, ground - 548);
  c.lineTo(x - 6, ground - 592);
  c.moveTo(x, ground - 548);
  c.lineTo(x - 26, ground - 568);
  c.stroke();
  c.fillStyle = "#1a0d07";
  c.fillRect(x - 46, ground - 460, 92, 330);
  c.fillStyle = "#e0ad3f";
  c.fillRect(x - 3, ground - 460, 6, 220);
  c.beginPath();
  c.arc(x, ground - 226, 30, 0, Math.PI * 2);
  c.fill();
}

function moonWindow(c: Paint, x: number, y: number, w: number, h: number): void {
  c.fillStyle = "#24130b";
  c.fillRect(x - 18, y - 18, w + 36, h + 36);
  const sky = c.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, "#12284c");
  sky.addColorStop(1, "#5a8fa8");
  c.fillStyle = sky;
  c.fillRect(x, y, w, h);
  c.fillStyle = "#fff3cd";
  c.beginPath();
  c.arc(x + 118, y + 110, 46, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#0c1b30";
  c.beginPath();
  c.moveTo(x, y + h);
  c.lineTo(x, y + h - 90);
  c.lineTo(x + 36, y + h - 170);
  c.lineTo(x + 66, y + h - 90);
  c.lineTo(x + 120, y + h - 70);
  c.lineTo(x + 160, y + h - 190);
  c.lineTo(x + w, y + h - 80);
  c.lineTo(x + w, y + h);
  c.fill();
  c.fillStyle = "#24130b";
  c.fillRect(x + w / 2 - 6, y, 12, h);
  c.fillRect(x, y + h * 0.45, w, 12);
}

function web(c: Paint, x: number, y: number, turn: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.strokeStyle = "rgba(220,255,240,0.22)";
  c.lineWidth = 3;
  for (let i = 0; i <= 5; i++) {
    const a = (i / 5) * (Math.PI / 2);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(Math.cos(a) * 290, Math.sin(a) * 290);
    c.stroke();
  }
  for (let r = 70; r < 290; r += 55) {
    c.beginPath();
    for (let i = 0; i <= 5; i++) {
      const a = (i / 5) * (Math.PI / 2);
      if (i === 0) c.moveTo(r, 0);
      else {
        const m = ((i - 0.5) / 5) * (Math.PI / 2);
        c.quadraticCurveTo(Math.cos(m) * r * 0.86, Math.sin(m) * r * 0.86, Math.cos(a) * r, Math.sin(a) * r);
      }
    }
    c.stroke();
  }
  c.restore();
}

function glow(c: Paint, x: number, y: number, r: number, color: string, power: number): void {
  const light = c.createRadialGradient(x, y, 10, x, y, r);
  light.addColorStop(0, `rgba(${color},${power})`);
  light.addColorStop(1, `rgba(${color},0)`);
  c.globalCompositeOperation = "lighter";
  c.fillStyle = light;
  c.fillRect(x - r, y - r, r * 2, r * 2);
  c.globalCompositeOperation = "source-over";
}

function shade(c: Paint, power: number): void {
  const dark = c.createRadialGradient(960, 480, 420, 960, 540, 1180);
  dark.addColorStop(0, "rgba(16,6,18,0)");
  dark.addColorStop(1, `rgba(16,6,18,${power})`);
  c.fillStyle = dark;
  c.fillRect(0, 0, 1920, 1080);
}
