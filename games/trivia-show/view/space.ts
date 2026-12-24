/**
 * The camera looks straight ahead, and one unit at z = 0 is 100 pixels. So text on the page and
 * things in the scene line up without any measuring.
 */
export const FAR = 22;
export const FOV = (2 * Math.atan(5.4 / FAR) * 180) / Math.PI;
export const toX = (px: number) => (px - 960) / 100;
export const toY = (px: number) => (540 - px) / 100;

/** The board in pixels. The stylesheet repeats these numbers. */
export const BOARD = { left: 132, top: 66, right: 1788, bottom: 530 };
export const FLOOR = -4.75;

/** Where the players stand. Fewer players stand further apart and are larger. */
export function places(count: number): { x: number[]; size: number; gap: number } {
  const gap = Math.min(3.5, 17.3 / count);
  return {
    x: Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * gap),
    size: Math.min(1, 0.5 + gap * 0.18),
    gap,
  };
}
