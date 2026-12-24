import { clamp } from "@gamerr/kit";

/** Pixels from the middle to full tilt, 7 mm on any phone. A longer way makes every change of direction slow. */
export const REACH = 44;
/** A share of the reach. A thumb rolls a little when it lands. */
const DEAD_ZONE = 0.12;
/** The way to full tilt near the edge of the glass, where a thumb has no more room. */
const LEAST_REACH = 18;
/** A finger's centre never gets closer to the edge of the glass than this. */
const RIM = 6;

/** The glass, in the same pixels as the thumb. */
export interface Glass {
  width: number;
  height: number;
}

/**
 * A stick without a place of its own. Its middle is where the thumb lands, and follows a thumb that goes too far,
 * so the way back is always equally short. All positions are in pixels, and y goes down.
 */
export class Stick {
  /** The middle. */
  homeX = 0;
  homeY = 0;
  /** From the middle to the thumb, at most the reach. */
  dx = 0;
  dy = 0;
  /** What the game gets, from -1 to 1. y goes up. */
  x = 0;
  y = 0;
  private readonly axes: "xy" | "x";

  constructor(axes: "xy" | "x") {
    this.axes = axes;
  }

  land(px: number, py: number): void {
    this.homeX = px;
    this.homeY = py;
    this.dx = this.dy = this.x = this.y = 0;
  }

  move(px: number, py: number, glass: Glass): void {
    const dx = px - this.homeX;
    const dy = this.axes === "x" ? 0 : py - this.homeY;
    const length = Math.hypot(dx, dy);
    if (length === 0) {
      this.dx = this.dy = this.x = this.y = 0;
      return;
    }
    const ux = dx / length;
    const uy = dy / length;
    const reach = clamp(this.room(ux, uy, glass), LEAST_REACH, REACH);
    const far = Math.min(length, reach);
    this.homeX += ux * (length - far);
    this.homeY += uy * (length - far);
    this.dx = ux * far;
    this.dy = uy * far;
    const live = Math.max(0, far / reach - DEAD_ZONE) / (1 - DEAD_ZONE);
    // Gentle around the middle, for fine steering, and full tilt is still near.
    const tilt = 0.6 * live + 0.4 * live ** 3;
    this.x = clamp(ux * tilt, -1, 1);
    this.y = clamp(-uy * tilt, -1, 1);
  }

  /** How far a thumb can go from the middle in this direction before the glass ends. */
  private room(ux: number, uy: number, { width, height }: Glass): number {
    const along = (u: number, home: number, size: number) =>
      u === 0 ? Infinity : ((u > 0 ? size - home : home) - RIM) / Math.abs(u);
    return Math.min(along(ux, this.homeX, width), along(uy, this.homeY, height));
  }
}
